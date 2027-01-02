import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ROOT_DIR,
  findChromiumBinary,
  startStaticServer,
  waitForDevToolsEndpoint,
} from '../scripts/capture-pain-evidence.mjs';

const VIEWPORTS = [
  { name: 'mobile-390x690', width: 390, height: 690, deviceScaleFactor: 2, mobile: true },
  { name: 'mobile-390x844', width: 390, height: 844, deviceScaleFactor: 2, mobile: true },
  { name: 'desktop-1280x800', width: 1280, height: 800, deviceScaleFactor: 1, mobile: false },
];

const SPEECH_SPY_SCRIPT = `
(() => {
  const spy = { spoken: [], cancelled: 0 };
  window.__speechSpy = spy;
  const fakeSynth = {
    getVoices: () => [],
    speaking: false,
    pending: false,
    paused: false,
    onvoiceschanged: null,
    addEventListener() {},
    removeEventListener() {},
    speak(utterance) {
      spy.spoken.push({
        text: utterance && utterance.text !== undefined ? String(utterance.text) : String(utterance ?? ''),
        lang: utterance && utterance.lang ? String(utterance.lang) : '',
      });
    },
    cancel() {
      spy.cancelled += 1;
    },
    pause() {},
    resume() {},
  };
  try {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      get: () => fakeSynth,
    });
  } catch {
    window.speechSynthesis = fakeSynth;
  }
  window.SpeechSynthesisUtterance = function SpeechSynthesisUtterance(text) {
    this.text = String(text ?? '');
    this.lang = '';
    this.rate = 1;
    this.pitch = 1;
    this.volume = 1;
    this.voice = null;
    this.onstart = null;
    this.onend = null;
    this.onerror = null;
  };
})();
`;

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    const listeners = new Map();
    let closed = false;

    const cleanup = (err) => {
      if (closed) return;
      closed = true;
      for (const [, p] of pending) {
        clearTimeout(p.timer);
        p.reject(err || new Error('CDP WebSocket closed'));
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
        on(eventName, handler) {
          if (!listeners.has(eventName)) listeners.set(eventName, new Set());
          listeners.get(eventName).add(handler);
        },
        off(eventName, handler) {
          listeners.get(eventName)?.delete(handler);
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
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (typeof msg.id === 'number') {
        const entry = pending.get(msg.id);
        if (!entry) return;
        pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) entry.reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
        else entry.resolve(msg.result);
      } else if (msg.method) {
        const handlers = listeners.get(msg.method);
        if (handlers) {
          for (const h of handlers) {
            try { h(msg.params); } catch {}
          }
        }
      }
    });

    ws.addEventListener('error', (err) => {
      if (!closed && pending.size === 0) reject(new Error(`CDP WebSocket error: ${err?.message || err}`));
      cleanup(new Error('CDP WebSocket error'));
    });

    ws.addEventListener('close', () => cleanup(new Error('CDP WebSocket closed')));
  });
}

async function launchChromium(chromePath) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'iris-letter-btns-e2e-'));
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
          const t = setTimeout(() => {
            try { proc.kill('SIGKILL'); } catch {}
            res();
          }, 2000);
          proc.once('exit', () => {
            clearTimeout(t);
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
    const msg = result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'Evaluation failed';
    throw new Error(`Browser eval error: ${msg}`);
  }
  return result.result?.value;
}

async function settle(cdp, delayMs = 80) {
  await evalJson(
    cdp,
    `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, ${delayMs}))))`
  );
}

async function waitForAppReady(cdp, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ready = await evalJson(
      cdp,
      `Boolean(document.querySelector('#tile-grid .word-tile') && document.querySelector('#btn-speak') && document.querySelector('#btn-undo') && document.querySelector('#btn-clear') && document.querySelector('#inline-letter-input'))`
    );
    if (ready) return;
    await new Promise((r) => setTimeout(r, 60));
  }
  throw new Error('Timed out waiting for IRIS UI to render');
}

async function getElementCenter(cdp, selector) {
  const info = await evalJson(
    cdp,
    `(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        width: r.width,
        height: r.height,
        top: r.top,
        bottom: r.bottom,
        left: r.left,
        right: r.right,
        disabled: Boolean(el.disabled),
        hidden: Boolean(el.hidden),
      };
    })()`
  );
  assert.ok(info, `Element not found: ${selector}`);
  assert.ok(info.width > 0 && info.height > 0, `Element has zero size: ${selector}`);
  return info;
}

async function tapAt(cdp, x, y, { mobile = false } = {}) {
  if (mobile) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, radiusX: 4, radiusY: 4, force: 1, id: 1 }],
    });
    await new Promise((r) => setTimeout(r, 20));
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
  } else {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x,
      y,
      button: 'none',
    });
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button: 'left',
      clickCount: 1,
    });
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button: 'left',
      clickCount: 1,
    });
  }
  await settle(cdp, 60);
}

async function tapSelector(cdp, selector, viewport) {
  await evalJson(
    cdp,
    `(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (el) el.scrollIntoView({ block: 'center', inline: 'center' });
    })()`
  );
  await settle(cdp, 40);
  const { cx, cy } = await getElementCenter(cdp, selector);
  await tapAt(cdp, cx, cy, viewport);
}

async function tapLetterKey(cdp, letter, viewport) {
  const selector = `#tile-grid .grid-letter-btn[data-letter="${letter.toUpperCase()}"]`;
  await tapSelector(cdp, selector, viewport);
}

async function tapStarterTileByText(cdp, text, viewport) {
  const selector = await evalJson(
    cdp,
    `(() => {
      const tiles = [...document.querySelectorAll('#tile-grid .word-tile')];
      const target = tiles.find((t) => (t.textContent || '').trim() === ${JSON.stringify(text)});
      if (!target) return null;
      const idx = tiles.indexOf(target);
      return '#tile-grid .word-tile:nth-of-type(' + (idx + 1) + ')';
    })()`
  );
  assert.ok(selector, `Could not find starter tile "${text}"`);
  await tapSelector(cdp, selector, viewport);
}

async function getUiState(cdp) {
  return evalJson(
    cdp,
    `(() => {
      const input = document.getElementById('inline-letter-input');
      const sentenceDisplay = document.getElementById('sentence-display');
      const sentenceContent = document.getElementById('sentence-content');
      const searchBar = document.getElementById('search-bar');
      const btnSpeak = document.getElementById('btn-speak');
      const btnUndo = document.getElementById('btn-undo');
      const btnClear = document.getElementById('btn-clear');
      return {
        isSearching: document.body.classList.contains('is-searching'),
        searchBarHidden: Boolean(searchBar?.hidden),
        inlineValue: input ? input.value : '',
        isEmptySentence: Boolean(sentenceDisplay?.classList.contains('is-empty')),
        sentenceText: sentenceDisplay?.classList.contains('is-empty')
          ? ''
          : (sentenceContent?.textContent || '').trim(),
        speakDisabled: Boolean(btnSpeak?.disabled),
        undoDisabled: Boolean(btnUndo?.disabled),
        clearDisabled: Boolean(btnClear?.disabled),
        undoAriaLabel: btnUndo?.getAttribute('aria-label') || '',
        spy: {
          spoken: [...(window.__speechSpy?.spoken || [])],
          cancelled: Number(window.__speechSpy?.cancelled || 0),
        },
      };
    })()`
  );
}

async function resetSpeechSpy(cdp) {
  await evalJson(cdp, `(() => { window.__speechSpy.spoken = []; window.__speechSpy.cancelled = 0; })()`);
}

async function waitForSpokenCall(cdp, minCount = 1, timeoutMs = 1500) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const count = await evalJson(cdp, `window.__speechSpy.spoken.length`);
    if (count >= minCount) return;
    await new Promise((r) => setTimeout(r, 40));
  }
}

async function auditMainButtonsGeometryAndHitTest(cdp) {
  return evalJson(
    cdp,
    `(() => {
      const round2 = (n) => Math.round(n * 100) / 100;
      const describeEl = (el) => {
        if (!el) return 'null';
        const id = el.id ? '#' + el.id : '';
        const cls = typeof el.className === 'string' && el.className.trim()
          ? '.' + el.className.trim().split(/\\s+/).join('.')
          : '';
        return el.tagName.toLowerCase() + id + cls;
      };
      const intersect = (a, b) => {
        const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        return ix > 1 && iy > 1
          ? { overlapWidth: round2(ix), overlapHeight: round2(iy) }
          : null;
      };

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const docOverflowX = document.documentElement.scrollWidth > vw + 1;
      const bodyOverflowX = document.body.scrollWidth > vw + 1;

      const btnIds = ['btn-speak', 'btn-undo', 'btn-clear'];
      const buttons = btnIds.map((id) => {
        const el = document.getElementById(id);
        if (!el) return { id, exists: false };
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const probePoints = [
          { label: 'center', x: cx, y: cy },
          { label: 'top-left', x: r.left + r.width * 0.2, y: r.top + r.height * 0.2 },
          { label: 'top-right', x: r.left + r.width * 0.8, y: r.top + r.height * 0.2 },
          { label: 'bottom-left', x: r.left + r.width * 0.2, y: r.top + r.height * 0.8 },
          { label: 'bottom-right', x: r.left + r.width * 0.8, y: r.top + r.height * 0.8 },
        ];
        const hitResults = probePoints.map((pt) => {
          const hit = document.elementFromPoint(pt.x, pt.y);
          return {
            point: pt.label,
            x: round2(pt.x),
            y: round2(pt.y),
            hit: describeEl(hit),
            ok: Boolean(hit && (hit === el || el.contains(hit))),
          };
        });

        const sentenceActions = el.closest('.sentence-actions');
        const sentenceBar = el.closest('.sentence-bar');
        const saRect = sentenceActions ? sentenceActions.getBoundingClientRect() : null;
        const sbRect = sentenceBar ? sentenceBar.getBoundingClientRect() : null;

        return {
          id,
          exists: true,
          visible: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0,
          disabled: Boolean(el.disabled),
          pointerEvents: cs.pointerEvents,
          rect: {
            left: round2(r.left),
            top: round2(r.top),
            right: round2(r.right),
            bottom: round2(r.bottom),
            width: round2(r.width),
            height: round2(r.height),
          },
          center: { x: round2(cx), y: round2(cy) },
          inViewport: r.left >= -1 && r.top >= -1 && r.right <= vw + 1 && r.bottom <= vh + 1,
          clippedInSentenceActions: saRect
            ? (r.left < saRect.left - 1 || r.top < saRect.top - 1 || r.right > saRect.right + 1 || r.bottom > saRect.bottom + 1)
            : false,
          clippedInSentenceBar: sbRect
            ? (r.left < sbRect.left - 1 || r.top < sbRect.top - 1 || r.right > sbRect.right + 1 || r.bottom > sbRect.bottom + 1)
            : false,
          textClipped: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
          hitResults,
          hitAllOk: hitResults.every((h) => h.ok),
        };
      });

      const overlaps = [];
      for (let i = 0; i < buttons.length; i++) {
        for (let j = i + 1; j < buttons.length; j++) {
          const a = buttons[i];
          const b = buttons[j];
          if (!a.exists || !b.exists) continue;
          const ov = intersect(a.rect, b.rect);
          if (ov) overlaps.push({ a: a.id, b: b.id, ...ov });
        }
      }

      const peerSelectors = [
        { name: '.top-bar', el: document.querySelector('.top-bar') },
        { name: '#search-bar', el: document.getElementById('search-bar') },
        { name: '#tile-grid', el: document.getElementById('tile-grid') },
        { name: '.sentence-field', el: document.querySelector('.sentence-field') },
      ];
      for (const peer of peerSelectors) {
        if (!peer.el) continue;
        const cs = getComputedStyle(peer.el);
        if (peer.el.hidden || cs.display === 'none' || cs.visibility === 'hidden') continue;
        const pr = peer.el.getBoundingClientRect();
        if (pr.width <= 0 || pr.height <= 0) continue;
        for (const btn of buttons) {
          if (!btn.exists) continue;
          const ov = intersect(btn.rect, pr);
          if (ov) overlaps.push({ a: btn.id, b: peer.name, ...ov });
        }
      }

      const sentenceBar = document.querySelector('.sentence-bar');
      const sentenceActions = document.querySelector('.sentence-actions');
      const searchBar = document.getElementById('search-bar');
      const topBar = document.querySelector('.top-bar');

      return {
        viewport: { width: vw, height: vh },
        docOverflowX,
        bodyOverflowX,
        searchBarVisible: Boolean(searchBar && !searchBar.hidden && getComputedStyle(searchBar).display !== 'none'),
        sentenceBarRect: sentenceBar ? sentenceBar.getBoundingClientRect().toJSON() : null,
        sentenceActionsRect: sentenceActions ? sentenceActions.getBoundingClientRect().toJSON() : null,
        topBarRect: topBar ? topBar.getBoundingClientRect().toJSON() : null,
        searchBarRect: searchBar ? searchBar.getBoundingClientRect().toJSON() : null,
        buttons,
        overlaps,
      };
    })()`
  );
}

function assertCleanButtonsAudit(audit, label) {
  assert.equal(audit.searchBarVisible, true, `${label}: #search-bar must be visible`);
  assert.equal(audit.docOverflowX, false, `${label}: document must not overflow horizontally`);
  assert.equal(audit.bodyOverflowX, false, `${label}: body must not overflow horizontally`);
  assert.deepEqual(
    audit.overlaps,
    [],
    `${label}: unexpected bounding-box overlaps: ${JSON.stringify(audit.overlaps)}`
  );

  for (const btn of audit.buttons) {
    assert.equal(btn.exists, true, `${label}: #${btn.id} must exist`);
    assert.equal(btn.visible, true, `${label}: #${btn.id} must be visible`);
    assert.equal(btn.disabled, false, `${label}: #${btn.id} must be enabled when letters are typed`);
    assert.notEqual(btn.pointerEvents, 'none', `${label}: #${btn.id} must accept pointer events`);
    assert.equal(
      btn.inViewport,
      true,
      `${label}: #${btn.id} must fit inside viewport (${JSON.stringify(btn.rect)} vs ${JSON.stringify(audit.viewport)})`
    );
    assert.equal(
      btn.clippedInSentenceActions,
      false,
      `${label}: #${btn.id} must not be clipped by .sentence-actions`
    );
    assert.equal(
      btn.clippedInSentenceBar,
      false,
      `${label}: #${btn.id} must not be clipped by .sentence-bar`
    );
    assert.equal(
      btn.textClipped,
      false,
      `${label}: #${btn.id} label/icon must not overflow or clip inside button (${JSON.stringify(btn.rect)})`
    );
    assert.equal(
      btn.hitAllOk,
      true,
      `${label}: #${btn.id} failed elementFromPoint hit-testing: ${JSON.stringify(btn.hitResults)}`
    );
  }
}

describe('Letter panel main buttons E2E (live headless Chromium)', () => {
  let server;
  let browser;
  let cdp;

  before(async () => {
    const chromePath = findChromiumBinary();
    server = await startStaticServer(ROOT_DIR);
    browser = await launchChromium(chromePath);
    cdp = browser.cdp;

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: SPEECH_SPY_SCRIPT });
  });

  after(async () => {
    if (browser) await browser.shutdown();
    if (server) await server.close();
  });

  async function loadFreshAppForViewport(vp) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: vp.deviceScaleFactor,
      mobile: vp.mobile,
    });
    await cdp.send('Emulation.setTouchEmulationEnabled', vp.mobile
      ? { enabled: true, maxTouchPoints: 5 }
      : { enabled: false });
    await cdp.send('Page.navigate', { url: server.url });
    await waitForAppReady(cdp);
    await evalJson(cdp, `(() => { try { localStorage.clear(); } catch {} })()`);
    await cdp.send('Page.reload', { ignoreCache: true });
    await waitForAppReady(cdp);
    await settle(cdp, 120);
  }

  for (const vp of VIEWPORTS) {
    it(`${vp.name}: ONLY typed letters — Speak, Undo, Clear enabled, unclipped, hit-test clean, and respond to real taps`, async () => {
      await loadFreshAppForViewport(vp);

      // Open letter panel via real tap on #inline-letter-input
      await tapSelector(cdp, '#inline-letter-input', vp);
      let state = await getUiState(cdp);
      assert.equal(state.isSearching, true, `${vp.name}: letter panel should open on tap`);
      assert.equal(state.searchBarHidden, false, `${vp.name}: #search-bar should be visible`);
      assert.equal(state.isEmptySentence, true, `${vp.name}: sentence should start empty`);

      // Spell "wat" via real coordinate taps on A-Z grid keys
      await tapLetterKey(cdp, 'W', vp);
      await tapLetterKey(cdp, 'A', vp);
      await tapLetterKey(cdp, 'T', vp);

      state = await getUiState(cdp);
      assert.equal(state.inlineValue, 'wat', `${vp.name}: typed letters should be "wat"`);
      assert.equal(state.isEmptySentence, true, `${vp.name}: sentence must still be empty`);

      const audit = await auditMainButtonsGeometryAndHitTest(cdp);
      assertCleanButtonsAudit(audit, `${vp.name} [letters-only]`);

      // Real tap on #btn-speak -> speaks typed letters
      await resetSpeechSpy(cdp);
      await tapSelector(cdp, '#btn-speak', vp);
      await waitForSpokenCall(cdp, 1);
      state = await getUiState(cdp);
      assert.ok(
        state.spy.spoken.length >= 1,
        `${vp.name}: expected #btn-speak to call speechSynthesis.speak for typed letters`
      );
      assert.match(
        state.spy.spoken[0].text.toLowerCase(),
        /\bwat\b/,
        `${vp.name}: expected spoken text to include "wat", got ${JSON.stringify(state.spy.spoken)}`
      );

      // Real taps on #btn-undo -> deletes one letter per tap
      await tapSelector(cdp, '#btn-undo', vp);
      state = await getUiState(cdp);
      assert.equal(state.inlineValue, 'wa', `${vp.name}: 1st Undo tap should delete 1 letter ("wat" -> "wa")`);
      assert.equal(state.isSearching, true, `${vp.name}: letter panel should stay open after Undo`);
      assert.equal(state.isEmptySentence, true, `${vp.name}: sentence should remain empty`);

      await tapSelector(cdp, '#btn-undo', vp);
      state = await getUiState(cdp);
      assert.equal(state.inlineValue, 'w', `${vp.name}: 2nd Undo tap should delete 1 letter ("wa" -> "w")`);

      // Real tap on #btn-clear -> clears typed letters and cancels speech
      await resetSpeechSpy(cdp);
      await tapSelector(cdp, '#btn-clear', vp);
      state = await getUiState(cdp);
      assert.equal(state.inlineValue, '', `${vp.name}: Clear should clear typed letters`);
      assert.equal(state.isEmptySentence, true, `${vp.name}: sentence should remain empty after Clear`);
      assert.ok(
        state.spy.cancelled >= 1,
        `${vp.name}: Clear should call speechSynthesis.cancel() (got ${state.spy.cancelled})`
      );
    });

    it(`${vp.name}: BOTH sentence tokens and typed letters — Speak, Undo, Clear enabled, unclipped, hit-test clean, and respond to real taps`, async () => {
      await loadFreshAppForViewport(vp);

      // Build a sentence via real taps on starter tiles
      await tapStarterTileByText(cdp, 'I', vp);
      await tapStarterTileByText(cdp, 'want', vp);

      let state = await getUiState(cdp);
      assert.equal(state.isEmptySentence, false, `${vp.name}: sentence should have tokens`);
      assert.match(state.sentenceText, /I\s+want/i, `${vp.name}: sentence should contain "I want", got "${state.sentenceText}"`);

      // Open letter panel and spell "wat"
      await tapSelector(cdp, '#inline-letter-input', vp);
      await tapLetterKey(cdp, 'W', vp);
      await tapLetterKey(cdp, 'A', vp);
      await tapLetterKey(cdp, 'T', vp);

      state = await getUiState(cdp);
      assert.equal(state.isSearching, true, `${vp.name}: letter panel should be open`);
      assert.equal(state.inlineValue, 'wat', `${vp.name}: typed letters should be "wat"`);
      assert.match(state.sentenceText, /I\s+want/i, `${vp.name}: sentence tokens must remain intact`);

      const audit = await auditMainButtonsGeometryAndHitTest(cdp);
      assertCleanButtonsAudit(audit, `${vp.name} [tokens+letters]`);

      // Real tap on #btn-speak -> speaks combined sentence + typed letters
      await resetSpeechSpy(cdp);
      await tapSelector(cdp, '#btn-speak', vp);
      await waitForSpokenCall(cdp, 1);
      state = await getUiState(cdp);
      assert.ok(
        state.spy.spoken.length >= 1,
        `${vp.name}: expected #btn-speak to call speechSynthesis.speak for combined text`
      );
      const spokenCombined = state.spy.spoken[0].text.toLowerCase();
      assert.match(
        spokenCombined,
        /\bi\b.*\bwant\b.*\bwat\b/,
        `${vp.name}: expected spoken text to combine sentence tokens and typed letters, got ${JSON.stringify(state.spy.spoken)}`
      );

      // Real taps on #btn-undo -> deletes letters one by one, then pops last sentence token
      await tapSelector(cdp, '#btn-undo', vp);
      state = await getUiState(cdp);
      assert.equal(state.inlineValue, 'wa', `${vp.name}: 1st Undo deletes "t"`);
      assert.match(state.sentenceText, /I\s+want/i, `${vp.name}: sentence untouched on 1st Undo`);

      await tapSelector(cdp, '#btn-undo', vp);
      state = await getUiState(cdp);
      assert.equal(state.inlineValue, 'w', `${vp.name}: 2nd Undo deletes "a"`);
      assert.match(state.sentenceText, /I\s+want/i, `${vp.name}: sentence untouched on 2nd Undo`);

      await tapSelector(cdp, '#btn-undo', vp);
      state = await getUiState(cdp);
      assert.equal(state.inlineValue, '', `${vp.name}: 3rd Undo deletes "w"`);
      assert.match(state.sentenceText, /I\s+want/i, `${vp.name}: sentence untouched when last letter deleted`);

      await tapSelector(cdp, '#btn-undo', vp);
      state = await getUiState(cdp);
      assert.equal(state.inlineValue, '', `${vp.name}: query stays empty after token pop`);
      assert.equal(state.sentenceText, 'I', `${vp.name}: 4th Undo pops last sentence token ("I want" -> "I")`);

      // Re-type a letter so both sentence token and typed letters are present before Clear
      await tapLetterKey(cdp, 'M', vp);
      state = await getUiState(cdp);
      assert.equal(state.inlineValue, 'm', `${vp.name}: should re-type "m"`);
      assert.equal(state.sentenceText, 'I', `${vp.name}: token "I" should remain`);

      // Real tap on #btn-clear -> clears letters and tokens and calls speechSynthesis.cancel()
      await resetSpeechSpy(cdp);
      await tapSelector(cdp, '#btn-clear', vp);
      state = await getUiState(cdp);
      assert.equal(state.inlineValue, '', `${vp.name}: Clear should clear typed letters`);
      assert.equal(state.isEmptySentence, true, `${vp.name}: Clear should clear sentence tokens`);
      assert.ok(
        state.spy.cancelled >= 1,
        `${vp.name}: Clear should call speechSynthesis.cancel() (got ${state.spy.cancelled})`
      );
    });
  }
});
