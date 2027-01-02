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
  formatLocalizedSentence,
  getLanguageMeta,
  getLocalizedBoards,
  getLocalizedPredictions,
  getPredictionContextLabel,
  getUiStrings,
  normalizeKey,
  paginateItems,
  recordLearnedSentence,
  translateTokens,
} from '../predictions.js';
import { LANGUAGE_PACKS } from '../langs.js';
import { searchVocabulary } from '../search-vocab.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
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
    checked: false,
    scrollTop: 0,
    textContent: '',
    title: '',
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
    removeAttribute(k) { attrs.delete(k); },
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); return node; },
    closest() { return null; },
    querySelector() { return null; },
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
      if (this.disabled) return { prevented: false };
      return this.dispatch('click');
    },
    focus() { this.focused = true; this.dispatch('focus'); },
    blur() { this.blurred = true; },
  };
}

function loadUniversalUndoHarness({
  lang = 'en',
  speakLang = 'same',
  supportLevel = 'standard',
  activeTab = 'starters',
  peopleList = ['Dad', 'Mom', 'Brett'],
} = {}) {
  const byId = new Map();
  const register = (id, tag = 'div') => {
    const el = createFakeEl(tag, id);
    byId.set(id, el);
    return el;
  };

  const elGrid = register('tile-grid', 'main');
  const elTabs = register('category-tabs', 'div');
  const elModeBadge = register('mode-badge', 'span');
  const elSentenceDisplay = register('sentence-display', 'button');
  const elSentenceContent = register('sentence-content', 'span');
  const elSentenceTranslation = register('sentence-translation', 'span');
  const elSentenceTranslationBadge = register('sentence-translation-badge', 'span');
  const elSentenceTranslationText = register('sentence-translation-text', 'span');
  const elSentenceUntranslatedNote = register('sentence-untranslated-note', 'span');
  const elBtnSpeak = register('btn-speak', 'button');
  const elBtnUndo = register('btn-undo', 'button');
  const elBtnClear = register('btn-clear', 'button');
  const elLblUndo = register('lbl-undo', 'span');
  const elThemeIcon = register('theme-icon', 'span');
  const elSearchBar = register('search-bar', 'section');
  elSearchBar.hidden = true;
  const elSearchWordOptions = register('search-word-options', 'div');
  const elBtnSearchClose = register('btn-search-close', 'button');
  const elBtnNativeKeyboard = register('btn-native-keyboard', 'button');
  const elInlineLetterInput = register('inline-letter-input', 'input');
  const elBtnInlineFilterClear = register('btn-inline-filter-clear', 'button');
  elBtnInlineFilterClear.hidden = true;
  const elBtnQuickEditPeople = register('btn-quick-edit-people', 'button');
  const elBtnBackTopics = register('btn-back-topics', 'button');
  const elPaginationBar = register('pagination-bar', 'nav');
  const elBtnFlipLangs = register('btn-flip-langs', 'button');
  const elFlipLangCodes = register('flip-lang-codes', 'span');
  const inlineWrap = createFakeEl('div', '');
  inlineWrap.classList.add('inline-filter-wrap');

  const body = createFakeEl('body', '');
  const docEl = createFakeEl('html', '');

  const doc = {
    body,
    documentElement: docEl,
    getElementById: (id) => byId.get(id) || null,
    querySelector: (sel) => (sel === '.inline-filter-wrap' ? inlineWrap : null),
    querySelectorAll: () => [],
    createElement: (tag) => createFakeEl(tag),
  };

  const historyHelpersSrc = extractSection(appJs, 'function getHistoryEntryText(', 'const ESSENTIAL_URGENT_CONCEPT_IDS =');
  const supportLevelSrc = extractSection(appJs, 'const ESSENTIAL_URGENT_CONCEPT_IDS =', 'function normalizePrefs(parsed)');
  const tokenHelpersSrc = extractSection(appJs, 'function getTokenTexts()', 'function getEffectiveSpeakLang()');
  const colsSrc = extractSection(appJs, 'function normalizeColsPref(value)', 'function updateGridColsNote()');
  const pageSizeSrc = extractSection(appJs, 'function getPageSize()', '// ── Viewport-Fitting Scrolling Metrics');
  const applyAndRenderSrc = extractSection(appJs, 'function applySupportLevel()', 'function handleSpeakSentence(');
  const speakSentenceSrc = extractSection(appJs, 'function handleSpeakSentence()', 'function handleUndo()');
  const undoClearSrc = extractSection(appJs, 'function handleUndo()', '// ── Modals');
  const finderHelpersSrc = extractSection(appJs, 'function isFilterActive()', 'function renderWordPreview()');
  const pickerSrc = extractSection(appJs, 'function setSearchOpen(', 'elBtnLettersPrev?.addEventListener');
  const inlineWiringSrc = extractSection(
    appJs,
    "elInlineLetterInput?.addEventListener('input'",
    "document.getElementById('btn-keyboard')"
  );

  const spokenCalls = [];
  let neuralStopCalls = 0;
  let speechCancelCalls = 0;
  let savePrefsCalls = 0;
  let now = 1000;
  const sandbox = {
    document: doc,
    window: {
      innerWidth: 390,
      innerHeight: 690,
      speechSynthesis: { cancel() { speechCancelCalls += 1; } },
    },
    Date: { now: () => now },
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
    searchVocabulary,
    translateTokens,
    STARTER_BOARDS: {},
    FOLLOW_UP_RULES: {},
    COMMON_FOLLOW_UPS: {},
    PREDICTION_SEARCH_WORDS: ['water', 'want', 'warm', 'walk', 'watch', 'email', 'make', 'maybe', 'ready'],
    prefs: {
      lang,
      speakLang,
      theme: 'classic',
      speakOnTap: false,
      cols: 'auto',
      navigationMode: 'scrolling',
      supportLevel,
      peopleList,
      customBoardWords: {},
      customRules: {},
      learnedTransitions: {},
      pinnedTopics: [],
      history: [],
    },
    tokenObjects: [],
    activeTab,
    currentPage: 1,
    searchOpen: false,
    searchQuery: '',
    previewMode: false,
    selectedPreviewItem: null,
    lastTapKey: '',
    lastTapAt: 0,
    speakPulseTimeout: null,
    // DOM elements
    elGrid,
    elTabs,
    elModeBadge,
    elSentenceDisplay,
    elSentenceContent,
    elSentenceTranslation,
    elSentenceTranslationBadge,
    elSentenceTranslationText,
    elSentenceUntranslatedNote,
    elBtnSpeak,
    elBtnUndo,
    elBtnClear,
    elThemeIcon,
    elSearchBar,
    elSearchWordOptions,
    elBtnSearchClose,
    elBtnNativeKeyboard,
    elInlineLetterInput,
    elBtnInlineFilterClear,
    elBtnQuickEditPeople,
    elBtnBackTopics,
    elPaginationBar,
    elBtnFlipLangs,
    elFlipLangCodes,
    elBtnPrevPage: null,
    elBtnNextPage: null,
    elLblPrevPage: null,
    elLblNextPage: null,
    elPageIndicator: null,
    elWordPreviewBar: null,
    elBtnPreviewMode: null,
    elBtnFullscreen: null,
    // Helpers & stubs
    isPhoneViewport: () => true,
    usesOnScreenKeyboard: () => true,
    setTimeout: (fn) => fn(),
    resetToFirstPage: () => { sandbox.currentPage = 1; elGrid.scrollTop = 0; },
    updateFullscreenUI: () => {},
    updateGridColsNote: () => {},
    updateScrollingGridMetrics: () => {},
    renderPinnedTopicsSettings: () => {},
    renderWordPreview: () => {},
    savePrefs: () => { savePrefsCalls += 1; },
    getEffectiveSpeakLang: () => (
      sandbox.prefs.speakLang && sandbox.prefs.speakLang !== 'same'
        ? sandbox.prefs.speakLang
        : sandbox.prefs.lang
    ),
    isTranslationActive: () => (
      Boolean(sandbox.prefs.speakLang && sandbox.prefs.speakLang !== 'same' && sandbox.prefs.speakLang !== sandbox.prefs.lang)
    ),
    hasMissingOSVoice: () => false,
    hasCachedNeuralVoiceForLang: () => false,
    speakText: (text, opts) => { spokenCalls.push({ text, ...opts }); },
    neuralTTS: { stop() { neuralStopCalls += 1; } },
    pulseSpeakButton: () => {},
    clearTimeout: () => {},
  };

  vm.createContext(sandbox);
  vm.runInContext(
    `${historyHelpersSrc}\n${supportLevelSrc}\n${tokenHelpersSrc}\n${colsSrc}\n${pageSizeSrc}\n${applyAndRenderSrc}\n${speakSentenceSrc}\n${undoClearSrc}\n${finderHelpersSrc}\n${pickerSrc}\n${inlineWiringSrc}\nelBtnSpeak.addEventListener('click', handleSpeakSentence);\nelBtnUndo.addEventListener('click', handleUndo);\nelBtnClear.addEventListener('click', handleClear);`,
    sandbox
  );

  sandbox.renderAll();

  return {
    sandbox,
    spokenCalls,
    getNeuralStopCalls: () => neuralStopCalls,
    getSpeechCancelCalls: () => speechCancelCalls,
    getSavePrefsCalls: () => savePrefsCalls,
    elBtnUndo,
    elBtnSpeak,
    elBtnClear,
    elLblUndo,
    elGrid,
    elSearchBar,
    elSearchWordOptions,
    elBtnSearchClose,
    elInlineLetterInput,
    elBtnInlineFilterClear,
    addWord(text, extra = {}) {
      now += 500;
      sandbox.handleTileTap({ text, role: 'starter', ...extra });
    },
    tapLetter(ch) {
      const btn = elGrid.children.find(
        b => b.classList.contains('grid-letter-btn') && String(b.dataset.letter || '').toUpperCase() === ch.toUpperCase()
      );
      assert.ok(btn, `Expected A–Z letter button "${ch}" in #tile-grid`);
      btn.click();
    },
    typeInline(val) {
      elInlineLetterInput.value = val;
      elInlineLetterInput.dispatch('input');
    },
    getWordOptionTexts() {
      return elSearchWordOptions.children.map(b => b.textContent);
    },
    getTokenTexts() {
      return Array.from(vm.runInContext('getTokenTexts()', sandbox));
    },
    getSearchOpen() {
      return Boolean(vm.runInContext('searchOpen', sandbox));
    },
    getSearchQuery() {
      return String(vm.runInContext('searchQuery', sandbox));
    },
    getActiveTab() {
      return String(vm.runInContext('activeTab', sandbox));
    },
  };
}

describe('Universal top Undo — DOM, wiring & localization contracts', () => {
  it('sets initial aria-label on #btn-undo in index.html and removes #btn-search-back', () => {
    const undoBtnMatch = indexHtml.match(/<button[^>]*id="btn-undo"[^>]*>/);
    assert.ok(undoBtnMatch, 'Expected #btn-undo button in index.html');
    assert.match(undoBtnMatch[0], /aria-label="Undo last word"/);
    assert.match(undoBtnMatch[0], /\bdisabled\b/);
    assert.equal(indexHtml.includes('id="btn-search-back"'), false);
  });

  it('provides localized deleteLastLetter and undoLastWord strings for every non-English language pack', () => {
    for (const { code } of SUPPORTED_LANGUAGES) {
      if (code === 'en') continue;
      const packUi = LANGUAGE_PACKS[code]?.ui;
      const ui = getUiStrings(code);
      assert.equal(typeof packUi?.deleteLastLetter, 'string', `${code} missing ui.deleteLastLetter`);
      assert.equal(typeof packUi?.undoLastWord, 'string', `${code} missing ui.undoLastWord`);
      assert.ok(packUi.deleteLastLetter.trim().length > 0, `${code} empty ui.deleteLastLetter`);
      assert.ok(packUi.undoLastWord.trim().length > 0, `${code} empty ui.undoLastWord`);
      assert.equal(ui.deleteLastLetter, packUi.deleteLastLetter);
      assert.equal(ui.undoLastWord, packUi.undoLastWord);
      assert.notEqual(ui.deleteLastLetter, 'Delete last letter', `${code} deleteLastLetter fell back to English`);
      assert.notEqual(ui.undoLastWord, 'Undo last word', `${code} undoLastWord fell back to English`);
      assert.notEqual(ui.deleteLastLetter, ui.undoLastWord, `${code} letter vs word undo labels must differ`);
    }
  });
});

describe('Universal top Undo — behavioral tests', () => {
  it('deletes one letter per tap when letter finder is open without modifying sentence tokens, keeping predictive chips refreshed', () => {
    const h = loadUniversalUndoHarness();
    h.addWord('I');
    h.addWord('want');
    assert.deepEqual(h.getTokenTexts(), ['I', 'want']);

    h.sandbox.setSearchOpen(true, false);
    h.tapLetter('w');
    h.tapLetter('a');
    h.tapLetter('t');
    assert.equal(h.getSearchQuery(), 'wat');
    assert.equal(h.elInlineLetterInput.value, 'wat');
    assert.ok(h.getWordOptionTexts().some(t => t.toLowerCase().startsWith('wat')));

    // Tap 1: 'wat' -> 'wa', tokens untouched
    h.elBtnUndo.click();
    assert.equal(h.getSearchQuery(), 'wa');
    assert.equal(h.elInlineLetterInput.value, 'wa');
    assert.deepEqual(h.getTokenTexts(), ['I', 'want']);
    assert.equal(h.getSearchOpen(), true);
    assert.ok(h.getWordOptionTexts().some(t => t.toLowerCase().startsWith('wa')));
    assert.equal(h.elBtnUndo.disabled, false);
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Delete last letter');

    // Tap 2: 'wa' -> 'w', tokens untouched
    h.elBtnUndo.click();
    assert.equal(h.getSearchQuery(), 'w');
    assert.equal(h.elInlineLetterInput.value, 'w');
    assert.deepEqual(h.getTokenTexts(), ['I', 'want']);
    assert.equal(h.elBtnUndo.disabled, false);
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Delete last letter');

    // Tap 3: 'w' -> '', tokens STILL untouched (never removes both a letter and a token)
    h.elBtnUndo.click();
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.equal(h.elBtnInlineFilterClear.hidden, true);
    assert.deepEqual(h.getTokenTexts(), ['I', 'want']);
    assert.equal(h.getSearchOpen(), true);
    assert.equal(h.elBtnUndo.disabled, false);
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');
  });

  it('falls back to popping exactly one sentence token on the next tap once the spelled word is empty', () => {
    const h = loadUniversalUndoHarness();
    h.addWord('I');
    h.addWord('want');

    h.sandbox.setSearchOpen(true, false);
    h.tapLetter('w');
    assert.equal(h.getSearchQuery(), 'w');

    // Tap 1 deletes only the letter
    h.elBtnUndo.click();
    assert.equal(h.getSearchQuery(), '');
    assert.deepEqual(h.getTokenTexts(), ['I', 'want']);

    // Tap 2 (now empty) pops exactly one sentence token
    h.elBtnUndo.click();
    assert.equal(h.getSearchQuery(), '');
    assert.deepEqual(h.getTokenTexts(), ['I']);
    assert.equal(h.elBtnUndo.disabled, false);
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');

    // Tap 3 pops the final sentence token and disables Undo
    h.elBtnUndo.click();
    assert.deepEqual(h.getTokenTexts(), []);
    assert.equal(h.elBtnUndo.disabled, true);
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');
  });

  it('pops a sentence token without touching searchQuery when the letter finder is closed', () => {
    const h = loadUniversalUndoHarness();
    h.addWord('I');
    h.addWord('want');
    assert.equal(h.getSearchOpen(), false);

    // Normal closed-finder Undo
    h.elBtnUndo.click();
    assert.deepEqual(h.getTokenTexts(), ['I']);
    assert.equal(h.getActiveTab(), 'next');
    assert.equal(h.getSearchQuery(), '');

    // Even if searchQuery holds text while searchOpen is false, Undo pops the token and leaves searchQuery untouched
    h.sandbox.searchQuery = 'ab';
    h.sandbox.updateUndoState();
    assert.equal(h.elBtnUndo.disabled, false);
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');

    h.elBtnUndo.click();
    assert.deepEqual(h.getTokenTexts(), []);
    assert.equal(h.getSearchQuery(), 'ab');
    assert.equal(h.getActiveTab(), 'starters');
    assert.equal(h.elBtnUndo.disabled, true, 'With finder closed and no tokens, Undo is disabled');
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');
  });

  it('enables Speak, Undo, and Clear when letter finder is open with typed letters or when tokens exist, and disables all three when empty', () => {
    const h = loadUniversalUndoHarness();

    // Neither letters nor tokens
    assert.equal(h.elBtnUndo.disabled, true);
    assert.equal(h.elBtnSpeak.disabled, true);
    assert.equal(h.elBtnClear.disabled, true);

    // Only letters (letter finder open, sentence empty)
    h.sandbox.setSearchOpen(true, false);
    assert.equal(h.elBtnUndo.disabled, true, 'Open finder with empty word and no tokens keeps Undo disabled');
    assert.equal(h.elBtnSpeak.disabled, true, 'Open finder with empty word and no tokens keeps Speak disabled');
    assert.equal(h.elBtnClear.disabled, true, 'Open finder with empty word and no tokens keeps Clear disabled');
    h.tapLetter('m');
    assert.equal(h.elBtnUndo.disabled, false, 'Letters alone enable Undo');
    assert.equal(h.elBtnSpeak.disabled, false, 'Letters alone enable Speak when letter finder is open');
    assert.equal(h.elBtnClear.disabled, false, 'Letters alone enable Clear when letter finder is open');

    // Deleting the last letter returns to neither -> all three disabled
    h.elBtnUndo.click();
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elBtnUndo.disabled, true);
    assert.equal(h.elBtnSpeak.disabled, true);
    assert.equal(h.elBtnClear.disabled, true);

    // Close finder and add a token -> only tokens exist
    h.elBtnSearchClose.click();
    h.addWord('I');
    assert.equal(h.elBtnUndo.disabled, false);
    assert.equal(h.elBtnSpeak.disabled, false);
    assert.equal(h.elBtnClear.disabled, false);

    // Undo last token -> neither exists -> all three disabled
    h.elBtnUndo.click();
    assert.equal(h.elBtnUndo.disabled, true);
    assert.equal(h.elBtnSpeak.disabled, true);
    assert.equal(h.elBtnClear.disabled, true);
  });

  it('supports Speak, Undo, and Clear with letter panel open and ONLY typed letters (empty sentence)', () => {
    const h = loadUniversalUndoHarness();
    h.sandbox.setSearchOpen(true, false);
    h.tapLetter('w');
    h.tapLetter('a');
    h.tapLetter('t');
    assert.deepEqual(h.getTokenTexts(), []);
    assert.equal(h.getSearchQuery(), 'wat');
    assert.equal(h.elBtnSpeak.disabled, false);
    assert.equal(h.elBtnUndo.disabled, false);
    assert.equal(h.elBtnClear.disabled, false);

    // Speak speaks typed letters alone without recording an empty history entry
    h.elBtnSpeak.click();
    assert.deepEqual(h.spokenCalls, [{ text: 'wat', isFullSentence: true, lang: 'en' }]);
    assert.equal(h.sandbox.prefs.history.length, 0);
    assert.equal(h.getSavePrefsCalls(), 0);

    // Undo deletes exactly one typed letter
    h.elBtnUndo.click();
    assert.equal(h.getSearchQuery(), 'wa');
    assert.equal(h.elBtnSpeak.disabled, false);
    assert.equal(h.elBtnUndo.disabled, false);
    assert.equal(h.elBtnClear.disabled, false);

    // Clear clears typed letters and stops speech even with empty sentence tokens
    h.elBtnClear.click();
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elInlineLetterInput.value, '');
    assert.deepEqual(h.getTokenTexts(), []);
    assert.equal(h.getNeuralStopCalls(), 1);
    assert.equal(h.getSpeechCancelCalls(), 1);
    assert.equal(h.elBtnSpeak.disabled, true);
    assert.equal(h.elBtnUndo.disabled, true);
    assert.equal(h.elBtnClear.disabled, true);
  });

  it('keeps Speak and Clear disabled for whitespace-only query while Undo stays enabled until deleted', () => {
    const h = loadUniversalUndoHarness();
    h.sandbox.setSearchOpen(true, false);
    h.typeInline('   ');
    assert.equal(h.elBtnUndo.disabled, false);
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Delete last letter');
    assert.equal(h.elBtnSpeak.disabled, true);
    assert.equal(h.elBtnClear.disabled, true);

    h.sandbox.handleSpeakSentence();
    assert.deepEqual(h.spokenCalls, []);

    h.elBtnUndo.click();
    h.elBtnUndo.click();
    h.elBtnUndo.click();
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elBtnUndo.disabled, true);
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');
  });

  it('supports Speak, Undo, and Clear with letter panel open and BOTH sentence tokens + typed letters (standard and translation modes)', () => {
    // Standard mode
    const h = loadUniversalUndoHarness();
    h.addWord('I');
    h.addWord('want');
    h.sandbox.setSearchOpen(true, false);
    h.tapLetter('w');
    h.tapLetter('a');
    assert.equal(h.elBtnSpeak.disabled, false);
    assert.equal(h.elBtnUndo.disabled, false);
    assert.equal(h.elBtnClear.disabled, false);

    // Speak speaks sentence + typed letters
    h.elBtnSpeak.click();
    assert.deepEqual(h.spokenCalls, [{ text: 'I want wa', isFullSentence: true, lang: 'en' }]);
    assert.equal(h.sandbox.prefs.history.length, 1);
    assert.equal(h.sandbox.prefs.history[0].text, 'I want');

    // Undo deletes one typed letter first, then the next tap deletes another, then pops a sentence token
    h.elBtnUndo.click();
    assert.equal(h.getSearchQuery(), 'w');
    assert.deepEqual(h.getTokenTexts(), ['I', 'want']);
    h.elBtnUndo.click();
    assert.equal(h.getSearchQuery(), '');
    assert.deepEqual(h.getTokenTexts(), ['I', 'want']);
    h.elBtnUndo.click();
    assert.deepEqual(h.getTokenTexts(), ['I']);

    // Clear removes both typed letters and remaining sentence tokens and stops speech
    h.tapLetter('t');
    h.elBtnClear.click();
    assert.equal(h.getSearchQuery(), '');
    assert.deepEqual(h.getTokenTexts(), []);
    assert.equal(h.getNeuralStopCalls(), 1);
    assert.equal(h.getSpeechCancelCalls(), 1);
    assert.equal(h.elBtnSpeak.disabled, true);
    assert.equal(h.elBtnUndo.disabled, true);
    assert.equal(h.elBtnClear.disabled, true);

    // Translation mode (en -> es)
    const t = loadUniversalUndoHarness({ lang: 'en', speakLang: 'es' });
    t.sandbox.setSearchOpen(true, false);
    t.typeInline('hola');
    assert.equal(t.elBtnSpeak.disabled, false);
    assert.equal(t.elBtnClear.disabled, false);
    t.elBtnSpeak.click();
    assert.deepEqual(t.spokenCalls, [{ text: 'hola', isFullSentence: true, lang: 'es' }]);
    assert.equal(t.sandbox.prefs.history.length, 0);

    t.elBtnSearchClose.click();
    t.addWord('I need water', { conceptId: 'urgent.water', speakText: 'I need water' });
    t.sandbox.setSearchOpen(true, false);
    t.typeInline('now');
    assert.equal(t.elBtnSpeak.disabled, false);
    t.elBtnSpeak.click();
    assert.deepEqual(t.spokenCalls[1], { text: 'Necesito agua now', isFullSentence: true, lang: 'es' });
  });

  it('ignores searchQuery for Speak, Undo, and Clear when the letter panel is closed', () => {
    const h = loadUniversalUndoHarness();
    h.sandbox.searchQuery = 'wat';
    h.sandbox.updateSentenceActionButtons();
    assert.equal(h.elBtnSpeak.disabled, true);
    assert.equal(h.elBtnUndo.disabled, true);
    assert.equal(h.elBtnClear.disabled, true);

    h.sandbox.handleSpeakSentence();
    assert.deepEqual(h.spokenCalls, []);

    h.addWord('Hello');
    h.sandbox.searchQuery = 'wat';
    h.sandbox.renderSentenceBar();
    assert.equal(h.elBtnSpeak.disabled, false);
    assert.equal(h.elBtnUndo.disabled, false);
    assert.equal(h.elBtnClear.disabled, false);
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');

    h.elBtnSpeak.click();
    assert.deepEqual(h.spokenCalls, [{ text: 'Hello', isFullSentence: true, lang: 'en' }]);

    h.elBtnUndo.click();
    assert.deepEqual(h.getTokenTexts(), []);
    assert.equal(h.getSearchQuery(), 'wat');
    assert.equal(h.elBtnSpeak.disabled, true);
    assert.equal(h.elBtnUndo.disabled, true);
    assert.equal(h.elBtnClear.disabled, true);
  });

  it('updates aria-label across letter input, deletion down to empty, finder open/close, Clear, support-level change, and language change', () => {
    const h = loadUniversalUndoHarness();

    // Initial state
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');

    // Finder open (empty) -> still 'Undo last word'
    h.sandbox.setSearchOpen(true, false);
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');

    // Letter input -> 'Delete last letter'
    h.typeInline('ca');
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Delete last letter');
    assert.equal(h.elBtnUndo.disabled, false);

    // Deletion down to empty -> 'Undo last word'
    h.elBtnUndo.click(); // 'c'
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Delete last letter');
    h.elBtnUndo.click(); // ''
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');
    assert.equal(h.elBtnUndo.disabled, true);

    // Finder close clears letters and resets aria-label
    h.tapLetter('b');
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Delete last letter');
    h.elBtnSearchClose.click();
    assert.equal(h.getSearchOpen(), false);
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');
    assert.equal(h.elBtnUndo.disabled, true);

    // Clear resets tokens, letters, disabled state, and aria-label
    h.addWord('I');
    h.sandbox.setSearchOpen(true, false);
    h.tapLetter('m');
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Delete last letter');
    h.elBtnClear.click();
    assert.deepEqual(h.getTokenTexts(), []);
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elBtnUndo.disabled, true);
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');

    // Support-level change while letters are active closes finder and resets aria-label
    h.addWord('I');
    h.sandbox.setSearchOpen(true, false);
    h.tapLetter('r');
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Delete last letter');
    h.sandbox.setSupportLevel('essential');
    assert.equal(h.getSearchOpen(), false);
    assert.equal(h.getSearchQuery(), '');
    assert.equal(h.elBtnUndo.disabled, false, 'Sentence token remains undoable after support-level switch');
    assert.equal(h.elBtnUndo.getAttribute('aria-label'), 'Undo last word');

    // Restore standard level and verify language changes update both aria-label variants
    h.sandbox.setSupportLevel('standard');
    h.sandbox.setSearchOpen(true, false);
    h.tapLetter('a');

    for (const { code } of SUPPORTED_LANGUAGES) {
      h.sandbox.prefs.lang = code;
      h.sandbox.applyLanguageAndTheme();
      const ui = getUiStrings(code);
      const expectedDelete = ui.deleteLastLetter || 'Delete last letter';
      assert.equal(
        h.elBtnUndo.getAttribute('aria-label'),
        expectedDelete,
        `${code}: expected delete-letter aria-label`
      );
    }

    // Clear letters and verify language changes update normal Undo aria-label
    h.elBtnInlineFilterClear.click();
    assert.equal(h.getSearchQuery(), '');
    for (const { code } of SUPPORTED_LANGUAGES) {
      h.sandbox.prefs.lang = code;
      h.sandbox.applyLanguageAndTheme();
      const ui = getUiStrings(code);
      const expectedUndo = ui.undoLastWord || 'Undo last word';
      assert.equal(
        h.elBtnUndo.getAttribute('aria-label'),
        expectedUndo,
        `${code}: expected undo-word aria-label`
      );
    }
  });
});
