import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { normalizeKey } from '../predictions.js';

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

function createFakeEl(tag = 'div', id = '') {
  const listeners = new Map();
  return {
    tagName: tag.toUpperCase(),
    id,
    type: '',
    value: '',
    checked: false,
    textContent: '',
    addEventListener(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
    click() {
      for (const fn of (listeners.get('click') || [])) {
        fn({ target: this });
      }
    },
  };
}

function loadAddWordHarness({ initialChecked = true } = {}) {
  const byId = new Map();
  const register = (id, tag = 'div') => {
    const el = createFakeEl(tag, id);
    byId.set(id, el);
    return el;
  };

  const boardSelect = register('custom-word-board', 'select');
  boardSelect.value = 'starters';
  const textInput = register('custom-word-text', 'input');
  const speakInput = register('custom-word-speak', 'input');
  const instantCheck = register('custom-word-instant', 'input');
  instantCheck.type = 'checkbox';
  instantCheck.checked = initialChecked;
  const addBtn = register('btn-add-board-word', 'button');

  const handlerSrc = extractSection(
    appJs,
    "document.getElementById('btn-add-board-word').addEventListener('click',",
    "document.getElementById('voice-select').addEventListener('change',"
  );

  const toasts = [];
  let savePrefsCalls = 0;
  let renderCaregiverCalls = 0;
  let renderAllCalls = 0;

  const sandbox = {
    document: {
      getElementById: (id) => byId.get(id) || null,
    },
    prefs: {
      customBoardWords: {},
    },
    normalizeKey,
    savePrefs() { savePrefsCalls += 1; },
    renderCaregiverLists() { renderCaregiverCalls += 1; },
    renderAll() { renderAllCalls += 1; },
    showToast(msg) { toasts.push(msg); },
  };

  vm.createContext(sandbox);
  vm.runInContext(handlerSrc, sandbox, { filename: 'app.js#btn-add-board-word' });

  return {
    sandbox,
    boardSelect,
    textInput,
    speakInput,
    instantCheck,
    addBtn,
    toasts,
    getCounts: () => ({ savePrefsCalls, renderCaregiverCalls, renderAllCalls }),
  };
}

describe('Settings defaults: Speak immediately on tap', () => {
  it('defaults #custom-word-instant to checked in index.html', () => {
    const match = indexHtml.match(/<input\b[^>]*\bid="custom-word-instant"[^>]*>/);
    assert.ok(match, 'Expected <input id="custom-word-instant"> in index.html');
    assert.match(match[0], /\btype="checkbox"/);
    assert.match(match[0], /\bchecked(?:="checked"|\s|\/?>)/);
  });

  it('keeps instantCheck.checked = true in the #btn-add-board-word handler source', () => {
    const handlerSrc = extractSection(
      appJs,
      "document.getElementById('btn-add-board-word').addEventListener('click',",
      "document.getElementById('voice-select').addEventListener('change',"
    );
    assert.match(handlerSrc, /instantCheck\.checked\s*=\s*true\b/);
    assert.doesNotMatch(handlerSrc, /instantCheck\.checked\s*=\s*false\b/);
  });

  it('does not clear #custom-word-instant in openSettingsModal()', () => {
    const openSettingsSrc = extractSection(
      appJs,
      'function openSettingsModal()',
      'function resetSettingsToDefaults()'
    );
    assert.doesNotMatch(openSettingsSrc, /custom-word-instant/);
    assert.doesNotMatch(openSettingsSrc, /instantCheck\.checked\s*=\s*false\b/);
  });

  it('stores instantSpeak: true and keeps #custom-word-instant checked after adding a custom word', () => {
    const h = loadAddWordHarness({ initialChecked: true });
    h.boardSelect.value = 'starters';
    h.textInput.value = 'Ice cream';
    h.speakInput.value = 'I want ice cream please';

    h.addBtn.click();

    assert.equal(h.instantCheck.checked, true, 'checkbox must stay checked after form reset');
    assert.equal(h.textInput.value, '');
    assert.equal(h.speakInput.value, '');
    assert.deepEqual(
      JSON.parse(JSON.stringify(h.sandbox.prefs.customBoardWords.starters)),
      [
        {
          text: 'Ice cream',
          speakText: 'I want ice cream please',
          instantSpeak: true,
          role: 'custom',
        },
      ]
    );
    assert.deepEqual(h.getCounts(), {
      savePrefsCalls: 1,
      renderCaregiverCalls: 1,
      renderAllCalls: 1,
    });
    assert.deepEqual(h.toasts, ['Added "Ice cream" to this device']);
  });

  it('respects manual uncheck for the submitted word and resets #custom-word-instant back to true', () => {
    const h = loadAddWordHarness({ initialChecked: true });
    h.boardSelect.value = 'food';
    h.textInput.value = 'Soup';
    h.instantCheck.checked = false;

    h.addBtn.click();

    assert.equal(h.sandbox.prefs.customBoardWords.food[0].instantSpeak, false);
    assert.equal(h.instantCheck.checked, true, 'checkbox must reset back to checked (ON)');
  });
});
