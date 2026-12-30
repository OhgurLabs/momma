import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_TAB_IDS,
  TOPIC_BOARD_IDS,
  SUPPORTED_LANGUAGES,
  getLocalizedBoards,
  getLocalizedPredictions,
  getPredictionContextLabel,
  getUiStrings,
  normalizeKey,
  paginateItems,
  resolvePeopleList,
} from '../predictions.js';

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
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); return node; },
    addEventListener(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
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
  const elBtnSearch = register('btn-search');
  const elSearchBar = register('search-bar', 'section');
  const elSearchInput = register('word-search-input', 'input');
  const elBtnHistory = register('btn-history');
  const elBtnKeyboard = register('btn-keyboard');
  const elBtnPreviewMode = register('btn-preview-mode');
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
  const handleTileTapSrc = extractSection(appJs, 'function handleTileTap(', 'function handleSpeakSentence(');
  const handleUndoSrc = extractSection(appJs, 'function handleUndo()', 'function handleClear()');
  const shouldHighlightSrc = extractSection(appJs, 'function shouldHighlightBeforeAdd(', 'function handleTilePress(');

  const win = {
    innerWidth: width,
    innerHeight: height,
    matchMedia: () => ({ matches: width <= 720, addEventListener() {} }),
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
    navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/124.0', standalone: false },
    Date: { now: () => now },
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
    elTabs,
    elGrid,
    elModeBadge,
    elBtnQuickEditPeople,
    elBtnBackTopics,
    elBtnSearch,
    elSearchBar,
    elSearchInput,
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
      fullscreenEnabled: true,
      fullscreenElement: null,
      exitFullscreen() {},
      createElement: (tag) => createFakeElement(tag),
      getElementById: (id) => els.get(id) || null,
      querySelector: () => null,
    },
  };

  // Allow documentElement to support requestFullscreen for Full-mode fullscreen visibility check
  docEl.requestFullscreen = () => {};

  vm.createContext(sandbox);
  vm.runInContext(
    `${normalizeSpeakLangSrc}\n${normalizePrefsSrc}\n${getTokenTextsSrc}\n${colsSrc}\n${fullscreenSrc}\n${applySupportSrc}\n${topicHelpersSrc}\n${handleTileTapSrc}\n${handleUndoSrc}\n${shouldHighlightSrc}`,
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
    elTabs,
    elGrid,
    elGridColsNote,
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
    assert.match(stylesCss, /\.preview-toggle-btn\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/);
    for (const sel of [
      'body[data-support-level="essential"] #btn-search',
      'body[data-support-level="essential"] #search-bar',
      'body[data-support-level="essential"] #btn-history',
      'body[data-support-level="essential"] #btn-keyboard',
      'body[data-support-level="essential"] #btn-preview-mode',
      'body[data-support-level="essential"] #word-preview-bar',
      'body[data-support-level="essential"] #btn-fullscreen',
      'body[data-support-level="essential"] #btn-flip-langs',
      'body[data-support-level="essential"] .inline-filter-wrap',
      'body[data-support-level="essential"] #inline-letter-input',
      'body[data-support-level="essential"] #btn-inline-filter-clear',
      'body[data-support-level="essential"] [data-inline-filter]',
      'body[data-support-level="essential"] .inline-filter-row',
      'body[data-support-level="essential"] #sentence-filter-input',
      'body[data-support-level="standard"] #btn-search',
      'body[data-support-level="standard"] #search-bar',
      'body[data-support-level="standard"] #btn-history',
      'body[data-support-level="standard"] #btn-keyboard',
      'body[data-support-level="standard"] #btn-preview-mode',
      'body[data-support-level="standard"] #word-preview-bar',
      'body[data-support-level="standard"] #btn-fullscreen',
      'body[data-support-level="standard"] #btn-flip-langs',
    ]) {
      assert.ok(stylesCss.includes(sel), `Missing CSS guard: ${sel}`);
    }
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
    assert.equal(h.els.get('btn-search').hidden, true);
    assert.equal(h.els.get('search-bar').hidden, true);
    assert.equal(h.els.get('btn-history').hidden, true);
    assert.equal(h.els.get('btn-keyboard').hidden, true);
    assert.equal(h.els.get('btn-preview-mode').hidden, true);
    assert.equal(h.els.get('word-preview-bar').hidden, true);
    assert.equal(h.els.get('btn-fullscreen').hidden, true);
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

  it('Level 2 (Standard, default): shows core tabs (+ Next Words when building) and hides Full-only chrome', () => {
    const h = loadSupportLevelHarness({
      initialPrefs: { cols: 8, pinnedTopics: ['sports', 'food'] },
      width: 768,
      height: 820,
      translating: true,
    });

    assert.equal(h.body.dataset.supportLevel, 'standard');
    assert.equal(h.els.get('btn-search').hidden, true);
    assert.equal(h.els.get('btn-history').hidden, true);
    assert.equal(h.els.get('btn-keyboard').hidden, true);
    assert.equal(h.els.get('btn-preview-mode').hidden, true);
    assert.equal(h.els.get('btn-fullscreen').hidden, true);
    assert.equal(h.els.get('btn-flip-langs').hidden, true);
    assert.equal(h.sandbox.isSupportFeatureEnabled('inlineFilter'), true);

    assert.deepEqual(h.getTabIds(), ['starters', 'urgent', 'people', 'momma']);
    h.sandbox.tokenObjects = [{ text: 'I', conceptId: 'core.i' }];
    h.sandbox.renderAll();
    assert.deepEqual(h.getTabIds(), ['next', 'starters', 'urgent', 'people', 'momma']);

    // Quick Edit People is allowed in Standard on People tab
    h.setTab('people');
    assert.equal(h.els.get('btn-quick-edit-people').hidden, false);

    // Smart auto columns ignore custom 8-col pref in Standard
    h.setTab('starters');
    assert.equal(h.sandbox.getActiveCols(), 4);
    h.setTab('momma');
    assert.equal(h.sandbox.getActiveCols(), 5);
    h.setViewport(390, 690);
    assert.equal(h.sandbox.getActiveCols(), 2);
  });

  it('Level 3 (Full): unlocks all buttons, tabs, Topics, pinned topics, flip pill, and 1-10 custom columns', () => {
    const h = loadSupportLevelHarness({
      initialPrefs: { supportLevel: 'full', cols: 7, pinnedTopics: ['sports', 'food'] },
      width: 768,
      height: 820,
      translating: true,
    });

    assert.equal(h.body.dataset.supportLevel, 'full');
    assert.equal(h.els.get('btn-search').hidden, false);
    assert.equal(h.els.get('btn-history').hidden, false);
    assert.equal(h.els.get('btn-keyboard').hidden, false);
    assert.equal(h.els.get('btn-preview-mode').hidden, false);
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
    h.els.get('word-search-input').value = 'wa';
    h.els.get('btn-search').setAttribute('aria-expanded', 'true');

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
    assert.equal(h.els.get('word-search-input').value, '');
    assert.equal(h.els.get('btn-search').getAttribute('aria-expanded'), 'false');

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
