import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { EN_UI, SUPPORTED_LANGUAGES, getUiStrings } from '../predictions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const stylesCss = fs.readFileSync(path.join(rootDir, 'styles.css'), 'utf8');
const appJs = fs.readFileSync(path.join(rootDir, 'app.js'), 'utf8');

function extractSection(text, startMarker, endMarker) {
  const start = text.indexOf(startMarker);
  assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
  const end = endMarker ? text.indexOf(endMarker, start + startMarker.length) : text.length;
  assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
  return text.slice(start, end);
}

function createFakeElement() {
  const attrs = new Map();
  const classes = new Set();
  return {
    hidden: false,
    title: '',
    textContent: '',
    innerHTML: '',
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k) ?? null; },
    classList: {
      toggle(name, force) {
        const shouldAdd = force === undefined ? !classes.has(name) : Boolean(force);
        if (shouldAdd) classes.add(name);
        else classes.delete(name);
      },
      contains(name) { return classes.has(name); },
    },
  };
}

function loadFullscreenHarness({ doc, win, nav, btnEl, iconEl, labelEl, lang = 'en' } = {}) {
  const src = extractSection(
    appJs,
    '// ── Fullscreen Capability & Toggle ─────────────────────',
    '// ── Voices & Language-Aware Speech Synthesis ───────────'
  );
  const tips = [];
  const sandbox = {
    document: doc,
    window: win,
    navigator: nav,
    elBtnFullscreen: btnEl ?? createFakeElement(),
    elFullscreenIcon: iconEl ?? createFakeElement(),
    elLblFullscreen: labelEl ?? createFakeElement(),
    prefs: { lang },
    getUiStrings,
    showToast: (msg, durationMs) => { tips.push({ msg, durationMs }); },
  };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return {
    sandbox,
    isStandaloneMode: (w, n) => sandbox.isStandaloneMode(w, n),
    isIPhoneDevice: (n) => sandbox.isIPhoneDevice(n),
    getFullscreenElement: (d) => sandbox.getFullscreenElement(d),
    getFullscreenCapability: (opts) => ({ ...sandbox.getFullscreenCapability(opts) }),
    updateFullscreenUI: () => sandbox.updateFullscreenUI(),
    toggleFullscreen: (opts) => sandbox.toggleFullscreen(opts),
    getTipCalls: () => tips,
    btnEl: sandbox.elBtnFullscreen,
    iconEl: sandbox.elFullscreenIcon,
    labelEl: sandbox.elLblFullscreen,
    constants: {
      expandSvg: vm.runInContext('FULLSCREEN_EXPAND_SVG', sandbox),
      compressSvg: vm.runInContext('FULLSCREEN_COMPRESS_SVG', sandbox),
    },
  };
}

function makeWin({ standalone = false, throwMatchMedia = false } = {}) {
  return {
    matchMedia(query) {
      if (throwMatchMedia) throw new Error('matchMedia unavailable');
      return {
        matches: query === '(display-mode: standalone)' ? standalone : false,
        addEventListener() {},
      };
    },
  };
}

describe('index.html Fullscreen toggle button contract', () => {
  const topActions = extractSection(indexHtml, '<div class="top-actions">', '</div>');

  it('places #btn-fullscreen inside .top-actions beside Recent, Type, Night, and Settings', () => {
    for (const id of ['btn-history', 'btn-keyboard', 'btn-theme', 'btn-fullscreen', 'btn-settings']) {
      assert.ok(topActions.includes(`id="${id}"`), `Missing #${id} in .top-actions`);
    }
    const btnStart = topActions.indexOf('id="btn-fullscreen"');
    const openTag = topActions.slice(topActions.lastIndexOf('<button', btnStart), topActions.indexOf('>', btnStart) + 1);
    assert.match(openTag, /type="button"/);
    assert.match(openTag, /class="icon-btn"/);
    assert.match(openTag, /aria-label="Enter full screen"/);
    assert.match(openTag, /aria-pressed="false"/);
    assert.match(openTag, /title="Enter full screen"/);
    assert.match(topActions, /id="fullscreen-icon"/);
    assert.match(topActions, /id="lbl-fullscreen">Enter full screen<\/span>/);
  });

  it('exposes #toast as a polite live region for the iPhone fullscreen tip', () => {
    assert.match(indexHtml, /id="toast"[^>]*role="status"[^>]*aria-live="polite"[^>]*hidden/);
  });
});

describe('styles.css Fullscreen toggle styling contract', () => {
  it('guards hidden state and enforces >=44px touch target', () => {
    assert.match(stylesCss, /\.icon-btn\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
    const fsBlock = extractSection(stylesCss, '#btn-fullscreen {', '}');
    assert.match(fsBlock, /min-width:\s*44px/);
    assert.match(fsBlock, /min-height:\s*44px/);

    const desktopIconBtn = extractSection(stylesCss, '.icon-btn {', '}');
    assert.match(desktopIconBtn, /min-height:\s*52px/);
    assert.match(desktopIconBtn, /min-width:\s*56px/);

    const mobileSection = extractSection(stylesCss, '@media (max-width: 720px)', '@media (max-width: 720px) and (max-height: 740px)');
    const mobileBtn = extractSection(mobileSection, '\n  .icon-btn {', '}');
    assert.match(mobileBtn, /min-height:\s*46px/);
    assert.match(mobileBtn, /min-width:\s*44px/);

    const shortSection = extractSection(stylesCss, '@media (max-width: 720px) and (max-height: 740px)', 'input[type="range"]');
    const shortBtn = extractSection(shortSection, '\n  .icon-btn {', '}');
    assert.match(shortBtn, /min-height:\s*44px/);
    assert.match(shortBtn, /min-width:\s*44px/);

    const narrowPhoneSection = extractSection(stylesCss, '@media (max-width: 440px)', '@media (max-width: 380px)');
    const narrowBtn = extractSection(narrowPhoneSection, '.top-actions .icon-btn {', '}');
    const narrowFs = extractSection(narrowPhoneSection, '.top-bar #btn-fullscreen {', '}');
    assert.match(narrowBtn, /min-width:\s*44px/);
    assert.match(narrowBtn, /min-height:\s*44px/);
    assert.match(narrowFs, /min-width:\s*44px/);
    assert.match(narrowFs, /min-height:\s*44px/);

    const foldSection = extractSection(stylesCss, '@media (max-width: 860px) and (min-width: 601px)', '@media (max-width: 600px)');
    const foldFs = extractSection(foldSection, '.top-bar #btn-fullscreen {', '}');
    assert.match(foldFs, /min-width:\s*44px/);
    assert.match(foldFs, /min-height:\s*52px/);
    assert.match(foldSection, /\.top-bar #btn-fullscreen \.btn-label\s*\{\s*display:\s*none;\s*\}/);

    const landscapeSection = extractSection(stylesCss, '@media (max-height: 520px) and (orientation: landscape)', null);
    const landscapeFs = extractSection(landscapeSection, '.top-bar .icon-btn,', '}');
    assert.match(landscapeFs, /min-height:\s*44px/);
    assert.match(landscapeFs, /min-width:\s*44px/);
    const landscapeLevelBtn = extractSection(landscapeSection, 'body[data-support-level="essential"] .top-actions .icon-btn,', '}');
    assert.match(landscapeLevelBtn, /min-height:\s*44px/);
    assert.match(landscapeLevelBtn, /min-width:\s*44px/);
    assert.match(landscapeSection, /\.top-bar #btn-fullscreen \.btn-label[\s\S]*?display:\s*none;/);
    assert.match(stylesCss, /body\.is-translating \.top-bar #btn-fullscreen \.btn-label\s*\{\s*display:\s*none;\s*\}/);
  });

  it('fits .app-shell cleanly in fullscreen and wraps .toast on narrow viewports', () => {
    assert.match(stylesCss, /html:fullscreen\s+\.app-shell,\s*html:-webkit-full-screen\s+\.app-shell/);
    const toastBlock = extractSection(stylesCss, '.toast {', '}');
    assert.match(toastBlock, /max-width:\s*calc\(100vw - 24px\)/);
  });
});

describe('app.js Fullscreen wiring contract', () => {
  it('wires click, fullscreenchange, webkitfullscreenchange, fullscreenerror, webkitfullscreenerror, standalone change, and toast dismiss', () => {
    assert.match(appJs, /elBtnFullscreen\.addEventListener\('click',\s*\(\)\s*=>\s*\{\s*toggleFullscreen\(\);\s*\}\);/);
    assert.match(appJs, /document\.addEventListener\('fullscreenchange',\s*updateFullscreenUI\);/);
    assert.match(appJs, /document\.addEventListener\('webkitfullscreenchange',\s*updateFullscreenUI\);/);
    assert.match(appJs, /document\.addEventListener\('fullscreenerror',\s*updateFullscreenUI\);/);
    assert.match(appJs, /document\.addEventListener\('webkitfullscreenerror',\s*updateFullscreenUI\);/);
    assert.match(appJs, /window\.matchMedia\('\(display-mode:\s*standalone\)'\)/);
    assert.match(appJs, /standaloneMediaQuery\.addEventListener\('change',\s*updateFullscreenUI\);/);
    assert.match(appJs, /updateFullscreenUI\(\);\s*renderAll\(\);/);
    assert.match(appJs, /elToast\.addEventListener\('click'/);
  });
});

describe('Fullscreen capability & visibility decision (behavioral)', () => {
  const h = loadFullscreenHarness({
    doc: { documentElement: {}, fullscreenEnabled: false },
    win: makeWin({ standalone: false }),
    nav: { userAgent: 'Mozilla/5.0' },
  });

  it('returns api mode when standard Fullscreen API is supported', () => {
    const cap = h.getFullscreenCapability({
      doc: {
        fullscreenEnabled: true,
        fullscreenElement: null,
        exitFullscreen() {},
        documentElement: { requestFullscreen() {} },
      },
      win: makeWin({ standalone: false }),
      nav: { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/120.0' },
    });
    assert.deepEqual(cap, { mode: 'api', visible: true, supported: true, isFullscreen: false, tip: '' });
  });

  it('returns api mode with isFullscreen=true when webkitFullscreenElement is active', () => {
    const cap = h.getFullscreenCapability({
      doc: {
        fullscreenEnabled: false,
        webkitFullscreenEnabled: true,
        webkitFullscreenElement: {},
        webkitExitFullscreen() {},
        documentElement: { webkitRequestFullscreen() {} },
      },
      win: makeWin({ standalone: false }),
      nav: { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/605.1' },
    });
    assert.deepEqual(cap, { mode: 'api', visible: true, supported: true, isFullscreen: true, tip: '' });
  });

  it('returns api mode when standard fullscreenEnabled is false but webkit is enabled', () => {
    const cap = h.getFullscreenCapability({
      doc: {
        fullscreenEnabled: false,
        webkitFullscreenEnabled: true,
        fullscreenElement: null,
        exitFullscreen() {},
        webkitExitFullscreen() {},
        documentElement: { requestFullscreen() {}, webkitRequestFullscreen() {} },
      },
      win: makeWin({ standalone: false }),
      nav: { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/605.1' },
    });
    assert.equal(cap.mode, 'api');
    assert.equal(cap.visible, true);
    assert.equal(cap.supported, true);
  });

  it('returns tip mode on non-standalone iPhone Safari without Fullscreen API', () => {
    const cap = h.getFullscreenCapability({
      doc: {
        fullscreenEnabled: false,
        documentElement: {},
      },
      win: makeWin({ standalone: false }),
      nav: {
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1',
        standalone: false,
      },
    });
    assert.equal(cap.mode, 'tip');
    assert.equal(cap.visible, true);
    assert.equal(cap.supported, false);
    assert.equal(cap.tip, 'For Fullscreen on iPhone: tap Share → Add to Home Screen');
  });

  it('returns hidden mode when running in standalone PWA mode via matchMedia', () => {
    const cap = h.getFullscreenCapability({
      doc: {
        fullscreenEnabled: true,
        exitFullscreen() {},
        documentElement: { requestFullscreen() {} },
      },
      win: makeWin({ standalone: true }),
      nav: { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/120.0' },
    });
    assert.deepEqual(cap, { mode: 'hidden', visible: false, supported: false, isFullscreen: false, tip: '' });
  });

  it('returns hidden mode on iPhone when navigator.standalone is true', () => {
    const cap = h.getFullscreenCapability({
      doc: { documentElement: {} },
      win: makeWin({ standalone: false }),
      nav: {
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1',
        standalone: true,
      },
    });
    assert.deepEqual(cap, { mode: 'hidden', visible: false, supported: false, isFullscreen: false, tip: '' });
  });

  it('returns hidden mode on non-iPhone browsers without Fullscreen API and handles throwing matchMedia', () => {
    const cap = h.getFullscreenCapability({
      doc: { documentElement: {} },
      win: makeWin({ throwMatchMedia: true }),
      nav: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) CustomBrowser/1.0' },
    });
    assert.deepEqual(cap, { mode: 'hidden', visible: false, supported: false, isFullscreen: false, tip: '' });
  });

  it('requires matching request/exit API pairs under mixed standard and WebKit availability', () => {
    const stdReqOnlyWithWebkitExit = h.getFullscreenCapability({
      doc: {
        fullscreenEnabled: true,
        webkitFullscreenEnabled: true,
        fullscreenElement: null,
        webkitExitFullscreen() {},
        documentElement: { requestFullscreen() {} },
      },
      win: makeWin({ standalone: false }),
      nav: { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/120.0' },
    });
    assert.deepEqual(stdReqOnlyWithWebkitExit, { mode: 'hidden', visible: false, supported: false, isFullscreen: false, tip: '' });

    const webkitReqOnlyWithStdExit = h.getFullscreenCapability({
      doc: {
        fullscreenEnabled: true,
        webkitFullscreenEnabled: true,
        fullscreenElement: null,
        exitFullscreen() {},
        documentElement: { webkitRequestFullscreen() {} },
      },
      win: makeWin({ standalone: false }),
      nav: { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/605.1' },
    });
    assert.deepEqual(webkitReqOnlyWithStdExit, { mode: 'hidden', visible: false, supported: false, isFullscreen: false, tip: '' });

    const stdReqOnlyOnIPhone = h.getFullscreenCapability({
      doc: {
        fullscreenEnabled: true,
        fullscreenElement: null,
        documentElement: { requestFullscreen() {} },
      },
      win: makeWin({ standalone: false }),
      nav: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1' },
    });
    assert.equal(stdReqOnlyOnIPhone.mode, 'tip');
    assert.equal(stdReqOnlyOnIPhone.visible, true);
    assert.equal(stdReqOnlyOnIPhone.tip, EN_UI.fullscreenIosFallback);
  });
});

describe('toggleFullscreen and updateFullscreenUI (behavioral)', () => {
  it('calls standard requestFullscreen/exitFullscreen and updates icon and aria-pressed', async () => {
    let calls = [];
    const doc = {
      fullscreenEnabled: true,
      fullscreenElement: null,
      documentElement: {
        async requestFullscreen() {
          calls.push('request');
          doc.fullscreenElement = doc.documentElement;
        },
      },
      async exitFullscreen() {
        calls.push('exit');
        doc.fullscreenElement = null;
      },
    };
    const h = loadFullscreenHarness({
      doc,
      win: makeWin({ standalone: false }),
      nav: { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/120.0' },
    });

    h.updateFullscreenUI();
    assert.equal(h.btnEl.hidden, false);
    assert.equal(h.btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(h.btnEl.getAttribute('aria-label'), EN_UI.fullscreenEnter);
    assert.equal(h.iconEl.innerHTML, h.constants.expandSvg);
    assert.equal(h.labelEl.textContent, EN_UI.fullscreenEnter);

    const enterRes = await h.toggleFullscreen({ doc, win: makeWin(), nav: { userAgent: 'Android' } });
    assert.equal(enterRes, 'enter');
    assert.deepEqual(calls, ['request']);

    h.updateFullscreenUI();
    assert.equal(h.btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(h.btnEl.getAttribute('aria-label'), EN_UI.fullscreenExit);
    assert.equal(h.btnEl.title, EN_UI.fullscreenExit);
    assert.equal(h.btnEl.classList.contains('is-active'), true);
    assert.equal(h.iconEl.innerHTML, h.constants.compressSvg);
    assert.equal(h.labelEl.textContent, EN_UI.fullscreenExit);

    const exitRes = await h.toggleFullscreen({ doc, win: makeWin(), nav: { userAgent: 'Android' } });
    assert.equal(exitRes, 'exit');
    assert.deepEqual(calls, ['request', 'exit']);

    h.updateFullscreenUI();
    assert.equal(h.btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(h.iconEl.innerHTML, h.constants.expandSvg);
  });

  it('falls back to webkitRequestFullscreen/webkitExitFullscreen when standard API is unavailable or disabled', async () => {
    let calls = [];
    const doc = {
      fullscreenEnabled: false,
      webkitFullscreenEnabled: true,
      fullscreenElement: null,
      webkitFullscreenElement: null,
      documentElement: {
        requestFullscreen() { throw new Error('Should not call disabled standard API'); },
        webkitRequestFullscreen() {
          calls.push('webkitRequest');
          doc.webkitFullscreenElement = doc.documentElement;
        },
      },
      webkitExitFullscreen() {
        calls.push('webkitExit');
        doc.webkitFullscreenElement = null;
      },
    };
    const nav = { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/605.1' };
    const win = makeWin({ standalone: false });
    const h = loadFullscreenHarness({ doc, win, nav });

    const enterRes = await h.toggleFullscreen({ doc, win, nav });
    assert.equal(enterRes, 'enter');
    assert.deepEqual(calls, ['webkitRequest']);

    h.updateFullscreenUI();
    assert.equal(h.btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(h.iconEl.innerHTML, h.constants.compressSvg);

    const exitRes = await h.toggleFullscreen({ doc, win, nav });
    assert.equal(exitRes, 'exit');
    assert.deepEqual(calls, ['webkitRequest', 'webkitExit']);
  });

  it('shows the one-tap iPhone tip instead of failing silently', async () => {
    const doc = { fullscreenEnabled: false, documentElement: {} };
    const win = makeWin({ standalone: false });
    const nav = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1', standalone: false };
    const h = loadFullscreenHarness({ doc, win, nav });

    h.updateFullscreenUI();
    assert.equal(h.btnEl.hidden, false);
    assert.equal(h.btnEl.title, 'For Fullscreen on iPhone: tap Share → Add to Home Screen');

    const res = await h.toggleFullscreen({ doc, win, nav });
    assert.equal(res, 'tip');
    assert.equal(h.getTipCalls().length, 1);
    assert.equal(h.getTipCalls()[0].msg, 'For Fullscreen on iPhone: tap Share → Add to Home Screen');
    assert.ok(h.getTipCalls()[0].durationMs >= 4000);
  });

  it('hides the button and no-ops toggle when running in standalone PWA mode', async () => {
    const doc = {
      fullscreenEnabled: true,
      exitFullscreen() { throw new Error('Should not exit in standalone'); },
      documentElement: { requestFullscreen() { throw new Error('Should not request in standalone'); } },
    };
    const win = makeWin({ standalone: true });
    const nav = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1', standalone: true };
    const h = loadFullscreenHarness({ doc, win, nav });

    h.updateFullscreenUI();
    assert.equal(h.btnEl.hidden, true);

    const res = await h.toggleFullscreen({ doc, win, nav });
    assert.equal(res, 'hidden');
    assert.equal(h.getTipCalls().length, 0);
  });

  it('falls back to iPhone tip if requestFullscreen rejects on iPhone, and returns error on desktop', async () => {
    const doc = {
      fullscreenEnabled: true,
      fullscreenElement: null,
      exitFullscreen() {},
      documentElement: { async requestFullscreen() { throw new Error('Permission denied'); } },
    };
    const win = makeWin({ standalone: false });
    const iphoneNav = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)' };
    const desktopNav = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
    const h = loadFullscreenHarness({ doc, win, nav: iphoneNav });

    const r1 = await h.toggleFullscreen({ doc, win, nav: iphoneNav });
    assert.equal(r1, 'tip');
    assert.equal(h.getTipCalls().length, 1);

    const r2 = await h.toggleFullscreen({ doc, win, nav: desktopNav });
    assert.equal(r2, 'error');
    assert.equal(h.getTipCalls().length, 1);
  });

  it('uses localized fullscreen enter/exit and iPhone fallback strings for all 12 languages', async () => {
    assert.equal(EN_UI.fullscreenEnter, 'Enter full screen');
    assert.equal(EN_UI.fullscreenExit, 'Exit full screen');
    assert.equal(SUPPORTED_LANGUAGES.length, 12);

    for (const { code } of SUPPORTED_LANGUAGES) {
      const ui = getUiStrings(code);
      assert.ok(ui.fullscreenEnter && ui.fullscreenEnter.trim().length > 0, `${code}: fullscreenEnter missing`);
      assert.ok(ui.fullscreenExit && ui.fullscreenExit.trim().length > 0, `${code}: fullscreenExit missing`);
      assert.notEqual(ui.fullscreenEnter, ui.fullscreenExit, `${code}: enter and exit labels must differ`);
      assert.doesNotMatch(ui.fullscreenIosFallback, /gesture.*disable|disable.*gesture|lock.*screen|prevent.*swipe/i, `${code}: fallback must not promise disabled OS gestures`);

      const doc = {
        fullscreenEnabled: true,
        fullscreenElement: null,
        documentElement: {
          async requestFullscreen() { doc.fullscreenElement = doc.documentElement; },
        },
        async exitFullscreen() { doc.fullscreenElement = null; },
      };
      const nav = { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/120.0' };
      const win = makeWin({ standalone: false });
      const h = loadFullscreenHarness({ doc, win, nav, lang: code });

      h.updateFullscreenUI();
      assert.equal(h.btnEl.getAttribute('aria-label'), ui.fullscreenEnter);
      assert.equal(h.btnEl.title, ui.fullscreenEnter);
      assert.equal(h.labelEl.textContent, ui.fullscreenEnter);
      assert.equal(h.btnEl.getAttribute('aria-pressed'), 'false');

      await h.toggleFullscreen({ doc, win, nav });
      assert.equal(h.btnEl.getAttribute('aria-label'), ui.fullscreenExit);
      assert.equal(h.btnEl.title, ui.fullscreenExit);
      assert.equal(h.labelEl.textContent, ui.fullscreenExit);
      assert.equal(h.btnEl.getAttribute('aria-pressed'), 'true');
      assert.equal(h.iconEl.innerHTML, h.constants.compressSvg);

      const iphoneDoc = { fullscreenEnabled: false, documentElement: {} };
      const iphoneNav = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)' };
      const hTip = loadFullscreenHarness({ doc: iphoneDoc, win, nav: iphoneNav, lang: code });
      hTip.updateFullscreenUI();
      assert.equal(hTip.btnEl.title, ui.fullscreenIosFallback);
      assert.equal(hTip.btnEl.getAttribute('aria-label'), ui.fullscreenEnter);
      assert.equal(hTip.btnEl.getAttribute('aria-pressed'), 'false');
      const res = await hTip.toggleFullscreen({ doc: iphoneDoc, win, nav: iphoneNav });
      assert.equal(res, 'tip');
      assert.equal(hTip.getTipCalls()[0].msg, ui.fullscreenIosFallback);
    }
  });

  it('requests navigationUI: hide on Android, retries without options only on TypeError, and omits options on non-Android/WebKit', async () => {
    const androidCalls = [];
    const androidDoc = {
      fullscreenEnabled: true,
      fullscreenElement: null,
      documentElement: {
        async requestFullscreen(opts) {
          androidCalls.push(opts);
          androidDoc.fullscreenElement = androidDoc.documentElement;
        },
      },
      async exitFullscreen() { androidDoc.fullscreenElement = null; },
    };
    const androidNav = { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/124.0 Mobile Safari/537.36' };
    const win = makeWin({ standalone: false });
    const hAndroid = loadFullscreenHarness({ doc: androidDoc, win, nav: androidNav });

    assert.equal(await hAndroid.toggleFullscreen({ doc: androidDoc, win, nav: androidNav }), 'enter');
    assert.deepEqual(androidCalls.map(o => ({ ...o })), [{ navigationUI: 'hide' }]);
    assert.equal(hAndroid.btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(hAndroid.iconEl.innerHTML, hAndroid.constants.compressSvg);

    const typeErrCalls = [];
    const typeErrDoc = {
      fullscreenEnabled: true,
      fullscreenElement: null,
      documentElement: {
        async requestFullscreen(opts) {
          typeErrCalls.push(opts);
          if (opts !== undefined) {
            const err = new TypeError('Invalid option');
            throw err;
          }
          typeErrDoc.fullscreenElement = typeErrDoc.documentElement;
        },
      },
      async exitFullscreen() { typeErrDoc.fullscreenElement = null; },
    };
    const hTypeErr = loadFullscreenHarness({ doc: typeErrDoc, win, nav: androidNav });
    assert.equal(await hTypeErr.toggleFullscreen({ doc: typeErrDoc, win, nav: androidNav }), 'enter');
    assert.deepEqual(typeErrCalls.map(o => (o === undefined ? undefined : { ...o })), [{ navigationUI: 'hide' }, undefined]);
    assert.equal(hTypeErr.btnEl.getAttribute('aria-pressed'), 'true');

    const deniedCalls = [];
    const deniedDoc = {
      fullscreenEnabled: true,
      fullscreenElement: null,
      documentElement: {
        async requestFullscreen(opts) {
          deniedCalls.push(opts);
          const err = new Error('Permission denied');
          err.name = 'NotAllowedError';
          throw err;
        },
      },
      async exitFullscreen() {},
    };
    const hDenied = loadFullscreenHarness({ doc: deniedDoc, win, nav: androidNav });
    assert.equal(await hDenied.toggleFullscreen({ doc: deniedDoc, win, nav: androidNav }), 'error');
    assert.deepEqual(deniedCalls.map(o => ({ ...o })), [{ navigationUI: 'hide' }]);
    assert.equal(hDenied.btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(hDenied.iconEl.innerHTML, hDenied.constants.expandSvg);

    const desktopCalls = [];
    const desktopDoc = {
      fullscreenEnabled: true,
      fullscreenElement: null,
      documentElement: {
        async requestFullscreen(...args) {
          desktopCalls.push(args.length);
          desktopDoc.fullscreenElement = desktopDoc.documentElement;
        },
      },
      async exitFullscreen() { desktopDoc.fullscreenElement = null; },
    };
    const desktopNav = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0' };
    const hDesktop = loadFullscreenHarness({ doc: desktopDoc, win, nav: desktopNav });
    assert.equal(await hDesktop.toggleFullscreen({ doc: desktopDoc, win, nav: desktopNav }), 'enter');
    assert.deepEqual(desktopCalls, [0]);

    const webkitCalls = [];
    const webkitDoc = {
      fullscreenEnabled: false,
      webkitFullscreenEnabled: true,
      webkitFullscreenElement: null,
      documentElement: {
        webkitRequestFullscreen(...args) {
          webkitCalls.push(args.length);
          webkitDoc.webkitFullscreenElement = webkitDoc.documentElement;
        },
      },
      webkitExitFullscreen() { webkitDoc.webkitFullscreenElement = null; },
    };
    const hWebkit = loadFullscreenHarness({ doc: webkitDoc, win, nav: androidNav });
    assert.equal(await hWebkit.toggleFullscreen({ doc: webkitDoc, win, nav: androidNav }), 'enter');
    assert.deepEqual(webkitCalls, [0]);
  });

  it('never calls mismatched exit APIs and keeps UI synchronized with actual fullscreen element on rejection and external exit', async () => {
    const win = makeWin({ standalone: false });
    const nav = { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/124.0' };

    // Mismatched exit: standard element active, only webkitExitFullscreen exists (not aliased)
    let mismatchedCalled = false;
    const mismatchDoc = {
      fullscreenEnabled: true,
      fullscreenElement: {},
      webkitFullscreenElement: null,
      webkitExitFullscreen() { mismatchedCalled = true; },
      documentElement: {},
    };
    const hMismatch = loadFullscreenHarness({ doc: mismatchDoc, win, nav });
    assert.equal(await hMismatch.toggleFullscreen({ doc: mismatchDoc, win, nav }), 'error');
    assert.equal(mismatchedCalled, false);
    assert.equal(hMismatch.btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(hMismatch.iconEl.innerHTML, hMismatch.constants.compressSvg);
    assert.equal(hMismatch.btnEl.getAttribute('aria-label'), EN_UI.fullscreenExit);

    // Aliased element: both fullscreenElement and webkitFullscreenElement set, exitFullscreen missing
    let webkitExited = false;
    const aliasedEl = {};
    const aliasedDoc = {
      fullscreenEnabled: true,
      fullscreenElement: aliasedEl,
      webkitFullscreenElement: aliasedEl,
      webkitExitFullscreen() {
        webkitExited = true;
        aliasedDoc.fullscreenElement = null;
        aliasedDoc.webkitFullscreenElement = null;
      },
      documentElement: aliasedEl,
    };
    const hAliased = loadFullscreenHarness({ doc: aliasedDoc, win, nav });
    assert.equal(await hAliased.toggleFullscreen({ doc: aliasedDoc, win, nav }), 'exit');
    assert.equal(webkitExited, true);
    assert.equal(hAliased.btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(hAliased.iconEl.innerHTML, hAliased.constants.expandSvg);

    // Standard exit still works if fullscreenEnabled flipped to false after entry
    let stdExited = false;
    const flippedDoc = {
      fullscreenEnabled: false,
      fullscreenElement: {},
      webkitFullscreenElement: null,
      async exitFullscreen() {
        stdExited = true;
        flippedDoc.fullscreenElement = null;
      },
      documentElement: {},
    };
    const hFlipped = loadFullscreenHarness({ doc: flippedDoc, win, nav });
    assert.equal(await hFlipped.toggleFullscreen({ doc: flippedDoc, win, nav }), 'exit');
    assert.equal(stdExited, true);
    assert.equal(hFlipped.btnEl.getAttribute('aria-pressed'), 'false');

    // Silent denial (resolves without setting fullscreenElement) syncs UI back to enter state
    const silentDoc = {
      fullscreenEnabled: true,
      fullscreenElement: null,
      documentElement: { async requestFullscreen() {} },
      async exitFullscreen() {},
    };
    const hSilent = loadFullscreenHarness({ doc: silentDoc, win, nav });
    hSilent.btnEl.setAttribute('aria-pressed', 'true');
    hSilent.iconEl.innerHTML = hSilent.constants.compressSvg;
    await hSilent.toggleFullscreen({ doc: silentDoc, win, nav });
    assert.equal(hSilent.btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(hSilent.iconEl.innerHTML, hSilent.constants.expandSvg);
    assert.equal(hSilent.btnEl.getAttribute('aria-label'), EN_UI.fullscreenEnter);

    // Rejected exit while still fullscreen keeps pressed/compress/exit state
    const stickyDoc = {
      fullscreenEnabled: true,
      fullscreenElement: {},
      documentElement: { async requestFullscreen() {} },
      async exitFullscreen() { throw new Error('Exit blocked'); },
    };
    const hSticky = loadFullscreenHarness({ doc: stickyDoc, win, nav });
    assert.equal(await hSticky.toggleFullscreen({ doc: stickyDoc, win, nav }), 'error');
    assert.equal(hSticky.btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(hSticky.iconEl.innerHTML, hSticky.constants.compressSvg);
    assert.equal(hSticky.btnEl.getAttribute('aria-label'), EN_UI.fullscreenExit);

    // External dismissal (OS back/Escape/swipe) clears fullscreenElement
    stickyDoc.fullscreenElement = null;
    hSticky.updateFullscreenUI({ doc: stickyDoc, win, nav });
    assert.equal(hSticky.btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(hSticky.iconEl.innerHTML, hSticky.constants.expandSvg);
    assert.equal(hSticky.btnEl.getAttribute('aria-label'), EN_UI.fullscreenEnter);
    assert.equal(hSticky.btnEl.title, EN_UI.fullscreenEnter);
    assert.equal(hSticky.labelEl.textContent, EN_UI.fullscreenEnter);
  });

  it('preserves pagination and active speech across fullscreen and viewport-height resizes', () => {
    const viewportBlock = extractSection(
      appJs,
      'let viewportResizeTimer = null;',
      'if (typeof window !== \'undefined\' && typeof window.addEventListener === \'function\')'
    );
    assert.doesNotMatch(
      viewportBlock,
      /resetToFirstPage\s*\(/,
      'onViewportChange must not reset currentPage to 1 on fullscreen/resize events'
    );
    assert.doesNotMatch(viewportBlock, /speechSynthesis\.cancel/);

    const fsBlock = extractSection(
      appJs,
      '// ── Fullscreen Capability & Toggle ─────────────────────',
      '// ── Voices & Language-Aware Speech Synthesis ───────────'
    );
    assert.doesNotMatch(fsBlock, /speechSynthesis\.cancel/);

    const fsLayoutBlock = extractSection(
      appJs,
      'const onFullscreenLayoutChange = () => {',
      'document.addEventListener(\'fullscreenchange\', onFullscreenLayoutChange);'
    );
    assert.doesNotMatch(fsLayoutBlock, /resetToFirstPage\s*\(/);
    assert.doesNotMatch(fsLayoutBlock, /speechSynthesis\.cancel/);

    // Behavioral check: invoking onViewportChange preserves currentPage and clamps via renderAll
    let resetCalls = 0;
    let renderCalls = 0;
    let metricsCalls = 0;
    const timers = [];
    const sandbox = {
      currentPage: 2,
      updateScrollingGridMetrics: () => { metricsCalls += 1; },
      resetToFirstPage: () => { resetCalls += 1; sandbox.currentPage = 1; },
      renderAll: () => { renderCalls += 1; },
      setTimeout: (fn) => { timers.push(fn); return timers.length; },
      clearTimeout: () => {},
    };
    vm.createContext(sandbox);
    vm.runInContext(viewportBlock, sandbox);
    vm.runInContext('onViewportChange()', sandbox);
    assert.equal(metricsCalls, 1);
    assert.equal(timers.length, 1);
    timers[0]();
    assert.equal(resetCalls, 0);
    assert.equal(renderCalls, 1);
    assert.equal(sandbox.currentPage, 2);

    // renderTiles still clamps out-of-range currentPage via paginateItems
    assert.match(appJs, /const paged = paginateItems\(allItems, currentPage, getPageSize\(\)\);\s*currentPage = paged\.page;/);
  });
});
