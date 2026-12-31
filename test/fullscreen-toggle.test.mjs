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
    removeAttribute(k) { attrs.delete(k); },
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
      tipSvg: vm.runInContext('HOME_SCREEN_TIP_SVG', sandbox),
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
    const idMatches = indexHtml.match(/id="btn-fullscreen"/g) || [];
    assert.equal(idMatches.length, 1, 'Expected exactly one #btn-fullscreen in index.html');
    for (const id of ['btn-history', 'btn-keyboard', 'btn-theme', 'btn-fullscreen', 'btn-settings']) {
      assert.ok(topActions.includes(`id="${id}"`), `Missing #${id} in .top-actions`);
    }
    const btnStart = topActions.indexOf('id="btn-fullscreen"');
    const openTag = topActions.slice(topActions.lastIndexOf('<button', btnStart), topActions.indexOf('>', btnStart) + 1);
    assert.match(openTag, /type="button"/);
    assert.match(openTag, /class="icon-btn"/);
    assert.match(openTag, /data-mode="api"/);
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

  it('gives tip mode the same border as other buttons, so it does not look like a glitch', () => {
    assert.doesNotMatch(stylesCss, /is-tip[^{]*\{[^}]*dashed/);
    assert.match(stylesCss, /\.icon-btn\.is-tip \.btn-label,\s*#btn-fullscreen\[data-mode="tip"\] \.btn-label\s*\{[^}]*text-overflow:\s*ellipsis;/);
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
    assert.equal(cap.tip, 'For full screen: tap your browser\'s Share button → Add to Home Screen');
  });

  it('returns tip mode on iPhone Chrome (CriOS), Firefox (FxiOS), and Edge (EdgiOS) without Fullscreen API', () => {
    const mobileUas = [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/125.0.6422.80 Mobile/15E148 Safari/604.1',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/126.0 Mobile/15E148 Safari/605.1.15',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/125.0.2535.61 Mobile/15E148 Safari/605.1.15',
    ];
    for (const userAgent of mobileUas) {
      const cap = h.getFullscreenCapability({
        doc: { fullscreenEnabled: false, documentElement: {} },
        win: makeWin({ standalone: false }),
        nav: { userAgent, standalone: false },
      });
      assert.deepEqual(cap, {
        mode: 'tip',
        visible: true,
        supported: false,
        isFullscreen: false,
        tip: EN_UI.fullscreenIosFallback,
      });
    }
  });

  it('still offers fullscreen in the installed Android app, where the taskbar remains', () => {
    const cap = h.getFullscreenCapability({
      doc: {
        fullscreenEnabled: true,
        exitFullscreen() {},
        documentElement: { requestFullscreen() {} },
      },
      win: makeWin({ standalone: true }),
      nav: { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/120.0' },
    });
    assert.deepEqual(cap, { mode: 'api', visible: true, supported: true, isFullscreen: false, tip: '' });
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
    assert.deepEqual(stdReqOnlyWithWebkitExit, { mode: 'tip', visible: true, supported: false, isFullscreen: false, tip: EN_UI.fullscreenAndroidFallback });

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
    assert.deepEqual(webkitReqOnlyWithStdExit, { mode: 'tip', visible: true, supported: false, isFullscreen: false, tip: EN_UI.fullscreenIosFallback });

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

  it('treats omitted fullscreenEnabled flags as available when matching request/exit pairs exist', () => {
    const stdOmitted = h.getFullscreenCapability({
      doc: {
        fullscreenElement: null,
        exitFullscreen() {},
        documentElement: { requestFullscreen() {} },
      },
      win: makeWin({ standalone: false }),
      nav: { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/120.0' },
    });
    assert.deepEqual(stdOmitted, { mode: 'api', visible: true, supported: true, isFullscreen: false, tip: '' });

    const webkitOmitted = h.getFullscreenCapability({
      doc: {
        webkitFullscreenElement: null,
        webkitExitFullscreen() {},
        documentElement: { webkitRequestFullscreen() {} },
      },
      win: makeWin({ standalone: false }),
      nav: { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/605.1' },
    });
    assert.deepEqual(webkitOmitted, { mode: 'api', visible: true, supported: true, isFullscreen: false, tip: '' });
  });

  it('suppresses fullscreen when both standard and WebKit APIs are explicitly disabled even if methods exist', async () => {
    let calls = [];
    const disabledDoc = {
      fullscreenEnabled: false,
      webkitFullscreenEnabled: false,
      fullscreenElement: null,
      webkitFullscreenElement: null,
      exitFullscreen() { calls.push('exit'); },
      webkitExitFullscreen() { calls.push('webkitExit'); },
      documentElement: {
        requestFullscreen() { calls.push('request'); },
        webkitRequestFullscreen() { calls.push('webkitRequest'); },
      },
    };
    const win = makeWin({ standalone: false });
    const ipadNav = { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/605.1' };
    const androidNav = { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/124.0' };
    const iphoneNav = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1' };

    const desktopModeIpadNav = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/17.0 Safari/605.1.15', maxTouchPoints: 5 };

    for (const [nav, tip] of [
      [ipadNav, EN_UI.fullscreenIosFallback],
      [desktopModeIpadNav, EN_UI.fullscreenIosFallback],
      [androidNav, EN_UI.fullscreenAndroidFallback],
    ]) {
      const cap = h.getFullscreenCapability({ doc: disabledDoc, win, nav });
      assert.deepEqual(cap, { mode: 'tip', visible: true, supported: false, isFullscreen: false, tip });
      const res = await h.toggleFullscreen({ doc: disabledDoc, win, nav });
      assert.equal(res, 'tip');
      assert.equal(h.getTipCalls().at(-1).msg, tip);

      const standalone = h.getFullscreenCapability({ doc: disabledDoc, win: makeWin({ standalone: true }), nav });
      assert.equal(standalone.mode, 'hidden', 'standalone must suppress install guidance');
      const nativeShell = h.getFullscreenCapability({ doc: disabledDoc, win: { ...makeWin(), MommaNativeTTS: {} }, nav });
      assert.equal(nativeShell.mode, 'hidden', 'native wrapper is already installed');
    }

    const desktopMac = h.getFullscreenCapability({
      doc: disabledDoc,
      win,
      nav: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/17.0 Safari/605.1.15', maxTouchPoints: 0 },
    });
    assert.equal(desktopMac.mode, 'hidden');

    const iphoneCap = h.getFullscreenCapability({ doc: disabledDoc, win, nav: iphoneNav });
    assert.equal(iphoneCap.mode, 'tip');
    assert.equal(iphoneCap.visible, true);
    assert.equal(iphoneCap.supported, false);
    const iphoneRes = await h.toggleFullscreen({ doc: disabledDoc, win, nav: iphoneNav });
    assert.equal(iphoneRes, 'tip');
    assert.deepEqual(calls, [], 'Must not invoke disabled fullscreen APIs');
  });

  it('detects standalone mode via both matchMedia and navigator.standalone with strict boolean semantics', () => {
    const stdMqWin = makeWin({ standalone: true });
    const browserWin = makeWin({ standalone: false });
    const throwingWin = makeWin({ throwMatchMedia: true });

    assert.equal(h.isStandaloneMode(browserWin, { standalone: false }), false);
    assert.equal(h.isStandaloneMode(stdMqWin, { standalone: false }), true);
    assert.equal(h.isStandaloneMode(browserWin, { standalone: true }), true);
    assert.equal(h.isStandaloneMode(stdMqWin, { standalone: true }), true);
    assert.equal(h.isStandaloneMode(throwingWin, { standalone: true }), true);
    assert.equal(h.isStandaloneMode(throwingWin, { standalone: false }), false);
    assert.equal(h.isStandaloneMode(browserWin, { standalone: 'true' }), false);
    assert.equal(h.isStandaloneMode(null, null), false);

    // Exit stays available whenever something is fullscreen, even when standalone
    const cap = h.getFullscreenCapability({
      doc: {
        fullscreenEnabled: true,
        fullscreenElement: {},
        exitFullscreen() {},
        documentElement: { requestFullscreen() {} },
      },
      win: browserWin,
      nav: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1', standalone: true },
    });
    assert.deepEqual(cap, { mode: 'api', visible: true, supported: true, isFullscreen: true, tip: '' });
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

  it('prefers standard Fullscreen API over WebKit when both are enabled and supported', async () => {
    const calls = [];
    const doc = {
      fullscreenEnabled: true,
      webkitFullscreenEnabled: true,
      fullscreenElement: null,
      webkitFullscreenElement: null,
      documentElement: {
        async requestFullscreen() {
          calls.push('stdRequest');
          doc.fullscreenElement = doc.documentElement;
        },
        webkitRequestFullscreen() {
          calls.push('webkitRequest');
          doc.webkitFullscreenElement = doc.documentElement;
        },
      },
      async exitFullscreen() {
        calls.push('stdExit');
        doc.fullscreenElement = null;
      },
      webkitExitFullscreen() {
        calls.push('webkitExit');
        doc.webkitFullscreenElement = null;
      },
    };
    const nav = { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/605.1' };
    const win = makeWin({ standalone: false });
    const h = loadFullscreenHarness({ doc, win, nav });

    assert.equal(await h.toggleFullscreen({ doc, win, nav }), 'enter');
    assert.equal(await h.toggleFullscreen({ doc, win, nav }), 'exit');
    assert.deepEqual(calls, ['stdRequest', 'stdExit']);
  });

  it('shows the one-tap Share → Add to Home Screen tip without fullscreen semantics on iPhone Safari and Chrome', async () => {
    for (const userAgent of [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/125.0.6422.80 Mobile/15E148 Safari/604.1',
    ]) {
      const doc = { fullscreenEnabled: false, documentElement: {} };
      const win = makeWin({ standalone: false });
      const nav = { userAgent, standalone: false };
      const h = loadFullscreenHarness({ doc, win, nav });

      h.updateFullscreenUI();
      assert.equal(h.btnEl.hidden, false);
      assert.equal(h.btnEl.getAttribute('data-mode'), 'tip');
      assert.equal(h.btnEl.classList.contains('is-tip'), true);
      assert.equal(h.btnEl.classList.contains('is-active'), false);
      assert.equal(h.btnEl.getAttribute('aria-pressed'), null, 'tip mode must not expose aria-pressed');
      assert.equal(h.btnEl.getAttribute('aria-label'), EN_UI.fullscreenIosFallback);
      assert.equal(h.btnEl.title, EN_UI.fullscreenIosFallback);
      assert.equal(h.labelEl.textContent, EN_UI.fullscreenIosFallback);
      // The tip explains how to get full screen; it must never read as a working toggle.
      for (const text of [h.btnEl.getAttribute('aria-label'), h.labelEl.textContent]) {
        assert.notEqual(text, EN_UI.fullscreenEnter);
        assert.notEqual(text, EN_UI.fullscreenExit);
        assert.match(text, /^For full screen: .*→/);
      }
      assert.equal(h.iconEl.innerHTML, h.constants.tipSvg);
      assert.notEqual(h.iconEl.innerHTML, h.constants.expandSvg);
      assert.notEqual(h.iconEl.innerHTML, h.constants.compressSvg);

      const res = await h.toggleFullscreen({ doc, win, nav });
      assert.equal(res, 'tip');
      assert.equal(h.getTipCalls().length, 1);
      assert.equal(h.getTipCalls()[0].msg, EN_UI.fullscreenIosFallback);
      assert.ok(h.getTipCalls()[0].durationMs >= 4000);
    }
  });

  it('offers fullscreen in the installed Android app and never hides Exit while fullscreen', () => {
    const root = { requestFullscreen() {} };
    const android = { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/125.0' };
    const desktop = { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/125.0' };
    const render = (nav, standalone, fullscreenElement) => {
      const doc = { fullscreenEnabled: true, exitFullscreen() {}, documentElement: root, fullscreenElement };
      const h = loadFullscreenHarness({ doc, win: makeWin({ standalone }), nav });
      h.updateFullscreenUI();
      return h.btnEl;
    };
    assert.equal(render(android, true, null).hidden, false);
    assert.equal(render(desktop, true, null).hidden, true);
    for (const nav of [android, desktop]) {
      for (const standalone of [true, false]) {
        const btn = render(nav, standalone, root);
        assert.equal(btn.hidden, false);
        assert.equal(btn.getAttribute('aria-label'), EN_UI.fullscreenExit);
      }
    }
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
    assert.equal(h.btnEl.getAttribute('data-mode'), 'hidden');
    assert.equal(h.btnEl.classList.contains('is-tip'), false);
    assert.equal(h.btnEl.classList.contains('is-active'), false);
    assert.equal(h.btnEl.getAttribute('aria-pressed'), null);

    const res = await h.toggleFullscreen({ doc, win, nav });
    assert.equal(res, 'hidden');
    assert.equal(h.getTipCalls().length, 0);
  });

  it('suppresses tip mode completely when entering standalone mode dynamically', async () => {
    const doc = { fullscreenEnabled: false, documentElement: {} };
    const win = makeWin({ standalone: false });
    const nav = {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) CriOS/125.0.6422.80 Mobile/15E148 Safari/604.1',
      standalone: false,
    };
    const h = loadFullscreenHarness({ doc, win, nav });

    h.updateFullscreenUI();
    assert.equal(h.btnEl.hidden, false);
    assert.equal(h.btnEl.getAttribute('data-mode'), 'tip');
    assert.equal(h.btnEl.classList.contains('is-tip'), true);
    assert.equal(h.btnEl.getAttribute('aria-pressed'), null);

    nav.standalone = true;
    h.updateFullscreenUI();
    assert.equal(h.btnEl.hidden, true);
    assert.equal(h.btnEl.getAttribute('data-mode'), 'hidden');
    assert.equal(h.btnEl.classList.contains('is-tip'), false);
    assert.equal(h.btnEl.getAttribute('aria-pressed'), null);
    assert.equal(await h.toggleFullscreen({ doc, win, nav }), 'hidden');
    assert.equal(h.getTipCalls().length, 0);
  });

  it('hides the button and no-ops toggle when navigator.standalone is true even if matchMedia is false', async () => {
    const doc = {
      fullscreenEnabled: true,
      fullscreenElement: null,
      exitFullscreen() { throw new Error('Should not exit in navigator.standalone'); },
      documentElement: { requestFullscreen() { throw new Error('Should not request in navigator.standalone'); } },
    };
    const win = makeWin({ standalone: false });
    const nav = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1', standalone: true };
    const h = loadFullscreenHarness({ doc, win, nav });

    h.updateFullscreenUI();
    assert.equal(h.btnEl.hidden, true);
    assert.equal(h.btnEl.getAttribute('data-mode'), 'hidden');
    assert.equal(h.btnEl.classList.contains('is-tip'), false);
    assert.equal(h.btnEl.classList.contains('is-active'), false);
    assert.equal(h.btnEl.getAttribute('aria-pressed'), null);

    const res = await h.toggleFullscreen({ doc, win, nav });
    assert.equal(res, 'hidden');
    assert.equal(h.getTipCalls().length, 0);
  });

  it('respects support-level feature gating in updateFullscreenUI even when Fullscreen API is available', () => {
    const src = extractSection(
      appJs,
      '// ── Fullscreen Capability & Toggle ─────────────────────',
      '// ── Voices & Language-Aware Speech Synthesis ───────────'
    );
    let enabled = false;
    const btnEl = createFakeElement();
    const sandbox = {
      document: {
        fullscreenEnabled: true,
        fullscreenElement: null,
        exitFullscreen() {},
        documentElement: { requestFullscreen() {} },
      },
      window: makeWin({ standalone: false }),
      navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/124.0' },
      elBtnFullscreen: btnEl,
      elFullscreenIcon: createFakeElement(),
      elLblFullscreen: createFakeElement(),
      prefs: { lang: 'en' },
      getUiStrings,
      isSupportFeatureEnabled: (name) => (name === 'fullscreen' ? enabled : true),
      showToast: () => {},
    };
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox);

    sandbox.updateFullscreenUI();
    assert.equal(btnEl.hidden, true);

    enabled = true;
    sandbox.updateFullscreenUI();
    assert.equal(btnEl.hidden, false);
    assert.equal(btnEl.getAttribute('aria-label'), EN_UI.fullscreenEnter);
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

    const ipadNav = { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/605.1' };
    const r3 = await h.toggleFullscreen({ doc, win, nav: ipadNav });
    assert.equal(r3, 'error');
    assert.equal(h.getTipCalls().length, 1, 'iPad rejection must not trigger iPhone tip');
  });

  it('handles rejected or synchronously throwing WebKit fullscreen requests and exits cleanly', async () => {
    const win = makeWin({ standalone: false });
    const ipadNav = { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/605.1' };
    const iphoneNav = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1' };

    // Rejected WebKit request on iPad -> error, stays in enter state
    const rejectDoc = {
      fullscreenEnabled: false,
      webkitFullscreenEnabled: true,
      webkitFullscreenElement: null,
      webkitExitFullscreen() {},
      documentElement: { async webkitRequestFullscreen() { throw new Error('WebKit denied'); } },
    };
    const hReject = loadFullscreenHarness({ doc: rejectDoc, win, nav: ipadNav });
    assert.equal(await hReject.toggleFullscreen({ doc: rejectDoc, win, nav: ipadNav }), 'error');
    assert.equal(hReject.btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(hReject.iconEl.innerHTML, hReject.constants.expandSvg);
    assert.equal(hReject.getTipCalls().length, 0);

    // Synchronously throwing WebKit request on iPhone -> tip
    const throwDoc = {
      fullscreenEnabled: false,
      webkitFullscreenEnabled: true,
      webkitFullscreenElement: null,
      webkitExitFullscreen() {},
      documentElement: { webkitRequestFullscreen() { throw new Error('Not allowed'); } },
    };
    const hThrow = loadFullscreenHarness({ doc: throwDoc, win, nav: iphoneNav });
    assert.equal(await hThrow.toggleFullscreen({ doc: throwDoc, win, nav: iphoneNav }), 'tip');
    assert.equal(hThrow.getTipCalls().length, 1);
    assert.equal(hThrow.getTipCalls()[0].msg, EN_UI.fullscreenIosFallback);

    // Synchronously throwing WebKit exit while active -> error, keeps exit state
    const stickyWebkitDoc = {
      fullscreenEnabled: false,
      webkitFullscreenEnabled: true,
      webkitFullscreenElement: {},
      webkitExitFullscreen() { throw new Error('Exit blocked'); },
      documentElement: { webkitRequestFullscreen() {} },
    };
    const hSticky = loadFullscreenHarness({ doc: stickyWebkitDoc, win, nav: ipadNav });
    assert.equal(await hSticky.toggleFullscreen({ doc: stickyWebkitDoc, win, nav: ipadNav }), 'error');
    assert.equal(hSticky.btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(hSticky.iconEl.innerHTML, hSticky.constants.compressSvg);
    assert.equal(hSticky.btnEl.getAttribute('aria-label'), EN_UI.fullscreenExit);
  });

  it('syncs UI and layout metrics on native fullscreenchange, webkitfullscreenchange, fullscreenerror, and standalone change events', () => {
    const fsSrc = extractSection(
      appJs,
      '// ── Fullscreen Capability & Toggle ─────────────────────',
      '// ── Voices & Language-Aware Speech Synthesis ───────────'
    );
    const wireSrc = extractSection(
      appJs,
      'if (elBtnFullscreen) {',
      'if (elToast) {'
    );

    const runEventWiring = ({ useLegacyAddListener = false } = {}) => {
      const docListeners = new Map();
      const mqListeners = [];
      const rafCallbacks = [];
      let metricUpdates = 0;
      const btnEl = createFakeElement();
      const iconEl = createFakeElement();
      const labelEl = createFakeElement();
      const doc = {
        fullscreenEnabled: true,
        webkitFullscreenEnabled: true,
        fullscreenElement: null,
        webkitFullscreenElement: null,
        documentElement: { requestFullscreen() {}, webkitRequestFullscreen() {} },
        exitFullscreen() {},
        webkitExitFullscreen() {},
        addEventListener(type, fn) {
          if (!docListeners.has(type)) docListeners.set(type, []);
          docListeners.get(type).push(fn);
        },
        emit(type) {
          for (const fn of docListeners.get(type) || []) fn({ type });
        },
      };
      const win = {
        _standalone: false,
        matchMedia(query) {
          if (query === '(display-mode: standalone)') {
            const mql = {
              get matches() { return win._standalone; },
            };
            if (useLegacyAddListener) {
              mql.addListener = (fn) => { mqListeners.push(fn); };
            } else {
              mql.addEventListener = (type, fn) => { if (type === 'change') mqListeners.push(fn); };
            }
            return mql;
          }
          return { matches: false, addEventListener() {} };
        },
        requestAnimationFrame(cb) { rafCallbacks.push(cb); return rafCallbacks.length; },
      };
      const nav = { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/605.1', standalone: false };
      const sandbox = {
        document: doc,
        window: win,
        navigator: nav,
        elBtnFullscreen: btnEl,
        elFullscreenIcon: iconEl,
        elLblFullscreen: labelEl,
        prefs: { lang: 'en' },
        getUiStrings,
        showToast: () => {},
        updateScrollingGridMetrics: () => { metricUpdates += 1; },
      };
      btnEl.addEventListener = () => {};
      vm.createContext(sandbox);
      vm.runInContext(`${fsSrc}\n${wireSrc}\nupdateFullscreenUI();`, sandbox);
      return {
        doc,
        win,
        nav,
        btnEl,
        iconEl,
        labelEl,
        mqListeners,
        rafCallbacks,
        getMetricUpdates: () => metricUpdates,
        constants: {
          expandSvg: vm.runInContext('FULLSCREEN_EXPAND_SVG', sandbox),
          compressSvg: vm.runInContext('FULLSCREEN_COMPRESS_SVG', sandbox),
        },
      };
    };

    const env = runEventWiring({ useLegacyAddListener: false });
    assert.equal(env.btnEl.hidden, false);
    assert.equal(env.btnEl.getAttribute('aria-pressed'), 'false');

    // Standard enter then native exit (Escape/OS back)
    env.doc.fullscreenElement = env.doc.documentElement;
    env.doc.emit('fullscreenchange');
    assert.equal(env.btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(env.iconEl.innerHTML, env.constants.compressSvg);
    assert.equal(env.getMetricUpdates(), 1);
    env.rafCallbacks.pop()();
    assert.equal(env.getMetricUpdates(), 2);

    env.doc.fullscreenElement = null;
    env.doc.emit('fullscreenchange');
    assert.equal(env.btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(env.iconEl.innerHTML, env.constants.expandSvg);
    assert.equal(env.labelEl.textContent, EN_UI.fullscreenEnter);

    // WebKit enter then native exit on iPad
    env.doc.fullscreenEnabled = false;
    env.doc.webkitFullscreenElement = env.doc.documentElement;
    env.doc.emit('webkitfullscreenchange');
    assert.equal(env.btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(env.iconEl.innerHTML, env.constants.compressSvg);

    env.doc.webkitFullscreenElement = null;
    env.doc.emit('webkitfullscreenchange');
    assert.equal(env.btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(env.iconEl.innerHTML, env.constants.expandSvg);

    // fullscreenerror / webkitfullscreenerror keep UI aligned with actual DOM state
    env.doc.fullscreenEnabled = true;
    env.doc.fullscreenElement = env.doc.documentElement;
    env.doc.emit('fullscreenerror');
    assert.equal(env.btnEl.getAttribute('aria-pressed'), 'true');
    env.doc.fullscreenElement = null;
    env.doc.emit('webkitfullscreenerror');
    assert.equal(env.btnEl.getAttribute('aria-pressed'), 'false');

    // Dynamic display-mode: standalone change hides and restores #btn-fullscreen
    assert.equal(env.mqListeners.length, 1);
    env.win._standalone = true;
    env.mqListeners[0]({ matches: true });
    assert.equal(env.btnEl.hidden, true);
    env.win._standalone = false;
    env.mqListeners[0]({ matches: false });
    assert.equal(env.btnEl.hidden, false);

    // Legacy MediaQueryList.addListener fallback
    const legacy = runEventWiring({ useLegacyAddListener: true });
    assert.equal(legacy.mqListeners.length, 1);
    legacy.win._standalone = true;
    legacy.mqListeners[0]({ matches: true });
    assert.equal(legacy.btnEl.hidden, true);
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
      assert.match(ui.fullscreenIosFallback, /[→←]/, `${code}: Share → Add to Home Screen tip must include directional arrow`);
      for (const tip of [ui.fullscreenIosFallback, ui.fullscreenAndroidFallback]) {
        // The tip says it is for full screen, but must not read as the working toggle.
        assert.match(tip, /full\s*screen|pantalla completa|全屏|पूर्ण स्क्रीन|ملء الشاشة|plein écran|tela cheia|vollbild|全画面|전체 화면|puv qhov saib|լիաէկրան/i, `${code}: tip must say what it is for`);
        assert.notEqual(tip, ui.fullscreenEnter);
        assert.notEqual(tip, ui.fullscreenExit);
      }

      assert.match(ui.fullscreenAndroidFallback, /[→←]/, `${code}: Android tip must include directional arrow`);
      assert.notEqual(ui.fullscreenAndroidFallback, ui.fullscreenIosFallback, `${code}: Android tip must not tell users to tap Share`);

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
      const iphoneNav = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) CriOS/125.0.6422.80 Mobile/15E148 Safari/604.1' };
      const hTip = loadFullscreenHarness({ doc: iphoneDoc, win, nav: iphoneNav, lang: code });
      hTip.updateFullscreenUI();
      assert.equal(hTip.btnEl.hidden, false);
      assert.equal(hTip.btnEl.getAttribute('data-mode'), 'tip');
      assert.equal(hTip.btnEl.classList.contains('is-tip'), true);
      assert.equal(hTip.btnEl.classList.contains('is-active'), false);
      assert.equal(hTip.btnEl.title, ui.fullscreenIosFallback);
      assert.equal(hTip.btnEl.getAttribute('aria-label'), ui.fullscreenIosFallback);
      assert.equal(hTip.labelEl.textContent, ui.fullscreenIosFallback);
      assert.equal(hTip.btnEl.getAttribute('aria-pressed'), null);
      assert.equal(hTip.iconEl.innerHTML, hTip.constants.tipSvg);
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
    // Desktop UA: this case is about exit APIs, not mobile install guidance.
    const nav = { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/124.0' };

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
    assert.equal(hAliased.btnEl.hidden, true);
    assert.equal(hAliased.btnEl.getAttribute('data-mode'), 'hidden');
    assert.equal(hAliased.btnEl.classList.contains('is-active'), false);
    assert.equal(hAliased.btnEl.getAttribute('aria-pressed'), null);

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
    assert.equal(hFlipped.btnEl.hidden, true);
    assert.equal(hFlipped.btnEl.getAttribute('data-mode'), 'hidden');
    assert.equal(hFlipped.btnEl.classList.contains('is-active'), false);
    assert.equal(hFlipped.btnEl.getAttribute('aria-pressed'), null);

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
