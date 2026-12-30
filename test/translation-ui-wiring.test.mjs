import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_LANGUAGES, translateTokens } from '../predictions.js';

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

  it('renders all 10 languages plus Same as Display Language option in #speak-language-select', () => {
    const selectFn = extractSection(appJs, 'function renderSpeakLanguageSelect(', 'function renderVoiceSelect(');
    assert.match(selectFn, /sameOpt\.value = 'same'/);
    assert.match(selectFn, /Same as Display Language/);
    assert.match(selectFn, /for \(const lang of SUPPORTED_LANGUAGES\)/);
    assert.equal(SUPPORTED_LANGUAGES.length, 10);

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
  });
});

describe('sw.js cache version', () => {
  it('bumps CACHE_NAME to momma-voice-v14', () => {
    assert.match(swJs, /const CACHE_NAME = 'momma-voice-v14';/);
  });
});
