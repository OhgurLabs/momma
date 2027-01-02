import {
  DEFAULT_TAB_IDS,
  TOPIC_BOARD_IDS,
  SUPPORTED_LANGUAGES,
  getLanguageMeta,
  getUiStrings,
  getLocalizedBoards,
  getLocalizedPredictions,
  getPredictionContextLabel,
  formatLocalizedSentence,
  translateTokens,
  recordLearnedSentence,
  normalizeKey,
  PREDICTION_RULES,
  paginateItems,
  resolvePeopleList,
  addPerson,
  renamePerson,
  movePerson,
  removePerson,
  resetPeopleList,
} from './predictions.js';
import {
  DEFAULT_VOICE_ENGINE,
  createNeuralTTS,
  normalizeEngine,
  getNeuralVoicesForLang,
  getDefaultNeuralVoice,
} from './tts-neural.js';
import { searchVocabulary, rankLetterWordChips } from './search-vocab.js';
import {
  PAIN_LEVELS,
  PAIN_FACE_MAP,
  getPainSeverity,
  resolveFaceToLevel,
  formatPainSentence,
} from './pain-scale.js';
import {
  PAIN_FACES,
  PAIN_FACE_CAPTIONS,
  PAIN_FACE_CAPTION_KEYS,
} from './pain-faces.js';

const STORAGE_KEY = 'momma-voice-state-v2';
const PREDICTION_SEARCH_WORDS = (() => {
  const set = new Set();
  if (PREDICTION_RULES && typeof PREDICTION_RULES === 'object') {
    for (const [k, arr] of Object.entries(PREDICTION_RULES)) {
      for (const w of k.split(/\s+/)) if (w.length >= 2) set.add(w);
      if (Array.isArray(arr)) {
        for (const phrase of arr) {
          if (typeof phrase !== 'string') continue;
          set.add(phrase);
          for (const w of phrase.split(/\s+/)) if (w.length >= 2) set.add(w);
        }
      }
    }
  }
  return [...set];
})();

const defaultPrefs = {
  lang: 'en',
  speakLang: 'same',
  supportLevel: 'standard',
  speakOnTap: true,
  rate: 0.92,
  volume: 1.0,
  voiceName: '',
  voiceEngine: DEFAULT_VOICE_ENGINE,
  kokoroVoiceId: 'af_heart',
  piperVoiceId: 'en_US-hfc_female-medium',
  cachedNeuralVoices: {
    kokoro: [],
    piper: [],
  },
  theme: 'classic',
  cols: 'auto',
  navigationMode: 'scrolling',
  navModeExplicit: false,
  painScaleStyle: 'faces',
  peopleList: resolvePeopleList({}),
  customPeople: [],
  customBoardWords: {}, // { [boardId]: [{ text, speakText?, instantSpeak?, role? }] } — strictly local to this device
  pinnedTopics: [],
  customRules: {},
  learnedTransitions: {},
  history: [],
};

function normalizeCachedNeuralVoices(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    kokoro: Array.isArray(src.kokoro)
      ? [...new Set(src.kokoro.map(v => String(v || '').trim()).filter(Boolean))]
      : [],
    piper: Array.isArray(src.piper)
      ? [...new Set(src.piper.map(v => String(v || '').trim()).filter(Boolean))]
      : [],
  };
}

function normalizeSpeakLang(value) {
  if (value === 'same' || value === '' || value == null) return 'same';
  return SUPPORTED_LANGUAGES.some(l => l.code === value) ? value : 'same';
}

function getHistoryEntryText(entry) {
  if (typeof entry === 'string') return entry;
  if (entry && typeof entry === 'object' && typeof entry.text === 'string') return entry.text;
  return '';
}

function getHistoryEntryLang(entry) {
  if (entry && typeof entry === 'object' && typeof entry.lang === 'string'
    && SUPPORTED_LANGUAGES.some(l => l.code === entry.lang)) {
    return entry.lang;
  }
  return null;
}

function normalizeHistoryEntry(entry) {
  if (typeof entry === 'string') {
    const clean = entry.trim();
    return clean || null;
  }
  if (!entry || typeof entry !== 'object') return null;
  const text = typeof entry.text === 'string' ? entry.text.trim() : '';
  if (!text) return null;
  const lang = getHistoryEntryLang(entry);
  const tokens = Array.isArray(entry.tokens)
    ? entry.tokens
        .filter(t => t && typeof t === 'object' && typeof t.text === 'string' && t.text.trim())
        .map(t => buildTokenObject(t))
    : [];
  const normalized = { text };
  if (lang) normalized.lang = lang;
  if (tokens.length > 0) normalized.tokens = tokens;
  return normalized;
}

function buildHistoryEntry(formatted, lang, tokens) {
  const cleanText = String(formatted || '').trim();
  const validLang = SUPPORTED_LANGUAGES.some(l => l.code === lang) ? lang : null;
  const clonedTokens = Array.isArray(tokens)
    ? tokens
        .filter(t => t && typeof t === 'object' && typeof t.text === 'string' && t.text.trim())
        .map(t => buildTokenObject(t))
    : [];
  const entry = { text: cleanText };
  if (validLang) entry.lang = validLang;
  if (clonedTokens.length > 0) entry.tokens = clonedTokens;
  return entry;
}

function isSameHistoryEntry(existing, incoming) {
  const existingText = getHistoryEntryText(existing);
  const incomingText = getHistoryEntryText(incoming);
  if (normalizeKey(existingText) !== normalizeKey(incomingText)) return false;
  const existingLang = getHistoryEntryLang(existing);
  const incomingLang = getHistoryEntryLang(incoming);
  return existingLang === null || incomingLang === null || existingLang === incomingLang;
}

const ESSENTIAL_URGENT_CONCEPT_IDS = [
  'urgent.restroom',
  'urgent.nurse',
  'urgent.pain',
  'urgent.water',
];
const ESSENTIAL_REPLY_CONCEPT_IDS = [
  'reply.yes',
  'reply.no',
];

const SUPPORT_LEVEL_CONFIG = {
  essential: {
    id: 'essential',
    features: {
      search: false,
      history: false,
      keyboard: false,
      preview: false,
      fullscreen: true,
      translation: false,
      inlineFilter: false,
      nextWordsTab: false,
      advancedTabs: false,
      topics: false,
      mommaTab: false,
      quickEditPeople: false,
      customCols: false,
    },
  },
  standard: {
    id: 'standard',
    features: {
      search: false,
      history: false,
      keyboard: false,
      preview: false,
      fullscreen: true,
      translation: false,
      inlineFilter: true,
      nextWordsTab: true,
      advancedTabs: false,
      topics: false,
      mommaTab: true,
      quickEditPeople: true,
      customCols: true,
    },
  },
  full: {
    id: 'full',
    features: {
      search: true,
      history: true,
      keyboard: true,
      preview: true,
      fullscreen: true,
      translation: true,
      inlineFilter: true,
      nextWordsTab: true,
      advancedTabs: true,
      topics: true,
      mommaTab: true,
      quickEditPeople: true,
      customCols: true,
    },
  },
};

function normalizeSupportLevel(value) {
  if (value === 'essential' || value === 'standard' || value === 'full') return value;
  return 'standard';
}

function normalizePainScaleStyle(value) {
  return value === 'numbers' ? 'numbers' : 'faces';
}

function normalizePrefs(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return {
      ...defaultPrefs,
      cachedNeuralVoices: { kokoro: [], piper: [] },
      peopleList: resolvePeopleList({}),
    };
  }
  const legacyCustomPeople = Array.isArray(parsed.customPeople) ? parsed.customPeople : [];
  const peopleList = resolvePeopleList({
    peopleList: Array.isArray(parsed.peopleList) ? parsed.peopleList : undefined,
    customPeople: legacyCustomPeople,
  });
  return {
    ...defaultPrefs,
    ...parsed,
    lang: SUPPORTED_LANGUAGES.some(l => l.code === parsed.lang) ? parsed.lang : 'en',
    speakLang: normalizeSpeakLang(parsed.speakLang),
    supportLevel: normalizeSupportLevel(parsed.supportLevel),
    voiceEngine: normalizeEngine(parsed.voiceEngine),
    kokoroVoiceId: typeof parsed.kokoroVoiceId === 'string' && parsed.kokoroVoiceId.trim()
      ? parsed.kokoroVoiceId.trim()
      : defaultPrefs.kokoroVoiceId,
    piperVoiceId: typeof parsed.piperVoiceId === 'string' && parsed.piperVoiceId.trim()
      ? parsed.piperVoiceId.trim()
      : defaultPrefs.piperVoiceId,
    cachedNeuralVoices: normalizeCachedNeuralVoices(parsed.cachedNeuralVoices),
    navigationMode: (parsed.navigationMode === 'paging' && parsed.navModeExplicit === true) ? 'paging' : 'scrolling',
    navModeExplicit: Boolean(parsed.navModeExplicit),
    painScaleStyle: normalizePainScaleStyle(parsed.painScaleStyle),
    peopleList,
    customPeople: Array.isArray(parsed.peopleList) ? [] : legacyCustomPeople,
    customBoardWords: parsed.customBoardWords && typeof parsed.customBoardWords === 'object' ? parsed.customBoardWords : {},
    pinnedTopics: Array.isArray(parsed.pinnedTopics)
      ? TOPIC_BOARD_IDS.filter(id => parsed.pinnedTopics.includes(id))
      : [],
    customRules: parsed.customRules && typeof parsed.customRules === 'object' ? parsed.customRules : {},
    learnedTransitions: parsed.learnedTransitions && typeof parsed.learnedTransitions === 'object' ? parsed.learnedTransitions : {},
    history: Array.isArray(parsed.history)
      ? parsed.history.map(normalizeHistoryEntry).filter(Boolean)
      : [],
  };
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizePrefs(null);
    return normalizePrefs(JSON.parse(raw));
  } catch {
    return normalizePrefs(null);
  }
}

let prefs = loadPrefs();
let tokenObjects = [];
let activeTab = 'starters';
let currentPage = 1;
let searchOpen = false;
let searchQuery = '';
let previewMode = false;
let selectedPreviewItem = null;
let allVoices = [];
let lastTapKey = '';
let lastTapAt = 0;
let lastMissingVoiceToastKey = '';
let lastMissingVoiceToastAt = 0;
let activeUtterance = null;
let speakPulseTimeout = null;
let isDownloadingVoice = false;
let lastDownloadError = '';
let editingPersonIndex = -1;
let confirmingResetPeople = false;
let confirmingResetSettings = false;

function savePrefs() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch {}
}

function clampVolume(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1.0;
  return Math.max(0, Math.min(1, Math.round(n * 100) / 100));
}

function getTokenTexts() {
  return tokenObjects
    .map(t => t.text)
    .filter(Boolean);
}

function buildTokenObject(item, { forceCustom = false, forcePerson = false } = {}) {
  const rawText = String(item?.text || '').trim();
  const rawSpeak = item?.speakText ? String(item.speakText).trim() : '';
  const isCustom = Boolean(forceCustom || item?.isCustom === true);
  const hasConcept = typeof item?.conceptId === 'string' && item.conceptId.trim().length > 0;
  const isPerson = !isCustom && Boolean(
    forcePerson
    || item?.isPerson === true
    || (item?.role === 'person' && !hasConcept)
  );
  return {
    text: rawText,
    ...(rawSpeak ? { speakText: rawSpeak } : {}),
    ...(hasConcept && !isCustom ? { conceptId: item.conceptId.trim() } : {}),
    ...(isPerson ? { isPerson: true } : {}),
    ...(isCustom ? { isCustom: true } : {}),
    ...(item?.instantSpeak ? { instantSpeak: true } : {}),
  };
}

function getEffectiveSpeakLang() {
  if (typeof isSupportFeatureEnabled === 'function' && !isSupportFeatureEnabled('translation')) {
    return prefs.lang;
  }
  const sl = normalizeSpeakLang(prefs.speakLang);
  if (sl === 'same') return prefs.lang;
  return sl;
}

function isTranslationActive() {
  if (typeof isSupportFeatureEnabled === 'function' && !isSupportFeatureEnabled('translation')) {
    return false;
  }
  const sl = normalizeSpeakLang(prefs.speakLang);
  return sl !== 'same' && sl !== prefs.lang;
}

const elGrid = document.getElementById('tile-grid');
const elTabs = document.getElementById('category-tabs');
const elSentenceDisplay = document.getElementById('sentence-display');
const elSentenceContent = document.getElementById('sentence-content');
const elSentenceTranslation = document.getElementById('sentence-translation');
const elSentenceTranslationBadge = document.getElementById('sentence-translation-badge');
const elSentenceTranslationText = document.getElementById('sentence-translation-text');
const elSentenceUntranslatedNote = document.getElementById('sentence-untranslated-note');
const elBtnFlipLangs = document.getElementById('btn-flip-langs');
const elFlipLangCodes = document.getElementById('flip-lang-codes');
const elModeBadge = document.getElementById('mode-badge');
const elBtnSpeak = document.getElementById('btn-speak');
const elBtnUndo = document.getElementById('btn-undo');
const elBtnClear = document.getElementById('btn-clear');
const elBtnTheme = document.getElementById('btn-theme');
const elThemeIcon = document.getElementById('theme-icon');
const elBtnFullscreen = document.getElementById('btn-fullscreen');
const elFullscreenIcon = document.getElementById('fullscreen-icon');
const elLblFullscreen = document.getElementById('lbl-fullscreen');
const elPaginationBar = document.getElementById('pagination-bar');
const elBtnPrevPage = document.getElementById('btn-prev-page');
const elBtnNextPage = document.getElementById('btn-next-page');
const elLblPrevPage = document.getElementById('lbl-prev-page');
const elLblNextPage = document.getElementById('lbl-next-page');
const elPageIndicator = document.getElementById('page-indicator');
const elSearchBar = document.getElementById('search-bar');
const elInlineLetterInput = document.getElementById('inline-letter-input');
const elBtnInlineFilterClear = document.getElementById('btn-inline-filter-clear');
const elBtnNativeKeyboard = document.getElementById('btn-native-keyboard');
const elBtnSearchClose = document.getElementById('btn-search-close');
const elSearchWordOptions = document.getElementById('search-word-options');
const elBtnLettersPrev = document.getElementById('btn-letters-prev');
const elBtnLettersNext = document.getElementById('btn-letters-next');
const elBtnPreviewMode = document.getElementById('btn-preview-mode');
const elWordPreviewBar = document.getElementById('word-preview-bar');
const elBtnPreviewAdd = document.getElementById('btn-preview-add');
const elBtnPreviewHone = document.getElementById('btn-preview-hone');
const elBtnPreviewClear = document.getElementById('btn-preview-clear');
const elWordPreviewLabel = document.getElementById('word-preview-label');
const elWordPreviewOptions = document.getElementById('word-preview-options');
const elBtnPreviewPrev = document.getElementById('btn-preview-prev');
const elBtnPreviewNext = document.getElementById('btn-preview-next');
const elBtnQuickEditPeople = document.getElementById('btn-quick-edit-people');
const elBtnBackTopics = document.getElementById('btn-back-topics');
const elToast = document.getElementById('toast');
const elBtnPain = document.getElementById('btn-pain');
const elPainPanel = document.getElementById('pain-panel');
const elPainTitle = document.getElementById('pain-panel-title');
const elPainInstructions = document.getElementById('pain-instructions');
const elPainResult = document.getElementById('pain-result');
const elPainResultText = document.getElementById('pain-result-text');
const elPainResultSeverity = document.getElementById('pain-result-severity');
const elPainFaceRow = document.getElementById('pain-face-row');
const elPainNumberGrid = document.getElementById('pain-number-grid');
const elBtnPainRepeat = document.getElementById('btn-pain-repeat');
const elBtnPainChange = document.getElementById('btn-pain-change');
const elBtnPainClose = document.getElementById('btn-pain-close');
const elBtnPainBack = document.getElementById('btn-pain-back');
const elPainDisclaimer = document.getElementById('pain-disclaimer');

// Pain response state lives strictly in memory; never persisted or added to composed sentence.
let painOpen = false;
let painSelectedLevel = null;
let painReturnFocusEl = null;
let painGridFocusIndex = 0;

const phoneMediaQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(max-width: 720px)')
  : null;

function isPhoneViewport() {
  return phoneMediaQuery ? phoneMediaQuery.matches : window.innerWidth <= 720;
}

const coarsePointerQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(pointer: coarse)')
  : null;

// Phones in either orientation, unfolded phones, and tablets: an on-screen
// keyboard would cover the big A–Z buttons and the word tiles.
function usesOnScreenKeyboard() {
  return isPhoneViewport() || Boolean(coarsePointerQuery?.matches);
}

function normalizeColsPref(value) {
  if (value === 'auto' || value === '' || value == null) return 'auto';
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 1 || n > 10) return 'auto';
  return n;
}

function getViewportWidth() {
  return typeof window !== 'undefined' && Number.isFinite(window.innerWidth) ? window.innerWidth : 1024;
}

function getViewportHeight() {
  return typeof window !== 'undefined' && Number.isFinite(window.innerHeight) ? window.innerHeight : 768;
}

function getViewportMaxCols(width = getViewportWidth()) {
  if (width <= 430) return 4;   // Compact phone / Fold cover screen
  if (width <= 620) return 5;   // Large phone / phablet
  if (width <= 820) return 8;   // Unfolded Fold / iPad Mini portrait
  return 10;                    // Fold landscape / iPad / iPad Pro / Desktop
}

function getAutoCols(width = getViewportWidth(), tab = activeTab) {
  if (width <= 600) return 2;
  return tab === 'momma' ? 5 : 4;
}

function getActiveCols() {
  const w = getViewportWidth();
  const maxSafe = getViewportMaxCols(w);
  const pref = normalizeColsPref(prefs.cols);
  const level = typeof normalizeSupportLevel === 'function'
    ? normalizeSupportLevel(prefs.supportLevel)
    : (prefs.supportLevel === 'essential' || prefs.supportLevel === 'full' ? prefs.supportLevel : 'full');
  let requested;
  if (level === 'essential') {
    requested = pref === 'auto' ? 2 : Math.max(1, Math.min(pref, 2));
  } else {
    requested = pref === 'auto' ? getAutoCols(w, activeTab) : pref;
  }
  let cols = Math.max(1, Math.min(requested, maxSafe));
  if (level === 'essential') {
    cols = Math.max(1, Math.min(cols, 2));
  }
  const isFiltering = (typeof isFilterActive === 'function')
    ? isFilterActive()
    : ((typeof searchOpen !== 'undefined' && Boolean(searchOpen))
      || (typeof searchQuery !== 'undefined' && String(searchQuery).trim().length > 0));
  if (isFiltering) {
    const searchCap = w <= 600 ? 2 : w <= 900 ? 4 : 6;
    cols = Math.min(cols, searchCap);
  }
  return cols;
}

function getGridRows(cols = getActiveCols(), width = getViewportWidth(), height = getViewportHeight()) {
  if (width <= 600) {
    return height <= 620 ? 5 : 6;
  }
  if (cols <= 2) return height >= 850 ? 4 : 3;
  if (width >= 620 && height >= 900) return 4;
  return 3;
}

function getColsTier(cols) {
  if (cols <= 2) return 'xl';
  if (cols <= 5) return 'lg';
  if (cols <= 7) return 'md';
  return 'dense';
}

function updateGridColsNote() {
  const note = document.getElementById('grid-cols-note');
  if (!note) return;
  const w = getViewportWidth();
  const maxSafe = getViewportMaxCols(w);
  const pref = normalizeColsPref(prefs.cols);
  const level = typeof normalizeSupportLevel === 'function'
    ? normalizeSupportLevel(prefs.supportLevel)
    : 'full';
  const effective = getActiveCols();
  if (level === 'essential') {
    note.textContent = `Essential level locks buttons to giant 1–2 columns (showing ${effective} ${effective === 1 ? 'column' : 'columns'}). Switch to Standard or Full for 1–10 columns.`;
  } else if (pref === 'auto') {
    note.textContent = `Auto mode: showing ${effective} columns on this screen (max ${maxSafe} here, up to 10 on wide tablets)`;
  } else if (pref > maxSafe) {
    note.textContent = `Showing ${effective} columns on this screen (up to ${pref} when unfolded or on iPad/tablet)`;
  } else {
    note.textContent = `Showing ${effective} columns on this screen (${effective <= 2 ? 'extra large' : effective >= 8 ? 'high density' : 'balanced'} buttons)`;
  }
}

function getPageSize() {
  const hasPreview = typeof selectedPreviewItem !== 'undefined' && Boolean(selectedPreviewItem);
  const cols = getActiveCols();
  const isFiltering = (typeof isFilterActive === 'function')
    ? isFilterActive()
    : ((typeof searchOpen !== 'undefined' && Boolean(searchOpen))
      || (typeof searchQuery !== 'undefined' && String(searchQuery).trim().length > 0));
  if (isFiltering) {
    if (isPhoneViewport()) return hasPreview ? Math.max(4, cols * 2) : Math.max(6, cols * 3);
    return Math.max(8, cols * 2);
  }
  if (hasPreview && isPhoneViewport()) return Math.max(4, cols * 3);
  return Math.max(cols, cols * getGridRows(cols));
}

// ── Viewport-Fitting Scrolling Metrics (Tablet/Laptop/Desktop > 720px) ──
const SCROLL_MIN_COMFORT_ROW_PX = 110;
const SCROLL_MAX_ROW_PX = 148;
const SCROLL_STRETCH_PAD_BOTTOM_PX = 6;
const SCROLL_FALLBACK_CHROME_PX = 244;
const BASE_SAFE_TOP_MIN_PX = 10;
const BASE_SAFE_BOTTOM_MIN_PX = 12;

function getReservedSafeAreaExtraPx() {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return 0;
  if (typeof document === 'undefined' || !document.documentElement) return 0;
  try {
    const cs = window.getComputedStyle(document.documentElement);
    const parsePx = (name) => {
      const val = parseFloat(cs?.getPropertyValue?.(name) || '');
      return Number.isFinite(val) && val > 0 ? val : 0;
    };
    const safeTop = parsePx('--safe-top');
    const safeBottom = parsePx('--safe-bottom');
    const bottomMin = parsePx('--safe-bottom-min') || BASE_SAFE_BOTTOM_MIN_PX;
    return safeTop + Math.max(0, safeBottom - bottomMin);
  } catch {
    return 0;
  }
}

function getGridGapPx(cols) {
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function' && elGrid) {
    try {
      const cs = window.getComputedStyle(elGrid);
      const parsed = parseFloat(cs?.rowGap || cs?.gap || '');
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    } catch {}
  }
  if (cols >= 8) return 6;
  if (cols >= 6) return 8;
  return 12;
}

function getGridPaddingTopPx() {
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function' && elGrid) {
    try {
      const cs = window.getComputedStyle(elGrid);
      const parsed = parseFloat(cs?.paddingTop || '');
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    } catch {}
  }
  return 0;
}

function clearScrollingGridMetrics() {
  if (!elGrid) return;
  if (typeof elGrid.removeAttribute === 'function') {
    elGrid.removeAttribute('data-scroll-fit');
  } else if (elGrid.dataset) {
    delete elGrid.dataset.scrollFit;
  }
  elGrid.style?.removeProperty?.('--scroll-rows');
  elGrid.style?.removeProperty?.('--scroll-row-height');
}

function updateScrollingGridMetrics(itemCount) {
  if (!elGrid) return null;
  const w = getViewportWidth();
  const h = getViewportHeight();
  const isPaging = prefs.navigationMode === 'paging';
  const isDrawerOpen = typeof searchOpen !== 'undefined' && Boolean(searchOpen);
  const isSearching = isDrawerOpen
    || (typeof searchQuery !== 'undefined' && String(searchQuery).trim().length > 0);
  const isTopicsHub = !isSearching && activeTab === 'topics';
  const isScrolling = !isPaging;
  const isCompactLandscape = h <= 520 && w > h;

  if (!isScrolling || isTopicsHub || w <= 720 || isCompactLandscape) {
    clearScrollingGridMetrics();
    return {
      mode: 'default',
      fit: null,
      cols: getActiveCols(),
      rows: 0,
      visibleFitRows: 0,
      rowHeight: 0,
      availableHeight: 0,
      gap: 0,
    };
  }

  const count = Number.isFinite(itemCount) && itemCount >= 0
    ? Math.floor(itemCount)
    : (elGrid.children ? elGrid.children.length : (Number.isFinite(elGrid.childElementCount) ? elGrid.childElementCount : 0));

  if (count <= 0) {
    clearScrollingGridMetrics();
    return {
      mode: 'empty',
      fit: null,
      cols: getActiveCols(),
      rows: 0,
      visibleFitRows: 0,
      rowHeight: 0,
      availableHeight: 0,
      gap: 0,
    };
  }

  const cols = Math.max(1, getActiveCols());
  const rows = Math.max(1, Math.ceil(count / cols));
  const gap = getGridGapPx(cols);
  const padTop = getGridPaddingTopPx();

  let availableHeight = Number(elGrid.clientHeight) || 0;
  let fallbackSafeAreaExtra = 0;
  if (availableHeight <= 0) {
    const hasPreview = typeof selectedPreviewItem !== 'undefined' && Boolean(selectedPreviewItem);
    let chromeHeight = SCROLL_FALLBACK_CHROME_PX;
    if (isDrawerOpen) {
      chromeHeight += 204;
      if (h <= 820) chromeHeight -= 68;
    }
    if (hasPreview) {
      chromeHeight += 110;
    }
    // Only subtract safe-area inset beyond baseline minimums in the unmeasured fallback.
    // When elGrid.clientHeight > 0, flex layout already excludes .app-shell safe-area padding.
    fallbackSafeAreaExtra = getReservedSafeAreaExtraPx();
    chromeHeight += fallbackSafeAreaExtra;
    availableHeight = Math.max(220, h - chromeHeight);
  }

  const innerHeight = Math.max(120, availableHeight - padTop - SCROLL_STRETCH_PAD_BOTTOM_PX);
  const maxRowsAtMin = Math.floor((innerHeight + gap) / (SCROLL_MIN_COMFORT_ROW_PX + gap));
  const visibleFitRows = Math.max(2, Math.min(6, maxRowsAtMin));
  const exactFitScrollRow = Math.floor((innerHeight - (visibleFitRows - 1) * gap) / visibleFitRows);
  const scrollRowHeight = Math.max(SCROLL_MIN_COMFORT_ROW_PX, Math.min(SCROLL_MAX_ROW_PX, exactFitScrollRow));
  const stretchedRowHeight = Math.floor((innerHeight - (rows - 1) * gap) / rows);
  const fit = (!isSearching && rows <= visibleFitRows) ? 'stretch' : 'scroll';
  const rowHeight = fit === 'stretch' ? stretchedRowHeight : scrollRowHeight;

  if (elGrid.dataset) {
    if (elGrid.dataset.scrollFit !== fit) elGrid.dataset.scrollFit = fit;
  } else if (typeof elGrid.setAttribute === 'function') {
    elGrid.setAttribute('data-scroll-fit', fit);
  }
  const rowsStr = String(rows);
  const rowHeightPx = `${rowHeight}px`;
  if (elGrid.style && typeof elGrid.style.setProperty === 'function') {
    const prevRows = typeof elGrid.style.getPropertyValue === 'function'
      ? elGrid.style.getPropertyValue('--scroll-rows')
      : null;
    if (prevRows !== rowsStr) elGrid.style.setProperty('--scroll-rows', rowsStr);
    const prevRowHeight = typeof elGrid.style.getPropertyValue === 'function'
      ? elGrid.style.getPropertyValue('--scroll-row-height')
      : null;
    if (prevRowHeight !== rowHeightPx) elGrid.style.setProperty('--scroll-row-height', rowHeightPx);
  }

  return {
    mode: 'scrolling',
    fit,
    cols,
    rows,
    visibleFitRows,
    rowHeight,
    availableHeight,
    innerHeight,
    gap,
    safeAreaExtraPx: fallbackSafeAreaExtra,
  };
}

function resetToFirstPage() {
  currentPage = 1;
  elGrid.scrollTop = 0;
}

let toastTimer = null;
function showToast(msg, durationMs = 2400) {
  elToast.textContent = msg;
  elToast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { elToast.hidden = true; }, durationMs);
}

// ── Fullscreen Capability & Toggle ─────────────────────
const FULLSCREEN_EXPAND_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
const FULLSCREEN_COMPRESS_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
const HOME_SCREEN_TIP_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>';

let standaloneMediaQuery = null;
try {
  standaloneMediaQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(display-mode: standalone)')
    : null;
} catch {
  standaloneMediaQuery = null;
}

function isStandaloneMode(win = (typeof window !== 'undefined' ? window : null), nav = (typeof navigator !== 'undefined' ? navigator : null)) {
  let displayModeStandalone = false;
  try {
    displayModeStandalone = Boolean(
      win && typeof win.matchMedia === 'function' && win.matchMedia('(display-mode: standalone)')?.matches
    );
  } catch {
    displayModeStandalone = false;
  }
  const iosStandalone = Boolean(nav && nav.standalone === true);
  return displayModeStandalone || iosStandalone;
}

function isIPhoneDevice(nav = (typeof navigator !== 'undefined' ? navigator : null)) {
  if (!nav) return false;
  return /iPhone|iPod/i.test(String(nav.userAgent || ''));
}

function isAndroidDevice(nav = (typeof navigator !== 'undefined' ? navigator : null)) {
  if (!nav) return false;
  return /Android/i.test(String(nav.userAgent || ''));
}

function isIPadDevice(nav = (typeof navigator !== 'undefined' ? navigator : null)) {
  if (!nav) return false;
  const ua = String(nav.userAgent || '');
  // iPadOS 13+ defaults to a desktop Macintosh UA; only the touch points give it away.
  return /iPad/i.test(ua) || (/Macintosh/i.test(ua) && Number(nav.maxTouchPoints) > 1);
}

// Localized install guidance for mobile browsers without usable fullscreen; '' elsewhere.
function getInstallTip(nav = (typeof navigator !== 'undefined' ? navigator : null), win = (typeof window !== 'undefined' ? window : null)) {
  // The native wrapper is already installed.
  if (win && win.MommaNativeTTS) return '';
  const ui = getUiStrings(typeof prefs !== 'undefined' ? prefs.lang : 'en');
  if (isIPhoneDevice(nav) || isIPadDevice(nav)) return ui.fullscreenIosFallback;
  if (isAndroidDevice(nav)) return ui.fullscreenAndroidFallback;
  return '';
}

function getFullscreenElement(doc = (typeof document !== 'undefined' ? document : null)) {
  if (!doc) return null;
  return doc.fullscreenElement || doc.webkitFullscreenElement || null;
}

function getFullscreenApiSupport(doc = (typeof document !== 'undefined' ? document : null)) {
  const el = doc ? doc.documentElement : null;
  const canStandard = Boolean(
    el && typeof el.requestFullscreen === 'function'
    && doc && typeof doc.exitFullscreen === 'function'
    && doc.fullscreenEnabled !== false
  );
  const canWebkit = Boolean(
    el && typeof el.webkitRequestFullscreen === 'function'
    && doc && typeof doc.webkitExitFullscreen === 'function'
    && doc.webkitFullscreenEnabled !== false
  );
  return { canStandard, canWebkit };
}

function getFullscreenCapability({ doc, win, nav } = {}) {
  const d = doc !== undefined ? doc : (typeof document !== 'undefined' ? document : null);
  const w = win !== undefined ? win : (typeof window !== 'undefined' ? window : null);
  const n = nav !== undefined ? nav : (typeof navigator !== 'undefined' ? navigator : null);

  const isFullscreen = Boolean(getFullscreenElement(d));
  const { canStandard, canWebkit } = getFullscreenApiSupport(d);

  // Installed: Android still shows its taskbar, so offer fullscreen there. Elsewhere there is
  // nothing left to hide. While fullscreen, the button always stays so the user can exit.
  const canHideTaskbar = isAndroidDevice(n) && (canStandard || canWebkit);
  if (isStandaloneMode(w, n) && !isFullscreen && !canHideTaskbar) {
    return { mode: 'hidden', visible: false, supported: false, isFullscreen: false, tip: '' };
  }

  if (canStandard || canWebkit || isFullscreen) {
    return { mode: 'api', visible: true, supported: true, isFullscreen, tip: '' };
  }

  const tip = getInstallTip(n, w);
  if (tip) {
    return { mode: 'tip', visible: true, supported: false, isFullscreen: false, tip };
  }

  return { mode: 'hidden', visible: false, supported: false, isFullscreen: false, tip: '' };
}

function updateFullscreenUI(opts) {
  if (!elBtnFullscreen) return;
  const setModeAttr = (mode) => {
    if (typeof elBtnFullscreen.setAttribute === 'function') {
      elBtnFullscreen.setAttribute('data-mode', mode);
    }
  };
  const clearPressed = () => {
    if (typeof elBtnFullscreen.removeAttribute === 'function') {
      elBtnFullscreen.removeAttribute('aria-pressed');
    }
  };

  if (typeof isSupportFeatureEnabled === 'function' && !isSupportFeatureEnabled('fullscreen')) {
    elBtnFullscreen.hidden = true;
    elBtnFullscreen.classList.toggle('is-active', false);
    elBtnFullscreen.classList.toggle('is-tip', false);
    setModeAttr('hidden');
    clearPressed();
    return;
  }
  const hasCtx = Boolean(opts && (opts.doc !== undefined || opts.win !== undefined || opts.nav !== undefined));
  const ctx = hasCtx ? { doc: opts.doc, win: opts.win, nav: opts.nav } : undefined;
  const ui = getUiStrings(typeof prefs !== 'undefined' ? prefs.lang : 'en');
  const cap = getFullscreenCapability(ctx);

  elBtnFullscreen.hidden = !cap.visible;
  setModeAttr(cap.mode);

  if (cap.mode === 'tip') {
    elBtnFullscreen.classList.toggle('is-active', false);
    elBtnFullscreen.classList.toggle('is-tip', true);
    clearPressed();
    elBtnFullscreen.setAttribute('aria-label', cap.tip);
    elBtnFullscreen.title = cap.tip;
    if (elFullscreenIcon) {
      elFullscreenIcon.innerHTML = HOME_SCREEN_TIP_SVG;
    }
    if (elLblFullscreen) {
      elLblFullscreen.textContent = cap.tip;
    }
    return;
  }

  elBtnFullscreen.classList.toggle('is-tip', false);

  if (cap.mode === 'hidden') {
    elBtnFullscreen.classList.toggle('is-active', false);
    clearPressed();
    return;
  }

  elBtnFullscreen.classList.toggle('is-active', cap.isFullscreen);
  elBtnFullscreen.setAttribute('aria-pressed', cap.isFullscreen ? 'true' : 'false');
  const label = cap.isFullscreen ? ui.fullscreenExit : ui.fullscreenEnter;
  elBtnFullscreen.setAttribute('aria-label', label);
  elBtnFullscreen.title = label;
  if (elFullscreenIcon) {
    elFullscreenIcon.innerHTML = cap.isFullscreen ? FULLSCREEN_COMPRESS_SVG : FULLSCREEN_EXPAND_SVG;
  }
  if (elLblFullscreen) {
    elLblFullscreen.textContent = label;
  }
}

async function toggleFullscreen({ doc = document, win = window, nav = navigator, onTip = showToast } = {}) {
  const cap = getFullscreenCapability({ doc, win, nav });
  if (cap.mode === 'hidden') {
    updateFullscreenUI({ doc, win, nav });
    return cap.mode;
  }
  if (cap.mode === 'tip') {
    updateFullscreenUI({ doc, win, nav });
    if (typeof onTip === 'function') onTip(cap.tip, 5000);
    return 'tip';
  }
  try {
    if (getFullscreenElement(doc)) {
      if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function' && doc.fullscreenEnabled !== false) {
        await doc.exitFullscreen();
        return 'exit';
      }
      if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
        return 'exit';
      }
      if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
        return 'exit';
      }
      return 'error';
    }
    const root = doc ? doc.documentElement : null;
    const { canStandard, canWebkit } = getFullscreenApiSupport(doc);
    if (canStandard) {
      if (isAndroidDevice(nav)) {
        try {
          await root.requestFullscreen({ navigationUI: 'hide' });
        } catch (err) {
          if (err && err.name === 'TypeError') {
            await root.requestFullscreen();
          } else {
            throw err;
          }
        }
      } else {
        await root.requestFullscreen();
      }
      return 'enter';
    }
    if (canWebkit) {
      await root.webkitRequestFullscreen();
      return 'enter';
    }
    return 'error';
  } catch {
    if (isIPhoneDevice(nav) && typeof onTip === 'function') {
      const ui = getUiStrings(typeof prefs !== 'undefined' ? prefs.lang : 'en');
      onTip(ui.fullscreenIosFallback, 5000);
      return 'tip';
    }
    return 'error';
  } finally {
    updateFullscreenUI({ doc, win, nav });
  }
}

// ── Voices & Language-Aware Speech Synthesis ───────────
function normalizeBcp47(tag) {
  return String(tag || '').trim().toLowerCase().replace(/_/g, '-');
}

function matchesLangPrefix(voiceLang, langCode) {
  const norm = normalizeBcp47(voiceLang);
  const prefix = normalizeBcp47(langCode).split('-')[0];
  if (!norm || !prefix) return false;
  return norm === prefix || norm.startsWith(`${prefix}-`);
}

function sortVoicesForLocale(voices, meta) {
  const preferredLocale = normalizeBcp47(meta.bcp47);
  const code = normalizeBcp47(meta.code);
  return [...voices].sort((a, b) => {
    const aLoc = normalizeBcp47(a?.lang);
    const bLoc = normalizeBcp47(b?.lang);
    const rank = (loc) => {
      if (loc === preferredLocale) return 0;
      if (loc === code) return 1;
      if (code === 'pt' && loc === 'pt-pt') return 2;
      return 3;
    };
    const rDiff = rank(aLoc) - rank(bLoc);
    if (rDiff !== 0) return rDiff;
    const aLocal = a?.localService ? 0 : 1;
    const bLocal = b?.localService ? 0 : 1;
    if (aLocal !== bLocal) return aLocal - bLocal;
    return String(a?.name || '').localeCompare(String(b?.name || ''));
  });
}

function getMatchingOSVoices(langCode = getEffectiveSpeakLang()) {
  const meta = getLanguageMeta(langCode);
  return allVoices.filter(v => matchesLangPrefix(v?.lang, meta.code));
}

function hasMissingOSVoice(langCode = getEffectiveSpeakLang()) {
  if (window.MommaNativeTTS && typeof window.MommaNativeTTS.speak === 'function') {
    return false;
  }
  if (!('speechSynthesis' in window) || allVoices.length === 0) {
    return false;
  }
  return getMatchingOSVoices(langCode).length === 0;
}

function hasCachedNeuralVoiceForLang(langCode = getEffectiveSpeakLang()) {
  const engine = normalizeEngine(prefs.voiceEngine);
  if (engine === 'os') return false;
  const voiceId = getSelectedNeuralVoiceId(engine, langCode);
  return Boolean(voiceId && neuralTTS.isVoiceCached(engine, voiceId));
}

function maybeToastMissingOSVoice(langCode) {
  const translating = isTranslationActive();
  if (translating && langCode !== getEffectiveSpeakLang()) return;
  if (!hasMissingOSVoice(langCode) || hasCachedNeuralVoiceForLang(langCode)) return;
  const now = Date.now();
  if (lastMissingVoiceToastKey === langCode && (now - lastMissingVoiceToastAt) < 8000) return;
  lastMissingVoiceToastKey = langCode;
  lastMissingVoiceToastAt = now;
  const meta = getLanguageMeta(langCode);
  if (translating) {
    showToast(`No built-in ${meta.name} voice — choose a Speak Language with a built-in voice`);
  } else {
    showToast(`No built-in ${meta.name} voice — try Two-Way Translation Mode`);
  }
}

function loadVoices() {
  if (!('speechSynthesis' in window)) return;
  const list = window.speechSynthesis.getVoices() || [];
  if (list.length > 0) {
    allVoices = list;
  }
  renderVoiceSelect();
}

function getVoicesForCurrentLang(langCode = getEffectiveSpeakLang()) {
  const meta = getLanguageMeta(langCode);
  const matched = getMatchingOSVoices(langCode);
  return matched.length > 0 ? sortVoicesForLocale(matched, meta) : allVoices;
}

// iOS lists novelty voices (Albert, Zarvox, Fred, …) as local en-US voices.
// sortVoicesForLocale then picks Albert, the first name. Samantha is the
// normal English voice on iPhone/iPad. Android is not gated through this.
const IOS_NOVELTY_VOICE_NAMES = [
  'albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos',
  'deranged', 'fred', 'good news', 'hysterical', 'jester', 'organ',
  'superstar', 'trinoids', 'whisper', 'wobble', 'zarvox',
];

function isAppleTouchVoiceDevice(nav = (typeof navigator !== 'undefined' ? navigator : null)) {
  if (!nav) return false;
  const ua = String(nav.userAgent || '');
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS 13+ desktop mode, same signal as isIPadDevice.
  return /Macintosh/i.test(ua) && Number(nav.maxTouchPoints) > 1;
}

function iosVoiceIdentity(v) {
  return `${v?.name || ''} ${v?.voiceURI || ''}`.toLowerCase();
}

function isIosNoveltyVoice(v) {
  const name = String(v?.name || '').trim().toLowerCase();
  const uri = String(v?.voiceURI || '').toLowerCase();
  return IOS_NOVELTY_VOICE_NAMES.some((n) => {
    const compact = n.replace(/ /g, '');
    return name === n || name.startsWith(`${n} `) || name.startsWith(`${n}(`) || uri.includes(compact);
  });
}

function isSamanthaVoice(v) {
  if (/\bsamantha\b/i.test(String(v?.name || ''))) return true;
  return /samantha/i.test(String(v?.voiceURI || ''));
}

function samanthaQualityRank(v) {
  const id = iosVoiceIdentity(v);
  // Web Speech does not drive Siri neural voices; they come out robotic.
  if (id.includes('siri')) return 9;
  if (id.includes('premium')) return 0;
  if (id.includes('enhanced')) return 1;
  return 2;
}

function pickIosSamantha(voices) {
  const found = voices.filter(isSamanthaVoice);
  found.sort((a, b) => samanthaQualityRank(a) - samanthaQualityRank(b)
    || String(a?.name || '').localeCompare(String(b?.name || '')));
  return found[0] || null;
}

function pickAutomaticLocalVoice(langCode = getEffectiveSpeakLang()) {
  const meta = getLanguageMeta(langCode);
  const matched = getMatchingOSVoices(langCode);
  if (matched.length === 0) return null;
  const localMatched = matched.filter(v => v.localService);
  const pool = localMatched.length > 0 ? localMatched : matched;
  if (normalizeBcp47(meta.code) === 'en' && isAppleTouchVoiceDevice()) {
    const samantha = pickIosSamantha(matched);
    if (samantha) return samantha;
    const natural = pool.filter(v => !isIosNoveltyVoice(v));
    if (natural.length) return sortVoicesForLocale(natural, meta)[0];
  }
  return sortVoicesForLocale(pool, meta)[0] || null;
}

function pickBestLocalVoice(langCode = getEffectiveSpeakLang()) {
  if (!allVoices.length && 'speechSynthesis' in window) {
    const list = window.speechSynthesis.getVoices() || [];
    if (list.length > 0) allVoices = list;
  }
  const matched = getMatchingOSVoices(langCode);
  if (matched.length === 0) return null;
  if (prefs.voiceName) {
    const exact = matched.find(v => v.name === prefs.voiceName);
    if (exact) return exact;
  }
  return pickAutomaticLocalVoice(langCode);
}

function speakWithOS(text, { lang = getEffectiveSpeakLang(), rate = prefs.rate, volume = prefs.volume, isFullSentence = false } = {}) {
  const clean = String(text || '').trim();
  if (!clean) return;
  const meta = getLanguageMeta(lang);
  const effectiveRate = Number(rate) || 0.92;
  const effectiveVolume = clampVolume(volume);

  if (window.MommaNativeTTS && typeof window.MommaNativeTTS.speak === 'function') {
    if (isFullSentence) pulseSpeakButton(true);
    window.MommaNativeTTS.speak(clean, effectiveRate, effectiveVolume, meta.bcp47);
    if (isFullSentence) {
      clearTimeout(speakPulseTimeout);
      speakPulseTimeout = setTimeout(() => pulseSpeakButton(false), 1200);
    }
    return;
  }

  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    showToast('Open in Chrome or Safari to enable speaker');
    return;
  }

  try {
    const synth = window.speechSynthesis;
    if (synth.paused) {
      try { synth.resume(); } catch {}
    }

    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = meta.bcp47;
    utter.rate = effectiveRate;
    utter.pitch = 1.0;
    utter.volume = effectiveVolume;
    const chosen = pickBestLocalVoice(lang);
    if (chosen) {
      utter.voice = chosen;
    } else if (allVoices.length > 0) {
      maybeToastMissingOSVoice(lang);
    }

    activeUtterance = utter;
    clearTimeout(speakPulseTimeout);

    if (isFullSentence) {
      pulseSpeakButton(true);
      speakPulseTimeout = setTimeout(() => pulseSpeakButton(false), Math.max(1500, clean.length * 110));
    }

    utter.onend = () => {
      if (activeUtterance === utter) activeUtterance = null;
      pulseSpeakButton(false);
    };
    utter.onerror = (ev) => {
      if (activeUtterance === utter) activeUtterance = null;
      pulseSpeakButton(false);
      if (ev && ev.error && ev.error !== 'interrupted' && ev.error !== 'canceled') {
        if (!chosen && allVoices.length > 0) {
          maybeToastMissingOSVoice(lang);
        } else {
          showToast('Check phone volume & open in Chrome/Safari');
        }
      }
    };

    if (synth.speaking || synth.pending) {
      synth.cancel();
      setTimeout(() => {
        try {
          if (synth.paused) synth.resume();
          synth.speak(utter);
        } catch {
          pulseSpeakButton(false);
        }
      }, 40);
    } else {
      synth.speak(utter);
    }
  } catch {
    pulseSpeakButton(false);
    showToast('Check volume & open in Chrome or Safari');
  }
}

const neuralTTS = createNeuralTTS({
  osFallback: speakWithOS,
});

function getSelectedNeuralVoiceId(engine = prefs.voiceEngine, langCode = prefs.lang) {
  const eng = normalizeEngine(engine);
  if (eng === 'os') return '';
  const voices = getNeuralVoicesForLang(eng, langCode);
  if (voices.length === 0) return '';
  const preferred = eng === 'kokoro' ? prefs.kokoroVoiceId : prefs.piperVoiceId;
  if (preferred && voices.some(v => v.id === preferred)) return preferred;
  return getDefaultNeuralVoice(eng, langCode) || voices[0].id;
}

function setSelectedNeuralVoiceId(engine, voiceId) {
  const eng = normalizeEngine(engine);
  if (!voiceId) return;
  if (eng === 'kokoro') prefs.kokoroVoiceId = voiceId;
  else if (eng === 'piper') prefs.piperVoiceId = voiceId;
}

function syncCachedNeuralVoicesFromEngine() {
  prefs.cachedNeuralVoices = normalizeCachedNeuralVoices(neuralTTS.getCachedVoices());
  return prefs.cachedNeuralVoices;
}

function formatBytesMB(bytes) {
  return (Math.max(0, Number(bytes) || 0) / (1024 * 1024)).toFixed(1);
}

function maybePrecacheUrgentPhrases() {
  const engine = normalizeEngine(prefs.voiceEngine);
  if (engine === 'os') return;
  const langTargets = [prefs.lang];
  if (isTranslationActive()) langTargets.push(getEffectiveSpeakLang());
  for (const langCode of langTargets) {
    const voiceId = getSelectedNeuralVoiceId(engine, langCode);
    if (!voiceId || !neuralTTS.isVoiceCached(engine, voiceId)) continue;
    neuralTTS.precacheUrgentPhrases({
      lang: langCode,
      engine,
      voiceId,
      rate: Number(prefs.rate) || 0.92,
    }).catch(() => {});
  }
}

function speakText(text, { isFullSentence = false, lang = prefs.lang } = {}) {
  const clean = String(text || '').trim().replace(/…+$/g, '').trim();
  if (!clean) return;
  const targetLang = SUPPORTED_LANGUAGES.some(l => l.code === lang) ? lang : prefs.lang;
  const engine = normalizeEngine(prefs.voiceEngine);
  const rate = Number(prefs.rate) || 0.92;
  const volume = clampVolume(prefs.volume);
  const voiceId = engine === 'os' ? '' : getSelectedNeuralVoiceId(engine, targetLang);

  if (engine === 'os') {
    neuralTTS.speak(clean, {
      engine: 'os',
      lang: targetLang,
      volume,
      rate,
      isFullSentence,
      osFallback: speakWithOS,
    }).catch(() => {});
    return;
  }

  if (isFullSentence) {
    pulseSpeakButton(true);
    clearTimeout(speakPulseTimeout);
    speakPulseTimeout = setTimeout(() => pulseSpeakButton(false), Math.max(1500, clean.length * 110));
  }

  neuralTTS.speak(clean, {
    engine,
    voiceId,
    lang: targetLang,
    volume,
    rate,
    isFullSentence,
    osFallback: speakWithOS,
    onStart: isFullSentence ? () => pulseSpeakButton(true) : undefined,
    onEnd: isFullSentence ? () => {
      clearTimeout(speakPulseTimeout);
      pulseSpeakButton(false);
    } : undefined,
  }).then((result) => {
    if (isFullSentence && result && !result.fallback && !result.spoken) {
      clearTimeout(speakPulseTimeout);
      pulseSpeakButton(false);
    }
  }).catch(() => {
    clearTimeout(speakPulseTimeout);
    pulseSpeakButton(false);
  });
}

function pulseSpeakButton(active) {
  elBtnSpeak.classList.toggle('is-speaking', Boolean(active));
}

function applySupportLevel() {
  const level = normalizeSupportLevel(prefs.supportLevel);
  const hasDoc = typeof document !== 'undefined';
  const getEl = (id) => (hasDoc && typeof document.getElementById === 'function' ? document.getElementById(id) : null);

  const previousLevel = (hasDoc && document.body?.dataset?.supportLevel) || '';
  if (hasDoc && document.body?.dataset) {
    document.body.dataset.supportLevel = level;
  }

  const searchAllowed = isSupportFeatureEnabled('search', level);
  const inlineFilterAllowed = isSupportFeatureEnabled('inlineFilter', level);
  const historyAllowed = isSupportFeatureEnabled('history', level);
  const keyboardAllowed = isSupportFeatureEnabled('keyboard', level);
  const previewAllowed = isSupportFeatureEnabled('preview', level);
  const fullscreenAllowed = isSupportFeatureEnabled('fullscreen', level);
  const translationAllowed = isSupportFeatureEnabled('translation', level);

  // The A–Z picker belongs to "Type letter…" (Standard + Full), not only to Full.
  const letterPickerAllowed = searchAllowed || inlineFilterAllowed;
  const levelChanged = Boolean(previousLevel) && previousLevel !== level;
  if ((!letterPickerAllowed || levelChanged) && typeof searchOpen !== 'undefined' && searchOpen) {
    searchOpen = false;
    // Changing level closes the A–Z picker. clearSearchQueryAndInputs() also
    // wipes #inline-letter-input, the ✕ button, and body.is-filtering. Harnesses
    // that extract applySupportLevel() alone do not have that helper.
    if (typeof clearSearchQueryAndInputs === 'function') {
      clearSearchQueryAndInputs();
    } else {
      if (typeof searchQuery !== 'undefined') searchQuery = '';
      if (hasDoc && document.body?.classList) document.body.classList.remove('is-filtering');
      const inlineInputEl = typeof elInlineLetterInput !== 'undefined' ? elInlineLetterInput : getEl('inline-letter-input');
      if (inlineInputEl) inlineInputEl.value = '';
      const inlineClearEl = typeof elBtnInlineFilterClear !== 'undefined' ? elBtnInlineFilterClear : getEl('btn-inline-filter-clear');
      if (inlineClearEl) inlineClearEl.hidden = true;
    }
    if (hasDoc && document.body?.classList) document.body.classList.remove('is-searching');
  }

  if (!inlineFilterAllowed) {
    if (typeof clearInlineFilter === 'function') {
      clearInlineFilter();
    } else {
      if (typeof searchQuery !== 'undefined') searchQuery = '';
      if (hasDoc && document.body?.classList) document.body.classList.remove('is-filtering');
      const inlineInputEl = typeof elInlineLetterInput !== 'undefined' ? elInlineLetterInput : getEl('inline-letter-input');
      if (inlineInputEl) inlineInputEl.value = '';
      const inlineClearEl = typeof elBtnInlineFilterClear !== 'undefined' ? elBtnInlineFilterClear : getEl('btn-inline-filter-clear');
      if (inlineClearEl) inlineClearEl.hidden = true;
    }
  }
  const inlineWrapEl = hasDoc && typeof document.querySelector === 'function'
    ? document.querySelector('.inline-filter-wrap')
    : null;
  if (inlineWrapEl) {
    inlineWrapEl.hidden = !inlineFilterAllowed;
  }

  if (!previewAllowed) {
    if (typeof previewMode !== 'undefined') previewMode = false;
    if (typeof selectedPreviewItem !== 'undefined') selectedPreviewItem = null;
    if (hasDoc && document.body?.classList) document.body.classList.remove('has-word-preview');
  }

  const searchBarEl = typeof elSearchBar !== 'undefined' ? elSearchBar : getEl('search-bar');
  const btnHistoryEl = getEl('btn-history');
  const btnKeyboardEl = getEl('btn-keyboard');
  const btnPreviewEl = typeof elBtnPreviewMode !== 'undefined' ? elBtnPreviewMode : getEl('btn-preview-mode');
  const previewBarEl = typeof elWordPreviewBar !== 'undefined' ? elWordPreviewBar : getEl('word-preview-bar');
  const btnFullscreenEl = typeof elBtnFullscreen !== 'undefined' ? elBtnFullscreen : getEl('btn-fullscreen');
  const btnFlipLangsEl = typeof elBtnFlipLangs !== 'undefined' ? elBtnFlipLangs : getEl('btn-flip-langs');

  if (searchBarEl && (!letterPickerAllowed || typeof searchOpen === 'undefined' || !searchOpen)) {
    searchBarEl.hidden = true;
  }
  if (btnHistoryEl) {
    btnHistoryEl.hidden = !historyAllowed;
  }
  if (btnKeyboardEl) {
    btnKeyboardEl.hidden = !keyboardAllowed;
  }
  if (btnPreviewEl) {
    btnPreviewEl.hidden = !previewAllowed;
    if (!previewAllowed) btnPreviewEl.setAttribute?.('aria-pressed', 'false');
  }
  if (previewBarEl && !previewAllowed) {
    previewBarEl.hidden = true;
  }
  if (btnFullscreenEl) {
    if (!fullscreenAllowed) {
      btnFullscreenEl.hidden = true;
    } else if (typeof updateFullscreenUI === 'function') {
      updateFullscreenUI();
    } else if (typeof getFullscreenCapability === 'function') {
      btnFullscreenEl.hidden = !getFullscreenCapability().visible;
    }
  }
  if (btnFlipLangsEl && !translationAllowed) {
    btnFlipLangsEl.hidden = true;
  }

  if (!isTabAccessible(activeTab, level)) {
    activeTab = 'starters';
    if (typeof resetToFirstPage === 'function') resetToFirstPage();
  }

  renderSupportLevelSettings(level);
  if (typeof updateUndoState === 'function') updateUndoState();
  return level;
}

const SUPPORT_LEVEL_IDS = ['essential', 'standard', 'full'];

function renderSupportLevelSettings(level = normalizeSupportLevel(prefs.supportLevel)) {
  const normalized = normalizeSupportLevel(level);
  const hasDoc = typeof document !== 'undefined';
  const getEl = (id) => (hasDoc && typeof document.getElementById === 'function' ? document.getElementById(id) : null);

  for (const id of SUPPORT_LEVEL_IDS) {
    const radio = getEl(`support-level-${id}`);
    if (radio) {
      radio.checked = id === normalized;
      const card = typeof radio.closest === 'function' ? radio.closest('.support-level-option') : null;
      if (card?.classList) card.classList.toggle('is-selected', id === normalized);
    }
  }
  if (hasDoc && typeof document.querySelectorAll === 'function') {
    document.querySelectorAll('.support-level-option').forEach((card) => {
      const input = typeof card.querySelector === 'function' ? card.querySelector('input[name="support-level"]') : null;
      if (input && card.classList) {
        card.classList.toggle('is-selected', input.value === normalized);
      }
    });
  }

  const isFull = normalized === 'full';
  const isEssential = normalized === 'essential';

  const speakLangGroup = getEl('speak-language-group');
  if (speakLangGroup) speakLangGroup.hidden = !isFull;

  const pinnedTopicsGroup = getEl('pinned-topics-group');
  if (pinnedTopicsGroup) pinnedTopicsGroup.hidden = !isFull;

  const gridColsRow = getEl('grid-cols-row');
  if (gridColsRow) gridColsRow.hidden = false;

  const gridColsTitle = getEl('grid-cols-title');
  if (gridColsTitle) {
    gridColsTitle.textContent = isEssential
      ? 'Button columns'
      : 'Button columns (1–10, adapts to phone, Fold & tablet)';
  }

  const gridColsLockPill = getEl('grid-cols-lock-pill');
  if (gridColsLockPill) {
    gridColsLockPill.hidden = !isEssential;
    gridColsLockPill.textContent = '1–2 cols';
  }

  const gridColsSelect = getEl('grid-cols-select');
  if (gridColsSelect) {
    gridColsSelect.hidden = isEssential;
    gridColsSelect.disabled = isEssential;
  }

  if (typeof updateGridColsNote === 'function') {
    updateGridColsNote();
  }
}

function setSupportLevel(nextLevel) {
  prefs.supportLevel = normalizeSupportLevel(nextLevel);
  if (typeof resetToFirstPage === 'function') resetToFirstPage();
  savePrefs();
  applySupportLevel();
  renderAll();
  renderSupportLevelSettings(prefs.supportLevel);
}

// ── Rendering ──────────────────────────────────────────
function applyLanguageAndTheme() {
  applySupportLevel();
  const meta = getLanguageMeta(prefs.lang);
  const ui = getUiStrings(prefs.lang);
  document.documentElement.lang = meta.bcp47;
  document.documentElement.dir = meta.dir;

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt('lbl-recent', ui.recent);
  setTxt('lbl-type', ui.type);
  setTxt('lbl-night', ui.night);
  setTxt('lbl-edit', ui.edit);
  setTxt('lbl-speak', ui.speak);
  setTxt('lbl-undo', ui.undo);
  setTxt('lbl-clear', ui.clear);
  setTxt('lbl-quick-edit-people', ui.quickEditPeople || 'Quick Edit People');
  setTxt('lbl-settings-quick-people', ui.quickEditPeople || 'Quick Edit People');
  setTxt('lbl-back-topics', ui.tabs.topics);
  setTxt('lbl-pin-to-tabbar', ui.pinToTabbar);
  setTxt('lbl-topics-hub-hint', ui.topicsHubHint);
  if (elBtnQuickEditPeople) {
    elBtnQuickEditPeople.setAttribute('aria-label', ui.quickEditPeople || 'Quick Edit People');
  }
  if (elBtnBackTopics) {
    elBtnBackTopics.setAttribute('aria-label', ui.tabs.topics);
  }
  if (typeof updateUndoState === 'function') updateUndoState();
  updateFullscreenUI();
  renderPinnedTopicsSettings();
  if (typeof renderSettingsResetRow === 'function') renderSettingsResetRow();
  if (typeof renderPainPanelContent === 'function') renderPainPanelContent();

  const isNight = prefs.theme === 'night';
  document.body.classList.toggle('theme-night', isNight);
  const translationAllowed = isSupportFeatureEnabled('translation');
  const translating = translationAllowed && isTranslationActive();
  document.body.classList.toggle('is-translating', translating);
  if (elBtnFlipLangs) {
    elBtnFlipLangs.hidden = !translating;
    if (translating) {
      const targetMeta = getLanguageMeta(getEffectiveSpeakLang());
      const srcCode = meta.code.toUpperCase();
      const dstCode = targetMeta.code.toUpperCase();
      if (elFlipLangCodes) elFlipLangCodes.textContent = `${srcCode} → ${dstCode}`;
      elBtnFlipLangs.setAttribute(
        'aria-label',
        `Flip languages: ${meta.name} to ${targetMeta.name}`
      );
      elBtnFlipLangs.title = `Swap ${meta.name} and ${targetMeta.name}`;
    }
  }
  elThemeIcon.innerHTML = isNight
    ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
    : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  const useCols = getActiveCols();
  const useRows = getGridRows(useCols);
  document.documentElement.style.setProperty('--cols', String(useCols));
  document.documentElement.style.setProperty('--grid-rows', String(useRows));
  elGrid.dataset.colsTier = getColsTier(useCols);
  elGrid.classList.toggle('cols-5', useCols === 5);
  updateGridColsNote();

  const isPaging = prefs.navigationMode === 'paging';
  elGrid.classList.toggle('is-paging', isPaging);
  elGrid.classList.toggle('is-scrolling', !isPaging);
}

function renderSentenceBar() {
  const ui = getUiStrings(prefs.lang);
  const displayMeta = getLanguageMeta(prefs.lang);
  const tokens = getTokenTexts();
  const formatted = formatLocalizedSentence(tokens, prefs.lang, { peopleList: prefs.peopleList });
  const hasText = formatted.length > 0;
  const translating = isTranslationActive() && hasText;

  elSentenceDisplay.classList.toggle('is-empty', !hasText);
  elSentenceDisplay.classList.toggle('is-dual', translating);

  if (hasText) {
    elSentenceContent.className = 'sentence-text';
    elSentenceContent.textContent = formatted;
    elSentenceContent.setAttribute('lang', displayMeta.bcp47);
    elSentenceContent.setAttribute('dir', displayMeta.dir);
  } else {
    elSentenceContent.className = 'sentence-placeholder';
    elSentenceContent.textContent = ui.placeholder;
    elSentenceContent.removeAttribute('lang');
    elSentenceContent.removeAttribute('dir');
  }

  if (elSentenceTranslation) {
    elSentenceTranslation.hidden = !translating;
    if (translating) {
      const speakLang = getEffectiveSpeakLang();
      const targetMeta = getLanguageMeta(speakLang);
      const { translatedSentence, hasUntranslated } = translateTokens(tokenObjects, speakLang, {
        peopleList: prefs.peopleList,
      });
      elSentenceTranslation.classList.toggle('is-target-rtl', targetMeta.dir === 'rtl');
      elSentenceTranslation.classList.toggle('is-target-ltr', targetMeta.dir !== 'rtl');
      if (elSentenceTranslationBadge) {
        elSentenceTranslationBadge.textContent = targetMeta.code.toUpperCase();
      }
      if (elSentenceTranslationText) {
        elSentenceTranslationText.textContent = translatedSentence;
        elSentenceTranslationText.setAttribute('dir', targetMeta.dir);
        elSentenceTranslationText.setAttribute('lang', targetMeta.bcp47);
      }
      if (elSentenceUntranslatedNote) {
        elSentenceUntranslatedNote.hidden = !hasUntranslated;
      }
    } else if (elSentenceUntranslatedNote) {
      elSentenceUntranslatedNote.hidden = true;
    }
  }

  if (typeof updateSentenceActionButtons === 'function') {
    updateSentenceActionButtons(hasText);
  } else {
    const hasTypedQuery = Boolean(
      typeof searchOpen !== 'undefined'
      && searchOpen
      && typeof searchQuery === 'string'
      && searchQuery.trim().length > 0
    );
    const canSpeakOrClear = hasText || hasTypedQuery;
    elBtnSpeak.disabled = !canSpeakOrClear;
    updateUndoState();
    elBtnClear.disabled = !canSpeakOrClear;
  }
}

function updateUndoState() {
  updateSentenceActionButtons();
}

function updateSentenceActionButtons(hasFormattedText) {
  const isLetterPanelOpen = Boolean(typeof searchOpen !== 'undefined' && searchOpen);
  const query = typeof searchQuery === 'string' ? searchQuery : '';
  const hasTypedQuery = isLetterPanelOpen && query.trim().length > 0;
  const letterDeletable = isLetterPanelOpen && query.length > 0;
  const hasTokens = Array.isArray(tokenObjects) && tokenObjects.length > 0;
  const hasSentenceText = typeof hasFormattedText === 'boolean'
    ? hasFormattedText
    : (hasTokens && typeof getTokenTexts === 'function' && typeof formatLocalizedSentence === 'function' && typeof prefs !== 'undefined'
      ? formatLocalizedSentence(getTokenTexts(), prefs.lang, { peopleList: prefs.peopleList }).length > 0
      : hasTokens);
  const canSpeakOrClear = hasSentenceText || hasTypedQuery;
  const getEl = (cached, id) => cached || (
    typeof document !== 'undefined' && typeof document.getElementById === 'function'
      ? document.getElementById(id)
      : null
  );

  const speakBtn = getEl(typeof elBtnSpeak !== 'undefined' ? elBtnSpeak : null, 'btn-speak');
  const clearBtn = getEl(typeof elBtnClear !== 'undefined' ? elBtnClear : null, 'btn-clear');
  const undoBtn = getEl(typeof elBtnUndo !== 'undefined' ? elBtnUndo : null, 'btn-undo');

  if (speakBtn) speakBtn.disabled = !canSpeakOrClear;
  if (clearBtn) clearBtn.disabled = !canSpeakOrClear;
  if (undoBtn) {
    undoBtn.disabled = !(letterDeletable || hasTokens);
    const lang = typeof prefs !== 'undefined' && prefs?.lang ? prefs.lang : 'en';
    const ui = typeof getUiStrings === 'function' ? getUiStrings(lang) : null;
    const label = letterDeletable
      ? (ui?.deleteLastLetter || 'Delete last letter')
      : (ui?.undoLastWord || 'Undo last word');
    if (typeof undoBtn.setAttribute === 'function') {
      undoBtn.setAttribute('aria-label', label);
    }
  }
}

const TOPIC_CARD_ICONS = {
  sports: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8"/><path d="M3.6 15h16.8"/><path d="M12 3a13 13 0 0 0 0 18"/><path d="M12 3a13 13 0 0 1 0 18"/></svg>',
  food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10h13v5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-5z"/><path d="M16 11h2a3 3 0 0 1 0 6h-2"/><line x1="6" y1="3" x2="6" y2="6"/><line x1="10" y1="3" x2="10" y2="6"/><line x1="14" y1="3" x2="14" y2="6"/></svg>',
  comfort: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  entertainment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="13" rx="2"/><polyline points="17 2 12 7 7 2"/></svg>',
  feelings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2.5 4 2.5 4-2.5 4-2.5"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>',
  places: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9 20v-6h6v6"/></svg>',
};

function getPinnedTopics() {
  const raw = Array.isArray(prefs.pinnedTopics) ? prefs.pinnedTopics : [];
  return TOPIC_BOARD_IDS.filter(id => raw.includes(id));
}

function isSupportFeatureEnabled(feature, level = normalizeSupportLevel(prefs.supportLevel)) {
  const cfg = SUPPORT_LEVEL_CONFIG[normalizeSupportLevel(level)] || SUPPORT_LEVEL_CONFIG.standard;
  return Boolean(cfg.features[feature]);
}

function getVisibleTabIds(level = normalizeSupportLevel(prefs.supportLevel)) {
  const normalized = normalizeSupportLevel(level);
  if (normalized === 'essential') {
    return ['starters', 'urgent', 'people'];
  }
  const visible = [];
  if (tokenObjects.length > 0 && isSupportFeatureEnabled('nextWordsTab', normalized)) {
    visible.push('next');
  }
  if (normalized === 'standard') {
    visible.push('starters', 'urgent', 'people', 'momma');
    return visible;
  }
  const pinnedTopics = getPinnedTopics();
  return [...visible, ...DEFAULT_TAB_IDS, ...pinnedTopics, 'topics'];
}

function isTabAccessible(tabId, level = normalizeSupportLevel(prefs.supportLevel)) {
  const normalized = normalizeSupportLevel(level);
  if (getVisibleTabIds(normalized).includes(tabId)) return true;
  if (normalized === 'full' && TOPIC_BOARD_IDS.includes(tabId)) return true;
  return false;
}

function getEssentialStarterItems(boards) {
  const resolvedBoards = boards || getLocalizedBoards(prefs.lang, {
    customBoardWords: prefs.customBoardWords,
    peopleList: prefs.peopleList,
  });
  const starterItems = Array.isArray(resolvedBoards?.starters?.items) ? resolvedBoards.starters.items : [];
  const replyItems = Array.isArray(resolvedBoards?.replies?.items) ? resolvedBoards.replies.items : [];

  const urgentItems = [];
  for (const cid of ESSENTIAL_URGENT_CONCEPT_IDS) {
    const found = starterItems.find(it => it && it.conceptId === cid);
    if (found) urgentItems.push(found);
  }

  const yesNoItems = [];
  for (const cid of ESSENTIAL_REPLY_CONCEPT_IDS) {
    const found = replyItems.find(it => it && it.conceptId === cid);
    if (found) yesNoItems.push(found);
  }

  const urgentSet = new Set(ESSENTIAL_URGENT_CONCEPT_IDS);
  const customItems = [];
  const coreItems = [];
  for (const item of starterItems) {
    if (!item) continue;
    if (item.conceptId && urgentSet.has(item.conceptId)) continue;
    if (item.isCustom) {
      customItems.push(item);
    } else {
      coreItems.push(item);
    }
  }

  return [...urgentItems, ...yesNoItems, ...customItems, ...coreItems];
}

function togglePinnedTopic(topicId, isPinned) {
  if (!TOPIC_BOARD_IDS.includes(topicId)) return;
  const set = new Set(getPinnedTopics());
  if (isPinned) set.add(topicId);
  else set.delete(topicId);
  prefs.pinnedTopics = TOPIC_BOARD_IDS.filter(id => set.has(id));
  savePrefs();
  renderPinnedTopicsSettings();
  renderAll();
}

function renderTabs() {
  const ui = getUiStrings(prefs.lang);
  const boards = getLocalizedBoards(prefs.lang, {
    customBoardWords: prefs.customBoardWords,
    peopleList: prefs.peopleList,
  });
  const level = typeof normalizeSupportLevel === 'function'
    ? normalizeSupportLevel(prefs.supportLevel)
    : 'full';
  const pinnedTopics = getPinnedTopics();
  const pinnedSet = new Set(pinnedTopics);

  const isSearching = (typeof isFilterActive === 'function')
    ? isFilterActive()
    : ((typeof searchOpen !== 'undefined' && Boolean(searchOpen))
      || (typeof searchQuery !== 'undefined' && String(searchQuery).trim().length > 0));
  if (elBtnQuickEditPeople) {
    const quickEditAllowed = isSupportFeatureEnabled('quickEditPeople', level);
    elBtnQuickEditPeople.hidden = isSearching || !quickEditAllowed || activeTab !== 'people';
  }
  if (elBtnBackTopics) {
    const topicsAllowed = isSupportFeatureEnabled('topics', level);
    elBtnBackTopics.hidden = isSearching || !topicsAllowed || !TOPIC_BOARD_IDS.includes(activeTab);
  }

  const visibleTabIds = getVisibleTabIds(level);
  const tabs = [];
  for (const id of visibleTabIds) {
    if (id === 'next') {
      tabs.push({ id: 'next', label: ui.nextWords });
    } else if (id === 'topics') {
      tabs.push({ id: 'topics', label: ui.tabs.topics });
    } else if (boards[id]) {
      tabs.push({ id, label: boards[id].label });
    }
  }

  elTabs.innerHTML = '';
  for (const t of tabs) {
    const isActive = !isSearching && !(typeof painOpen !== 'undefined' && painOpen) && (
      activeTab === t.id
      || (t.id === 'topics' && TOPIC_BOARD_IDS.includes(activeTab) && !pinnedSet.has(activeTab))
    );
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab-btn'
      + (isActive ? ' is-active' : '')
      + (t.id === 'urgent' ? ' is-urgent-tab' : '')
      + (t.id === 'topics' ? ' is-topics-tab' : '');
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(isActive));
    btn.dataset.tabId = t.id;
    btn.textContent = t.label;
    btn.addEventListener('click', () => {
      if (typeof painOpen !== 'undefined' && painOpen) {
        painOpen = false;
        painSelectedLevel = null;
        if (typeof syncPainPanelVisibility === 'function') syncPainPanelVisibility();
      }
      if (typeof closeSearchDrawerAndClearFilter === 'function') {
        closeSearchDrawerAndClearFilter();
      } else if (typeof searchOpen !== 'undefined' && searchOpen) {
        searchOpen = false;
        searchQuery = '';
        if (typeof document !== 'undefined' && document.body?.classList) {
          document.body.classList.remove('is-searching');
          document.body.classList.remove('is-filtering');
        }
        if (typeof elSearchBar !== 'undefined' && elSearchBar) elSearchBar.hidden = true;
        if (typeof elInlineLetterInput !== 'undefined' && elInlineLetterInput) elInlineLetterInput.value = '';
        if (typeof elBtnInlineFilterClear !== 'undefined' && elBtnInlineFilterClear) elBtnInlineFilterClear.hidden = true;
      }
      if (typeof selectedPreviewItem !== 'undefined') selectedPreviewItem = null;
      activeTab = t.id;
      resetToFirstPage();
      renderAll();
    });
    elTabs.appendChild(btn);
  }
}

function getCurrentTiles() {
  const ui = getUiStrings(prefs.lang);
  const boards = getLocalizedBoards(prefs.lang, {
    customBoardWords: prefs.customBoardWords,
    peopleList: prefs.peopleList,
  });
  const isFiltering = (typeof isFilterActive === 'function')
    ? isFilterActive()
    : ((typeof searchOpen !== 'undefined' && Boolean(searchOpen))
      || (typeof searchQuery !== 'undefined' && String(searchQuery).trim().length > 0));
  if (isFiltering && typeof searchVocabulary === 'function') {
    const trimmedQuery = String(searchQuery || '').trim();
    const searchOpts = {
      lang: prefs.lang,
      peopleList: prefs.peopleList,
      customBoardWords: prefs.customBoardWords,
      boards,
      extraWords: typeof PREDICTION_SEARCH_WORDS !== 'undefined' ? PREDICTION_SEARCH_WORDS : [],
      limit: 72,
    };
    if (trimmedQuery.length >= 1 && typeof getLocalizedPredictions === 'function') {
      const predicted = getLocalizedPredictions(getTokenTexts(), {
        lang: prefs.lang,
        limit: 24,
        peopleList: prefs.peopleList,
        customBoardWords: prefs.customBoardWords,
        customRules: prefs.customRules,
        learnedTransitions: prefs.learnedTransitions,
      });
      if (Array.isArray(predicted)) {
        searchOpts.preferredTexts = predicted.map(item => item?.text).filter(Boolean);
      }
    }
    if (trimmedQuery.length >= 1 && typeof rankLetterWordChips === 'function') {
      return rankLetterWordChips(searchQuery, searchOpts);
    }
    return searchVocabulary(searchQuery, searchOpts);
  }
  if (activeTab === 'topics') {
    const pinnedSet = new Set(getPinnedTopics());
    return TOPIC_BOARD_IDS.map((topicId) => ({
      id: topicId,
      topicId,
      text: boards[topicId]?.label || ui.tabs?.[topicId] || topicId,
      role: 'topic-card',
      isTopicCard: true,
      count: boards[topicId]?.items?.length || 0,
      pinned: pinnedSet.has(topicId),
    }));
  }
  const TOTAL_LIMIT = Math.max(24, getPageSize());
  const tokens = getTokenTexts();
  if (activeTab === 'next' && tokens.length > 0) {
    return getLocalizedPredictions(tokens, {
      lang: prefs.lang,
      limit: TOTAL_LIMIT,
      customRules: prefs.customRules,
      learnedTransitions: prefs.learnedTransitions,
      peopleList: prefs.peopleList,
      customBoardWords: prefs.customBoardWords,
    });
  }
  const level = typeof normalizeSupportLevel === 'function'
    ? normalizeSupportLevel(prefs.supportLevel)
    : 'full';
  if (level === 'essential' && activeTab === 'starters' && typeof getEssentialStarterItems === 'function') {
    return getEssentialStarterItems(boards);
  }
  const board = boards[activeTab] || boards.starters;
  // Expose full board items (e.g. 36-tile Statements/Questions) plus all local customBoardWords.
  return board.items;
}

function renderPagination(paged, isPaging, ui) {
  if (!elPaginationBar) return;
  const shouldShow = isPaging && paged.totalPages > 1;
  elPaginationBar.hidden = !shouldShow;
  if (!shouldShow) return;

  if (elLblPrevPage) elLblPrevPage.textContent = ui.prevPage || 'Previous';
  if (elLblNextPage) elLblNextPage.textContent = ui.nextPage || 'More Choices';
  if (elPageIndicator) {
    const template = ui.pageLabel || 'Page {page} / {total}';
    elPageIndicator.textContent = template
      .replace('{page}', String(paged.page))
      .replace('{total}', String(paged.totalPages));
  }
  if (elBtnPrevPage) elBtnPrevPage.disabled = !paged.hasPrev;
  if (elBtnNextPage) elBtnNextPage.disabled = !paged.hasNext;
}

const GRID_LETTER_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function gridLetterOrder() {
  const fromGrid = (typeof elGrid !== 'undefined' && elGrid && typeof elGrid.getAttribute === 'function')
    ? String(elGrid.getAttribute('data-letter-alphabet') || '')
    : '';
  return fromGrid || GRID_LETTER_ALPHABET;
}

function createGridLetterButton(ch) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'grid-letter-btn';
  b.dataset.letter = ch;
  b.setAttribute('aria-label', `Letter ${ch}`);
  const label = document.createElement('span');
  label.className = 'grid-letter-label';
  label.textContent = ch;
  b.appendChild(label);
  b.addEventListener('click', () => {
    onSearchQueryInput(String(searchQuery || '') + ch.toLowerCase());
  });
  return b;
}

function renderGridLetterAlphabet() {
  elGrid.innerHTML = '';
  for (const ch of gridLetterOrder()) {
    elGrid.appendChild(createGridLetterButton(ch));
  }
}

function renderSearchWordOptions(items) {
  if (typeof elSearchWordOptions === 'undefined' || !elSearchWordOptions) return;
  const open = typeof searchOpen !== 'undefined' && Boolean(searchOpen);
  // Preview re-renders the same matches. Keep the tapped word in reach for deselection.
  const scrollLeft = open && elSearchWordOptions.dataset.query === searchQuery
    ? elSearchWordOptions.scrollLeft : 0;
  elSearchWordOptions.innerHTML = '';
  if (!open) {
    delete elSearchWordOptions.dataset.query;
    return;
  }
  elSearchWordOptions.dataset.query = searchQuery;
  const selectedKey = selectedPreviewItem?.insertText || selectedPreviewItem?.text;
  const list = Array.isArray(items)
    ? items
    : (typeof getCurrentTiles === 'function' ? getCurrentTiles() : []);
  for (const item of list) {
    const label = String(item?.text || '').trim();
    if (!label) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'search-word-option';
    const selected = selectedKey === (item.insertText || item.text);
    if (selected) b.classList.add('is-selected');
    b.setAttribute('aria-pressed', String(selected));
    b.dataset.role = item.role || 'next';
    if (item.insertText) b.dataset.insertText = String(item.insertText);
    if (item.isCustomSearchInsert) b.dataset.customInsert = 'true';
    b.textContent = label;
    b.addEventListener('click', () => {
      if (typeof handleTilePress === 'function') handleTilePress(item);
      else handleTileTap(item);
    });
    elSearchWordOptions.appendChild(b);
  }
  elSearchWordOptions.scrollLeft = scrollLeft;
}

function renderTiles() {
  if (typeof painOpen !== 'undefined' && painOpen) {
    if (typeof renderPainPanelContent === 'function') renderPainPanelContent();
    if (typeof syncPainPanelVisibility === 'function') syncPainPanelVisibility();
    return;
  }
  if (typeof syncPainPanelVisibility === 'function') syncPainPanelVisibility();
  const ui = getUiStrings(prefs.lang);
  if (typeof getActiveCols === 'function' && typeof getGridRows === 'function' && typeof getColsTier === 'function') {
    const activeCols = getActiveCols();
    if (typeof document !== 'undefined' && document.documentElement?.style?.setProperty) {
      document.documentElement.style.setProperty('--cols', String(activeCols));
      document.documentElement.style.setProperty('--grid-rows', String(getGridRows(activeCols)));
    }
    elGrid.dataset.colsTier = getColsTier(activeCols);
  }
  const boards = getLocalizedBoards(prefs.lang, {
    customBoardWords: prefs.customBoardWords,
    peopleList: prefs.peopleList,
  });
  const isSearching = (typeof isFilterActive === 'function')
    ? isFilterActive()
    : ((typeof searchOpen !== 'undefined' && Boolean(searchOpen))
      || (typeof searchQuery !== 'undefined' && String(searchQuery).trim().length > 0));
  const allItems = getCurrentTiles();
  if (typeof renderSearchWordOptions === 'function') renderSearchWordOptions(allItems);
  const isTopicsHub = !isSearching && activeTab === 'topics';
  const isPaging = prefs.navigationMode === 'paging';
  let visibleItems = allItems;

  const letterPickerOpen = typeof searchOpen !== 'undefined' && Boolean(searchOpen);
  elGrid.classList.toggle('is-topics-hub', isTopicsHub);
  elGrid.classList.toggle('is-letter-alphabet', letterPickerOpen);
  if (letterPickerOpen) {
    elGrid.setAttribute('aria-label', 'Letters A to Z');
  } else if (elGrid.getAttribute('aria-label') === 'Letters A to Z') {
    elGrid.setAttribute('aria-label', 'Word choices');
  }
  if (isSearching && elBtnBackTopics) {
    elBtnBackTopics.hidden = true;
  }
  elGrid.dataset.view = isTopicsHub
    ? 'topics-hub'
    : (TOPIC_BOARD_IDS.includes(activeTab) ? `topic:${activeTab}` : (activeTab === 'next' ? 'next' : 'words'));

  if (isTopicsHub) {
    if (typeof selectedPreviewItem !== 'undefined') selectedPreviewItem = null;
    renderPagination({ page: 1, totalPages: 1, hasPrev: false, hasNext: false }, false, ui);
    elModeBadge.textContent = ui.tabs.topics;
    elGrid.innerHTML = '';
    for (const card of allItems) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'topic-card';
      btn.dataset.topic = card.topicId;
      btn.dataset.pinned = String(Boolean(card.pinned));
      btn.setAttribute('aria-label', card.text);

      const iconWrap = document.createElement('span');
      iconWrap.className = 'topic-card-icon';
      iconWrap.setAttribute('aria-hidden', 'true');
      iconWrap.innerHTML = TOPIC_CARD_ICONS[card.topicId] || '';

      const title = document.createElement('span');
      title.className = 'topic-card-title';
      title.textContent = card.text;

      const meta = document.createElement('span');
      meta.className = 'topic-card-meta';

      const countBadge = document.createElement('span');
      countBadge.className = 'topic-card-count';
      countBadge.textContent = String(card.count || 0);
      meta.appendChild(countBadge);

      if (card.pinned) {
        const pinBadge = document.createElement('span');
        pinBadge.className = 'topic-card-pin-badge';
        pinBadge.setAttribute('aria-label', ui.pinnedToTabbar);
        pinBadge.textContent = '★';
        meta.appendChild(pinBadge);
      }

      btn.append(iconWrap, title, meta);
      btn.addEventListener('click', () => {
        activeTab = card.topicId;
        resetToFirstPage();
        renderAll();
      });
      elGrid.appendChild(btn);
    }
    if (typeof syncInlineFilterUI === 'function') syncInlineFilterUI();
    if (typeof renderWordPreview === 'function') renderWordPreview();
    if (typeof updateScrollingGridMetrics === 'function') updateScrollingGridMetrics(0);
    return;
  }

  // Type-a-letter: A–Z in the word grid. Word matches stay in searchVocabulary()
  // for Enter / the side strip; do not paginate them while the alphabet is up.
  if (letterPickerOpen) {
    renderPagination({ page: 1, totalPages: 1, hasPrev: false, hasNext: false }, false, ui);
    elModeBadge.textContent = searchQuery.trim() ? `Find: "${searchQuery.trim()}"` : 'Find Word or Name';
    elGrid.dataset.view = 'letters';
    renderGridLetterAlphabet();
    if (typeof syncInlineFilterUI === 'function') syncInlineFilterUI();
    if (typeof renderWordPreview === 'function') renderWordPreview();
    if (typeof updateScrollingGridMetrics === 'function') updateScrollingGridMetrics(elGrid.children.length);
    return;
  }

  if (isPaging) {
    const paged = paginateItems(allItems, currentPage, getPageSize());
    currentPage = paged.page;
    visibleItems = paged.items;
    renderPagination(paged, true, ui);
  } else {
    renderPagination({ page: 1, totalPages: 1, hasPrev: false, hasNext: false }, false, ui);
  }

  const tokens = getTokenTexts();
  if (isSearching) {
    elModeBadge.textContent = searchQuery.trim() ? `Find: "${searchQuery.trim()}"` : 'Find Word or Name';
  } else if (activeTab === 'next' && tokens.length > 0) {
    const contextLabel = getPredictionContextLabel(tokens, {
      lang: prefs.lang,
      customRules: prefs.customRules,
      learnedTransitions: prefs.learnedTransitions,
      peopleList: prefs.peopleList,
    });
    elModeBadge.textContent = `${ui.afterPrefix} "${contextLabel}"`;
  } else {
    elModeBadge.textContent = boards[activeTab]?.label || ui.tabs.starters;
  }

  elGrid.innerHTML = '';
  for (const item of visibleItems) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isSelectedTile = Boolean(
      typeof selectedPreviewItem !== 'undefined'
      && selectedPreviewItem
      && (selectedPreviewItem.insertText || selectedPreviewItem.text) === (item.insertText || item.text)
    );
    btn.className = 'word-tile' + (isSelectedTile ? ' is-selected' : '');
    btn.dataset.role = item.role || 'next';
    btn.setAttribute('aria-pressed', isSelectedTile ? 'true' : 'false');
    const maxWordLen = Math.max(...item.text.split(/\s+/).map(w => w.length));
    if (item.text.length >= 14 || maxWordLen >= 11) {
      btn.classList.add('is-xlong');
    } else if (item.text.length >= 10 || maxWordLen >= 9) {
      btn.classList.add('is-long');
    }

    const span = document.createElement('span');
    span.className = 'word-tile-label';
    span.textContent = item.text;
    btn.appendChild(span);

    btn.addEventListener('click', () => (typeof handleTilePress === 'function' ? handleTilePress(item) : handleTileTap(item)));
    elGrid.appendChild(btn);
  }
  if (typeof syncInlineFilterUI === 'function') syncInlineFilterUI();
  if (typeof renderWordPreview === 'function') renderWordPreview();
  if (typeof updateScrollingGridMetrics === 'function') updateScrollingGridMetrics(visibleItems.length);
}

function renderAll() {
  applyLanguageAndTheme();
  renderSentenceBar();
  renderTabs();
  renderTiles();
}

// Shared letter-filter state for the inline sentence-bar input and the A–Z chooser.
function syncSearchInputs() {
  const value = typeof searchQuery === 'string' ? searchQuery : '';
  if (typeof elInlineLetterInput !== 'undefined' && elInlineLetterInput && elInlineLetterInput.value !== value) {
    elInlineLetterInput.value = value;
  }
  if (typeof elBtnInlineFilterClear !== 'undefined' && elBtnInlineFilterClear) {
    elBtnInlineFilterClear.hidden = value.trim().length === 0;
  }
}

function clearSearchQueryAndInputs() {
  searchQuery = '';
  if (typeof document !== 'undefined' && document.body?.classList) {
    document.body.classList.remove('is-filtering');
  }
  syncSearchInputs();
  if (typeof updateSentenceActionButtons === 'function') updateSentenceActionButtons();
  else if (typeof updateUndoState === 'function') updateUndoState();
}

function closeSearchDrawerAndClearFilter() {
  if (typeof searchOpen !== 'undefined' && searchOpen) {
    searchOpen = false;
    if (typeof document !== 'undefined' && document.body?.classList) {
      document.body.classList.remove('is-searching');
    }
    if (typeof elSearchBar !== 'undefined' && elSearchBar) elSearchBar.hidden = true;
    if (typeof releaseInlineKeyboard === 'function') releaseInlineKeyboard();
  }
  clearSearchQueryAndInputs();
}

function onSearchQueryInput(nextValue) {
  searchQuery = String(nextValue ?? '');
  if (typeof selectedPreviewItem !== 'undefined') selectedPreviewItem = null;
  syncSearchInputs();
  resetToFirstPage();
  if (typeof renderTabs === 'function') renderTabs();
  renderTiles();
  if (typeof updateSentenceActionButtons === 'function') updateSentenceActionButtons();
  else if (typeof updateUndoState === 'function') updateUndoState();
}

// ── Core Interactions ──────────────────────────────────
function handleTileTap(item, opts = {}) {
  function resetFinderAfterAdd() {
    if (typeof closeSearchDrawerAndClearFilter === 'function') {
      closeSearchDrawerAndClearFilter();
      return;
    }
    if (typeof searchOpen !== 'undefined' && searchOpen) {
      searchOpen = false;
      searchQuery = '';
      if (typeof document !== 'undefined' && document.body?.classList) {
        document.body.classList.remove('is-searching');
      }
      if (typeof elSearchBar !== 'undefined' && elSearchBar) elSearchBar.hidden = true;
    }
  }

  if (item.insertText) item = { ...item, text: item.insertText, speakText: item.insertText };
  const displayOrSpoken = String(item.speakText || item.text || '').trim();
  if (!displayOrSpoken) return;

  const now = Date.now();
  const tapKey = normalizeKey(displayOrSpoken);
  if (tapKey === lastTapKey && (now - lastTapAt) < 280) return;
  lastTapKey = tapKey;
  lastTapAt = now;

  const nextTabAllowed = typeof isSupportFeatureEnabled === 'function'
    ? isSupportFeatureEnabled('nextWordsTab')
    : true;
  if (item.instantSpeak && tokenObjects.length === 0) {
    tokenObjects = [buildTokenObject({ ...item, text: displayOrSpoken }, opts)];
    if (typeof selectedPreviewItem !== 'undefined') selectedPreviewItem = null;
    resetFinderAfterAdd();
    activeTab = nextTabAllowed ? 'next' : (activeTab === 'next' ? 'starters' : activeTab);
    resetToFirstPage();
    renderAll();
    handleSpeakSentence();
    return;
  }

  tokenObjects.push(buildTokenObject(item, opts));
  if (typeof selectedPreviewItem !== 'undefined') selectedPreviewItem = null;
  if (typeof document !== 'undefined' && document.body?.classList) {
    document.body.classList.remove('has-word-preview');
  }
  resetFinderAfterAdd();
  activeTab = nextTabAllowed ? 'next' : (activeTab === 'next' ? 'starters' : activeTab);
  resetToFirstPage();
  if (prefs.speakOnTap) {
    const skipMissingDisplayVoice = isTranslationActive()
      && hasMissingOSVoice(prefs.lang)
      && !hasCachedNeuralVoiceForLang(prefs.lang);
    if (!skipMissingDisplayVoice) {
      speakText(item.text.trim(), { isFullSentence: false, lang: prefs.lang });
    }
  }
  renderAll();
}

function handleSpeakSentence() {
  const typedQuery = (typeof searchOpen !== 'undefined' && searchOpen && typeof searchQuery === 'string')
    ? searchQuery.trim()
    : '';
  const tokens = getTokenTexts();
  const formatted = formatLocalizedSentence(tokens, prefs.lang, { peopleList: prefs.peopleList });
  const combinedFormatted = formatted && typedQuery
    ? `${formatted} ${typedQuery}`
    : (formatted || typedQuery);
  if (!combinedFormatted) return;

  if (isTranslationActive()) {
    const speakLang = getEffectiveSpeakLang();
    const { translatedSentence } = translateTokens(tokenObjects, speakLang, {
      peopleList: prefs.peopleList,
    });
    const baseSpoken = translatedSentence || formatted;
    const spoken = baseSpoken && typedQuery
      ? `${baseSpoken} ${typedQuery}`
      : (baseSpoken || typedQuery);
    speakText(spoken, { isFullSentence: true, lang: speakLang });
  } else {
    speakText(combinedFormatted, { isFullSentence: true, lang: prefs.lang });
  }

  if (!formatted) return;

  prefs.learnedTransitions = recordLearnedSentence(prefs.learnedTransitions, tokens);
  const historyEntry = buildHistoryEntry(formatted, prefs.lang, tokenObjects);
  prefs.history = [
    historyEntry,
    ...prefs.history.filter(h => !isSameHistoryEntry(h, historyEntry)),
  ].slice(0, 25);
  savePrefs();
}

function handleUndo() {
  if (typeof searchOpen !== 'undefined' && searchOpen && typeof searchQuery === 'string' && searchQuery.length > 0) {
    const nextQuery = searchQuery.slice(0, -1);
    if (typeof onSearchQueryInput === 'function') {
      onSearchQueryInput(nextQuery);
    } else {
      searchQuery = nextQuery;
      if (typeof syncSearchInputs === 'function') syncSearchInputs();
      if (typeof updateUndoState === 'function') updateUndoState();
    }
    return;
  }
  if (tokenObjects.length === 0) return;
  tokenObjects.pop();
  if (typeof searchOpen !== 'undefined' && searchOpen) {
    if (typeof clearInlineFilter === 'function') {
      clearInlineFilter();
    } else {
      if (typeof searchQuery !== 'undefined') searchQuery = '';
      if (typeof elInlineLetterInput !== 'undefined' && elInlineLetterInput) elInlineLetterInput.value = '';
      if (typeof elBtnInlineFilterClear !== 'undefined' && elBtnInlineFilterClear) elBtnInlineFilterClear.hidden = true;
    }
  } else if (typeof selectedPreviewItem !== 'undefined') {
    selectedPreviewItem = null;
  }
  const nextTabAllowed = typeof isSupportFeatureEnabled === 'function'
    ? isSupportFeatureEnabled('nextWordsTab')
    : true;
  activeTab = tokenObjects.length === 0
    ? 'starters'
    : (nextTabAllowed ? 'next' : (activeTab === 'next' ? 'starters' : activeTab));
  resetToFirstPage();
  if (typeof updateSentenceActionButtons === 'function') updateSentenceActionButtons();
  else if (typeof updateUndoState === 'function') updateUndoState();
  renderAll();
}

function handleClear() {
  tokenObjects = [];
  if (typeof clearInlineFilter === 'function') {
    clearInlineFilter();
  } else {
    if (typeof searchQuery !== 'undefined') searchQuery = '';
    if (typeof elInlineLetterInput !== 'undefined' && elInlineLetterInput) elInlineLetterInput.value = '';
    if (typeof elBtnInlineFilterClear !== 'undefined' && elBtnInlineFilterClear) elBtnInlineFilterClear.hidden = true;
  }
  activeTab = 'starters';
  resetToFirstPage();
  neuralTTS.stop();
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
  clearTimeout(speakPulseTimeout);
  pulseSpeakButton(false);
  if (typeof updateUndoState === 'function') updateUndoState();
  renderAll();
}

// ── Modals & Caregiver Controls ────────────────────────
function openModal(id) { document.getElementById(id).hidden = false; }
function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.hidden = true;
  if (id === 'modal-quick-people') {
    editingPersonIndex = -1;
    confirmingResetPeople = false;
  }
  if (id === 'modal-settings') {
    confirmingResetSettings = false;
    if (typeof renderSettingsResetRow === 'function') renderSettingsResetRow();
  }
}

function updateVolumeUI(vol) {
  const v = clampVolume(vol);
  const slider = document.getElementById('volume-slider');
  const label = document.getElementById('volume-value');
  if (slider) slider.value = String(v);
  if (label) label.textContent = `${Math.round(v * 100)}%`;
}

function renderLanguageSelect() {
  const sel = document.getElementById('language-select');
  if (!sel) return;
  sel.innerHTML = '';
  for (const lang of SUPPORTED_LANGUAGES) {
    const opt = document.createElement('option');
    opt.value = lang.code;
    opt.textContent = lang.name === lang.nativeName ? lang.name : `${lang.name} — ${lang.nativeName}`;
    if (lang.code === prefs.lang) opt.selected = true;
    sel.appendChild(opt);
  }
}

function renderSpeakLanguageSelect() {
  const sel = document.getElementById('speak-language-select');
  if (!sel) return;
  const current = normalizeSpeakLang(prefs.speakLang);
  sel.innerHTML = '';

  const sameOpt = document.createElement('option');
  sameOpt.value = 'same';
  sameOpt.textContent = 'Same as Display Language';
  if (current === 'same') sameOpt.selected = true;
  sel.appendChild(sameOpt);

  for (const lang of SUPPORTED_LANGUAGES) {
    const opt = document.createElement('option');
    opt.value = lang.code;
    opt.textContent = lang.name === lang.nativeName ? lang.name : `${lang.name} — ${lang.nativeName}`;
    if (lang.code === current) opt.selected = true;
    sel.appendChild(opt);
  }
}

function renderMissingOsVoiceNotice() {
  const notice = document.getElementById('missing-os-voice-notice');
  if (!notice) return;
  const speakLang = getEffectiveSpeakLang();
  const shouldShow = hasMissingOSVoice(speakLang) && !hasCachedNeuralVoiceForLang(speakLang);
  notice.hidden = !shouldShow;
  if (!shouldShow) {
    notice.textContent = '';
    return;
  }
  const meta = getLanguageMeta(speakLang);
  const hasNeural = getNeuralVoicesForLang('kokoro', speakLang).length > 0
    || getNeuralVoicesForLang('piper', speakLang).length > 0;
  if (hasNeural) {
    notice.textContent = `No built-in ${meta.name} voice was found on this device. You can download a Neural Voice above or turn on Two-Way Translation Mode to speak in English (or another installed language). On-screen buttons continue to work normally.`;
  } else {
    notice.textContent = `No built-in ${meta.name} voice was found on this device, and no offline neural voice is available for ${meta.name} yet. Tip: Use Two-Way Translation Mode — keep ${meta.name} on screen for the patient and set Speak / Listener Language to English (or another language with a voice) so the nurse or clinician can hear it aloud.`;
  }
}

function renderVoiceSelect() {
  const sel = document.getElementById('voice-select');
  if (!sel) return;
  const speakLang = getEffectiveSpeakLang();
  const meta = getLanguageMeta(speakLang);
  const matched = getMatchingOSVoices(speakLang);
  const autoVoice = pickAutomaticLocalVoice(speakLang);
  const autoLabel = matched.length === 0 && allVoices.length > 0
    ? `Automatic (No built-in ${meta.name} voice found)`
    : (isAppleTouchVoiceDevice() && autoVoice?.name
      ? `Automatic (${autoVoice.name})`
      : `Automatic (${meta.name} On-Device Voice)`);
  sel.innerHTML = `<option value="">${autoLabel}</option>`;
  for (const v of getVoicesForCurrentLang(speakLang)) {
    const opt = document.createElement('option');
    opt.value = v.name;
    opt.textContent = `${v.name} (${v.lang})${v.localService ? '' : ' • Online'}`;
    if (v.name === prefs.voiceName) opt.selected = true;
    sel.appendChild(opt);
  }
  renderMissingOsVoiceNotice();
}

function updateDownloadProgressUI({ percent = 0, loadedBytes = 0, totalBytes = 0, text = '' } = {}) {
  const wrap = document.getElementById('neural-download-progress');
  const bar = document.getElementById('neural-download-bar');
  const fill = document.getElementById('neural-download-fill');
  const label = document.getElementById('neural-download-text');
  if (!wrap || !bar || !fill || !label) return;
  const pct = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
  wrap.hidden = false;
  bar.setAttribute('aria-valuenow', String(pct));
  fill.style.width = `${pct}%`;
  label.textContent = text || `${pct}% (${formatBytesMB(loadedBytes)} / ${formatBytesMB(totalBytes)} MB)`;
}

function renderNeuralVoiceUI() {
  const engineSel = document.getElementById('voice-engine-select');
  const osTip = document.getElementById('os-voice-tip');
  const panel = document.getElementById('neural-voice-panel');
  const voiceSel = document.getElementById('neural-voice-select');
  const statusBadge = document.getElementById('neural-voice-status');
  const downloadBtn = document.getElementById('btn-download-voice');
  const removeBtn = document.getElementById('btn-remove-voice');
  const progressWrap = document.getElementById('neural-download-progress');

  const engine = normalizeEngine(prefs.voiceEngine);
  if (engineSel) engineSel.value = engine;
  if (osTip) osTip.hidden = engine !== 'os';
  if (panel) panel.hidden = engine === 'os';

  if (engine === 'os') {
    if (progressWrap && !isDownloadingVoice) progressWrap.hidden = true;
    renderMissingOsVoiceNotice();
    return;
  }

  const speakLang = getEffectiveSpeakLang();
  const meta = getLanguageMeta(speakLang);
  const voices = getNeuralVoicesForLang(engine, speakLang);
  const otherEngine = engine === 'kokoro' ? 'piper' : 'kokoro';
  const otherHasVoice = getNeuralVoicesForLang(otherEngine, speakLang).length > 0;
  const selectedVoiceId = getSelectedNeuralVoiceId(engine, speakLang);
  if (selectedVoiceId) setSelectedNeuralVoiceId(engine, selectedVoiceId);

  if (voiceSel) {
    voiceSel.innerHTML = '';
    if (voices.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = otherHasVoice
        ? `No ${engine === 'kokoro' ? 'Kokoro' : 'Piper'} voice for ${meta.name} — try ${otherEngine === 'kokoro' ? 'Kokoro' : 'Piper'}`
        : `No offline neural voice available for ${meta.name} yet — try Two-Way Translation Mode`;
      voiceSel.appendChild(opt);
      voiceSel.disabled = true;
    } else {
      for (const v of voices) {
        const opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = v.label;
        if (v.id === selectedVoiceId) opt.selected = true;
        voiceSel.appendChild(opt);
      }
      voiceSel.disabled = isDownloadingVoice;
    }
  }

  const isCached = Boolean(selectedVoiceId && neuralTTS.isVoiceCached(engine, selectedVoiceId));
  const anyCachedForEngine = neuralTTS.getCachedVoices(engine).length > 0;
  const backendLabel = neuralTTS.getBackend() === 'webgpu' ? ' (WebGPU)' : '';

  if (statusBadge) {
    if (isDownloadingVoice) {
      statusBadge.dataset.state = 'downloading';
      statusBadge.textContent = 'Downloading…';
    } else if (lastDownloadError) {
      statusBadge.dataset.state = 'error';
      statusBadge.textContent = 'Download failed';
    } else if (voices.length === 0) {
      statusBadge.dataset.state = 'unavailable';
      statusBadge.textContent = 'Unavailable for language';
    } else if (isCached) {
      statusBadge.dataset.state = 'cached';
      statusBadge.textContent = `Cached offline${backendLabel}`;
    } else {
      statusBadge.dataset.state = 'not-downloaded';
      statusBadge.textContent = 'Not downloaded';
    }
  }

  if (downloadBtn) {
    if (isDownloadingVoice) {
      downloadBtn.textContent = 'Downloading…';
      downloadBtn.disabled = true;
    } else if (voices.length === 0) {
      downloadBtn.textContent = 'Download & Enable Voice';
      downloadBtn.disabled = true;
    } else if (isCached) {
      downloadBtn.textContent = 'Voice Enabled Offline';
      downloadBtn.disabled = true;
    } else {
      downloadBtn.textContent = 'Download & Enable Voice';
      downloadBtn.disabled = false;
    }
  }

  if (removeBtn) {
    removeBtn.hidden = !isCached && !anyCachedForEngine;
    removeBtn.disabled = isDownloadingVoice;
  }

  if (progressWrap && !isDownloadingVoice && !lastDownloadError) {
    progressWrap.hidden = true;
  }
  renderMissingOsVoiceNotice();
}

function resolveHistoryReplay(entry) {
  const text = getHistoryEntryText(entry);
  if (!text) return null;

  const sourceLang = getHistoryEntryLang(entry);
  const tokens = entry && typeof entry === 'object' && Array.isArray(entry.tokens)
    ? entry.tokens
    : [];
  const speakLang = getEffectiveSpeakLang();

  // If the entry's recorded source language matches the current speak language,
  // replay the original sentence directly with that language's voice.
  if (sourceLang && sourceLang === speakLang) {
    return { text, lang: sourceLang, translated: false, hasUntranslated: false };
  }

  // If we have canonical token objects and the target language differs from source
  // (or Translation Mode is active), translate into the current speak language.
  if (tokens.length > 0 && (isTranslationActive() || (sourceLang && sourceLang !== speakLang))) {
    const { translatedSentence, hasUntranslated } = translateTokens(tokens, speakLang, {
      peopleList: prefs.peopleList,
    });
    if (translatedSentence) {
      return {
        text: translatedSentence,
        lang: speakLang,
        translated: sourceLang ? sourceLang !== speakLang : true,
        hasUntranslated,
      };
    }
  }

  // Legacy plain-string entries or entries without tokens:
  // speak with the entry's recorded language if present, otherwise prefs.lang.
  return {
    text,
    lang: sourceLang || prefs.lang,
    translated: false,
    hasUntranslated: false,
  };
}

function renderHistoryModal() {
  const ui = getUiStrings(prefs.lang);
  const list = document.getElementById('history-list');
  list.innerHTML = '';
  if (prefs.history.length === 0) {
    list.innerHTML = '<div style="color:var(--text-muted);font-size:17px;">Spoken sentences appear here so she can replay them with one big tap.</div>';
    return;
  }
  for (const entry of prefs.history) {
    const displayText = getHistoryEntryText(entry);
    if (!displayText) continue;
    const replay = resolveHistoryReplay(entry);
    if (!replay) continue;
    const displayLang = getHistoryEntryLang(entry) || prefs.lang;
    const displayMeta = getLanguageMeta(displayLang);
    const replayMeta = getLanguageMeta(replay.lang);

    const row = document.createElement('div');
    row.className = 'history-item';
    const content = document.createElement('div');
    content.className = 'history-content';
    const txt = document.createElement('div');
    txt.className = 'history-text';
    txt.setAttribute('lang', displayMeta.bcp47);
    txt.setAttribute('dir', displayMeta.dir);
    txt.textContent = displayText;
    content.appendChild(txt);

    if (replay.translated && replay.text !== displayText) {
      const trans = document.createElement('div');
      trans.className = 'history-translation';
      trans.setAttribute('lang', replayMeta.bcp47);
      trans.setAttribute('dir', replayMeta.dir);
      const badge = document.createElement('span');
      badge.className = 'history-translation-badge';
      badge.textContent = replayMeta.code.toUpperCase();
      trans.append(badge, document.createTextNode(replay.text));
      content.appendChild(trans);
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'action-btn btn-speak';
    btn.style.minHeight = '54px';
    btn.style.minWidth = '112px';
    btn.textContent = ui.speak;
    btn.addEventListener('click', () => {
      const currentReplay = resolveHistoryReplay(entry);
      if (!currentReplay) return;
      speakText(currentReplay.text, { isFullSentence: true, lang: currentReplay.lang });
    });
    row.append(content, btn);
    list.appendChild(row);
  }
}

function commitPeopleList(nextList, toastMsg = '') {
  prefs.peopleList = resolvePeopleList({ peopleList: nextList });
  prefs.customPeople = [];
  savePrefs();
  renderQuickPeopleModal();
  renderCaregiverLists();
  renderAll();
  if (toastMsg) showToast(toastMsg);
}

function renderQuickPeopleModal() {
  const ui = getUiStrings(prefs.lang);
  const titleEl = document.getElementById('quick-people-title');
  const addInput = document.getElementById('qp-add-input');
  const addBtn = document.getElementById('qp-add-btn');
  const listEl = document.getElementById('qp-list');
  const resetBtn = document.getElementById('qp-reset-btn');
  const confirmRow = document.getElementById('qp-reset-confirm-row');
  const confirmBtn = document.getElementById('qp-reset-confirm');
  const cancelResetBtn = document.getElementById('qp-reset-cancel');
  if (!listEl) return;

  if (titleEl) titleEl.textContent = ui.quickEditPeople || 'Quick Edit People';
  if (addInput) addInput.placeholder = ui.addPersonPlaceholder || 'Add person name…';
  if (addBtn) addBtn.textContent = `+ ${ui.addPerson || 'Add'}`;
  if (resetBtn) {
    resetBtn.textContent = ui.resetPeople || 'Reset to Defaults';
    resetBtn.hidden = confirmingResetPeople;
  }
  if (confirmRow) confirmRow.hidden = !confirmingResetPeople;
  if (confirmBtn) confirmBtn.textContent = ui.resetPeopleConfirm || 'Confirm Reset';
  if (cancelResetBtn) cancelResetBtn.textContent = ui.cancel || 'Cancel';

  const people = Array.isArray(prefs.peopleList) ? prefs.peopleList : resolvePeopleList({});
  listEl.innerHTML = '';

  if (people.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'qp-empty';
    empty.textContent = ui.emptyPeopleHint || 'No people saved yet. Add a name above.';
    listEl.appendChild(empty);
    return;
  }

  let inputToFocus = null;
  people.forEach((name, idx) => {
    const row = document.createElement('div');
    row.className = 'qp-row';
    row.dataset.personIndex = String(idx);

    if (editingPersonIndex === idx) {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'text-input qp-rename-input';
      input.value = name;
      input.setAttribute('aria-label', `${ui.renamePerson || 'Rename'} ${name}`);
      input.autocomplete = 'off';

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'qp-btn qp-btn-save';
      saveBtn.textContent = ui.save || 'Save';

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'qp-btn qp-btn-cancel';
      cancelBtn.textContent = ui.cancel || 'Cancel';

      const commitRename = () => {
        const nextName = input.value.trim();
        if (!nextName) {
          showToast('Enter a name');
          input.focus();
          return;
        }
        const normCurrent = normalizeKey(name);
        const normNext = normalizeKey(nextName);
        if (normNext !== normCurrent && people.some((p, i) => i !== idx && normalizeKey(p) === normNext)) {
          showToast(`"${nextName}" is already in the list`);
          input.focus();
          return;
        }
        editingPersonIndex = -1;
        if (nextName === name) {
          renderQuickPeopleModal();
          return;
        }
        const updated = renamePerson(people, idx, nextName);
        commitPeopleList(updated, `Renamed "${name}" to "${nextName}"`);
      };

      saveBtn.addEventListener('click', commitRename);
      cancelBtn.addEventListener('click', () => {
        editingPersonIndex = -1;
        renderQuickPeopleModal();
      });
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          commitRename();
        } else if (ev.key === 'Escape') {
          ev.preventDefault();
          editingPersonIndex = -1;
          renderQuickPeopleModal();
        }
      });

      row.append(input, saveBtn, cancelBtn);
      inputToFocus = input;
    } else {
      const label = document.createElement('span');
      label.className = 'qp-name';
      label.textContent = name;

      const actions = document.createElement('div');
      actions.className = 'qp-actions';

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'qp-btn qp-btn-move';
      upBtn.textContent = '↑';
      upBtn.disabled = idx === 0;
      upBtn.setAttribute('aria-label', `${ui.moveUp || 'Move up'} ${name}`);
      upBtn.addEventListener('click', () => {
        editingPersonIndex = -1;
        confirmingResetPeople = false;
        commitPeopleList(movePerson(people, idx, 'up'));
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'qp-btn qp-btn-move';
      downBtn.textContent = '↓';
      downBtn.disabled = idx === people.length - 1;
      downBtn.setAttribute('aria-label', `${ui.moveDown || 'Move down'} ${name}`);
      downBtn.addEventListener('click', () => {
        editingPersonIndex = -1;
        confirmingResetPeople = false;
        commitPeopleList(movePerson(people, idx, 'down'));
      });

      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'qp-btn qp-btn-rename';
      renameBtn.textContent = ui.renamePerson || 'Rename';
      renameBtn.setAttribute('aria-label', `${ui.renamePerson || 'Rename'} ${name}`);
      renameBtn.addEventListener('click', () => {
        editingPersonIndex = idx;
        confirmingResetPeople = false;
        renderQuickPeopleModal();
      });

      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'qp-btn qp-btn-remove';
      rmBtn.textContent = '×';
      rmBtn.setAttribute('aria-label', `${ui.removePerson || 'Remove'} ${name}`);
      rmBtn.addEventListener('click', () => {
        editingPersonIndex = -1;
        confirmingResetPeople = false;
        commitPeopleList(removePerson(people, idx), `Removed "${name}"`);
      });

      actions.append(upBtn, downBtn, renameBtn, rmBtn);
      row.append(label, actions);
    }

    listEl.appendChild(row);
  });

  if (inputToFocus) {
    setTimeout(() => {
      inputToFocus.focus();
      inputToFocus.select?.();
    }, 30);
  }
}

function openQuickPeopleModal() {
  editingPersonIndex = -1;
  confirmingResetPeople = false;
  const addInput = document.getElementById('qp-add-input');
  if (addInput) addInput.value = '';
  renderQuickPeopleModal();
  openModal('modal-quick-people');
}

function handleAddPersonFromInput(inputId) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const name = input.value.trim();
  if (!name) return;
  const current = Array.isArray(prefs.peopleList) ? prefs.peopleList : resolvePeopleList({});
  if (current.some(n => normalizeKey(n) === normalizeKey(name))) {
    showToast(`"${name}" is already in the list`);
    input.value = '';
    return;
  }
  editingPersonIndex = -1;
  confirmingResetPeople = false;
  input.value = '';
  commitPeopleList(addPerson(current, name), `Added "${name}"`);
}

function renderPinnedTopicsSettings() {
  const ui = getUiStrings(prefs.lang);
  const pinnedSet = new Set(getPinnedTopics());
  const countEl = document.getElementById('pinned-topics-count');
  if (countEl) {
    countEl.textContent = ui.pinnedCount.replace('{count}', String(pinnedSet.size));
  }
  for (const topicId of TOPIC_BOARD_IDS) {
    const checkbox = document.getElementById(`pin-topic-${topicId}`);
    if (checkbox) {
      checkbox.checked = pinnedSet.has(topicId);
    }
    const labelEl = document.querySelector(`[data-topic-label="${topicId}"]`);
    if (labelEl) {
      labelEl.textContent = ui.tabs[topicId];
    }
  }
}

function renderCaregiverLists() {
  renderPinnedTopicsSettings();
  // 1. Custom Board Words (per-device local only)
  const boardWordsEl = document.getElementById('custom-board-words-list');
  boardWordsEl.innerHTML = '';
  const ui = getUiStrings(prefs.lang);
  for (const [boardId, items] of Object.entries(prefs.customBoardWords || {})) {
    if (!Array.isArray(items)) continue;
    const boardLabel = ui.tabs[boardId] || boardId;
    for (const item of items) {
      const chip = document.createElement('span');
      chip.className = 'removable-chip';
      chip.textContent = `[${boardLabel}] ${item.text}${item.instantSpeak ? ' ⚡' : ''}`;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = '×';
      rm.setAttribute('aria-label', `Remove ${item.text}`);
      rm.addEventListener('click', () => {
        prefs.customBoardWords[boardId] = (prefs.customBoardWords[boardId] || []).filter(w => normalizeKey(w.text) !== normalizeKey(item.text));
        if (prefs.customBoardWords[boardId].length === 0) delete prefs.customBoardWords[boardId];
        savePrefs();
        renderCaregiverLists();
        renderAll();
      });
      chip.appendChild(rm);
      boardWordsEl.appendChild(chip);
    }
  }

  // 2. Editable Per-Device People List
  const peopleEl = document.getElementById('custom-people-list');
  const peopleCountEl = document.getElementById('settings-people-count');
  const activePeople = Array.isArray(prefs.peopleList) ? prefs.peopleList : resolvePeopleList({});
  if (peopleCountEl) {
    peopleCountEl.textContent = `${activePeople.length} saved`;
  }
  peopleEl.innerHTML = '';
  for (const name of activePeople) {
    const chip = document.createElement('span');
    chip.className = 'removable-chip';
    chip.textContent = name;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.textContent = '×';
    rm.setAttribute('aria-label', `${ui.removePerson || 'Remove'} ${name}`);
    rm.addEventListener('click', () => {
      commitPeopleList(removePerson(activePeople, name), `Removed "${name}"`);
    });
    chip.appendChild(rm);
    peopleEl.appendChild(chip);
  }

  // 3. Custom Follow-Up Rules
  const rulesEl = document.getElementById('custom-rules-list');
  rulesEl.innerHTML = '';
  for (const [trigger, list] of Object.entries(prefs.customRules)) {
    const chip = document.createElement('span');
    chip.className = 'removable-chip';
    chip.textContent = `${trigger} → ${list.join(', ')}`;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.textContent = '×';
    rm.addEventListener('click', () => {
      delete prefs.customRules[trigger];
      savePrefs();
      renderCaregiverLists();
      renderAll();
    });
    chip.appendChild(rm);
    rulesEl.appendChild(chip);
  }
}

function openSettingsModal() {
  confirmingResetSettings = false;
  syncSettingsControls();
  openModal('modal-settings');
}

function renderSettingsResetRow() {
  const ui = typeof getUiStrings === 'function' ? (getUiStrings(prefs.lang) || {}) : {};
  const resetBtn = document.getElementById('settings-reset-btn');
  const confirmRow = document.getElementById('settings-reset-confirm-row');
  const promptEl = document.getElementById('settings-reset-prompt');
  const confirmBtn = document.getElementById('settings-reset-confirm');
  const cancelBtn = document.getElementById('settings-reset-cancel');

  if (resetBtn) {
    resetBtn.textContent = ui.resetSettings || 'Reset to Defaults';
    resetBtn.hidden = confirmingResetSettings;
  }
  if (confirmRow) {
    confirmRow.hidden = !confirmingResetSettings;
  }
  if (promptEl) {
    promptEl.textContent = ui.resetSettingsPrompt || 'Reset all settings to defaults? Your saved words, people, and history will be kept.';
  }
  if (confirmBtn) {
    confirmBtn.textContent = ui.resetSettingsConfirm || 'Confirm Reset';
  }
  if (cancelBtn) {
    cancelBtn.textContent = ui.resetSettingsCancel || ui.cancel || 'Cancel';
  }
}

function syncSettingsControls() {
  if (typeof renderSupportLevelSettings === 'function') renderSupportLevelSettings();
  if (typeof renderLanguageSelect === 'function') renderLanguageSelect();
  if (typeof renderSpeakLanguageSelect === 'function') renderSpeakLanguageSelect();
  const rateSlider = document.getElementById('rate-slider');
  if (rateSlider) rateSlider.value = String(prefs.rate);
  const rateValue = document.getElementById('rate-value');
  if (rateValue) rateValue.textContent = `${Number(prefs.rate).toFixed(2)}×`;
  if (typeof updateVolumeUI === 'function') updateVolumeUI(prefs.volume);
  const speakTap = document.getElementById('toggle-speak-tap');
  if (speakTap) speakTap.checked = Boolean(prefs.speakOnTap);
  const navModeSelect = document.getElementById('nav-mode-select');
  if (navModeSelect) navModeSelect.value = prefs.navigationMode === 'paging' ? 'paging' : 'scrolling';
  const painStyleSelect = document.getElementById('pain-scale-style-select');
  if (painStyleSelect) painStyleSelect.value = normalizePainScaleStyle(prefs.painScaleStyle);
  const colsSelect = document.getElementById('grid-cols-select');
  if (colsSelect) colsSelect.value = String(normalizeColsPref(prefs.cols));
  if (typeof updateGridColsNote === 'function') updateGridColsNote();
  if (typeof renderVoiceSelect === 'function') renderVoiceSelect();
  if (typeof renderNeuralVoiceUI === 'function') renderNeuralVoiceUI();
  if (typeof renderCaregiverLists === 'function') renderCaregiverLists();
  if (typeof renderPinnedTopicsSettings === 'function') renderPinnedTopicsSettings();
  renderSettingsResetRow();
}

function resetSettingsToDefaults() {
  const prev = prefs && typeof prefs === 'object' ? prefs : {};
  prefs = normalizePrefs({
    lang: defaultPrefs.lang,
    speakLang: defaultPrefs.speakLang,
    supportLevel: defaultPrefs.supportLevel,
    speakOnTap: defaultPrefs.speakOnTap,
    rate: defaultPrefs.rate,
    volume: defaultPrefs.volume,
    theme: defaultPrefs.theme,
    cols: defaultPrefs.cols,
    navigationMode: defaultPrefs.navigationMode,
    navModeExplicit: false,
    painScaleStyle: defaultPrefs.painScaleStyle,
    pinnedTopics: [],
    voiceName: prev.voiceName,
    voiceEngine: prev.voiceEngine,
    kokoroVoiceId: prev.kokoroVoiceId,
    piperVoiceId: prev.piperVoiceId,
    cachedNeuralVoices: prev.cachedNeuralVoices,
    peopleList: prev.peopleList,
    customPeople: prev.customPeople,
    customBoardWords: prev.customBoardWords,
    customRules: prev.customRules,
    learnedTransitions: prev.learnedTransitions,
    history: prev.history,
  });

  confirmingResetSettings = false;
  if (typeof resetToFirstPage === 'function') resetToFirstPage();
  if (typeof neuralTTS !== 'undefined' && neuralTTS && typeof neuralTTS.setVolume === 'function') {
    neuralTTS.setVolume(defaultPrefs.volume);
  }
  const instantCheck = document.getElementById('custom-word-instant');
  if (instantCheck) instantCheck.checked = true;

  savePrefs();
  if (typeof document !== 'undefined' && document.body?.classList) {
    document.body.classList.toggle('theme-night', prefs.theme === 'night');
  }
  renderAll();
  if (typeof renderSupportLevelSettings === 'function') renderSupportLevelSettings();
  if (typeof renderPinnedTopicsSettings === 'function') renderPinnedTopicsSettings();
  syncSettingsControls();
  const ui = typeof getUiStrings === 'function' ? (getUiStrings(prefs.lang) || {}) : {};
  showToast(ui.resetSettingsDone || 'Settings reset to defaults');
}

// ── Event Wiring ───────────────────────────────────────
elBtnSpeak.addEventListener('click', handleSpeakSentence);
elSentenceDisplay.addEventListener('click', handleSpeakSentence);
elBtnUndo.addEventListener('click', handleUndo);
elBtnClear.addEventListener('click', handleClear);

if (elBtnPrevPage) {
  elBtnPrevPage.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      elGrid.scrollTop = 0;
      renderTiles();
    }
  });
}

if (elBtnNextPage) {
  elBtnNextPage.addEventListener('click', () => {
    const allItems = getCurrentTiles();
    const paged = paginateItems(allItems, currentPage, getPageSize());
    if (paged.hasNext) {
      currentPage = paged.page + 1;
      elGrid.scrollTop = 0;
      renderTiles();
    }
  });
}

let viewportResizeTimer = null;
const onViewportChange = () => {
  updateScrollingGridMetrics();
  clearTimeout(viewportResizeTimer);
  viewportResizeTimer = setTimeout(() => {
    renderAll();
  }, 90);
};
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('orientationchange', onViewportChange);
}
const onVisualViewportResize = () => {
  if (typeof updateScrollingGridMetrics === 'function') updateScrollingGridMetrics();
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => {
      if (typeof updateScrollingGridMetrics === 'function') updateScrollingGridMetrics();
    });
  }
};
if (typeof window !== 'undefined' && window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
  window.visualViewport.addEventListener('resize', onVisualViewportResize);
}
if (typeof ResizeObserver === 'function' && elGrid) {
  const gridResizeObserver = new ResizeObserver(() => {
    updateScrollingGridMetrics();
  });
  gridResizeObserver.observe(elGrid);
}
for (const query of [phoneMediaQuery, coarsePointerQuery]) {
  query?.addEventListener?.('change', () => syncInlineInputMode());
}
if (phoneMediaQuery) {
  if (typeof phoneMediaQuery.addEventListener === 'function') {
    phoneMediaQuery.addEventListener('change', onViewportChange);
  } else if (typeof phoneMediaQuery.addListener === 'function') {
    phoneMediaQuery.addListener(onViewportChange);
  }
}

elBtnTheme.addEventListener('click', () => {
  prefs.theme = prefs.theme === 'night' ? 'classic' : 'night';
  savePrefs();
  applyLanguageAndTheme();
});

if (elBtnFullscreen) {
  elBtnFullscreen.addEventListener('click', () => {
    toggleFullscreen();
  });
}

document.addEventListener('fullscreenchange', updateFullscreenUI);
document.addEventListener('webkitfullscreenchange', updateFullscreenUI);
document.addEventListener('fullscreenerror', updateFullscreenUI);
document.addEventListener('webkitfullscreenerror', updateFullscreenUI);

const onFullscreenLayoutChange = () => {
  if (typeof updateScrollingGridMetrics === 'function') updateScrollingGridMetrics();
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => {
      if (typeof updateScrollingGridMetrics === 'function') updateScrollingGridMetrics();
    });
  }
};
document.addEventListener('fullscreenchange', onFullscreenLayoutChange);
document.addEventListener('webkitfullscreenchange', onFullscreenLayoutChange);

if (standaloneMediaQuery) {
  if (typeof standaloneMediaQuery.addEventListener === 'function') {
    standaloneMediaQuery.addEventListener('change', updateFullscreenUI);
  } else if (typeof standaloneMediaQuery.addListener === 'function') {
    standaloneMediaQuery.addListener(updateFullscreenUI);
  }
}

if (elToast) {
  elToast.addEventListener('click', () => {
    clearTimeout(toastTimer);
    elToast.hidden = true;
  });
}

document.getElementById('btn-history').addEventListener('click', () => {
  if (!isSupportFeatureEnabled('history')) return;
  renderHistoryModal();
  openModal('modal-history');
});

// ── Inline Word & Name Finder Wiring ───────────────────
function isFilterActive() {
  const level = typeof normalizeSupportLevel === 'function'
    ? normalizeSupportLevel(prefs.supportLevel)
    : 'full';
  const searchAllowed = typeof isSupportFeatureEnabled === 'function'
    ? isSupportFeatureEnabled('search', level)
    : true;
  const inlineAllowed = typeof isSupportFeatureEnabled === 'function'
    ? isSupportFeatureEnabled('inlineFilter', level)
    : true;
  return Boolean(
    (searchAllowed || inlineAllowed)
    && ((typeof searchOpen !== 'undefined' && searchOpen)
      || (typeof searchQuery !== 'undefined' && String(searchQuery).trim().length > 0))
  );
}

// ── "Type letter…" keyboard handling ───────────────────
// On touch devices the box keeps the soft keyboard down (inputmode="none") so the
// big A–Z buttons stay visible; ⌨ opts in to the native keyboard until the picker
// closes. Physical keyboards type into the box either way.
let nativeKeyboardOn = false;

function syncInlineInputMode() {
  const soft = usesOnScreenKeyboard();
  if (elInlineLetterInput) {
    elInlineLetterInput.setAttribute('inputmode', soft && !nativeKeyboardOn ? 'none' : 'search');
  }
  if (elBtnNativeKeyboard) {
    elBtnNativeKeyboard.hidden = !soft;
    elBtnNativeKeyboard.setAttribute('aria-pressed', String(soft && nativeKeyboardOn));
  }
}

function releaseInlineKeyboard() {
  nativeKeyboardOn = false;
  syncInlineInputMode();
  if (usesOnScreenKeyboard()) {
    try { elInlineLetterInput?.blur(); } catch {}
  }
}

// iOS ignores user-scalable=no in the browser, so block its pinch gesture directly.
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  }
}

function openLetterPicker() {
  if (!isSupportFeatureEnabled('inlineFilter')) return;
  if (typeof painOpen !== 'undefined' && painOpen) {
    painOpen = false;
    painSelectedLevel = null;
    if (typeof syncPainPanelVisibility === 'function') syncPainPanelVisibility();
    setSearchOpen(true, false);
    return;
  }
  if (searchOpen) return;
  setSearchOpen(true, false);
}

function syncInlineFilterUI() {
  const hasQuery = typeof searchQuery !== 'undefined' && String(searchQuery).length > 0;
  const filtering = isFilterActive();
  if (typeof document !== 'undefined' && document.body?.classList) {
    document.body.classList.toggle('is-filtering', filtering);
  }
  if (typeof elInlineLetterInput !== 'undefined' && elInlineLetterInput && elInlineLetterInput.value !== searchQuery) {
    elInlineLetterInput.value = searchQuery;
  }
  if (typeof elBtnInlineFilterClear !== 'undefined' && elBtnInlineFilterClear) {
    elBtnInlineFilterClear.hidden = !hasQuery;
  }
}

function clearInlineFilter() {
  searchQuery = '';
  if (typeof selectedPreviewItem !== 'undefined') selectedPreviewItem = null;
  if (typeof elInlineLetterInput !== 'undefined' && elInlineLetterInput) elInlineLetterInput.value = '';
  if (typeof elBtnInlineFilterClear !== 'undefined' && elBtnInlineFilterClear) elBtnInlineFilterClear.hidden = true;
  if (typeof document !== 'undefined' && document.body?.classList) {
    document.body.classList.toggle('is-filtering', Boolean(typeof searchOpen !== 'undefined' && searchOpen));
  }
  if (typeof updateSentenceActionButtons === 'function') updateSentenceActionButtons();
  else if (typeof updateUndoState === 'function') updateUndoState();
}

function shouldHighlightBeforeAdd(item) {
  if (!item) return false;
  if (item.role === 'urgent') return false;
  // Urgent-board phrases such as "I need water" use role 'need'/'action', not 'urgent'.
  if (item.instantSpeak || String(item.conceptId || '').startsWith('urgent.')) return false;
  if (item.insertText) return false; // explicit "Use <typed>" fallback commits in 1 tap
  const level = typeof normalizeSupportLevel === 'function'
    ? normalizeSupportLevel(prefs.supportLevel)
    : 'full';
  if (level !== 'full') return false;
  return Boolean(previewMode);
}

function handleTilePress(item) {
  if (!shouldHighlightBeforeAdd(item)) {
    handleTileTap(item);
    return;
  }
  const key = item.insertText || item.text;
  const currentKey = selectedPreviewItem ? (selectedPreviewItem.insertText || selectedPreviewItem.text) : null;
  if (currentKey && currentKey === key) {
    // Second tap on same highlighted word deselects it!
    selectedPreviewItem = null;
    renderTiles();
    return;
  }
  selectedPreviewItem = item;
  renderTiles();
}

// Enter in either letter input selects the top match: 1-tap add by default,
// highlight in Preview mode, and a second Enter confirms the highlighted word.
function handleFilterEnter() {
  if (!isFilterActive()) return;
  const first = getCurrentTiles()[0];
  if (!first) return;
  const firstKey = first.insertText || first.text;
  const currentKey = selectedPreviewItem ? (selectedPreviewItem.insertText || selectedPreviewItem.text) : null;
  if (currentKey && currentKey === firstKey && shouldHighlightBeforeAdd(first)) {
    const chosen = selectedPreviewItem;
    selectedPreviewItem = null;
    handleTileTap(chosen);
    return;
  }
  handleTilePress(first);
}

function renderWordPreview() {
  if (!elWordPreviewBar) return;
  const previewAllowed = typeof isSupportFeatureEnabled === 'function'
    ? (isSupportFeatureEnabled('preview') || (typeof searchOpen !== 'undefined' && Boolean(searchOpen) && isSupportFeatureEnabled('search')))
    : true;
  const isSearching = (typeof isFilterActive === 'function')
    ? isFilterActive()
    : ((typeof searchOpen !== 'undefined' && Boolean(searchOpen))
      || (typeof searchQuery !== 'undefined' && String(searchQuery).trim().length > 0));
  const isTopicsHub = !isSearching && activeTab === 'topics';
  const active = previewAllowed && !isTopicsHub && Boolean(selectedPreviewItem);
  if (typeof document !== 'undefined' && document.body?.classList) {
    document.body.classList.toggle('has-word-preview', active);
  }
  if (!active) {
    elWordPreviewBar.hidden = true;
    return;
  }
  const wordText = (selectedPreviewItem.insertText || selectedPreviewItem.text || '').trim();
  if (!wordText) {
    elWordPreviewBar.hidden = true;
    return;
  }
  elWordPreviewBar.hidden = false;
  if (elBtnPreviewAdd) {
    elBtnPreviewAdd.textContent = `✓ Add "${wordText}"`;
  }
  if (elBtnPreviewHone) {
    elBtnPreviewHone.hidden = Boolean(searchOpen);
  }
  if (elWordPreviewLabel) {
    elWordPreviewLabel.textContent = `Next choices if you add "${wordText}":`;
  }
  if (elWordPreviewOptions) {
    const previewTokens = [...getTokenTexts(), wordText];
    const nextOptions = getLocalizedPredictions(previewTokens, {
      lang: prefs.lang,
      limit: 10,
      customRules: prefs.customRules,
      learnedTransitions: prefs.learnedTransitions,
      peopleList: prefs.peopleList,
      customBoardWords: prefs.customBoardWords,
    });
    elWordPreviewOptions.innerHTML = '';
    elWordPreviewOptions.scrollLeft = 0;
    for (const opt of nextOptions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preview-opt-btn';
      btn.textContent = opt.text;
      btn.addEventListener('click', () => {
        const baseItem = selectedPreviewItem;
        selectedPreviewItem = null;
        if (baseItem) {
          handleTileTap(baseItem);
        }
        handleTileTap(opt);
      });
      elWordPreviewOptions.appendChild(btn);
    }
  }
}

function setSearchOpen(open, focusInput = true) {
  if (open && !isSupportFeatureEnabled('search') && !isSupportFeatureEnabled('inlineFilter')) return;
  if (open && typeof painOpen !== 'undefined' && painOpen) {
    painOpen = false;
    painSelectedLevel = null;
    if (typeof syncPainPanelVisibility === 'function') syncPainPanelVisibility();
  }
  searchOpen = Boolean(open);
  selectedPreviewItem = null;
  if (!searchOpen) {
    clearSearchQueryAndInputs();
    releaseInlineKeyboard();
  } else {
    syncSearchInputs();
  }
  if (typeof document !== 'undefined' && document.body?.classList) {
    document.body.classList.toggle('is-searching', searchOpen);
    document.body.classList.toggle('is-filtering', isFilterActive());
    document.body.classList.remove('has-word-preview');
  }
  if (elSearchBar) elSearchBar.hidden = !searchOpen;
  if (searchOpen && elGrid) elGrid.classList.remove('is-topics-hub');
  if (searchOpen && elBtnBackTopics) elBtnBackTopics.hidden = true;
  resetToFirstPage();
  if (typeof updateSentenceActionButtons === 'function') updateSentenceActionButtons();
  else if (typeof updateUndoState === 'function') updateUndoState();
  renderAll();
  if (searchOpen && focusInput && elInlineLetterInput && !usesOnScreenKeyboard()) {
    setTimeout(() => { try { elInlineLetterInput.focus(); } catch {} }, 40);
  }
}

elBtnLettersPrev?.addEventListener('click', () => {
  if (!elSearchWordOptions) return;
  const step = Math.max(180, Math.floor(elSearchWordOptions.clientWidth * 0.8));
  elSearchWordOptions.scrollBy({ left: -step, behavior: 'smooth' });
});

elBtnLettersNext?.addEventListener('click', () => {
  if (!elSearchWordOptions) return;
  const step = Math.max(180, Math.floor(elSearchWordOptions.clientWidth * 0.8));
  elSearchWordOptions.scrollBy({ left: step, behavior: 'smooth' });
});

elBtnPreviewMode?.addEventListener('click', () => {
  if (!isSupportFeatureEnabled('preview')) return;
  previewMode = !previewMode;
  if (!previewMode) selectedPreviewItem = null;
  elBtnPreviewMode.setAttribute('aria-pressed', previewMode ? 'true' : 'false');
  renderTiles();
});

elBtnPreviewAdd?.addEventListener('click', () => {
  if (!selectedPreviewItem) return;
  const chosen = selectedPreviewItem;
  selectedPreviewItem = null;
  handleTileTap(chosen);
  clearSearchQueryAndInputs();
});

elBtnPreviewHone?.addEventListener('click', () => {
  const chosenText = selectedPreviewItem ? (selectedPreviewItem.insertText || selectedPreviewItem.text || '').trim() : '';
  selectedPreviewItem = null;
  if (chosenText) searchQuery = chosenText;
  syncSearchInputs();
  setSearchOpen(true, false);
});

elBtnPreviewClear?.addEventListener('click', () => {
  selectedPreviewItem = null;
  renderTiles();
});

elBtnPreviewPrev?.addEventListener('click', () => {
  if (!elWordPreviewOptions) return;
  const step = Math.max(160, Math.floor(elWordPreviewOptions.clientWidth * 0.75));
  elWordPreviewOptions.scrollBy({ left: -step, behavior: 'smooth' });
});

elBtnPreviewNext?.addEventListener('click', () => {
  if (!elWordPreviewOptions) return;
  const step = Math.max(160, Math.floor(elWordPreviewOptions.clientWidth * 0.75));
  elWordPreviewOptions.scrollBy({ left: step, behavior: 'smooth' });
});

elInlineLetterInput?.addEventListener('input', () => {
  if (typeof isSupportFeatureEnabled === 'function' && !isSupportFeatureEnabled('inlineFilter')) return;
  onSearchQueryInput(elInlineLetterInput.value || '');
  // Typing again after a word was added (box still focused) brings the picker back.
  if (searchQuery.trim()) openLetterPicker();
});

// pointerdown runs before focus, so inputmode is right before a keyboard could appear.
elInlineLetterInput?.addEventListener('pointerdown', syncInlineInputMode);
elInlineLetterInput?.addEventListener('focus', openLetterPicker);
// A tap on an already-focused box fires no focus event.
elInlineLetterInput?.addEventListener('click', openLetterPicker);

elBtnNativeKeyboard?.addEventListener('click', () => {
  nativeKeyboardOn = !nativeKeyboardOn;
  syncInlineInputMode();
  // Mobile browsers only re-read inputmode on a fresh focus, inside the tap itself.
  try {
    elInlineLetterInput?.blur();
    elInlineLetterInput?.focus();
  } catch {}
});

syncInlineInputMode();

elInlineLetterInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    clearInlineFilter();
    if (searchOpen) {
      setSearchOpen(false, false);
    } else {
      resetToFirstPage();
      renderAll();
    }
    try { elInlineLetterInput.blur(); } catch {}
  } else if (e.key === 'Enter') {
    e.preventDefault();
    handleFilterEnter();
  } else if (e.key === 'Backspace' && (elInlineLetterInput.value || '') === '') {
    // Do not corrupt sentence tokens when Backspace is pressed on an empty filter.
    return;
  }
});

elBtnInlineFilterClear?.addEventListener('click', () => {
  if (typeof selectedPreviewItem !== 'undefined') selectedPreviewItem = null;
  clearSearchQueryAndInputs();
  resetToFirstPage();
  renderAll();
  try { elInlineLetterInput?.focus(); } catch {}
});

elBtnSearchClose?.addEventListener('click', () => {
  setSearchOpen(false, false);
});

document.getElementById('btn-keyboard').addEventListener('click', () => {
  if (!isSupportFeatureEnabled('keyboard')) return;
  const input = document.getElementById('kbd-input');
  input.value = '';
  openModal('modal-keyboard');
  setTimeout(() => input.focus(), 80);
});

document.getElementById('kbd-add-only').addEventListener('click', () => {
  const val = document.getElementById('kbd-input').value.trim();
  if (val) handleTileTap({ text: val, isCustom: true }, { forceCustom: true });
  closeModal('modal-keyboard');
});

document.getElementById('kbd-add-speak').addEventListener('click', () => {
  const val = document.getElementById('kbd-input').value.trim();
  if (val) {
    tokenObjects.push(buildTokenObject({ text: val, isCustom: true }, { forceCustom: true }));
    activeTab = 'next';
    resetToFirstPage();
    renderAll();
    handleSpeakSentence();
  }
  closeModal('modal-keyboard');
});

if (elBtnFlipLangs) {
  elBtnFlipLangs.addEventListener('click', () => {
    if (!isSupportFeatureEnabled('translation') || !isTranslationActive()) return;
    const prevLang = prefs.lang;
    const prevSpeak = getEffectiveSpeakLang();
    prefs.lang = prevSpeak;
    prefs.speakLang = prevLang;
    prefs.voiceName = '';
    lastDownloadError = '';
    tokenObjects = [];
    activeTab = 'starters';
    resetToFirstPage();
    savePrefs();
    renderLanguageSelect();
    renderSpeakLanguageSelect();
    renderVoiceSelect();
    renderNeuralVoiceUI();
    renderCaregiverLists();
    renderQuickPeopleModal();
    renderAll();
    maybePrecacheUrgentPhrases();
    const srcMeta = getLanguageMeta(prefs.lang);
    const dstMeta = getLanguageMeta(getEffectiveSpeakLang());
    showToast(`${srcMeta.nativeName} → ${dstMeta.nativeName}`);
  });
}

document.getElementById('btn-settings').addEventListener('click', openSettingsModal);

document.getElementById('speak-language-select').addEventListener('change', (e) => {
  prefs.speakLang = normalizeSpeakLang(e.target.value);
  prefs.voiceName = '';
  lastDownloadError = '';
  savePrefs();
  renderVoiceSelect();
  renderNeuralVoiceUI();
  renderAll();
  maybePrecacheUrgentPhrases();
  if (isTranslationActive()) {
    const srcMeta = getLanguageMeta(prefs.lang);
    const dstMeta = getLanguageMeta(getEffectiveSpeakLang());
    showToast(`Translate: ${srcMeta.code.toUpperCase()} → ${dstMeta.code.toUpperCase()}`);
  } else {
    showToast('Translation mode off');
  }
});

document.getElementById('language-select').addEventListener('change', (e) => {
  const code = e.target.value;
  if (!SUPPORTED_LANGUAGES.some(l => l.code === code)) return;
  prefs.lang = code;
  prefs.voiceName = ''; // auto-pick matching voice for new language
  lastDownloadError = '';
  tokenObjects = [];
  activeTab = 'starters';
  resetToFirstPage();
  savePrefs();
  renderSpeakLanguageSelect();
  renderVoiceSelect();
  renderNeuralVoiceUI();
  renderCaregiverLists();
  renderQuickPeopleModal();
  renderAll();
  maybePrecacheUrgentPhrases();
  const meta = getLanguageMeta(code);
  showToast(`Language: ${meta.nativeName}`);
});

document.getElementById('btn-add-board-word').addEventListener('click', () => {
  const boardId = document.getElementById('custom-word-board').value || 'starters';
  const textInput = document.getElementById('custom-word-text');
  const speakInput = document.getElementById('custom-word-speak');
  const instantCheck = document.getElementById('custom-word-instant');
  const text = textInput.value.trim();
  const speakTextVal = speakInput.value.trim();
  if (!text) return;

  const list = Array.isArray(prefs.customBoardWords[boardId]) ? prefs.customBoardWords[boardId] : [];
  const filtered = list.filter(w => normalizeKey(w.text) !== normalizeKey(text));
  filtered.unshift({
    text,
    ...(speakTextVal ? { speakText: speakTextVal } : {}),
    instantSpeak: Boolean(instantCheck.checked),
    role: boardId === 'urgent' ? 'urgent' : 'custom',
  });
  prefs.customBoardWords[boardId] = filtered;
  savePrefs();
  renderCaregiverLists();
  renderAll();
  textInput.value = '';
  speakInput.value = '';
  instantCheck.checked = true;
  showToast(`Added "${text}" to this device`);
});

document.getElementById('voice-select').addEventListener('change', (e) => { prefs.voiceName = e.target.value; savePrefs(); });
document.getElementById('voice-engine-select').addEventListener('change', (e) => {
  const nextEngine = normalizeEngine(e.target.value);
  prefs.voiceEngine = nextEngine;
  lastDownloadError = '';
  if (nextEngine !== 'os') {
    const voiceId = getSelectedNeuralVoiceId(nextEngine, getEffectiveSpeakLang());
    if (voiceId) setSelectedNeuralVoiceId(nextEngine, voiceId);
  }
  savePrefs();
  renderNeuralVoiceUI();
  if (nextEngine !== 'os') {
    maybePrecacheUrgentPhrases();
  }
});
document.getElementById('neural-voice-select').addEventListener('change', (e) => {
  const engine = normalizeEngine(prefs.voiceEngine);
  const voiceId = e.target.value;
  lastDownloadError = '';
  if (engine !== 'os' && voiceId) {
    setSelectedNeuralVoiceId(engine, voiceId);
    savePrefs();
    renderNeuralVoiceUI();
    maybePrecacheUrgentPhrases();
  }
});
document.getElementById('btn-download-voice').addEventListener('click', async () => {
  const engine = normalizeEngine(prefs.voiceEngine);
  const voiceSel = document.getElementById('neural-voice-select');
  const voiceId = voiceSel ? voiceSel.value : '';
  if (engine === 'os' || !voiceId || isDownloadingVoice) return;

  isDownloadingVoice = true;
  lastDownloadError = '';
  updateDownloadProgressUI({ percent: 0, loadedBytes: 0, totalBytes: (engine === 'kokoro' ? 85 : 20) * 1024 * 1024 });
  renderNeuralVoiceUI();

  try {
    await neuralTTS.downloadAndEnableVoice({
      engine,
      voiceId,
      lang: getEffectiveSpeakLang(),
      onProgress: (info) => {
        updateDownloadProgressUI({
          percent: info.percent,
          loadedBytes: info.loadedBytes,
          totalBytes: info.totalBytes,
        });
      },
    });
    setSelectedNeuralVoiceId(engine, voiceId);
    syncCachedNeuralVoicesFromEngine();
    savePrefs();
    maybePrecacheUrgentPhrases();
    showToast('Natural voice downloaded & enabled offline');
  } catch (err) {
    lastDownloadError = err?.message || 'Download failed';
    updateDownloadProgressUI({
      percent: 0,
      text: 'Download failed — using built-in phone voice.',
    });
    showToast('Could not download voice — using phone voice');
  } finally {
    isDownloadingVoice = false;
    renderNeuralVoiceUI();
  }
});
document.getElementById('btn-remove-voice').addEventListener('click', async () => {
  const engine = normalizeEngine(prefs.voiceEngine);
  const voiceSel = document.getElementById('neural-voice-select');
  const selectedVoiceId = voiceSel ? voiceSel.value : '';
  if (engine === 'os' || isDownloadingVoice) return;

  const activeVoiceBefore = getSelectedNeuralVoiceId(engine, getEffectiveSpeakLang());
  const targetVoiceId = engine === 'piper' && selectedVoiceId && neuralTTS.isVoiceCached('piper', selectedVoiceId)
    ? selectedVoiceId
    : null;

  await neuralTTS.removeDownloadedVoice({ engine, voiceId: targetVoiceId });
  syncCachedNeuralVoicesFromEngine();
  lastDownloadError = '';

  const revertedToOs = !activeVoiceBefore || !neuralTTS.isVoiceCached(engine, activeVoiceBefore);
  if (revertedToOs && prefs.voiceEngine === engine) {
    prefs.voiceEngine = DEFAULT_VOICE_ENGINE;
  }
  savePrefs();
  const progressWrap = document.getElementById('neural-download-progress');
  if (progressWrap) progressWrap.hidden = true;
  renderNeuralVoiceUI();
  showToast(revertedToOs ? 'Voice removed — switched to built-in phone voice' : 'Downloaded voice removed');
});
document.getElementById('rate-slider').addEventListener('input', (e) => {
  prefs.rate = Number(e.target.value) || 0.92;
  document.getElementById('rate-value').textContent = `${prefs.rate.toFixed(2)}×`;
  savePrefs();
});
document.getElementById('toggle-speak-tap').addEventListener('change', (e) => { prefs.speakOnTap = e.target.checked; savePrefs(); });
document.getElementById('nav-mode-select').addEventListener('change', (e) => {
  prefs.navigationMode = e.target.value === 'paging' ? 'paging' : 'scrolling';
  prefs.navModeExplicit = true;
  resetToFirstPage();
  savePrefs();
  renderAll();
});
const elPainScaleStyleSelect = document.getElementById('pain-scale-style-select');
if (elPainScaleStyleSelect) {
  elPainScaleStyleSelect.addEventListener('change', (e) => {
    prefs.painScaleStyle = normalizePainScaleStyle(e.target.value);
    savePrefs();
    if (typeof renderPainPanelContent === 'function') renderPainPanelContent();
  });
}
for (const levelId of SUPPORT_LEVEL_IDS) {
  const levelRadio = document.getElementById(`support-level-${levelId}`);
  if (levelRadio) {
    levelRadio.addEventListener('change', (e) => {
      if (e.target.checked) setSupportLevel(e.target.value);
    });
  }
}

document.getElementById('grid-cols-select').addEventListener('change', (e) => {
  if (!isSupportFeatureEnabled('customCols')) return;
  prefs.cols = normalizeColsPref(e.target.value);
  resetToFirstPage();
  savePrefs();
  renderAll();
  updateGridColsNote();
});

document.getElementById('btn-add-person').addEventListener('click', () => {
  handleAddPersonFromInput('new-person-input');
});

document.getElementById('new-person-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    handleAddPersonFromInput('new-person-input');
  }
});

if (elBtnQuickEditPeople) {
  elBtnQuickEditPeople.addEventListener('click', openQuickPeopleModal);
}

if (elBtnBackTopics) {
  elBtnBackTopics.addEventListener('click', () => {
    activeTab = 'topics';
    resetToFirstPage();
    renderAll();
  });
}

for (const topicId of TOPIC_BOARD_IDS) {
  const pinCheckbox = document.getElementById(`pin-topic-${topicId}`);
  if (pinCheckbox) {
    pinCheckbox.addEventListener('change', (e) => {
      togglePinnedTopic(topicId, Boolean(e.target.checked));
    });
  }
}

document.getElementById('btn-settings-quick-people').addEventListener('click', openQuickPeopleModal);

document.getElementById('qp-add-btn').addEventListener('click', () => {
  handleAddPersonFromInput('qp-add-input');
});

document.getElementById('qp-add-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    handleAddPersonFromInput('qp-add-input');
  }
});

document.getElementById('qp-reset-btn').addEventListener('click', () => {
  editingPersonIndex = -1;
  confirmingResetPeople = true;
  renderQuickPeopleModal();
});

document.getElementById('qp-reset-cancel').addEventListener('click', () => {
  confirmingResetPeople = false;
  renderQuickPeopleModal();
});

document.getElementById('qp-reset-confirm').addEventListener('click', () => {
  editingPersonIndex = -1;
  confirmingResetPeople = false;
  commitPeopleList(resetPeopleList(), 'People reset to defaults');
});

const elSettingsResetBtn = document.getElementById('settings-reset-btn');
if (elSettingsResetBtn) {
  elSettingsResetBtn.addEventListener('click', () => {
    confirmingResetSettings = true;
    renderSettingsResetRow();
  });
}

const elSettingsResetCancel = document.getElementById('settings-reset-cancel');
if (elSettingsResetCancel) {
  elSettingsResetCancel.addEventListener('click', () => {
    confirmingResetSettings = false;
    renderSettingsResetRow();
  });
}

const elSettingsResetConfirm = document.getElementById('settings-reset-confirm');
if (elSettingsResetConfirm) {
  elSettingsResetConfirm.addEventListener('click', () => {
    resetSettingsToDefaults();
  });
}

document.getElementById('btn-add-rule').addEventListener('click', () => {
  const trig = normalizeKey(document.getElementById('rule-trigger-input').value);
  const nextRaw = document.getElementById('rule-next-input').value;
  const items = nextRaw.split(',').map(s => s.trim()).filter(Boolean);
  if (!trig || items.length === 0) return;
  prefs.customRules[trig] = items;
  savePrefs();
  renderCaregiverLists();
  renderAll();
  document.getElementById('rule-trigger-input').value = '';
  document.getElementById('rule-next-input').value = '';
  showToast(`Saved rule for "${trig}"`);
});

document.getElementById('btn-test-speech').addEventListener('click', () => {
  const speakLang = getEffectiveSpeakLang();
  const ui = getUiStrings(speakLang);
  speakText(ui.testPhrase, { isFullSentence: true, lang: speakLang });
});

document.getElementById('volume-slider').addEventListener('input', (e) => {
  prefs.volume = clampVolume(e.target.value);
  neuralTTS.setVolume(prefs.volume);
  updateVolumeUI(prefs.volume);
  savePrefs();
});

document.getElementById('btn-volume-down').addEventListener('click', () => {
  prefs.volume = clampVolume(prefs.volume - 0.1);
  neuralTTS.setVolume(prefs.volume);
  updateVolumeUI(prefs.volume);
  savePrefs();
});

document.getElementById('btn-volume-up').addEventListener('click', () => {
  prefs.volume = clampVolume(prefs.volume + 0.1);
  neuralTTS.setVolume(prefs.volume);
  updateVolumeUI(prefs.volume);
  savePrefs();
});

document.getElementById('btn-export-json').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(prefs, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'mommas-voice-backup.json';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Backup downloaded');
});

document.getElementById('import-json-input').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    prefs = normalizePrefs(parsed);
    lastDownloadError = '';
    resetToFirstPage();
    savePrefs();
    renderLanguageSelect();
    renderSpeakLanguageSelect();
    renderVoiceSelect();
    renderNeuralVoiceUI();
    renderCaregiverLists();
    renderQuickPeopleModal();
    renderAll();
    if (typeof renderSupportLevelSettings === 'function') {
      renderSupportLevelSettings();
    }
    const colsSelect = document.getElementById('grid-cols-select');
    if (colsSelect) colsSelect.value = String(normalizeColsPref(prefs.cols));
    const painStyleSelect = document.getElementById('pain-scale-style-select');
    if (painStyleSelect) painStyleSelect.value = normalizePainScaleStyle(prefs.painScaleStyle);
    maybePrecacheUrgentPhrases();
    showToast('Backup restored');
  } catch {
    showToast('Could not read backup file');
  }
});

document.querySelectorAll('[data-close-modal]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
});

document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal(backdrop.id);
  });
});

// ── Pain-Response Screen (0–10 Scale & Original SVG Faces) ──────────
const PAIN_SCREEN_EN_DEFAULTS = Object.freeze({
  buttonLabel: 'Pain level',
  buttonAria: 'Pain level (0–10)',
  title: 'Pain Level (0–10)',
  instructions: 'Tap a face or a number from 0 to 10 to show your pain level.',
  noSelection: 'No pain level selected yet.',
  facesGroupLabel: 'Pain faces',
  numbersGroupLabel: 'Pain scale 0 to 10',
  sentenceTemplate: 'My pain is {n} out of 10.',
  spokenTemplate: '',
  ariaTemplate: 'Pain {n} of 10, {severity}',
  faceAriaTemplate: '{caption}, pain {n} of 10, {severity}',
  repeat: 'Repeat',
  change: 'Change',
  close: 'Close',
  disclaimer: 'Self-report communication aid only. Not clinically validated and does not diagnose.',
  severityLabels: Object.freeze({
    none: 'No pain',
    mild: 'Mild pain',
    moderate: 'Moderate pain',
    severe: 'Severe pain',
  }),
  faceCaptions: PAIN_FACE_CAPTIONS,
});

function getPainUiStrings(langCode = prefs.lang) {
  const ui = typeof getUiStrings === 'function' ? getUiStrings(langCode) : null;
  const raw = ui && typeof ui === 'object' && ui.pain && typeof ui.pain === 'object' ? ui.pain : {};
  const rawSeverity = raw.severityLabels && typeof raw.severityLabels === 'object'
    ? raw.severityLabels
    : (raw.severity && typeof raw.severity === 'object' ? raw.severity : {});
  const rawCaptions = raw.faceCaptions && typeof raw.faceCaptions === 'object'
    ? raw.faceCaptions
    : (raw.captions && typeof raw.captions === 'object' ? raw.captions : {});
  const str = (key, fallback) => (typeof raw[key] === 'string' && raw[key].trim() ? raw[key] : fallback);
  return {
    buttonLabel: str('buttonLabel', PAIN_SCREEN_EN_DEFAULTS.buttonLabel),
    buttonAria: str('buttonAria', str('title', PAIN_SCREEN_EN_DEFAULTS.buttonAria)),
    title: str('title', PAIN_SCREEN_EN_DEFAULTS.title),
    instructions: str('instructions', PAIN_SCREEN_EN_DEFAULTS.instructions),
    noSelection: str('noSelection', PAIN_SCREEN_EN_DEFAULTS.noSelection),
    facesGroupLabel: str('facesGroupLabel', PAIN_SCREEN_EN_DEFAULTS.facesGroupLabel),
    numbersGroupLabel: str('numbersGroupLabel', PAIN_SCREEN_EN_DEFAULTS.numbersGroupLabel),
    sentenceTemplate: str('sentenceTemplate', PAIN_SCREEN_EN_DEFAULTS.sentenceTemplate),
    spokenTemplate: typeof raw.spokenTemplate === 'string' ? raw.spokenTemplate.trim() : '',
    ariaTemplate: str('ariaTemplate', PAIN_SCREEN_EN_DEFAULTS.ariaTemplate),
    faceAriaTemplate: str('faceAriaTemplate', PAIN_SCREEN_EN_DEFAULTS.faceAriaTemplate),
    repeat: str('repeat', PAIN_SCREEN_EN_DEFAULTS.repeat),
    change: str('change', PAIN_SCREEN_EN_DEFAULTS.change),
    close: str('close', PAIN_SCREEN_EN_DEFAULTS.close),
    disclaimer: str('disclaimer', PAIN_SCREEN_EN_DEFAULTS.disclaimer),
    severityLabels: {
      none: typeof rawSeverity.none === 'string' && rawSeverity.none.trim()
        ? rawSeverity.none
        : PAIN_SCREEN_EN_DEFAULTS.severityLabels.none,
      mild: typeof rawSeverity.mild === 'string' && rawSeverity.mild.trim()
        ? rawSeverity.mild
        : PAIN_SCREEN_EN_DEFAULTS.severityLabels.mild,
      moderate: typeof rawSeverity.moderate === 'string' && rawSeverity.moderate.trim()
        ? rawSeverity.moderate
        : PAIN_SCREEN_EN_DEFAULTS.severityLabels.moderate,
      severe: typeof rawSeverity.severe === 'string' && rawSeverity.severe.trim()
        ? rawSeverity.severe
        : PAIN_SCREEN_EN_DEFAULTS.severityLabels.severe,
    },
    faceCaptions: Object.keys(PAIN_FACE_MAP).reduce((acc, faceId) => {
      const captionKey = PAIN_FACE_CAPTION_KEYS[faceId] || faceId;
      const candidate = rawCaptions[captionKey] ?? rawCaptions[faceId];
      acc[faceId] = typeof candidate === 'string' && candidate.trim()
        ? candidate
        : (PAIN_FACE_CAPTIONS[faceId] || '');
      return acc;
    }, {}),
  };
}

function getPainSpokenText(level, painUi) {
  const band = getPainSeverity(level);
  if (band === null) return '';
  const severity = painUi.severityLabels[band] || PAIN_SCREEN_EN_DEFAULTS.severityLabels[band];
  if (painUi.spokenTemplate) {
    const base = painUi.spokenTemplate
      .replace(/\{n\}/g, String(level))
      .replace(/\{severity\}/g, severity)
      .trim();
    return painUi.spokenTemplate.includes('{severity}') ? base : `${base} ${severity}`.trim();
  }
  return formatPainSentence(level, { pain: painUi });
}

function syncPainPanelVisibility() {
  const panel = elPainPanel || document.getElementById('pain-panel');
  const grid = elGrid || document.getElementById('tile-grid');
  const pagination = elPaginationBar || document.getElementById('pagination-bar');
  const searchBar = elSearchBar || document.getElementById('search-bar');
  const wordPreview = elWordPreviewBar || document.getElementById('word-preview-bar');
  const painBtn = elBtnPain || document.getElementById('btn-pain');
  const modeBadge = elModeBadge || document.getElementById('mode-badge');

  if (painBtn) {
    painBtn.classList?.toggle?.('is-active', painOpen);
    painBtn.setAttribute?.('aria-pressed', String(painOpen));
    painBtn.setAttribute?.('aria-expanded', String(painOpen));
  }
  if (typeof document !== 'undefined' && document.body?.classList) {
    document.body.classList.toggle('is-pain-open', painOpen);
  }
  if (panel) panel.hidden = !painOpen;
  if (grid) grid.hidden = painOpen;
  if (painOpen) {
    if (pagination) pagination.hidden = true;
    if (searchBar) searchBar.hidden = true;
    if (wordPreview) wordPreview.hidden = true;
    if (modeBadge) {
      const painUi = getPainUiStrings(prefs.lang);
      modeBadge.textContent = painUi.title;
    }
  } else if (searchBar && typeof searchOpen !== 'undefined') {
    searchBar.hidden = !searchOpen;
  }
}

function updatePainResultUI() {
  const painUi = getPainUiStrings(prefs.lang);
  const resultEl = elPainResult || document.getElementById('pain-result');
  const resultTextEl = elPainResultText || document.getElementById('pain-result-text');
  const resultSeverityEl = elPainResultSeverity || document.getElementById('pain-result-severity');
  const repeatBtn = elBtnPainRepeat || document.getElementById('btn-pain-repeat');
  const changeBtn = elBtnPainChange || document.getElementById('btn-pain-change');
  const faceRow = elPainFaceRow || document.getElementById('pain-face-row');
  const numberGrid = elPainNumberGrid || document.getElementById('pain-number-grid');

  const hasSelection = painSelectedLevel !== null && getPainSeverity(painSelectedLevel) !== null;
  const band = hasSelection ? getPainSeverity(painSelectedLevel) : null;
  const severityLabel = hasSelection ? painUi.severityLabels[band] : '';

  if (resultEl) {
    resultEl.dataset.band = hasSelection ? band : 'empty';
  }
  if (resultTextEl) {
    resultTextEl.textContent = hasSelection
      ? formatPainSentence(painSelectedLevel, { pain: painUi })
      : painUi.noSelection;
  }
  if (resultSeverityEl) {
    resultSeverityEl.hidden = !hasSelection;
    resultSeverityEl.textContent = severityLabel;
  }
  if (repeatBtn) repeatBtn.disabled = !hasSelection;
  if (changeBtn) changeBtn.disabled = !hasSelection;

  if (numberGrid) {
    for (const btn of Array.from(numberGrid.children || [])) {
      const btnLevel = Number(btn.dataset?.level);
      const selected = hasSelection && btnLevel === painSelectedLevel;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
    }
  }
  if (faceRow) {
    for (const btn of Array.from(faceRow.children || [])) {
      const btnLevel = resolveFaceToLevel(btn.dataset?.faceId);
      const selected = hasSelection && btnLevel === painSelectedLevel;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
    }
  }
}

function renderPainPanelContent() {
  const painUi = getPainUiStrings(prefs.lang);
  const painBtn = elBtnPain || document.getElementById('btn-pain');
  const lblPain = document.getElementById('lbl-pain');
  if (lblPain) lblPain.textContent = painUi.buttonLabel;
  if (painBtn) painBtn.setAttribute('aria-label', painUi.buttonAria);

  const titleEl = elPainTitle || document.getElementById('pain-panel-title');
  const instrEl = elPainInstructions || document.getElementById('pain-instructions');
  const closeTopBtn = elBtnPainClose || document.getElementById('btn-pain-close');
  const closeBottomBtn = elBtnPainBack || document.getElementById('btn-pain-back');
  const repeatBtn = elBtnPainRepeat || document.getElementById('btn-pain-repeat');
  const changeBtn = elBtnPainChange || document.getElementById('btn-pain-change');
  const disclaimerEl = elPainDisclaimer || document.getElementById('pain-disclaimer');
  const faceRow = elPainFaceRow || document.getElementById('pain-face-row');
  const numberGrid = elPainNumberGrid || document.getElementById('pain-number-grid');

  if (titleEl) titleEl.textContent = painUi.title;
  if (instrEl) instrEl.textContent = painUi.instructions;
  if (closeTopBtn) {
    closeTopBtn.textContent = `✕ ${painUi.close}`;
    closeTopBtn.setAttribute('aria-label', painUi.close);
  }
  if (closeBottomBtn) {
    closeBottomBtn.textContent = painUi.close;
    closeBottomBtn.setAttribute('aria-label', painUi.close);
  }
  if (repeatBtn) repeatBtn.textContent = painUi.repeat;
  if (changeBtn) changeBtn.textContent = painUi.change;
  if (disclaimerEl) disclaimerEl.textContent = painUi.disclaimer;

  const painStyle = (prefs && prefs.painScaleStyle === 'numbers') ? 'numbers' : 'faces';
  const showFaces = painStyle === 'faces';
  const showNumbers = painStyle === 'numbers';
  const panelEl = elPainPanel || document.getElementById('pain-panel');
  if (panelEl) panelEl.dataset.painStyle = painStyle;

  if (faceRow) {
    faceRow.setAttribute('aria-label', painUi.facesGroupLabel);
    faceRow.hidden = !showFaces;
    faceRow.innerHTML = '';
    if (showFaces) for (const faceId of Object.keys(PAIN_FACE_MAP)) {
      const level = resolveFaceToLevel(faceId);
      const band = getPainSeverity(level);
      const severity = painUi.severityLabels[band];
      const caption = painUi.faceCaptions[faceId] || PAIN_FACE_CAPTIONS[faceId] || '';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pain-face-btn pain-band-${band}`;
      btn.dataset.faceId = faceId;
      btn.dataset.level = String(level);
      btn.dataset.band = band;
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute(
        'aria-label',
        painUi.faceAriaTemplate
          .replace(/\{caption\}/g, caption)
          .replace(/\{n\}/g, String(level))
          .replace(/\{severity\}/g, severity)
      );

      const artSpan = document.createElement('span');
      artSpan.className = 'pain-face-art';
      artSpan.setAttribute('aria-hidden', 'true');
      artSpan.innerHTML = PAIN_FACES[faceId] || '';

      const numSpan = document.createElement('span');
      numSpan.className = 'pain-face-level';
      numSpan.textContent = String(level);

      const capSpan = document.createElement('span');
      capSpan.className = 'pain-face-caption';
      capSpan.textContent = caption;

      btn.appendChild(artSpan);
      btn.appendChild(numSpan);
      btn.appendChild(capSpan);
      btn.addEventListener('click', () => {
        const mapped = resolveFaceToLevel(faceId);
        if (mapped !== null) selectPainLevel(mapped);
      });
      faceRow.appendChild(btn);
    }
  }

  if (numberGrid) {
    numberGrid.setAttribute('aria-label', painUi.numbersGroupLabel);
    numberGrid.hidden = !showNumbers;
    numberGrid.innerHTML = '';
    if (showNumbers) for (const level of PAIN_LEVELS) {
      const band = getPainSeverity(level);
      const severity = painUi.severityLabels[band];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pain-num-btn pain-band-${band}`;
      btn.dataset.level = String(level);
      btn.dataset.band = band;
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute(
        'aria-label',
        painUi.ariaTemplate
          .replace(/\{n\}/g, String(level))
          .replace(/\{severity\}/g, severity)
      );

      const bandBar = document.createElement('span');
      bandBar.className = 'pain-color-band';
      bandBar.setAttribute('aria-hidden', 'true');

      const numSpan = document.createElement('span');
      numSpan.className = 'pain-num-value';
      numSpan.textContent = String(level);

      const sevSpan = document.createElement('span');
      sevSpan.className = 'pain-num-severity';
      sevSpan.textContent = severity;

      btn.appendChild(bandBar);
      btn.appendChild(numSpan);
      btn.appendChild(sevSpan);
      btn.addEventListener('click', () => selectPainLevel(level));
      numberGrid.appendChild(btn);
    }
  }

  updatePainResultUI();
}

function selectPainLevel(level, { speak = true } = {}) {
  const band = getPainSeverity(level);
  if (band === null) return false;
  const painUi = getPainUiStrings(prefs.lang);
  painSelectedLevel = level;
  painGridFocusIndex = level;
  updatePainResultUI();
  if (speak) {
    const spoken = getPainSpokenText(level, painUi);
    speakText(spoken, { lang: prefs.lang });
  }
  return true;
}

function openPainScale(triggerEl = null) {
  painReturnFocusEl = triggerEl || elBtnPain || document.getElementById('btn-pain') || null;
  painOpen = true;
  painSelectedLevel = null;
  painGridFocusIndex = 0;
  renderPainPanelContent();
  syncPainPanelVisibility();
  if (typeof renderTabs === 'function') renderTabs();
  const activeStyle = (prefs && prefs.painScaleStyle === 'numbers') ? 'numbers' : 'faces';
  const activeGroup = activeStyle === 'numbers'
    ? (elPainNumberGrid || document.getElementById('pain-number-grid'))
    : (elPainFaceRow || document.getElementById('pain-face-row'));
  const firstBtn = activeGroup?.children?.[0] || elBtnPainClose || document.getElementById('btn-pain-close');
  if (firstBtn && typeof firstBtn.focus === 'function') {
    firstBtn.focus();
  }
}

function closePainScale({ restoreFocus = true } = {}) {
  if (!painOpen) return;
  painOpen = false;
  painSelectedLevel = null;
  const returnEl = painReturnFocusEl || elBtnPain || document.getElementById('btn-pain');
  painReturnFocusEl = null;
  syncPainPanelVisibility();
  if (typeof renderAll === 'function') renderAll();
  if (restoreFocus && returnEl && typeof returnEl.focus === 'function') {
    returnEl.focus();
  }
}

function handlePainRepeat() {
  if (painSelectedLevel === null || getPainSeverity(painSelectedLevel) === null) return;
  const painUi = getPainUiStrings(prefs.lang);
  const spoken = getPainSpokenText(painSelectedLevel, painUi);
  speakText(spoken, { lang: prefs.lang });
}

function handlePainChange() {
  painSelectedLevel = null;
  painGridFocusIndex = 0;
  updatePainResultUI();
  const activeStyle = (prefs && prefs.painScaleStyle === 'numbers') ? 'numbers' : 'faces';
  const activeGroup = activeStyle === 'numbers'
    ? (elPainNumberGrid || document.getElementById('pain-number-grid'))
    : (elPainFaceRow || document.getElementById('pain-face-row'));
  const firstBtn = activeGroup?.children?.[0];
  if (firstBtn && typeof firstBtn.focus === 'function') {
    firstBtn.focus();
  }
}

function handlePainGroupArrowKey(event, container) {
  if (!container) return;
  const items = Array.from(container.children || []);
  if (items.length === 0) return;
  const idx = items.indexOf(event.target);
  if (idx === -1) return;
  const isRtl = document.documentElement?.dir === 'rtl';
  let nextIdx = idx;
  if (event.key === 'ArrowRight') {
    nextIdx = (idx + (isRtl ? -1 : 1) + items.length) % items.length;
  } else if (event.key === 'ArrowLeft') {
    nextIdx = (idx + (isRtl ? 1 : -1) + items.length) % items.length;
  } else if (event.key === 'ArrowDown') {
    nextIdx = (idx + 1) % items.length;
  } else if (event.key === 'ArrowUp') {
    nextIdx = (idx - 1 + items.length) % items.length;
  } else if (event.key === 'Home') {
    nextIdx = 0;
  } else if (event.key === 'End') {
    nextIdx = items.length - 1;
  } else {
    return;
  }
  event.preventDefault();
  if (container === (elPainNumberGrid || document.getElementById('pain-number-grid'))) {
    painGridFocusIndex = nextIdx;
  }
  const target = items[nextIdx];
  if (target && typeof target.focus === 'function') {
    target.focus();
  }
}

function handlePainPanelKeydown(event) {
  const panel = elPainPanel || document.getElementById('pain-panel');
  if (!painOpen || !panel || panel.hidden) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closePainScale({ restoreFocus: true });
    return;
  }
  const numberGrid = elPainNumberGrid || document.getElementById('pain-number-grid');
  const faceRow = elPainFaceRow || document.getElementById('pain-face-row');
  const numberItems = numberGrid ? Array.from(numberGrid.children || []) : [];
  const faceItems = faceRow ? Array.from(faceRow.children || []) : [];
  if (numberItems.includes(event.target)) {
    handlePainGroupArrowKey(event, numberGrid);
  } else if (faceItems.includes(event.target)) {
    handlePainGroupArrowKey(event, faceRow);
  }
}

if (elBtnPain) {
  elBtnPain.addEventListener('click', () => {
    if (painOpen) {
      closePainScale({ restoreFocus: true });
    } else {
      openPainScale(elBtnPain);
    }
  });
}
if (elBtnPainClose) {
  elBtnPainClose.addEventListener('click', () => closePainScale({ restoreFocus: true }));
}
if (elBtnPainBack) {
  elBtnPainBack.addEventListener('click', () => closePainScale({ restoreFocus: true }));
}
if (elBtnPainRepeat) {
  elBtnPainRepeat.addEventListener('click', handlePainRepeat);
}
if (elBtnPainChange) {
  elBtnPainChange.addEventListener('click', handlePainChange);
}
if (document && typeof document.addEventListener === 'function') {
  document.addEventListener('keydown', handlePainPanelKeydown);
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

if ('speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

updateFullscreenUI();
renderAll();
maybePrecacheUrgentPhrases();
