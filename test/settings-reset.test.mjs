import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  TOPIC_BOARD_IDS,
  SUPPORTED_LANGUAGES,
  getUiStrings,
  resolvePeopleList,
} from '../predictions.js';
import { DEFAULT_VOICE_ENGINE, normalizeEngine } from '../tts-neural.js';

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
  };
}

function createFakeEl(id = '', tag = 'div') {
  const listeners = new Map();
  const attrs = new Map();
  return {
    id,
    tagName: tag.toUpperCase(),
    value: '',
    textContent: '',
    checked: false,
    hidden: false,
    disabled: false,
    children: [],
    classList: createClassList(),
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
    closest() { return null; },
    querySelector() { return null; },
    addEventListener(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
    click() {
      for (const fn of (listeners.get('click') || [])) {
        fn({ target: this, preventDefault() {} });
      }
    },
  };
}

function createLocalStorageStub(seed = {}) {
  const store = new Map(Object.entries(seed));
  const writes = [];
  return {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) {
      const str = String(v);
      store.set(k, str);
      writes.push({ key: k, value: str });
    },
    removeItem(k) { store.delete(k); },
    _writes: writes,
  };
}

function loadResetHarness(initialRawPrefs, { uiStringsOverride = null } = {}) {
  const els = new Map();
  const reg = (id, tag = 'div') => {
    const el = createFakeEl(id, tag);
    els.set(id, el);
    return el;
  };

  reg('modal-settings');
  reg('settings-reset-section');
  reg('settings-reset-btn', 'button');
  const confirmRow = reg('settings-reset-confirm-row');
  confirmRow.hidden = true;
  reg('settings-reset-prompt', 'span');
  reg('settings-reset-confirm', 'button');
  reg('settings-reset-cancel', 'button');

  const instantCheck = reg('custom-word-instant', 'input');
  instantCheck.checked = false;

  reg('rate-slider', 'input');
  reg('rate-value', 'strong');
  reg('volume-slider', 'input');
  reg('volume-value', 'strong');
  reg('toggle-speak-tap', 'input');
  reg('nav-mode-select', 'select');
  reg('pain-scale-style-select', 'select');
  reg('grid-cols-select', 'select');
  reg('language-select', 'select');
  reg('speak-language-select', 'select');
  reg('pinned-topics-count', 'span');
  for (const topicId of TOPIC_BOARD_IDS) {
    reg(`pin-topic-${topicId}`, 'input');
  }
  for (const lvl of ['essential', 'standard', 'full']) {
    reg(`support-level-${lvl}`, 'input');
  }

  const body = createFakeEl('body', 'body');
  if (initialRawPrefs?.theme === 'night') body.classList.add('theme-night');

  const STORAGE_KEY = 'momma-voice-state-v2';
  const localStorage = createLocalStorageStub({
    [STORAGE_KEY]: JSON.stringify(initialRawPrefs),
  });

  const calls = {
    renderAll: 0,
    renderSupportLevelSettings: 0,
    renderPinnedTopicsSettings: 0,
    renderLanguageSelect: 0,
    renderSpeakLanguageSelect: 0,
    renderVoiceSelect: 0,
    renderNeuralVoiceUI: 0,
    renderCaregiverLists: 0,
    updateGridColsNote: 0,
    resetToFirstPage: 0,
    setVolume: [],
    toasts: [],
  };

  const document = {
    body,
    getElementById(id) { return els.get(id) || null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement(tag) { return createFakeEl('', tag); },
  };

  const defaultPrefsSrc = extractSection(appJs, 'const defaultPrefs = {', 'function normalizeCachedNeuralVoices(');
  const helpersSrc = extractSection(appJs, 'function normalizeCachedNeuralVoices(', 'function normalizeSupportLevel(');
  const normSupportSrc = extractSection(appJs, 'function normalizeSupportLevel(', 'function loadPrefs(');
  const loadPrefsSrc = extractSection(appJs, 'function loadPrefs()', 'let prefs = loadPrefs();');
  const savePrefsSrc = extractSection(appJs, 'function savePrefs()', 'function clampVolume(');
  const clampVolumeSrc = extractSection(appJs, 'function clampVolume(', 'function getTokenTexts(');
  const colsSrc = extractSection(appJs, 'function normalizeColsPref(value)', 'function getViewportWidth()');
  const closeModalSrc = extractSection(appJs, 'function closeModal(id)', 'function updateVolumeUI(');
  const openModalSrc = extractSection(appJs, 'function openModal(id)', 'function closeModal(id)');
  const updateVolumeSrc = extractSection(appJs, 'function updateVolumeUI(vol)', 'function renderLanguageSelect()');
  const openSettingsSrc = extractSection(appJs, 'function openSettingsModal()', '// ── Event Wiring');
  const wireResetSrc = extractSection(
    appJs,
    "const elSettingsResetBtn = document.getElementById('settings-reset-btn');",
    "document.getElementById('btn-add-rule')"
  );

  const sandbox = {
    STORAGE_KEY,
    DEFAULT_VOICE_ENGINE,
    TOPIC_BOARD_IDS,
    SUPPORTED_LANGUAGES,
    normalizeEngine,
    resolvePeopleList,
    getUiStrings: uiStringsOverride || getUiStrings,
    document,
    localStorage,
    neuralTTS: {
      setVolume(v) { calls.setVolume.push(v); },
    },
    renderAll() {
      calls.renderAll += 1;
      body.classList.toggle('theme-night', sandbox.getPrefs().theme === 'night');
    },
    renderSupportLevelSettings() {
      calls.renderSupportLevelSettings += 1;
      const current = sandbox.getPrefs().supportLevel;
      for (const lvl of ['essential', 'standard', 'full']) {
        els.get(`support-level-${lvl}`).checked = lvl === current;
      }
    },
    renderPinnedTopicsSettings() {
      calls.renderPinnedTopicsSettings += 1;
      const pinned = new Set(sandbox.getPrefs().pinnedTopics || []);
      for (const topicId of TOPIC_BOARD_IDS) {
        els.get(`pin-topic-${topicId}`).checked = pinned.has(topicId);
      }
      els.get('pinned-topics-count').textContent = `${pinned.size} pinned`;
    },
    renderLanguageSelect() { calls.renderLanguageSelect += 1; },
    renderSpeakLanguageSelect() { calls.renderSpeakLanguageSelect += 1; },
    renderVoiceSelect() { calls.renderVoiceSelect += 1; },
    renderNeuralVoiceUI() { calls.renderNeuralVoiceUI += 1; },
    renderCaregiverLists() { calls.renderCaregiverLists += 1; },
    updateGridColsNote() { calls.updateGridColsNote += 1; },
    resetToFirstPage() { calls.resetToFirstPage += 1; },
    showToast(msg) { calls.toasts.push(msg); },
    console,
  };

  vm.createContext(sandbox);
  const script = `
    ${defaultPrefsSrc}
    ${helpersSrc}
    ${normSupportSrc}
    ${loadPrefsSrc}
    let prefs = loadPrefs();
    let editingPersonIndex = -1;
    let confirmingResetPeople = false;
    let confirmingResetSettings = false;
    let painSelectedLevel = null;
    let painReturnFocusEl = null;
    ${savePrefsSrc}
    ${clampVolumeSrc}
    ${colsSrc}
    ${openModalSrc}
    ${closeModalSrc}
    ${updateVolumeSrc}
    ${openSettingsSrc}
    ${wireResetSrc}
    function getPrefs() { return prefs; }
    function getConfirmingResetSettings() { return confirmingResetSettings; }
    this.getPrefs = getPrefs;
    this.getConfirmingResetSettings = getConfirmingResetSettings;
    this.normalizePrefs = normalizePrefs;
    this.defaultPrefs = defaultPrefs;
    this.openSettingsModal = openSettingsModal;
    this.closeModal = closeModal;
    this.renderSettingsResetRow = renderSettingsResetRow;
    this.resetSettingsToDefaults = resetSettingsToDefaults;
  `;
  vm.runInContext(script, sandbox, { filename: 'app-settings-reset-harness.js' });

  return {
    STORAGE_KEY,
    els,
    body,
    localStorage,
    calls,
    sandbox,
  };
}

const CUSTOMIZED_PREFS = {
  lang: 'es',
  speakLang: 'fr',
  supportLevel: 'full',
  speakOnTap: false,
  rate: 1.16,
  volume: 0.4,
  voiceName: 'Enhanced Voice',
  voiceEngine: 'kokoro',
  kokoroVoiceId: 'am_adam',
  piperVoiceId: 'es_ES-davefx-medium',
  cachedNeuralVoices: {
    kokoro: ['af_heart', 'am_adam'],
    piper: ['es_ES-davefx-medium'],
  },
  theme: 'night',
  cols: 6,
  navigationMode: 'paging',
  painScaleStyle: 'numbers',
  navModeExplicit: true,
  peopleList: ['Rosa', 'Devon', 'Nurse Kim'],
  customPeople: [],
  customBoardWords: {
    starters: [{ text: 'Ginger ale', speakText: 'I want ginger ale', instantSpeak: true }],
  },
  pinnedTopics: ['sports', 'food'],
  customRules: { watch: ['Lakers', 'Jeopardy'] },
  learnedTransitions: { water: { cold: 3 } },
  history: [{ text: 'I need water', at: 1700000000000, lang: 'en' }],
  // Stale override keys that must be dropped on reset
  staleOverride: 'should-be-removed',
  legacyGridMode: 'compact',
};

describe('Settings Reset to Defaults UI & styling', () => {
  it('places #settings-reset-btn and hidden #settings-reset-confirm-row at bottom of #modal-settings before .settings-about', () => {
    const modal = extractSection(indexHtml, 'id="modal-settings"', 'id="modal-quick-people"');
    const body = extractSection(modal, '<div class="modal-body">', '<footer class="settings-about">');
    const exportIdx = body.indexOf('id="btn-export-json"');
    const resetBtnIdx = body.indexOf('id="settings-reset-btn"');
    const confirmRowIdx = body.indexOf('id="settings-reset-confirm-row"');
    const confirmBtnIdx = body.indexOf('id="settings-reset-confirm"');
    const cancelBtnIdx = body.indexOf('id="settings-reset-cancel"');

    assert.notEqual(exportIdx, -1, 'Expected Export Backup button');
    assert.ok(resetBtnIdx > exportIdx, 'Reset button must appear after Export/Import Backup row');
    assert.ok(confirmRowIdx > resetBtnIdx, 'Confirm row must follow Reset button');
    assert.ok(confirmBtnIdx > confirmRowIdx, 'Confirm button must be inside confirm row');
    assert.ok(cancelBtnIdx > confirmRowIdx, 'Cancel button must be inside confirm row');
    assert.match(body, /id="settings-reset-btn"[^>]*class="[^"]*qp-btn qp-reset-btn[^"]*"|class="[^"]*qp-btn qp-reset-btn[^"]*"[^>]*id="settings-reset-btn"/);
    assert.match(body, /id="settings-reset-confirm-row"[^>]*\bhidden\b/);
    assert.match(body, /id="settings-reset-confirm"[^>]*>Confirm Reset</);
    assert.match(body, /id="settings-reset-cancel"[^>]*>Cancel</);
  });

  it('enforces >=48x48 CSS px touch targets for all three settings reset buttons', () => {
    const qpBtnRule = stylesCss.match(/\.qp-btn\s*\{([^}]*)\}/);
    assert.ok(qpBtnRule, 'Expected .qp-btn rule');
    assert.match(qpBtnRule[1], /min-height:\s*(?:4[89]|[5-9]\d)px/);
    assert.match(qpBtnRule[1], /min-width:\s*(?:4[89]|[5-9]\d)px/);

    const settingsResetRule = stylesCss.match(/#settings-reset-btn,\s*#settings-reset-confirm,\s*#settings-reset-cancel\s*\{([^}]*)\}/);
    assert.ok(settingsResetRule, 'Expected explicit size guard for settings reset buttons');
    assert.match(settingsResetRule[1], /min-height:\s*(?:4[89]|[5-9]\d)px/);
    assert.match(settingsResetRule[1], /min-width:\s*(?:4[89]|[5-9]\d)px/);
  });
});

function plain(obj) {
  return JSON.parse(JSON.stringify(obj));
}

describe('Settings Reset to Defaults behavior (two-step confirmation & persistence)', () => {
  it('first click shows inline confirmation row without changing prefs or localStorage', () => {
    const h = loadResetHarness(CUSTOMIZED_PREFS);
    const before = plain(h.sandbox.getPrefs());
    const writesBefore = h.localStorage._writes.length;

    assert.equal(before.lang, 'es');
    assert.equal(before.theme, 'night');

    h.els.get('settings-reset-btn').click();

    assert.equal(h.sandbox.getConfirmingResetSettings(), true);
    assert.equal(h.els.get('settings-reset-btn').hidden, true);
    assert.equal(h.els.get('settings-reset-confirm-row').hidden, false);
    assert.deepEqual(plain(h.sandbox.getPrefs()), before);
    assert.equal(h.localStorage._writes.length, writesBefore);
  });

  it('Cancel hides inline confirmation row and leaves prefs deep-equal to before', () => {
    const h = loadResetHarness(CUSTOMIZED_PREFS);
    const before = plain(h.sandbox.getPrefs());
    const writesBefore = h.localStorage._writes.length;

    h.els.get('settings-reset-btn').click();
    h.els.get('settings-reset-cancel').click();

    assert.equal(h.sandbox.getConfirmingResetSettings(), false);
    assert.equal(h.els.get('settings-reset-btn').hidden, false);
    assert.equal(h.els.get('settings-reset-confirm-row').hidden, true);
    assert.deepEqual(plain(h.sandbox.getPrefs()), before);
    assert.equal(h.localStorage._writes.length, writesBefore);
    assert.equal(h.body.classList.contains('theme-night'), true);
    assert.equal(h.els.get('custom-word-instant').checked, false);
  });

  it('Confirm Reset restores defaults, drops stale keys, preserves user data, updates live UI, and persists across F5 reload', () => {
    const h = loadResetHarness(CUSTOMIZED_PREFS);
    const expectedHistory = plain(h.sandbox.getPrefs().history);
    assert.equal(expectedHistory.length, 1);
    h.sandbox.openSettingsModal();
    assert.equal(h.els.get('settings-reset-confirm-row').hidden, true);

    h.els.get('settings-reset-btn').click();
    assert.equal(h.els.get('settings-reset-confirm-row').hidden, false);
    h.els.get('settings-reset-confirm').click();

    const after = plain(h.sandbox.getPrefs());
    // Defaults restored
    assert.equal(after.supportLevel, 'standard');
    assert.equal(after.speakOnTap, true);
    assert.equal(after.rate, 0.92);
    assert.equal(after.volume, 1.0);
    assert.equal(after.navigationMode, 'scrolling');
    assert.equal(after.painScaleStyle, 'faces');
    assert.equal(after.navModeExplicit, false);
    assert.equal(after.cols, 'auto');
    assert.equal(after.lang, 'en');
    assert.equal(after.speakLang, 'same');
    assert.equal(after.theme, 'classic');
    assert.deepEqual([...after.pinnedTopics], []);

    // Stale override keys dropped
    assert.equal('staleOverride' in after, false);
    assert.equal('legacyGridMode' in after, false);

    // User-authored data & voice caches preserved
    assert.deepEqual(after.customBoardWords, CUSTOMIZED_PREFS.customBoardWords);
    assert.deepEqual(after.peopleList, CUSTOMIZED_PREFS.peopleList);
    assert.deepEqual(after.customRules, CUSTOMIZED_PREFS.customRules);
    assert.deepEqual(after.learnedTransitions, CUSTOMIZED_PREFS.learnedTransitions);
    assert.deepEqual(after.history, expectedHistory);
    assert.deepEqual(after.cachedNeuralVoices, CUSTOMIZED_PREFS.cachedNeuralVoices);
    assert.equal(after.voiceName, CUSTOMIZED_PREFS.voiceName);
    assert.equal(after.voiceEngine, CUSTOMIZED_PREFS.voiceEngine);
    assert.equal(after.kokoroVoiceId, CUSTOMIZED_PREFS.kokoroVoiceId);
    assert.equal(after.piperVoiceId, CUSTOMIZED_PREFS.piperVoiceId);

    // #custom-word-instant set checked and night class cleared
    assert.equal(h.els.get('custom-word-instant').checked, true);
    assert.equal(h.body.classList.contains('theme-night'), false);

    // Controls synced live
    assert.equal(h.els.get('rate-slider').value, '0.92');
    assert.equal(h.els.get('rate-value').textContent, '0.92×');
    assert.equal(h.els.get('volume-slider').value, '1');
    assert.equal(h.els.get('volume-value').textContent, '100%');
    assert.equal(h.els.get('toggle-speak-tap').checked, true);
    assert.equal(h.els.get('nav-mode-select').value, 'scrolling');
    assert.equal(h.els.get('pain-scale-style-select').value, 'faces');
    assert.equal(h.els.get('grid-cols-select').value, 'auto');
    assert.equal(h.els.get('support-level-standard').checked, true);
    assert.equal(h.els.get('support-level-full').checked, false);
    assert.equal(h.els.get('pin-topic-sports').checked, false);
    assert.equal(h.els.get('pin-topic-food').checked, false);

    // Confirm row closed again
    assert.equal(h.sandbox.getConfirmingResetSettings(), false);
    assert.equal(h.els.get('settings-reset-btn').hidden, false);
    assert.equal(h.els.get('settings-reset-confirm-row').hidden, true);

    // Lifecycle hooks & toast called
    assert.ok(h.calls.renderAll >= 1);
    assert.ok(h.calls.renderSupportLevelSettings >= 1);
    assert.ok(h.calls.renderPinnedTopicsSettings >= 1);
    assert.equal(h.calls.resetToFirstPage, 1);
    assert.deepEqual(h.calls.setVolume, [1]);
    assert.equal(h.calls.toasts.length, 1);

    // Persisted under STORAGE_KEY & survives F5 reload via normalizePrefs
    const savedRaw = h.localStorage.getItem(h.STORAGE_KEY);
    assert.ok(savedRaw, 'Expected settings saved under STORAGE_KEY');
    const savedParsed = JSON.parse(savedRaw);
    assert.equal('staleOverride' in savedParsed, false);
    assert.equal('legacyGridMode' in savedParsed, false);
    assert.equal(savedParsed.supportLevel, 'standard');
    assert.equal(savedParsed.rate, 0.92);
    assert.equal(savedParsed.volume, 1);
    assert.equal(savedParsed.theme, 'classic');
    assert.deepEqual(savedParsed.pinnedTopics, []);

    const reloaded = plain(h.sandbox.normalizePrefs(JSON.parse(savedRaw)));
    assert.equal(reloaded.supportLevel, 'standard');
    assert.equal(reloaded.speakOnTap, true);
    assert.equal(reloaded.rate, 0.92);
    assert.equal(reloaded.volume, 1);
    assert.equal(reloaded.navigationMode, 'scrolling');
    assert.equal(reloaded.navModeExplicit, false);
    assert.equal(reloaded.cols, 'auto');
    assert.equal(reloaded.lang, 'en');
    assert.equal(reloaded.speakLang, 'same');
    assert.equal(reloaded.theme, 'classic');
    assert.deepEqual([...reloaded.pinnedTopics], []);
    assert.deepEqual(reloaded.customBoardWords, CUSTOMIZED_PREFS.customBoardWords);
    assert.deepEqual(reloaded.peopleList, CUSTOMIZED_PREFS.peopleList);
    assert.deepEqual(reloaded.history, expectedHistory);
    assert.equal('staleOverride' in reloaded, false);
  });

  it('closes confirm row when closing modal-settings', () => {
    const h = loadResetHarness(CUSTOMIZED_PREFS);
    h.els.get('settings-reset-btn').click();
    assert.equal(h.sandbox.getConfirmingResetSettings(), true);

    h.sandbox.closeModal('modal-settings');
    assert.equal(h.sandbox.getConfirmingResetSettings(), false);
    assert.equal(h.els.get('settings-reset-btn').hidden, false);
    assert.equal(h.els.get('settings-reset-confirm-row').hidden, true);
  });

  it('uses localized UI strings from getUiStrings() when provided, with English fallbacks', () => {
    const customUi = () => ({
      resetSettings: 'Restablecer',
      resetSettingsConfirm: 'Confirmar',
      resetSettingsCancel: 'Cancelar',
      resetSettingsPrompt: '¿Restablecer?',
      resetSettingsDone: 'Ajustes restablecidos',
    });
    const h = loadResetHarness(CUSTOMIZED_PREFS, { uiStringsOverride: customUi });
    h.sandbox.renderSettingsResetRow();

    assert.equal(h.els.get('settings-reset-btn').textContent, 'Restablecer');
    assert.equal(h.els.get('settings-reset-confirm').textContent, 'Confirmar');
    assert.equal(h.els.get('settings-reset-cancel').textContent, 'Cancelar');
    assert.equal(h.els.get('settings-reset-prompt').textContent, '¿Restablecer?');

    h.els.get('settings-reset-btn').click();
    h.els.get('settings-reset-confirm').click();
    assert.equal(h.calls.toasts.at(-1), 'Ajustes restablecidos');
  });

  it('includes painScaleStyle in JSON backup export, restores numbers, defaults missing/invalid to faces, and syncs #pain-scale-style-select', async () => {
    const h = loadResetHarness({ ...CUSTOMIZED_PREFS, painScaleStyle: 'numbers' });
    const exportBtn = createFakeEl('btn-export-json', 'button');
    const importInput = createFakeEl('import-json-input', 'input');
    const painStyleSelect = h.els.get('pain-scale-style-select');
    painStyleSelect.value = 'faces';
    h.els.set('btn-export-json', exportBtn);
    h.els.set('import-json-input', importInput);

    let lastDownloadedText = '';
    const anchorEl = {
      href: '',
      download: '',
      click() {},
    };
    const origCreateElement = h.sandbox.document.createElement.bind(h.sandbox.document);
    h.sandbox.document.createElement = (tag) => (tag === 'a' ? anchorEl : origCreateElement(tag));

    const importListeners = [];
    const origAdd = importInput.addEventListener.bind(importInput);
    importInput.addEventListener = (type, fn) => {
      if (type === 'change') importListeners.push(fn);
      origAdd(type, fn);
    };

    let renderPainCalls = 0;
    let lastRenderedPainStyle = null;
    h.sandbox.Blob = class FakeBlob {
      constructor(parts) {
        lastDownloadedText = parts.join('');
      }
    };
    h.sandbox.URL = {
      createObjectURL: () => 'blob:mock-backup',
      revokeObjectURL: () => {},
    };
    h.sandbox.lastDownloadError = '';
    h.sandbox.renderQuickPeopleModal = () => {};
    h.sandbox.maybePrecacheUrgentPhrases = () => {};
    h.sandbox.renderAll = () => {
      h.calls.renderAll += 1;
      renderPainCalls += 1;
      lastRenderedPainStyle = h.sandbox.getPrefs().painScaleStyle;
    };

    const exportImportSrc = extractSection(
      appJs,
      "document.getElementById('btn-export-json').addEventListener('click',",
      "document.querySelectorAll('[data-close-modal]').forEach"
    );
    vm.runInContext(exportImportSrc, h.sandbox);

    // 1. Export includes painScaleStyle
    exportBtn.click();
    assert.ok(lastDownloadedText.length > 0, 'Expected exported JSON payload');
    const exported = JSON.parse(lastDownloadedText);
    assert.equal(exported.painScaleStyle, 'numbers');

    const runImport = async (payload) => {
      assert.equal(importListeners.length, 1);
      await importListeners[0]({
        target: {
          files: [{ text: async () => JSON.stringify(payload) }],
        },
      });
    };

    // 2. Import restores 'numbers', persists, updates #pain-scale-style-select, and re-renders
    await runImport({ ...exported, painScaleStyle: 'numbers' });
    assert.equal(h.sandbox.getPrefs().painScaleStyle, 'numbers');
    assert.equal(painStyleSelect.value, 'numbers');
    assert.equal(lastRenderedPainStyle, 'numbers');
    assert.ok(renderPainCalls >= 1);
    assert.equal(JSON.parse(h.localStorage.getItem(h.STORAGE_KEY)).painScaleStyle, 'numbers');

    // 3. Import with missing painScaleStyle defaults to 'faces' and syncs select
    const withoutStyle = { ...exported };
    delete withoutStyle.painScaleStyle;
    await runImport(withoutStyle);
    assert.equal(h.sandbox.getPrefs().painScaleStyle, 'faces');
    assert.equal(painStyleSelect.value, 'faces');
    assert.equal(lastRenderedPainStyle, 'faces');
    assert.equal(JSON.parse(h.localStorage.getItem(h.STORAGE_KEY)).painScaleStyle, 'faces');

    // 4. Import with invalid painScaleStyle defaults to 'faces' and syncs select
    await runImport({ ...exported, painScaleStyle: 'both' });
    assert.equal(h.sandbox.getPrefs().painScaleStyle, 'faces');
    assert.equal(painStyleSelect.value, 'faces');
    assert.equal(lastRenderedPainStyle, 'faces');
    assert.equal(JSON.parse(h.localStorage.getItem(h.STORAGE_KEY)).painScaleStyle, 'faces');
  });
});
