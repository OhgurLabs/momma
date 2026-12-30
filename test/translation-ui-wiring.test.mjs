import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {
  SUPPORTED_LANGUAGES,
  TOPIC_BOARD_IDS,
  formatLocalizedSentence,
  getLanguageMeta,
  getLocalizedBoards,
  getUiStrings,
  normalizeKey,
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
      'fullscreenEnter', 'fullscreenExit', 'fullscreenIosFallback',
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
    assert.doesNotMatch(appJs, /For Fullscreen on iPhone/);
    assert.doesNotMatch(appJs, /ui\.fullscreenEnter\s*\|\|/);
    assert.doesNotMatch(appJs, /ui\.pinToTabbar\s*\|\|/);
    assert.doesNotMatch(appJs, /ui\.tabs\.topics\s*\|\|/);
    assert.doesNotMatch(appJs, /\$\{pinnedSet\.size\} pinned/);
  });
});

describe('sw.js cache version', () => {
  it('bumps CACHE_NAME to momma-voice-v20', () => {
    assert.match(swJs, /const CACHE_NAME = 'momma-voice-v20';/);
  });
});
