import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {
  DEFAULT_TAB_IDS,
  SUPPORTED_LANGUAGES,
  TOPIC_BOARD_IDS,
  formatLocalizedSentence,
  getLanguageMeta,
  getLocalizedBoards,
  getUiStrings,
  normalizeKey,
  paginateItems,
  recordLearnedSentence,
  resolvePeopleList,
  translateTokens,
} from '../predictions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const stylesCss = fs.readFileSync(path.join(rootDir, 'styles.css'), 'utf8');
const appJs = fs.readFileSync(path.join(rootDir, 'app.js'), 'utf8');
const swJs = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');

function extractSection(text, startMarker, endMarker) {
  const start = text.indexOf(startMarker);
  assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
  const end = endMarker ? text.indexOf(endMarker, start + startMarker.length) : text.length;
  assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
  return text.slice(start, end);
}

describe('index.html Two-Way Translation UI contract', () => {
  const settingsModal = extractSection(indexHtml, 'id="modal-settings"', '<div class="toast"');

  it('places #speak-language-select directly after #language-select with clinical disclaimer note', () => {
    const langIdx = settingsModal.indexOf('id="language-select"');
    const speakLangIdx = settingsModal.indexOf('id="speak-language-select"');
    const addWordIdx = settingsModal.indexOf('id="add-word-group"');
    assert.ok(langIdx !== -1, '#language-select missing');
    assert.ok(speakLangIdx > langIdx, '#speak-language-select must appear directly under #language-select');
    assert.ok(speakLangIdx < addWordIdx, '#speak-language-select must appear before #add-word-group');

    assert.match(settingsModal, /<label\s+for="speak-language-select"[^>]*>Speak \/ Listener Language<\/label>/);
    const noteMatch = settingsModal.match(/<p[^>]*id="clinical-translation-note"[^>]*>([\s\S]*?)<\/p>/);
    assert.ok(noteMatch, '#clinical-translation-note missing under #speak-language-select');
    assert.equal(
      noteMatch[1].trim(),
      'Built-in hospital phrases translate offline via verified phrase pairs. Not a substitute for a certified medical interpreter for consent or complex medical decisions.'
    );
    assert.match(settingsModal, /<label\s+for="language-select"[^>]*>Display Language \(12 World Languages\)<\/label>/);
  });

  it('adds #btn-flip-langs hidden by default in the header', () => {
    const header = extractSection(indexHtml, '<header class="top-bar">', '</header>');
    const flipStart = header.indexOf('id="btn-flip-langs"');
    assert.notEqual(flipStart, -1, '#btn-flip-langs missing in header');
    const openTag = header.slice(header.lastIndexOf('<button', flipStart), header.indexOf('>', flipStart) + 1);
    assert.match(openTag, /\bhidden\b/, '#btn-flip-langs must be hidden by default');
    assert.match(header, /id="flip-lang-codes"[^>]*dir="ltr"/);
  });

  it('adds dual-line translation containers inside #sentence-display hidden by default', () => {
    const sentenceDisplay = extractSection(indexHtml, 'id="sentence-display"', '</button>');
    const transStart = sentenceDisplay.indexOf('id="sentence-translation"');
    assert.notEqual(transStart, -1, '#sentence-translation missing inside #sentence-display');
    const openTag = sentenceDisplay.slice(sentenceDisplay.lastIndexOf('<span', transStart), sentenceDisplay.indexOf('>', transStart) + 1);
    assert.match(openTag, /\bhidden\b/, '#sentence-translation must be hidden by default');
    assert.match(sentenceDisplay, /id="sentence-translation-badge"/);
    assert.match(sentenceDisplay, /id="sentence-translation-text"/);
    assert.match(sentenceDisplay, /id="sentence-untranslated-note"[^>]*\bhidden\b/);
  });
});

describe('styles.css Two-Way Translation styling & responsiveness', () => {
  it('guards hidden states and uses AAA theme variables for Flip pill and dual-line sentence bar', () => {
    for (const selector of [
      '.flip-lang-btn',
      '.flip-lang-codes',
      '.sentence-display.is-dual',
      '.sentence-translation',
      '.sentence-translation-badge',
      '.sentence-translation-text',
      '.sentence-untranslated-note',
      '.clinical-translation-note',
    ]) {
      assert.ok(stylesCss.includes(selector), `Missing CSS selector: ${selector}`);
    }

    assert.match(stylesCss, /\.flip-lang-btn\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
    assert.match(stylesCss, /\.sentence-translation\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
    assert.match(stylesCss, /\.sentence-untranslated-note\[hidden\]\s*\{\s*display:\s*none;\s*\}/);

    const flipBlock = extractSection(stylesCss, '.flip-lang-btn {', '}');
    assert.match(flipBlock, /min-height:\s*52px/);
    assert.match(flipBlock, /var\(--select-bg\)/);
    assert.match(flipBlock, /var\(--select-text\)/);
    assert.match(flipBlock, /direction:\s*ltr/);
    assert.match(flipBlock, /unicode-bidi:\s*isolate/);
    assert.match(flipBlock, /word-break:\s*keep-all/);

    const badgeBlock = extractSection(stylesCss, '.sentence-translation-badge {', '}');
    assert.match(badgeBlock, /var\(--speak-bg\)/);
    assert.match(badgeBlock, /var\(--speak-text\)/);

    const noteBlock = extractSection(stylesCss, '.sentence-untranslated-note {', '}');
    assert.match(noteBlock, /var\(--urgent-bg\)/);
    assert.match(noteBlock, /var\(--urgent-text\)/);
  });

  it('prevents horizontal overflow on phones when translating and preserves RTL alignment rules', () => {
    const mobileSection = extractSection(stylesCss, '@media (max-width: 720px)', 'input[type="range"]');
    assert.match(mobileSection, /body\.is-translating\s+\.top-bar\s*\{[\s\S]*?flex-wrap:\s*wrap/);
    assert.match(mobileSection, /body\.is-translating\s+\.brand-group\s*\{[\s\S]*?flex:\s*1\s+1\s+100%/);
    assert.match(mobileSection, /\.flip-lang-btn\s*\{[\s\S]*?min-height:\s*46px/);

    assert.match(stylesCss, /\.sentence-translation-text\[dir="rtl"\]\s*\{\s*text-align:\s*right;\s*\}/);
    assert.match(stylesCss, /\.sentence-translation-text\[dir="ltr"\]\s*\{\s*text-align:\s*left;\s*\}/);
    assert.match(stylesCss, /html\[dir="rtl"\]\s+\.flip-lang-btn,\s*html\[dir="rtl"\]\s+\.flip-lang-codes\s*\{[\s\S]*?direction:\s*ltr/);
  });
});

describe('app.js Two-Way Translation wiring & speech routing', () => {
  it('defaults speakLang to same, normalizes it, and preserves it in JSON backup import/export', () => {
    assert.match(appJs, /speakLang:\s*'same'/);
    assert.match(appJs, /function normalizeSpeakLang\(/);
    assert.match(appJs, /speakLang:\s*normalizeSpeakLang\(parsed\.speakLang\)/);
    assert.match(appJs, /if \(value === 'same' \|\| value === '' \|\| value == null\) return 'same';/);
    assert.match(appJs, /SUPPORTED_LANGUAGES\.some\(l => l\.code === value\) \? value : 'same'/);

    const exportHandler = extractSection(appJs, "getElementById('btn-export-json').addEventListener('click'", "getElementById('import-json-input')");
    assert.match(exportHandler, /JSON\.stringify\(prefs/);

    const importHandler = extractSection(appJs, "getElementById('import-json-input').addEventListener('change'", "querySelectorAll('[data-close-modal]')");
    assert.match(importHandler, /prefs = normalizePrefs\(parsed\);/);
    assert.match(importHandler, /renderSpeakLanguageSelect\(\);/);
  });

  it('tracks tokenObjects with canonical metadata and marks keyboard entries as custom', () => {
    assert.match(appJs, /import\s*\{[\s\S]*?\btranslateTokens\b[\s\S]*?\}\s*from\s*['"]\.\/predictions\.js['"]/);
    assert.match(appJs, /let tokenObjects = \[\];/);
    assert.match(appJs, /function buildTokenObject\(/);
    assert.match(appJs, /function getTokenTexts\(/);

    const kbdAdd = extractSection(appJs, "getElementById('kbd-add-only').addEventListener('click'", "getElementById('kbd-add-speak')");
    assert.match(kbdAdd, /isCustom:\s*true/);
    assert.match(kbdAdd, /forceCustom:\s*true/);

    const kbdSpeak = extractSection(appJs, "getElementById('kbd-add-speak').addEventListener('click'", 'if (elBtnFlipLangs)');
    assert.match(kbdSpeak, /isCustom:\s*true/);
    assert.match(kbdSpeak, /forceCustom:\s*true/);
  });

  it('toggles Flip pill, dual-line sentence bar, and RTL dir attributes only when translation is active', () => {
    const activeFn = extractSection(appJs, 'function isTranslationActive(', 'const elGrid =');
    assert.match(activeFn, /sl !== 'same' && sl !== prefs\.lang/);

    const applyFn = extractSection(appJs, 'function applyLanguageAndTheme(', 'function renderSentenceBar(');
    assert.match(applyFn, /document\.body\.classList\.toggle\('is-translating',\s*translating\)/);
    assert.match(applyFn, /elBtnFlipLangs\.hidden = !translating/);
    assert.match(applyFn, /elFlipLangCodes\.textContent = `\$\{srcCode\} → \$\{dstCode\}`/);

    const renderBarFn = extractSection(appJs, 'function renderSentenceBar(', 'function renderTabs(');
    assert.match(renderBarFn, /translateTokens\(tokenObjects,\s*speakLang/);
    assert.match(renderBarFn, /elSentenceDisplay\.classList\.toggle\('is-dual',\s*translating\)/);
    assert.match(renderBarFn, /elSentenceTranslation\.hidden = !translating/);
    assert.match(renderBarFn, /elSentenceTranslationText\.setAttribute\('dir',\s*targetMeta\.dir\)/);
    assert.match(renderBarFn, /elSentenceTranslationText\.setAttribute\('lang',\s*targetMeta\.bcp47\)/);
    assert.match(renderBarFn, /elSentenceUntranslatedNote\.hidden = !hasUntranslated/);
  });

  it('wires 1-tap Flip button to swap lang and speakLang cleanly', () => {
    const flipHandler = extractSection(appJs, 'elBtnFlipLangs.addEventListener(\'click\'', "getElementById('btn-settings').addEventListener('click'");
    assert.match(flipHandler, /prefs\.lang = prevSpeak;/);
    assert.match(flipHandler, /prefs\.speakLang = prevLang;/);
    assert.match(flipHandler, /tokenObjects = \[\];/);
    assert.match(flipHandler, /renderLanguageSelect\(\);/);
    assert.match(flipHandler, /renderSpeakLanguageSelect\(\);/);
    assert.match(flipHandler, /renderNeuralVoiceUI\(\);/);
    assert.match(flipHandler, /maybePrecacheUrgentPhrases\(\);/);
  });

  it('routes Speak/urgent speech in speakLang while keeping speakOnTap in Display Language', () => {
    const speakFn = extractSection(appJs, 'function speakText(', 'function pulseSpeakButton(');
    assert.match(speakFn, /lang = prefs\.lang/);
    assert.match(speakFn, /const targetLang = SUPPORTED_LANGUAGES\.some\(l => l\.code === lang\) \? lang : prefs\.lang;/);
    assert.match(speakFn, /getSelectedNeuralVoiceId\(engine,\s*targetLang\)/);
    assert.match(speakFn, /lang:\s*targetLang/);

    const tapFn = extractSection(appJs, 'function handleTileTap(', 'function handleSpeakSentence(');
    assert.match(tapFn, /speakText\(item\.text\.trim\(\),\s*\{\s*isFullSentence:\s*false,\s*lang:\s*prefs\.lang\s*\}\)/);

    const speakSentenceFn = extractSection(appJs, 'function handleSpeakSentence(', 'function handleUndo(');
    assert.match(speakSentenceFn, /isTranslationActive\(\)/);
    assert.match(speakSentenceFn, /translateTokens\(tokenObjects,\s*speakLang/);
    assert.match(speakSentenceFn, /speakText\(spoken,\s*\{\s*isFullSentence:\s*true,\s*lang:\s*speakLang\s*\}\)/);
  });

  it('renders all 12 languages plus Same as Display Language option in #speak-language-select', () => {
    const selectFn = extractSection(appJs, 'function renderSpeakLanguageSelect(', 'function renderVoiceSelect(');
    assert.match(selectFn, /sameOpt\.value = 'same'/);
    assert.match(selectFn, /Same as Display Language/);
    assert.match(selectFn, /for \(const lang of SUPPORTED_LANGUAGES\)/);
    assert.equal(SUPPORTED_LANGUAGES.length, 12);

    // Sanity check live translation integration behavior for UI cases
    const urgent = translateTokens(
      [{ text: 'Baño', speakText: 'Necesito ir al baño', conceptId: 'urgent.restroom', instantSpeak: true }],
      'en'
    );
    assert.equal(urgent.translatedSentence, 'I need to use the restroom');
    assert.equal(urgent.hasUntranslated, false);

    const callPerson = translateTokens(
      [{ text: 'Llamar', conceptId: 'core.call' }, { text: 'Michael', isPerson: true }],
      'en'
    );
    assert.equal(callPerson.translatedSentence, 'Call Michael');
    assert.equal(callPerson.hasUntranslated, false);

    const customWord = translateTokens([{ text: 'tamales', isCustom: true }], 'en');
    assert.equal(customWord.translatedSentence, 'Tamales');
    assert.equal(customWord.hasUntranslated, true);

    // Portuguese momma board has zero English leaks and translates cleanly pt <-> en
    const ptMomma = getLocalizedBoards('pt').momma.items;
    assert.equal(ptMomma.length, 15);
    assert.ok(ptMomma.every(item => typeof item.conceptId === 'string' && item.conceptId.length > 0));
    const ptPain = ptMomma.find(item => item.conceptId === 'urgent.pain');
    assert.equal(ptPain.text, 'Dor');
    assert.deepEqual(translateTokens([ptPain], 'en'), {
      translatedSentence: 'I am in pain',
      hasUntranslated: false,
      targetLangCode: 'en',
    });

    // Newly synced Home Page 2 / Statements / Questions starters translate cleanly across languages
    for (const [srcLang, boardId, cid, dstLang, expected] of [
      ['es', 'questions', 'q.how_is', 'en', 'How is'],
      ['es', 'questions', 'q.how_are', 'en', 'How are'],
      ['es', 'statements', 'reply.sorry', 'en', 'Sorry'],
      ['zh', 'questions', 'q.how_is', 'en', 'How is'],
      ['zh', 'questions', 'q.is_your', 'en', 'Is your'],
      ['zh', 'statements', 'core.give', 'en', 'Give'],
      ['fr', 'questions', 'q.is_your', 'en', 'Is your'],
      ['pt', 'statements', 'core.help', 'en', 'Help'],
      ['hmn', 'questions', 'q.how_are', 'en', 'How are'],
      ['hy', 'questions', 'q.how_is', 'en', 'How is'],
      ['en', 'questions', 'q.how_is', 'es', 'Cómo está'],
      ['en', 'questions', 'q.is_your', 'de', 'Ist dein'],
      ['en', 'questions', 'q.is_your', 'zh', '请问你的'],
      ['en', 'statements', 'reply.sorry', 'ja', 'ごめんなさい'],
    ]) {
      const tile = getLocalizedBoards(srcLang)[boardId].items.find(i => i.conceptId === cid);
      assert.ok(tile, `Missing ${srcLang}.${boardId}:${cid}`);
      assert.deepEqual(translateTokens([tile], dstLang), {
        translatedSentence: expected,
        hasUntranslated: false,
        targetLangCode: dstLang,
      }, `Unexpected translation ${srcLang}->${dstLang} for ${cid}`);
    }

    // speak-language-select updates OS voice picker and neural voice UI for getEffectiveSpeakLang()
    const speakLangHandler = extractSection(appJs, "getElementById('speak-language-select').addEventListener('change'", "getElementById('language-select')");
    assert.match(speakLangHandler, /renderVoiceSelect\(\)/);
    assert.match(speakLangHandler, /renderNeuralVoiceUI\(\)/);
  });
});

describe('app.js instantSpeak off-mode regression (behavioral)', () => {
  function loadTileTapHarness(prefsOverride = {}) {
    const getTokenTextsSrc = extractSection(appJs, 'function getTokenTexts()', 'function getEffectiveSpeakLang()');
    const handleTileTapSrc = extractSection(appJs, 'function handleTileTap(', 'function handleSpeakSentence(');

    const spokenCalls = [];
    let speakSentenceCalls = 0;
    let now = 1000;

    const sandbox = {
      prefs: { lang: 'en', speakLang: 'same', speakOnTap: true, ...prefsOverride },
      tokenObjects: [],
      activeTab: 'starters',
      lastTapKey: '',
      lastTapAt: 0,
      Date: { now: () => now },
      normalizeKey,
      resetToFirstPage: () => {},
      renderAll: () => {},
      isTranslationActive: () => false,
      hasMissingOSVoice: () => false,
      hasCachedNeuralVoiceForLang: () => false,
      handleSpeakSentence: () => { speakSentenceCalls += 1; },
      speakText: (text, opts) => { spokenCalls.push({ text, opts }); },
    };

    vm.createContext(sandbox);
    vm.runInContext(`${getTokenTextsSrc}\n${handleTileTapSrc}`, sandbox);

    return {
      tap(item, opts) {
        now += 500;
        sandbox.handleTileTap(item, opts);
      },
      getTokenTexts: () => Array.from(vm.runInContext('getTokenTexts()', sandbox)),
      getTokenObjects: () => JSON.parse(JSON.stringify(vm.runInContext('tokenObjects', sandbox))),
      reset() {
        sandbox.tokenObjects = [];
        sandbox.activeTab = 'starters';
        sandbox.lastTapKey = '';
        sandbox.lastTapAt = 0;
        spokenCalls.length = 0;
        speakSentenceCalls = 0;
      },
      spokenCalls,
      getSpeakSentenceCalls: () => speakSentenceCalls,
    };
  }

  it('uses item.text (not speakText) when an instantSpeak urgent tile is tapped as a later token with Translation Mode OFF', () => {
    const boards = getLocalizedBoards('en');
    const iTile = boards.starters.items.find(item => item.text === 'I');
    const restroomTile = boards.urgent.items.find(item => item.conceptId === 'urgent.restroom');
    assert.ok(iTile, 'Expected starter tile "I"');
    assert.ok(restroomTile, 'Expected urgent tile "urgent.restroom"');
    assert.equal(restroomTile.instantSpeak, true);
    assert.equal(restroomTile.text, 'Restroom');

    const harness = loadTileTapHarness({ lang: 'en', speakLang: 'same', speakOnTap: true });
    harness.tap(iTile);
    harness.tap(restroomTile);

    assert.deepEqual(harness.getTokenTexts(), ['I', 'Restroom']);
    assert.equal(formatLocalizedSentence(harness.getTokenTexts(), 'en'), 'I Restroom');
    assert.equal(harness.getSpeakSentenceCalls(), 0);
    assert.deepEqual(
      harness.spokenCalls.map(c => c.text),
      ['I', 'Restroom']
    );
  });

  it('still uses speakText and preserves conceptId when an instantSpeak urgent tile is tapped first', () => {
    const boards = getLocalizedBoards('en');
    const restroomTile = boards.urgent.items.find(item => item.conceptId === 'urgent.restroom');
    const harness = loadTileTapHarness({ lang: 'en', speakLang: 'same', speakOnTap: true });

    harness.tap(restroomTile);

    assert.deepEqual(harness.getTokenTexts(), [restroomTile.speakText]);
    assert.equal(formatLocalizedSentence(harness.getTokenTexts(), 'en'), 'I need to use the restroom');
    assert.equal(harness.getSpeakSentenceCalls(), 1);
    assert.deepEqual(
      translateTokens(harness.getTokenObjects(), 'es'),
      { translatedSentence: 'Necesito ir al baño', hasUntranslated: false, targetLangCode: 'es' }
    );
  });

  it('applies the same first-token vs later-token rule to custom instantSpeak words without a conceptId', () => {
    const customTile = { text: 'Snack', speakText: 'I want a snack', instantSpeak: true };
    const harness = loadTileTapHarness({ lang: 'en', speakLang: 'same', speakOnTap: true });

    harness.tap(customTile);
    assert.deepEqual(harness.getTokenTexts(), ['I want a snack']);
    assert.equal(harness.getSpeakSentenceCalls(), 1);

    harness.reset();
    harness.tap({ text: 'I', conceptId: 'starter.i' });
    harness.tap(customTile);
    assert.deepEqual(harness.getTokenTexts(), ['I', 'Snack']);
    assert.equal(formatLocalizedSentence(harness.getTokenTexts(), 'en'), 'I Snack');
    assert.equal(harness.getSpeakSentenceCalls(), 0);
  });
});

describe('app.js Recent sentences replay & Translation Mode (behavioral)', () => {
  function createFakeElement(tag) {
    const attrs = new Map();
    const listeners = new Map();
    return {
      tagName: tag.toUpperCase(),
      className: '',
      textContent: '',
      style: {},
      children: [],
      set innerHTML(val) {
        this._innerHTML = val;
        if (val === '') this.children = [];
      },
      get innerHTML() { return this._innerHTML || ''; },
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
        for (const fn of (listeners.get('click') || [])) fn();
      },
    };
  }

  function loadHistoryHarness(prefsOverride = {}) {
    const normalizeSpeakLangSrc = extractSection(appJs, 'function normalizeSpeakLang(', 'function normalizePrefs(');
    const normalizePrefsSrc = extractSection(appJs, 'function normalizePrefs(', 'function loadPrefs(');
    const getTokenTextsSrc = extractSection(appJs, 'function getTokenTexts()', 'const elGrid =');
    const handleTileTapSrc = extractSection(appJs, 'function handleTileTap(', 'function handleUndo(');
    const historyRenderSrc = extractSection(appJs, 'function resolveHistoryReplay(', 'function commitPeopleList(');

    const historyListEl = createFakeElement('div');
    const spokenCalls = [];
    let now = 1000;

    const sandbox = {
      DEFAULT_VOICE_ENGINE: 'os',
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
        customRules: {},
        learnedTransitions: {},
        history: [],
      },
      prefs: null,
      tokenObjects: [],
      activeTab: 'starters',
      lastTapKey: '',
      lastTapAt: 0,
      Date: { now: () => now },
      SUPPORTED_LANGUAGES,
      TOPIC_BOARD_IDS,
      formatLocalizedSentence,
      getLanguageMeta,
      getUiStrings,
      normalizeKey,
      recordLearnedSentence,
      resolvePeopleList,
      translateTokens,
      normalizeCachedNeuralVoices: (raw) => ({
        kokoro: Array.isArray(raw?.kokoro) ? raw.kokoro : [],
        piper: Array.isArray(raw?.piper) ? raw.piper : [],
      }),
      normalizeEngine: (e) => (e === 'kokoro' || e === 'piper' ? e : 'os'),
      resetToFirstPage: () => {},
      renderAll: () => {},
      hasMissingOSVoice: () => false,
      hasCachedNeuralVoiceForLang: () => false,
      savePrefs: () => {},
      speakText: (text, opts = {}) => {
        const meta = getLanguageMeta(opts.lang || sandbox.prefs.lang);
        spokenCalls.push({ text, lang: opts.lang || sandbox.prefs.lang, bcp47: meta.bcp47, isFullSentence: Boolean(opts.isFullSentence) });
      },
      document: {
        getElementById: (id) => (id === 'history-list' ? historyListEl : null),
        createElement: (tag) => createFakeElement(tag),
        createTextNode: (text) => ({ nodeType: 3, textContent: String(text) }),
      },
    };

    vm.createContext(sandbox);
    vm.runInContext(
      `${normalizeSpeakLangSrc}\n${normalizePrefsSrc}\n${getTokenTextsSrc}\n${handleTileTapSrc}\n${historyRenderSrc}`,
      sandbox
    );
    sandbox.prefs = sandbox.normalizePrefs(prefsOverride);

    return {
      sandbox,
      spokenCalls,
      historyListEl,
      tap(item, opts) {
        now += 500;
        sandbox.handleTileTap(item, opts);
      },
      speakSentence() {
        sandbox.handleSpeakSentence();
      },
      flip() {
        const prevLang = sandbox.prefs.lang;
        const prevSpeak = sandbox.getEffectiveSpeakLang();
        sandbox.prefs.lang = prevSpeak;
        sandbox.prefs.speakLang = prevLang;
        sandbox.tokenObjects = [];
      },
      renderHistory() {
        sandbox.renderHistoryModal();
        return historyListEl.children;
      },
      getHistory: () => JSON.parse(JSON.stringify(sandbox.prefs.history)),
      clearSpoken() {
        spokenCalls.length = 0;
      },
      normalizePrefs: (raw) => JSON.parse(JSON.stringify(sandbox.normalizePrefs(raw))),
    };
  }

  it('stores source lang and token objects, and replays translated sentence before Flip and source-language sentence after Flip', () => {
    const esBoards = getLocalizedBoards('es');
    const enBoards = getLocalizedBoards('en');
    const esRestroom = esBoards.urgent.items.find(item => item.conceptId === 'urgent.restroom');
    const enWater = enBoards.urgent.items.find(item => item.conceptId === 'urgent.water');
    assert.ok(esRestroom && enWater);

    const h = loadHistoryHarness({ lang: 'es', speakLang: 'en', speakOnTap: true });

    // Patient taps urgent Restroom in es -> en
    h.tap(esRestroom);
    assert.deepEqual(h.spokenCalls, [
      { text: 'I need to use the restroom', lang: 'en', bcp47: 'en-US', isFullSentence: true },
    ]);

    const saved = h.getHistory();
    assert.equal(saved.length, 1);
    assert.equal(saved[0].text, 'Necesito ir al baño');
    assert.equal(saved[0].lang, 'es');
    assert.equal(saved[0].tokens[0].conceptId, 'urgent.restroom');

    // Replay BEFORE Flip (es -> en): must speak English translation with en-US locale
    h.clearSpoken();
    let rows = h.renderHistory();
    assert.equal(rows.length, 1);
    const beforeContent = rows[0].children[0];
    assert.equal(beforeContent.children[0].textContent, 'Necesito ir al baño');
    assert.equal(beforeContent.children[0].getAttribute('lang'), 'es-US');
    assert.equal(beforeContent.children[1].className, 'history-translation');
    assert.equal(beforeContent.children[1].children[0].textContent, 'EN');
    assert.equal(beforeContent.children[1].children[1].textContent, 'I need to use the restroom');
    rows[0].children[1].click();
    assert.deepEqual(h.spokenCalls, [
      { text: 'I need to use the restroom', lang: 'en', bcp47: 'en-US', isFullSentence: true },
    ]);

    // Flip to en -> es
    h.flip();
    assert.equal(h.sandbox.prefs.lang, 'en');
    assert.equal(h.sandbox.prefs.speakLang, 'es');

    // Replay the Spanish entry AFTER Flip (en -> es): must speak Spanish with es-US locale, NOT en-US
    h.clearSpoken();
    rows = h.renderHistory();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].children[0].children.length, 1, 'No redundant translation row when entry lang matches speakLang');
    rows[0].children[1].click();
    assert.deepEqual(h.spokenCalls, [
      { text: 'Necesito ir al baño', lang: 'es', bcp47: 'es-US', isFullSentence: true },
    ]);

    // Clinician taps urgent Water in en -> es
    h.clearSpoken();
    h.tap(enWater);
    assert.deepEqual(h.spokenCalls, [
      { text: 'Necesito agua', lang: 'es', bcp47: 'es-US', isFullSentence: true },
    ]);

    // Replay clinician's English entry while in en -> es: speaks Spanish translation in es-US
    h.clearSpoken();
    rows = h.renderHistory();
    assert.equal(rows.length, 2);
    rows[0].children[1].click();
    assert.deepEqual(h.spokenCalls, [
      { text: 'Necesito agua', lang: 'es', bcp47: 'es-US', isFullSentence: true },
    ]);

    // Flip back to es -> en: clinician's English entry replays in English (en-US), Spanish entry in English (en-US)
    h.flip();
    h.clearSpoken();
    rows = h.renderHistory();
    rows[0].children[1].click();
    rows[1].children[1].click();
    assert.deepEqual(h.spokenCalls, [
      { text: 'I need water', lang: 'en', bcp47: 'en-US', isFullSentence: true },
      { text: 'I need to use the restroom', lang: 'en', bcp47: 'en-US', isFullSentence: true },
    ]);
  });

  it('continues accepting legacy plain-string history entries and entries with lang only', () => {
    const h = loadHistoryHarness({
      lang: 'es',
      speakLang: 'en',
      history: [
        'I need a blanket',
        { text: 'Hola doctora', lang: 'es' },
        '',
        null,
      ],
    });

    const loaded = h.getHistory();
    assert.deepEqual(loaded, [
      'I need a blanket',
      { text: 'Hola doctora', lang: 'es' },
    ]);

    const rows = h.renderHistory();
    assert.equal(rows.length, 2);
    rows[0].children[1].click();
    rows[1].children[1].click();
    assert.deepEqual(h.spokenCalls, [
      { text: 'I need a blanket', lang: 'es', bcp47: 'es-US', isFullSentence: true },
      { text: 'Hola doctora', lang: 'es', bcp47: 'es-US', isFullSentence: true },
    ]);
  });

  it('upgrades legacy plain-string duplicates, preserves same-text different-language entries, and translates when speakLang changes', () => {
    const h = loadHistoryHarness({
      lang: 'es',
      speakLang: 'en',
      history: ['Necesito ir al baño', { text: 'No', lang: 'en', tokens: [{ text: 'No', conceptId: 'reply.no' }] }],
    });

    const esRestroom = getLocalizedBoards('es').urgent.items.find(item => item.conceptId === 'urgent.restroom');
    h.tap(esRestroom);

    // Legacy string entry was upgraded in place without duplicating
    const hist = h.getHistory();
    assert.equal(hist.length, 2);
    assert.equal(hist[0].text, 'Necesito ir al baño');
    assert.equal(hist[0].lang, 'es');

    // Switching target speakLang from en to fr translates the saved Spanish entry into French
    h.sandbox.prefs.speakLang = 'fr';
    h.clearSpoken();
    const rows = h.renderHistory();
    rows[0].children[1].click();
    assert.equal(h.spokenCalls.length, 1);
    assert.equal(h.spokenCalls[0].lang, 'fr');
    assert.equal(h.spokenCalls[0].bcp47, 'fr-FR');
    assert.equal(
      h.spokenCalls[0].text,
      translateTokens([{ text: esRestroom.speakText, conceptId: 'urgent.restroom', instantSpeak: true }], 'fr').translatedSentence
    );
  });

  it('replays custom/free-typed entries consistently before and after Flip', () => {
    const h = loadHistoryHarness({ lang: 'es', speakLang: 'en', speakOnTap: false });
    h.tap({ text: 'tamales', isCustom: true }, { forceCustom: true });
    h.speakSentence();

    // Before Flip (es -> en): matches handleSpeakSentence output (en-US passthrough)
    const initialSpeak = [...h.spokenCalls];
    assert.deepEqual(initialSpeak, [
      { text: 'Tamales', lang: 'en', bcp47: 'en-US', isFullSentence: true },
    ]);

    h.clearSpoken();
    h.renderHistory()[0].children[1].click();
    assert.deepEqual(h.spokenCalls, initialSpeak);

    // After Flip (en -> es): speaks original Spanish text with es-US locale
    h.flip();
    h.clearSpoken();
    h.renderHistory()[0].children[1].click();
    assert.deepEqual(h.spokenCalls, [
      { text: 'Tamales', lang: 'es', bcp47: 'es-US', isFullSentence: true },
    ]);
  });
});

describe('v1.2 topic hub, pin labels, and fullscreen chrome', () => {
  it('wires localized topic, pin, and fullscreen labels instead of hard-coded English', () => {
    assert.match(indexHtml, /id="btn-fullscreen"/);
    assert.match(indexHtml, /id="lbl-fullscreen"/);
    assert.match(indexHtml, /id="btn-back-topics"/);
    assert.match(indexHtml, /id="lbl-back-topics"/);
    assert.match(indexHtml, /id="pinned-topics-group"/);
    assert.match(indexHtml, /id="lbl-pin-to-tabbar"/);
    assert.match(indexHtml, /id="lbl-topics-hub-hint"/);
    assert.match(indexHtml, /id="pinned-topics-count"/);

    for (const key of [
      'fullscreenEnter', 'fullscreenExit', 'fullscreenIosFallback', 'fullscreenAndroidFallback',
      'pinToTabbar', 'pinnedToTabbar', 'pinnedCount', 'topicsHubHint',
    ]) {
      assert.match(appJs, new RegExp(`ui\\.${key}\\b`), `app.js must render ui.${key}`);
    }
    assert.match(appJs, /TOPIC_BOARD_IDS/);
    assert.doesNotMatch(appJs, /['"]Sports & Games['"]/);
    assert.doesNotMatch(appJs, /['"]Food & Drinks['"]/);
    assert.doesNotMatch(appJs, /['"]Comfort & Body['"]/);
    assert.doesNotMatch(appJs, /['"]TV, Music & Room['"]/);
    assert.doesNotMatch(appJs, /['"]Feelings & Social['"]/);
    assert.doesNotMatch(appJs, /['"]Time & Places['"]/);
    assert.doesNotMatch(appJs, /['"]Pin to tab bar['"]/);
    assert.doesNotMatch(appJs, /['"]Pin Favorite Topics to Tab Bar/);
    assert.doesNotMatch(appJs, /['"]Exit fullscreen['"]/);
    assert.doesNotMatch(appJs, /['"]Enter fullscreen['"]/);
    assert.doesNotMatch(appJs, /['"]Exit full screen['"]/);
    assert.doesNotMatch(appJs, /['"]Enter full screen['"]/);
    assert.doesNotMatch(appJs, /For Fullscreen on iPhone/);
    assert.doesNotMatch(appJs, /ui\.fullscreenEnter\s*\|\|/);
    assert.doesNotMatch(appJs, /ui\.pinToTabbar\s*\|\|/);
    assert.doesNotMatch(appJs, /ui\.tabs\.topics\s*\|\|/);
    assert.doesNotMatch(appJs, /\$\{pinnedSet\.size\} pinned/);
  });

  it('persists caregiver pin-to-tabbar toggles across normalizePrefs, localStorage, JSON Export/Import, and tab-bar rendering', async () => {
    const storage = new Map();
    const listenersByEl = new Map();
    const makeEl = (tag = 'div', id = '') => {
      const attrs = new Map();
      const classes = new Set();
      const listeners = new Map();
      const el = {
        tagName: tag.toUpperCase(),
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
        style: {},
        children: [],
        files: [],
        _innerHTML: '',
        set innerHTML(val) {
          this._innerHTML = String(val);
          if (val === '') this.children = [];
        },
        get innerHTML() { return this._innerHTML; },
        classList: {
          add(...names) { for (const n of names) if (n) classes.add(n); },
          remove(...names) { for (const n of names) classes.delete(n); },
          toggle(name, force) {
            const on = force === undefined ? !classes.has(name) : Boolean(force);
            if (on) classes.add(name);
            else classes.delete(name);
          },
          contains(name) { return classes.has(name); },
        },
        set className(val) {
          classes.clear();
          for (const n of String(val || '').split(/\s+/).filter(Boolean)) classes.add(n);
        },
        get className() { return [...classes].join(' '); },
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
        async dispatchAsync(type, event = {}) {
          for (const fn of (listeners.get(type) || [])) await fn({ target: el, ...event });
        },
      };
      if (id) listenersByEl.set(id, el);
      return el;
    };

    const elTabs = makeEl('div', 'category-tabs');
    const elGrid = makeEl('main', 'tile-grid');
    const elModeBadge = makeEl('span', 'mode-badge');
    const elBtnQuickEditPeople = makeEl('button', 'btn-quick-edit-people');
    const elBtnBackTopics = makeEl('button', 'btn-back-topics');
    const elPaginationBar = makeEl('nav', 'pagination-bar');
    const elPinnedCount = makeEl('span', 'pinned-topics-count');
    const elBtnExport = makeEl('button', 'btn-export-json');
    const elImportInput = makeEl('input', 'import-json-input');
    const elCustomWords = makeEl('div', 'custom-board-words-list');
    const elCustomPeople = makeEl('div', 'custom-people-list');
    const elPeopleCount = makeEl('span', 'settings-people-count');
    const elCustomRules = makeEl('div', 'custom-rules-list');

    const pinCheckboxes = new Map();
    const pinLabels = new Map();
    for (const topicId of TOPIC_BOARD_IDS) {
      const cb = makeEl('input', `pin-topic-${topicId}`);
      cb.type = 'checkbox';
      cb.dataset.topicId = topicId;
      pinCheckboxes.set(`pin-topic-${topicId}`, cb);
      pinLabels.set(topicId, makeEl('span'));
    }

    let exportedBlob = null;
    const toasts = [];
    const anchorEl = { href: '', download: '', click() {} };
    const normalizeSpeakLangSrc = extractSection(appJs, 'function normalizeSpeakLang(', 'function normalizePrefs(');
    const normalizePrefsSrc = extractSection(appJs, 'function normalizePrefs(', 'function loadPrefs(');
    const loadPrefsSrc = extractSection(appJs, 'function loadPrefs(', 'let prefs = loadPrefs();');
    const topicHelpersSrc = extractSection(appJs, 'const TOPIC_CARD_ICONS =', 'function renderAll()');
    const renderPinnedSrc = extractSection(appJs, 'function renderPinnedTopicsSettings()', 'function openSettingsModal()');
    const exportSrc = extractSection(appJs, "document.getElementById('btn-export-json').addEventListener('click'", "document.querySelectorAll('[data-close-modal]')");
    const pinWireSrc = extractSection(
      appJs,
      'for (const topicId of TOPIC_BOARD_IDS) {\n  const pinCheckbox',
      "document.getElementById('btn-settings-quick-people')"
    );

    const sandbox = {
      STORAGE_KEY: 'momma-voice-state-v2',
      DEFAULT_VOICE_ENGINE: 'os',
      DEFAULT_TAB_IDS,
      TOPIC_BOARD_IDS,
      SUPPORTED_LANGUAGES,
      Blob: class FakeBlob {
        constructor(parts, opts) { this.text = parts.join(''); this.type = opts?.type || ''; }
      },
      URL: {
        createObjectURL(blob) { exportedBlob = blob; return 'blob:fake-export'; },
        revokeObjectURL() {},
      },
      localStorage: {
        getItem: (k) => (storage.has(k) ? storage.get(k) : null),
        setItem: (k, v) => { storage.set(k, String(v)); },
      },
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
      lastDownloadError: '',
      elTabs,
      elGrid,
      elModeBadge,
      elBtnQuickEditPeople,
      elBtnBackTopics,
      elPaginationBar,
      elLblPrevPage: makeEl('span'),
      elLblNextPage: makeEl('span'),
      elPageIndicator: makeEl('div'),
      elBtnPrevPage: makeEl('button'),
      elBtnNextPage: makeEl('button'),
      getUiStrings,
      getLocalizedBoards,
      getLocalizedPredictions: () => [],
      getPredictionContextLabel: () => '',
      getTokenTexts: () => [],
      getPageSize: () => 12,
      normalizeKey,
      paginateItems,
      resolvePeopleList,
      normalizeCachedNeuralVoices: (raw) => ({
        kokoro: Array.isArray(raw?.kokoro) ? raw.kokoro : [],
        piper: Array.isArray(raw?.piper) ? raw.piper : [],
      }),
      normalizeEngine: (e) => (e === 'kokoro' || e === 'piper' ? e : 'os'),
      resetToFirstPage() { sandbox.currentPage = 1; },
      savePrefs() { sandbox.localStorage.setItem(sandbox.STORAGE_KEY, JSON.stringify(sandbox.prefs)); },
      renderLanguageSelect() {},
      renderSpeakLanguageSelect() {},
      renderVoiceSelect() {},
      renderNeuralVoiceUI() {},
      renderQuickPeopleModal() {},
      maybePrecacheUrgentPhrases() {},
      showToast(msg) { toasts.push(msg); },
      renderAll() { sandbox.renderTabs(); sandbox.renderTiles(); },
      document: {
        createElement: (tag) => (tag === 'a' ? anchorEl : makeEl(tag)),
        getElementById: (id) => {
          const fixed = {
            'pinned-topics-count': elPinnedCount,
            'btn-export-json': elBtnExport,
            'import-json-input': elImportInput,
            'custom-board-words-list': elCustomWords,
            'custom-people-list': elCustomPeople,
            'settings-people-count': elPeopleCount,
            'custom-rules-list': elCustomRules,
          };
          return fixed[id] || pinCheckboxes.get(id) || null;
        },
        querySelector: (selector) => {
          const m = selector.match(/^\[data-topic-label="([^"]+)"\]$/);
          return m ? (pinLabels.get(m[1]) || null) : null;
        },
      },
    };

    vm.createContext(sandbox);
    vm.runInContext(
      `${normalizeSpeakLangSrc}\n${normalizePrefsSrc}\n${loadPrefsSrc}\n${topicHelpersSrc}\n${renderPinnedSrc}\n${pinWireSrc}\n${exportSrc}`,
      sandbox
    );
    sandbox.prefs = sandbox.loadPrefs();
    sandbox.renderCaregiverLists();
    sandbox.renderAll();

    // 1. normalizePrefs sanitizes duplicates, invalid IDs, non-arrays, and enforces canonical order
    assert.deepEqual(Array.from(sandbox.normalizePrefs({ pinnedTopics: null }).pinnedTopics), []);
    assert.deepEqual(Array.from(sandbox.normalizePrefs({ pinnedTopics: 'sports' }).pinnedTopics), []);
    assert.deepEqual(
      Array.from(sandbox.normalizePrefs({ pinnedTopics: ['places', 'bogus', 'food', 'places', 'sports'] }).pinnedTopics),
      ['sports', 'food', 'places']
    );

    // 2. Toggle pin checkboxes -> persists to localStorage and updates tab bar
    const cbSports = pinCheckboxes.get('pin-topic-sports');
    const cbPlaces = pinCheckboxes.get('pin-topic-places');
    cbSports.checked = true;
    await cbSports.dispatchAsync('change', { target: cbSports });
    cbPlaces.checked = true;
    await cbPlaces.dispatchAsync('change', { target: cbPlaces });

    assert.deepEqual(
      elTabs.children.map(btn => btn.dataset.tabId),
      [...DEFAULT_TAB_IDS, 'sports', 'places', 'topics']
    );
    assert.equal(elPinnedCount.textContent, '2 pinned');
    assert.deepEqual(JSON.parse(storage.get('momma-voice-state-v2')).pinnedTopics, ['sports', 'places']);

    // 3. Reload from localStorage keeps pinned tabs and checkboxes synced
    sandbox.prefs = sandbox.loadPrefs();
    assert.deepEqual(Array.from(sandbox.prefs.pinnedTopics), ['sports', 'places']);

    // 4. JSON Export includes pinnedTopics
    elBtnExport.click();
    assert.ok(exportedBlob, 'Expected JSON export blob');
    const exportedJson = JSON.parse(exportedBlob.text);
    assert.deepEqual(exportedJson.pinnedTopics, ['sports', 'places']);
    assert.equal(anchorEl.download, 'mommas-voice-backup.json');

    // 5. JSON Import restores pinnedTopics (normalized, deduplicated, canonical order), persists, and re-renders tabs/checkboxes/count
    const backupPayload = JSON.stringify({
      ...exportedJson,
      lang: 'es',
      supportLevel: 'full',
      pinnedTopics: ['feelings', 'not-a-topic', 'comfort', 'feelings'],
    });
    await elImportInput.dispatchAsync('change', {
      target: { files: [{ text: async () => backupPayload }] },
    });

    assert.deepEqual(Array.from(sandbox.prefs.pinnedTopics), ['comfort', 'feelings']);
    assert.deepEqual(JSON.parse(storage.get('momma-voice-state-v2')).pinnedTopics, ['comfort', 'feelings']);
    assert.equal(pinCheckboxes.get('pin-topic-sports').checked, false);
    assert.equal(pinCheckboxes.get('pin-topic-places').checked, false);
    assert.equal(pinCheckboxes.get('pin-topic-comfort').checked, true);
    assert.equal(pinCheckboxes.get('pin-topic-feelings').checked, true);
    assert.equal(elPinnedCount.textContent, getUiStrings('es').pinnedCount.replace('{count}', '2'));
    assert.equal(pinLabels.get('comfort').textContent, getUiStrings('es').tabs.comfort);
    assert.deepEqual(
      elTabs.children.map(btn => btn.dataset.tabId),
      [...DEFAULT_TAB_IDS, 'comfort', 'feelings', 'topics']
    );
    assert.equal(toasts.at(-1), 'Backup restored');

    // Viewing an unpinned topic shows #btn-back-topics and highlights parent Topics tab
    sandbox.activeTab = 'sports';
    sandbox.renderAll();
    assert.equal(elBtnBackTopics.hidden, false);
    assert.deepEqual(
      elTabs.children.filter(btn => btn.classList.contains('is-active')).map(btn => btn.dataset.tabId),
      ['topics']
    );
  });

  it('wires #btn-fullscreen DOM events, syncs fullscreenchange/webkitfullscreenchange state, and falls back gracefully on iOS and unsupported browsers', async () => {
    const docListeners = new Map();
    const mqListeners = [];
    const classes = new Set();
    const attrs = new Map();
    const btnListeners = new Map();
    const toasts = [];
    let reqBehavior = 'enter';
    let exitCount = 0;
    let useWebkit = false;

    const btnEl = {
      hidden: false,
      title: '',
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      removeAttribute(k) { attrs.delete(k); },
      classList: {
        toggle(name, force) {
          const on = force === undefined ? !classes.has(name) : Boolean(force);
          if (on) classes.add(name);
          else classes.delete(name);
        },
        contains(name) { return classes.has(name); },
      },
      addEventListener(type, fn) {
        const list = btnListeners.get(type) || [];
        list.push(fn);
        btnListeners.set(type, list);
      },
      async click() {
        for (const fn of (btnListeners.get('click') || [])) await fn();
      },
    };
    const iconEl = { innerHTML: '' };
    const labelEl = { textContent: '' };
    const toastEl = {
      hidden: true,
      addEventListener() {},
    };

    const requestArgs = [];
    const doc = {
      fullscreenEnabled: true,
      webkitFullscreenEnabled: false,
      fullscreenElement: null,
      webkitFullscreenElement: null,
      documentElement: {
        async requestFullscreen(opts) {
          requestArgs.push(opts);
          if (reqBehavior === 'reject') throw new Error('Fullscreen blocked');
          doc.fullscreenElement = doc.documentElement;
        },
        async webkitRequestFullscreen() {
          if (reqBehavior === 'reject') throw new Error('Webkit fullscreen blocked');
          doc.webkitFullscreenElement = doc.documentElement;
        },
      },
      async exitFullscreen() {
        exitCount += 1;
        doc.fullscreenElement = null;
      },
      async webkitExitFullscreen() {
        exitCount += 1;
        doc.webkitFullscreenElement = null;
      },
      addEventListener(type, fn) {
        const list = docListeners.get(type) || [];
        list.push(fn);
        docListeners.set(type, list);
      },
      emit(type, eventObj = {}) {
        for (const fn of (docListeners.get(type) || [])) fn(eventObj);
      },
    };

    const win = {
      _standalone: false,
      matchMedia(query) {
        return {
          matches: query === '(display-mode: standalone)' ? win._standalone : false,
          addEventListener(type, fn) { if (type === 'change') mqListeners.push(fn); },
        };
      },
    };
    const nav = { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/124.0', standalone: false };

    const fsSrc = extractSection(
      appJs,
      '// ── Fullscreen Capability & Toggle ─────────────────────',
      '// ── Voices & Language-Aware Speech Synthesis ───────────'
    );
    const fsWireSrc = extractSection(
      appJs,
      'if (elBtnFullscreen) {',
      "document.getElementById('btn-history')"
    );

    const sandbox = {
      document: doc,
      window: win,
      navigator: nav,
      elBtnFullscreen: btnEl,
      elFullscreenIcon: iconEl,
      elLblFullscreen: labelEl,
      elToast: toastEl,
      toastTimer: null,
      clearTimeout,
      prefs: { lang: 'en' },
      getUiStrings,
      showToast(msg, durationMs) { toasts.push({ msg, durationMs }); },
    };

    vm.createContext(sandbox);
    vm.runInContext(`${fsSrc}\n${fsWireSrc}\nupdateFullscreenUI();`, sandbox);

    // Confirm fullscreenchange, webkitfullscreenchange, fullscreenerror, and webkitfullscreenerror listeners were wired
    assert.ok(docListeners.has('fullscreenchange'), 'Must listen for fullscreenchange');
    assert.ok(docListeners.has('webkitfullscreenchange'), 'Must listen for webkitfullscreenchange');
    assert.ok(docListeners.has('fullscreenerror'), 'Must listen for fullscreenerror');
    assert.ok(docListeners.has('webkitfullscreenerror'), 'Must listen for webkitfullscreenerror');
    assert.equal(mqListeners.length, 1, 'Must listen for standalone display-mode changes');

    // Initial state
    assert.equal(btnEl.hidden, false);
    assert.equal(btnEl.getAttribute('data-mode'), 'api');
    assert.equal(btnEl.classList.contains('is-tip'), false);
    assert.equal(btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(btnEl.getAttribute('aria-label'), getUiStrings('en').fullscreenEnter);
    assert.equal(btnEl.title, getUiStrings('en').fullscreenEnter);
    assert.equal(labelEl.textContent, getUiStrings('en').fullscreenEnter);

    // Enter fullscreen on Android passes navigationUI: 'hide' and syncs UI to exit state
    await btnEl.click();
    assert.deepEqual(requestArgs.map(o => (o === undefined ? undefined : { ...o })), [{ navigationUI: 'hide' }]);
    assert.equal(doc.fullscreenElement, doc.documentElement);
    doc.emit('fullscreenchange', { type: 'fullscreenchange' });
    assert.equal(btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(btnEl.getAttribute('aria-label'), getUiStrings('en').fullscreenExit);
    assert.equal(btnEl.title, getUiStrings('en').fullscreenExit);
    assert.equal(btnEl.classList.contains('is-active'), true);
    assert.equal(labelEl.textContent, getUiStrings('en').fullscreenExit);

    // Language change while active in fullscreen updates accessible label, title, and label without losing pressed state
    sandbox.prefs.lang = 'es';
    sandbox.updateFullscreenUI();
    assert.equal(btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(btnEl.getAttribute('aria-label'), getUiStrings('es').fullscreenExit);
    assert.equal(btnEl.title, getUiStrings('es').fullscreenExit);
    assert.equal(labelEl.textContent, getUiStrings('es').fullscreenExit);

    // External dismissal (OS back / Escape / swipe) clears fullscreenElement and syncs localized enter state
    doc.fullscreenElement = null;
    doc.emit('fullscreenchange', { type: 'fullscreenchange' });
    assert.equal(btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(btnEl.classList.contains('is-active'), false);
    assert.equal(btnEl.getAttribute('aria-label'), getUiStrings('es').fullscreenEnter);
    assert.equal(btnEl.title, getUiStrings('es').fullscreenEnter);
    assert.equal(labelEl.textContent, getUiStrings('es').fullscreenEnter);

    // Switch back to English and verify enter/exit cycle
    sandbox.prefs.lang = 'en';
    sandbox.updateFullscreenUI();
    await btnEl.click();
    assert.equal(doc.fullscreenElement, doc.documentElement);
    doc.emit('fullscreenchange', { type: 'fullscreenchange' });
    assert.equal(btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(labelEl.textContent, getUiStrings('en').fullscreenExit);

    // fullscreenerror event keeps UI synced to actual fullscreenElement (still active)
    doc.emit('fullscreenerror', { type: 'fullscreenerror' });
    assert.equal(btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(labelEl.textContent, getUiStrings('en').fullscreenExit);

    // Exit fullscreen and fire fullscreenchange -> UI syncs back to enter state
    await btnEl.click();
    assert.equal(exitCount, 1);
    assert.equal(doc.fullscreenElement, null);
    doc.emit('fullscreenchange', { type: 'fullscreenchange' });
    assert.equal(btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(btnEl.classList.contains('is-active'), false);
    assert.equal(labelEl.textContent, getUiStrings('en').fullscreenEnter);

    // Webkit fullscreenchange syncing and external exit + webkitfullscreenerror
    useWebkit = true;
    doc.fullscreenEnabled = false;
    doc.webkitFullscreenEnabled = true;
    await btnEl.click();
    assert.equal(useWebkit && Boolean(doc.webkitFullscreenElement), true);
    doc.emit('webkitfullscreenchange', { type: 'webkitfullscreenchange' });
    assert.equal(btnEl.getAttribute('aria-pressed'), 'true');
    assert.equal(labelEl.textContent, getUiStrings('en').fullscreenExit);
    doc.webkitFullscreenElement = null;
    doc.emit('webkitfullscreenerror', { type: 'webkitfullscreenerror' });
    assert.equal(btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(labelEl.textContent, getUiStrings('en').fullscreenEnter);

    // Mixed API availability (request only, missing matching exit) offers the Android tip instead of a dead toggle
    doc.fullscreenEnabled = true;
    doc.webkitFullscreenEnabled = false;
    doc.documentElement = { async requestFullscreen() {} };
    const savedExit = doc.exitFullscreen;
    delete doc.exitFullscreen;
    sandbox.updateFullscreenUI();
    assert.equal(btnEl.getAttribute('data-mode'), 'tip');
    assert.equal(labelEl.textContent, getUiStrings('en').fullscreenAndroidFallback);
    doc.exitFullscreen = savedExit;

    // Denied standard request on a capable non-iPhone returns error and keeps UI synchronized
    reqBehavior = 'reject';
    doc.documentElement = {
      async requestFullscreen() { throw new Error('Denied by browser'); },
    };
    sandbox.updateFullscreenUI();
    assert.equal(btnEl.hidden, false);
    const nonIphoneReject = await sandbox.toggleFullscreen({ doc, win, nav });
    assert.equal(nonIphoneReject, 'error');
    assert.equal(btnEl.getAttribute('aria-pressed'), 'false');
    assert.equal(labelEl.textContent, getUiStrings('en').fullscreenEnter);

    // iOS Safari & iPhone Chrome missing requestFullscreen -> distinct Share → Add to Home Screen tip mode
    const tipSvg = vm.runInContext('HOME_SCREEN_TIP_SVG', sandbox);
    const expandSvg = vm.runInContext('FULLSCREEN_EXPAND_SVG', sandbox);
    const compressSvg = vm.runInContext('FULLSCREEN_COMPRESS_SVG', sandbox);
    sandbox.prefs.lang = 'fr';
    doc.fullscreenEnabled = false;
    doc.webkitFullscreenEnabled = false;
    doc.documentElement = {};
    nav.userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/125.0.6422.80 Mobile/15E148 Safari/604.1';
    sandbox.updateFullscreenUI();
    assert.equal(btnEl.hidden, false);
    assert.equal(btnEl.getAttribute('data-mode'), 'tip');
    assert.equal(btnEl.classList.contains('is-tip'), true);
    assert.equal(btnEl.classList.contains('is-active'), false);
    assert.equal(btnEl.getAttribute('aria-pressed'), null);
    assert.equal(btnEl.title, getUiStrings('fr').fullscreenIosFallback);
    assert.equal(btnEl.getAttribute('aria-label'), getUiStrings('fr').fullscreenIosFallback);
    assert.equal(labelEl.textContent, getUiStrings('fr').fullscreenIosFallback);
    assert.equal(iconEl.innerHTML, tipSvg);
    assert.notEqual(iconEl.innerHTML, expandSvg);
    assert.notEqual(iconEl.innerHTML, compressSvg);
    await btnEl.click();
    assert.equal(toasts.at(-1).msg, getUiStrings('fr').fullscreenIosFallback);

    // Switching across all 12 languages updates tip aria-label, title, label, and toast copy with no fullscreen semantics
    for (const { code } of SUPPORTED_LANGUAGES) {
      const ui = getUiStrings(code);
      sandbox.prefs.lang = code;
      sandbox.updateFullscreenUI();
      assert.equal(btnEl.getAttribute('data-mode'), 'tip');
      assert.equal(btnEl.classList.contains('is-tip'), true);
      assert.equal(btnEl.getAttribute('aria-pressed'), null);
      assert.equal(btnEl.getAttribute('aria-label'), ui.fullscreenIosFallback, `${code}: tip aria-label`);
      assert.equal(btnEl.title, ui.fullscreenIosFallback, `${code}: tip title`);
      assert.equal(labelEl.textContent, ui.fullscreenIosFallback, `${code}: tip visible label`);
      assert.equal(iconEl.innerHTML, tipSvg, `${code}: tip icon`);
      await btnEl.click();
      assert.equal(toasts.at(-1).msg, ui.fullscreenIosFallback, `${code}: tip toast`);
    }

    // Switching into standalone mode while in tip mode suppresses the tip completely
    const toastsBeforeStandalone = toasts.length;
    win._standalone = true;
    mqListeners[0]();
    assert.equal(btnEl.hidden, true);
    assert.equal(btnEl.getAttribute('data-mode'), 'hidden');
    assert.equal(btnEl.classList.contains('is-tip'), false);
    assert.equal(btnEl.getAttribute('aria-pressed'), null);
    await btnEl.click();
    assert.equal(toasts.length, toastsBeforeStandalone, 'standalone click must not show install tip');
    win._standalone = false;

    // iOS Safari where requestFullscreen exists but rejects -> gracefully shows localized tip toast
    sandbox.prefs.lang = 'ar';
    doc.fullscreenEnabled = true;
    reqBehavior = 'reject';
    doc.documentElement = {
      async requestFullscreen() { throw new Error('Rejected by iOS'); },
    };
    const rejectResult = await sandbox.toggleFullscreen({ doc, win, nav });
    assert.equal(rejectResult, 'tip');
    assert.equal(toasts.at(-1).msg, getUiStrings('ar').fullscreenIosFallback);

    // Unsupported non-iPhone browser hides the button and clears tip state
    doc.fullscreenEnabled = false;
    doc.webkitFullscreenEnabled = false;
    doc.documentElement = {};
    nav.userAgent = 'Mozilla/5.0 (X11; Linux x86_64) UnknownBrowser/1.0';
    sandbox.updateFullscreenUI();
    assert.equal(btnEl.hidden, true);
    assert.equal(btnEl.getAttribute('data-mode'), 'hidden');
    assert.equal(btnEl.classList.contains('is-tip'), false);
    assert.equal(btnEl.getAttribute('aria-pressed'), null);

    // Standalone PWA display-mode change hides the button dynamically
    doc.fullscreenEnabled = true;
    doc.documentElement = { async requestFullscreen() {} };
    win._standalone = true;
    mqListeners[0]();
    assert.equal(btnEl.hidden, true);
  });
});

describe('type-a-letter side-strip taps speak Display Language', () => {
  function createClassList() {
    const classes = new Set();
    return {
      add(...names) { for (const n of names) if (n) classes.add(n); },
      remove(...names) { for (const n of names) classes.delete(n); },
      toggle(name, force) {
        const on = force === undefined ? !classes.has(name) : Boolean(force);
        if (on) classes.add(name);
        else classes.delete(name);
      },
      contains(name) { return classes.has(name); },
    };
  }

  function createTapEl(tag = 'button') {
    const listeners = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      type: 'button',
      textContent: '',
      dataset: {},
      hidden: false,
      children: [],
      classList: createClassList(),
      set className(val) {
        for (const name of String(val || '').split(/\s+/).filter(Boolean)) el.classList.add(name);
      },
      get className() { return ''; },
      set innerHTML(val) {
        if (val === '') this.children = [];
      },
      get innerHTML() { return ''; },
      setAttribute() {},
      getAttribute() { return null; },
      appendChild(node) { this.children.push(node); return node; },
      append(...nodes) { this.children.push(...nodes); },
      addEventListener(type, fn) {
        const list = listeners.get(type) || [];
        list.push(fn);
        listeners.set(type, list);
      },
      click() {
        for (const fn of (listeners.get('click') || [])) fn();
      },
    };
    return el;
  }

  function loadSideStripTapHarness({ speakOnTap = true, previewMode = false } = {}) {
    const buildTokenSrc = extractSection(appJs, 'function buildTokenObject(', 'function getEffectiveSpeakLang(');
    const getTokenTextsSrc = extractSection(appJs, 'function getTokenTexts()', 'function getEffectiveSpeakLang()');
    const closeSrc = extractSection(appJs, 'function syncSearchInputs()', 'function onSearchQueryInput(');
    const handleTileTapSrc = extractSection(appJs, 'function handleTileTap(', 'function handleSpeakSentence(');
    const highlightSrc = extractSection(appJs, 'function shouldHighlightBeforeAdd(item)', 'function handleTilePress(');
    const pressSrc = extractSection(appJs, 'function handleTilePress(item)', 'function renderWordPreview(');
    const wordOptSrc = extractSection(appJs, 'function renderSearchWordOptions(', 'function renderTiles()');

    const spokenCalls = [];
    let now = 1000;
    const bodyClassList = createClassList();
    const elSearchWordOptions = createTapEl('div');
    const elSearchBar = createTapEl('section');
    const agua = getLocalizedBoards('es').urgent.items.find(item => item.conceptId === 'urgent.water');
    assert.ok(agua);
    assert.notEqual(agua.text, 'Water');

    const sandbox = {
      document: {
        body: { classList: bodyClassList },
        createElement: (tag) => createTapEl(tag),
      },
      Date: { now: () => now },
      normalizeKey,
      prefs: {
        lang: 'es',
        speakLang: 'en',
        speakOnTap,
        supportLevel: 'full',
        peopleList: ['Dad'],
      },
      tokenObjects: [],
      activeTab: 'starters',
      searchOpen: true,
      searchQuery: 'ag',
      previewMode,
      selectedPreviewItem: null,
      lastTapKey: '',
      lastTapAt: 0,
      elSearchWordOptions,
      elSearchBar,
      getCurrentTiles: () => [{ text: agua.text, role: agua.role || 'urgent' }],
      isTranslationActive: () => true,
      hasMissingOSVoice: () => false,
      hasCachedNeuralVoiceForLang: () => false,
      isSupportFeatureEnabled: () => true,
      resetToFirstPage: () => {},
      renderAll: () => {},
      renderTiles: () => {},
      speakText: (text, opts) => { spokenCalls.push({ text, opts }); },
    };

    vm.createContext(sandbox);
    vm.runInContext(
      `${buildTokenSrc}\n${getTokenTextsSrc}\n${closeSrc}\n${handleTileTapSrc}\n${highlightSrc}\n${pressSrc}\n${wordOptSrc}`,
      sandbox
    );
    sandbox.renderSearchWordOptions();

    return {
      sandbox,
      spokenCalls,
      agua,
      elSearchWordOptions,
      elSearchBar,
      bodyClassList,
      tapOption() {
        now += 400;
        const btn = elSearchWordOptions.children.find(child => child.textContent === agua.text);
        assert.ok(btn, 'Expected the Spanish display word in the side strip');
        assert.equal(btn.classList.contains('search-word-option'), true);
        btn.click();
      },
      tokens() {
        return sandbox.tokenObjects.map(token => token.text);
      },
    };
  }

  it('speaks the side-strip display word in prefs.lang, not the speakLang translation', () => {
    const h = loadSideStripTapHarness({ speakOnTap: true });
    const translated = translateTokens(
      [h.agua],
      'en',
      { peopleList: ['Dad'] }
    );
    assert.notEqual(translated.translatedSentence, h.agua.text);
    assert.notEqual(translated.translatedSentence.toLowerCase(), h.agua.text.toLowerCase());

    h.tapOption();

    assert.deepEqual(h.tokens(), [h.agua.text]);
    assert.equal(h.spokenCalls.length, 1);
    assert.equal(h.spokenCalls[0].text, h.agua.text);
    assert.notEqual(h.spokenCalls[0].text, translated.translatedSentence);
    assert.equal(h.spokenCalls[0].opts.isFullSentence, false);
    assert.equal(h.spokenCalls[0].opts.lang, 'es');
    assert.notEqual(h.spokenCalls[0].opts.lang, 'en');
    assert.equal(h.sandbox.searchOpen, false);
    assert.equal(h.elSearchBar.hidden, true);
    assert.equal(h.sandbox.searchQuery, '');
    assert.equal(h.sandbox.activeTab, 'next');
  });

  it('still adds the side-strip word without speaking when speakOnTap is off', () => {
    const h = loadSideStripTapHarness({ speakOnTap: false });
    h.tapOption();
    assert.deepEqual(h.tokens(), [h.agua.text]);
    assert.deepEqual(h.spokenCalls, []);
    assert.equal(h.sandbox.searchOpen, false);
    assert.equal(h.sandbox.activeTab, 'next');
  });
});

// Cache chain (git show <rev>:sw.js): d1df1ac=v38 (beta); d6b92c3=v39
// (letter-screen head without IRIS colors); b55dd6a bumped v39→v40;
// ef0cad7 bumped v40→v41 for the offline pain-screen precache;
// 573d2d3 bumped v41→v42; st_2 bumped v42→v43 for fuzzy letter-search precache.
describe('sw.js cache version', () => {
  it('bumps CACHE_NAME past beta v38, v40, v41, and v42 to momma-voice-v43', () => {
    assert.match(swJs, /const CACHE_NAME = 'momma-voice-v43';/);
  });
});
