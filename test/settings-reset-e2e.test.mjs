import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SUPPORTED_LANGUAGES, getUiStrings } from '../predictions.js';
import {
  ROOT_DIR,
  STORAGE_KEY,
  findChromiumBinary,
  startStaticServer,
  waitForDevToolsEndpoint,
} from '../scripts/capture-pain-evidence.mjs';

const VIEWPORTS = [
  { name: 'mobile-390x690', width: 390, height: 690, deviceScaleFactor: 2, mobile: true },
  { name: 'mobile-390x844', width: 390, height: 844, deviceScaleFactor: 2, mobile: true },
];

const MIN_TAP = 48;
const OVERFLOW_SLACK = 1;

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    let closed = false;

    const cleanup = (err) => {
      if (closed) return;
      closed = true;
      for (const [, entry] of pending) {
        clearTimeout(entry.timer);
        entry.reject(err || new Error('CDP WebSocket closed'));
      }
      pending.clear();
    };

    ws.addEventListener('open', () => {
      resolve({
        send(method, params = {}, timeoutMs = 15000) {
          if (closed) return Promise.reject(new Error(`CDP closed before ${method}`));
          const id = nextId++;
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              pending.delete(id);
              rej(new Error(`CDP timeout on ${method}`));
            }, timeoutMs);
            pending.set(id, { resolve: res, reject: rej, timer });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        close() {
          if (closed) return;
          cleanup(new Error('CDP client closed'));
          try { ws.close(); } catch {}
        },
      });
    });

    ws.addEventListener('message', (event) => {
      let msg;
      try { msg = JSON.parse(String(event.data)); } catch { return; }
      if (typeof msg.id !== 'number') return;
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      clearTimeout(entry.timer);
      if (msg.error) entry.reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
      else entry.resolve(msg.result);
    });

    ws.addEventListener('error', (err) => {
      if (!closed && pending.size === 0) reject(new Error(`CDP WebSocket error: ${err?.message || err}`));
      cleanup(new Error('CDP WebSocket error'));
    });
    ws.addEventListener('close', () => cleanup(new Error('CDP WebSocket closed')));
  });
}

async function launchChromium(chromePath) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'iris-settings-reset-e2e-'));
  const isHeadlessShell = path.basename(chromePath).includes('headless-shell');
  const args = [
    ...(isHeadlessShell ? [] : ['--headless=new']),
    '--disable-gpu',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-sync',
    '--disable-default-apps',
    '--mute-audio',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ];
  const proc = spawn(chromePath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const close = async () => {
    try {
      if (proc.exitCode === null && !proc.killed) {
        proc.kill('SIGTERM');
        await new Promise((res) => {
          const timer = setTimeout(() => {
            try { proc.kill('SIGKILL'); } catch {}
            res();
          }, 2000);
          proc.once('exit', () => {
            clearTimeout(timer);
            res();
          });
        });
      }
    } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  };
  try {
    const browserWsUrl = await waitForDevToolsEndpoint(proc);
    const httpPort = new URL(browserWsUrl).port;
    let targetWsUrl = '';
    for (let attempt = 0; attempt < 25; attempt++) {
      const resp = await fetch(`http://127.0.0.1:${httpPort}/json/list`);
      const targets = await resp.json();
      const pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) {
        targetWsUrl = pageTarget.webSocketDebuggerUrl;
        break;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    if (!targetWsUrl) throw new Error('Could not find Chromium page target WebSocket URL');
    const cdp = await createCdpClient(targetWsUrl);
    return {
      cdp,
      async shutdown() {
        cdp.close();
        await close();
      },
    };
  } catch (err) {
    await close();
    throw err;
  }
}

async function evalJson(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) {
    const msg = result.exceptionDetails.exception?.description
      || result.exceptionDetails.text
      || 'Evaluation failed';
    throw new Error(`Browser eval error: ${msg}`);
  }
  return result.result?.value;
}

async function settle(cdp, delayMs = 60) {
  await evalJson(
    cdp,
    `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, ${delayMs}))))`
  );
}

async function waitFor(cdp, expression, label, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await evalJson(cdp, expression);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function waitForAppReady(cdp) {
  await waitFor(
    cdp,
    `Boolean(document.querySelector('#tile-grid .word-tile') && document.querySelector('#btn-settings') && document.querySelector('#settings-reset-btn'))`,
    'IRIS settings UI'
  );
}

async function tapAt(cdp, x, y, viewport) {
  if (viewport.mobile) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, radiusX: 4, radiusY: 4, force: 1, id: 1 }],
    });
    await new Promise((r) => setTimeout(r, 20));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
  await settle(cdp, 50);
}

async function measure(cdp, selector) {
  return evalJson(cdp, `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const hidden = Boolean(el.hidden) || cs.display === 'none' || cs.visibility === 'hidden';
    return {
      hidden,
      width: r.width,
      height: r.height,
      top: r.top,
      left: r.left,
      right: r.right,
      bottom: r.bottom,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      text: (el.textContent || '').replace(/\\s+/g, ' ').trim(),
    };
  })()`);
}

function assertFits(box, label, { minTap = false } = {}) {
  assert.ok(box, `${label}: element missing`);
  assert.equal(box.hidden, false, `${label}: expected visible`);
  if (minTap) {
    assert.ok(
      box.width >= MIN_TAP && box.height >= MIN_TAP,
      `${label}: expected >= ${MIN_TAP}x${MIN_TAP}, got ${box.width.toFixed(1)}x${box.height.toFixed(1)}`
    );
  }
  assert.ok(
    box.scrollWidth <= box.clientWidth + OVERFLOW_SLACK,
    `${label}: horizontal overflow scrollWidth ${box.scrollWidth} > clientWidth ${box.clientWidth} text=${JSON.stringify(box.text)}`
  );
  assert.ok(
    box.scrollHeight <= box.clientHeight + OVERFLOW_SLACK,
    `${label}: vertical clipping scrollHeight ${box.scrollHeight} > clientHeight ${box.clientHeight} text=${JSON.stringify(box.text)}`
  );
}

async function scrollIntoModal(cdp, selector) {
  await evalJson(cdp, `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'nearest' });
  })()`);
  await settle(cdp, 40);
}

async function tapSelector(cdp, selector, viewport, label) {
  await scrollIntoModal(cdp, selector);
  const box = await measure(cdp, selector);
  assertFits(box, label, { minTap: true });
  const hit = await evalJson(cdp, `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const target = document.elementFromPoint(x, y);
    return {
      x, y,
      ok: Boolean(target && (target === el || el.contains(target))),
      hit: target ? (target.id ? '#' + target.id : target.tagName) : 'null',
    };
  })()`);
  assert.ok(hit.ok, `${label}: center not hittable (${hit.hit}) at ${hit.x.toFixed(1)},${hit.y.toFixed(1)}`);
  await tapAt(cdp, hit.x, hit.y, viewport);
}

async function clickSelector(cdp, selector) {
  const clicked = await evalJson(cdp, `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    el.click();
    return true;
  })()`);
  assert.equal(clicked, true, `Missing ${selector}`);
  await settle(cdp, 40);
}

async function dismissToast(cdp) {
  await evalJson(cdp, `(() => {
    const toast = document.getElementById('toast');
    if (toast && !toast.hidden) toast.click();
  })()`);
  await settle(cdp, 20);
}

async function readStoredPrefs(cdp) {
  return evalJson(cdp, `(() => {
    try {
      const raw = localStorage.getItem(${JSON.stringify(STORAGE_KEY)});
      return raw == null ? null : JSON.parse(raw);
    } catch (err) {
      return { __parseError: String(err) };
    }
  })()`);
}

async function readRawPrefs(cdp) {
  return evalJson(cdp, `localStorage.getItem(${JSON.stringify(STORAGE_KEY)})`);
}

async function readControls(cdp) {
  return evalJson(cdp, `(() => {
    const checkedLevel = document.querySelector('input[name="support-level"]:checked');
    const pins = [...document.querySelectorAll('#pinned-topics-list input[type="checkbox"]')]
      .filter((el) => el.checked)
      .map((el) => el.dataset.topicId || el.id);
    return {
      rate: document.getElementById('rate-slider') ? document.getElementById('rate-slider').value : '',
      speakOnTap: Boolean(document.getElementById('toggle-speak-tap') && document.getElementById('toggle-speak-tap').checked),
      nav: document.getElementById('nav-mode-select') ? document.getElementById('nav-mode-select').value : '',
      painScaleStyle: document.getElementById('pain-scale-style-select') ? document.getElementById('pain-scale-style-select').value : '',
      cols: document.getElementById('grid-cols-select') ? document.getElementById('grid-cols-select').value : '',
      lang: document.getElementById('language-select') ? document.getElementById('language-select').value : '',
      speakLang: document.getElementById('speak-language-select') ? document.getElementById('speak-language-select').value : '',
      rateLabel: document.getElementById('rate-value') ? document.getElementById('rate-value').textContent : '',
      volume: document.getElementById('volume-slider') ? document.getElementById('volume-slider').value : '',
      support: checkedLevel ? checkedLevel.value : '',
      pins,
      night: document.body.classList.contains('theme-night'),
      instant: Boolean(document.getElementById('custom-word-instant') && document.getElementById('custom-word-instant').checked),
      resetHidden: Boolean(document.getElementById('settings-reset-btn') && document.getElementById('settings-reset-btn').hidden),
      confirmHidden: Boolean(document.getElementById('settings-reset-confirm-row') && document.getElementById('settings-reset-confirm-row').hidden),
    };
  })()`);
}

function assertDefaults(stored, controls, label) {
  assert.ok(stored && !stored.__parseError, `${label}: persisted prefs missing`);
  assert.equal(stored.supportLevel, 'standard', `${label}: supportLevel`);
  assert.equal(stored.speakOnTap, true, `${label}: speakOnTap`);
  assert.ok(Math.abs(Number(stored.rate) - 0.92) < 0.001, `${label}: rate ${stored.rate}`);
  assert.ok(Math.abs(Number(stored.volume) - 1) < 0.001, `${label}: volume ${stored.volume}`);
  assert.equal(stored.navigationMode, 'scrolling', `${label}: navigationMode`);
  assert.equal(stored.navModeExplicit, false, `${label}: navModeExplicit`);
  assert.equal(stored.painScaleStyle, 'faces', `${label}: painScaleStyle`);
  assert.equal(stored.cols, 'auto', `${label}: cols`);
  assert.equal(stored.lang, 'en', `${label}: lang`);
  assert.equal(stored.speakLang, 'same', `${label}: speakLang`);
  assert.equal(stored.theme, 'classic', `${label}: theme`);
  assert.deepEqual(stored.pinnedTopics, [], `${label}: pinnedTopics`);
  assert.equal(controls.support, 'standard', `${label}: support control`);
  assert.equal(controls.speakOnTap, true, `${label}: speak-on-tap control`);
  assert.equal(controls.rateLabel, '0.92×', `${label}: rate label`);
  assert.ok(Math.abs(Number(controls.rate) - 0.92) <= 0.04, `${label}: rate control ${controls.rate}`);
  assert.equal(controls.nav, 'scrolling', `${label}: nav control`);
  assert.equal(controls.painScaleStyle, 'faces', `${label}: pain scale style control`);
  assert.equal(controls.cols, 'auto', `${label}: cols control`);
  assert.equal(controls.lang, 'en', `${label}: language control`);
  assert.equal(controls.speakLang, 'same', `${label}: speak language control`);
  assert.ok(Math.abs(Number(controls.volume) - 1) < 0.001, `${label}: volume control`);
  assert.deepEqual(controls.pins, [], `${label}: pin controls`);
  assert.equal(controls.night, false, `${label}: night theme class`);
  assert.equal(controls.instant, true, `${label}: #custom-word-instant`);
}

describe('Settings reset mobile layout (live headless Chromium)', () => {
  let server;
  let browser;
  let cdp;
  let skipReason = '';
  let clearScriptId = '';

  before(async () => {
    let chromePath = '';
    try {
      chromePath = findChromiumBinary();
    } catch (err) {
      skipReason = err instanceof Error ? err.message : String(err);
      console.log(`Skipping settings-reset e2e: Chromium unavailable (${skipReason})`);
      return;
    }
    try {
      server = await startStaticServer(ROOT_DIR);
      browser = await launchChromium(chromePath);
      cdp = browser.cdp;
      await cdp.send('Page.enable');
      await cdp.send('Runtime.enable');
    } catch (err) {
      skipReason = err instanceof Error ? err.message : String(err);
      console.log(`Skipping settings-reset e2e: Chromium unavailable (${skipReason})`);
      if (browser) await browser.shutdown();
      if (server) await server.close();
      browser = null;
      server = null;
      cdp = null;
    }
  });

  after(async () => {
    if (browser) await browser.shutdown();
    if (server) await server.close();
  });

  function skipIfNeeded(t) {
    if (!skipReason) return false;
    t.skip(skipReason);
    return true;
  }

  async function setViewport(vp) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: vp.deviceScaleFactor,
      mobile: vp.mobile,
    });
    await cdp.send('Emulation.setTouchEmulationEnabled', vp.mobile
      ? { enabled: true, maxTouchPoints: 5 }
      : { enabled: false });
  }

  async function setClearOnLoad(enabled) {
    if (enabled && !clearScriptId) {
      const added = await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: 'try{localStorage.clear()}catch(e){}',
      });
      clearScriptId = added.identifier;
    } else if (!enabled && clearScriptId) {
      await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clearScriptId });
      clearScriptId = '';
    }
  }

  async function loadFresh(vp) {
    await setViewport(vp);
    await setClearOnLoad(true);
    await cdp.send('Page.navigate', { url: server.url });
    await waitForAppReady(cdp);
    await settle(cdp, 80);
  }

  async function reloadPersisted() {
    await setClearOnLoad(false);
    await cdp.send('Page.reload', { ignoreCache: true });
    await waitForAppReady(cdp);
    await settle(cdp, 80);
  }

  async function openSettings() {
    await clickSelector(cdp, '#btn-settings');
    await waitFor(
      cdp,
      `document.getElementById('modal-settings') && document.getElementById('modal-settings').hidden === false`,
      '#modal-settings open'
    );
    await dismissToast(cdp);
  }

  async function setLanguage(code) {
    const applied = await evalJson(cdp, `(() => {
      const sel = document.getElementById('language-select');
      if (!sel) return false;
      sel.value = ${JSON.stringify(code)};
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      return sel.value;
    })()`);
    assert.equal(applied, code, `language select did not accept ${code}`);
    await settle(cdp, 60);
    await dismissToast(cdp);
  }

  async function mutateSettings(vp, label) {
    const changed = await evalJson(cdp, `(() => {
      const rate = document.getElementById('rate-slider');
      rate.value = '1.10';
      rate.dispatchEvent(new Event('input', { bubbles: true }));
      const full = document.getElementById('support-level-full');
      full.checked = true;
      full.dispatchEvent(new Event('change', { bubbles: true }));
      const pin = document.getElementById('pin-topic-sports');
      if (!pin.checked) {
        pin.checked = true;
        pin.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const painStyle = document.getElementById('pain-scale-style-select');
      painStyle.value = 'numbers';
      painStyle.dispatchEvent(new Event('change', { bubbles: true }));
      return {
        rate: document.getElementById('rate-slider').value,
        support: document.querySelector('input[name="support-level"]:checked')?.value || '',
        pin: document.getElementById('pin-topic-sports').checked,
        painScaleStyle: painStyle.value,
      };
    })()`);
    assert.ok(Math.abs(Number(changed.rate) - 1.10) < 0.001, `${label}: rate did not change`);
    assert.equal(changed.support, 'full', `${label}: support level did not change`);
    assert.equal(changed.pin, true, `${label}: pinned topic did not change`);
    assert.equal(changed.painScaleStyle, 'numbers', `${label}: painScaleStyle did not change`);
    await clickSelector(cdp, '#modal-settings [data-close-modal="modal-settings"]');
    await waitFor(
      cdp,
      `document.getElementById('modal-settings').hidden === true`,
      `${label}: settings closed for theme toggle`
    );
    await clickSelector(cdp, '#btn-theme');
    const night = await evalJson(cdp, `document.body.classList.contains('theme-night')`);
    assert.equal(night, true, `${label}: theme did not switch to night`);
    await openSettings();
  }

  it('fresh load keeps Speak immediately on tap checked, and adding a word leaves it checked', { timeout: 60000 }, async (t) => {
    if (skipIfNeeded(t)) return;
    const vp = VIEWPORTS[1];
    await loadFresh(vp);
    const beforeOpen = await evalJson(cdp, `document.getElementById('custom-word-instant').checked`);
    assert.equal(beforeOpen, true, 'fresh load #custom-word-instant must be checked');

    await openSettings();
    const opened = await readControls(cdp);
    assert.equal(opened.instant, true, 'opening settings must not clear #custom-word-instant');

    await evalJson(cdp, `(() => {
      document.getElementById('custom-word-text').value = 'Ginger ale';
      document.getElementById('custom-word-speak').value = 'I want ginger ale';
    })()`);
    await clickSelector(cdp, '#btn-add-board-word');
    const afterAdd = await evalJson(cdp, `document.getElementById('custom-word-instant').checked`);
    assert.equal(afterAdd, true, 'adding a custom word must leave #custom-word-instant checked');
    await evalJson(cdp, `(() => {
      document.getElementById('custom-word-instant').checked = false;
      document.getElementById('custom-word-text').value = 'Quiet note';
    })()`);
    await clickSelector(cdp, '#btn-add-board-word');
    assert.equal(
      await evalJson(cdp, `document.getElementById('custom-word-instant').checked`),
      true,
      'form reset must check #custom-word-instant again after an unchecked add'
    );
    const stored = await readStoredPrefs(cdp);
    const words = stored?.customBoardWords?.starters || [];
    const added = words.find((word) => word.text === 'Ginger ale');
    const quiet = words.find((word) => word.text === 'Quiet note');
    assert.ok(added, 'custom word was not stored');
    assert.equal(added.instantSpeak, true, 'a word added while checked must store instantSpeak');
    assert.ok(quiet, 'unchecked custom word was not stored');
    assert.equal(quiet.instantSpeak, false, 'an unchecked add must not force instantSpeak');

    await evalJson(cdp, `(() => {
      document.getElementById('new-person-input').value = 'Aunt June';
    })()`);
    await clickSelector(cdp, '#btn-add-person');
    await mutateSettings(vp, 'preserve-user-content');
    const panelBeforeReset = await evalJson(cdp, `(() => {
      document.querySelector('#modal-settings [data-close-modal="modal-settings"]').click();
      document.getElementById('btn-pain').click();
      const faceRow = document.getElementById('pain-face-row');
      const numGrid = document.getElementById('pain-number-grid');
      const state = {
        style: document.getElementById('pain-panel').dataset.painStyle,
        facesHidden: faceRow.hidden,
        numsHidden: numGrid.hidden,
        faceCount: faceRow.querySelectorAll('.pain-face-btn').length,
        numCount: numGrid.querySelectorAll('.pain-num-btn').length,
      };
      document.getElementById('btn-pain-close').click();
      return state;
    })()`);
    assert.deepEqual(panelBeforeReset, {
      style: 'numbers',
      facesHidden: true,
      numsHidden: false,
      faceCount: 0,
      numCount: 11,
    });
    await openSettings();
    await tapSelector(cdp, '#settings-reset-btn', vp, 'preserve: Reset to Defaults');
    const mid = await readControls(cdp);
    assert.equal(mid.confirmHidden, false, 'preserve: confirm row should open');
    assert.equal(mid.resetHidden, true, 'preserve: first tap must not confirm');
    const beforeConfirm = await readStoredPrefs(cdp);
    assert.ok(Math.abs(Number(beforeConfirm.rate) - 1.10) < 0.001);
    assert.ok((beforeConfirm.peopleList || []).includes('Aunt June'));
    await tapSelector(cdp, '#settings-reset-confirm', vp, 'preserve: Confirm Reset');
    const after = await readStoredPrefs(cdp);
    assert.ok(Math.abs(Number(after.rate) - 0.92) < 0.001, 'reset must restore rate');
    assert.equal(after.painScaleStyle, 'faces', 'reset must restore painScaleStyle to faces');
    assert.ok((after.peopleList || []).includes('Aunt June'), 'reset must keep peopleList');
    const kept = (after.customBoardWords?.starters || []).find((word) => word.text === 'Ginger ale');
    assert.ok(kept, 'reset must keep customBoardWords');
    assert.equal(kept.instantSpeak, true);
    assert.equal(await evalJson(cdp, `document.getElementById('custom-word-instant').checked`), true);
    assert.equal(await evalJson(cdp, `document.getElementById('pain-scale-style-select').value`), 'faces');

    // Verify inline #pain-panel renders strictly one style in real Chromium after reset ('faces')
    const panelAfterReset = await evalJson(cdp, `(() => {
      document.querySelector('#modal-settings [data-close-modal="modal-settings"]').click();
      document.getElementById('btn-pain').click();
      const faceRow = document.getElementById('pain-face-row');
      const numGrid = document.getElementById('pain-number-grid');
      const state = {
        style: document.getElementById('pain-panel').dataset.painStyle,
        facesHidden: faceRow.hidden,
        numsHidden: numGrid.hidden,
        faceCount: faceRow.querySelectorAll('.pain-face-btn').length,
        numCount: numGrid.querySelectorAll('.pain-num-btn').length,
      };
      document.getElementById('btn-pain-close').click();
      return state;
    })()`);
    assert.deepEqual(panelAfterReset, {
      style: 'faces',
      facesHidden: false,
      numsHidden: true,
      faceCount: 6,
      numCount: 0,
    });
  });

  for (const vp of VIEWPORTS) {
    it(`${vp.name}: reset confirmation fits, cancel is a no-op, confirm restores defaults for all 12 languages`, { timeout: 240000 }, async (t) => {
      if (skipIfNeeded(t)) return;
      assert.equal(SUPPORTED_LANGUAGES.length, 12);
      for (const { code } of SUPPORTED_LANGUAGES) {
        const ui = getUiStrings(code);
        const label = `${vp.name}/${code}`;
        await loadFresh(vp);
        assert.equal(
          await evalJson(cdp, `document.getElementById('custom-word-instant').checked`),
          true,
          `${label}: fresh #custom-word-instant`
        );
        await openSettings();
        await setLanguage(code);
        await scrollIntoModal(cdp, '#settings-reset-btn');
        const resetBox = await measure(cdp, '#settings-reset-btn');
        assertFits(resetBox, `${label}: #settings-reset-btn`, { minTap: true });
        assert.equal(resetBox.text, ui.resetSettings, `${label}: reset label`);
        if (code !== 'en') {
          assert.notEqual(resetBox.text, getUiStrings('en').resetSettings, `${label}: reset label must be localized`);
        }
        const beforeRaw = await readRawPrefs(cdp);
        const beforeControls = await readControls(cdp);
        assert.equal(beforeControls.confirmHidden, true, `${label}: confirm row must start hidden`);
        assert.equal(beforeControls.resetHidden, false, `${label}: reset button must start visible`);

        await tapSelector(cdp, '#settings-reset-btn', vp, `${label}: Reset to Defaults`);
        const opened = await readControls(cdp);
        assert.equal(opened.resetHidden, true, `${label}: first tap must hide the reset button`);
        assert.equal(opened.confirmHidden, false, `${label}: first tap must show the confirm row`);
        assert.equal(await readRawPrefs(cdp), beforeRaw, `${label}: first tap must not write prefs`);

        await scrollIntoModal(cdp, '#settings-reset-confirm-row');
        const row = await measure(cdp, '#settings-reset-confirm-row');
        const confirm = await measure(cdp, '#settings-reset-confirm');
        const cancel = await measure(cdp, '#settings-reset-cancel');
        assertFits(row, `${label}: #settings-reset-confirm-row`);
        assertFits(confirm, `${label}: #settings-reset-confirm`, { minTap: true });
        assertFits(cancel, `${label}: #settings-reset-cancel`, { minTap: true });
        assert.equal(confirm.text, ui.resetSettingsConfirm, `${label}: confirm label`);
        assert.equal(cancel.text, ui.resetSettingsCancel, `${label}: cancel label`);
        if (code !== 'en') {
          assert.notEqual(confirm.text, getUiStrings('en').resetSettingsConfirm, `${label}: confirm label must be localized`);
          assert.notEqual(cancel.text, getUiStrings('en').resetSettingsCancel, `${label}: cancel label must be localized`);
        }

        await tapSelector(cdp, '#settings-reset-cancel', vp, `${label}: Cancel`);
        const afterCancel = await readControls(cdp);
        assert.equal(afterCancel.confirmHidden, true, `${label}: cancel must hide the confirm row`);
        assert.equal(afterCancel.resetHidden, false, `${label}: cancel must restore the reset button`);
        assert.equal(await readRawPrefs(cdp), beforeRaw, `${label}: cancel must not write prefs`);
        assert.deepEqual(
          {
            rate: afterCancel.rate,
            lang: afterCancel.lang,
            support: afterCancel.support,
            night: afterCancel.night,
            pins: afterCancel.pins,
            instant: afterCancel.instant,
          },
          {
            rate: beforeControls.rate,
            lang: beforeControls.lang,
            support: beforeControls.support,
            night: beforeControls.night,
            pins: beforeControls.pins,
            instant: beforeControls.instant,
          },
          `${label}: cancel must leave controls unchanged`
        );

        await mutateSettings(vp, label);
        const dirty = await readStoredPrefs(cdp);
        assert.ok(Math.abs(Number(dirty.rate) - 1.10) < 0.001, `${label}: dirty rate not saved`);
        assert.equal(dirty.theme, 'night', `${label}: dirty theme not saved`);
        assert.ok((dirty.pinnedTopics || []).includes('sports'), `${label}: dirty pin not saved`);
        assert.equal(dirty.supportLevel, 'full', `${label}: dirty support level not saved`);
        assert.equal(dirty.lang, code, `${label}: language must still be ${code} before confirm`);

        await scrollIntoModal(cdp, '#settings-reset-btn');
        await tapSelector(cdp, '#settings-reset-btn', vp, `${label}: Reset after edits`);
        const stillDirty = await readStoredPrefs(cdp);
        assert.equal(stillDirty.theme, 'night', `${label}: opening confirm must not reset theme`);
        await tapSelector(cdp, '#settings-reset-confirm', vp, `${label}: Confirm Reset`);

        const live = await readControls(cdp);
        const liveStored = await readStoredPrefs(cdp);
        assertDefaults(liveStored, live, `${label}: live after confirm`);
        const toast = await evalJson(cdp, `(() => {
          const el = document.getElementById('toast');
          return { hidden: Boolean(el && el.hidden), text: el ? el.textContent : '' };
        })()`);
        assert.equal(toast.hidden, false, `${label}: reset toast should show`);
        assert.equal(toast.text, getUiStrings('en').resetSettingsDone, `${label}: reset toast`);

        await reloadPersisted();
        const instantAfterReload = await evalJson(cdp, `document.getElementById('custom-word-instant').checked`);
        assert.equal(instantAfterReload, true, `${label}: #custom-word-instant after reload`);
        assert.equal(
          await evalJson(cdp, `document.body.classList.contains('theme-night')`),
          false,
          `${label}: night theme must not persist`
        );
        await openSettings();
        const reloaded = await readControls(cdp);
        const reloadedStored = await readStoredPrefs(cdp);
        assertDefaults(reloadedStored, reloaded, `${label}: after reload`);
      }
    });
  }
});
