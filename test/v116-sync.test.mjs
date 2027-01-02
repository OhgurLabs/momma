import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { COMMON_FIRST_NAMES, COMMON_WORDS, searchVocabulary } from '../search-vocab.js';
import { PREDICTION_RULES } from '../predictions.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

function extractBlock(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start !== -1, `Could not find marker: ${startMarker}`);
  const end = source.indexOf(endMarker, start);
  assert.ok(end !== -1, `Could not find end marker: ${endMarker}`);
  return source.slice(start, end);
}

describe('v1.1.2–v1.1.6 sync verification', () => {
  it('exports at least 4,700 English words, at least 785 first names, and make chains', () => {
    assert.ok(Array.isArray(COMMON_WORDS), 'COMMON_WORDS should be an array');
    assert.ok(
      COMMON_WORDS.length >= 4700,
      `Expected at least 4,700 English words, got ${COMMON_WORDS.length}`
    );

    assert.ok(Array.isArray(COMMON_FIRST_NAMES), 'COMMON_FIRST_NAMES should be an array');
    assert.ok(
      COMMON_FIRST_NAMES.length >= 785,
      `Expected at least 785 first names, got ${COMMON_FIRST_NAMES.length}`
    );

    for (const key of ['make', 'makes', 'making', 'made', 'you make', 'make me']) {
      assert.ok(
        Array.isArray(PREDICTION_RULES[key]) && PREDICTION_RULES[key].length >= 8,
        `Expected PREDICTION_RULES['${key}'] chain with >= 8 options`
      );
    }
    assert.ok(
      searchVocabulary('make').some(item => item.text.toLowerCase() === 'make'),
      'searchVocabulary("make") should return "make"'
    );
  });

  it('includes the Iris header icon and subtle watermark in index.html and styles.css', () => {
    assert.match(html, /<svg[^>]*class="iris-brand-icon"/);
    assert.match(html, /<svg[^>]*class="iris-watermark"/);
    assert.match(css, /\.iris-brand-icon\s*\{/);

    const watermarkMatch = css.match(/\.iris-watermark\s*\{([^}]*)\}/);
    assert.ok(watermarkMatch, 'Expected .iris-watermark CSS rule');
    const opacityMatch = watermarkMatch[1].match(/opacity:\s*([0-9.]+)/);
    assert.ok(opacityMatch, 'Expected opacity in .iris-watermark CSS rule');
    assert.ok(Number(opacityMatch[1]) > 0 && Number(opacityMatch[1]) <= 0.15, 'Watermark should stay subtle');
    assert.match(watermarkMatch[1], /pointer-events:\s*none;/);
  });

  it('wires the word-option strip and ◀ / ▶ scroller controls without A–I / J–R / S–Z jumps', () => {
    assert.doesNotMatch(html, /id="search-letter-groups"/);
    assert.doesNotMatch(html, /id="search-letters"/);
    assert.doesNotMatch(html, /class="letter-group-btn"/);
    assert.match(html, /id="search-word-options"/);

    assert.match(html, /id="btn-letters-prev"[^>]*>◀</);
    assert.match(html, /id="btn-letters-next"[^>]*>▶</);

    assert.match(app, /const elBtnLettersPrev = document\.getElementById\('btn-letters-prev'\);/);
    assert.match(app, /const elBtnLettersNext = document\.getElementById\('btn-letters-next'\);/);
    assert.match(app, /function renderSearchWordOptions\(/);
    assert.match(app, /elBtnLettersPrev\?\.addEventListener\('click'/);
    assert.match(app, /elBtnLettersNext\?\.addEventListener\('click'/);
    assert.doesNotMatch(app, /querySelectorAll\('\.letter-group-btn'\)/);
    assert.doesNotMatch(app, /function scrollLetterStripTo\(/);
  });

  it('wires #word-preview-bar select and deselect controls in index.html and app.js', () => {
    assert.match(html, /id="word-preview-bar"/);
    assert.match(html, /id="btn-preview-add"/);
    assert.match(html, /id="btn-preview-clear"/);

    assert.match(app, /const elWordPreviewBar = document\.getElementById\('word-preview-bar'\);/);
    assert.match(app, /const elBtnPreviewAdd = document\.getElementById\('btn-preview-add'\);/);
    assert.match(app, /const elBtnPreviewClear = document\.getElementById\('btn-preview-clear'\);/);
    assert.match(app, /function renderWordPreview\(\)/);
    assert.match(app, /function handleTilePress\(item\)/);
    assert.match(app, /elBtnPreviewAdd\?\.addEventListener\('click'[\s\S]*?selectedPreviewItem/);
    assert.match(app, /elBtnPreviewClear\?\.addEventListener\('click'[\s\S]*?selectedPreviewItem = null;/);
  });

  it('clamps columns to 1–10 in normalizeColsPref, getActiveCols, and settings UI', () => {
    const gridColsSelect = extractBlock(html, 'id="grid-cols-select"', '</select>');
    assert.match(gridColsSelect, /<option value="auto">/);
    for (let c = 1; c <= 10; c++) {
      assert.match(gridColsSelect, new RegExp(`<option value="${c}">`));
    }
    assert.doesNotMatch(gridColsSelect, /<option value="11">/);

    const colHelpers = extractBlock(app, 'function normalizeColsPref(', 'function getGridRows(');
    const sandbox = {
      window: { innerWidth: 1440, innerHeight: 900 },
      prefs: { cols: 'auto', supportLevel: 'full' },
      activeTab: 'starters',
      searchOpen: false,
      searchQuery: '',
      normalizeSupportLevel: (v) => (v === 'essential' || v === 'standard' ? v : 'full'),
      isFilterActive: () => false,
    };
    vm.createContext(sandbox);
    vm.runInContext(colHelpers, sandbox);

    assert.equal(sandbox.normalizeColsPref('auto'), 'auto');
    assert.equal(sandbox.normalizeColsPref(0), 'auto');
    assert.equal(sandbox.normalizeColsPref(-3), 'auto');
    assert.equal(sandbox.normalizeColsPref(11), 'auto');
    assert.equal(sandbox.normalizeColsPref(99), 'auto');
    for (let c = 1; c <= 10; c++) {
      assert.equal(sandbox.normalizeColsPref(c), c);
    }

    sandbox.prefs.cols = 10;
    sandbox.window.innerWidth = 1440;
    assert.equal(sandbox.getActiveCols(), 10);

    sandbox.prefs.cols = 15;
    assert.ok(sandbox.getActiveCols() >= 1 && sandbox.getActiveCols() <= 10);

    sandbox.prefs.cols = 1;
    assert.equal(sandbox.getActiveCols(), 1);

    sandbox.prefs.cols = 10;
    sandbox.window.innerWidth = 390;
    assert.equal(sandbox.getActiveCols(), 4);
  });

  it('defaults prefs.navigationMode to scrolling (not paging) in defaultPrefs and normalizePrefs', () => {
    const defaultPrefsBlock = extractBlock(app, 'const defaultPrefs = {', 'function normalizeCachedNeuralVoices(');
    assert.match(defaultPrefsBlock, /navigationMode:\s*'scrolling'/);
    assert.doesNotMatch(defaultPrefsBlock, /navigationMode:\s*'paging'/);

    const normalizeBlock = extractBlock(app, 'function normalizePrefs(', 'function loadPrefs(');
    const sandbox = {
      defaultPrefs: {
        lang: 'en',
        speakLang: 'same',
        supportLevel: 'standard',
        voiceEngine: 'browser',
        kokoroVoiceId: 'af_heart',
        piperVoiceId: 'en_US-hfc_female-medium',
        cachedNeuralVoices: { kokoro: [], piper: [] },
        cols: 'auto',
        navigationMode: 'scrolling',
        navModeExplicit: false,
        painScaleStyle: 'faces',
        peopleList: [],
        customPeople: [],
        customBoardWords: {},
        pinnedTopics: [],
        customRules: {},
        learnedTransitions: {},
        history: [],
      },
      SUPPORTED_LANGUAGES: [{ code: 'en' }],
      TOPIC_BOARD_IDS: ['sports'],
      resolvePeopleList: () => [],
      normalizeSpeakLang: (v) => v || 'same',
      normalizeSupportLevel: (v) => v || 'standard',
      normalizePainScaleStyle: (v) => (v === 'numbers' ? 'numbers' : 'faces'),
      normalizeEngine: (v) => v || 'browser',
      normalizeCachedNeuralVoices: (v) => v || { kokoro: [], piper: [] },
      normalizeHistoryEntry: (v) => v,
    };
    vm.createContext(sandbox);
    vm.runInContext(normalizeBlock, sandbox);

    assert.equal(sandbox.normalizePrefs(null).navigationMode, 'scrolling');
    assert.equal(sandbox.normalizePrefs({}).navigationMode, 'scrolling');
    assert.equal(sandbox.normalizePrefs({ navigationMode: 'paging' }).navigationMode, 'scrolling');
    assert.equal(
      sandbox.normalizePrefs({ navigationMode: 'paging', navModeExplicit: true }).navigationMode,
      'paging'
    );
  });

  it('bumps sw.js cache past both v1.1.6 (v24) and prior v1.2 (v27) while keeping v1.2 assets', () => {
    const m = sw.match(/const CACHE_NAME = 'momma-voice-v(\d+)';/);
    assert.ok(m, 'Expected numeric momma-voice-vN CACHE_NAME in sw.js');
    assert.ok(Number(m[1]) > 27, `Expected sw.js cache version > 27, got v${m[1]}`);
    assert.match(sw, /'\.\/matrix\.js'/);
    assert.match(sw, /'\.\/search-vocab\.js'/);
  });
});
