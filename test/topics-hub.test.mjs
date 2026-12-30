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

function createFakeElement(tag = 'div') {
  const attrs = new Map();
  const classes = new Set();
  const listeners = new Map();
  const el = {
    tagName: String(tag).toUpperCase(),
    type: '',
    hidden: false,
    disabled: false,
    checked: false,
    scrollTop: 0,
    title: '',
    textContent: '',
    dataset: {},
    style: {},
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
    dispatch(type, event = {}) {
      for (const fn of (listeners.get(type) || [])) fn({ target: el, ...event });
    },
  };
  return el;
}

function loadTopicsHarness(initialPrefs = {}) {
  const storageMap = new Map();
  const localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => { storageMap.set(k, String(v)); },
  };

  const elTabs = createFakeElement('div');
  const elGrid = createFakeElement('main');
  const elModeBadge = createFakeElement('span');
  const elBtnQuickEditPeople = createFakeElement('button');
  const elBtnBackTopics = createFakeElement('button');
  const elPaginationBar = createFakeElement('nav');
  const elBtnPrevPage = createFakeElement('button');
  const elBtnNextPage = createFakeElement('button');
  const elLblPrevPage = createFakeElement('span');
  const elLblNextPage = createFakeElement('span');
  const elPageIndicator = createFakeElement('div');
  const elPinnedCount = createFakeElement('span');

  const pinCheckboxes = new Map();
  const pinLabels = new Map();
  for (const topicId of TOPIC_BOARD_IDS) {
    const cb = createFakeElement('input');
    cb.type = 'checkbox';
    cb.dataset.topicId = topicId;
    pinCheckboxes.set(`pin-topic-${topicId}`, cb);
    const lbl = createFakeElement('span');
    pinLabels.set(topicId, lbl);
  }

  const normalizeSpeakLangSrc = extractSection(appJs, 'function normalizeSpeakLang(', 'function normalizePrefs(');
  const normalizePrefsSrc = extractSection(appJs, 'function normalizePrefs(', 'let prefs = loadPrefs();');
  const getTokenTextsSrc = extractSection(appJs, 'function getTokenTexts()', 'function getEffectiveSpeakLang()');
  const topicHelpersSrc = extractSection(appJs, 'const TOPIC_CARD_ICONS =', 'function renderAll()');
  const handleTileTapSrc = extractSection(appJs, 'function handleTileTap(', 'function handleSpeakSentence(');
  const renderPinnedSrc = extractSection(appJs, 'function renderPinnedTopicsSettings()', 'function renderCaregiverLists()');

  let now = 1000;
  const spokenCalls = [];

  const sandbox = {
    STORAGE_KEY: 'momma-voice-state-v2',
    DEFAULT_VOICE_ENGINE: 'os',
    DEFAULT_TAB_IDS,
    TOPIC_BOARD_IDS,
    SUPPORTED_LANGUAGES,
    localStorage,
    Date: { now: () => now },
    defaultPrefs: {
      lang: 'en',
      speakLang: 'same',
      supportLevel: 'full',
      speakOnTap: true,
      rate: 0.92,
      volume: 1.0,
      voiceName: '',
      voiceEngine: 'os',
      kokoroVoiceId: 'af_heart',
      piperVoiceId: 'en_US-hfc_female-medium',
      cachedNeuralVoices: { kokoro: [], piper: [] },
      theme: 'classic',
      cols: 4,
      navigationMode: 'paging',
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
    lastTapKey: '',
    lastTapAt: 0,
    elTabs,
    elGrid,
    elModeBadge,
    elBtnQuickEditPeople,
    elBtnBackTopics,
    elPaginationBar,
    elBtnPrevPage,
    elBtnNextPage,
    elLblPrevPage,
    elLblNextPage,
    elPageIndicator,
    getUiStrings,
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
    isTranslationActive: () => false,
    hasMissingOSVoice: () => false,
    hasCachedNeuralVoiceForLang: () => false,
    getPageSize: () => 12,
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
    handleSpeakSentence() {},
    renderAll() {
      sandbox.renderTabs();
      sandbox.renderTiles();
    },
    document: {
      createElement: (tag) => createFakeElement(tag),
      getElementById: (id) => {
        if (id === 'pinned-topics-count') return elPinnedCount;
        return pinCheckboxes.get(id) || null;
      },
      querySelector: (selector) => {
        const match = selector.match(/^\[data-topic-label="([^"]+)"\]$/);
        return match ? (pinLabels.get(match[1]) || null) : null;
      },
    },
  };

  vm.createContext(sandbox);
  vm.runInContext(
    `${normalizeSpeakLangSrc}\n${normalizePrefsSrc}\n${getTokenTextsSrc}\n${topicHelpersSrc}\n${handleTileTapSrc}\n${renderPinnedSrc}`,
    sandbox
  );

  // Wire back button and pin checkboxes matching app.js
  elBtnBackTopics.addEventListener('click', () => {
    sandbox.activeTab = 'topics';
    sandbox.resetToFirstPage();
    sandbox.renderAll();
  });
  for (const topicId of TOPIC_BOARD_IDS) {
    const cb = pinCheckboxes.get(`pin-topic-${topicId}`);
    cb.addEventListener('change', (e) => {
      sandbox.togglePinnedTopic(topicId, Boolean(e.target.checked));
    });
  }

  sandbox.prefs = sandbox.normalizePrefs({ supportLevel: 'full', ...initialPrefs });
  sandbox.renderPinnedTopicsSettings();
  sandbox.renderAll();

  return {
    sandbox,
    localStorage,
    elTabs,
    elGrid,
    elModeBadge,
    elBtnBackTopics,
    elBtnQuickEditPeople,
    elPaginationBar,
    elPinnedCount,
    pinCheckboxes,
    pinLabels,
    spokenCalls,
    setTab(tabId) {
      sandbox.activeTab = tabId;
      sandbox.resetToFirstPage();
      sandbox.renderAll();
    },
    setLang(code) {
      sandbox.prefs.lang = code;
      sandbox.tokenObjects = [];
      sandbox.resetToFirstPage();
      sandbox.renderPinnedTopicsSettings();
      sandbox.renderAll();
    },
    togglePin(topicId, checked) {
      const cb = pinCheckboxes.get(`pin-topic-${topicId}`);
      cb.checked = checked;
      cb.dispatch('change', { target: cb });
    },
    getTabIds: () => elTabs.children.map(btn => btn.dataset.tabId),
    getActiveTabIds: () => elTabs.children.filter(btn => btn.classList.contains('is-active')).map(btn => btn.dataset.tabId),
    getCurrentTiles: () => Array.from(sandbox.getCurrentTiles()),
    advanceClock(ms = 500) { now += ms; },
    reloadFromStorage: () => JSON.parse(JSON.stringify(sandbox.loadPrefs())),
  };
}

describe('index.html Topics hub & caregiver pinning contract', () => {
  it('adds #btn-back-topics hidden by default inside .nav-strip', () => {
    const navStrip = extractSection(indexHtml, '<nav class="nav-strip"', '</nav>');
    const start = navStrip.indexOf('id="btn-back-topics"');
    assert.notEqual(start, -1, '#btn-back-topics missing in .nav-strip');
    const openTag = navStrip.slice(navStrip.lastIndexOf('<button', start), navStrip.indexOf('>', start) + 1);
    assert.match(openTag, /\bhidden\b/, '#btn-back-topics must be hidden by default');
    assert.match(navStrip, /id="lbl-back-topics"/);
  });

  it('adds caregiver pin checkboxes for all 6 topics inside #modal-settings', () => {
    const settingsModal = extractSection(indexHtml, 'id="modal-settings"', '<div class="toast"');
    assert.ok(settingsModal.includes('id="pinned-topics-group"'), '#pinned-topics-group missing');
    assert.ok(settingsModal.includes('id="pinned-topics-list"'), '#pinned-topics-list missing');
    assert.ok(settingsModal.includes('id="pinned-topics-count"'), '#pinned-topics-count missing');
    for (const topicId of TOPIC_BOARD_IDS) {
      assert.match(
        settingsModal,
        new RegExp(`<input\\s+type="checkbox"\\s+id="pin-topic-${topicId}"\\s+data-topic-id="${topicId}"`),
        `Missing pin checkbox for topic "${topicId}"`
      );
      assert.match(
        settingsModal,
        new RegExp(`data-topic-label="${topicId}"`),
        `Missing localized label span for topic "${topicId}"`
      );
    }
  });

  it('includes all 6 topic boards in #custom-word-board select', () => {
    const selectBlock = extractSection(indexHtml, 'id="custom-word-board"', '</select>');
    for (const topicId of TOPIC_BOARD_IDS) {
      assert.match(selectBlock, new RegExp(`<option value="${topicId}">`), `Missing custom word option for "${topicId}"`);
    }
  });
});

describe('styles.css Topics hub & pinning styling contract', () => {
  it('styles 6 high-contrast category cards (3x2 desktop, 2x3 mobile) with distinct accents', () => {
    for (const selector of [
      '.tile-grid.is-topics-hub',
      '.topic-card',
      '.topic-card-icon',
      '.topic-card-title',
      '.topic-card-meta',
      '.topic-card-count',
      '.topic-card-pin-badge',
      '.pinned-topics-grid',
      '.pin-topic-option',
    ]) {
      assert.ok(stylesCss.includes(selector), `Missing CSS selector: ${selector}`);
    }

    for (const topicId of TOPIC_BOARD_IDS) {
      assert.match(stylesCss, new RegExp(`\\.topic-card\\[data-topic="${topicId}"\\]`));
    }

    const pinOptionBlock = extractSection(stylesCss, '.pin-topic-option {', '}');
    assert.match(pinOptionBlock, /min-height:\s*48px/);

    const mobileSection = extractSection(stylesCss, '@media (max-width: 720px)', '@media (max-width: 720px) and (max-height: 740px)');
    assert.match(mobileSection, /\.tile-grid\.is-topics-hub[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
    assert.match(mobileSection, /\.tile-grid\.is-topics-hub[\s\S]*?grid-template-rows:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  });
});

describe('app.js Topics hub rendering, navigation, pinning & next-word jump (behavioral)', () => {
  it('keeps unpinned topic boards off #category-tabs and shows the Topics hub tab instead', () => {
    const h = loadTopicsHarness();
    const tabIds = h.getTabIds();
    assert.deepEqual(tabIds, [...DEFAULT_TAB_IDS, 'topics']);
    for (const topicId of TOPIC_BOARD_IDS) {
      assert.ok(!tabIds.includes(topicId), `Unpinned topic "${topicId}" must not be on #category-tabs`);
    }
    assert.deepEqual(h.getActiveTabIds(), ['starters']);
    assert.equal(h.elBtnBackTopics.hidden, true);
  });

  it('renders 6 high-contrast category cards (not 24 word tiles) when Topics hub is open', () => {
    const h = loadTopicsHarness();
    h.setTab('topics');

    const cardsData = h.getCurrentTiles();
    assert.equal(cardsData.length, 6);
    assert.deepEqual(cardsData.map(c => c.topicId), TOPIC_BOARD_IDS);
    assert.ok(cardsData.every(c => c.isTopicCard === true && c.count === 24 && c.pinned === false));

    assert.equal(h.elGrid.classList.contains('is-topics-hub'), true);
    assert.equal(h.elPaginationBar.hidden, true);
    assert.equal(h.elModeBadge.textContent, 'Topics');
    assert.equal(h.elGrid.children.length, 6);
    assert.ok(h.elGrid.children.every(el => el.classList.contains('topic-card')));
    assert.deepEqual(h.elGrid.children.map(el => el.dataset.topic), TOPIC_BOARD_IDS);
    assert.equal(h.elBtnBackTopics.hidden, true);
  });

  it('opens a topic board when its card is tapped, shows 24 tiles with back button, and returns to hub', () => {
    const h = loadTopicsHarness({ navigationMode: 'paging', navModeExplicit: true });
    h.setTab('topics');

    const sportsCard = h.elGrid.children.find(el => el.dataset.topic === 'sports');
    assert.ok(sportsCard);
    sportsCard.click();

    assert.equal(h.sandbox.activeTab, 'sports');
    assert.equal(h.sandbox.tokenObjects.length, 0, 'Opening a category card must not append to sentence');
    assert.equal(h.elGrid.classList.contains('is-topics-hub'), false);
    assert.equal(h.elPaginationBar.hidden, false);
    assert.equal(h.elBtnBackTopics.hidden, false);
    assert.equal(h.elModeBadge.textContent, 'Sports & Games');
    assert.deepEqual(h.getActiveTabIds(), ['topics'], 'Unpinned open topic keeps Topics tab highlighted');

    const boardTiles = h.getCurrentTiles();
    assert.equal(boardTiles.length, 24);
    assert.ok(boardTiles.some(t => t.text === 'Basketball'));

    // Back button returns cleanly to the 6-card hub
    h.elBtnBackTopics.click();
    assert.equal(h.sandbox.activeTab, 'topics');
    assert.equal(h.elGrid.children.length, 6);
    assert.equal(h.elBtnBackTopics.hidden, true);
  });

  it('appends tapped topic word and immediately switches to contextual Next Words', () => {
    const h = loadTopicsHarness();
    h.setTab('topics');
    h.elGrid.children.find(el => el.dataset.topic === 'sports').click();

    // Tap Basketball tile
    const basketballBtn = h.elGrid.children.find(el => el.children[0]?.textContent === 'Basketball');
    assert.ok(basketballBtn, 'Expected Basketball on page 1 of Sports & Games');
    h.advanceClock(500);
    basketballBtn.click();

    assert.equal(h.sandbox.activeTab, 'next');
    assert.deepEqual(h.sandbox.tokenObjects.map(t => t.text), ['Basketball']);
    const basketballNext = h.getCurrentTiles().map(t => normalizeKey(t.text));
    const expectedSports = getLocalizedPredictions(['Basketball'], { lang: 'en' }).map(t => normalizeKey(t.text));
    assert.deepEqual(basketballNext, expectedSports);
    for (const term of ['game', 'tonight', 'on tv', 'who won', "what's the score"]) {
      assert.ok(basketballNext.includes(term), `Missing "${term}" in Basketball next words: ${basketballNext.join(', ')}`);
    }

    // Also verify Coffee from Food & Drinks
    h.sandbox.tokenObjects = [];
    h.setTab('topics');
    h.elGrid.children.find(el => el.dataset.topic === 'food').click();
    const coffeeBtn = h.elGrid.children.find(el => el.children[0]?.textContent === 'Coffee');
    assert.ok(coffeeBtn, 'Expected Coffee on page 1 of Food & Drinks');
    h.advanceClock(500);
    coffeeBtn.click();

    assert.equal(h.sandbox.activeTab, 'next');
    assert.deepEqual(h.sandbox.tokenObjects.map(t => t.text), ['Coffee']);
    const coffeeNext = h.getCurrentTiles().map(t => normalizeKey(t.text));
    for (const term of ['please', 'hot', 'iced', 'with cream', 'not now']) {
      assert.ok(coffeeNext.includes(term), `Missing "${term}" in Coffee next words: ${coffeeNext.join(', ')}`);
    }
  });

  it('pins only selected topics onto #category-tabs, persists to localStorage, and marks pinned cards', () => {
    const h = loadTopicsHarness();
    h.togglePin('sports', true);
    h.togglePin('food', true);

    assert.deepEqual(h.getTabIds(), [...DEFAULT_TAB_IDS, 'sports', 'food', 'topics']);
    assert.equal(h.elPinnedCount.textContent, '2 pinned');

    const reloaded = h.reloadFromStorage();
    assert.deepEqual(reloaded.pinnedTopics, ['sports', 'food']);

    // Normalization ignores invalid IDs and deduplicates in canonical order
    const cleaned = h.sandbox.normalizePrefs({ pinnedTopics: ['places', 'invalid', 'sports', 'places'] });
    assert.deepEqual(Array.from(cleaned.pinnedTopics), ['sports', 'places']);

    // Inside Topics hub, only pinned cards have data-pinned="true" and a pin badge
    h.setTab('topics');
    const sportsCard = h.elGrid.children.find(el => el.dataset.topic === 'sports');
    const comfortCard = h.elGrid.children.find(el => el.dataset.topic === 'comfort');
    assert.equal(sportsCard.dataset.pinned, 'true');
    assert.equal(comfortCard.dataset.pinned, 'false');
    assert.ok(sportsCard.children[2].children.some(c => c.classList.contains('topic-card-pin-badge')));
    assert.ok(!comfortCard.children[2].children.some(c => c.classList.contains('topic-card-pin-badge')));

    // When a pinned topic is active, its own tab is highlighted (not Topics)
    h.setTab('sports');
    assert.deepEqual(h.getActiveTabIds(), ['sports']);

    // Unpinning removes it from #category-tabs and updates localStorage
    h.togglePin('sports', false);
    assert.deepEqual(h.getTabIds(), [...DEFAULT_TAB_IDS, 'food', 'topics']);
    assert.equal(h.elPinnedCount.textContent, '1 pinned');
    assert.deepEqual(h.reloadFromStorage().pinnedTopics, ['food']);
    // Still viewing sports cleanly highlights Topics parent tab with back button visible
    assert.deepEqual(h.getActiveTabIds(), ['topics']);
    assert.equal(h.elBtnBackTopics.hidden, false);
  });

  it('localizes the Topics tab, 6 hub cards, and Settings pin labels across all 12 languages', () => {
    const h = loadTopicsHarness({ pinnedTopics: ['sports'] });
    for (const lang of SUPPORTED_LANGUAGES) {
      const ui = getUiStrings(lang.code);
      const boards = getLocalizedBoards(lang.code);
      h.setLang(lang.code);
      h.setTab('topics');

      assert.equal(h.elModeBadge.textContent, ui.tabs.topics);
      assert.equal(h.elGrid.children.length, 6);
      for (const topicId of TOPIC_BOARD_IDS) {
        const card = h.elGrid.children.find(el => el.dataset.topic === topicId);
        assert.ok(card, `Missing card ${topicId} for ${lang.code}`);
        assert.equal(card.children[1].textContent, boards[topicId].label);
        assert.equal(h.pinLabels.get(topicId).textContent, ui.tabs[topicId]);
      }
    }
  });
});
