/**
 * Pure pain-scale model (0–10 numeric self-report scale with severity bands
 * and explicit face-to-level mapping).
 *
 * Original work of Ohgur Labs (2027-01-02).
 * Pure ES module with no browser, network, or storage access.
 */

export const PAIN_LEVELS = Object.freeze([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

export const PAIN_FACE_MAP = Object.freeze({
  face0: Object.freeze({ level: 0, band: 'none' }),
  face1: Object.freeze({ level: 2, band: 'mild' }),
  face2: Object.freeze({ level: 4, band: 'moderate' }),
  face3: Object.freeze({ level: 6, band: 'moderate' }),
  face4: Object.freeze({ level: 8, band: 'severe' }),
  face5: Object.freeze({ level: 10, band: 'severe' }),
});

const DEFAULT_PAIN_UI = Object.freeze({
  sentenceTemplate: 'My pain is {n} out of 10.',
  severityLabels: Object.freeze({
    none: 'No pain',
    mild: 'Mild pain',
    moderate: 'Moderate pain',
    severe: 'Severe pain',
  }),
});

/**
 * Returns the severity band ('none', 'mild', 'moderate', 'severe') for an
 * integer level in 0–10, or null for invalid inputs.
 */
export function getPainSeverity(n) {
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > 10) {
    return null;
  }
  if (n === 0) return 'none';
  if (n <= 3) return 'mild';
  if (n <= 6) return 'moderate';
  return 'severe';
}

/**
 * Resolves a face ID ('face0'–'face5') to its mapped integer level in 0–10,
 * or null if unknown.
 */
export function resolveFaceToLevel(faceId) {
  if (typeof faceId !== 'string') return null;
  const entry = Object.prototype.hasOwnProperty.call(PAIN_FACE_MAP, faceId)
    ? PAIN_FACE_MAP[faceId]
    : null;
  return entry ? entry.level : null;
}

/**
 * Formats a localized sentence such as "My pain is 6 out of 10. Moderate pain"
 * using optional UI strings with English fallback.
 */
export function formatPainSentence(n, ui) {
  const band = getPainSeverity(n);
  if (band === null) return '';

  const painUi = ui && typeof ui === 'object'
    ? (ui.pain && typeof ui.pain === 'object' ? ui.pain : ui)
    : {};

  const template = typeof painUi.sentenceTemplate === 'string' && painUi.sentenceTemplate.trim()
    ? painUi.sentenceTemplate
    : DEFAULT_PAIN_UI.sentenceTemplate;

  const customLabels = painUi.severityLabels && typeof painUi.severityLabels === 'object'
    ? painUi.severityLabels
    : (painUi.severity && typeof painUi.severity === 'object' ? painUi.severity : {});

  const label = typeof customLabels[band] === 'string' && customLabels[band].trim()
    ? customLabels[band]
    : DEFAULT_PAIN_UI.severityLabels[band];

  const base = template.replace(/\{n\}/g, String(n)).replace(/\{severity\}/g, label).trim();
  if (template.includes('{severity}')) {
    return base;
  }
  return `${base} ${label}`.trim();
}
