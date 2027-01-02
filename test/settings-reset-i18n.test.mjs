import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  EN_UI,
  LANGUAGE_PACKS,
  SUPPORTED_LANGUAGES,
  getUiStrings,
} from '../predictions.js';

const RESET_KEYS = [
  'resetSettings',
  'resetSettingsConfirm',
  'resetSettingsCancel',
  'resetSettingsDone',
  'resetSettingsPrompt',
];

const NATIVE_SCRIPT_REGEX = {
  zh: /[\u4e00-\u9fff]/,
  hi: /[\u0900-\u097f]/,
  ar: /[\u0600-\u06ff]/,
  ja: /[\u3040-\u30ff\u4e00-\u9fff]/,
  ko: /[\uac00-\ud7af]/,
  hy: /[\u0530-\u058f]/,
};

describe('settings reset i18n — English defaults', () => {
  it('defines all reset settings UI strings in EN_UI', () => {
    assert.equal(getUiStrings('en'), EN_UI);
    assert.equal(EN_UI.resetSettings, 'Reset to Defaults');
    assert.equal(EN_UI.resetSettingsConfirm, 'Confirm Reset');
    assert.equal(EN_UI.resetSettingsCancel, 'Cancel');
    assert.ok(EN_UI.resetSettingsDone.trim().length > 0);
    assert.ok(EN_UI.resetSettingsPrompt.trim().length > 0);
  });
});

describe('settings reset i18n — all 12 supported languages', () => {
  it('provides explicit non-empty localized reset strings for every SUPPORTED_LANGUAGES entry', () => {
    assert.equal(SUPPORTED_LANGUAGES.length, 12);

    for (const { code } of SUPPORTED_LANGUAGES) {
      const ui = getUiStrings(code);
      const packUi = code === 'en' ? EN_UI : LANGUAGE_PACKS[code].ui;
      assert.ok(packUi && typeof packUi === 'object', `${code}: missing ui pack`);

      for (const key of RESET_KEYS) {
        assert.equal(typeof packUi[key], 'string', `${code}: missing pack ui.${key}`);
        assert.ok(packUi[key].trim().length > 0, `${code}: blank pack ui.${key}`);
        assert.equal(ui[key], packUi[key], `${code}: getUiStrings().${key} mismatch`);

        if (code !== 'en') {
          assert.notEqual(ui[key], EN_UI[key], `${code}: ui.${key} must be localized, not English`);
        }
        if (NATIVE_SCRIPT_REGEX[code]) {
          assert.match(ui[key], NATIVE_SCRIPT_REGEX[code], `${code}: ui.${key} must use native script`);
        }
      }
    }
  });

  it('falls back to English via getUiStrings when a reset key is missing', () => {
    const esUi = LANGUAGE_PACKS.es.ui;
    const saved = {};
    for (const key of RESET_KEYS) saved[key] = esUi[key];

    try {
      delete esUi.resetSettings;
      delete esUi.resetSettingsConfirm;
      const merged = getUiStrings('es');
      assert.equal(merged.resetSettings, EN_UI.resetSettings);
      assert.equal(merged.resetSettingsConfirm, EN_UI.resetSettingsConfirm);
      assert.equal(merged.resetSettingsCancel, saved.resetSettingsCancel);
      assert.equal(merged.resetSettingsDone, saved.resetSettingsDone);
    } finally {
      Object.assign(esUi, saved);
    }
  });
});
