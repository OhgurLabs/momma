import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  PAIN_LEVELS,
  PAIN_FACE_MAP,
  getPainSeverity,
  resolveFaceToLevel,
  formatPainSentence,
} from '../pain-scale.js';
import {
  PAIN_FACES,
  PAIN_FACE_CAPTIONS,
  PAIN_FACE_CAPTION_KEYS,
} from '../pain-faces.js';
import {
  DEFAULT_STARTERS,
  DEFAULT_TAB_IDS,
  SUPPORTED_LANGUAGES,
  TOPIC_BOARD_IDS,
  getLanguageMeta,
  getLocalizedBoards,
  getUiStrings,
  normalizeKey,
} from '../predictions.js';
import {
  normalizeEngine,
  getNeuralVoicesForLang,
  getDefaultNeuralVoice,
} from '../tts-neural.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const stylesCss = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const painScaleJs = fs.readFileSync(path.join(ROOT, 'pain-scale.js'), 'utf8');
const painFacesJs = fs.readFileSync(path.join(ROOT, 'pain-faces.js'), 'utf8');
const EXCLUDED_SCALE_PATTERN = /wong|baker|fps-r|faces pain scale|flacc/i;

function extractSection(text, startMarker, endMarker) {
  const start = text.indexOf(startMarker);
  assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
  const end = endMarker ? text.indexOf(endMarker, start + startMarker.length) : text.length;
  assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
  return text.slice(start, end);
}

function relativeLuminance(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function createFakeHTMLCollection(items) {
  const collection = {
    get length() { return items.length; },
    item(i) { return items[i] ?? null; },
    namedItem(name) {
      return items.find((el) => el.id === name || el.getAttribute?.('name') === name) ?? null;
    },
    [Symbol.iterator]() { return items[Symbol.iterator](); },
  };
  return new Proxy(collection, {
    get(target, prop, receiver) {
      if (typeof prop === 'string' && /^(?:0|[1-9]\d*)$/.test(prop)) {
        return items[Number(prop)];
      }
      return Reflect.get(target, prop, receiver);
    },
  });
}

function createFakeElement(tag = 'div', id = '', docRef = null) {
  const attrs = new Map();
  const classes = new Set();
  const listeners = new Map();
  let childNodes = [];
  const children = createFakeHTMLCollection(childNodes);
  const el = {
    tagName: String(tag).toUpperCase(),
    id,
    type: '',
    hidden: false,
    disabled: false,
    textContent: '',
    dataset: {},
    get children() {
      return children;
    },
    _innerHTML: '',
    set innerHTML(val) {
      this._innerHTML = String(val);
      if (val === '') childNodes.length = 0;
    },
    get innerHTML() {
      return this._innerHTML;
    },
    classList: {
      add(...names) { for (const n of names) if (n) classes.add(n); },
      remove(...names) { for (const n of names) classes.delete(n); },
      toggle(name, force) {
        const shouldAdd = force === undefined ? !classes.has(name) : Boolean(force);
        if (shouldAdd) classes.add(name);
        else classes.delete(name);
      },
      contains(name) { return classes.has(name); },
    },
    set className(val) {
      classes.clear();
      for (const n of String(val || '').split(/\s+/).filter(Boolean)) classes.add(n);
    },
    get className() {
      return [...classes].join(' ');
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k) ?? null; },
    removeAttribute(k) { attrs.delete(k); },
    appendChild(child) {
      child.parentNode = el;
      childNodes.push(child);
      return child;
    },
    addEventListener(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
    dispatchEvent(type, extra = {}) {
      const event = {
        target: el,
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; },
        ...extra,
      };
      for (const fn of (listeners.get(type) || [])) fn(event);
      return event;
    },
    click() {
      if (this.disabled) return;
      this.dispatchEvent('click');
    },
    focus() {
      if (docRef) docRef.activeElement = el;
      el._focusedCount = (el._focusedCount || 0) + 1;
    },
    querySelectorAll(selector) {
      if (selector === 'button:not([disabled]), [tabindex]:not([tabindex="-1"])') {
        const out = [];
        const walk = (node) => {
          for (const child of node.children || []) {
            if (child.tagName === 'BUTTON' && !child.disabled) out.push(child);
            walk(child);
          }
        };
        walk(el);
        return out;
      }
      return [];
    },
  };
  return el;
}

function createPainHarness({
  initialLang = 'en',
  dir = 'ltr',
  customUiStrings = null,
  initialTokens = [{ text: 'I need' }, { text: 'water' }],
  initialSentenceText = 'I need water',
  initialHistory = ['Hello nurse'],
  initialSupportLevel = 'standard',
  initialActiveTab = 'starters',
  initialSearchOpen = false,
  initialSearchQuery = '',
  initialPreviewMode = false,
  painScaleStyle = 'faces',
  withReachability = false,
  withRealSpeech = false,
  voiceEngine = 'os',
  voiceName = '',
  kokoroVoiceId = 'af_heart',
  piperVoiceId = 'en_US-hfc_female-medium',
  rate = 0.92,
  volume = 1.0,
  voices = [],
  navigatorObj = null,
} = {}) {
  const els = new Map();
  const docListeners = new Map();
  const body = createFakeElement('body', '', null);
  body.dataset.supportLevel = initialSupportLevel;
  const document = {
    body,
    documentElement: { dir, lang: initialLang },
    activeElement: null,
    createElement(tag) { return createFakeElement(tag, '', document); },
    getElementById(id) { return els.get(id) || null; },
    querySelector(sel) {
      if (sel === '.inline-filter-wrap') return els.get('inline-filter-wrap') || null;
      return null;
    },
    querySelectorAll() { return []; },
    addEventListener(type, fn) {
      const list = docListeners.get(type) || [];
      list.push(fn);
      docListeners.set(type, list);
    },
    dispatchKeydown(key, target, extra = {}) {
      const event = {
        key,
        target: target || document.activeElement,
        shiftKey: false,
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; },
        ...extra,
      };
      for (const fn of (docListeners.get('keydown') || [])) fn(event);
      return event;
    },
  };

  const register = (id, tag = 'div') => {
    const el = createFakeElement(tag, id, document);
    els.set(id, el);
    return el;
  };

  const elBtnPain = register('btn-pain', 'button');
  register('lbl-pain', 'span');
  const elPainPanel = register('pain-panel', 'section');
  elPainPanel.hidden = true;
  const elPainTitle = register('pain-panel-title', 'h2');
  const elPaginationBar = register('pagination-bar', 'nav');
  const elModeBadge = register('mode-badge', 'span');
  const elPainInstructions = register('pain-instructions', 'p');
  const elPainResult = register('pain-result', 'div');
  const elPainResultText = register('pain-result-text', 'div');
  const elPainResultSeverity = register('pain-result-severity', 'div');
  const elPainFaceRow = register('pain-face-row', 'div');
  const elPainNumberGrid = register('pain-number-grid', 'div');
  const elBtnPainRepeat = register('btn-pain-repeat', 'button');
  const elBtnPainChange = register('btn-pain-change', 'button');
  const elBtnPainClose = register('btn-pain-close', 'button');
  const elBtnPainBack = register('btn-pain-back', 'button');
  const elPainDisclaimer = register('pain-disclaimer', 'p');
  const elSentenceContent = register('sentence-content', 'span');
  elSentenceContent.textContent = initialSentenceText;

  // Reachability / letter-screen controls
  const elGrid = register('tile-grid', 'main');
  const elSearchBar = register('search-bar', 'section');
  elSearchBar.hidden = !initialSearchOpen;
  const elInlineLetterInput = register('inline-letter-input', 'input');
  elInlineLetterInput.value = initialSearchQuery;
  const elBtnInlineFilterClear = register('btn-inline-filter-clear', 'button');
  elBtnInlineFilterClear.hidden = !initialSearchQuery;
  const elInlineFilterWrap = register('inline-filter-wrap', 'div');
  const elBtnBackTopics = register('btn-back-topics', 'button');
  const elBtnHistory = register('btn-history', 'button');
  const elBtnKeyboard = register('btn-keyboard', 'button');
  const elBtnPreviewMode = register('btn-preview-mode', 'button');
  const elWordPreviewBar = register('word-preview-bar', 'section');
  const elBtnFullscreen = register('btn-fullscreen', 'button');
  const elBtnFlipLangs = register('btn-flip-langs', 'button');
  const elBtnSpeak = register('btn-speak', 'button');

  elPainPanel.appendChild(elBtnPainClose);
  elPainPanel.appendChild(elPainFaceRow);
  elPainPanel.appendChild(elPainNumberGrid);
  elPainPanel.appendChild(elBtnPainRepeat);
  elPainPanel.appendChild(elBtnPainChange);
  elPainPanel.appendChild(elBtnPainBack);

  const spokenCalls = [];
  const neuralCalls = [];
  const synthSpoken = [];
  const toasts = [];
  const storageCalls = [];
  const fetchCalls = [];
  const xhrCalls = [];
  let synthCancelCount = 0;
  class FakeXMLHttpRequest {
    constructor() {
      xhrCalls.push({ event: 'construct' });
      throw new Error('pain screen must never use XMLHttpRequest');
    }
    open(...args) {
      xhrCalls.push({ event: 'open', args });
      throw new Error('pain screen must never call XMLHttpRequest.open()');
    }
    send(...args) {
      xhrCalls.push({ event: 'send', args });
      throw new Error('pain screen must never call XMLHttpRequest.send()');
    }
  }
  const localStorage = {
    getItem(k) { storageCalls.push(['get', k]); return null; },
    setItem(k, v) { storageCalls.push(['set', k, v]); },
  };

  function FakeUtterance(text) {
    this.text = text;
    this.lang = '';
    this.rate = 1;
    this.pitch = 1;
    this.volume = 1;
    this.voice = null;
    this.onend = null;
    this.onerror = null;
  }

  const openCloseSrc = extractSection(appJs, 'function openModal(id)', 'function updateVolumeUI(');
  const painSectionSrc = extractSection(
    appJs,
    '// ── Pain-Response Screen (0–10 Scale & Original SVG Faces) ──────────',
    "if ('serviceWorker' in navigator)"
  );

  const realSpeechSrc = withRealSpeech
    ? [
        extractSection(appJs, 'function normalizeSpeakLang(', 'function getHistoryEntryText('),
        extractSection(appJs, 'function clampVolume(', 'function getTokenTexts('),
        extractSection(appJs, 'function getEffectiveSpeakLang()', 'const elGrid ='),
        extractSection(appJs, 'function normalizeBcp47(', 'const neuralTTS ='),
        extractSection(appJs, 'function getSelectedNeuralVoiceId(', 'function applySupportLevel()'),
      ].join('\n')
    : '';

  const extraSrc = withReachability
    ? [
        extractSection(appJs, 'const ESSENTIAL_URGENT_CONCEPT_IDS =', 'function normalizePrefs('),
        extractSection(appJs, 'function buildTokenObject(', 'function getEffectiveSpeakLang('),
        extractSection(appJs, 'function applySupportLevel()', 'const SUPPORT_LEVEL_IDS ='),
        extractSection(appJs, 'function getPinnedTopics()', 'function getEssentialStarterItems('),
        extractSection(appJs, 'function syncSearchInputs()', 'function onSearchQueryInput('),
        extractSection(appJs, 'function handleTileTap(', 'function handleSpeakSentence('),
        extractSection(appJs, 'function setSearchOpen(', 'elBtnLettersPrev?.addEventListener'),
      ].join('\n')
    : '';

  let now = 1000;

  const sandbox = {
    document,
    localStorage,
    Date: { now: () => now },
    setTimeout: (fn) => {
      if (typeof fn === 'function') return fn;
      return 0;
    },
    clearTimeout: () => {},
    PAIN_LEVELS,
    PAIN_FACE_MAP,
    PAIN_FACES,
    PAIN_FACE_CAPTIONS,
    PAIN_FACE_CAPTION_KEYS,
    getPainSeverity,
    resolveFaceToLevel,
    formatPainSentence,
    normalizeKey,
    DEFAULT_TAB_IDS,
    TOPIC_BOARD_IDS,
    SUPPORTED_LANGUAGES,
    getLanguageMeta,
    normalizeEngine,
    getNeuralVoicesForLang,
    getDefaultNeuralVoice,
    prefs: {
      lang: initialLang,
      speakLang: 'same',
      speakOnTap: true,
      supportLevel: initialSupportLevel,
      painScaleStyle,
      pinnedTopics: [],
      history: [...initialHistory],
      voiceEngine,
      voiceName,
      kokoroVoiceId,
      piperVoiceId,
      rate,
      volume,
    },
    allVoices: [...voices],
    activeUtterance: null,
    speakPulseTimeout: null,
    lastMissingVoiceToastKey: '',
    lastMissingVoiceToastAt: 0,
    tokenObjects: initialTokens.map((t) => ({ ...t })),
    activeTab: initialActiveTab,
    currentPage: 1,
    searchOpen: initialSearchOpen,
    searchQuery: initialSearchQuery,
    previewMode: initialPreviewMode,
    selectedPreviewItem: null,
    lastTapKey: '',
    lastTapAt: 0,
    editingPersonIndex: -1,
    confirmingResetPeople: false,
    painOpen: false,
    painSelectedLevel: null,
    painReturnFocusEl: null,
    painGridFocusIndex: 0,
    elBtnPain,
    elPainPanel,
    elPaginationBar,
    elModeBadge,
    elPainTitle,
    elPainInstructions,
    elPainResult,
    elPainResultText,
    elPainResultSeverity,
    elPainFaceRow,
    elPainNumberGrid,
    elBtnPainRepeat,
    elBtnPainChange,
    elBtnPainClose,
    elBtnPainBack,
    elPainDisclaimer,
    elGrid,
    elSearchBar,
    elInlineLetterInput,
    elBtnInlineFilterClear,
    elBtnBackTopics,
    elBtnPreviewMode,
    elWordPreviewBar,
    elBtnFullscreen,
    elBtnFlipLangs,
    elBtnSpeak,
    getUiStrings: (code) => {
      if (typeof customUiStrings === 'function') return customUiStrings(code);
      if (customUiStrings) return customUiStrings;
      return getUiStrings(code);
    },
    isFilterActive: () => Boolean(sandbox.searchOpen || String(sandbox.searchQuery || '').trim().length > 0),
    usesOnScreenKeyboard: () => true,
    releaseInlineKeyboard: () => {},
    renderSupportLevelSettings: () => {},
    resetToFirstPage: () => { sandbox.currentPage = 1; },
    showToast: (msg) => toasts.push(msg),
    updateFullscreenUI: () => { elBtnFullscreen.hidden = false; },
    renderAll: () => {
      if (withReachability) {
        sandbox.applySupportLevel();
        const showAlphabet = Boolean(sandbox.searchOpen) && sandbox.isSupportFeatureEnabled('inlineFilter');
        elGrid.classList.toggle('is-letter-alphabet', showAlphabet);
        elSentenceContent.textContent = sandbox.tokenObjects.map((t) => t.text).join(' ');
      }
    },
    handleSpeakSentence: () => {
      const text = sandbox.tokenObjects.map((t) => t.text).join(' ');
      spokenCalls.push({ text, full: true, opts: { lang: sandbox.prefs.lang } });
    },
    fetch(url, init) {
      fetchCalls.push({ url, init });
      throw new Error('pain screen must never call fetch()');
    },
    XMLHttpRequest: FakeXMLHttpRequest,
  };

  if (withRealSpeech) {
    sandbox.SpeechSynthesisUtterance = FakeUtterance;
    sandbox.navigator = navigatorObj || { userAgent: 'Mozilla/5.0 (Linux; Android 14)', maxTouchPoints: 5 };
    sandbox.window = {
      speechSynthesis: {
        paused: false,
        speaking: false,
        pending: false,
        getVoices: () => sandbox.allVoices,
        resume: () => {},
        cancel: () => { synthCancelCount += 1; },
        speak: (utter) => { synthSpoken.push(utter); },
      },
    };
    sandbox.neuralTTS = {
      isVoiceCached: (eng, id) => Boolean(eng !== 'os' && id),
      getCachedVoices: () => [],
      getBackend: () => null,
      stop: () => {},
      speak(text, opts = {}) {
        neuralCalls.push({ text, opts });
        if (normalizeEngine(opts.engine) === 'os') {
          if (typeof opts.osFallback === 'function') {
            opts.osFallback(text, {
              lang: opts.lang,
              rate: opts.rate,
              volume: opts.volume,
              isFullSentence: Boolean(opts.isFullSentence),
            });
          }
          return Promise.resolve({ engine: 'os', backend: 'os', spoken: true, fallback: false, cacheHit: false });
        }
        return Promise.resolve({ engine: opts.engine, backend: opts.engine, spoken: true, fallback: false, cacheHit: true });
      },
    };
  } else {
    sandbox.isTranslationActive = () => false;
    sandbox.hasMissingOSVoice = () => false;
    sandbox.hasCachedNeuralVoiceForLang = () => false;
    sandbox.speakText = (text, opts) => {
      spokenCalls.push({ text, opts });
    };
  }



  vm.createContext(sandbox);
  vm.runInContext(`${extraSrc}\n${realSpeechSrc}\n${openCloseSrc}\n${painSectionSrc}`, sandbox);

  return {
    sandbox,
    document,
    body,
    els,
    spokenCalls,
    neuralCalls,
    synthSpoken,
    toasts,
    storageCalls,
    fetchCalls,
    xhrCalls,
    getSynthCancelCount: () => synthCancelCount,
    elBtnPain,
    elPainPanel,
    elPainModal: elPainPanel,
    elPainResult,
    elPainResultText,
    elPainResultSeverity,
    elPainFaceRow,
    elPainNumberGrid,
    elBtnPainRepeat,
    elBtnPainChange,
    elBtnPainClose,
    elBtnPainBack,
    elSentenceContent,
    elGrid,
    elSearchBar,
    elInlineLetterInput,
    elBtnInlineFilterClear,
    advanceClock(ms = 500) { now += ms; },
    getNumberButtons: () => [...elPainNumberGrid.children],
    getFaceButtons: () => [...elPainFaceRow.children],
  };
}

describe('index.html pain screen markup & accessibility', () => {
  it('places dedicated #btn-pain inside a reusable persistent header slot in .top-actions', () => {
    const topActions = extractSection(indexHtml, '<div class="top-actions">', '</div>');
    const matches = indexHtml.match(/id="btn-pain"/g) || [];
    assert.equal(matches.length, 1, 'Expected exactly one #btn-pain');
    assert.ok(topActions.includes('id="btn-pain"'), '#btn-pain must be inside .top-actions');

    assert.ok(
      /<span\s+class="persistent-header-slot"\s+data-persistent-slot="header">[\s\S]*?id="btn-pain"[\s\S]*?<\/button>\s*<\/span>/.test(topActions),
      '#btn-pain must be wrapped in non-div <span class="persistent-header-slot" data-persistent-slot="header">'
    );
    assert.doesNotMatch(
      topActions.slice('<div class="top-actions">'.length),
      /<div\b/,
      '.top-actions must not contain nested <div> elements'
    );

    const start = topActions.indexOf('id="btn-pain"');
    const openTag = topActions.slice(topActions.lastIndexOf('<button', start), topActions.indexOf('>', start) + 1);
    const btnBlock = topActions.slice(topActions.lastIndexOf('<button', start), topActions.indexOf('</button>', start) + '</button>'.length);
    assert.doesNotMatch(openTag, /\bhidden\b/, '#btn-pain must not be hidden');
    assert.match(openTag, /\baria-label=/);
    assert.match(openTag, /\baria-controls="pain-panel"/);
    assert.match(openTag, /\baria-expanded="false"/);
    assert.match(openTag, /\baria-pressed="false"/);
    assert.doesNotMatch(openTag, /\baria-haspopup="dialog"/);
    assert.match(btnBlock, /<span class="btn-label" id="lbl-pain">Pain level<\/span>/);

    // Must use an original pain-scale/meter SVG, distinct from exclamation-circle alert icons.
    const svgMatch = btnBlock.match(/<svg\b[\s\S]*?<\/svg>/);
    assert.ok(svgMatch, '#btn-pain must include an inline SVG icon');
    assert.doesNotMatch(svgMatch[0], /<circle[^>]*cx="12"[^>]*cy="12"[^>]*r="9"/, '#btn-pain icon must not use alert-circle ring');
    assert.doesNotMatch(svgMatch[0], /<path[^>]*d="M12 8v5"/, '#btn-pain icon must not use exclamation-mark stem');
    assert.match(svgMatch[0], /aria-hidden="true"/);
    assert.match(svgMatch[0], /stroke="currentColor"/);
  });

  it('defines inline #pain-panel right beside #tile-grid with no modal dialog popup', () => {
    assert.doesNotMatch(indexHtml, /id="pain-modal"/, '#pain-modal popup must not exist');
    const panel = extractSection(indexHtml, 'id="pain-panel"', '<nav class="pagination-bar"');
    const outerStart = indexHtml.indexOf('id="pain-panel"');
    const outerTag = indexHtml.slice(indexHtml.lastIndexOf('<section', outerStart), indexHtml.indexOf('>', outerStart) + 1);
    assert.match(outerTag, /\bhidden\b/, '#pain-panel must start hidden');
    assert.match(outerTag, /role="region"/);
    assert.doesNotMatch(panel, /role="dialog"|aria-modal="true"/, 'inline pain panel must not be a modal dialog');
    assert.match(outerTag, /aria-labelledby="pain-panel-title"/);
    assert.match(panel, /id="pain-panel-title"/);
    assert.match(panel, /id="pain-result"[^>]*aria-live="polite"/);
    assert.match(panel, /id="pain-face-row"/);
    assert.match(panel, /id="pain-number-grid"/);
    assert.match(panel, /id="btn-pain-repeat"/);
    assert.match(panel, /id="btn-pain-change"/);
    assert.match(panel, /id="btn-pain-close"/);
    assert.match(panel, /id="btn-pain-back"/);
  });

  it('does not hide #btn-pain at any support level or search/filter state in CSS or app.js', () => {
    assert.doesNotMatch(stylesCss, /body\[data-support-level="(?:essential|standard|full)"\][^{]*#btn-pain\b/);
    assert.doesNotMatch(stylesCss, /body\.is-searching[^{]*#btn-pain\b/);
    assert.doesNotMatch(stylesCss, /body\.is-filtering[^{]*#btn-pain\b/);
    assert.doesNotMatch(stylesCss, /#btn-pain\s*\{[^}]*display:\s*none/);
    assert.doesNotMatch(stylesCss, /\.persistent-header-slot\s*\{[^}]*display:\s*none/);
    const applySupportSrc = extractSection(appJs, 'function applySupportLevel()', 'function renderSentenceBar()');
    assert.doesNotMatch(applySupportSrc, /btn-pain|pain-panel/);
  });
});

describe('styles.css tap targets, themes, contrast, and responsive layouts', () => {
  const painCss = extractSection(stylesCss, '/* ── Pain-Response Screen (0–10 Scale & Original SVG Faces) ────────── */', null);

  it('uses display: contents on .persistent-header-slot and min tap target >= 48px across breakpoints', () => {
    const slotRule = extractSection(painCss, '.persistent-header-slot {', '}');
    assert.match(slotRule, /display:\s*contents\s*;/);

    for (const selector of ['#btn-pain', '#btn-pain-close', 'body.is-translating .top-actions #btn-pain', '.pain-num-btn', '.pain-face-btn', '.pain-ctrl-btn']) {
      const block = extractSection(painCss, `${selector} {`, '}');
      const minW = block.match(/min-width:\s*(\d+)px/);
      const minH = block.match(/min-height:\s*(\d+)px/);
      assert.ok(minW && Number(minW[1]) >= 48, `${selector} min-width must be >= 48px`);
      assert.ok(minH && Number(minH[1]) >= 48, `${selector} min-height must be >= 48px`);
    }

    for (const bp of ['@media (max-width: 720px)', '@media (max-width: 440px)', '@media (max-width: 380px)']) {
      const bpStart = painCss.indexOf(bp);
      assert.notEqual(bpStart, -1, `Missing ${bp} override in pain CSS`);
      const bpBlock = extractSection(painCss.slice(bpStart), '.top-actions #btn-pain,', '}');
      assert.match(bpBlock, /#btn-pain-close/);
      assert.match(bpBlock, /min-width:\s*48px/);
      assert.match(bpBlock, /min-height:\s*48px/);
    }

    const minWidths = [...painCss.matchAll(/min-(?:width|height):\s*(\d+)px/g)].map((m) => Number(m[1]));
    assert.ok(minWidths.every((px) => px >= 44), `Found pain CSS min size under 44px: ${minWidths.join(', ')}`);
  });

  it('prevents flex-column children inside .pain-panel from shrinking on narrow viewports', () => {
    const rule = extractSection(painCss, '.pain-panel > * {', '}');
    assert.match(rule, /flex-shrink:\s*0\s*;/);
  });

  it('defines night theme rules and responsive layouts for Z Fold, iPad, and iPhone widths', () => {
    assert.match(painCss, /body\.theme-night #btn-pain\s*\{/);
    assert.match(painCss, /body\.theme-night \.pain-panel\s*\{/);
    assert.match(painCss, /@media \(max-width: 860px\) and \(min-width: 601px\)/);
    assert.match(painCss, /@media \(max-width: 600px\)/);
    assert.match(painCss, /@media \(max-width: 380px\)/);
  });

  it('maintains WCAG AA (>= 4.5:1) text contrast for all severity bands in default and night themes', () => {
    const defaultCard = extractSection(painCss, '.pain-panel {', '}');
    const nightCard = extractSection(painCss, 'body.theme-night .pain-panel {', '}');

    for (const [label, block] of [['default', defaultCard], ['night', nightCard]]) {
      for (const band of ['none', 'mild', 'moderate', 'severe']) {
        const bgMatch = block.match(new RegExp(`--pain-${band}-bg:\\s*(#[0-9A-Fa-f]{6})`));
        const fgMatch = block.match(new RegExp(`--pain-${band}-fg:\\s*(#[0-9A-Fa-f]{6})`));
        assert.ok(bgMatch && fgMatch, `Missing ${band} bg/fg vars in ${label} theme`);
        const ratio = contrastRatio(fgMatch[1], bgMatch[1]);
        assert.ok(ratio >= 4.5, `${label} ${band} contrast ${ratio.toFixed(2)}:1 is below 4.5:1`);
      }
    }
  });
});

describe('app.js pain screen wiring, privacy, and no network/storage', () => {
  const painSectionSrc = extractSection(
    appJs,
    '// ── Pain-Response Screen (0–10 Scale & Original SVG Faces) ──────────',
    "if ('serviceWorker' in navigator)"
  );

  it('imports pain-scale.js and pain-faces.js and calls existing speakText()', () => {
    assert.match(appJs, /from\s+['"]\.\/pain-scale\.js['"]/);
    assert.match(appJs, /from\s+['"]\.\/pain-faces\.js['"]/);
    assert.match(painSectionSrc, /speakText\(/);
    assert.doesNotMatch(painSectionSrc, /speechSynthesis|MommaNativeTTS|neuralTTS\.speak/);
  });

  it('contains no network or localStorage references in any pain module or handler', () => {
    const forbiddenNetworkPatterns = [
      ['fetch', /\bfetch\b/],
      ['XMLHttpRequest', /\bXMLHttpRequest\b/],
      ['ActiveXObject', /\bActiveXObject\b/],
      ['sendBeacon', /\bsendBeacon\b/],
      ['WebSocket', /\bWebSocket\b/],
    ];
    for (const [name, src] of [
      ['pain-scale.js', painScaleJs],
      ['pain-faces.js', painFacesJs],
      ['app.js pain section', painSectionSrc],
    ]) {
      for (const [apiName, pattern] of forbiddenNetworkPatterns) {
        assert.doesNotMatch(src, pattern, `${name} must not reference ${apiName}`);
      }
      assert.doesNotMatch(src, /\blocalStorage\b/, `${name} must not access localStorage`);
    }
  });

  it('re-renders pain labels inside applyLanguageAndTheme()', () => {
    const applyFn = extractSection(appJs, 'function applyLanguageAndTheme()', 'function renderSentenceBar()');
    assert.match(applyFn, /renderPainPanelContent\(/);
  });
});

describe('Pain screen behavioral contract (VM harness)', () => {
  it('opens with no answer preselected and shows ONE style at a time (faces by default, or 0-10 numbers when selected — never both)', () => {
    const h = createPainHarness();
    h.elBtnPain.click();

    assert.equal(h.elPainPanel.hidden, false);
    assert.equal(h.elGrid.hidden, true);
    assert.equal(h.sandbox.painSelectedLevel, null);
    assert.equal(h.elPainResult.dataset.band, 'empty');
    assert.equal(h.elBtnPainRepeat.disabled, true);
    assert.equal(h.elBtnPainChange.disabled, true);
    assert.equal(h.elPainResultSeverity.hidden, true);
    assert.equal(h.spokenCalls.length, 0);

    // Default style is 'faces': ONLY faces rendered, numbers hidden & empty
    assert.equal(h.elPainPanel.dataset.painStyle, 'faces');
    assert.equal(h.elPainFaceRow.hidden, false);
    assert.equal(h.elPainNumberGrid.hidden, true);
    assert.equal(Array.isArray(h.elPainFaceRow.children), false);
    assert.equal(Array.isArray(h.elPainNumberGrid.children), false);
    assert.equal(h.getFaceButtons().length, 6);
    assert.equal(h.getNumberButtons().length, 0);

    for (const btn of h.getFaceButtons()) {
      const faceId = btn.dataset.faceId;
      const mapped = resolveFaceToLevel(faceId);
      const btnChildren = Array.from(btn.children);
      assert.equal(btn.dataset.level, String(mapped));
      assert.equal(btn.dataset.band, getPainSeverity(mapped));
      assert.equal(btn.getAttribute('aria-pressed'), 'false');
      assert.equal(btn.classList.contains('is-selected'), false);
      assert.ok(btnChildren.find((c) => c.className === 'pain-face-art')?.innerHTML.includes('<svg'));
      assert.ok(btnChildren.find((c) => c.className === 'pain-face-caption')?.textContent.length > 0);
    }

    // Switching to 'numbers': ONLY 0-10 numbers rendered, faces hidden & empty
    h.sandbox.prefs.painScaleStyle = 'numbers';
    h.sandbox.renderPainPanelContent();
    assert.equal(h.elPainPanel.dataset.painStyle, 'numbers');
    assert.equal(h.elPainFaceRow.hidden, true);
    assert.equal(h.elPainNumberGrid.hidden, false);
    assert.equal(h.getFaceButtons().length, 0);
    const nums = h.getNumberButtons();
    assert.equal(nums.length, 11);

    for (const [idx, btn] of nums.entries()) {
      const band = getPainSeverity(idx);
      const btnChildren = Array.from(btn.children);
      assert.equal(btn.dataset.level, String(idx));
      assert.equal(btn.dataset.band, band);
      assert.equal(btn.getAttribute('aria-pressed'), 'false');
      assert.equal(btn.classList.contains('is-selected'), false);
      assert.match(btn.getAttribute('aria-label'), new RegExp(`Pain ${idx} of 10`));
      assert.equal(btnChildren.some((c) => c.className === 'pain-color-band'), true);
      assert.equal(btnChildren.find((c) => c.className === 'pain-num-value')?.textContent, String(idx));
      assert.ok(btnChildren.find((c) => c.className === 'pain-num-severity')?.textContent.length > 0);
    }
  });

  it('selects and speaks every integer 0–10 with the expected localized sentence and severity label', () => {
    const h = createPainHarness({ painScaleStyle: 'numbers' });
    h.elBtnPain.click();

    const nums = h.getNumberButtons();
    for (const level of PAIN_LEVELS) {
      h.spokenCalls.length = 0;
      nums[level].click();

      const expectedBand = getPainSeverity(level);
      const expectedSentence = formatPainSentence(level);
      assert.equal(h.elPainResult.dataset.band, expectedBand);
      assert.equal(h.elPainResultText.textContent, expectedSentence);
      assert.equal(h.elPainResultSeverity.hidden, false);
      assert.ok(h.elPainResultSeverity.textContent.length > 0);
      assert.equal(h.elBtnPainRepeat.disabled, false);
      assert.equal(h.elBtnPainChange.disabled, false);

      assert.equal(h.spokenCalls.length, 1, `Level ${level} should trigger exactly one speakText call`);
      assert.equal(h.spokenCalls[0].text, expectedSentence);
      assert.equal(h.spokenCalls[0].opts.lang, 'en');

      for (const [idx, btn] of nums.entries()) {
        assert.equal(btn.getAttribute('aria-pressed'), String(idx === level));
        assert.equal(btn.classList.contains('is-selected'), idx === level);
      }
    }
  });

  it('resolves every face tap to its matching integer level and speaks the same sentence', () => {
    const h = createPainHarness();
    h.elBtnPain.click();

    for (const btn of h.getFaceButtons()) {
      h.spokenCalls.length = 0;
      const expectedLevel = resolveFaceToLevel(btn.dataset.faceId);
      btn.click();

      assert.equal(h.sandbox.painSelectedLevel, expectedLevel);
      assert.equal(h.elPainResultText.textContent, formatPainSentence(expectedLevel));
      assert.equal(h.spokenCalls.length, 1);
      assert.equal(h.spokenCalls[0].text, formatPainSentence(expectedLevel));
      assert.equal(h.getNumberButtons().length, 0);
      assert.equal(btn.getAttribute('aria-pressed'), 'true');
      assert.equal(btn.classList.contains('is-selected'), true);
    }
  });

  it('Repeat re-speaks, Change clears selection and focuses the grid', () => {
    const h = createPainHarness({ painScaleStyle: 'numbers' });
    h.elBtnPain.click();

    h.getNumberButtons()[6].click();
    assert.equal(h.spokenCalls.length, 1);

    h.elBtnPainRepeat.click();
    assert.equal(h.spokenCalls.length, 2);
    assert.equal(h.spokenCalls[1].text, formatPainSentence(6));

    h.elBtnPainChange.click();
    assert.equal(h.sandbox.painSelectedLevel, null);
    assert.equal(h.elPainResult.dataset.band, 'empty');
    assert.equal(h.elBtnPainRepeat.disabled, true);
    assert.equal(h.elBtnPainChange.disabled, true);
    assert.equal(h.document.activeElement, h.getNumberButtons()[0]);
  });

  it('focuses the active style group on open and Change in both Faces and Numbers modes', () => {
    const faces = createPainHarness({ painScaleStyle: 'faces' });
    faces.elBtnPain.focus();
    faces.elBtnPain.click();
    assert.equal(faces.elPainPanel.hidden, false);
    assert.equal(faces.elPainNumberGrid.hidden, true);
    assert.equal(faces.getNumberButtons().length, 0);
    assert.equal(faces.document.activeElement, faces.getFaceButtons()[0]);

    const selectedFace = faces.getFaceButtons()[4];
    selectedFace.click();
    assert.equal(faces.sandbox.painSelectedLevel, resolveFaceToLevel(selectedFace.dataset.faceId));
    faces.elBtnPainChange.click();
    assert.equal(faces.sandbox.painSelectedLevel, null);
    assert.equal(faces.document.activeElement, faces.getFaceButtons()[0]);

    const numbers = createPainHarness({ painScaleStyle: 'numbers' });
    numbers.elBtnPain.focus();
    numbers.elBtnPain.click();
    assert.equal(numbers.elPainFaceRow.hidden, true);
    assert.equal(numbers.getFaceButtons().length, 0);
    assert.equal(numbers.document.activeElement, numbers.getNumberButtons()[0]);

    numbers.getNumberButtons()[6].click();
    numbers.elBtnPainChange.click();
    assert.equal(numbers.sandbox.painSelectedLevel, null);
    assert.equal(numbers.document.activeElement, numbers.getNumberButtons()[0]);
  });

  it('preserves composed sentence tokens, #sentence-content, history, and localStorage across open/select/close', () => {
    const h = createPainHarness({
      painScaleStyle: 'numbers',
      initialTokens: [{ text: 'Please' }, { text: 'call' }, { text: 'nurse' }],
      initialSentenceText: 'Please call nurse',
      initialHistory: ['I am cold'],
    });
    h.elBtnPain.click();
    h.getNumberButtons()[8].click();
    h.elBtnPainBack.click();

    assert.equal(h.elPainModal.hidden, true);
    assert.deepEqual(
      h.sandbox.tokenObjects.map((t) => t.text),
      ['Please', 'call', 'nurse']
    );
    assert.equal(h.elSentenceContent.textContent, 'Please call nurse');
    assert.deepEqual(h.sandbox.prefs.history, ['I am cold']);
    assert.equal(h.storageCalls.length, 0);

    // Re-opening must start clean with no preselection.
    h.elBtnPain.click();
    assert.equal(h.sandbox.painSelectedLevel, null);
    assert.equal(h.elPainResult.dataset.band, 'empty');
  });

  it('closes on Escape or #btn-pain toggle, hides #tile-grid inline, and supports arrow keys without modal Tab trap', () => {
    const h = createPainHarness({ painScaleStyle: 'numbers' });
    h.elBtnPain.focus();
    h.elBtnPain.click();
    assert.equal(h.elPainPanel.hidden, false);

    const nums = h.getNumberButtons();
    assert.equal(h.document.activeElement, nums[0]);

    // Arrow navigation in the number grid (with HTMLCollection-like children)
    h.document.dispatchKeydown('ArrowRight', nums[0]);
    assert.equal(h.document.activeElement, nums[1]);
    h.document.dispatchKeydown('ArrowLeft', nums[1]);
    assert.equal(h.document.activeElement, nums[0]);
    h.document.dispatchKeydown('ArrowDown', nums[0]);
    assert.equal(h.document.activeElement, nums[1]);
    h.document.dispatchKeydown('ArrowUp', nums[1]);
    assert.equal(h.document.activeElement, nums[0]);
    h.document.dispatchKeydown('End', nums[0]);
    assert.equal(h.document.activeElement, nums[10]);
    h.document.dispatchKeydown('Home', nums[10]);
    assert.equal(h.document.activeElement, nums[0]);

    // Switch to faces style and test arrow navigation in the face row
    h.sandbox.prefs.painScaleStyle = 'faces';
    h.sandbox.renderPainPanelContent();
    const faces = h.getFaceButtons();
    faces[0].focus();
    h.document.dispatchKeydown('ArrowRight', faces[0]);
    assert.equal(h.document.activeElement, faces[1]);
    h.document.dispatchKeydown('ArrowLeft', faces[1]);
    assert.equal(h.document.activeElement, faces[0]);
    h.document.dispatchKeydown('ArrowDown', faces[0]);
    assert.equal(h.document.activeElement, faces[1]);
    h.document.dispatchKeydown('ArrowUp', faces[1]);
    assert.equal(h.document.activeElement, faces[0]);
    h.document.dispatchKeydown('End', faces[0]);
    assert.equal(h.document.activeElement, faces[5]);
    h.document.dispatchKeydown('Home', faces[5]);
    assert.equal(h.document.activeElement, faces[0]);

    // Inline pain panel swaps out #tile-grid in place and allows toggling back via #btn-pain
    assert.equal(h.elGrid.hidden, true);
    assert.equal(h.elBtnPain.getAttribute('aria-pressed'), 'true');
    assert.equal(h.elBtnPain.getAttribute('aria-expanded'), 'true');
    h.elBtnPain.click();
    assert.equal(h.elPainPanel.hidden, true);
    assert.equal(h.elGrid.hidden, false);
    assert.equal(h.elBtnPain.getAttribute('aria-pressed'), 'false');
    // Re-open to verify Escape closes and returns focus
    h.elBtnPain.click();
    assert.equal(h.elPainPanel.hidden, false);
    assert.equal(h.elGrid.hidden, true);

    // Escape closes and returns focus to #btn-pain
    const escEvt = h.document.dispatchKeydown('Escape', nums[0]);
    assert.equal(escEvt.defaultPrevented, true);
    assert.equal(h.elPainModal.hidden, true);
    assert.equal(h.document.activeElement, h.elBtnPain);
  });

  it('uses localized ui.pain strings when available and falls back to English for missing keys', () => {
    const h = createPainHarness({
      initialLang: 'es',
      painScaleStyle: 'numbers',
      customUiStrings: () => ({
        pain: {
          buttonLabel: 'Dolor',
          title: 'Nivel de dolor',
          sentenceTemplate: 'Mi dolor es {n} de 10.',
          severityLabels: {
            none: 'Sin dolor',
            mild: 'Leve',
            moderate: 'Moderado',
            severe: 'Intenso',
          },
          repeat: 'Repetir',
          change: 'Cambiar',
        },
      }),
    });

    h.sandbox.renderPainPanelContent();
    assert.equal(h.els.get('lbl-pain').textContent, 'Dolor');
    assert.equal(h.els.get('pain-panel-title').textContent, 'Nivel de dolor');
    assert.equal(h.elBtnPainRepeat.textContent, 'Repetir');
    assert.equal(h.elBtnPainChange.textContent, 'Cambiar');
    // Missing close falls back to English
    assert.equal(h.elBtnPainBack.textContent, 'Close');

    h.elBtnPain.click();
    h.getNumberButtons()[5].click();
    assert.equal(h.elPainResultText.textContent, 'Mi dolor es 5 de 10. Moderado');
    assert.equal(h.spokenCalls[0].text, 'Mi dolor es 5 de 10. Moderado');
    assert.equal(h.spokenCalls[0].opts.lang, 'es');
  });

  it('opens from Home across essential, standard, and full, selects 0–10 with zero fetch(), preserves sentence, and restores focus', () => {
    for (const level of ['essential', 'standard', 'full']) {
      const h = createPainHarness({
        withReachability: true,
        painScaleStyle: 'numbers',
        initialSupportLevel: level,
        initialActiveTab: 'starters',
        initialTokens: [{ text: 'I need' }, { text: 'help' }],
        initialSentenceText: 'I need help',
      });

      h.sandbox.applySupportLevel();
      assert.equal(h.body.dataset.supportLevel, level);
      assert.equal(h.elBtnPain.hidden, false, `${level}: #btn-pain must be visible on Home`);

      h.elBtnPain.focus();
      h.elBtnPain.click();
      assert.equal(h.elPainModal.hidden, false, `${level}: #pain-modal should open from Home`);
      assert.equal(h.sandbox.painSelectedLevel, null, `${level}: opening must not preselect`);
      assert.equal(h.fetchCalls.length, 0);
      assert.equal(h.xhrCalls.length, 0);

      assert.equal(h.getFaceButtons().length, 0, `${level}: faces must stay empty in numbers style`);
      const nums = h.getNumberButtons();
      assert.equal(nums.length, 11);
      for (const painLevel of PAIN_LEVELS) {
        h.spokenCalls.length = 0;
        nums[painLevel].click();
        assert.equal(h.spokenCalls.length, 1);
        assert.equal(h.spokenCalls[0].text, formatPainSentence(painLevel));
        assert.equal(h.fetchCalls.length, 0, `${level} level ${painLevel} must not call fetch()`);
        assert.equal(h.xhrCalls.length, 0, `${level} level ${painLevel} must not use XMLHttpRequest`);
      }

      h.elBtnPainClose.click();
      assert.equal(h.elPainModal.hidden, true);
      assert.equal(h.elBtnPain.hidden, false);
      assert.equal(h.document.activeElement, h.elBtnPain, `${level}: close must restore focus to #btn-pain`);
      assert.deepEqual(h.sandbox.tokenObjects.map((t) => t.text), ['I need', 'help']);
      assert.equal(h.elSentenceContent.textContent, 'I need help');
      assert.equal(h.sandbox.searchOpen, false);
      assert.equal(h.sandbox.searchQuery, '');
      assert.equal(h.fetchCalls.length, 0);
      assert.equal(h.xhrCalls.length, 0);
    }
  });

  it('opens from the active letter screen, selects 0–10 with zero fetch(), and closes preserving sentence, search, and letter-screen state', () => {
    for (const supportLevel of ['standard', 'full']) {
      const h = createPainHarness({
        withReachability: true,
        painScaleStyle: 'numbers',
        initialSupportLevel: supportLevel,
        initialActiveTab: 'starters',
        initialTokens: [{ text: 'Call' }, { text: 'nurse' }],
        initialSentenceText: 'Call nurse',
      });

      h.sandbox.applySupportLevel();
      // Enter the active letter screen via setSearchOpen(true) and populate a query.
      h.sandbox.searchQuery = 'pa';
      h.sandbox.setSearchOpen(true, false);
      assert.equal(h.sandbox.searchOpen, true);
      assert.equal(h.sandbox.searchQuery, 'pa');
      assert.equal(h.body.classList.contains('is-searching'), true);
      assert.equal(h.body.classList.contains('is-filtering'), true);
      assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true);
      assert.equal(h.elSearchBar.hidden, false);
      assert.equal(h.elInlineLetterInput.value, 'pa');
      assert.equal(h.elBtnPain.hidden, false, `${supportLevel}: #btn-pain must be visible on letter screen`);

      // Open #pain-modal from the active letter screen
      h.elBtnPain.focus();
      h.elBtnPain.click();
      assert.equal(h.elPainModal.hidden, false);
      assert.equal(h.sandbox.painSelectedLevel, null);
      assert.equal(h.fetchCalls.length, 0);
      assert.equal(h.xhrCalls.length, 0);

      // Select every level 0–10 with zero fetch() or XMLHttpRequest calls
      const nums = h.getNumberButtons();
      assert.equal(nums.length, 11);
      for (const painLevel of PAIN_LEVELS) {
        h.spokenCalls.length = 0;
        nums[painLevel].click();
        assert.equal(h.spokenCalls.length, 1);
        assert.equal(h.spokenCalls[0].text, formatPainSentence(painLevel));
        assert.equal(h.fetchCalls.length, 0);
        assert.equal(h.xhrCalls.length, 0);
      }

      // Closing via #btn-pain-back preserves sentence and full letter-screen state and restores focus to #btn-pain
      h.elBtnPainBack.click();
      assert.equal(h.elPainModal.hidden, true);
      assert.equal(h.elBtnPain.hidden, false);
      assert.equal(h.document.activeElement, h.elBtnPain);
      assert.deepEqual(h.sandbox.tokenObjects.map((t) => t.text), ['Call', 'nurse']);
      assert.equal(h.elSentenceContent.textContent, 'Call nurse');
      assert.equal(h.sandbox.searchOpen, true);
      assert.equal(h.sandbox.searchQuery, 'pa');
      assert.equal(h.elInlineLetterInput.value, 'pa');
      assert.equal(h.body.classList.contains('is-searching'), true);
      assert.equal(h.body.classList.contains('is-filtering'), true);
      assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true);
      assert.equal(h.elSearchBar.hidden, false);

      // Re-opening and closing via Escape also preserves letter-screen state and focus
      h.elBtnPain.click();
      assert.equal(h.elPainModal.hidden, false);
      assert.equal(h.sandbox.painSelectedLevel, null);
      const escEvt = h.document.dispatchKeydown('Escape', h.getNumberButtons()[0]);
      assert.equal(escEvt.defaultPrevented, true);
      assert.equal(h.elPainModal.hidden, true);
      assert.equal(h.document.activeElement, h.elBtnPain);
      assert.equal(h.sandbox.searchOpen, true);
      assert.equal(h.sandbox.searchQuery, 'pa');
      assert.equal(h.body.classList.contains('is-searching'), true);
      assert.equal(h.body.classList.contains('is-filtering'), true);
      assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true);
      assert.equal(h.fetchCalls.length, 0);
      assert.equal(h.xhrCalls.length, 0);
    }
  });

  it('keeps tapping the urgent.pain tile from Home starters and the urgent topic board instant-speaking without opening #pain-panel', () => {
    const urgentPainHome = DEFAULT_STARTERS.find((item) => item.conceptId === 'urgent.pain');
    const urgentPainBoard = getLocalizedBoards('en').urgent.items.find((item) => item.conceptId === 'urgent.pain');
    assert.ok(urgentPainHome);
    assert.ok(urgentPainBoard);
    assert.equal(urgentPainHome.speakText, 'I am in pain');
    assert.equal(urgentPainHome.instantSpeak, true);
    assert.equal(urgentPainBoard.speakText || urgentPainBoard.text, 'I am in pain');
    assert.equal(urgentPainBoard.instantSpeak, true);

    for (const supportLevel of ['essential', 'standard', 'full']) {
      for (const [source, tile] of [['Home starters', urgentPainHome], ['urgent topic board', urgentPainBoard]]) {
        const h = createPainHarness({
          withReachability: true,
          initialSupportLevel: supportLevel,
          initialActiveTab: source === 'Home starters' ? 'starters' : 'urgent',
          initialTokens: [],
          initialSentenceText: '',
          initialPreviewMode: supportLevel === 'full',
        });

        h.sandbox.applySupportLevel();
        assert.equal(h.elPainModal.hidden, true);
        assert.equal(h.elBtnPain.hidden, false);

        h.advanceClock(500);
        h.sandbox.handleTileTap(tile);

        assert.equal(h.elPainModal.hidden, true, `${supportLevel}/${source}: urgent.pain must not open #pain-panel`);
        assert.equal(h.spokenCalls.length, 1, `${supportLevel}/${source}: urgent.pain must trigger one speech call`);
        assert.equal(h.spokenCalls[0].full, true);
        assert.equal(h.spokenCalls[0].text, 'I am in pain');
        assert.equal(h.fetchCalls.length, 0);
        assert.equal(h.xhrCalls.length, 0);
      }
    }

    // Also verify every supported language's urgent topic board entry stays instant-speak without opening #pain-panel.
    for (const { code } of SUPPORTED_LANGUAGES) {
      const boardItem = getLocalizedBoards(code).urgent.items.find((item) => item.conceptId === 'urgent.pain');
      assert.ok(boardItem, `${code}: missing urgent.pain in urgent topic board`);
      assert.equal(boardItem.instantSpeak, true, `${code}: urgent.pain board tile must stay instantSpeak`);

      const h = createPainHarness({
        withReachability: true,
        initialLang: code,
        dir: getLanguageMeta(code).dir,
        initialSupportLevel: 'standard',
        initialActiveTab: 'urgent',
        initialTokens: [],
        initialSentenceText: '',
      });
      h.advanceClock(500);
      h.sandbox.handleTileTap(boardItem);
      assert.equal(h.elPainModal.hidden, true, `${code}: urgent.pain must not open #pain-panel`);
      assert.equal(h.spokenCalls.length, 1, `${code}: urgent.pain must trigger one speech call`);
      assert.equal(h.spokenCalls[0].full, true);
      assert.equal(h.spokenCalls[0].text, boardItem.speakText || boardItem.text);
      assert.equal(h.fetchCalls.length, 0);
      assert.equal(h.xhrCalls.length, 0);
    }
  });

  it('speaks every value 0–10 through the real app.js OS speech path with selected voice, rate, and clamped volume', () => {
    const EXPECTED_SEVERITY_LABELS = {
      0: 'No pain',
      1: 'Mild pain',
      2: 'Mild pain',
      3: 'Mild pain',
      4: 'Moderate pain',
      5: 'Moderate pain',
      6: 'Moderate pain',
      7: 'Severe pain',
      8: 'Severe pain',
      9: 'Severe pain',
      10: 'Severe pain',
    };
    const voices = [
      { name: 'Aaron', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.Aaron' },
      { name: 'Moira', lang: 'en-IE', localService: true, voiceURI: 'com.apple.voice.compact.en-IE.Moira' },
      { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.Samantha' },
    ];
    // app.js selects OS voices by prefs.voiceName (not prefs.voiceURI).
    const h = createPainHarness({
      withRealSpeech: true,
      painScaleStyle: 'numbers',
      voiceEngine: 'os',
      voiceName: 'Moira',
      rate: 0.85,
      volume: 0.723, // clampVolume rounds to 0.72
      voices,
    });

    assert.equal(h.sandbox.pickBestLocalVoice('en').name, 'Moira');
    assert.equal(h.sandbox.clampVolume(0.723), 0.72);
    assert.equal(h.sandbox.clampVolume(1.5), 1);
    assert.equal(h.sandbox.clampVolume(-0.2), 0);

    h.elBtnPain.click();
    assert.equal(h.getFaceButtons().length, 0);
    const nums = h.getNumberButtons();
    assert.equal(nums.length, 11);

    for (const level of PAIN_LEVELS) {
      h.neuralCalls.length = 0;
      h.synthSpoken.length = 0;
      nums[level].click();

      const expectedBand = getPainSeverity(level);
      const expectedSeverity = EXPECTED_SEVERITY_LABELS[level];
      const expectedPrefix = `My pain is ${level} out of 10.`;
      const expectedSentence = `${expectedPrefix} ${expectedSeverity}`;

      assert.equal(h.elPainResult.dataset.band, expectedBand);
      assert.equal(h.elPainResultText.textContent, expectedSentence);
      assert.ok(h.elPainResultText.textContent.startsWith(expectedPrefix));
      assert.equal(h.elPainResultSeverity.hidden, false);
      assert.equal(h.elPainResultSeverity.textContent, expectedSeverity);

      assert.equal(h.neuralCalls.length, 1, `Level ${level} should invoke neuralTTS.speak once`);
      assert.equal(h.neuralCalls[0].text, expectedSentence);
      assert.equal(h.neuralCalls[0].opts.engine, 'os');
      assert.equal(h.neuralCalls[0].opts.lang, 'en');
      assert.equal(h.neuralCalls[0].opts.rate, 0.85);
      assert.equal(h.neuralCalls[0].opts.volume, 0.72);

      assert.equal(h.synthSpoken.length, 1, `Level ${level} should emit one SpeechSynthesisUtterance`);
      const utter = h.synthSpoken[0];
      assert.equal(utter.text, expectedSentence);
      assert.equal(utter.lang, 'en-US');
      assert.equal(utter.rate, 0.85);
      assert.equal(utter.volume, 0.72);
      assert.equal(utter.voice.name, 'Moira');
      assert.equal(utter.voice.voiceURI, 'com.apple.voice.compact.en-IE.Moira');
    }

    // Repeat button also flows through the real speech path.
    h.neuralCalls.length = 0;
    h.synthSpoken.length = 0;
    h.elBtnPainRepeat.click();
    assert.equal(h.neuralCalls.length, 1);
    assert.equal(h.synthSpoken.length, 1);
    assert.equal(h.synthSpoken[0].text, 'My pain is 10 out of 10. Severe pain');
    assert.equal(h.synthSpoken[0].voice.name, 'Moira');
    assert.equal(h.fetchCalls.length, 0);
    assert.equal(h.xhrCalls.length, 0);
  });

  it('speaks every value 0–10 through the real app.js neural Kokoro speech path with selected voiceId, lang, rate, and clamped volume', () => {
    const EXPECTED_SEVERITY_LABELS = {
      0: 'No pain',
      1: 'Mild pain',
      2: 'Mild pain',
      3: 'Mild pain',
      4: 'Moderate pain',
      5: 'Moderate pain',
      6: 'Moderate pain',
      7: 'Severe pain',
      8: 'Severe pain',
      9: 'Severe pain',
      10: 'Severe pain',
    };
    // Pick a real non-default Kokoro English voice to prove selection is honored.
    const h = createPainHarness({
      withRealSpeech: true,
      painScaleStyle: 'numbers',
      voiceEngine: 'kokoro',
      kokoroVoiceId: 'af_bella',
      rate: 0.82,
      volume: 1.35, // clampVolume clamps to 1
    });

    assert.equal(h.sandbox.getSelectedNeuralVoiceId('kokoro', 'en'), 'af_bella');
    h.elBtnPain.click();
    const nums = h.getNumberButtons();

    for (const level of PAIN_LEVELS) {
      h.neuralCalls.length = 0;
      h.synthSpoken.length = 0;
      nums[level].click();

      const expectedSeverity = EXPECTED_SEVERITY_LABELS[level];
      const expectedSentence = `My pain is ${level} out of 10. ${expectedSeverity}`;

      assert.equal(h.elPainResultText.textContent, expectedSentence);
      assert.equal(h.elPainResultSeverity.textContent, expectedSeverity);
      assert.equal(h.elPainResult.dataset.band, getPainSeverity(level));

      assert.equal(h.neuralCalls.length, 1, `Level ${level} should invoke neuralTTS.speak once`);
      assert.equal(h.neuralCalls[0].text, expectedSentence);
      assert.equal(h.neuralCalls[0].opts.engine, 'kokoro');
      assert.equal(h.neuralCalls[0].opts.voiceId, 'af_bella');
      assert.equal(h.neuralCalls[0].opts.lang, 'en');
      assert.equal(h.neuralCalls[0].opts.rate, 0.82);
      assert.equal(h.neuralCalls[0].opts.volume, 1);
      assert.equal(h.synthSpoken.length, 0, `Level ${level} must not fall back to speechSynthesis when Kokoro succeeds`);
    }

    // Repeat button also uses the selected Kokoro voice.
    h.neuralCalls.length = 0;
    h.elBtnPainRepeat.click();
    assert.equal(h.neuralCalls.length, 1);
    assert.equal(h.neuralCalls[0].opts.voiceId, 'af_bella');
    assert.equal(h.neuralCalls[0].text, 'My pain is 10 out of 10. Severe pain');
    assert.equal(h.fetchCalls.length, 0);
    assert.equal(h.xhrCalls.length, 0);
  });

  it('enforces full face-to-number agreement for face0–face5 and leaves all faces unselected for odd numbers 1, 3, 5, 7, 9', () => {
    const EXPECTED_FACES = [
      ['face0', 0, 'none', 'No pain'],
      ['face1', 2, 'mild', 'Mild pain'],
      ['face2', 4, 'moderate', 'Moderate pain'],
      ['face3', 6, 'moderate', 'Moderate pain'],
      ['face4', 8, 'severe', 'Severe pain'],
      ['face5', 10, 'severe', 'Severe pain'],
    ];
    const voices = [
      { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.Samantha' },
    ];
    const h = createPainHarness({
      withRealSpeech: true,
      painScaleStyle: 'faces',
      voiceEngine: 'os',
      voiceName: 'Samantha',
      rate: 0.9,
      volume: 0.8,
      voices,
    });

    h.elBtnPain.click();
    const captureSpokenAndResult = () => ({
      text: h.elPainResultText.textContent,
      severity: h.elPainResultSeverity.textContent,
      band: h.elPainResult.dataset.band,
      spoken: h.synthSpoken.map((u) => ({
        text: u.text,
        lang: u.lang,
        rate: u.rate,
        volume: u.volume,
        voiceName: u.voice?.name,
        voiceURI: u.voice?.voiceURI,
      })),
    });

    for (const [faceIdx, [faceId, expectedLevel, expectedBand, expectedSeverity]] of EXPECTED_FACES.entries()) {
      h.sandbox.prefs.painScaleStyle = 'faces';
      h.sandbox.renderPainPanelContent();
      assert.equal(h.getNumberButtons().length, 0);
      const faces = h.getFaceButtons();
      const faceBtn = faces[faceIdx];
      assert.equal(faceBtn.dataset.faceId, faceId);

      h.synthSpoken.length = 0;
      faceBtn.click();
      const viaFace = captureSpokenAndResult();

      assert.equal(viaFace.text, `My pain is ${expectedLevel} out of 10. ${expectedSeverity}`);
      assert.equal(viaFace.severity, expectedSeverity);
      assert.equal(viaFace.band, expectedBand);
      assert.equal(viaFace.spoken.length, 1);
      for (const [i, btn] of faces.entries()) {
        assert.equal(btn.getAttribute('aria-pressed'), String(i === faceIdx));
        assert.equal(btn.classList.contains('is-selected'), i === faceIdx);
      }

      h.sandbox.prefs.painScaleStyle = 'numbers';
      h.sandbox.renderPainPanelContent();
      assert.equal(h.getFaceButtons().length, 0);
      const nums = h.getNumberButtons();
      h.synthSpoken.length = 0;
      nums[expectedLevel].click();
      const viaNumber = captureSpokenAndResult();
      assert.deepEqual(viaFace, viaNumber, `${faceId} must agree completely with number button ${expectedLevel}`);
      for (const [i, btn] of nums.entries()) {
        assert.equal(btn.getAttribute('aria-pressed'), String(i === expectedLevel));
        assert.equal(btn.classList.contains('is-selected'), i === expectedLevel);
      }
    }
    const nums = h.getNumberButtons();
    const faces = h.getFaceButtons();

    // Odd numbers 1, 3, 5, 7, 9 must leave ALL faces unselected while selecting only the odd number.
    for (const odd of [1, 3, 5, 7, 9]) {
      h.synthSpoken.length = 0;
      nums[odd].click();
      const expectedBand = getPainSeverity(odd);
      const expectedSeverity = {
        mild: 'Mild pain',
        moderate: 'Moderate pain',
        severe: 'Severe pain',
      }[expectedBand];

      assert.equal(h.elPainResultText.textContent, `My pain is ${odd} out of 10. ${expectedSeverity}`);
      assert.equal(h.elPainResultSeverity.textContent, expectedSeverity);
      assert.equal(h.elPainResult.dataset.band, expectedBand);
      assert.equal(h.synthSpoken.length, 1);
      assert.equal(h.synthSpoken[0].text, `My pain is ${odd} out of 10. ${expectedSeverity}`);

      for (const [i, btn] of nums.entries()) {
        assert.equal(btn.getAttribute('aria-pressed'), String(i === odd));
        assert.equal(btn.classList.contains('is-selected'), i === odd);
      }
      for (const btn of faces) {
        assert.equal(btn.getAttribute('aria-pressed'), 'false', `Odd level ${odd} must leave ${btn.dataset.faceId} aria-pressed=false`);
        assert.equal(btn.classList.contains('is-selected'), false, `Odd level ${odd} must leave ${btn.dataset.faceId} unselected`);
      }
    }
  });

  it('leaves zero number or face buttons selected on open/re-open and preserves sentence/history across Close buttons and Escape', () => {
    const assertNoneSelected = (h, label) => {
      assert.equal(h.sandbox.painSelectedLevel, null, `${label}: painSelectedLevel must be null`);
      assert.equal(h.elPainResult.dataset.band, 'empty', `${label}: result band must be empty`);
      assert.equal(h.elPainResultSeverity.hidden, true, `${label}: severity label must be hidden`);
      if (h.sandbox.prefs.painScaleStyle === 'numbers') {
        assert.equal(h.getNumberButtons().length, 11, `${label}: expected 11 numbers`);
        assert.equal(h.getFaceButtons().length, 0, `${label}: expected 0 faces in numbers style`);
      } else {
        assert.equal(h.getFaceButtons().length, 6, `${label}: expected 6 faces`);
        assert.equal(h.getNumberButtons().length, 0, `${label}: expected 0 numbers in faces style`);
      }
      for (const btn of h.getNumberButtons()) {
        assert.equal(btn.getAttribute('aria-pressed'), 'false', `${label}: number ${btn.dataset.level} must not be pressed`);
        assert.equal(btn.classList.contains('is-selected'), false, `${label}: number ${btn.dataset.level} must not be selected`);
      }
      for (const btn of h.getFaceButtons()) {
        assert.equal(btn.getAttribute('aria-pressed'), 'false', `${label}: ${btn.dataset.faceId} must not be pressed`);
        assert.equal(btn.classList.contains('is-selected'), false, `${label}: ${btn.dataset.faceId} must not be selected`);
      }
    };

    const h = createPainHarness({
      initialTokens: [{ text: 'Please' }, { text: 'get' }, { text: 'water' }],
      initialSentenceText: 'Please get water',
      initialHistory: ['Hello nurse', 'I am cold'],
    });

    const closePaths = [
      { name: '#btn-pain-close', select: () => { h.sandbox.prefs.painScaleStyle = 'numbers'; h.sandbox.renderPainPanelContent(); h.getNumberButtons()[7].click(); }, close: () => h.elBtnPainClose.click() },
      { name: '#btn-pain-back', select: () => { h.sandbox.prefs.painScaleStyle = 'faces'; h.sandbox.renderPainPanelContent(); h.getFaceButtons()[4].click(); }, close: () => h.elBtnPainBack.click() },
      {
        name: 'Escape',
        select: () => { h.sandbox.prefs.painScaleStyle = 'numbers'; h.sandbox.renderPainPanelContent(); h.getNumberButtons()[3].click(); },
        close: () => {
          const evt = h.document.dispatchKeydown('Escape', h.getNumberButtons()[3]);
          assert.equal(evt.defaultPrevented, true);
        },
      },
    ];

    for (const step of closePaths) {
      h.elBtnPain.focus();
      h.elBtnPain.click();
      assert.equal(h.elPainModal.hidden, false);
      assertNoneSelected(h, `before select (${step.name})`);

      step.select();
      assert.notEqual(h.sandbox.painSelectedLevel, null);

      step.close();
      assert.equal(h.elPainModal.hidden, true, `${step.name} must close modal`);
      assert.equal(h.document.activeElement, h.elBtnPain, `${step.name} must restore focus to #btn-pain`);
      assert.deepEqual(
        h.sandbox.tokenObjects.map((t) => t.text),
        ['Please', 'get', 'water'],
        `${step.name} must preserve tokenObjects`
      );
      assert.equal(h.elSentenceContent.textContent, 'Please get water', `${step.name} must preserve #sentence-content`);
      assert.deepEqual(
        h.sandbox.prefs.history,
        ['Hello nurse', 'I am cold'],
        `${step.name} must preserve prefs.history`
      );
      assert.equal(h.storageCalls.length, 0, `${step.name} must not write to localStorage`);
    }

    // Re-opening after Escape must still leave zero number or face buttons selected.
    h.elBtnPain.click();
    assertNoneSelected(h, 're-open after Escape');
  });

  it('renders inline #pain-panel across all 12 SUPPORTED_LANGUAGES with RTL Arabic arrow keys and zero excluded scale names', () => {
    assert.equal(SUPPORTED_LANGUAGES.length, 12);

    const assertNoExcludedScale = (value, label) => {
      assert.equal(typeof value, 'string', `${label} must be a string`);
      assert.doesNotMatch(value, EXCLUDED_SCALE_PATTERN, `${label} must not reference excluded third-party scales: ${value}`);
    };

    for (const { code } of SUPPORTED_LANGUAGES) {
      const meta = getLanguageMeta(code);
      const ui = getUiStrings(code);
      const h = createPainHarness({
        initialLang: code,
        dir: meta.dir,
      });

      h.elBtnPain.click();
      assert.equal(h.elPainModal.hidden, false, `${code}: #pain-panel must open`);
      assert.equal(h.sandbox.painSelectedLevel, null, `${code}: must not preselect`);
      assert.equal(h.document.documentElement.dir, meta.dir);

      assert.equal(h.els.get('lbl-pain').textContent, ui.pain.buttonLabel);
      assert.equal(h.els.get('pain-panel-title').textContent, ui.pain.title);
      assert.equal(h.els.get('pain-instructions').textContent, ui.pain.instructions);
      assert.equal(h.els.get('pain-disclaimer').textContent, ui.pain.disclaimer);
      assert.equal(h.elBtnPainRepeat.textContent, ui.pain.repeat);
      assert.equal(h.elBtnPainChange.textContent, ui.pain.change);
      assert.equal(h.elBtnPainBack.textContent, ui.pain.close);

      const renderedStrings = [
        [`${code}: #lbl-pain`, h.els.get('lbl-pain').textContent],
        [`${code}: #btn-pain aria-label`, h.elBtnPain.getAttribute('aria-label')],
        [`${code}: #pain-panel-title`, h.els.get('pain-panel-title').textContent],
        [`${code}: #pain-instructions`, h.els.get('pain-instructions').textContent],
        [`${code}: #pain-result-text (empty)`, h.elPainResultText.textContent],
        [`${code}: #pain-disclaimer`, h.els.get('pain-disclaimer').textContent],
        [`${code}: #pain-face-row aria-label`, h.elPainFaceRow.getAttribute('aria-label')],
        [`${code}: #pain-number-grid aria-label`, h.elPainNumberGrid.getAttribute('aria-label')],
        [`${code}: #btn-pain-repeat`, h.elBtnPainRepeat.textContent],
        [`${code}: #btn-pain-change`, h.elBtnPainChange.textContent],
        [`${code}: #btn-pain-close text`, h.elBtnPainClose.textContent],
        [`${code}: #btn-pain-close aria-label`, h.elBtnPainClose.getAttribute('aria-label')],
        [`${code}: #btn-pain-back text`, h.elBtnPainBack.textContent],
        [`${code}: #btn-pain-back aria-label`, h.elBtnPainBack.getAttribute('aria-label')],
      ];

      const faces = h.getFaceButtons();
      assert.equal(faces.length, 6, `${code}: expected 6 face buttons`);
      for (const btn of faces) {
        const faceId = btn.dataset.faceId;
        const caption = btn.children.find?.((c) => c.className === 'pain-face-caption')
          ?? Array.from(btn.children).find((c) => c.className === 'pain-face-caption');
        const art = Array.from(btn.children).find((c) => c.className === 'pain-face-art');
        assert.ok(caption && caption.textContent.trim().length > 0, `${code}/${faceId}: missing face caption`);
        assert.equal(caption.textContent, ui.pain.faceCaptions[faceId]);
        assert.ok(art && art.innerHTML.includes('<svg'), `${code}/${faceId}: missing inline SVG`);

        const titleMatch = art.innerHTML.match(/<title>([^<]+)<\/title>/);
        assert.ok(titleMatch, `${code}/${faceId}: inline SVG must include <title>`);
        const svgAriaMatch = art.innerHTML.match(/\baria-label="([^"]+)"/);
        assert.ok(svgAriaMatch, `${code}/${faceId}: inline SVG must include aria-label`);

        renderedStrings.push(
          [`${code}/${faceId}: button aria-label`, btn.getAttribute('aria-label')],
          [`${code}/${faceId}: caption`, caption.textContent],
          [`${code}/${faceId}: svg <title>`, titleMatch[1]],
          [`${code}/${faceId}: svg aria-label`, svgAriaMatch[1]],
        );
      }

      assert.equal(h.getNumberButtons().length, 0, `${code}: numbers must stay empty in faces style`);
      h.sandbox.prefs.painScaleStyle = 'numbers';
      h.sandbox.renderPainPanelContent();
      assert.equal(h.getFaceButtons().length, 0, `${code}: faces must stay empty in numbers style`);
      const nums = h.getNumberButtons();
      assert.equal(nums.length, 11, `${code}: expected 11 number buttons`);
      for (const [idx, btn] of nums.entries()) {
        const sev = Array.from(btn.children).find((c) => c.className === 'pain-num-severity');
        assert.ok(sev && sev.textContent.trim().length > 0, `${code}/${idx}: missing severity label`);
        assert.equal(sev.textContent, ui.pain.severityLabels[getPainSeverity(idx)]);
        renderedStrings.push(
          [`${code}/num${idx}: aria-label`, btn.getAttribute('aria-label')],
          [`${code}/num${idx}: severity`, sev.textContent],
        );
      }

      for (const sampleLevel of [0, 5, 10]) {
        h.spokenCalls.length = 0;
        nums[sampleLevel].click();
        assert.equal(h.spokenCalls.length, 1);
        assert.equal(h.spokenCalls[0].opts.lang, code);
        assert.ok(h.elPainResultText.textContent.includes(String(sampleLevel)));
        renderedStrings.push(
          [`${code}/result${sampleLevel}: text`, h.elPainResultText.textContent],
          [`${code}/result${sampleLevel}: severity`, h.elPainResultSeverity.textContent],
          [`${code}/result${sampleLevel}: spoken`, h.spokenCalls[0].text],
        );
      }

      for (const [label, value] of renderedStrings) {
        assertNoExcludedScale(value, label);
      }

      if (code === 'ar') {
        assert.equal(meta.dir, 'rtl');
        nums[0].focus();
        h.document.dispatchKeydown('ArrowRight', nums[0]);
        assert.equal(h.document.activeElement, nums[10], 'RTL ArrowRight from 0 must wrap to 10');
        h.document.dispatchKeydown('ArrowRight', nums[10]);
        assert.equal(h.document.activeElement, nums[9], 'RTL ArrowRight from 10 must move to 9');
        h.document.dispatchKeydown('ArrowLeft', nums[9]);
        assert.equal(h.document.activeElement, nums[10], 'RTL ArrowLeft from 9 must move to 10');
        h.document.dispatchKeydown('ArrowLeft', nums[10]);
        assert.equal(h.document.activeElement, nums[0], 'RTL ArrowLeft from 10 must wrap to 0');

        h.sandbox.prefs.painScaleStyle = 'faces';
        h.sandbox.renderPainPanelContent();
        assert.equal(h.getNumberButtons().length, 0, 'ar: numbers must stay empty in faces style');
        const faces = h.getFaceButtons();
        assert.equal(faces.length, 6, 'ar: expected 6 face buttons');
        faces[0].focus();
        h.document.dispatchKeydown('ArrowRight', faces[0]);
        assert.equal(h.document.activeElement, faces[5], 'RTL ArrowRight on faces from 0 must wrap to 5');
        h.document.dispatchKeydown('ArrowRight', faces[5]);
        assert.equal(h.document.activeElement, faces[4], 'RTL ArrowRight on faces from 5 must move to 4');
        h.document.dispatchKeydown('ArrowLeft', faces[4]);
        assert.equal(h.document.activeElement, faces[5], 'RTL ArrowLeft on faces from 4 must move to 5');
        h.document.dispatchKeydown('ArrowLeft', faces[5]);
        assert.equal(h.document.activeElement, faces[0], 'RTL ArrowLeft on faces from 5 must wrap to 0');
      }

      assert.equal(h.fetchCalls.length, 0, `${code}: must not call fetch()`);
      assert.equal(h.xhrCalls.length, 0, `${code}: must not use XMLHttpRequest`);
    }
  });

  it('falls back to English defaults when ui.pain is completely missing or missing nested keys, with zero excluded scale names', () => {
    const h = createPainHarness({
      initialLang: 'fr',
      customUiStrings: () => ({}),
    });

    h.elBtnPain.click();
    assert.equal(h.els.get('lbl-pain').textContent, 'Pain level');
    assert.equal(h.els.get('pain-panel-title').textContent, 'Pain Level (0–10)');
    assert.equal(h.els.get('pain-instructions').textContent, 'Tap a face or a number from 0 to 10 to show your pain level.');
    assert.equal(h.elBtnPainRepeat.textContent, 'Repeat');
    assert.equal(h.elBtnPainChange.textContent, 'Change');
    assert.equal(h.elBtnPainBack.textContent, 'Close');
    assert.equal(h.elBtnPainClose.getAttribute('aria-label'), 'Close');
    assert.equal(h.elPainFaceRow.getAttribute('aria-label'), 'Pain faces');
    assert.equal(h.elPainNumberGrid.getAttribute('aria-label'), 'Pain scale 0 to 10');

    for (const faceBtn of h.getFaceButtons()) {
      const faceId = faceBtn.dataset.faceId;
      const caption = Array.from(faceBtn.children).find((c) => c.className === 'pain-face-caption');
      const art = Array.from(faceBtn.children).find((c) => c.className === 'pain-face-art');
      const titleMatch = art.innerHTML.match(/<title>([^<]+)<\/title>/);
      assert.equal(caption.textContent, PAIN_FACE_CAPTIONS[faceId]);
      assert.doesNotMatch(caption.textContent, EXCLUDED_SCALE_PATTERN);
      assert.doesNotMatch(faceBtn.getAttribute('aria-label'), EXCLUDED_SCALE_PATTERN);
      assert.ok(titleMatch);
      assert.doesNotMatch(titleMatch[1], EXCLUDED_SCALE_PATTERN);
    }

    assert.equal(h.getNumberButtons().length, 0);
    h.sandbox.prefs.painScaleStyle = 'numbers';
    h.sandbox.renderPainPanelContent();
    assert.equal(h.getFaceButtons().length, 0);
    h.getNumberButtons()[4].click();
    assert.equal(h.elPainResultText.textContent, 'My pain is 4 out of 10. Moderate pain');
    assert.equal(h.elPainResultSeverity.textContent, 'Moderate pain');
    assert.equal(h.spokenCalls[0].text, 'My pain is 4 out of 10. Moderate pain');
    assert.equal(h.spokenCalls[0].opts.lang, 'fr');
    assert.doesNotMatch(h.elPainResultText.textContent, EXCLUDED_SCALE_PATTERN);
    assert.doesNotMatch(h.els.get('pain-disclaimer').textContent, EXCLUDED_SCALE_PATTERN);
    assert.equal(h.fetchCalls.length, 0);
    assert.equal(h.xhrCalls.length, 0);
  });

  it('wires #pain-scale-style-select change handler to persist style and live-re-render strictly one style at a time', () => {
    const h = createPainHarness({ painScaleStyle: 'faces' });
    const sel = h.document.createElement('select');
    sel.id = 'pain-scale-style-select';
    sel.value = 'faces';
    const prevGet = h.document.getElementById.bind(h.document);
    h.document.getElementById = (id) => (id === 'pain-scale-style-select' ? sel : prevGet(id));

    let saveCount = 0;
    h.sandbox.savePrefs = () => { saveCount += 1; };
    const normHelperSrc = extractSection(appJs, 'function normalizePainScaleStyle(', 'function normalizePrefs(');
    const selectWireSrc = extractSection(
      appJs,
      "const elPainScaleStyleSelect = document.getElementById('pain-scale-style-select');",
      'for (const levelId of SUPPORT_LEVEL_IDS)'
    );
    vm.runInContext(`${normHelperSrc}\n${selectWireSrc}`, h.sandbox);

    // Open inline panel: default is 'faces'
    h.elBtnPain.click();
    assert.equal(h.elPainPanel.dataset.painStyle, 'faces');
    assert.equal(h.elPainFaceRow.hidden, false);
    assert.equal(h.elPainNumberGrid.hidden, true);
    assert.equal(h.getFaceButtons().length, 6);
    assert.equal(h.getNumberButtons().length, 0);

    // Change select -> 'numbers' persists and live-re-renders only 0-10 numbers
    sel.value = 'numbers';
    sel.dispatchEvent('change', { target: sel });
    assert.equal(h.sandbox.prefs.painScaleStyle, 'numbers');
    assert.equal(saveCount, 1);
    assert.equal(h.elPainPanel.dataset.painStyle, 'numbers');
    assert.equal(h.elPainFaceRow.hidden, true);
    assert.equal(h.elPainNumberGrid.hidden, false);
    assert.equal(h.getFaceButtons().length, 0);
    assert.equal(h.getNumberButtons().length, 11);

    // Invalid value normalizes back to 'faces' and live-re-renders only 6 faces
    sel.value = 'invalid-style';
    sel.dispatchEvent('change', { target: sel });
    assert.equal(h.sandbox.prefs.painScaleStyle, 'faces');
    assert.equal(saveCount, 2);
    assert.equal(h.elPainPanel.dataset.painStyle, 'faces');
    assert.equal(h.elPainFaceRow.hidden, false);
    assert.equal(h.elPainNumberGrid.hidden, true);
    assert.equal(h.getFaceButtons().length, 6);
    assert.equal(h.getNumberButtons().length, 0);
  });
});
