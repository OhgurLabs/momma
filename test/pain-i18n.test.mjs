import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_STARTERS,
  EN_UI,
  LANGUAGE_PACKS,
  SUPPORTED_LANGUAGES,
  getUiStrings,
} from '../predictions.js';
import {
  PAIN_LEVELS,
  PAIN_FACE_MAP,
  getPainSeverity,
  resolveFaceToLevel,
  formatPainSentence,
} from '../pain-scale.js';
import { PAIN_FACE_CAPTIONS } from '../pain-faces.js';

const REQUIRED_STRING_KEYS = [
  'buttonLabel',
  'buttonAria',
  'title',
  'instructions',
  'noSelection',
  'facesGroupLabel',
  'numbersGroupLabel',
  'sentenceTemplate',
  'spokenTemplate',
  'ariaTemplate',
  'faceAriaTemplate',
  'repeat',
  'change',
  'close',
  'disclaimer',
];

const SEVERITY_BANDS = ['none', 'mild', 'moderate', 'severe'];
const FACE_IDS = Object.keys(PAIN_FACE_MAP);

const EXCLUDED_SCALE_PATTERN = /wong|baker|fps-r|faces pain scale|flacc/i;
const MOOD_WORDING_PATTERN = /\b(?:happy|happier|happiest|sad|sadder|saddest|smile|smiling|frown|frowning|cheerful|joy|joyful|unhappy|cry|crying)\b/i;

const NATIVE_SCRIPT_REGEX = {
  zh: /[\u4e00-\u9fff]/,
  hi: /[\u0900-\u097f]/,
  ar: /[\u0600-\u06ff]/,
  ja: /[\u3040-\u30ff\u4e00-\u9fff]/,
  ko: /[\uac00-\ud7af]/,
  hy: /[\u0530-\u058f]/,
};

function interpolate(template, values) {
  let out = template;
  for (const [k, v] of Object.entries(values)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

describe('pain-screen i18n — English defaults', () => {
  it('defines a complete EN_UI.pain block aligned with pain-scale.js and pain-faces.js', () => {
    assert.equal(getUiStrings('en'), EN_UI);
    assert.ok(EN_UI.pain && typeof EN_UI.pain === 'object', 'EN_UI.pain must exist');

    for (const key of REQUIRED_STRING_KEYS) {
      assert.equal(typeof EN_UI.pain[key], 'string', `EN_UI.pain.${key} must be a string`);
      assert.ok(EN_UI.pain[key].trim().length > 0, `EN_UI.pain.${key} must be non-empty`);
    }

    assert.equal(EN_UI.pain.buttonLabel, 'Pain level');
    assert.equal(EN_UI.pain.sentenceTemplate, 'My pain is {n} out of 10.');
    assert.equal(EN_UI.pain.close, EN_UI.close);

    for (const band of SEVERITY_BANDS) {
      assert.equal(typeof EN_UI.pain.severityLabels[band], 'string');
      assert.ok(EN_UI.pain.severityLabels[band].trim().length > 0);
    }

    for (const faceId of FACE_IDS) {
      assert.equal(EN_UI.pain.faceCaptions[faceId], PAIN_FACE_CAPTIONS[faceId]);
    }

    for (const n of PAIN_LEVELS) {
      assert.equal(formatPainSentence(n, EN_UI), formatPainSentence(n));
    }
  });
});

describe('pain-screen i18n — all supported languages', () => {
  it('provides localized pain strings, valid templates, and complete 0–10 sentences for every language', () => {
    assert.equal(SUPPORTED_LANGUAGES.length, 12);

    for (const { code } of SUPPORTED_LANGUAGES) {
      const ui = getUiStrings(code);
      assert.ok(ui.pain && typeof ui.pain === 'object', `${code}: missing ui.pain`);

      const packPain = code === 'en' ? EN_UI.pain : LANGUAGE_PACKS[code].ui?.pain;
      assert.ok(packPain && typeof packPain === 'object', `${code}: pack missing explicit ui.pain`);

      for (const key of REQUIRED_STRING_KEYS) {
        assert.equal(typeof packPain[key], 'string', `${code}: missing pack ui.pain.${key}`);
        assert.ok(packPain[key].trim().length > 0, `${code}: blank pack ui.pain.${key}`);
        assert.equal(ui.pain[key], packPain[key], `${code}: getUiStrings pain.${key} mismatch`);
        assert.doesNotMatch(ui.pain[key], EXCLUDED_SCALE_PATTERN, `${code}: excluded scale name in ${key}`);
        assert.doesNotMatch(ui.pain[key], MOOD_WORDING_PATTERN, `${code}: mood wording in ${key}`);
      }

      if (code !== 'en') {
        for (const key of ['buttonLabel', 'title', 'sentenceTemplate', 'spokenTemplate', 'repeat', 'change', 'close']) {
          assert.notEqual(ui.pain[key], EN_UI.pain[key], `${code}: ui.pain.${key} fell back to English`);
        }
      }

      const starters = code === 'en' ? DEFAULT_STARTERS : LANGUAGE_PACKS[code].starters;
      const urgentPainTile = starters.find((item) => item.conceptId === 'urgent.pain');
      assert.ok(urgentPainTile, `${code}: missing urgent.pain starter tile`);
      assert.notEqual(
        ui.pain.buttonLabel.trim().toLowerCase(),
        urgentPainTile.text.trim().toLowerCase(),
        `${code}: ui.pain.buttonLabel must be distinct from urgent.pain Home tile label`
      );
      assert.equal(urgentPainTile.instantSpeak, true, `${code}: urgent.pain must remain instant-speak`);

      assert.equal(ui.pain.close, ui.close, `${code}: pain.close should match ui.close`);
      assert.ok(ui.pain.sentenceTemplate.includes('{n}'), `${code}: sentenceTemplate must include {n}`);
      assert.ok(ui.pain.spokenTemplate.includes('{n}'), `${code}: spokenTemplate must include {n}`);
      assert.ok(ui.pain.spokenTemplate.includes('{severity}'), `${code}: spokenTemplate must include {severity}`);
      assert.ok(ui.pain.ariaTemplate.includes('{n}'), `${code}: ariaTemplate must include {n}`);
      assert.ok(ui.pain.ariaTemplate.includes('{severity}'), `${code}: ariaTemplate must include {severity}`);
      assert.ok(ui.pain.faceAriaTemplate.includes('{caption}'), `${code}: faceAriaTemplate must include {caption}`);
      assert.ok(ui.pain.faceAriaTemplate.includes('{n}'), `${code}: faceAriaTemplate must include {n}`);
      assert.ok(ui.pain.faceAriaTemplate.includes('{severity}'), `${code}: faceAriaTemplate must include {severity}`);

      for (const band of SEVERITY_BANDS) {
        const label = packPain.severityLabels?.[band];
        assert.equal(typeof label, 'string', `${code}: missing severityLabels.${band}`);
        assert.ok(label.trim().length > 0, `${code}: blank severityLabels.${band}`);
        assert.equal(ui.pain.severityLabels[band], label);
        assert.doesNotMatch(label, EXCLUDED_SCALE_PATTERN, `${code}: excluded scale name in severityLabels.${band}`);
        assert.doesNotMatch(ui.pain.severityLabels[band], EXCLUDED_SCALE_PATTERN, `${code}: excluded scale name in merged severityLabels.${band}`);
        assert.doesNotMatch(label, MOOD_WORDING_PATTERN, `${code}: mood wording in severityLabels.${band}`);
        if (code !== 'en') {
          assert.notEqual(label, EN_UI.pain.severityLabels[band], `${code}: severityLabels.${band} fell back to English`);
        }
      }

      for (const faceId of FACE_IDS) {
        const caption = packPain.faceCaptions?.[faceId];
        assert.equal(typeof caption, 'string', `${code}: missing faceCaptions.${faceId}`);
        assert.ok(caption.trim().length > 0, `${code}: blank faceCaptions.${faceId}`);
        assert.equal(ui.pain.faceCaptions[faceId], caption);
        assert.doesNotMatch(caption, EXCLUDED_SCALE_PATTERN, `${code}: excluded scale name in faceCaptions.${faceId}`);
        assert.doesNotMatch(ui.pain.faceCaptions[faceId], EXCLUDED_SCALE_PATTERN, `${code}: excluded scale name in merged faceCaptions.${faceId}`);
        assert.doesNotMatch(caption, MOOD_WORDING_PATTERN, `${code}: mood wording in faceCaptions.${faceId}`);
        if (code !== 'en') {
          assert.notEqual(caption, EN_UI.pain.faceCaptions[faceId], `${code}: faceCaptions.${faceId} fell back to English`);
        }

        const level = resolveFaceToLevel(faceId);
        const band = getPainSeverity(level);
        const severity = ui.pain.severityLabels[band];
        const faceAria = interpolate(ui.pain.faceAriaTemplate, { caption, n: level, severity });
        assert.ok(faceAria.includes(caption), `${code}: face aria missing caption for ${faceId}`);
        assert.ok(faceAria.includes(String(level)), `${code}: face aria missing level for ${faceId}`);
        assert.ok(faceAria.includes(severity), `${code}: face aria missing severity for ${faceId}`);
        assert.doesNotMatch(faceAria, /\{[a-z]+\}/i, `${code}: unresolved placeholder in faceAria for ${faceId}`);
      }

      if (NATIVE_SCRIPT_REGEX[code]) {
        assert.match(ui.pain.buttonLabel, NATIVE_SCRIPT_REGEX[code], `${code}: buttonLabel must use native script`);
        assert.match(ui.pain.sentenceTemplate, NATIVE_SCRIPT_REGEX[code], `${code}: sentenceTemplate must use native script`);
        assert.match(ui.pain.severityLabels.severe, NATIVE_SCRIPT_REGEX[code], `${code}: severityLabels.severe must use native script`);
      }

      for (const n of PAIN_LEVELS) {
        const band = getPainSeverity(n);
        const severity = ui.pain.severityLabels[band];

        const sentence = formatPainSentence(n, ui);
        assert.ok(sentence.trim().length > 0, `${code}: empty sentence for ${n}`);
        assert.ok(sentence.includes(String(n)), `${code}: sentence missing ${n}: ${sentence}`);
        assert.ok(sentence.includes(severity), `${code}: sentence missing severity "${severity}": ${sentence}`);
        assert.ok(!sentence.includes('{n}'), `${code}: raw {n} in sentence for ${n}`);
        assert.ok(!sentence.includes('{severity}'), `${code}: raw {severity} in sentence for ${n}`);

        const spoken = interpolate(ui.pain.spokenTemplate, { n, severity });
        assert.ok(spoken.includes(String(n)), `${code}: spoken missing ${n}`);
        assert.ok(spoken.includes(severity), `${code}: spoken missing severity "${severity}"`);
        assert.doesNotMatch(spoken, /\{[a-z]+\}/i, `${code}: unresolved placeholder in spoken for ${n}`);

        const aria = interpolate(ui.pain.ariaTemplate, { n, severity });
        assert.ok(aria.includes(String(n)), `${code}: aria missing ${n}`);
        assert.ok(aria.includes(severity), `${code}: aria missing severity "${severity}"`);
        assert.doesNotMatch(aria, /\{[a-z]+\}/i, `${code}: unresolved placeholder in aria for ${n}`);
      }
    }
  });
});

describe('pain-screen i18n — English fallback via getUiStrings', () => {
  it('falls back to English for deleted or blank top-level, severity, and face caption keys', () => {
    const esUi = LANGUAGE_PACKS.es.ui;
    const originalPain = esUi.pain;
    const originalButtonLabel = originalPain.buttonLabel;
    const originalSentence = originalPain.sentenceTemplate;
    const originalMild = originalPain.severityLabels.mild;
    const originalFace3 = originalPain.faceCaptions.face3;

    try {
      // Delete top-level, severity, and face caption keys and blank one key.
      delete originalPain.buttonLabel;
      originalPain.sentenceTemplate = '   ';
      delete originalPain.severityLabels.mild;
      delete originalPain.faceCaptions.face3;

      const merged = getUiStrings('es');
      assert.equal(merged.pain.buttonLabel, EN_UI.pain.buttonLabel);
      assert.equal(merged.pain.sentenceTemplate, EN_UI.pain.sentenceTemplate);
      assert.equal(merged.pain.severityLabels.mild, EN_UI.pain.severityLabels.mild);
      assert.equal(merged.pain.faceCaptions.face3, EN_UI.pain.faceCaptions.face3);

      // Sibling localized strings stay intact.
      assert.equal(merged.pain.title, originalPain.title);
      assert.equal(merged.pain.severityLabels.severe, originalPain.severityLabels.severe);
      assert.equal(merged.pain.faceCaptions.face0, originalPain.faceCaptions.face0);

      // formatPainSentence uses the merged fallback for level 2 (mild).
      assert.equal(formatPainSentence(2, merged), 'My pain is 2 out of 10. Mild pain');
      // And still uses localized severity for level 9 (severe) with English template fallback.
      assert.equal(formatPainSentence(9, merged), `My pain is 9 out of 10. ${originalPain.severityLabels.severe}`);
    } finally {
      originalPain.buttonLabel = originalButtonLabel;
      originalPain.sentenceTemplate = originalSentence;
      originalPain.severityLabels.mild = originalMild;
      originalPain.faceCaptions.face3 = originalFace3;
    }

    // Deleting the entire pain block falls back cleanly to EN_UI.pain.
    try {
      delete esUi.pain;
      const merged = getUiStrings('es');
      assert.deepEqual(merged.pain, EN_UI.pain);
      assert.notEqual(merged.pain, EN_UI.pain);
      assert.equal(formatPainSentence(6, merged), 'My pain is 6 out of 10. Moderate pain');
    } finally {
      esUi.pain = originalPain;
    }
  });
});
