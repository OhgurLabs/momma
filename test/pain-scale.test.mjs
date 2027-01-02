import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PAIN_LEVELS,
  PAIN_FACE_MAP,
  getPainSeverity,
  resolveFaceToLevel,
  formatPainSentence,
} from '../pain-scale.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const EXPECTED_BANDS = {
  0: 'none',
  1: 'mild',
  2: 'mild',
  3: 'mild',
  4: 'moderate',
  5: 'moderate',
  6: 'moderate',
  7: 'severe',
  8: 'severe',
  9: 'severe',
  10: 'severe',
};

const EXPECTED_ENGLISH_LABELS = {
  none: 'No pain',
  mild: 'Mild pain',
  moderate: 'Moderate pain',
  severe: 'Severe pain',
};

describe('pain-scale.js — levels and severity bands', () => {
  it('exports frozen integer levels 0 through 10', () => {
    assert.deepEqual(PAIN_LEVELS, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.ok(Object.isFrozen(PAIN_LEVELS));
  });

  it('maps every value 0–10 to the expected band, English sentence, and severity label', () => {
    for (let n = 0; n <= 10; n += 1) {
      const expectedBand = EXPECTED_BANDS[n];
      const expectedLabel = EXPECTED_ENGLISH_LABELS[expectedBand];

      assert.equal(getPainSeverity(n), expectedBand, `unexpected band for ${n}`);

      const sentence = formatPainSentence(n);
      assert.equal(sentence, `My pain is ${n} out of 10. ${expectedLabel}`);
      assert.ok(sentence.includes(String(n)), `sentence missing number ${n}`);
      assert.ok(sentence.includes(expectedLabel), `sentence missing label for ${n}`);
      assert.ok(!sentence.includes('{n}'), `raw {n} placeholder left in sentence for ${n}`);
      assert.ok(!sentence.includes('{severity}'), `raw {severity} placeholder left in sentence for ${n}`);
    }
  });

  it('rejects invalid inputs in getPainSeverity and formatPainSentence', () => {
    const invalidInputs = [
      -1, 11, 100, 0.5, 5.1, -0.1, NaN, Infinity, -Infinity,
      '0', '5', '', null, undefined, true, false, {}, [],
    ];
    for (const value of invalidInputs) {
      assert.equal(getPainSeverity(value), null, `expected null severity for ${String(value)}`);
      assert.equal(formatPainSentence(value), '', `expected empty sentence for ${String(value)}`);
    }
  });
});

describe('pain-scale.js — explicit face-to-level mapping', () => {
  it('maps exactly 6 faces monotonically to valid integer levels and matching bands', () => {
    const expectedEntries = [
      ['face0', 0, 'none'],
      ['face1', 2, 'mild'],
      ['face2', 4, 'moderate'],
      ['face3', 6, 'moderate'],
      ['face4', 8, 'severe'],
      ['face5', 10, 'severe'],
    ];

    assert.ok(Object.isFrozen(PAIN_FACE_MAP));
    assert.deepEqual(Object.keys(PAIN_FACE_MAP), expectedEntries.map(([id]) => id));

    let prevLevel = -1;
    for (const [faceId, expectedLevel, expectedBand] of expectedEntries) {
      const entry = PAIN_FACE_MAP[faceId];
      assert.ok(Object.isFrozen(entry), `${faceId} entry should be frozen`);
      assert.equal(entry.level, expectedLevel);
      assert.equal(entry.band, expectedBand);

      const resolved = resolveFaceToLevel(faceId);
      assert.equal(typeof resolved, 'number');
      assert.ok(Number.isInteger(resolved));
      assert.equal(resolved, expectedLevel);
      assert.ok(PAIN_LEVELS.includes(resolved), `${faceId} resolved to non-button level ${resolved}`);
      assert.equal(getPainSeverity(resolved), expectedBand, `${faceId} band mismatch`);
      assert.ok(resolved > prevLevel, `${faceId} level ${resolved} must exceed ${prevLevel}`);
      prevLevel = resolved;
    }
  });

  it('rejects unknown, non-string, and prototype-key face IDs', () => {
    const invalidIds = [
      'face6', 'face-1', 'FACE0', '', '0', 'toString', 'constructor',
      '__proto__', 'hasOwnProperty', 0, null, undefined, {}, [],
    ];
    for (const id of invalidIds) {
      assert.equal(resolveFaceToLevel(id), null, `expected null for faceId ${String(id)}`);
    }
  });
});

describe('pain-scale.js — localization and fallback', () => {
  it('supports ui.pain wrapper with template and severityLabels', () => {
    const ui = {
      pain: {
        sentenceTemplate: 'Mi dolor es {n} de 10.',
        severityLabels: {
          none: 'Sin dolor',
          mild: 'Dolor leve',
          moderate: 'Dolor moderado',
          severe: 'Dolor intenso',
        },
      },
    };
    assert.equal(formatPainSentence(0, ui), 'Mi dolor es 0 de 10. Sin dolor');
    assert.equal(formatPainSentence(2, ui), 'Mi dolor es 2 de 10. Dolor leve');
    assert.equal(formatPainSentence(5, ui), 'Mi dolor es 5 de 10. Dolor moderado');
    assert.equal(formatPainSentence(9, ui), 'Mi dolor es 9 de 10. Dolor intenso');
  });

  it('interpolates explicit {severity} placeholder and supports direct pain UI shape', () => {
    const directUi = {
      sentenceTemplate: 'Level {n}/10 ({severity})',
      severity: {
        moderate: 'Moderate discomfort',
      },
    };
    assert.equal(formatPainSentence(4, directUi), 'Level 4/10 (Moderate discomfort)');
    assert.equal(formatPainSentence(0, directUi), 'Level 0/10 (No pain)');
  });

  it('falls back to English when ui, template, or severity labels are missing or blank', () => {
    assert.equal(formatPainSentence(6, undefined), 'My pain is 6 out of 10. Moderate pain');
    assert.equal(formatPainSentence(6, null), 'My pain is 6 out of 10. Moderate pain');
    assert.equal(formatPainSentence(6, {}), 'My pain is 6 out of 10. Moderate pain');
    assert.equal(
      formatPainSentence(6, { pain: { sentenceTemplate: '   ', severityLabels: { moderate: '' } } }),
      'My pain is 6 out of 10. Moderate pain',
    );
    assert.equal(
      formatPainSentence(3, { pain: { sentenceTemplate: 'Pain: {n}/10.', severityLabels: {} } }),
      'Pain: 3/10. Mild pain',
    );
  });
});

describe('pain-scale.js — purity guard', () => {
  it('contains no DOM, network, storage, or excluded scale name references', () => {
    const src = fs.readFileSync(path.join(ROOT, 'pain-scale.js'), 'utf8');
    assert.doesNotMatch(
      src,
      /\b(?:document|window|navigator|fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB)\b/,
    );
    assert.doesNotMatch(src, /wong|baker|fps-r|faces pain scale|flacc/i);
  });
});
