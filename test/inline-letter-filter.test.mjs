import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_TAB_IDS,
  TOPIC_BOARD_IDS,
  formatLocalizedSentence,
  getLocalizedBoards,
  getLocalizedPredictions,
  getPredictionContextLabel,
  getUiStrings,
  normalizeKey,
  paginateItems,
} from '../predictions.js';
import { searchVocabulary, rankLetterWordChips, COMMON_WORDS, COMMON_FIRST_NAMES } from '../search-vocab.js';
import {
  letterAlphabetErrors,
  matchOptionErrors,
  starterOptionErrors,
} from '../scripts/audit-chains.mjs';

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

function createClassList() {
  const classes = new Set();
  return {
    add(...names) { for (const n of names) if (n) classes.add(n); },
    remove(...names) { for (const n of names) classes.delete(n); },
    toggle(name, force) {
      const on = force === undefined ? !classes.has(name) : Boolean(force);
      if (on) classes.add(name);
      else classes.delete(name);
      return on;
    },
    contains(name) { return classes.has(name); },
    toArray() { return [...classes]; },
  };
}

function createFakeEl(tag = 'div', id = '') {
  const attrs = new Map();
  const listeners = new Map();
  const classList = createClassList();
  return {
    tagName: tag.toUpperCase(),
    id,
    type: '',
    value: '',
    hidden: false,
    disabled: false,
    scrollTop: 0,
    textContent: '',
    dataset: {},
    style: {
      _props: new Map(),
      setProperty(k, v) { this._props.set(k, String(v)); },
      getPropertyValue(k) { return this._props.get(k) ?? ''; },
      removeProperty(k) { this._props.delete(k); },
    },
    children: [],
    classList,
    blurred: false,
    focused: false,
    set className(val) {
      for (const existing of classList.toArray()) classList.remove(existing);
      for (const n of String(val || '').split(/\s+/).filter(Boolean)) classList.add(n);
    },
    get className() {
      return classList.toArray().join(' ');
    },
    set innerHTML(val) {
      this._innerHTML = String(val);
      if (val === '') this.children = [];
    },
    get innerHTML() {
      return this._innerHTML || '';
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k) ?? null; },
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); return node; },
    addEventListener(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
    dispatch(type, event = {}) {
      let prevented = false;
      const evt = {
        target: this,
        preventDefault() { prevented = true; },
        ...event,
      };
      for (const fn of (listeners.get(type) || [])) {
        fn(evt);
      }
      return { prevented };
    },
    click() {
      return this.dispatch('click');
    },
    focus() { this.focused = true; this.dispatch('focus'); },
    blur() { this.blurred = true; },
  };
}

function loadInlineFilterHarness({
  peopleList = ['Dad', 'Mom', 'Brett'],
  activeTab = 'starters',
  supportLevel = 'standard',
  previewMode = false,
  withWordPreview = false,
  onScreenKeyboard = true,
  speakOnTap = false,
} = {}) {
  const bodyClassList = createClassList();
  const elGrid = createFakeEl('main', 'tile-grid');
  const elTabs = createFakeEl('div', 'category-tabs');
  const elModeBadge = createFakeEl('span', 'mode-badge');
  const elSearchBar = createFakeEl('section', 'search-bar');
  elSearchBar.hidden = true;
  const elSearchWordOptions = createFakeEl('div', 'search-word-options');
  const elBtnSearchClose = createFakeEl('button', 'btn-search-close');
  const elBtnNativeKeyboard = createFakeEl('button', 'btn-native-keyboard');
  const elInlineLetterInput = createFakeEl('input', 'inline-letter-input');
  const elBtnInlineFilterClear = createFakeEl('button', 'btn-inline-filter-clear');
  elBtnInlineFilterClear.hidden = true;
  const elBtnQuickEditPeople = createFakeEl('button', 'btn-quick-edit-people');
  const elBtnBackTopics = createFakeEl('button', 'btn-back-topics');
  const elPaginationBar = createFakeEl('nav', 'pagination-bar');
  const elWordPreviewBar = createFakeEl('section', 'word-preview-bar');
  elWordPreviewBar.hidden = true;
  const elBtnPreviewAdd = createFakeEl('button', 'btn-preview-add');
  const elBtnPreviewHone = createFakeEl('button', 'btn-preview-hone');
  const elWordPreviewLabel = createFakeEl('p', 'word-preview-label');
  const elWordPreviewOptions = createFakeEl('div', 'word-preview-options');

  const docElStyle = { setProperty() {} };
  const doc = {
    body: { classList: bodyClassList },
    documentElement: { style: docElStyle },
    createElement: (tag) => createFakeEl(tag),
  };

  const getTokenTextsSrc = extractSection(appJs, 'function getTokenTexts()', 'function getEffectiveSpeakLang()');
  const supportLevelSrc = extractSection(appJs, 'const ESSENTIAL_URGENT_CONCEPT_IDS =', 'function normalizePrefs(parsed)');
  const colsSrc = extractSection(appJs, 'function normalizeColsPref(value)', 'function updateGridColsNote()');
  const pageSizeSrc = extractSection(appJs, 'function getPageSize()', '// ── Viewport-Fitting Scrolling Metrics');
  const tabAndTileSrc = extractSection(appJs, 'const TOPIC_CARD_ICONS =', 'function handleSpeakSentence(');
  const undoClearSrc = extractSection(appJs, 'function handleUndo()', '// ── Modals');
  const finderHelpersSrc = extractSection(
    appJs,
    'function isFilterActive()',
    'function renderWordPreview()'
  );
  const previewSrc = withWordPreview
    ? extractSection(appJs, 'function renderWordPreview()', 'function setSearchOpen(')
    : '';
  const pickerSrc = extractSection(appJs, 'function setSearchOpen(', 'elBtnLettersPrev?.addEventListener');
  const inlineWiringSrc = extractSection(
    appJs,
    "elInlineLetterInput?.addEventListener('input'",
    "document.getElementById('btn-keyboard')"
  );
  const previewAddSrc = withWordPreview
    ? extractSection(
      appJs,
      "elBtnPreviewAdd?.addEventListener('click'",
      "elBtnPreviewClear?.addEventListener('click'"
    )
    : '';

  let now = 1000;
  let spokenCalls = [];

  const sandbox = {
    document: doc,
    window: { innerWidth: 390, innerHeight: 690, speechSynthesis: { cancel() {} } },
    Date: { now: () => now },
    DEFAULT_TAB_IDS,
    TOPIC_BOARD_IDS,
    formatLocalizedSentence,
    getLocalizedBoards,
    getLocalizedPredictions,
    getPredictionContextLabel,
    getUiStrings,
    normalizeKey,
    paginateItems,
    searchVocabulary,
    rankLetterWordChips,
    // Minimal predictions stub only if PREDICTION_SEARCH_WORDS references exported items
    STARTER_BOARDS: {},
    FOLLOW_UP_RULES: {},
    COMMON_FOLLOW_UPS: {},
    // State
    prefs: {
      lang: 'en',
      speakLang: 'same',
      speakOnTap,
      cols: 'auto',
      navigationMode: 'scrolling',
      supportLevel,
      peopleList,
      customBoardWords: {},
      customRules: {},
      learnedTransitions: {},
      pinnedTopics: [],
    },
    tokenObjects: [],
    activeTab,
    currentPage: 1,
    searchOpen: false,
    searchQuery: '',
    previewMode,
    selectedPreviewItem: null,
    lastTapKey: '',
    lastTapAt: 0,
    speakPulseTimeout: null,
    // Elements
    elGrid,
    elTabs,
    elModeBadge,
    elSearchBar,
    elSearchWordOptions,
    elBtnSearchClose,
    elBtnNativeKeyboard,
    usesOnScreenKeyboard: () => onScreenKeyboard,
    setTimeout: (fn) => fn(),
    elInlineLetterInput,
    elBtnInlineFilterClear,
    elBtnQuickEditPeople,
    elBtnBackTopics,
    elPaginationBar,
    elBtnPrevPage: null,
    elBtnNextPage: null,
    elLblPrevPage: null,
    elLblNextPage: null,
    elPageIndicator: null,
    elWordPreviewBar: withWordPreview ? elWordPreviewBar : null,
    elBtnPreviewAdd: withWordPreview ? elBtnPreviewAdd : null,
    elBtnPreviewHone: withWordPreview ? elBtnPreviewHone : null,
    elWordPreviewLabel: withWordPreview ? elWordPreviewLabel : null,
    elWordPreviewOptions: withWordPreview ? elWordPreviewOptions : null,
    // Stubs
    isPhoneViewport: () => true,
    resetToFirstPage: () => { sandbox.currentPage = 1; elGrid.scrollTop = 0; },
    applyLanguageAndTheme: () => {},
    renderSentenceBar: () => {},
    renderWordPreview: withWordPreview ? undefined : () => {},
    updateScrollingGridMetrics: () => {},
    renderPinnedTopicsSettings: () => {},
    savePrefs: () => {},
    isTranslationActive: () => false,
    hasMissingOSVoice: () => false,
    hasCachedNeuralVoiceForLang: () => false,
    handleSpeakSentence: () => {},
    speakText: (text, opts) => { spokenCalls.push({ text, opts }); },
    neuralTTS: { stop() {} },
    pulseSpeakButton: () => {},
    clearTimeout: () => {},
  };

  vm.createContext(sandbox);
  // Use a realistic subset representing PREDICTION_SEARCH_WORDS so we test the exact wiring.
  sandbox.PREDICTION_SEARCH_WORDS = ['email', 'everyone', 'everything', 'make', 'maybe', 'ready', 'really', 'restroom'];

  vm.runInContext(
    `${supportLevelSrc}\n${getTokenTextsSrc}\n${colsSrc}\n${pageSizeSrc}\n${tabAndTileSrc}\n${undoClearSrc}\n${finderHelpersSrc}\n${previewSrc}\n${pickerSrc}\n${inlineWiringSrc}\n${previewAddSrc}`,
    sandbox
  );
  if (withWordPreview && !String(sandbox.renderWordPreview).includes('elWordPreviewBar')) {
    throw new Error('Topics Hub preview harness did not install renderWordPreview');
  }

  sandbox.renderAll();

  return {
    sandbox,
    elGrid,
    elTabs,
    elModeBadge,
    elSearchBar,
    elSearchWordOptions,
    elBtnSearchClose,
    elBtnNativeKeyboard,
    elInlineLetterInput,
    elBtnInlineFilterClear,
    elBtnQuickEditPeople,
    elBtnBackTopics,
    elPaginationBar,
    elWordPreviewBar: withWordPreview ? elWordPreviewBar : null,
    bodyClassList,
    spokenCalls,
    type(val) {
      now += 400;
      elInlineLetterInput.value = val;
      elInlineLetterInput.dispatch('input');
    },
    keydown(key) {
      now += 400;
      return elInlineLetterInput.dispatch('keydown', { key });
    },
    tapInlineInput() {
      now += 400;
      elInlineLetterInput.dispatch('pointerdown');
      elInlineLetterInput.focus();
      elInlineLetterInput.click();
    },
    tapLetter(letter) {
      now += 400;
      const btn = elGrid.children.find(b => b.dataset.letter === letter);
      assert.ok(btn, `Expected grid letter ${letter}`);
      btn.click();
    },
    getWordOptionLabels() {
      return elSearchWordOptions.children.map(btn => btn.textContent);
    },
    tapTileAt(index) {
      now += 400;
      const btn = elGrid.children[index];
      assert.ok(btn, `Expected tile at index ${index}`);
      btn.click();
    },
    getTileLabels() {
      return elGrid.children.map(btn => btn.children[0]?.textContent || '');
    },
    getMatchLabels() {
      return Array.from(vm.runInContext('getCurrentTiles()', sandbox)).map(item => item.text);
    },
    getTokenTexts() {
      return Array.from(vm.runInContext('getTokenTexts()', sandbox));
    },
    getActiveTab() {
      return vm.runInContext('activeTab', sandbox);
    },
    getSearchQuery() {
      return vm.runInContext('searchQuery', sandbox);
    },
    getSearchOpen() {
      return vm.runInContext('searchOpen', sandbox);
    },
    clickTab(tabId) {
      now += 400;
      const tabBtn = elTabs.children.find(b => b.dataset.tabId === tabId);
      assert.ok(tabBtn, `Expected tab button ${tabId}`);
      tabBtn.click();
    },
  };
}

describe('index.html inline sentence-bar letter filter DOM contract', () => {
  const sentenceBar = extractSection(indexHtml, '<section class="sentence-bar"', '</section>');

  it('wraps #sentence-display and .inline-filter-wrap inside .sentence-field while preserving #sentence-display button & #sentence-translation', () => {
    assert.match(sentenceBar, /<div class="sentence-field">/);

    const fieldStart = sentenceBar.indexOf('<div class="sentence-field">');
    const displayStart = sentenceBar.indexOf('id="sentence-display"');
    const filterWrapStart = sentenceBar.indexOf('class="inline-filter-wrap"');
    const actionsStart = sentenceBar.indexOf('class="sentence-actions"');

    assert.ok(fieldStart < displayStart, '#sentence-display must be inside .sentence-field');
    assert.ok(displayStart < filterWrapStart, '.inline-filter-wrap must trail #sentence-display');
    assert.ok(filterWrapStart < actionsStart, '.inline-filter-wrap must precede .sentence-actions');

    const sentenceDisplay = extractSection(sentenceBar, 'id="sentence-display"', '</button>');
    assert.match(sentenceDisplay, /id="sentence-content"/);
    assert.match(sentenceDisplay, /id="sentence-translation"[^>]*\bhidden\b/);
    assert.match(sentenceDisplay, /id="sentence-translation-badge"/);
    assert.match(sentenceDisplay, /id="sentence-translation-text"/);
    assert.match(sentenceDisplay, /id="sentence-untranslated-note"[^>]*\bhidden\b/);
  });

  it('configures #inline-letter-input and hidden #btn-inline-filter-clear with accessible attributes', () => {
    const inputMatch = sentenceBar.match(/<input[^>]*id="inline-letter-input"[^>]*>/);
    assert.ok(inputMatch, 'Missing #inline-letter-input');
    const inputTag = inputMatch[0];
    assert.match(inputTag, /type="search"/);
    assert.match(inputTag, /placeholder="Type letter…"/);
    assert.match(inputTag, /autocomplete="off"/);
    assert.match(inputTag, /autocorrect="off"/);
    assert.match(inputTag, /spellcheck="false"/);
    assert.match(inputTag, /aria-label="Type a letter to filter words"/);

    const clearMatch = sentenceBar.match(/<button[^>]*id="btn-inline-filter-clear"[^>]*>([\s\S]*?)<\/button>/);
    assert.ok(clearMatch, 'Missing #btn-inline-filter-clear');
    assert.match(clearMatch[0], /\bhidden\b/);
    assert.match(clearMatch[0], /aria-label="Clear letter filter"/);
    assert.equal(clearMatch[1].trim(), '✕');
  });
});

describe('styles.css inline letter filter rules (Classic, Night, RTL, compact row)', () => {
  it('defines .sentence-field compact single-row layout with min-height: 44px and theme-safe colors', () => {
    const fieldBlock = extractSection(stylesCss, '.sentence-field {', '}');
    assert.match(fieldBlock, /display:\s*flex/);
    assert.match(fieldBlock, /flex-wrap:\s*nowrap/);

    const wrapBlock = extractSection(stylesCss, '.inline-filter-wrap {', '}');
    assert.match(wrapBlock, /min-height:\s*44px/);
    assert.match(wrapBlock, /var\(--surface\)/);
    assert.match(wrapBlock, /var\(--text\)/);

    const inputBlock = extractSection(stylesCss, '.inline-letter-input {', '}');
    assert.match(inputBlock, /min-height:\s*44px/);
    assert.match(inputBlock, /color:\s*var\(--text\)/);

    assert.match(stylesCss, /body\.is-filtering \.inline-filter-wrap/);
    assert.match(stylesCss, /body\.theme-night\.is-filtering \.inline-letter-input::placeholder/);
    assert.match(stylesCss, /html\[dir="rtl"\] \.sentence-field/);
    assert.match(stylesCss, /html\[dir="rtl"\] \.inline-letter-input/);
    assert.match(stylesCss, /body\.is-filtering \.tile-grid:not\(\.is-topics-hub\)/);
  });

  it('keeps the idle phone inline filter compact (>= 44px) and expands only on focus/filtering while the sentence wraps', () => {
    const phoneSection = extractSection(stylesCss, '@media (max-width: 720px) {', '/* ── Short Phone Viewport');

    const idleBlock = extractSection(phoneSection, '.inline-filter-wrap {', '}');
    const idleFlex = idleBlock.match(/flex:\s*0\s+0\s+(\d+)px/);
    assert.ok(idleFlex, 'Expected an idle fixed flex basis for .inline-filter-wrap on phones');
    const idleWidth = Number(idleFlex[1]);
    assert.ok(idleWidth >= 44 && idleWidth <= 80, `Idle inline filter should be compact and >=44px, got ${idleWidth}px`);
    const idleMinWidth = idleBlock.match(/min-width:\s*(\d+)px/);
    assert.ok(idleMinWidth && Number(idleMinWidth[1]) >= 44, 'Idle .inline-filter-wrap must keep a >=44px touch target');
    assert.match(idleBlock, /min-height:\s*44px/);

    const expandedBlock = extractSection(phoneSection, '.inline-filter-wrap:focus-within,', '}');
    assert.match(expandedBlock, /body\.is-filtering \.inline-filter-wrap/);
    assert.match(expandedBlock, /flex:\s*0\s+0\s+clamp\(132px,\s*36vw,\s*152px\)/);

    const phoneInputBlock = extractSection(phoneSection, '.inline-letter-input {', '}');
    assert.match(phoneInputBlock, /min-height:\s*44px/);

    const phoneSentenceBlock = extractSection(phoneSection, '.sentence-display {', '}');
    assert.match(phoneSentenceBlock, /overflow-x:\s*hidden/);
    assert.match(phoneSentenceBlock, /overflow-y:\s*auto/);

    const phoneSentenceTextBlock = extractSection(phoneSection, '\n  .sentence-text {', '}');
    assert.match(phoneSentenceTextBlock, /white-space:\s*normal/);
    assert.match(phoneSentenceTextBlock, /overflow-wrap:\s*anywhere/);
  });
});

describe('app.js inline letter filter behavioral tests', () => {
  it('shows everyday words instead of strangers\' names in the first page when typing "e"', () => {
    const h = loadInlineFilterHarness();
    h.type('e');
    const labels = h.getMatchLabels();
    const pageSize = vm.runInContext('getPageSize()', h.sandbox);
    const firstPage = labels.slice(0, pageSize);
    assert.ok(firstPage.length > 0, 'Expected matches for "e"');
    assert.ok(
      firstPage.some(l => COMMON_WORDS.includes(l)),
      `Expected an everyday word in the first page, got ${firstPage.join(', ')}`
    );
    assert.ok(
      firstPage.every(l => !COMMON_FIRST_NAMES.includes(l)),
      `Common first names should not crowd the first page, got ${firstPage.join(', ')}`
    );
    assert.deepEqual(h.getTileLabels(), [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], 'the open picker shows letters, not names');
  });

  it('keeps searchVocabulary() matches for e, ma, and re while #tile-grid shows A–Z', () => {
    const h = loadInlineFilterHarness();

    assert.equal(h.bodyClassList.contains('is-filtering'), false);
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.equal(h.elSearchBar.hidden, true);

    for (const q of ['e', 'ma', 're']) {
      h.type(q);
      assert.equal(h.getSearchOpen(), true, `A–Z picker must be open while typing "${q}"`);
      assert.equal(h.elSearchBar.hidden, false);
      assert.equal(h.bodyClassList.contains('is-filtering'), true);
      assert.equal(h.elBtnInlineFilterClear.hidden, false);
      assert.equal(h.elModeBadge.textContent, `Find: "${q}"`);
      assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true);
      assert.deepEqual(h.getTileLabels(), [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']);
      assert.equal(h.elPaginationBar.hidden, true, 'word-result pagination stays hidden while the alphabet is up');
      assert.ok(h.elGrid.children.every(btn => btn.classList.contains('grid-letter-btn') && !btn.classList.contains('word-tile')));

      const labels = h.getMatchLabels();
      assert.ok(labels.length > 0, `Expected matching words for "${q}"`);
      assert.ok(
        labels.some(l => l.toLowerCase().startsWith(q.toLowerCase())),
        `Expected matches starting with "${q}", got ${labels.slice(0, 6).join(', ')}`
      );
      if (q === 'e') {
        assert.ok(labels.some(l => l.toLowerCase() === 'email' || l.toLowerCase() === 'eat' || l.toLowerCase() === 'everyone'));
      } else if (q === 'ma') {
        assert.ok(labels.some(l => l.toLowerCase() === 'make'));
      } else if (q === 're') {
        assert.ok(labels.some(l => l.toLowerCase() === 'ready' || l.toLowerCase() === 'rebecca'));
      }
    }
  });

  it('appends a matching word in 1 tap, clears the inline filter, and returns to next-word predictions', () => {
    const h = loadInlineFilterHarness();

    h.type('ma');
    assert.deepEqual(h.getTileLabels(), [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']);
    const matches = h.sandbox.getCurrentTiles();
    const make = matches.find(item => item.text.toLowerCase() === 'make');
    assert.ok(make, `Expected "make" in results: ${matches.slice(0, 10).map(item => item.text).join(', ')}`);

    h.sandbox.handleTileTap(make);

    assert.deepEqual(h.getTokenTexts(), [make.text]);
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), false);
    assert.ok(h.elGrid.children.every(btn => btn.classList.contains('word-tile')));
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.equal(h.bodyClassList.contains('is-filtering'), false);
    assert.equal(h.getActiveTab(), 'next');
    assert.ok(h.elModeBadge.textContent.startsWith('After '));
  });

  it('adds the top match on Enter when filtering and ignores Enter when empty', () => {
    const h = loadInlineFilterHarness();

    // Empty Enter does nothing
    h.keydown('Enter');
    assert.deepEqual(h.getTokenTexts(), []);

    // Non-empty Enter picks top match
    h.type('re');
    const topLabel = h.getMatchLabels()[0];
    assert.ok(topLabel, 'Expected a top match for "re"');
    const { prevented } = h.keydown('Enter');
    assert.equal(prevented, true);
    assert.deepEqual(h.getTokenTexts(), [topLabel]);
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.equal(h.getActiveTab(), 'next');
  });

  it('adds the top match on Enter with Preview off at Full support and clears the filter', () => {
    const h = loadInlineFilterHarness({ supportLevel: 'full', previewMode: false, withWordPreview: true });
    h.type('e');
    const topLabel = h.getMatchLabels()[0];
    assert.ok(topLabel, 'Expected a top match for "e"');
    assert.equal(h.sandbox.shouldHighlightBeforeAdd({ text: topLabel, role: 'next' }), false);

    const { prevented } = h.keydown('Enter');
    assert.equal(prevented, true);
    assert.deepEqual(h.getTokenTexts(), [topLabel]);
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.equal(h.bodyClassList.contains('is-filtering'), false);
    assert.equal(h.elWordPreviewBar.hidden, true);
    assert.equal(h.getActiveTab(), 'next');
  });

  it('Enter with Preview on highlights the top match without adding, and a second Enter adds it', () => {
    const h = loadInlineFilterHarness({ supportLevel: 'full', previewMode: true, withWordPreview: true });
    h.type('ma');
    const topLabel = h.getMatchLabels()[0];
    assert.ok(topLabel, 'Expected a top match for "ma"');
    assert.equal(h.sandbox.shouldHighlightBeforeAdd({ text: topLabel, role: 'next' }), true);
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true);

    h.keydown('Enter');
    assert.deepEqual(h.getTokenTexts(), [], 'Preview ON must not append on the first Enter');
    assert.equal(h.getSearchQuery(), 'ma');
    assert.equal(h.elInlineLetterInput.value, 'ma');
    assert.equal(h.elWordPreviewBar.hidden, false);
    assert.equal(h.bodyClassList.contains('has-word-preview'), true);
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true, 'alphabet stays up while Preview confirms');
    assert.equal(h.elGrid.children.some(btn => btn.classList.contains('is-selected')), false);
    assert.equal(h.elSearchWordOptions.children[0].getAttribute('aria-pressed'), 'true');
    assert.match(h.sandbox.elBtnPreviewAdd.textContent, new RegExp(topLabel, 'i'));

    h.keydown('Enter');
    assert.deepEqual(h.getTokenTexts(), [topLabel], 'Second Enter confirms the highlighted word');
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.equal(h.bodyClassList.contains('is-filtering'), false);
    assert.equal(h.elWordPreviewBar.hidden, true);
    assert.equal(h.bodyClassList.contains('has-word-preview'), false);
    assert.equal(h.getActiveTab(), 'next');
  });

  it('does not corrupt tokenObjects when pressing Backspace on an empty inline filter', () => {
    const h = loadInlineFilterHarness();
    h.type('ma');
    h.keydown('Enter');
    const before = h.getTokenTexts();
    assert.equal(before.length, 1);

    h.elInlineLetterInput.value = '';
    h.keydown('Backspace');
    assert.deepEqual(h.getTokenTexts(), before);
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.getActiveTab(), 'next');
  });

  it('clears the filter and returns to activeTab on Escape, clear button, tab click, Undo, and Clear', () => {
    const h = loadInlineFilterHarness({ activeTab: 'questions' });

    // Escape
    h.type('e');
    assert.equal(h.bodyClassList.contains('is-filtering'), true);
    h.keydown('Escape');
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.equal(h.bodyClassList.contains('is-filtering'), false);
    assert.equal(h.getSearchOpen(), false);
    assert.equal(h.elSearchBar.hidden, true);
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), false);
    assert.equal(h.elGrid.getAttribute('aria-label'), 'Word choices');
    assert.ok(h.elGrid.children.every(btn => btn.classList.contains('word-tile')));
    assert.equal(h.getActiveTab(), 'questions');

    // Clear button (✕)
    h.type('ma');
    assert.equal(h.elBtnInlineFilterClear.hidden, false);
    h.elBtnInlineFilterClear.click();
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.equal(h.getSearchOpen(), true, '✕ clears the letters; ✕ Done closes the picker');
    h.elBtnSearchClose.click();
    assert.equal(h.getSearchOpen(), false);
    assert.equal(h.bodyClassList.contains('is-filtering'), false);
    assert.equal(h.elSearchBar.hidden, true);
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), false);
    assert.equal(h.elGrid.getAttribute('aria-label'), 'Word choices');
    assert.ok(h.elGrid.children.every(btn => btn.classList.contains('word-tile')));
    assert.equal(h.getActiveTab(), 'questions');

    // Tab click resets filter
    h.type('re');
    h.clickTab('urgent');
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.equal(h.getSearchOpen(), false);
    assert.equal(h.elSearchBar.hidden, true);
    assert.equal(h.bodyClassList.contains('is-filtering'), false);
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), false);
    assert.ok(h.elGrid.children.every(btn => btn.classList.contains('word-tile')));
    assert.equal(h.getActiveTab(), 'urgent');

    // Undo deletes one typed letter first (preserving sentence tokens), then pops the sentence token once empty
    h.type('ma');
    h.keydown('Enter');
    const addedTokens = h.getTokenTexts();
    assert.equal(addedTokens.length, 1);
    h.type('e');
    h.sandbox.handleUndo();
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.deepEqual(h.getTokenTexts(), addedTokens, 'First Undo removes only the typed letter, not the sentence word');
    h.sandbox.handleUndo();
    assert.deepEqual(h.getTokenTexts(), [], 'Next Undo pops the sentence word once the spelled word is empty');

    // Clear resets filter
    h.type('re');
    h.keydown('Enter');
    h.type('ma');
    h.sandbox.handleClear();
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.deepEqual(h.getTokenTexts(), []);
  });

  it('clears active tab highlight and hides/restores #btn-quick-edit-people on input and Done', () => {
    const h = loadInlineFilterHarness({ activeTab: 'people' });

    // Initial state on People tab
    assert.equal(h.elBtnQuickEditPeople.hidden, false);
    const activeBefore = h.elTabs.children.filter(b => b.classList.contains('is-active'));
    assert.equal(activeBefore.length, 1);
    assert.equal(activeBefore[0].dataset.tabId, 'people');
    assert.equal(activeBefore[0].getAttribute('aria-selected'), 'true');

    // Typing a letter hides Quick Edit People and clears active tab highlight
    h.type('e');
    assert.equal(h.elBtnQuickEditPeople.hidden, true);
    assert.equal(h.elTabs.children.filter(b => b.classList.contains('is-active')).length, 0);
    assert.equal(h.elTabs.children.filter(b => b.getAttribute('aria-selected') === 'true').length, 0);

    // Closing the picker restores Quick Edit People and People tab highlight
    h.elBtnSearchClose.click();
    assert.equal(h.elBtnQuickEditPeople.hidden, false);
    const activeAfter = h.elTabs.children.filter(b => b.classList.contains('is-active'));
    assert.equal(activeAfter.length, 1);
    assert.equal(activeAfter[0].dataset.tabId, 'people');
    assert.equal(activeAfter[0].getAttribute('aria-selected'), 'true');
  });

  it('clears active tab highlight and hides/restores #btn-back-topics on a Topic board across input and Done', () => {
    const topicId = TOPIC_BOARD_IDS[0];
    const h = loadInlineFilterHarness({ activeTab: topicId, supportLevel: 'full' });

    // Initial state on Topic board (unpinned -> Topics tab active)
    assert.equal(h.elBtnBackTopics.hidden, false);
    const activeBefore = h.elTabs.children.filter(b => b.classList.contains('is-active'));
    assert.equal(activeBefore.length, 1);
    assert.equal(activeBefore[0].dataset.tabId, 'topics');
    assert.equal(activeBefore[0].getAttribute('aria-selected'), 'true');

    // Typing a letter hides Back to Topics and clears active tab highlight
    h.type('e');
    assert.equal(h.elBtnBackTopics.hidden, true);
    assert.equal(h.elTabs.children.filter(b => b.classList.contains('is-active')).length, 0);
    assert.equal(h.elTabs.children.filter(b => b.getAttribute('aria-selected') === 'true').length, 0);

    // Closing the picker restores Back to Topics and Topics tab highlight
    h.elBtnSearchClose.click();
    assert.equal(h.elBtnBackTopics.hidden, false);
    const activeAfter = h.elTabs.children.filter(b => b.classList.contains('is-active'));
    assert.equal(activeAfter.length, 1);
    assert.equal(activeAfter[0].dataset.tabId, 'topics');
    assert.equal(activeAfter[0].getAttribute('aria-selected'), 'true');
  });

  it('on Topics Hub, Preview mode opens the preview bar for an inline match, and Done clears body.is-filtering', () => {
    const h = loadInlineFilterHarness({
      activeTab: 'topics',
      supportLevel: 'full',
      previewMode: true,
      withWordPreview: true,
    });

    assert.equal(h.elGrid.classList.contains('is-topics-hub'), true);
    assert.equal(h.elGrid.dataset.view, 'topics-hub');
    assert.equal(h.bodyClassList.contains('is-filtering'), false);
    assert.equal(h.elWordPreviewBar.hidden, true);
    assert.equal(h.bodyClassList.contains('has-word-preview'), false);
    assert.equal(h.elSearchBar.hidden, true);

    h.type('e');
    assert.equal(h.getSearchOpen(), true);
    assert.equal(h.elSearchBar.hidden, false);
    assert.equal(h.bodyClassList.contains('is-filtering'), true);
    assert.equal(h.elBtnInlineFilterClear.hidden, false);
    assert.equal(h.elGrid.classList.contains('is-topics-hub'), false);
    assert.equal(h.elWordPreviewBar.hidden, true, 'typing alone must not open the preview bar');

    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true);
    assert.deepEqual(h.getTileLabels(), [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']);
    const match = h.sandbox.getCurrentTiles().find(item => item.role !== 'urgent');
    assert.ok(match, `Expected a non-urgent e-word, got ${h.getMatchLabels().slice(0, 8).join(', ')}`);

    h.sandbox.handleTilePress(match);

    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true, 'Preview keeps the alphabet up');
    assert.equal(h.elGrid.children.some(btn => btn.classList.contains('word-tile')), false);
    assert.deepEqual(h.getTokenTexts(), [], 'Preview ON must not append the word on the first tap');
    assert.equal(h.getSearchQuery(), 'e');
    assert.equal(h.elWordPreviewBar.hidden, false, '#word-preview-bar must open so the word can be confirmed');
    assert.equal(h.bodyClassList.contains('has-word-preview'), true);
    assert.equal(h.elSearchBar.hidden, false);

    h.elBtnSearchClose.click();
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.equal(h.bodyClassList.contains('is-filtering'), false);
    assert.equal(h.elGrid.classList.contains('is-topics-hub'), true);
    assert.equal(h.elGrid.dataset.view, 'topics-hub');
    assert.equal(h.elWordPreviewBar.hidden, true);
    assert.equal(h.bodyClassList.contains('has-word-preview'), false);

    h.elInlineLetterInput.blur();
    assert.equal(h.elInlineLetterInput.blurred, true);
    assert.equal(h.bodyClassList.contains('is-filtering'), false);
  });

  it('A–Z chooser adds a match in 1 tap by default and opens #word-preview-bar only when Preview is on', () => {
    const instant = loadInlineFilterHarness({ supportLevel: 'full', previewMode: false });
    instant.sandbox.searchOpen = true;
    instant.elSearchBar.hidden = false;
    instant.bodyClassList.add('is-searching');
    instant.type('ma');
    assert.equal(instant.getSearchOpen(), true);
    assert.equal(instant.elInlineLetterInput.value, 'ma');
    assert.equal(instant.elGrid.classList.contains('is-letter-alphabet'), true);
    assert.equal(instant.sandbox.shouldHighlightBeforeAdd({ text: 'make', role: 'next' }), false);

    const make = instant.sandbox.getCurrentTiles().find(item => item.text.toLowerCase() === 'make');
    assert.ok(make, `Expected "make" in A–Z results: ${instant.getMatchLabels().slice(0, 8).join(', ')}`);
    const added = make.text;
    instant.sandbox.handleTileTap(make);

    assert.deepEqual(instant.getTokenTexts(), [added]);
    assert.equal(instant.getSearchQuery(), '');
    assert.equal(instant.getSearchOpen(), false);
    assert.equal(instant.elSearchBar.hidden, true);
    assert.equal(instant.elInlineLetterInput.value, '');
    assert.equal(instant.elBtnInlineFilterClear.hidden, true);
    assert.equal(instant.bodyClassList.contains('is-filtering'), false);
    assert.equal(instant.getActiveTab(), 'next');

    const preview = loadInlineFilterHarness({
      supportLevel: 'full',
      previewMode: true,
      withWordPreview: true,
    });
    preview.sandbox.searchOpen = true;
    preview.elSearchBar.hidden = false;
    preview.type('ma');
    const previewMake = preview.sandbox.getCurrentTiles().find(item => item.text.toLowerCase() === 'make');
    assert.ok(previewMake);
    assert.equal(preview.sandbox.shouldHighlightBeforeAdd({ text: 'make', role: 'next' }), true);
    preview.sandbox.handleTilePress(previewMake);

    assert.deepEqual(preview.getTokenTexts(), [], 'Preview ON must not append on the first A–Z confirm');
    assert.equal(preview.getSearchQuery(), 'ma');
    assert.equal(preview.elWordPreviewBar.hidden, false);
    assert.equal(preview.bodyClassList.contains('has-word-preview'), true);
    assert.equal(preview.elSearchBar.hidden, false, 'chooser stays open while confirming Preview');
    assert.equal(preview.elGrid.classList.contains('is-letter-alphabet'), true);
    assert.equal(preview.elGrid.children.some(btn => btn.classList.contains('is-selected')), false);
  });
});

describe('Tapping "Type letter…" opens the big A–Z picker', () => {
  for (const supportLevel of ['standard', 'full']) {
    it(`${supportLevel}: tap box -> A–Z grid -> E filters -> Enter adds the top match and closes the picker`, () => {
      const h = loadInlineFilterHarness({ supportLevel });
      assert.equal(h.elSearchBar.hidden, true);

      h.tapInlineInput();
      assert.equal(h.getSearchOpen(), true);
      assert.equal(h.elSearchBar.hidden, false);
      assert.ok(h.getWordOptionLabels().includes('email'), 'empty filter shows starter suggestions');
      assert.ok(h.elSearchWordOptions.children.every(btn => btn.classList.contains('search-word-option')));
      assert.equal(h.elSearchWordOptions.children.some(btn => btn.dataset.letter), false);
      assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true);
      assert.deepEqual(h.getTileLabels(), [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']);
      assert.equal(h.elInlineLetterInput.getAttribute('inputmode'), 'none');

      h.tapLetter('E');
      assert.equal(h.elInlineLetterInput.value, 'e');
      assert.deepEqual(h.getTileLabels(), [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']);
      const top = h.getMatchLabels()[0];
      assert.ok(top && top.toLowerCase().startsWith('e'), top);

      h.keydown('Enter');
      assert.deepEqual(h.getTokenTexts(), [top]);
      assert.equal(h.getSearchOpen(), false);
      assert.equal(h.elSearchBar.hidden, true);
      assert.equal(h.elInlineLetterInput.value, '');
      assert.equal(h.getActiveTab(), 'next');
      assert.equal(h.bodyClassList.contains('is-searching'), false);
    });
  }

  it('✕ Done closes the picker and clears the letter filter', () => {
    const h = loadInlineFilterHarness();
    h.tapInlineInput();
    h.tapLetter('M');
    h.tapLetter('A');
    assert.equal(h.elInlineLetterInput.value, 'ma');
    h.elBtnSearchClose.click();
    assert.equal(h.getSearchOpen(), false);
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.bodyClassList.contains('is-filtering'), false);
  });

  it('desktop typing filters live with no ⌨ step, and typing after Enter reopens the picker', () => {
    const h = loadInlineFilterHarness({ onScreenKeyboard: false });
    assert.equal(h.elBtnNativeKeyboard.hidden, true);
    assert.equal(h.elInlineLetterInput.getAttribute('inputmode'), 'search');
    h.tapInlineInput();
    h.type('m');
    assert.equal(h.getSearchOpen(), true);
    assert.deepEqual(h.getTileLabels(), [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']);
    assert.ok(h.getMatchLabels().every(l => l.toLowerCase().startsWith('m')));
    h.keydown('Enter');
    assert.equal(h.getTokenTexts().length, 1);
    assert.equal(h.getSearchOpen(), false);
    h.type('e');
    assert.equal(h.getSearchOpen(), true);
    assert.equal(h.elInlineLetterInput.value, 'e', 'opening the picker must not drop the typed letter');
  });

  it('⌨ opts in to the native keyboard and resets to inputmode=none when the picker closes', () => {
    const h = loadInlineFilterHarness();
    assert.equal(h.elBtnNativeKeyboard.hidden, false);
    h.tapInlineInput();
    h.elInlineLetterInput.focused = false;
    h.elBtnNativeKeyboard.click();
    assert.equal(h.elInlineLetterInput.getAttribute('inputmode'), 'search');
    assert.equal(h.elInlineLetterInput.focused, true);
    assert.equal(h.elBtnNativeKeyboard.getAttribute('aria-pressed'), 'true');
    h.type('e');
    h.keydown('Enter');
    assert.equal(h.elInlineLetterInput.getAttribute('inputmode'), 'none');
    assert.equal(h.elBtnNativeKeyboard.getAttribute('aria-pressed'), 'false');
  });

  it('stays closed in Essential', () => {
    const h = loadInlineFilterHarness({ supportLevel: 'essential' });
    h.tapInlineInput();
    h.elInlineLetterInput.value = 'ma';
    h.elInlineLetterInput.dispatch('input');
    assert.equal(h.getSearchOpen(), false);
    assert.equal(h.elSearchBar.hidden, true);
    assert.equal(h.getSearchQuery(), '');
    assert.deepEqual(h.getWordOptionLabels(), []);
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), false);
    assert.ok(h.elGrid.children.every(btn => btn.classList.contains('word-tile')));
    assert.equal(h.elGrid.children.some(btn => btn.classList.contains('grid-letter-btn')), false);
  });

  it('has one letter box: the picker sits between the sentence bar and the tabs with no second input', () => {
    assert.doesNotMatch(indexHtml, /word-search-input/);
    assert.doesNotMatch(appJs, /word-search-input|elSearchInput/);
    const picker = extractSection(indexHtml, '<section class="search-bar"', '</section>');
    assert.doesNotMatch(picker, /<input/);
    assert.doesNotMatch(picker, /id="btn-search-back"/);
    for (const id of ['search-word-options', 'btn-letters-prev', 'btn-letters-next', 'btn-native-keyboard', 'btn-search-close']) {
      assert.ok(picker.includes(`id="${id}"`), `Missing #${id}`);
    }
    assert.doesNotMatch(picker, /id="search-letter-groups"|id="search-letters"|letter-group-btn|search-letter-btn|A–I|J–R|S–Z/);
    assert.match(indexHtml, /id="btn-inline-filter-clear"/);
    assert.ok(indexHtml.indexOf('class="sentence-bar"') < indexHtml.indexOf('id="search-bar"'));
    assert.ok(indexHtml.indexOf('id="search-bar"') < indexHtml.indexOf('id="nav-strip"'));
    assert.doesNotMatch(stylesCss, /body\[data-support-level="standard"\] #search-bar/);
    assert.match(stylesCss, /body\[data-support-level="essential"\] #search-bar/);
    assert.doesNotMatch(stylesCss, /\.search-letter-groups|\.letter-group-btn|\.search-letter-btn|\.search-letter-strip|#search-letters/);
    assert.doesNotMatch(appJs, /function scrollLetterStripTo|function updateActiveLetterGroup|elSearchLetters|elSearchLetterGroups/);
    assert.doesNotMatch(stylesCss, /\.search-word-strip \{\s*display:\s*none/);
    assert.doesNotMatch(stylesCss, /\.letter-scroll-btn \{\s*display:\s*none/);
    assert.match(stylesCss, /\.preview-opt-btn,\s*\.search-word-option \{/);
  });
});

describe('shared 1-tap searchQuery', () => {
  it('letter taps write the same searchQuery as #inline-letter-input, and tiles add in 1 tap unless Preview', () => {
    const letterTap = extractSection(appJs, 'function createGridLetterButton(', 'function renderGridLetterAlphabet()');
    assert.match(letterTap, /onSearchQueryInput\(String\(searchQuery \|\| ''\) \+ ch\.toLowerCase\(\)\)/);

    const inlineKeydown = extractSection(
      appJs,
      "elInlineLetterInput?.addEventListener('keydown'",
      "elBtnInlineFilterClear?.addEventListener('click'"
    );
    assert.match(inlineKeydown, /handleFilterEnter\(\)/);
    assert.doesNotMatch(inlineKeydown, /handleTileTap\(first\)/);

    const inlineInput = extractSection(
      appJs,
      "elInlineLetterInput?.addEventListener('input'",
      "elInlineLetterInput?.addEventListener('keydown'"
    );
    assert.match(inlineInput, /onSearchQueryInput\(elInlineLetterInput\.value \|\| ''\)/);

    const sync = extractSection(appJs, 'function syncSearchInputs()', 'function clearSearchQueryAndInputs()');
    assert.match(sync, /elInlineLetterInput\.value = value/);

    const onInput = extractSection(appJs, 'function onSearchQueryInput(', 'function handleTileTap(');
    assert.match(onInput, /searchQuery = String\(nextValue/);
    assert.match(onInput, /syncSearchInputs\(\)/);

    const highlight = extractSection(appJs, 'function shouldHighlightBeforeAdd(item)', 'function handleTilePress(');
    assert.match(highlight, /return Boolean\(previewMode\)/);
    assert.doesNotMatch(highlight, /searchOpen\s*\|\|\s*previewMode/);

    const press = extractSection(appJs, 'function handleTilePress(item)', 'function renderWordPreview(');
    assert.match(press, /if \(!shouldHighlightBeforeAdd\(item\)\) \{\s*handleTileTap\(item\);/);

    const shared = loadInlineFilterHarness({ supportLevel: 'full', previewMode: false, withWordPreview: true });
    shared.sandbox.onSearchQueryInput('e');
    assert.equal(shared.getSearchQuery(), 'e');
    assert.equal(shared.elInlineLetterInput.value, 'e');
    assert.equal(shared.elBtnInlineFilterClear.hidden, false);
    assert.equal(shared.sandbox.shouldHighlightBeforeAdd({ text: 'eat', role: 'next' }), false);
    assert.equal(shared.elWordPreviewBar.hidden, true);
    assert.equal(shared.elSearchBar.hidden, true);

    const eatIdx = shared.getTileLabels().findIndex(l => l.toLowerCase() === 'eat' || l.toLowerCase() === 'email' || l.toLowerCase() === 'everyone');
    assert.ok(eatIdx !== -1, `Expected an e-word tile, got ${shared.getTileLabels().slice(0, 8).join(', ')}`);
    const added = shared.getTileLabels()[eatIdx];
    shared.tapTileAt(eatIdx);
    assert.deepEqual(shared.getTokenTexts(), [added]);
    assert.equal(shared.getSearchQuery(), '');
    assert.equal(shared.elInlineLetterInput.value, '');
    assert.equal(shared.elWordPreviewBar.hidden, true);

    const preview = loadInlineFilterHarness({ supportLevel: 'full', previewMode: true, withWordPreview: true });
    preview.sandbox.onSearchQueryInput('ma');
    assert.equal(preview.elInlineLetterInput.value, 'ma');
    assert.equal(preview.sandbox.shouldHighlightBeforeAdd({ text: 'make', role: 'next' }), true);
    const makeIdx = preview.getTileLabels().findIndex(l => l.toLowerCase() === 'make');
    assert.ok(makeIdx !== -1);
    preview.tapTileAt(makeIdx);
    assert.deepEqual(preview.getTokenTexts(), []);
    assert.equal(preview.getSearchQuery(), 'ma');
    assert.equal(preview.elWordPreviewBar.hidden, false);
    assert.equal(preview.bodyClassList.contains('has-word-preview'), true);
  });
});

describe('type-a-letter alphabet in #tile-grid', () => {
  const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

  it('declares A–Z order on #tile-grid and renders that order as letter buttons', () => {
    const gridTag = indexHtml.match(/<main[^>]*id="tile-grid"[^>]*>/);
    assert.ok(gridTag, 'Missing #tile-grid');
    assert.match(gridTag[0], /data-letter-alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ"/);
    assert.match(appJs, /function gridLetterOrder\(\)/);
    assert.match(appJs, /getAttribute\('data-letter-alphabet'\)/);
    assert.match(appJs, /className = 'grid-letter-btn'/);
    assert.match(appJs, /setAttribute\('aria-label', `Letter \$\{ch\}`\)/);
    assert.match(appJs, /className = 'grid-letter-label'/);
    assert.match(appJs, /is-letter-alphabet/);
    assert.doesNotMatch(
      extractSection(appJs, 'function createGridLetterButton(', 'function renderGridLetterAlphabet()'),
      /word-tile/
    );

    const h = loadInlineFilterHarness();
    h.elGrid.setAttribute('data-letter-alphabet', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    h.tapInlineInput();
    assert.equal(h.elGrid.getAttribute('aria-label'), 'Letters A to Z');
    assert.equal(h.elGrid.dataset.view, 'letters');
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true);
    assert.equal(h.elGrid.children.length, 26);
    assert.deepEqual(h.elGrid.children.map(btn => btn.dataset.letter), LETTERS);
    assert.deepEqual(h.getTileLabels(), LETTERS);
    assert.ok(h.elGrid.children.every((btn, i) => {
      return btn.classList.contains('grid-letter-btn')
        && !btn.classList.contains('word-tile')
        && btn.getAttribute('aria-label') === `Letter ${LETTERS[i]}`
        && btn.children[0].classList.contains('grid-letter-label')
        && btn.children[0].textContent === LETTERS[i];
    }));
  });

  it('sizes letter keys at 2× the old strip letters, wraps them, and does not stretch to word-tile size', () => {
    assert.doesNotMatch(stylesCss, /\.search-letter-btn\b/);
    assert.match(stylesCss, /56×54 → 112×108/);

    const letterCss = extractSection(stylesCss, '/* letter-alphabet-grid */', '/* letter-alphabet-grid-end */');
    const btn = extractSection(letterCss, '.grid-letter-btn {', '}');
    assert.equal(Number(btn.match(/min-width:\s*(\d+)px/)[1]), 112);
    assert.equal(Number(btn.match(/min-height:\s*(\d+)px/)[1]), 108);
    assert.match(btn, /width:\s*112px/);
    assert.match(btn, /height:\s*108px/);
    assert.match(btn, /max-width:\s*112px/);
    assert.match(btn, /max-height:\s*108px/);
    assert.match(btn, /font-size:\s*46px/);
    assert.doesNotMatch(btn, /word-tile|1fr/);

    assert.match(letterCss, /\.tile-grid\.is-letter-alphabet/);
    assert.match(letterCss, /\.tile-grid\.is-paging\.is-letter-alphabet/);
    assert.match(letterCss, /\.tile-grid\.is-scrolling\.is-letter-alphabet/);
    assert.match(letterCss, /\.tile-grid\.is-scrolling\.is-letter-alphabet\[data-scroll-fit="scroll"\]/);
    assert.match(letterCss, /\.tile-grid\.is-scrolling\.is-letter-alphabet\[data-scroll-fit="stretch"\]/);
    assert.match(letterCss, /grid-template-columns:\s*repeat\(auto-fill,\s*112px\)\s*!important/);
    assert.match(letterCss, /grid-template-rows:\s*none\s*!important/);
    assert.match(letterCss, /grid-auto-rows:\s*108px\s*!important/);
    assert.match(letterCss, /align-content:\s*start\s*!important/);
    assert.match(letterCss, /overflow-y:\s*auto\s*!important/);
    assert.match(letterCss, /-webkit-overflow-scrolling:\s*touch/);
    assert.match(letterCss, /touch-action:\s*pan-y/);
    assert.doesNotMatch(letterCss, /minmax\(0,\s*1fr\)|minmax\(var\(--scroll-row-height/);
    assert.doesNotMatch(letterCss, /overflow-y:\s*hidden/);
    assert.doesNotMatch(letterCss, /@media/);
    assert.match(letterCss, /body\.is-searching #pagination-bar/);
    assert.match(letterCss, /\.tile-grid\.is-letter-alphabet \+ #pagination-bar/);
    assert.match(letterCss, /display:\s*none\s*!important/);
  });

  it('appends a tapped letter, hides word pagination in scrolling and paging, and restores the word grid on Done', () => {
    const scrolling = loadInlineFilterHarness({ activeTab: 'starters' });
    scrolling.sandbox.prefs.navigationMode = 'scrolling';
    scrolling.elGrid.classList.add('is-scrolling');
    scrolling.sandbox.renderAll();
    scrolling.tapInlineInput();
    assert.equal(scrolling.elGrid.classList.contains('is-letter-alphabet'), true);
    assert.equal(scrolling.elGrid.classList.contains('is-scrolling'), true);
    assert.equal(scrolling.elPaginationBar.hidden, true);
    assert.deepEqual(scrolling.getTileLabels(), LETTERS);

    scrolling.elGrid.children.find(btn => btn.dataset.letter === 'M').click();
    assert.equal(scrolling.getSearchQuery(), 'm');
    assert.equal(scrolling.elInlineLetterInput.value, 'm');
    assert.deepEqual(scrolling.getTokenTexts(), []);
    scrolling.elGrid.children.find(btn => btn.dataset.letter === 'A').click();
    assert.equal(scrolling.getSearchQuery(), 'ma');
    assert.equal(scrolling.elGrid.classList.contains('is-letter-alphabet'), true);
    assert.equal(scrolling.elPaginationBar.hidden, true);

    scrolling.elBtnSearchClose.click();
    assert.equal(scrolling.getSearchOpen(), false);
    assert.equal(scrolling.elGrid.classList.contains('is-letter-alphabet'), false);
    assert.equal(scrolling.elGrid.getAttribute('aria-label'), 'Word choices');
    assert.equal(scrolling.elGrid.dataset.view === 'letters', false);
    assert.ok(scrolling.elGrid.children.every(btn => btn.classList.contains('word-tile')));

    const paging = loadInlineFilterHarness({ activeTab: 'starters' });
    paging.sandbox.prefs.navigationMode = 'paging';
    paging.elGrid.classList.add('is-paging');
    paging.sandbox.renderAll();
    assert.equal(paging.elPaginationBar.hidden, false, 'paging word board still paginates before the alphabet opens');
    assert.ok(paging.elGrid.children.every(btn => btn.classList.contains('word-tile')));
    paging.tapInlineInput();
    assert.equal(paging.elGrid.classList.contains('is-paging'), true, 'paging nav class stays; letter layout is the shared CSS grid');
    assert.equal(paging.elGrid.classList.contains('is-letter-alphabet'), true);
    assert.equal(paging.elGrid.children.length, 26);
    assert.deepEqual(paging.getTileLabels(), LETTERS);
    assert.equal(paging.elPaginationBar.hidden, true, 'word-result pagination is hidden while the alphabet is shown');
    assert.ok(paging.elGrid.children.every(btn => !btn.classList.contains('word-tile')));
  });
});

describe('type-a-letter word options in the side strip', () => {
  it('shows searchVocabulary starters, then matches, including Use "<typed>"', () => {
    assert.match(appJs, /function renderSearchWordOptions\(/);
    assert.match(
      extractSection(appJs, 'function renderSearchWordOptions(', 'function renderTiles()'),
      /getCurrentTiles\(\)/
    );
    assert.match(appJs, /elSearchWordOptions\.scrollBy\(\{ left: -step/);
    assert.match(appJs, /elSearchWordOptions\.scrollBy\(\{ left: step/);
    assert.doesNotMatch(appJs, /scrollLetterStripTo|search-letter-btn|search-letters/);

    const h = loadInlineFilterHarness({ peopleList: ['Dad', 'Mom', 'Brett'] });
    assert.deepEqual(h.getWordOptionLabels(), [], 'strip stays empty until type-a-letter opens');

    h.tapInlineInput();
    const starters = h.getMatchLabels();
    assert.deepEqual(h.getWordOptionLabels(), starters);
    assert.equal(starters[0], 'email');
    assert.ok(starters.includes('not right now'));
    assert.ok(starters.includes('Dad'));
    assert.ok(starters.includes('Brett'));
    assert.ok(h.elSearchWordOptions.children.every(btn => {
      return btn.classList.contains('search-word-option')
        && btn.dataset.role
        && !btn.classList.contains('search-letter-btn')
        && !btn.classList.contains('word-tile');
    }));
    assert.deepEqual(h.getTileLabels(), [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']);

    h.type('ma');
    const matches = h.getMatchLabels();
    assert.deepEqual(h.getWordOptionLabels(), matches);
    assert.ok(matches.some(label => label.toLowerCase() === 'make'));
    assert.equal(h.elPaginationBar.hidden, true);

    h.type('Kowalski');
    const rare = h.getWordOptionLabels();
    assert.ok(rare.includes('Use "Kowalski"'), rare.slice(0, 6).join(', '));
    const useBtn = h.elSearchWordOptions.children.find(btn => btn.textContent === 'Use "Kowalski"');
    assert.equal(useBtn.dataset.customInsert, 'true');
    assert.equal(useBtn.dataset.insertText, 'Kowalski');
  });

  it('adds a side-strip word in 1 tap, and highlights it in Preview without leaving the alphabet', () => {
    const instant = loadInlineFilterHarness({ previewMode: false });
    instant.tapInlineInput();
    instant.type('ma');
    const makeBtn = instant.elSearchWordOptions.children.find(btn => btn.textContent.toLowerCase() === 'make');
    assert.ok(makeBtn, instant.getWordOptionLabels().slice(0, 8).join(', '));
    makeBtn.click();
    assert.deepEqual(instant.getTokenTexts(), ['make']);
    assert.equal(instant.getSearchOpen(), false);
    assert.equal(instant.elSearchBar.hidden, true);
    assert.equal(instant.elGrid.classList.contains('is-letter-alphabet'), false);
    assert.deepEqual(instant.getWordOptionLabels(), []);
    assert.ok(instant.elGrid.children.every(btn => btn.classList.contains('word-tile')));

    const preview = loadInlineFilterHarness({ supportLevel: 'full', previewMode: true, withWordPreview: true });
    preview.tapInlineInput();
    preview.type('ma');
    const previewMake = preview.elSearchWordOptions.children.find(btn => btn.textContent.toLowerCase() === 'make');
    assert.ok(previewMake);
    previewMake.click();
    assert.deepEqual(preview.getTokenTexts(), []);
    assert.equal(preview.getSearchQuery(), 'ma');
    assert.equal(preview.getSearchOpen(), true);
    assert.equal(preview.elWordPreviewBar.hidden, false);
    assert.equal(preview.elGrid.classList.contains('is-letter-alphabet'), true);
    assert.ok(preview.getWordOptionLabels().some(label => label.toLowerCase() === 'make'));
  });

  it('speaks a side-strip word on tap when speakOnTap is on, in scrolling and paging, and stays silent when it is off', () => {
    const silent = loadInlineFilterHarness({ speakOnTap: false });
    silent.tapInlineInput();
    silent.type('ma');
    silent.elSearchWordOptions.children.find(btn => btn.textContent.toLowerCase() === 'make').click();
    assert.deepEqual(silent.getTokenTexts(), ['make']);
    assert.deepEqual(silent.spokenCalls, []);
    assert.equal(silent.getActiveTab(), 'next');
    assert.equal(silent.elGrid.classList.contains('is-letter-alphabet'), false);

    for (const navigationMode of ['scrolling', 'paging']) {
      const voiced = loadInlineFilterHarness({ speakOnTap: true });
      voiced.sandbox.prefs.navigationMode = navigationMode;
      if (navigationMode === 'paging') voiced.elGrid.classList.add('is-paging');
      voiced.tapInlineInput();
      voiced.type('ma');
      assert.equal(voiced.elGrid.classList.contains('is-letter-alphabet'), true);
      assert.equal(voiced.elPaginationBar.hidden, true);
      const makeBtn = voiced.elSearchWordOptions.children.find(btn => btn.textContent.toLowerCase() === 'make');
      assert.ok(makeBtn, voiced.getWordOptionLabels().slice(0, 8).join(', '));
      makeBtn.click();
      assert.deepEqual(voiced.getTokenTexts(), ['make'], navigationMode);
      assert.equal(voiced.spokenCalls.length, 1, navigationMode);
      assert.equal(voiced.spokenCalls[0].text, 'make');
      assert.equal(voiced.spokenCalls[0].opts.isFullSentence, false);
      assert.equal(voiced.spokenCalls[0].opts.lang, 'en');
      assert.equal(voiced.getSearchOpen(), false);
      assert.equal(voiced.elSearchBar.hidden, true);
      assert.equal(voiced.elGrid.classList.contains('is-letter-alphabet'), false);
      assert.equal(voiced.getActiveTab(), 'next');
      assert.ok(voiced.elModeBadge.textContent.startsWith('After '), navigationMode);
      assert.ok(voiced.elGrid.children.every(btn => btn.classList.contains('word-tile')));
      assert.deepEqual(voiced.getWordOptionLabels(), []);
    }
  });

  it('Preview keeps the strip in place for a second tap and resets it on a new query', () => {
    const h = loadInlineFilterHarness({ supportLevel: 'full', previewMode: true, withWordPreview: true });
    h.tapInlineInput();
    const strip = h.elSearchWordOptions;
    const basketball = () => strip.children.find(btn => btn.textContent === 'basketball');
    const selected = () => strip.children.filter(btn => btn.classList.contains('is-selected'));
    strip.scrollLeft = 805;
    basketball().click();
    assert.equal(strip.scrollLeft, 805);
    assert.deepEqual(selected().map(btn => btn.textContent), ['basketball']);
    assert.equal(basketball().getAttribute('aria-pressed'), 'true');

    basketball().click();
    assert.equal(strip.scrollLeft, 805);
    assert.equal(selected().length, 0);
    assert.equal(basketball().getAttribute('aria-pressed'), 'false');
    assert.equal(h.elWordPreviewBar.hidden, true);
    assert.deepEqual(h.getTokenTexts(), []);

    h.type('ma');
    assert.equal(strip.scrollLeft, 0);
  });

  it('Preview Add confirms a highlighted side-strip word, speaks it, and returns to Next Words', () => {
    const h = loadInlineFilterHarness({
      supportLevel: 'full',
      previewMode: true,
      withWordPreview: true,
      speakOnTap: true,
    });
    h.tapInlineInput();
    h.type('ma');
    const makeBtn = h.elSearchWordOptions.children.find(btn => btn.textContent.toLowerCase() === 'make');
    assert.ok(makeBtn);
    makeBtn.click();
    assert.deepEqual(h.getTokenTexts(), [], 'first side-strip tap only highlights');
    assert.deepEqual(h.spokenCalls, [], 'highlight must not speak');
    assert.equal(h.elWordPreviewBar.hidden, false);
    assert.match(h.sandbox.elBtnPreviewAdd.textContent, /make/i);
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true);

    h.sandbox.elBtnPreviewAdd.click();
    assert.deepEqual(h.getTokenTexts(), ['make']);
    assert.equal(h.spokenCalls.length, 1);
    assert.equal(h.spokenCalls[0].text, 'make');
    assert.equal(h.spokenCalls[0].opts.lang, 'en');
    assert.equal(h.spokenCalls[0].opts.isFullSentence, false);
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.getSearchOpen(), false);
    assert.equal(h.elSearchBar.hidden, true);
    assert.equal(h.elWordPreviewBar.hidden, true);
    assert.equal(h.bodyClassList.contains('has-word-preview'), false);
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), false);
    assert.equal(h.getActiveTab(), 'next');
    assert.ok(h.elGrid.children.every(btn => btn.classList.contains('word-tile')));
  });

  it('adds Use "<typed>" in one tap even when Preview is on, and speaks the typed text', () => {
    const h = loadInlineFilterHarness({
      supportLevel: 'full',
      previewMode: true,
      withWordPreview: true,
      speakOnTap: true,
    });
    h.tapInlineInput();
    h.type('Kowalski');
    const useBtn = h.elSearchWordOptions.children.find(btn => btn.dataset.customInsert === 'true');
    assert.ok(useBtn);
    assert.equal(useBtn.dataset.insertText, 'Kowalski');
    useBtn.click();
    assert.deepEqual(h.getTokenTexts(), ['Kowalski']);
    assert.equal(h.spokenCalls.length, 1);
    assert.equal(h.spokenCalls[0].text, 'Kowalski');
    assert.equal(h.spokenCalls[0].opts.lang, 'en');
    assert.equal(h.elWordPreviewBar.hidden, true);
    assert.equal(h.getSearchOpen(), false);
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), false);
    assert.equal(h.getActiveTab(), 'next');
  });

  it('Enter still selects the first side-strip match and restores the word grid', () => {
    const h = loadInlineFilterHarness({ speakOnTap: true });
    h.keydown('Enter');
    assert.deepEqual(h.getTokenTexts(), []);
    assert.deepEqual(h.spokenCalls, []);

    h.tapInlineInput();
    h.type('re');
    const top = h.getWordOptionLabels()[0];
    assert.ok(top);
    assert.equal(h.getMatchLabels()[0], top);
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), true);
    const { prevented } = h.keydown('Enter');
    assert.equal(prevented, true);
    assert.deepEqual(h.getTokenTexts(), [top]);
    assert.equal(h.spokenCalls.length, 1);
    assert.equal(h.spokenCalls[0].text, top);
    assert.equal(h.getSearchOpen(), false);
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elGrid.classList.contains('is-letter-alphabet'), false);
    assert.equal(h.getActiveTab(), 'next');
    assert.ok(h.elGrid.children.every(btn => btn.classList.contains('word-tile')));
  });

  it('suggests stroke-friendly fuzzy matches in #search-word-options while preserving Use "<typed>" and prefix priority', () => {
    const h = loadInlineFilterHarness();
    h.tapInlineInput();

    const cases = [
      ['watte', 'water'],
      ['docter', 'doctor'],
      ['wtaer', 'water'],
      ['rebbeca', 'Rebecca'],
      ['medcine', 'medicine'],
      ['considdered', 'considered'],
    ];

    for (const [typed, expected] of cases) {
      h.type(typed);
      const labels = h.getWordOptionLabels();
      assert.ok(
        labels.some(l => l.toLowerCase() === expected.toLowerCase()),
        `Expected "${expected}" in #search-word-options for "${typed}", got: ${labels.slice(0, 12).join(', ')}`
      );
      if (expected === 'Rebecca') {
        assert.ok(
          labels.includes('Rebecca'),
          `Expected capitalized "Rebecca" in #search-word-options for "${typed}", got: ${labels.slice(0, 12).join(', ')}`
        );
      }
      const useLabel = `Use "${typed}"`;
      assert.ok(
        labels.includes(useLabel),
        `Expected ${useLabel} in #search-word-options for "${typed}", got: ${labels.slice(0, 12).join(', ')}`
      );
      const useBtn = h.elSearchWordOptions.children.find(btn => btn.textContent === useLabel);
      assert.ok(useBtn, `Missing button for ${useLabel}`);
      assert.equal(useBtn.dataset.customInsert, 'true');
      assert.equal(useBtn.dataset.insertText, typed);
    }

    // Short prefix query "ma" must include "make" with no fuzzy-only word ahead of prefix hits.
    h.type('ma');
    const maLabels = h.getWordOptionLabels();
    assert.ok(
      maLabels.some(l => l.toLowerCase() === 'make'),
      `Expected "make" in #search-word-options for "ma", got: ${maLabels.slice(0, 12).join(', ')}`
    );
    const nonCustomButtons = h.elSearchWordOptions.children.filter(btn => btn.dataset.customInsert !== 'true');
    const firstNonPrefixIdx = nonCustomButtons.findIndex(btn => !btn.textContent.toLowerCase().startsWith('ma'));
    const lastPrefixIdx = nonCustomButtons.reduce(
      (acc, btn, idx) => (btn.textContent.toLowerCase().startsWith('ma') ? idx : acc),
      -1
    );
    assert.ok(lastPrefixIdx >= 0, 'Expected prefix matches starting with "ma"');
    if (firstNonPrefixIdx !== -1) {
      assert.ok(
        firstNonPrefixIdx > lastPrefixIdx,
        `Non-prefix option "${nonCustomButtons[firstNonPrefixIdx].textContent}" appeared before prefix hit "${nonCustomButtons[lastPrefixIdx].textContent}"`
      );
    }
    const nonCustomMaTexts = nonCustomButtons.map(btn => btn.textContent.toLowerCase());
    assert.ok(
      nonCustomMaTexts.every(t => t.includes('ma')),
      `Short query "ma" must not include fuzzy-only matches, got: ${nonCustomMaTexts.filter(t => !t.includes('ma')).join(', ')}`
    );
  });

  it('forwards prefs.lang, ranks context predictions into the single #search-word-options strip on 1+ chars, and never shows a duplicate #word-preview-bar strip', () => {
    const h = loadInlineFilterHarness({ withWordPreview: true });
    let predictionCalls = 0;
    const realPredict = h.sandbox.getLocalizedPredictions;
    h.sandbox.getLocalizedPredictions = (...args) => {
      predictionCalls += 1;
      return realPredict(...args);
    };

    h.tapInlineInput();
    assert.equal(predictionCalls, 0, 'empty query must not call getLocalizedPredictions');

    h.type('w');
    assert.ok(predictionCalls >= 1, '1-char query should consult getLocalizedPredictions for context-aware chip ranking');

    // No duplicate strip: #word-preview-bar stays hidden when Preview mode is off
    assert.equal(h.elWordPreviewBar.hidden, true, '#word-preview-bar must stay hidden (single #search-word-options strip only)');

    // Context-aware ranking: after ["I", "want"], typing "w" puts "Water" first in #search-word-options
    h.elBtnSearchClose.click();
    h.sandbox.tokenObjects = [{ text: 'I' }, { text: 'want' }];
    h.tapInlineInput();
    h.type('w');
    const opts = h.elSearchWordOptions.children
      .filter(b => b.dataset?.customInsert !== 'true')
      .map(b => b.textContent.trim().toLowerCase());
    assert.equal(opts[0], 'water', `Expected "water" first for ["I","want"] + "w", got: ${opts.slice(0, 6).join(', ')}`);
    assert.equal(h.elWordPreviewBar.hidden, true, '#word-preview-bar must remain hidden with sentence context too');
  });
});

describe('visual inline-filter audit', () => {
  const auditSrc = fs.readFileSync(path.join(rootDir, 'scripts', 'audit-chains.mjs'), 'utf8');
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

  function passingAlphabet(extra = {}) {
    return {
      letterCount: 26,
      letters,
      letterOrder: letters,
      tileCount: 0,
      letterAlphabet: true,
      view: 'letters',
      minLetterWidth: 112,
      maxLetterWidth: 112,
      minLetterHeight: 108,
      maxLetterHeight: 108,
      letterRowCount: 3,
      letterGridTemplateColumns: '112px 112px 112px',
      letterOverflowY: 'auto',
      letterScrollHeight: 900,
      letterClientHeight: 280,
      letterScrolledTo: 80,
      groupsPresent: false,
      letterStripPresent: false,
      legacyLetterBtnCount: 0,
      groupsVisible: false,
      paginationShown: false,
      searching: true,
      filtering: true,
      searchBarVisible: true,
      wordStripPresent: true,
      wordStripChildCount: 12,
      wordOptionCount: 12,
      wordStripLabel: 'Matching words',
      backVisible: false,
      doneVisible: true,
      lettersPrevVisible: true,
      lettersNextVisible: true,
      keyboardPresent: true,
      keyboardVisible: true,
      innerWidth: 390,
      innerHeight: 690,
      docScrollWidth: 390,
      previewVisible: false,
      ...extra,
    };
  }

  it('asserts the A–Z grid and word-option strip, not the removed letter jumps', () => {
    assert.doesNotMatch(auditSrc, /#search-letters \[data-letter="E"\]/);
    assert.doesNotMatch(auditSrc, /A–I\/J–R\/S–Z group jumps not visible/);
    assert.doesNotMatch(auditSrc, /Expected a page of large e tiles/);
    assert.match(auditSrc, /#tile-grid \.grid-letter-btn\[data-letter="E"\]/);
    assert.match(auditSrc, /#search-word-options \.search-word-option/);
    assert.match(auditSrc, /Use "zzqx"/);

    const removed = letterAlphabetErrors({
      letterCount: 0,
      letters: [],
      letterOrder: [],
      tileCount: 8,
      groupsPresent: true,
      groupsVisible: true,
      letterStripPresent: true,
      paginationShown: true,
      searching: false,
      wordStripPresent: false,
    }, 'sample');
    assert.ok(removed.some(error => error.includes('26 .grid-letter-btn')));
    assert.ok(removed.some(error => error.includes('removed letter-strip')));
    assert.ok(removed.some(error => error.includes('pagination')));
    assert.equal(letterAlphabetErrors(passingAlphabet(), 'sample', { requireVerticalScroll: true }).length, 0);
    assert.ok(letterAlphabetErrors(passingAlphabet({ minLetterWidth: 56, maxLetterWidth: 56, minLetterHeight: 54, maxLetterHeight: 54 }), 'sample')
      .some(error => error.includes('112×108')));
  });

  it('expects starter words, query matches, and Use "<typed>" in the side strip', () => {
    const starters = starterOptionErrors({
      wordOptionLabels: ['email', 'search', 'find', 'doctor', 'Dad', 'phone', 'message', 'nurse'],
    }, 'Open');
    assert.deepEqual(starters, []);
    assert.ok(starterOptionErrors({ wordOptionLabels: ['A', 'B', 'C'] }, 'Open').length > 0);

    assert.deepEqual(matchOptionErrors({
      wordOptionLabels: ['each', 'early', 'Head', 'Please', 'Use "ea"'],
      wordStripScrollWidth: 800,
      wordStripClientWidth: 240,
      innerWidth: 390,
    }, 'ea', 'Typed ea'), []);
    assert.ok(matchOptionErrors({
      wordOptionLabels: ['water'],
      innerWidth: 390,
    }, 'e', 'Typed e').some(error => error.includes('do not match')));
  });
});
