import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_STARTERS,
  DEFAULT_TAB_IDS,
  TOPIC_BOARD_IDS,
  SUPPORTED_LANGUAGES,
  formatLocalizedSentence,
  getLanguageMeta,
  getLocalizedBoards,
  getLocalizedPredictions,
  getPredictionContextLabel,
  getUiStrings,
  normalizeKey,
  paginateItems,
  recordLearnedSentence,
  resolvePeopleList,
  translateTokens,
} from '../predictions.js';
import { searchVocabulary } from '../search-vocab.js';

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

function createFakeElement(tag = 'div', id = '') {
  const attrs = new Map();
  const classes = new Set();
  const listeners = new Map();
  const el = {
    tagName: String(tag).toUpperCase(),
    id,
    type: '',
    value: '',
    hidden: false,
    disabled: false,
    checked: false,
    scrollTop: 0,
    title: '',
    textContent: '',
    dataset: {},
    style: {
      setProperty(k, v) { this[k] = String(v); },
      removeProperty(k) { delete this[k]; },
      getPropertyValue(k) { return this[k] ?? ''; },
    },
    children: [],
    _innerHTML: '',
    set innerHTML(val) {
      this._innerHTML = String(val);
      if (val === '') this.children = [];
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
      for (const name of String(val || '').split(/\s+/).filter(Boolean)) classes.add(name);
    },
    get className() {
      return [...classes].join(' ');
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k) ?? null; },
    removeAttribute(k) { attrs.delete(k); },
    closest(selector) {
      if (selector === '.support-level-option' && this._parentCard) return this._parentCard;
      return null;
    },
    querySelector(selector) {
      if (selector === 'input[name="support-level"]' && this._radioInput) return this._radioInput;
      return null;
    },
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); return node; },
    addEventListener(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
    dispatchEvent(type, extra = {}) {
      for (const fn of (listeners.get(type) || [])) fn({ target: el, ...extra });
    },
    click() {
      for (const fn of (listeners.get('click') || [])) fn({ target: el });
    },
  };
  return el;
}

function loadSupportLevelHarness({
  initialPrefs = {},
  width = 390,
  height = 690,
  translating = false,
  standalone = false,
  fullscreenSupported = true,
  userAgent = 'Mozilla/5.0 (Linux; Android 14) Chrome/124.0',
} = {}) {
  const storageMap = new Map();
  const localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => { storageMap.set(k, String(v)); },
  };

  const els = new Map();
  const register = (id, tag = 'button') => {
    const el = createFakeElement(tag, id);
    els.set(id, el);
    return el;
  };

  const elTabs = register('category-tabs', 'div');
  const elGrid = register('tile-grid', 'main');
  const elModeBadge = register('mode-badge', 'span');
  const elBtnQuickEditPeople = register('btn-quick-edit-people');
  const elBtnBackTopics = register('btn-back-topics');
  const elSearchBar = register('search-bar', 'section');
  const elInlineLetterInput = register('inline-letter-input', 'input');
  const elBtnInlineFilterClear = register('btn-inline-filter-clear', 'button');
  elBtnInlineFilterClear.hidden = true;
  const elBtnHistory = register('btn-history');
  const elBtnKeyboard = register('btn-keyboard');
  const elBtnPreviewMode = register('btn-preview-mode');
  const elBtnPain = register('btn-pain');
  const elPainPanel = register('pain-panel', 'section');
  elPainPanel.hidden = true;
  const elWordPreviewBar = register('word-preview-bar', 'section');
  const elBtnFullscreen = register('btn-fullscreen');
  const elFullscreenIcon = register('fullscreen-icon', 'span');
  const elLblFullscreen = register('lbl-fullscreen', 'span');
  const elBtnFlipLangs = register('btn-flip-langs');
  const elFlipLangCodes = register('flip-lang-codes', 'span');
  const elThemeIcon = register('theme-icon', 'span');
  const elPaginationBar = register('pagination-bar', 'nav');
  const elBtnPrevPage = register('btn-prev-page');
  const elBtnNextPage = register('btn-next-page');
  const elLblPrevPage = register('lbl-prev-page', 'span');
  const elLblNextPage = register('lbl-next-page', 'span');
  const elPageIndicator = register('page-indicator', 'div');
  const elGridColsNote = register('grid-cols-note', 'div');
  const elGridColsRow = register('grid-cols-row', 'div');
  const elGridColsTitle = register('grid-cols-title', 'strong');
  const elGridColsLockPill = register('grid-cols-lock-pill', 'span');
  const elGridColsSelect = register('grid-cols-select', 'select');
  const elSpeakLanguageGroup = register('speak-language-group', 'div');
  const elPinnedTopicsGroup = register('pinned-topics-group', 'div');
  const elRateSlider = register('rate-slider', 'input');
  const elRateValue = register('rate-value', 'strong');
  const elToggleSpeakTap = register('toggle-speak-tap', 'input');
  const elNavModeSelect = register('nav-mode-select', 'select');
  const elBtnExportJson = register('btn-export-json', 'button');
  const elImportJsonInput = register('import-json-input', 'input');

  const supportLevelRadios = {};
  const supportLevelCards = [];
  for (const levelId of ['essential', 'standard', 'full']) {
    const card = createFakeElement('label');
    card.className = 'support-level-option';
    const radio = register(`support-level-${levelId}`, 'input');
    radio.type = 'radio';
    radio.name = 'support-level';
    radio.value = levelId;
    radio._parentCard = card;
    card._radioInput = radio;
    supportLevelRadios[levelId] = radio;
    supportLevelCards.push(card);
  }

  let exportedBlob = null;
  const toasts = [];
  const anchorEl = { href: '', download: '', click() {} };

  const body = createFakeElement('body');
  const docEl = createFakeElement('html');

  const normalizeSpeakLangSrc = extractSection(appJs, 'function normalizeSpeakLang(', 'function normalizePrefs(');
  const normalizePrefsSrc = extractSection(appJs, 'function normalizePrefs(', 'let prefs = loadPrefs();');
  const getTokenTextsSrc = extractSection(appJs, 'function getTokenTexts()', 'function getEffectiveSpeakLang()');
  const colsSrc = extractSection(appJs, 'function normalizeColsPref(value)', 'function getPageSize()');
  const fullscreenSrc = extractSection(
    appJs,
    '// ── Fullscreen Capability & Toggle ─────────────────────',
    '// ── Voices & Language-Aware Speech Synthesis ───────────'
  );
  const applySupportSrc = extractSection(appJs, 'function applySupportLevel()', 'function renderSentenceBar()');
  const topicHelpersSrc = extractSection(appJs, 'const TOPIC_CARD_ICONS =', 'function renderAll()');
  const openSettingsSrc = extractSection(appJs, 'function openSettingsModal()', '// ── Event Wiring');
  const supportWireSrc = extractSection(
    appJs,
    'for (const levelId of SUPPORT_LEVEL_IDS)',
    "document.getElementById('btn-add-person')"
  );
  const exportImportSrc = extractSection(
    appJs,
    "document.getElementById('btn-export-json').addEventListener('click'",
    "document.querySelectorAll('[data-close-modal]')"
  );
  const handleTileTapSrc = extractSection(appJs, 'function handleTileTap(', 'function handleSpeakSentence(');
  const handleUndoSrc = extractSection(appJs, 'function handleUndo()', 'function handleClear()');
  const shouldHighlightSrc = extractSection(appJs, 'function shouldHighlightBeforeAdd(', 'function handleTilePress(');
  const handleTilePressSrc = extractSection(appJs, 'function handleTilePress(', 'function renderWordPreview(');

  const win = {
    innerWidth: width,
    innerHeight: height,
    matchMedia: (query) => ({
      matches: query === '(display-mode: standalone)' ? standalone : width <= 720,
      addEventListener() {},
    }),
  };

  let now = 1000;
  const spokenCalls = [];

  const sandbox = {
    STORAGE_KEY: 'momma-voice-state-v2',
    DEFAULT_VOICE_ENGINE: 'os',
    DEFAULT_TAB_IDS,
    TOPIC_BOARD_IDS,
    SUPPORTED_LANGUAGES,
    localStorage,
    window: win,
    navigator: { userAgent, standalone },
    Date: { now: () => now },
    Blob: class FakeBlob {
      constructor(parts, opts) { this.text = parts.join(''); this.type = opts?.type || ''; }
    },
    URL: {
      createObjectURL(blob) { exportedBlob = blob; return 'blob:fake-support-export'; },
      revokeObjectURL() {},
    },
    defaultPrefs: {
      lang: 'en',
      speakLang: 'same',
      supportLevel: 'standard',
      speakOnTap: true,
      rate: 0.92,
      volume: 1.0,
      voiceName: '',
      voiceEngine: 'os',
      kokoroVoiceId: 'af_heart',
      piperVoiceId: 'en_US-hfc_female-medium',
      cachedNeuralVoices: { kokoro: [], piper: [] },
      theme: 'classic',
      cols: 'auto',
      navigationMode: 'scrolling',
      navModeExplicit: false,
      peopleList: resolvePeopleList({}),
      customPeople: [],
      customBoardWords: {},
      pinnedTopics: [],
      customRules: {},
      learnedTransitions: {},
      history: [],
    },
    prefs: null,
    tokenObjects: [],
    activeTab: 'starters',
    currentPage: 1,
    searchOpen: false,
    searchQuery: '',
    previewMode: false,
    selectedPreviewItem: null,
    lastTapKey: '',
    lastTapAt: 0,
    lastDownloadError: '',
    elTabs,
    elGrid,
    elModeBadge,
    elBtnQuickEditPeople,
    elBtnBackTopics,
    elSearchBar,
    elBtnNativeKeyboard: null,
    usesOnScreenKeyboard: () => false,
    elBtnPreviewMode,
    elWordPreviewBar,
    elBtnFullscreen,
    elFullscreenIcon,
    elLblFullscreen,
    elBtnFlipLangs,
    elFlipLangCodes,
    elThemeIcon,
    elPaginationBar,
    elBtnPrevPage,
    elBtnNextPage,
    elLblPrevPage,
    elLblNextPage,
    elPageIndicator,
    getUiStrings,
    getLanguageMeta: (code) => {
      const found = SUPPORTED_LANGUAGES.find(l => l.code === code) || SUPPORTED_LANGUAGES[0];
      return found;
    },
    getLocalizedBoards,
    getLocalizedPredictions,
    getPredictionContextLabel,
    normalizeKey,
    paginateItems,
    resolvePeopleList,
    normalizeCachedNeuralVoices: (raw) => ({
      kokoro: Array.isArray(raw?.kokoro) ? raw.kokoro : [],
      piper: Array.isArray(raw?.piper) ? raw.piper : [],
    }),
    normalizeEngine: (e) => (e === 'kokoro' || e === 'piper' ? e : 'os'),
    isTranslationActive: () => translating,
    getEffectiveSpeakLang: () => (translating ? 'es' : sandbox.prefs.lang),
    hasMissingOSVoice: () => false,
    hasCachedNeuralVoiceForLang: () => false,
    getPageSize: () => 12,
    renderPinnedTopicsSettings: () => {},
    renderSentenceBar: () => {},
    renderLanguageSelect: () => {},
    renderSpeakLanguageSelect: () => {},
    renderVoiceSelect: () => {},
    renderNeuralVoiceUI: () => {},
    renderCaregiverLists: () => {},
    renderQuickPeopleModal: () => {},
    maybePrecacheUrgentPhrases: () => {},
    updateVolumeUI: () => {},
    openModal: (id) => { const m = els.get(id); if (m) m.hidden = false; },
    showToast: (msg) => { toasts.push(msg); },
    resetToFirstPage() {
      sandbox.currentPage = 1;
      elGrid.scrollTop = 0;
    },
    savePrefs() {
      localStorage.setItem(sandbox.STORAGE_KEY, JSON.stringify(sandbox.prefs));
    },
    speakText(text, opts) {
      spokenCalls.push({ text, opts });
    },
    handleSpeakSentence() {
      spokenCalls.push({ text: sandbox.tokenObjects.map(t => t.text).join(' '), full: true });
    },
    renderAll() {
      sandbox.applyLanguageAndTheme();
      sandbox.renderTabs();
      sandbox.renderTiles();
    },
    document: {
      body,
      documentElement: docEl,
      fullscreenEnabled: fullscreenSupported,
      fullscreenElement: null,
      exitFullscreen: fullscreenSupported ? () => {} : undefined,
      createElement: (tag) => (tag === 'a' ? anchorEl : createFakeElement(tag)),
      getElementById: (id) => els.get(id) || null,
      querySelector: () => null,
      querySelectorAll: (sel) => (sel === '.support-level-option' ? supportLevelCards : []),
    },
  };

  // Allow documentElement to support requestFullscreen for fullscreen visibility checks
  if (fullscreenSupported) {
    docEl.requestFullscreen = () => {};
  }

  vm.createContext(sandbox);
  vm.runInContext(
    `${normalizeSpeakLangSrc}\n${normalizePrefsSrc}\n${getTokenTextsSrc}\n${colsSrc}\n${fullscreenSrc}\n${applySupportSrc}\n${topicHelpersSrc}\n${openSettingsSrc}\n${supportWireSrc}\n${exportImportSrc}\n${handleTileTapSrc}\n${handleUndoSrc}\n${shouldHighlightSrc}\n${handleTilePressSrc}`,
    sandbox
  );

  sandbox.prefs = sandbox.normalizePrefs(initialPrefs);
  sandbox.renderAll();

  return {
    sandbox,
    body,
    docEl,
    els,
    spokenCalls,
    toasts,
    supportLevelRadios,
    supportLevelCards,
    elTabs,
    elGrid,
    elGridColsNote,
    elGridColsRow,
    elGridColsTitle,
    elGridColsLockPill,
    elGridColsSelect,
    elSpeakLanguageGroup,
    elPinnedTopicsGroup,
    elBtnExportJson,
    elImportJsonInput,
    localStorage,
    getExportedJson: () => (exportedBlob ? JSON.parse(exportedBlob.text) : null),
    setLevel(level) {
      sandbox.prefs.supportLevel = sandbox.normalizeSupportLevel(level);
      sandbox.renderAll();
    },
    setViewport(w, h) {
      win.innerWidth = w;
      win.innerHeight = h;
      sandbox.renderAll();
    },
    setTab(tabId) {
      sandbox.activeTab = tabId;
      sandbox.resetToFirstPage();
      sandbox.renderAll();
    },
    setLang(code) {
      sandbox.prefs.lang = code;
      sandbox.tokenObjects = [];
      sandbox.resetToFirstPage();
      sandbox.renderAll();
    },
    getTabIds: () => elTabs.children.map(btn => btn.dataset.tabId),
    getCurrentTiles: () => Array.from(sandbox.getCurrentTiles()),
    advanceClock(ms = 500) { now += ms; },
  };
}

describe('index.html & styles.css progressive disclosure contracts', () => {
  it('defaults body data-support-level to standard in index.html', () => {
    assert.match(indexHtml, /<body\s+data-support-level="standard">/);
  });

  it('guards disallowed controls and inline letter filter hooks across support levels in styles.css', () => {
    for (const sel of [
      'body[data-support-level="essential"] #search-bar',
      'body[data-support-level="essential"] #btn-history',
      'body[data-support-level="essential"] #btn-keyboard',
      'body[data-support-level="essential"] #btn-preview-mode',
      'body[data-support-level="essential"] #word-preview-bar',
      'body[data-support-level="essential"] #btn-flip-langs',
      'body[data-support-level="essential"] .inline-filter-wrap',
      'body[data-support-level="essential"] #inline-letter-input',
      'body[data-support-level="essential"] #btn-inline-filter-clear',
      'body[data-support-level="essential"] [data-inline-filter]',
      'body[data-support-level="essential"] .inline-filter-row',
      'body[data-support-level="essential"] #sentence-filter-input',
      'body[data-support-level="standard"] #btn-history',
      'body[data-support-level="standard"] #btn-keyboard',
      'body[data-support-level="standard"] #btn-preview-mode',
      'body[data-support-level="standard"] #word-preview-bar',
      'body[data-support-level="standard"] #btn-flip-langs',
    ]) {
      assert.ok(stylesCss.includes(sel), `Missing CSS guard: ${sel}`);
    }
    // Fullscreen toggle must NOT be hidden by Essential or Standard CSS guards,
    // while [hidden] remains guarded for unsupported/standalone browsers.
    assert.doesNotMatch(stylesCss, /body\[data-support-level="essential"\]\s+#btn-fullscreen\b/);
    assert.doesNotMatch(stylesCss, /body\[data-support-level="standard"\]\s+#btn-fullscreen\b/);
    assert.ok(stylesCss.includes('#btn-fullscreen[hidden]'), 'Missing #btn-fullscreen[hidden] CSS guard');
    // Inline letter filter must NOT be hidden in Standard or Full
    assert.doesNotMatch(stylesCss, /body\[data-support-level="standard"\]\s+(?:\.inline-filter-wrap|#inline-letter-input|#btn-inline-filter-clear|\[data-inline-filter\]|\.inline-filter-row|#sentence-filter-input)/);
    assert.doesNotMatch(stylesCss, /body\[data-support-level="full"\]\s+(?:\.inline-filter-wrap|#inline-letter-input|#btn-inline-filter-clear|\[data-inline-filter\]|\.inline-filter-row|#sentence-filter-input)/);
  });

  it('includes Essential giant button styling for both phone and tablet/Fold viewports', () => {
    assert.match(stylesCss, /body\[data-support-level="essential"\]\s+\.tile-grid\s*\{[\s\S]*?grid-auto-rows:\s*minmax\(118px,\s*auto\)/);
    assert.match(stylesCss, /body\[data-support-level="essential"\]\s+\.word-tile\s*\{[\s\S]*?border-top-width:\s*8px/);
    assert.match(stylesCss, /body\[data-support-level="essential"\]\s+\.tile-grid,[\s\S]*?grid-auto-rows:\s*minmax\(98px,\s*auto\)/);
    assert.match(stylesCss, /body\[data-support-level="essential"\]\s+\.tile-grid,[\s\S]*?grid-auto-rows:\s*minmax\(92px,\s*auto\)/);
  });
});

describe('prefs.supportLevel normalization & defaults', () => {
  it('defaults to standard and rejects invalid values safely', () => {
    const h = loadSupportLevelHarness();
    assert.equal(h.sandbox.prefs.supportLevel, 'standard');
    assert.equal(h.sandbox.normalizeSupportLevel(undefined), 'standard');
    assert.equal(h.sandbox.normalizeSupportLevel(null), 'standard');
    assert.equal(h.sandbox.normalizeSupportLevel(''), 'standard');
    assert.equal(h.sandbox.normalizeSupportLevel('advanced'), 'standard');
    assert.equal(h.sandbox.normalizeSupportLevel('essential'), 'essential');
    assert.equal(h.sandbox.normalizeSupportLevel('standard'), 'standard');
    assert.equal(h.sandbox.normalizeSupportLevel('full'), 'full');

    const normalized = h.sandbox.normalizePrefs({ supportLevel: 'bogus', peopleList: ['Alice'] });
    assert.equal(normalized.supportLevel, 'standard');
    assert.deepEqual(Array.from(normalized.peopleList), ['Alice']);
  });
});

describe('Progressive disclosure DOM visibility, tabs & column clamping', () => {
  it('Level 1 (Essential): hides advanced controls/tabs, keeps Home/Urgent/People, clamps cols 1-2', () => {
    const h = loadSupportLevelHarness({
      initialPrefs: { supportLevel: 'essential', cols: 6, pinnedTopics: ['sports'] },
      width: 768,
      height: 820,
      translating: true,
    });

    assert.equal(h.body.dataset.supportLevel, 'essential');
    assert.equal(h.els.get('search-bar').hidden, true);
    assert.equal(h.els.get('btn-history').hidden, true);
    assert.equal(h.els.get('btn-keyboard').hidden, true);
    assert.equal(h.els.get('btn-preview-mode').hidden, true);
    assert.equal(h.els.get('word-preview-bar').hidden, true);
    assert.equal(h.els.get('btn-pain').hidden, false);
    assert.equal(h.els.get('btn-fullscreen').hidden, false);
    assert.equal(h.els.get('btn-flip-langs').hidden, true);
    assert.equal(h.body.classList.contains('is-translating'), false);

    // Essential tabs never show Next Words, Momma, Statements, Questions, TV, Replies, pinned topics, or Topics
    assert.deepEqual(h.getTabIds(), ['starters', 'urgent', 'people']);
    h.sandbox.tokenObjects = [{ text: 'I', conceptId: 'core.i' }];
    h.sandbox.renderAll();
    assert.deepEqual(h.getTabIds(), ['starters', 'urgent', 'people']);

    // Quick Edit People stays hidden in Essential
    h.setTab('people');
    assert.equal(h.els.get('btn-quick-edit-people').hidden, true);

    // Columns clamp strictly to 1-2 in Essential
    assert.equal(h.sandbox.getActiveCols(), 2);
    h.sandbox.prefs.cols = 1;
    h.sandbox.renderAll();
    assert.equal(h.sandbox.getActiveCols(), 1);
    h.sandbox.prefs.cols = 'auto';
    h.sandbox.renderAll();
    assert.equal(h.sandbox.getActiveCols(), 2);
    assert.match(h.elGridColsNote.textContent, /1–2 column/);
  });

  it('Essential hides type-a-letter and does not leave the alphabet up if the picker was open', () => {
    const h = loadSupportLevelHarness({ initialPrefs: { supportLevel: 'standard' } });
    assert.equal(h.sandbox.isSupportFeatureEnabled('inlineFilter'), true);

    h.sandbox.searchOpen = true;
    h.sandbox.searchQuery = 'ma';
    h.body.classList.add('is-searching');
    h.body.classList.add('is-filtering');
    h.els.get('search-bar').hidden = false;
    h.els.get('inline-letter-input').value = 'ma';
    h.sandbox.renderTiles();
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true, 'standard type-a-letter shows A–Z');

    h.setLevel('essential');
    assert.equal(h.body.dataset.supportLevel, 'essential');
    assert.equal(h.sandbox.isSupportFeatureEnabled('inlineFilter'), false);
    assert.equal(h.sandbox.isSupportFeatureEnabled('search'), false);
    assert.equal(h.sandbox.searchOpen, false);
    assert.equal(h.sandbox.searchQuery, '');
    assert.equal(h.els.get('search-bar').hidden, true);
    assert.equal(h.els.get('inline-letter-input').value, '');
    assert.equal(h.body.classList.contains('is-filtering'), false);
    assert.equal(h.body.classList.contains('is-searching'), false);
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), false);
    assert.equal(h.elGrid.children.some(btn => btn.classList.contains('grid-letter-btn')), false);
    assert.ok(h.elGrid.children.length > 0);
    assert.ok(h.elGrid.children.every(btn => btn.classList.contains('word-tile')));

    h.sandbox.searchOpen = true;
    h.sandbox.searchQuery = 'e';
    h.sandbox.renderAll();
    assert.equal(h.sandbox.searchOpen, false, 'Essential render must not keep type-a-letter open');
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), false);
    assert.equal(h.els.get('search-bar').hidden, true);
  });

  it('Level 2 (Standard, default): shows core tabs (+ Next Words when building) and hides Full-only chrome', () => {
    const h = loadSupportLevelHarness({
      initialPrefs: { cols: 8, pinnedTopics: ['sports', 'food'] },
      width: 768,
      height: 820,
      translating: true,
    });

    assert.equal(h.body.dataset.supportLevel, 'standard');
    assert.equal(h.els.get('btn-history').hidden, true);
    assert.equal(h.els.get('btn-keyboard').hidden, true);
    assert.equal(h.els.get('btn-preview-mode').hidden, true);
    assert.equal(h.els.get('btn-pain').hidden, false);
    assert.equal(h.els.get('btn-fullscreen').hidden, false);
    assert.equal(h.els.get('btn-flip-langs').hidden, true);
    assert.equal(h.sandbox.isSupportFeatureEnabled('inlineFilter'), true);

    assert.deepEqual(h.getTabIds(), ['starters', 'urgent', 'people', 'momma']);
    h.sandbox.tokenObjects = [{ text: 'I', conceptId: 'core.i' }];
    h.sandbox.renderAll();
    assert.deepEqual(h.getTabIds(), ['next', 'starters', 'urgent', 'people', 'momma']);

    // Quick Edit People is allowed in Standard on People tab
    h.setTab('people');
    assert.equal(h.els.get('btn-quick-edit-people').hidden, false);

    // Standard honors a saved column choice, still clamped to what fits the screen
    h.setTab('starters');
    assert.equal(h.sandbox.getActiveCols(), 8);
    h.setTab('momma');
    assert.equal(h.sandbox.getActiveCols(), 8);
    h.setViewport(390, 690);
    assert.equal(h.sandbox.getActiveCols(), 4);

    // Auto keeps the smart defaults
    h.sandbox.prefs.cols = 'auto';
    assert.equal(h.sandbox.getActiveCols(), 2);
    h.setViewport(1104, 840);
    assert.equal(h.sandbox.getActiveCols(), 5);
    h.setTab('starters');
    assert.equal(h.sandbox.getActiveCols(), 4);
  });

  it('Level 3 (Full): unlocks all buttons, tabs, Topics, pinned topics, flip pill, and 1-10 custom columns', () => {
    const h = loadSupportLevelHarness({
      initialPrefs: { supportLevel: 'full', cols: 7, pinnedTopics: ['sports', 'food'] },
      width: 768,
      height: 820,
      translating: true,
    });

    assert.equal(h.body.dataset.supportLevel, 'full');
    assert.equal(h.els.get('btn-history').hidden, false);
    assert.equal(h.els.get('btn-keyboard').hidden, false);
    assert.equal(h.els.get('btn-preview-mode').hidden, false);
    assert.equal(h.els.get('btn-pain').hidden, false);
    assert.equal(h.els.get('btn-fullscreen').hidden, false);
    assert.equal(h.els.get('btn-flip-langs').hidden, false);
    assert.equal(h.body.classList.contains('is-translating'), true);
    assert.equal(h.sandbox.isSupportFeatureEnabled('inlineFilter'), true);

    assert.deepEqual(h.getTabIds(), [...DEFAULT_TAB_IDS, 'sports', 'food', 'topics']);
    h.sandbox.tokenObjects = [{ text: 'I', conceptId: 'core.i' }];
    h.sandbox.renderAll();
    assert.deepEqual(h.getTabIds(), ['next', ...DEFAULT_TAB_IDS, 'sports', 'food', 'topics']);

    assert.equal(h.sandbox.getActiveCols(), 7);
    h.sandbox.prefs.cols = 1;
    h.sandbox.renderAll();
    assert.equal(h.sandbox.getActiveCols(), 1);
    h.sandbox.prefs.cols = 10;
    h.setViewport(1280, 800);
    assert.equal(h.sandbox.getActiveCols(), 10);
  });

  it('keeps #btn-fullscreen governed by capability detection across level switches without unlocking other advanced tools', () => {
    const supported = loadSupportLevelHarness({
      initialPrefs: { supportLevel: 'full', cols: 7, pinnedTopics: ['sports'] },
      width: 390,
      height: 690,
      translating: true,
      fullscreenSupported: true,
      standalone: false,
    });

    for (const level of ['essential', 'standard', 'full', 'standard', 'essential']) {
      supported.els.get('btn-fullscreen').hidden = true;
      supported.sandbox.prefs.supportLevel = level;
      supported.sandbox.applySupportLevel();

      assert.equal(supported.sandbox.isSupportFeatureEnabled('fullscreen', level), true, `${level}: fullscreen feature enabled`);
      assert.equal(supported.els.get('btn-fullscreen').hidden, false, `${level}: #btn-fullscreen visible when supported`);

      const isFull = level === 'full';
      assert.equal(supported.els.get('btn-history').hidden, !isFull, `${level}: #btn-history restriction unchanged`);
      assert.equal(supported.els.get('btn-keyboard').hidden, !isFull, `${level}: #btn-keyboard restriction unchanged`);
      assert.equal(supported.els.get('btn-preview-mode').hidden, !isFull, `${level}: #btn-preview-mode restriction unchanged`);
      if (!isFull) {
        assert.equal(supported.els.get('btn-flip-langs').hidden, true, `${level}: #btn-flip-langs restriction unchanged`);
        assert.equal(supported.elSpeakLanguageGroup.hidden, true, `${level}: #speak-language-group hidden`);
        assert.equal(supported.elPinnedTopicsGroup.hidden, true, `${level}: #pinned-topics-group hidden`);
        assert.equal(supported.elGridColsRow.hidden, false, `${level}: #grid-cols-row shown`);
        assert.equal(supported.elGridColsSelect.hidden, level === 'essential', `${level}: #grid-cols-select locked only in Essential`);
      } else {
        assert.equal(supported.elSpeakLanguageGroup.hidden, false, `${level}: #speak-language-group shown`);
        assert.equal(supported.elPinnedTopicsGroup.hidden, false, `${level}: #pinned-topics-group shown`);
        assert.equal(supported.elGridColsRow.hidden, false, `${level}: #grid-cols-row shown`);
        assert.equal(supported.elGridColsSelect.hidden, false, `${level}: #grid-cols-select shown`);
      }
    }

    const unsupported = loadSupportLevelHarness({
      initialPrefs: { supportLevel: 'full' },
      width: 390,
      height: 690,
      fullscreenSupported: false,
      standalone: false,
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) CustomBrowser/1.0',
    });
    for (const level of ['essential', 'standard', 'full']) {
      unsupported.els.get('btn-fullscreen').hidden = false;
      unsupported.sandbox.prefs.supportLevel = level;
      unsupported.sandbox.applySupportLevel();
      assert.equal(unsupported.els.get('btn-fullscreen').hidden, true, `${level}: hidden on unsupported browser`);
    }

    const standalonePwa = loadSupportLevelHarness({
      initialPrefs: { supportLevel: 'full' },
      width: 390,
      height: 690,
      fullscreenSupported: true,
      standalone: true,
    });
    for (const level of ['essential', 'standard', 'full']) {
      standalonePwa.els.get('btn-fullscreen').hidden = false;
      standalonePwa.sandbox.prefs.supportLevel = level;
      standalonePwa.sandbox.applySupportLevel();
      assert.equal(standalonePwa.els.get('btn-fullscreen').hidden, false, `${level}: visible in the installed Android app`);
    }
  });

  it('keeps #btn-pain visible across essential, standard, full, and level switches while preserving Home layout and urgent.pain instant speak', () => {
    const h = loadSupportLevelHarness({
      initialPrefs: { supportLevel: 'full', cols: 7, pinnedTopics: ['sports'] },
      width: 390,
      height: 690,
      translating: true,
      fullscreenSupported: false,
      standalone: false,
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) CustomBrowser/1.0',
    });

    // DEFAULT_STARTERS Home layout stays intact (24 tiles, urgent 4 leading, urgent.pain instant-speak).
    assert.equal(DEFAULT_STARTERS.length, 24);
    assert.deepEqual(
      DEFAULT_STARTERS.slice(0, 4).map(t => t.conceptId),
      ['urgent.restroom', 'urgent.nurse', 'urgent.pain', 'urgent.water']
    );
    const homeUrgentPain = DEFAULT_STARTERS.find(t => t.conceptId === 'urgent.pain');
    assert.equal(homeUrgentPain.text, 'Pain');
    assert.equal(homeUrgentPain.speakText, 'I am in pain');
    assert.equal(homeUrgentPain.instantSpeak, true);
    assert.equal(homeUrgentPain.role, 'urgent');

    // #btn-pain remains visible across all three levels and switches (even when fullscreen is unsupported).
    for (const level of ['essential', 'standard', 'full', 'standard', 'essential', 'full']) {
      h.sandbox.prefs.supportLevel = level;
      h.sandbox.applySupportLevel();
      h.sandbox.renderAll();

      assert.equal(h.body.dataset.supportLevel, level);
      assert.equal(h.els.get('btn-pain').hidden, false, `${level}: #btn-pain must stay visible`);
      assert.equal(h.els.get('pain-panel').hidden, true, `${level}: #pain-panel must stay closed`);

      // Tapping urgent.pain still 1-tap instant-speaks 'I am in pain' without opening #pain-panel.
      h.sandbox.tokenObjects = [];
      h.spokenCalls.length = 0;
      const urgentPainTile = getLocalizedBoards('en').urgent.items.find(i => i.conceptId === 'urgent.pain');
      assert.equal(h.sandbox.shouldHighlightBeforeAdd(urgentPainTile), false);
      h.advanceClock(500);
      h.sandbox.handleTileTap(urgentPainTile);
      assert.equal(h.spokenCalls.length, 1, `${level}: urgent.pain must speak once`);
      assert.equal(h.spokenCalls[0].full, true);
      assert.equal(h.spokenCalls[0].text, 'I am in pain');
      assert.equal(h.els.get('pain-panel').hidden, true, `${level}: urgent.pain must not open #pain-panel`);

      // Essential Home composition keeps urgent.pain at index 2 with 1-tap instantSpeak.
      if (level === 'essential') {
        h.sandbox.tokenObjects = [];
        h.sandbox.activeTab = 'starters';
        h.sandbox.renderAll();
        const essentialTiles = h.getCurrentTiles();
        assert.deepEqual(
          essentialTiles.slice(0, 6).map(t => t.conceptId),
          ['urgent.restroom', 'urgent.nurse', 'urgent.pain', 'urgent.water', 'reply.yes', 'reply.no']
        );
        assert.equal(essentialTiles[2].instantSpeak, true);
        assert.equal(essentialTiles[2].speakText || essentialTiles[2].text, 'I am in pain');
      }
    }
  });
});

describe('Essential Home composition & 1-tap Urgent instant speak across all 3 levels', () => {
  it('places Urgent 4 + Yes/No + local custom starters + core starters in Essential Home across all 12 languages', () => {
    const h = loadSupportLevelHarness({
      initialPrefs: {
        supportLevel: 'essential',
        customBoardWords: { starters: [{ text: 'Ice cream', speakText: 'I want ice cream', role: 'custom' }] },
      },
    });

    for (const lang of SUPPORTED_LANGUAGES) {
      h.setLang(lang.code);
      const tiles = h.getCurrentTiles();
      const first7 = tiles.slice(0, 7);

      assert.deepEqual(
        first7.slice(0, 4).map(t => t.conceptId),
        ['urgent.restroom', 'urgent.nurse', 'urgent.pain', 'urgent.water'],
        `Urgent 4 mismatch in ${lang.code}`
      );
      assert.ok(first7.slice(0, 4).every(t => t.instantSpeak === true && t.role === 'urgent'));

      assert.deepEqual(
        first7.slice(4, 6).map(t => t.conceptId),
        ['reply.yes', 'reply.no'],
        `Yes/No mismatch in ${lang.code}`
      );
      assert.ok(first7.slice(4, 6).every(t => t.instantSpeak === true));

      assert.equal(first7[6].text, 'Ice cream');
      assert.equal(first7[6].isCustom, true);

      // Core starters follow right behind
      assert.ok(tiles.length === 27, `Expected 4 urgent + 2 yes/no + 1 custom + 20 core = 27 in ${lang.code}, got ${tiles.length}`);
      assert.ok(tiles.slice(7).every(t => typeof t.conceptId === 'string' && t.conceptId.length > 0));
    }
  });

  it('keeps Urgent tiles 1-tap instant speak across essential, standard, and full (even with preview/search active)', () => {
    const h = loadSupportLevelHarness({ initialPrefs: { supportLevel: 'full' } });
    h.sandbox.previewMode = true;
    h.sandbox.searchOpen = true;

    const boards = getLocalizedBoards('en');
    const urgentTile = boards.urgent.items.find(i => i.conceptId === 'urgent.restroom');
    const starterTile = boards.starters.items.find(i => i.conceptId === 'core.i');

    for (const level of ['essential', 'standard', 'full']) {
      h.setLevel(level);
      h.sandbox.tokenObjects = [];
      h.spokenCalls.length = 0;

      // In Full with previewMode on, non-urgent starter highlights first; in Essential/Standard it does not
      if (level === 'full') {
        h.sandbox.previewMode = true;
        assert.equal(h.sandbox.shouldHighlightBeforeAdd(starterTile), true);
      } else {
        assert.equal(h.sandbox.shouldHighlightBeforeAdd(starterTile), false);
      }

      // Urgent is ALWAYS 1-tap instant speak across ALL 3 levels
      assert.equal(h.sandbox.shouldHighlightBeforeAdd(urgentTile), false);
      h.advanceClock(500);
      h.sandbox.handleTileTap(urgentTile);
      assert.equal(h.spokenCalls.length, 1);
      assert.equal(h.spokenCalls[0].full, true);
      assert.equal(h.spokenCalls[0].text, urgentTile.speakText);
    }
  });

  it('keeps Urgent-board tiles with non-urgent roles 1-tap instant speak when Preview is on', () => {
    const h = loadSupportLevelHarness({ initialPrefs: { supportLevel: 'full' } });
    h.sandbox.elBtnPreviewAdd = createFakeElement('button', 'btn-preview-add');
    h.sandbox.elBtnPreviewHone = createFakeElement('button', 'btn-preview-hone');
    h.sandbox.elWordPreviewLabel = createFakeElement('p', 'word-preview-label');
    h.sandbox.elWordPreviewOptions = createFakeElement('div', 'word-preview-options');
    vm.runInContext(
      extractSection(appJs, 'function renderWordPreview()', 'function setSearchOpen('),
      h.sandbox
    );

    const mismatchedIds = ['urgent.water', 'urgent.cold', 'urgent.hot', 'urgent.sit_up', 'urgent.lie_down', 'urgent.pillow'];
    for (const lang of SUPPORTED_LANGUAGES) {
      h.sandbox.prefs.supportLevel = 'full';
      h.sandbox.previewMode = true;
      const urgentItems = getLocalizedBoards(lang.code).urgent.items;
      for (const conceptId of mismatchedIds) {
        const tile = urgentItems.find(i => i.conceptId === conceptId);
        assert.ok(tile, `${lang.code} missing ${conceptId}`);
        assert.notEqual(tile.role, 'urgent', `${lang.code} ${conceptId} role`);
        assert.equal(tile.instantSpeak, true, `${lang.code} ${conceptId} instantSpeak`);
        assert.equal(
          h.sandbox.shouldHighlightBeforeAdd(tile),
          false,
          `${lang.code} ${conceptId} (role ${tile.role}) must bypass Preview`
        );
      }
      assert.ok(urgentItems.every(tile => h.sandbox.shouldHighlightBeforeAdd(tile) === false));
    }

    const enUrgent = getLocalizedBoards('en').urgent.items;
    const water = enUrgent.find(i => i.conceptId === 'urgent.water');
    assert.equal(water.role, 'need');
    assert.equal(water.text, 'I need water');
    const previewBar = h.els.get('word-preview-bar');

    for (const level of ['essential', 'standard', 'full']) {
      h.setLevel(level);
      h.sandbox.previewMode = true;
      h.sandbox.activeTab = 'urgent';
      h.sandbox.selectedPreviewItem = null;
      h.sandbox.tokenObjects = [];
      h.spokenCalls.length = 0;
      previewBar.hidden = false;
      h.body.classList.add('has-word-preview');

      h.advanceClock(500);
      h.sandbox.handleTilePress(water);

      assert.equal(h.sandbox.selectedPreviewItem, null, `${level}: Preview must not capture I need water`);
      assert.equal(previewBar.hidden, true, `${level}: #word-preview-bar must stay closed`);
      assert.equal(h.body.classList.contains('has-word-preview'), false, `${level}: has-word-preview must clear`);
      assert.equal(h.spokenCalls.length, 1, `${level}: expected 1-tap instant speak`);
      assert.equal(h.spokenCalls[0].full, true);
      assert.equal(h.spokenCalls[0].text, water.speakText || water.text);
    }

    h.setLevel('full');
    h.sandbox.previewMode = true;
    h.sandbox.activeTab = 'urgent';
    for (const conceptId of ['urgent.cold', 'urgent.hot', 'urgent.sit_up']) {
      const tile = enUrgent.find(i => i.conceptId === conceptId);
      h.sandbox.tokenObjects = [];
      h.sandbox.selectedPreviewItem = null;
      h.spokenCalls.length = 0;
      previewBar.hidden = false;
      h.advanceClock(500);
      h.sandbox.handleTilePress(tile);
      assert.equal(h.sandbox.selectedPreviewItem, null, conceptId);
      assert.equal(previewBar.hidden, true, conceptId);
      assert.equal(h.spokenCalls.length, 1, conceptId);
      assert.equal(h.spokenCalls[0].full, true);
      assert.equal(h.spokenCalls[0].text, tile.speakText || tile.text);
    }

    // Preview itself still highlights an ordinary non-instant starter in Full.
    const starter = getLocalizedBoards('en').starters.items.find(i => i.conceptId === 'core.i');
    h.sandbox.tokenObjects = [];
    h.sandbox.selectedPreviewItem = null;
    h.spokenCalls.length = 0;
    previewBar.hidden = true;
    h.body.classList.remove('has-word-preview');
    h.sandbox.previewMode = true;
    h.sandbox.handleTilePress(starter);
    assert.equal(h.spokenCalls.length, 0);
    assert.equal(h.sandbox.selectedPreviewItem, starter);
    assert.equal(previewBar.hidden, false);
    assert.equal(h.body.classList.contains('has-word-preview'), true);

    h.sandbox.previewMode = true;
    assert.equal(h.sandbox.shouldHighlightBeforeAdd({ text: 'Yes', instantSpeak: true, role: 'polite', conceptId: 'reply.yes' }), false);
    assert.equal(h.sandbox.shouldHighlightBeforeAdd({ text: 'Water', role: 'need', conceptId: 'urgent.water' }), false);
    assert.equal(h.sandbox.shouldHighlightBeforeAdd({ text: 'eat', role: 'next' }), true);
    assert.equal(h.sandbox.shouldHighlightBeforeAdd(null), false);
  });
});

describe('Downgrade active state cleanup', () => {
  it('closes search, clears previewMode/selectedPreviewItem, and resets hidden activeTab on downgrade without deleting saved prefs', () => {
    const h = loadSupportLevelHarness({
      initialPrefs: {
        supportLevel: 'full',
        speakLang: 'es',
        cols: 6,
        pinnedTopics: ['sports'],
        peopleList: ['Michael', 'Elena'],
        customBoardWords: { starters: [{ text: 'Blanket' }] },
      },
      translating: true,
    });

    // Activate Full-only UI states
    h.sandbox.searchOpen = true;
    h.sandbox.searchQuery = 'wa';
    h.body.classList.add('is-searching');
    h.els.get('search-bar').hidden = false;

    h.sandbox.previewMode = true;
    h.sandbox.selectedPreviewItem = { text: 'Water', role: 'need' };
    h.body.classList.add('has-word-preview');
    h.els.get('word-preview-bar').hidden = false;
    h.els.get('btn-preview-mode').setAttribute('aria-pressed', 'true');

    h.sandbox.activeTab = 'sports'; // unpinned or Full-only topic tab

    // Downgrade Full -> Standard
    h.setLevel('standard');
    assert.equal(h.sandbox.searchOpen, false);
    assert.equal(h.sandbox.searchQuery, '');
    assert.equal(h.body.classList.contains('is-searching'), false);
    assert.equal(h.els.get('search-bar').hidden, true);

    assert.equal(h.sandbox.previewMode, false);
    assert.equal(h.sandbox.selectedPreviewItem, null);
    assert.equal(h.body.classList.contains('has-word-preview'), false);
    assert.equal(h.els.get('word-preview-bar').hidden, true);
    assert.equal(h.els.get('btn-preview-mode').getAttribute('aria-pressed'), 'false');

    assert.equal(h.sandbox.activeTab, 'starters');

    // Downgrade Standard -> Essential from 'momma' resets to 'starters'
    h.setTab('momma');
    assert.equal(h.sandbox.activeTab, 'momma');
    h.setLevel('essential');
    assert.equal(h.sandbox.activeTab, 'starters');

    // Saved prefs are preserved intact when upgrading back to Full
    assert.equal(h.sandbox.prefs.speakLang, 'es');
    assert.equal(h.sandbox.prefs.cols, 6);
    assert.deepEqual(Array.from(h.sandbox.prefs.pinnedTopics), ['sports']);
    assert.deepEqual(Array.from(h.sandbox.prefs.peopleList), ['Michael', 'Elena']);
    assert.deepEqual(JSON.parse(JSON.stringify(h.sandbox.prefs.customBoardWords)), { starters: [{ text: 'Blanket' }] });
    h.setLevel('full');
    assert.equal(h.sandbox.getActiveCols(), 4); // clamped to phone max safe cols on 390px
    h.setViewport(768, 820);
    assert.equal(h.sandbox.getActiveCols(), 6);
    assert.deepEqual(h.getTabIds(), [...DEFAULT_TAB_IDS, 'sports', 'topics']);
  });

  it('Full → Standard with the A–Z chooser open clears inline filter UI even when applySupportLevel() is extracted alone', () => {
    const h = loadSupportLevelHarness({ initialPrefs: { supportLevel: 'full' } });
    // This harness extracts applySupportLevel() only, so clearSearchQueryAndInputs is absent
    // and the DOM fallback must clear #inline-letter-input / ✕ / body.is-filtering.
    assert.equal(typeof h.sandbox.clearSearchQueryAndInputs, 'undefined');

    h.sandbox.searchOpen = true;
    h.sandbox.searchQuery = 'ma';
    h.body.classList.add('is-searching');
    h.body.classList.add('is-filtering');
    h.els.get('search-bar').hidden = false;
    h.els.get('inline-letter-input').value = 'ma';
    h.els.get('btn-inline-filter-clear').hidden = false;

    h.setLevel('standard');

    assert.equal(h.sandbox.searchOpen, false);
    assert.equal(h.sandbox.searchQuery, '');
    assert.equal(h.body.classList.contains('is-searching'), false);
    assert.equal(h.body.classList.contains('is-filtering'), false);
    assert.equal(h.els.get('search-bar').hidden, true);
    assert.equal(h.els.get('inline-letter-input').value, '');
    assert.equal(h.els.get('btn-inline-filter-clear').hidden, true);
  });

  it('keeps unpinned topic boards accessible in Full mode', () => {
    const h = loadSupportLevelHarness({
      initialPrefs: { supportLevel: 'full', pinnedTopics: [] },
    });
    h.setTab('comfort');
    assert.equal(h.sandbox.activeTab, 'comfort');
    assert.equal(h.els.get('btn-back-topics').hidden, false);
  });

  it('keeps Essential Home stays on starters when tapping non-instant word (no hidden next tab)', () => {
    const h = loadSupportLevelHarness({ initialPrefs: { supportLevel: 'essential' } });
    const starterTile = h.getCurrentTiles().find(t => t.conceptId === 'core.i');
    assert.ok(starterTile);
    h.advanceClock(500);
    h.sandbox.handleTileTap(starterTile);
    assert.equal(h.sandbox.activeTab, 'starters');
    assert.deepEqual(h.sandbox.tokenObjects.map(t => t.text), ['I']);
    assert.deepEqual(h.getTabIds(), ['starters', 'urgent', 'people']);
  });
});

describe('Settings Interface Level selector, gating & backup persistence', () => {
  it('places #support-level-group fieldset above #language-select in #modal-settings with 3 accessible radio cards', () => {
    const settingsModal = extractSection(indexHtml, 'id="modal-settings"', '<div class="toast"');
    const modalBody = extractSection(settingsModal, '<div class="modal-body">', '<footer class="settings-about">');
    const fieldsetIdx = modalBody.indexOf('id="support-level-group"');
    const langSelectIdx = modalBody.indexOf('id="language-select"');
    assert.notEqual(fieldsetIdx, -1, '#support-level-group missing in #modal-settings .modal-body');
    assert.notEqual(langSelectIdx, -1, '#language-select missing in #modal-settings .modal-body');
    assert.ok(fieldsetIdx < langSelectIdx, '#support-level-group must appear above #language-select');

    const fieldset = extractSection(modalBody, '<fieldset', '</fieldset>');
    assert.match(fieldset, /id="support-level-group"/);
    assert.match(fieldset, /<legend>\s*Interface Level\s*<\/legend>/);

    for (const [val, label] of [
      ['essential', 'Essential — Simplest'],
      ['standard', 'Standard — Guided (Default)'],
      ['full', 'Full — All Options'],
    ]) {
      assert.match(fieldset, new RegExp(`<label class="support-level-option" for="support-level-${val}">`));
      assert.match(fieldset, new RegExp(`<input type="radio" id="support-level-${val}" name="support-level" value="${val}"`));
      assert.ok(fieldset.includes(label), `Missing radio title: ${label}`);
    }

    const descMatches = fieldset.match(/class="support-level-desc">[^<]+<\/span>/g) || [];
    assert.equal(descMatches.length, 3, 'Each level option must have a 1-line caregiver description');

    assert.match(modalBody, /id="grid-cols-row"/);
    assert.match(modalBody, /id="grid-cols-title"/);
    assert.match(modalBody, /id="grid-cols-lock-pill"/);
    assert.match(modalBody, /id="grid-cols-select"/);
  });

  it('styles #support-level-group cards for >=48px touch targets, theme tokens, selected/focus states, and Settings gating', () => {
    assert.match(stylesCss, /\.support-level-option\s*\{[\s\S]*?min-height:\s*(?:48|49|5\d|6\d)px/);
    assert.match(stylesCss, /\.support-level-option\.is-selected,\s*\.support-level-option:has\(input:checked\)/);
    assert.match(stylesCss, /\.support-level-option:focus-within\s*\{[\s\S]*?outline:\s*3px solid var\(--focus\)/);
    for (const sel of [
      'body[data-support-level="essential"] #speak-language-group',
      'body[data-support-level="essential"] #pinned-topics-group',
      'body[data-support-level="essential"] #grid-cols-select',
      'body[data-support-level="standard"] #speak-language-group',
      'body[data-support-level="standard"] #pinned-topics-group',
      '#speak-language-group[hidden]',
      '#pinned-topics-group[hidden]',
      '#grid-cols-row[hidden]',
      '#grid-cols-select[hidden]',
      '#grid-cols-lock-pill[hidden]',
    ]) {
      assert.ok(stylesCss.includes(sel), `Missing Settings CSS guard: ${sel}`);
    }
    assert.doesNotMatch(stylesCss, /body\[data-support-level="(?:essential|standard|full)"\]\s+#support-level-group/);
    assert.doesNotMatch(stylesCss, /body\[data-support-level="standard"\]\s+#grid-cols-/);
  });

  it('syncs radios in openSettingsModal(), switches live, gates Full-only Settings controls, and preserves saved prefs', () => {
    const richPrefs = {
      supportLevel: 'full',
      speakLang: 'es',
      pinnedTopics: ['sports', 'food'],
      cols: 6,
      peopleList: ['Rosa', 'Devon'],
      customBoardWords: { starters: [{ text: 'Ginger ale', speakText: 'I want ginger ale' }] },
      customRules: { watch: ['Jeopardy', 'Basketball'] },
      learnedTransitions: { water: { cold: 3 } },
      history: [{ text: 'I need water', at: 1700000000000 }],
    };
    const h = loadSupportLevelHarness({ initialPrefs: richPrefs, width: 768, height: 820, translating: true });

    h.sandbox.openSettingsModal();
    assert.equal(h.supportLevelRadios.full.checked, true);
    assert.equal(h.supportLevelRadios.standard.checked, false);
    assert.equal(h.supportLevelRadios.essential.checked, false);
    assert.equal(h.supportLevelCards[2].classList.contains('is-selected'), true);
    assert.equal(h.elSpeakLanguageGroup.hidden, false);
    assert.equal(h.elPinnedTopicsGroup.hidden, false);
    assert.equal(h.elGridColsRow.hidden, false);
    assert.equal(h.elGridColsLockPill.hidden, true);
    assert.equal(h.elGridColsSelect.hidden, false);
    assert.equal(h.elGridColsSelect.disabled, false);

    // Switch live Full -> Essential via radio change listener
    h.sandbox.searchOpen = true;
    h.sandbox.previewMode = true;
    h.sandbox.activeTab = 'sports';
    h.supportLevelRadios.essential.checked = true;
    h.supportLevelRadios.essential.dispatchEvent('change');

    assert.equal(h.sandbox.prefs.supportLevel, 'essential');
    assert.equal(JSON.parse(h.localStorage.getItem('momma-voice-state-v2')).supportLevel, 'essential');
    assert.equal(h.body.dataset.supportLevel, 'essential');
    assert.equal(h.sandbox.searchOpen, false);
    assert.equal(h.sandbox.previewMode, false);
    assert.equal(h.sandbox.activeTab, 'starters');
    assert.deepEqual(h.getTabIds(), ['starters', 'urgent', 'people']);
    assert.equal(h.elSpeakLanguageGroup.hidden, true);
    assert.equal(h.elPinnedTopicsGroup.hidden, true);
    assert.equal(h.elGridColsRow.hidden, false);
    assert.equal(h.elGridColsLockPill.hidden, false);
    assert.equal(h.elGridColsSelect.hidden, true);
    assert.equal(h.elGridColsSelect.disabled, true);
    assert.match(h.elGridColsNote.textContent, /1–2 column/);

    // Attempted cols change while locked in Essential must NOT overwrite saved cols
    h.elGridColsSelect.value = '2';
    h.elGridColsSelect.dispatchEvent('change');
    assert.equal(h.sandbox.prefs.cols, 6);

    // Switch live Essential -> Standard via radio change listener
    h.supportLevelRadios.standard.checked = true;
    h.supportLevelRadios.standard.dispatchEvent('change');

    assert.equal(h.sandbox.prefs.supportLevel, 'standard');
    assert.equal(JSON.parse(h.localStorage.getItem('momma-voice-state-v2')).supportLevel, 'standard');
    assert.equal(h.body.dataset.supportLevel, 'standard');
    assert.deepEqual(h.getTabIds(), ['starters', 'urgent', 'people', 'momma']);
    assert.equal(h.elSpeakLanguageGroup.hidden, true);
    assert.equal(h.elPinnedTopicsGroup.hidden, true);
    assert.equal(h.elGridColsRow.hidden, false);
    assert.equal(h.elGridColsLockPill.hidden, true);
    assert.equal(h.elGridColsSelect.hidden, false);
    assert.equal(h.elGridColsSelect.disabled, false);

    // Caregivers can change columns in Standard, and the choice is saved
    h.elGridColsSelect.value = '3';
    h.elGridColsSelect.dispatchEvent('change');
    assert.equal(h.sandbox.prefs.cols, 3);
    assert.equal(JSON.parse(h.localStorage.getItem('momma-voice-state-v2')).cols, 3);
    h.elGridColsSelect.value = '6';
    h.elGridColsSelect.dispatchEvent('change');
    assert.equal(h.sandbox.prefs.cols, 6);

    // Switch live Standard -> Full via radio change listener: everything restored intact
    h.supportLevelRadios.full.checked = true;
    h.supportLevelRadios.full.dispatchEvent('change');

    assert.equal(h.sandbox.prefs.supportLevel, 'full');
    assert.equal(h.body.dataset.supportLevel, 'full');
    assert.equal(h.elSpeakLanguageGroup.hidden, false);
    assert.equal(h.elPinnedTopicsGroup.hidden, false);
    assert.equal(h.elGridColsRow.hidden, false);
    assert.equal(h.elGridColsLockPill.hidden, true);
    assert.equal(h.elGridColsSelect.hidden, false);
    assert.equal(h.elGridColsSelect.disabled, false);
    assert.equal(h.sandbox.prefs.speakLang, 'es');
    assert.deepEqual(Array.from(h.sandbox.prefs.pinnedTopics), ['sports', 'food']);
    assert.equal(h.sandbox.prefs.cols, 6);
    assert.deepEqual(Array.from(h.sandbox.prefs.peopleList), ['Rosa', 'Devon']);
    assert.deepEqual(JSON.parse(JSON.stringify(h.sandbox.prefs.customBoardWords)), richPrefs.customBoardWords);
    assert.deepEqual(JSON.parse(JSON.stringify(h.sandbox.prefs.customRules)), richPrefs.customRules);
    assert.deepEqual(JSON.parse(JSON.stringify(h.sandbox.prefs.learnedTransitions)), richPrefs.learnedTransitions);
    assert.equal(h.sandbox.prefs.history.length, 1);
  });

  it('keeps all 4 Urgent tiles (Restroom, Get nurse, Pain, Water) 1-tap instant speak across all 3 levels', () => {
    const h = loadSupportLevelHarness({ initialPrefs: { supportLevel: 'full' } });
    const boards = getLocalizedBoards('en');
    const urgentIds = ['urgent.restroom', 'urgent.nurse', 'urgent.pain', 'urgent.water'];
    // Urgent-tab "I need water" is role 'need', not 'urgent'. Home copies are role 'urgent'.
    // Preview must be on in Full or a role-only bypass lets the Urgent-tab tile highlight instead of speak.
    const urgentWater = boards.urgent.items.find(i => i.conceptId === 'urgent.water');
    const starterWater = boards.starters.items.find(i => i.conceptId === 'urgent.water');
    assert.equal(urgentWater.role, 'need');
    assert.equal(urgentWater.text, 'I need water');
    assert.equal(starterWater.role, 'urgent');

    for (const level of ['essential', 'standard', 'full']) {
      h.supportLevelRadios[level].checked = true;
      h.supportLevelRadios[level].dispatchEvent('change');
      // Downgrade cleanup clears previewMode. Re-apply after the change so the Full
      // iteration cannot hide Urgent-tab preview interception.
      h.sandbox.previewMode = (level === 'full');

      for (const boardName of ['urgent', 'starters']) {
        for (const conceptId of urgentIds) {
          const tile = boards[boardName].items.find(i => i.conceptId === conceptId);
          assert.ok(tile, `Missing ${boardName} tile ${conceptId}`);
          assert.equal(tile.instantSpeak, true, `${boardName} ${conceptId}`);
          h.sandbox.activeTab = boardName;
          h.sandbox.tokenObjects = [];
          h.sandbox.selectedPreviewItem = null;
          h.spokenCalls.length = 0;
          assert.equal(h.sandbox.previewMode, level === 'full', `${level} previewMode before ${boardName} ${conceptId}`);
          assert.equal(
            h.sandbox.shouldHighlightBeforeAdd(tile),
            false,
            `${conceptId} on ${boardName} at ${level} must not highlight before add`
          );
          h.advanceClock(500);
          h.sandbox.handleTilePress(tile);
          assert.equal(h.sandbox.selectedPreviewItem, null, `${conceptId} on ${boardName} at ${level} must not open Preview`);
          assert.equal(h.spokenCalls.length, 1, `Expected instant speak for ${conceptId} on ${boardName} at ${level}`);
          assert.equal(h.spokenCalls[0].full, true);
          assert.equal(h.spokenCalls[0].text, tile.speakText || tile.text);
          assert.equal(h.sandbox.previewMode, level === 'full', `${level} previewMode after ${boardName} ${conceptId}`);
        }
      }
    }
  });

  it('round-trips prefs.supportLevel in momma-voice-state-v2 and JSON backup export/import, defaulting legacy backups to standard', async () => {
    const h = loadSupportLevelHarness({
      initialPrefs: {
        supportLevel: 'essential',
        speakLang: 'es',
        pinnedTopics: ['comfort'],
        cols: 5,
        peopleList: ['Grandma', 'Nurse Lee'],
        customBoardWords: { starters: [{ text: 'Warm tea', speakText: 'I would like warm tea' }] },
        customRules: { eat: ['Soup', 'Toast'] },
        learnedTransitions: { tea: { warm: 2 } },
      },
    });

    // Export backup preserves supportLevel and all caregiver data
    h.elBtnExportJson.click();
    const exported = h.getExportedJson();
    assert.ok(exported);
    assert.equal(exported.supportLevel, 'essential');
    assert.equal(exported.speakLang, 'es');
    assert.deepEqual(exported.pinnedTopics, ['comfort']);
    assert.equal(exported.cols, 5);
    assert.deepEqual(exported.peopleList, ['Grandma', 'Nurse Lee']);
    assert.deepEqual(exported.customBoardWords, { starters: [{ text: 'Warm tea', speakText: 'I would like warm tea' }] });

    // Import Full backup -> switches radios, gating, storage, and keeps People/custom words
    const fullBackup = { ...exported, supportLevel: 'full' };
    h.elImportJsonInput.files = [{ text: async () => JSON.stringify(fullBackup) }];
    await h.elImportJsonInput.dispatchEvent('change');
    // wait microtasks for async handler
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(h.sandbox.prefs.supportLevel, 'full');
    assert.equal(h.supportLevelRadios.full.checked, true);
    assert.equal(h.elSpeakLanguageGroup.hidden, false);
    assert.equal(h.elPinnedTopicsGroup.hidden, false);
    assert.equal(h.elGridColsSelect.value, '5');
    assert.equal(JSON.parse(h.localStorage.getItem('momma-voice-state-v2')).supportLevel, 'full');
    assert.deepEqual(Array.from(h.sandbox.prefs.peopleList), ['Grandma', 'Nurse Lee']);
    assert.deepEqual(JSON.parse(JSON.stringify(h.sandbox.prefs.customBoardWords)), fullBackup.customBoardWords);

    // Import legacy backup omitting supportLevel -> defaults cleanly to standard without losing saved data
    const legacyBackup = { ...exported };
    delete legacyBackup.supportLevel;
    h.elImportJsonInput.files = [{ text: async () => JSON.stringify(legacyBackup) }];
    h.elImportJsonInput.dispatchEvent('change');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(h.sandbox.prefs.supportLevel, 'standard');
    assert.equal(h.supportLevelRadios.standard.checked, true);
    assert.equal(h.body.dataset.supportLevel, 'standard');
    assert.equal(h.elSpeakLanguageGroup.hidden, true);
    assert.equal(h.elPinnedTopicsGroup.hidden, true);
    assert.equal(h.elGridColsRow.hidden, false);
    assert.equal(JSON.parse(h.localStorage.getItem('momma-voice-state-v2')).supportLevel, 'standard');
    assert.deepEqual(Array.from(h.sandbox.prefs.peopleList), ['Grandma', 'Nurse Lee']);
    assert.deepEqual(JSON.parse(JSON.stringify(h.sandbox.prefs.customBoardWords)), exported.customBoardWords);
    assert.equal(h.sandbox.prefs.speakLang, 'es');
    assert.deepEqual(Array.from(h.sandbox.prefs.pinnedTopics), ['comfort']);
    assert.equal(h.sandbox.prefs.cols, 5);
  });
});

describe('Progressive-disclosure translation & inline-filter state transitions', () => {
  function loadTransitionHarness({ initialPrefs = {}, width = 390, height = 690 } = {}) {
    const storageMap = new Map();
    const localStorage = {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => { storageMap.set(k, String(v)); },
    };

    const els = new Map();
    const register = (id, tag = 'div') => {
      const el = createFakeElement(tag, id);
      els.set(id, el);
      return el;
    };

    const elTabs = register('category-tabs', 'div');
    const elGrid = register('tile-grid', 'main');
    const elSentenceDisplay = register('sentence-display', 'button');
    const elSentenceContent = register('sentence-content', 'span');
    const elSentenceTranslation = register('sentence-translation', 'span');
    const elSentenceTranslationBadge = register('sentence-translation-badge', 'span');
    const elSentenceTranslationText = register('sentence-translation-text', 'span');
    const elSentenceUntranslatedNote = register('sentence-untranslated-note', 'span');
    const elBtnSpeak = register('btn-speak', 'button');
    const elBtnUndo = register('btn-undo', 'button');
    const elBtnClear = register('btn-clear', 'button');
    const elModeBadge = register('mode-badge', 'span');
    const elBtnQuickEditPeople = register('btn-quick-edit-people', 'button');
    const elBtnBackTopics = register('btn-back-topics', 'button');
    const elSearchBar = register('search-bar', 'section');
    const elInlineLetterInput = register('inline-letter-input', 'input');
    const elBtnInlineFilterClear = register('btn-inline-filter-clear', 'button');
    const elInlineFilterWrap = createFakeElement('div');
    elInlineFilterWrap.className = 'inline-filter-wrap';
    const elBtnHistory = register('btn-history', 'button');
    const elBtnKeyboard = register('btn-keyboard', 'button');
    const elBtnPreviewMode = register('btn-preview-mode', 'button');
    const elWordPreviewBar = register('word-preview-bar', 'section');
    const elBtnFullscreen = register('btn-fullscreen', 'button');
    const elFullscreenIcon = register('fullscreen-icon', 'span');
    const elLblFullscreen = register('lbl-fullscreen', 'span');
    const elBtnFlipLangs = register('btn-flip-langs', 'button');
    const elFlipLangCodes = register('flip-lang-codes', 'span');
    const elThemeIcon = register('theme-icon', 'span');
    const elPaginationBar = register('pagination-bar', 'nav');
    const elBtnPrevPage = register('btn-prev-page', 'button');
    const elBtnNextPage = register('btn-next-page', 'button');
    const elLblPrevPage = register('lbl-prev-page', 'span');
    const elLblNextPage = register('lbl-next-page', 'span');
    const elPageIndicator = register('page-indicator', 'div');

    elSentenceTranslation.hidden = true;
    elSentenceUntranslatedNote.hidden = true;
    elBtnInlineFilterClear.hidden = true;
    elBtnFlipLangs.hidden = true;
    elSearchBar.hidden = true;
    elWordPreviewBar.hidden = true;

    const body = createFakeElement('body');
    const docEl = createFakeElement('html');
    docEl.requestFullscreen = () => {};

    const normalizeSpeakLangSrc = extractSection(appJs, 'function normalizeSpeakLang(', 'function normalizePrefs(');
    const normalizePrefsSrc = extractSection(appJs, 'function normalizePrefs(', 'let prefs = loadPrefs();');
    const tokenLangHelpersSrc = extractSection(appJs, 'function getTokenTexts()', 'const elGrid =');
    const colsSrc = extractSection(appJs, 'function normalizeColsPref(value)', 'function getPageSize()');
    const fullscreenSrc = extractSection(
      appJs,
      '// ── Fullscreen Capability & Toggle ─────────────────────',
      '// ── Voices & Language-Aware Speech Synthesis ───────────'
    );
    const applySupportAndRenderSrc = extractSection(appJs, 'function applySupportLevel()', 'function handleTileTap(');
    const handleSpeakSentenceSrc = extractSection(appJs, 'function handleSpeakSentence()', 'function handleUndo()');
    const inlineFilterHelpersSrc = extractSection(
      appJs,
      'function isFilterActive()',
      'function shouldHighlightBeforeAdd('
    );

    const spokenCalls = [];
    const win = {
      innerWidth: width,
      innerHeight: height,
      matchMedia: () => ({ matches: width <= 720, addEventListener() {} }),
    };

    const sandbox = {
      STORAGE_KEY: 'momma-voice-state-v2',
      DEFAULT_VOICE_ENGINE: 'os',
      DEFAULT_TAB_IDS,
      TOPIC_BOARD_IDS,
      SUPPORTED_LANGUAGES,
      localStorage,
      window: win,
      navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/124.0', standalone: false },
      defaultPrefs: {
        lang: 'en',
        speakLang: 'same',
        supportLevel: 'standard',
        speakOnTap: true,
        rate: 0.92,
        volume: 1.0,
        voiceName: '',
        voiceEngine: 'os',
        kokoroVoiceId: 'af_heart',
        piperVoiceId: 'en_US-hfc_female-medium',
        cachedNeuralVoices: { kokoro: [], piper: [] },
        theme: 'classic',
        cols: 'auto',
        navigationMode: 'scrolling',
        navModeExplicit: false,
        peopleList: resolvePeopleList({}),
        customPeople: [],
        customBoardWords: {},
        pinnedTopics: [],
        customRules: {},
        learnedTransitions: {},
        history: [],
      },
      prefs: null,
      tokenObjects: [],
      activeTab: 'starters',
      currentPage: 1,
      searchOpen: false,
      searchQuery: '',
      previewMode: false,
      selectedPreviewItem: null,
      elGrid,
      elTabs,
      elSentenceDisplay,
      elSentenceContent,
      elSentenceTranslation,
      elSentenceTranslationBadge,
      elSentenceTranslationText,
      elSentenceUntranslatedNote,
      elBtnFlipLangs,
      elFlipLangCodes,
      elModeBadge,
      elBtnSpeak,
      elBtnUndo,
      elBtnClear,
      elThemeIcon,
      elBtnFullscreen,
      elFullscreenIcon,
      elLblFullscreen,
      elPaginationBar,
      elBtnPrevPage,
      elBtnNextPage,
      elLblPrevPage,
      elLblNextPage,
      elPageIndicator,
      elSearchBar,
      elBtnNativeKeyboard: null,
      usesOnScreenKeyboard: () => false,
      elInlineLetterInput,
      elBtnInlineFilterClear,
      elBtnPreviewMode,
      elWordPreviewBar,
      elBtnQuickEditPeople,
      elBtnBackTopics,
      formatLocalizedSentence,
      getLanguageMeta,
      getLocalizedBoards,
      getLocalizedPredictions,
      getPredictionContextLabel,
      getUiStrings,
      normalizeKey,
      paginateItems,
      recordLearnedSentence,
      resolvePeopleList,
      searchVocabulary,
      translateTokens,
      normalizeCachedNeuralVoices: (raw) => ({
        kokoro: Array.isArray(raw?.kokoro) ? raw.kokoro : [],
        piper: Array.isArray(raw?.piper) ? raw.piper : [],
      }),
      normalizeEngine: (e) => (e === 'kokoro' || e === 'piper' ? e : 'os'),
      getPageSize: () => 12,
      renderPinnedTopicsSettings: () => {},
      updateVolumeUI: () => {},
      resetToFirstPage() {
        sandbox.currentPage = 1;
        elGrid.scrollTop = 0;
      },
      savePrefs() {
        localStorage.setItem(sandbox.STORAGE_KEY, JSON.stringify(sandbox.prefs));
      },
      speakText(text, opts) {
        spokenCalls.push({ text, ...opts });
      },
      handleTileTap() {},
      document: {
        body,
        documentElement: docEl,
        fullscreenEnabled: true,
        fullscreenElement: null,
        exitFullscreen() {},
        createElement: (tag) => createFakeElement(tag),
        getElementById: (id) => els.get(id) || null,
        querySelector: (sel) => (sel === '.inline-filter-wrap' ? elInlineFilterWrap : null),
        querySelectorAll: () => [],
      },
    };

    vm.createContext(sandbox);
    vm.runInContext(
      `${normalizeSpeakLangSrc}\n${normalizePrefsSrc}\n${tokenLangHelpersSrc}\n${colsSrc}\n${fullscreenSrc}\n${applySupportAndRenderSrc}\n${handleSpeakSentenceSrc}\n${inlineFilterHelpersSrc}`,
      sandbox
    );

    sandbox.prefs = sandbox.normalizePrefs(initialPrefs);
    sandbox.renderAll();

    return {
      sandbox,
      body,
      spokenCalls,
      elSentenceDisplay,
      elSentenceContent,
      elSentenceTranslation,
      elSentenceTranslationBadge,
      elSentenceTranslationText,
      elSentenceUntranslatedNote,
      elBtnFlipLangs,
      elInlineFilterWrap,
      elInlineLetterInput,
      elBtnInlineFilterClear,
      elGrid,
      getRenderedTileLabels: () => elGrid.children.map(btn => btn.children[0]?.textContent || ''),
    };
  }

  it('gates isTranslationActive(), getEffectiveSpeakLang(), renderSentenceBar(), and handleSpeakSentence() across full -> standard -> essential -> full without deleting prefs.speakLang', () => {
    const h = loadTransitionHarness({
      initialPrefs: {
        supportLevel: 'full',
        lang: 'en',
        speakLang: 'es',
      },
    });

    const waterTile = getLocalizedBoards('en').urgent.items.find(i => i.conceptId === 'urgent.water');
    assert.ok(waterTile);
    const waterText = waterTile.speakText || waterTile.text;
    h.sandbox.tokenObjects = [{
      text: waterText,
      speakText: waterText,
      conceptId: waterTile.conceptId,
      instantSpeak: true,
    }];
    h.sandbox.renderSentenceBar();

    // 1. Full: Two-Way Translation active
    assert.equal(h.sandbox.isTranslationActive(), true);
    assert.equal(h.sandbox.getEffectiveSpeakLang(), 'es');
    assert.equal(h.body.classList.contains('is-translating'), true);
    assert.equal(h.elBtnFlipLangs.hidden, false);
    assert.equal(h.elSentenceDisplay.classList.contains('is-dual'), true);
    assert.equal(h.elSentenceTranslation.hidden, false);
    assert.equal(h.elSentenceTranslationBadge.textContent, 'ES');
    assert.equal(h.elSentenceTranslationText.textContent, 'Necesito agua');
    assert.equal(h.elSentenceTranslationText.getAttribute('lang'), 'es-US');
    assert.equal(h.elSentenceTranslationText.getAttribute('dir'), 'ltr');

    h.spokenCalls.length = 0;
    h.sandbox.handleSpeakSentence();
    assert.equal(h.spokenCalls.length, 1);
    assert.equal(h.spokenCalls[0].text, 'Necesito agua');
    assert.equal(h.spokenCalls[0].lang, 'es');
    assert.equal(h.spokenCalls[0].isFullSentence, true);

    // 2. Downgrade full -> standard: translation hidden & speaks in prefs.lang, prefs.speakLang preserved
    h.sandbox.setSupportLevel('standard');
    assert.equal(h.sandbox.prefs.speakLang, 'es');
    assert.equal(h.sandbox.isTranslationActive(), false);
    assert.equal(h.sandbox.getEffectiveSpeakLang(), 'en');
    assert.equal(h.body.classList.contains('is-translating'), false);
    assert.equal(h.elBtnFlipLangs.hidden, true);
    assert.equal(h.elSentenceDisplay.classList.contains('is-dual'), false);
    assert.equal(h.elSentenceTranslation.hidden, true);
    assert.equal(h.elSentenceUntranslatedNote.hidden, true);

    h.spokenCalls.length = 0;
    h.sandbox.handleSpeakSentence();
    assert.equal(h.spokenCalls.length, 1);
    assert.equal(h.spokenCalls[0].text, waterText);
    assert.equal(h.spokenCalls[0].lang, 'en');
    assert.equal(h.spokenCalls[0].isFullSentence, true);

    // 3. Downgrade standard -> essential: still suppressed & speaks in prefs.lang, prefs.speakLang preserved
    h.sandbox.setSupportLevel('essential');
    assert.equal(h.sandbox.prefs.speakLang, 'es');
    assert.equal(h.sandbox.isTranslationActive(), false);
    assert.equal(h.sandbox.getEffectiveSpeakLang(), 'en');
    assert.equal(h.body.classList.contains('is-translating'), false);
    assert.equal(h.elBtnFlipLangs.hidden, true);
    assert.equal(h.elSentenceDisplay.classList.contains('is-dual'), false);
    assert.equal(h.elSentenceTranslation.hidden, true);

    h.spokenCalls.length = 0;
    h.sandbox.handleSpeakSentence();
    assert.equal(h.spokenCalls.length, 1);
    assert.equal(h.spokenCalls[0].text, waterText);
    assert.equal(h.spokenCalls[0].lang, 'en');
    assert.equal(h.spokenCalls[0].isFullSentence, true);

    // 4. Upgrade essential -> full: Two-Way Translation cleanly restored
    h.sandbox.setSupportLevel('full');
    assert.equal(h.sandbox.prefs.speakLang, 'es');
    assert.equal(h.sandbox.isTranslationActive(), true);
    assert.equal(h.sandbox.getEffectiveSpeakLang(), 'es');
    assert.equal(h.body.classList.contains('is-translating'), true);
    assert.equal(h.elBtnFlipLangs.hidden, false);
    assert.equal(h.elSentenceDisplay.classList.contains('is-dual'), true);
    assert.equal(h.elSentenceTranslation.hidden, false);
    assert.equal(h.elSentenceTranslationBadge.textContent, 'ES');
    assert.equal(h.elSentenceTranslationText.textContent, 'Necesito agua');

    h.spokenCalls.length = 0;
    h.sandbox.handleSpeakSentence();
    assert.equal(h.spokenCalls.length, 1);
    assert.equal(h.spokenCalls[0].text, 'Necesito agua');
    assert.equal(h.spokenCalls[0].lang, 'es');
    assert.equal(h.spokenCalls[0].isFullSentence, true);
  });

  it('clears active inline letter filter and hides .inline-filter-wrap on standard -> essential, then restores live filtering on essential -> standard', () => {
    const h = loadTransitionHarness({
      initialPrefs: { supportLevel: 'standard', lang: 'en' },
    });

    // 1. Standard: inline filter visible and live filtering works for 'e'
    assert.equal(h.elInlineFilterWrap.hidden, false);
    h.sandbox.onSearchQueryInput('e');
    assert.equal(h.sandbox.searchQuery, 'e');
    assert.equal(h.elInlineLetterInput.value, 'e');
    assert.equal(h.elBtnInlineFilterClear.hidden, false);
    assert.equal(h.sandbox.isFilterActive(), true);
    assert.equal(h.body.classList.contains('is-filtering'), true);
    const standardLabels = h.getRenderedTileLabels();
    assert.ok(standardLabels.length > 0, 'Expected matching tiles for inline filter "e"');
    assert.ok(
      standardLabels.every(label => normalizeKey(label).startsWith('e') || normalizeKey(label).includes('e')),
      `Expected tiles matching "e", got: ${standardLabels.slice(0, 8).join(', ')}`
    );

    // 2. Downgrade standard -> essential: clears searchQuery, removes is-filtering, hides .inline-filter-wrap
    h.sandbox.setSupportLevel('essential');
    assert.equal(h.sandbox.searchQuery, '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.equal(h.sandbox.isFilterActive(), false);
    assert.equal(h.body.classList.contains('is-filtering'), false);
    assert.equal(h.elInlineFilterWrap.hidden, true);
    const essentialLabels = h.getRenderedTileLabels();
    assert.deepEqual(essentialLabels.slice(0, 6), ['Restroom', 'Get nurse', 'Pain', 'Water', 'Yes', 'No']);

    // 3. Upgrade essential -> standard: restores .inline-filter-wrap cleanly (no stale filter) and live filtering works again
    h.sandbox.setSupportLevel('standard');
    assert.equal(h.elInlineFilterWrap.hidden, false);
    assert.equal(h.sandbox.searchQuery, '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.equal(h.body.classList.contains('is-filtering'), false);

    h.sandbox.onSearchQueryInput('e');
    assert.equal(h.sandbox.searchQuery, 'e');
    assert.equal(h.elInlineLetterInput.value, 'e');
    assert.equal(h.elBtnInlineFilterClear.hidden, false);
    assert.equal(h.sandbox.isFilterActive(), true);
    assert.equal(h.body.classList.contains('is-filtering'), true);
    assert.deepEqual(h.getRenderedTileLabels(), standardLabels);
  });

  it('Full → Standard with search open calls clearSearchQueryAndInputs() so the inline letter filter does not stick', () => {
    const h = loadTransitionHarness({
      initialPrefs: { supportLevel: 'full', lang: 'en' },
    });
    assert.equal(typeof h.sandbox.clearSearchQueryAndInputs, 'function');

    h.sandbox.searchOpen = true;
    h.sandbox.elSearchBar.hidden = false;
    h.body.classList.add('is-searching');
    h.sandbox.onSearchQueryInput('e');
    assert.equal(h.sandbox.searchQuery, 'e');
    assert.equal(h.elInlineLetterInput.value, 'e');
    assert.equal(h.elBtnInlineFilterClear.hidden, false);
    assert.equal(h.body.classList.contains('is-filtering'), true);
    assert.ok(h.getRenderedTileLabels().length > 0);

    h.sandbox.setSupportLevel('standard');

    assert.equal(h.sandbox.prefs.supportLevel, 'standard');
    assert.equal(h.sandbox.searchOpen, false);
    assert.equal(h.sandbox.searchQuery, '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.equal(h.body.classList.contains('is-filtering'), false);
    assert.equal(h.body.classList.contains('is-searching'), false);
    assert.equal(h.sandbox.elSearchBar.hidden, true);
    assert.equal(h.elInlineFilterWrap.hidden, false, 'Standard still shows the inline letter filter');
    assert.equal(h.sandbox.isFilterActive(), false);

    // Live filtering still works after the downgrade, and is not stuck on the old query.
    h.sandbox.onSearchQueryInput('re');
    assert.equal(h.elInlineLetterInput.value, 're');
    assert.equal(h.elBtnInlineFilterClear.hidden, false);
    assert.equal(h.body.classList.contains('is-filtering'), true);
    const labels = h.getRenderedTileLabels();
    assert.ok(labels.length > 0);
    assert.ok(
      labels.some(label => normalizeKey(label).startsWith('re')),
      `Expected tiles starting with "re", got: ${labels.slice(0, 8).join(', ')}`
    );
  });

  it('prevents modal header squishing, tall translation skyscraper controls, and Fold title truncation', () => {
    const modalBtnBlock = extractSection(stylesCss, '.modal-header .icon-btn {', '}');
    assert.match(modalBtnBlock, /flex:\s*0\s+0\s+auto/);
    assert.match(modalBtnBlock, /white-space:\s*nowrap/);
    assert.match(modalBtnBlock, /min-height:\s*44px/);

    const dualBlock = extractSection(stylesCss, '.sentence-display.is-dual {', '}');
    assert.match(dualBlock, /max-height:/);
    assert.match(dualBlock, /overflow-y:\s*auto/);

    const filterWrapBlock = extractSection(stylesCss, '.inline-filter-wrap {', '}');
    assert.match(filterWrapBlock, /align-self:\s*center/);
    assert.match(filterWrapBlock, /max-height:/);

    const actionsBtnBlock = extractSection(stylesCss, '.sentence-actions .action-btn {', '}');
    assert.match(actionsBtnBlock, /max-height:/);

    const noteBlock = extractSection(stylesCss, '.sentence-untranslated-note {', '}');
    assert.match(noteBlock, /white-space:\s*normal/);
    assert.match(noteBlock, /max-width:\s*100%/);

    const foldBlock = extractSection(stylesCss, '@media (max-width: 860px) and (min-width: 601px)', '@media (max-width: 600px)');
    assert.match(foldBlock, /body\.is-translating\s+\.top-bar\s+\.icon-btn\s+\.btn-label\s*\{\s*display:\s*none;\s*\}/);

    const narrowPhoneBlock = extractSection(stylesCss, '@media (max-width: 440px)', '/* ── Ergonomic Non-Squish Overrides');
    assert.match(narrowPhoneBlock, /\.top-actions\s+\.icon-btn\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px/);
    assert.match(narrowPhoneBlock, /\.top-bar\s+#btn-fullscreen\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px/);
    assert.doesNotMatch(narrowPhoneBlock, /\n  \.icon-btn\s*\{/);
  });
});
