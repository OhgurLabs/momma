// Momma Voice — Semantic-Grammar Transition Matrix (0ms Offline Engine)
// Pure ES module (works identically in browser, single-file offline bundle, and Node tests).
//
// Combines 3 ranked layers:
//   Layer 1: Exact high-frequency phrases & idioms (matrix_phrase)
//   Layer 2: Tagged vocabulary (pos × semanticClass × number × tense)
//            crossed with a weighted grammar-slot transition matrix (matrix_grammar)
//   Layer 3: Private on-device learnedTransitions frequency boost (learned)
//
// NOTE: All top-level declarations are prefixed with MATRIX_ / matrix to avoid
// collisions inside scripts/build-offline.mjs single-file IIFE bundles.

export const MATRIX_POS_TAGS = Object.freeze([
  'pronoun',
  'modal',
  'copula',
  'verb',
  'noun',
  'adj',
  'reply',
  'time',
  'possessive',
  'adv',
  'det',
  'prep',
  'wh',
]);

export const MATRIX_SEMANTIC_CLASSES = Object.freeze([
  'sport',
  'food',
  'drink',
  'body',
  'comfort',
  'feeling',
  'entertainment',
  'person',
  'place',
  'room_control',
]);

export const MATRIX_NUMBERS = Object.freeze(['sg', 'pl', 'uncount', 'any']);

export const MATRIX_TENSES = Object.freeze([
  'base',
  'present',
  'past',
  'participle',
  'future',
  'gerund',
]);

export const MATRIX_LAYER_WEIGHTS = Object.freeze({
  EXACT_PHRASE: 1000,
  GRAMMAR_SLOT: 500,
  LEARNED_ONLY: 200,
  LEARNED_BOOST_FACTOR: 85,
  PHRASE_SCALE: 100,
  GRAMMAR_SCALE: 100,
});

const MATRIX_POS_SET = new Set(MATRIX_POS_TAGS);
const MATRIX_SEMANTIC_SET = new Set(MATRIX_SEMANTIC_CLASSES);
const MATRIX_NUMBER_SET = new Set(MATRIX_NUMBERS);
const MATRIX_TENSE_SET = new Set(MATRIX_TENSES);

export function normalizeMatrixKey(str) {
  return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function matrixRoundScore(val) {
  return Math.round(val * 100) / 100;
}

// ---------------------------------------------------------------------------
// Layer 1: Exact High-Frequency Phrases & Idioms
// Keys are normalized 1–4 word suffixes; values are ranked continuations.
// ---------------------------------------------------------------------------
export const MATRIX_PHRASE_LAYERS = {
  // Natural conversational answer starters & idioms
  'not right': [
    { text: 'now', weight: 0.99 },
    { text: 'now maybe later', weight: 0.72 },
    { text: 'yet', weight: 0.65 },
  ],
  'right now': [
    { text: 'please', weight: 0.95 },
    { text: 'maybe later', weight: 0.88 },
    { text: 'if you can', weight: 0.82 },
    { text: 'thanks', weight: 0.78 },
    { text: 'wait', weight: 0.64 },
  ],
  'not right now': [
    { text: 'maybe later', weight: 0.98 },
    { text: 'thank you', weight: 0.92 },
    { text: 'please', weight: 0.86 },
    { text: 'after I rest', weight: 0.82 },
    { text: 'ask later', weight: 0.74 },
  ],
  'maybe': [
    { text: 'later', weight: 0.97 },
    { text: 'tomorrow', weight: 0.91 },
    { text: 'tonight', weight: 0.88 },
    { text: 'in a little while', weight: 0.84 },
    { text: 'after I rest', weight: 0.80 },
    { text: 'after lunch', weight: 0.76 },
    { text: 'we can', weight: 0.72 },
    { text: 'ask Dad', weight: 0.68 },
  ],
  'maybe later': [
    { text: 'after I rest', weight: 0.92 },
    { text: 'thank you', weight: 0.88 },
    { text: 'okay', weight: 0.84 },
    { text: 'tomorrow', weight: 0.78 },
    { text: 'after lunch', weight: 0.74 },
  ],
  'that sounds': [
    { text: 'good', weight: 0.98 },
    { text: 'great', weight: 0.93 },
    { text: 'nice', weight: 0.90 },
    { text: 'fun', weight: 0.86 },
    { text: 'okay', weight: 0.82 },
    { text: 'too loud', weight: 0.74 },
    { text: 'too tiring', weight: 0.70 },
  ],
  'sounds good': [
    { text: 'to me', weight: 0.95 },
    { text: 'thank you', weight: 0.90 },
    { text: 'later', weight: 0.82 },
    { text: 'please', weight: 0.78 },
  ],
  'sounds': [
    { text: 'good', weight: 0.98 },
    { text: 'great', weight: 0.92 },
    { text: 'nice', weight: 0.88 },
    { text: 'fun', weight: 0.84 },
    { text: 'okay', weight: 0.80 },
    { text: 'too loud', weight: 0.72 },
    { text: 'too tiring', weight: 0.68 },
  ],
  "i'd like": [
    { text: 'to', weight: 0.97 },
    { text: 'that', weight: 0.92 },
    { text: 'some water', weight: 0.86 },
    { text: 'to rest', weight: 0.82 },
    { text: 'not right now', weight: 0.74 },
  ],
  'let me': [
    { text: 'think', weight: 0.96 },
    { text: 'rest', weight: 0.92 },
    { text: 'check', weight: 0.84 },
    { text: 'know', weight: 0.80 },
    { text: 'try', weight: 0.76 },
  ],
  'excuse me': [
    { text: 'please', weight: 0.96 },
    { text: 'can you help', weight: 0.90 },
    { text: 'one minute', weight: 0.82 },
  ],
  'hold on': [
    { text: 'please', weight: 0.95 },
    { text: 'one minute', weight: 0.91 },
    { text: 'a second', weight: 0.86 },
    { text: 'wait', weight: 0.78 },
  ],
  'wait a': [
    { text: 'minute', weight: 0.98 },
    { text: 'second', weight: 0.90 },
    { text: 'little while', weight: 0.80 },
  ],
  'wait a minute': [
    { text: 'please', weight: 0.96 },
    { text: 'let me think', weight: 0.90 },
    { text: 'hold on', weight: 0.78 },
  ],
  'no thank you': [
    { text: 'not right now', weight: 0.92 },
    { text: 'maybe later', weight: 0.88 },
    { text: 'all done', weight: 0.80 },
  ],
  'no, thank you': [
    { text: 'not right now', weight: 0.92 },
    { text: 'maybe later', weight: 0.88 },
    { text: 'all done', weight: 0.80 },
  ],
  'yes, please': [
    { text: 'thank you', weight: 0.94 },
    { text: 'right now', weight: 0.88 },
    { text: 'sounds good', weight: 0.84 },
  ],
  'of course': [
    { text: 'thank you', weight: 0.94 },
    { text: 'please', weight: 0.86 },
    { text: 'sounds good', weight: 0.82 },
  ],
  'never mind': [
    { text: 'thank you', weight: 0.94 },
    { text: 'it is okay', weight: 0.88 },
    { text: 'maybe later', weight: 0.84 },
  ],
  'either one': [
    { text: 'is fine', weight: 0.96 },
    { text: 'works', weight: 0.88 },
    { text: 'thank you', weight: 0.82 },
    { text: 'please', weight: 0.78 },
  ],
  'something else': [
    { text: 'please', weight: 0.96 },
    { text: 'maybe', weight: 0.84 },
    { text: 'instead', weight: 0.80 },
  ],
  'in a little while': [
    { text: 'please', weight: 0.92 },
    { text: 'thank you', weight: 0.88 },
    { text: 'after I rest', weight: 0.80 },
  ],
  'after i rest': [
    { text: 'please', weight: 0.92 },
    { text: 'thank you', weight: 0.88 },
    { text: 'maybe later', weight: 0.82 },
  ],
  'thank you': [
    { text: 'so much', weight: 0.97 },
    { text: 'for helping', weight: 0.91 },
    { text: 'for asking', weight: 0.86 },
    { text: 'very much', weight: 0.82 },
  ],
  'for dinner': [
    { text: 'please', weight: 0.92 },
    { text: 'tonight', weight: 0.88 },
    { text: 'sounds good', weight: 0.82 },
  ],
  'for lunch': [
    { text: 'please', weight: 0.92 },
    { text: 'today', weight: 0.88 },
    { text: 'sounds good', weight: 0.82 },
  ],
  'on tv': [
    { text: 'tonight', weight: 0.95 },
    { text: 'right now', weight: 0.92 },
    { text: 'later', weight: 0.86 },
    { text: 'now', weight: 0.82 },
    { text: 'please', weight: 0.76 },
  ],
  'with ice': [
    { text: 'please', weight: 0.96 },
    { text: 'right now', weight: 0.84 },
    { text: 'thank you', weight: 0.80 },
  ],
  'too loud': [
    { text: 'right now', weight: 0.94 },
    { text: 'please', weight: 0.92 },
    { text: 'turn down', weight: 0.86 },
    { text: 'for me', weight: 0.78 },
  ],
  'too hot': [
    { text: 'right now', weight: 0.94 },
    { text: 'please', weight: 0.90 },
    { text: 'for me', weight: 0.84 },
    { text: 'on my back', weight: 0.74 },
  ],
  'too cold': [
    { text: 'right now', weight: 0.94 },
    { text: 'please', weight: 0.90 },
    { text: 'for me', weight: 0.84 },
    { text: 'turn up', weight: 0.78 },
  ],
  'too bright': [
    { text: 'right now', weight: 0.94 },
    { text: 'please', weight: 0.92 },
    { text: 'dim the light', weight: 0.84 },
  ],
};

// ---------------------------------------------------------------------------
// Layer 2: Compact Tagged Vocabulary Registry
// Covers all 13 POS tags and all 10 semantic classes.
// Any new/custom word registered or passed in options.vocab automatically
// inherits valid 4-5 word chains from MATRIX_SLOT_TRANSITIONS.
// ---------------------------------------------------------------------------
export const MATRIX_VOCAB = [
  // pronouns
  { text: 'I', pos: 'pronoun', number: 'sg', freq: 1.0 },
  { text: 'you', pos: 'pronoun', number: 'pl', freq: 0.96 },
  { text: 'we', pos: 'pronoun', number: 'pl', freq: 0.92 },
  { text: 'he', pos: 'pronoun', number: 'sg', freq: 0.82 },
  { text: 'she', pos: 'pronoun', number: 'sg', freq: 0.82 },
  { text: 'they', pos: 'pronoun', number: 'pl', freq: 0.85 },
  { text: 'it', pos: 'pronoun', number: 'sg', freq: 0.90 },
  { text: 'that', pos: 'pronoun', number: 'sg', freq: 0.88 },
  { text: 'this', pos: 'pronoun', number: 'sg', freq: 0.86 },

  // modals
  { text: 'can', pos: 'modal', tense: 'present', freq: 0.96 },
  { text: 'could', pos: 'modal', tense: 'past', freq: 0.88 },
  { text: 'will', pos: 'modal', tense: 'future', freq: 0.92 },
  { text: 'would', pos: 'modal', tense: 'past', freq: 0.90 },
  { text: 'should', pos: 'modal', tense: 'present', freq: 0.86 },
  { text: 'might', pos: 'modal', tense: 'present', freq: 0.72 },
  { text: 'may', pos: 'modal', tense: 'present', freq: 0.70 },
  { text: 'must', pos: 'modal', tense: 'present', freq: 0.68 },

  // copulas
  { text: 'is', pos: 'copula', number: 'sg', tense: 'present', freq: 0.99 },
  { text: 'are', pos: 'copula', number: 'pl', tense: 'present', freq: 0.97 },
  { text: 'am', pos: 'copula', number: 'sg', tense: 'present', freq: 0.90 },
  { text: 'was', pos: 'copula', number: 'sg', tense: 'past', freq: 0.84 },
  { text: 'were', pos: 'copula', number: 'pl', tense: 'past', freq: 0.78 },
  { text: 'feels', pos: 'copula', number: 'sg', tense: 'present', freq: 0.82 },
  { text: 'feel', pos: 'copula', number: 'pl', tense: 'base', freq: 0.86 },
  { text: 'sounds', pos: 'copula', number: 'sg', tense: 'present', freq: 0.85 },

  // possessives & determiners
  { text: 'my', pos: 'possessive', number: 'any', freq: 0.98 },
  { text: 'our', pos: 'possessive', number: 'any', freq: 0.90 },
  { text: 'your', pos: 'possessive', number: 'any', freq: 0.92 },
  { text: 'his', pos: 'possessive', number: 'any', freq: 0.80 },
  { text: 'her', pos: 'possessive', number: 'any', freq: 0.82 },
  { text: 'their', pos: 'possessive', number: 'any', freq: 0.78 },
  { text: 'the', pos: 'det', number: 'any', freq: 0.99 },
  { text: 'a', pos: 'det', number: 'sg', freq: 0.94 },
  { text: 'some', pos: 'det', number: 'uncount', freq: 0.86 },
  { text: 'another', pos: 'det', number: 'sg', freq: 0.78 },

  // prepositions
  { text: 'on', pos: 'prep', freq: 0.96 },
  { text: 'in', pos: 'prep', freq: 0.94 },
  { text: 'at', pos: 'prep', freq: 0.88 },
  { text: 'to', pos: 'prep', freq: 0.95 },
  { text: 'for', pos: 'prep', freq: 0.92 },
  { text: 'with', pos: 'prep', freq: 0.90 },
  { text: 'about', pos: 'prep', freq: 0.84 },
  { text: 'off', pos: 'prep', freq: 0.82 },
  { text: 'after', pos: 'prep', freq: 0.80 },
  { text: 'from', pos: 'prep', freq: 0.76 },

  // wh words
  { text: 'what', pos: 'wh', freq: 0.98 },
  { text: 'when', pos: 'wh', freq: 0.96 },
  { text: 'where', pos: 'wh', freq: 0.95 },
  { text: 'who', pos: 'wh', freq: 0.92 },
  { text: 'which', pos: 'wh', freq: 0.90 },
  { text: 'how', pos: 'wh', freq: 0.94 },
  { text: 'why', pos: 'wh', freq: 0.85 },

  // adverbs
  { text: 'not', pos: 'adv', freq: 0.95 },
  { text: 'really', pos: 'adv', freq: 0.86 },
  { text: 'yet', pos: 'adv', freq: 0.84 },
  { text: 'maybe', pos: 'adv', freq: 0.92 },
  { text: 'almost', pos: 'adv', freq: 0.74 },
  { text: 'very', pos: 'adv', freq: 0.78 },
  { text: 'a little', pos: 'adv', freq: 0.88 },
  { text: 'slowly', pos: 'adv', freq: 0.70 },
  { text: 'anymore', pos: 'adv', freq: 0.72 },
  { text: 'instead', pos: 'adv', freq: 0.76 },

  // replies
  { text: 'please', pos: 'reply', freq: 0.99 },
  { text: 'thank you', pos: 'reply', freq: 0.96 },
  { text: 'thanks', pos: 'reply', freq: 0.88 },
  { text: 'okay', pos: 'reply', freq: 0.94 },
  { text: 'yes', pos: 'reply', freq: 0.95 },
  { text: 'no', pos: 'reply', freq: 0.93 },
  { text: 'sounds good', pos: 'reply', freq: 0.90 },
  { text: 'maybe later', pos: 'reply', freq: 0.91 },
  { text: 'not right now', pos: 'reply', freq: 0.92 },
  { text: 'all done', pos: 'reply', freq: 0.84 },

  // time words
  { text: 'right now', pos: 'time', freq: 0.99 },
  { text: 'now', pos: 'time', freq: 0.96 },
  { text: 'today', pos: 'time', freq: 0.94 },
  { text: 'tonight', pos: 'time', freq: 0.93 },
  { text: 'later', pos: 'time', freq: 0.95 },
  { text: 'tomorrow', pos: 'time', freq: 0.88 },
  { text: 'soon', pos: 'time', freq: 0.86 },
  { text: 'this morning', pos: 'time', freq: 0.76 },
  { text: 'this evening', pos: 'time', freq: 0.78 },
  { text: 'after lunch', pos: 'time', freq: 0.74 },
  { text: 'sometimes', pos: 'time', freq: 0.70 },

  // verbs (general + semanticClass tagged)
  { text: 'want', pos: 'verb', tense: 'base', freq: 0.96 },
  { text: 'need', pos: 'verb', tense: 'base', freq: 0.97 },
  { text: 'like', pos: 'verb', tense: 'base', freq: 0.92 },
  { text: 'prefer', pos: 'verb', tense: 'base', freq: 0.78 },
  { text: 'help', pos: 'verb', tense: 'base', freq: 0.94 },
  { text: 'wait', pos: 'verb', tense: 'base', freq: 0.86 },
  { text: 'rest', pos: 'verb', semanticClass: 'comfort', tense: 'base', freq: 0.92 },
  { text: 'watch', pos: 'verb', semanticClass: 'entertainment', tense: 'base', freq: 0.94 },
  { text: 'play', pos: 'verb', semanticClass: 'sport', tense: 'base', freq: 0.84 },
  { text: 'starts', pos: 'verb', semanticClass: 'sport', number: 'sg', tense: 'present', freq: 0.88 },
  { text: 'start', pos: 'verb', semanticClass: 'sport', number: 'pl', tense: 'base', freq: 0.82 },
  { text: 'starting', pos: 'verb', semanticClass: 'sport', tense: 'gerund', freq: 0.84 },
  { text: 'eat', pos: 'verb', semanticClass: 'food', tense: 'base', freq: 0.93 },
  { text: 'drink', pos: 'verb', semanticClass: 'drink', tense: 'base', freq: 0.92 },
  { text: 'hurts', pos: 'verb', semanticClass: 'body', number: 'sg', tense: 'present', freq: 0.96 },
  { text: 'hurt', pos: 'verb', semanticClass: 'body', number: 'pl', tense: 'base', freq: 0.92 },
  { text: 'aches', pos: 'verb', semanticClass: 'body', number: 'sg', tense: 'present', freq: 0.80 },
  { text: 'ache', pos: 'verb', semanticClass: 'body', number: 'pl', tense: 'base', freq: 0.76 },
  { text: 'call', pos: 'verb', semanticClass: 'person', tense: 'base', freq: 0.94 },
  { text: 'called', pos: 'verb', semanticClass: 'person', tense: 'past', freq: 0.88 },
  { text: 'coming', pos: 'verb', semanticClass: 'person', tense: 'gerund', freq: 0.93 },
  { text: 'visiting', pos: 'verb', semanticClass: 'person', tense: 'gerund', freq: 0.82 },
  { text: 'go', pos: 'verb', semanticClass: 'place', tense: 'base', freq: 0.93 },
  { text: 'sit', pos: 'verb', semanticClass: 'place', tense: 'base', freq: 0.85 },
  { text: 'turn on', pos: 'verb', semanticClass: 'room_control', tense: 'base', freq: 0.92 },
  { text: 'turn off', pos: 'verb', semanticClass: 'room_control', tense: 'base', freq: 0.94 },
  { text: 'turn down', pos: 'verb', semanticClass: 'room_control', tense: 'base', freq: 0.88 },
  { text: 'turn up', pos: 'verb', semanticClass: 'room_control', tense: 'base', freq: 0.86 },
  { text: 'talk', pos: 'verb', semanticClass: 'feeling', tense: 'base', freq: 0.88 },
  { text: 'listen', pos: 'verb', semanticClass: 'entertainment', tense: 'base', freq: 0.86 },

  // sport nouns
  { text: 'game', pos: 'noun', semanticClass: 'sport', number: 'sg', freq: 0.96 },
  { text: 'score', pos: 'noun', semanticClass: 'sport', number: 'sg', freq: 0.90 },
  { text: 'team', pos: 'noun', semanticClass: 'sport', number: 'sg', freq: 0.88 },
  { text: 'basketball', pos: 'noun', semanticClass: 'sport', number: 'uncount', freq: 0.92 },
  { text: 'football', pos: 'noun', semanticClass: 'sport', number: 'uncount', freq: 0.84 },
  { text: 'baseball', pos: 'noun', semanticClass: 'sport', number: 'uncount', freq: 0.82 },
  { text: 'match', pos: 'noun', semanticClass: 'sport', number: 'sg', freq: 0.78 },

  // food nouns
  { text: 'food', pos: 'noun', semanticClass: 'food', number: 'uncount', freq: 0.95 },
  { text: 'dinner', pos: 'noun', semanticClass: 'food', number: 'uncount', freq: 0.92 },
  { text: 'lunch', pos: 'noun', semanticClass: 'food', number: 'uncount', freq: 0.90 },
  { text: 'breakfast', pos: 'noun', semanticClass: 'food', number: 'uncount', freq: 0.88 },
  { text: 'soup', pos: 'noun', semanticClass: 'food', number: 'uncount', freq: 0.86 },
  { text: 'snack', pos: 'noun', semanticClass: 'food', number: 'sg', freq: 0.84 },

  // drink nouns
  { text: 'water', pos: 'noun', semanticClass: 'drink', number: 'uncount', freq: 0.98 },
  { text: 'coffee', pos: 'noun', semanticClass: 'drink', number: 'uncount', freq: 0.90 },
  { text: 'tea', pos: 'noun', semanticClass: 'drink', number: 'uncount', freq: 0.88 },
  { text: 'juice', pos: 'noun', semanticClass: 'drink', number: 'uncount', freq: 0.86 },
  { text: 'ice', pos: 'noun', semanticClass: 'drink', number: 'uncount', freq: 0.84 },

  // body nouns
  { text: 'back', pos: 'noun', semanticClass: 'body', number: 'sg', freq: 0.95 },
  { text: 'head', pos: 'noun', semanticClass: 'body', number: 'sg', freq: 0.94 },
  { text: 'stomach', pos: 'noun', semanticClass: 'body', number: 'sg', freq: 0.90 },
  { text: 'leg', pos: 'noun', semanticClass: 'body', number: 'sg', freq: 0.86 },
  { text: 'legs', pos: 'noun', semanticClass: 'body', number: 'pl', freq: 0.88 },
  { text: 'neck', pos: 'noun', semanticClass: 'body', number: 'sg', freq: 0.84 },
  { text: 'pain', pos: 'noun', semanticClass: 'body', number: 'uncount', freq: 0.97 },

  // comfort nouns & adjs
  { text: 'blanket', pos: 'noun', semanticClass: 'comfort', number: 'sg', freq: 0.96 },
  { text: 'pillow', pos: 'noun', semanticClass: 'comfort', number: 'sg', freq: 0.94 },
  { text: 'chair', pos: 'noun', semanticClass: 'comfort', number: 'sg', freq: 0.86 },
  { text: 'bed', pos: 'noun', semanticClass: 'comfort', number: 'sg', freq: 0.92 },
  { text: 'warm', pos: 'adj', semanticClass: 'comfort', freq: 0.88 },
  { text: 'comfortable', pos: 'adj', semanticClass: 'comfort', freq: 0.90 },
  { text: 'soft', pos: 'adj', semanticClass: 'comfort', freq: 0.82 },
  { text: 'cold', pos: 'adj', semanticClass: 'comfort', freq: 0.92 },
  { text: 'hot', pos: 'adj', semanticClass: 'comfort', freq: 0.90 },
  { text: 'too hot', pos: 'adj', semanticClass: 'comfort', freq: 0.86 },
  { text: 'too cold', pos: 'adj', semanticClass: 'comfort', freq: 0.86 },
  { text: 'ready', pos: 'adj', semanticClass: 'comfort', freq: 0.91 },
  { text: 'good', pos: 'adj', semanticClass: 'comfort', freq: 0.96 },
  { text: 'better', pos: 'adj', semanticClass: 'comfort', freq: 0.93 },

  // feeling adjs & nouns
  { text: 'tired', pos: 'adj', semanticClass: 'feeling', freq: 0.95 },
  { text: 'happy', pos: 'adj', semanticClass: 'feeling', freq: 0.90 },
  { text: 'sad', pos: 'adj', semanticClass: 'feeling', freq: 0.84 },
  { text: 'worried', pos: 'adj', semanticClass: 'feeling', freq: 0.86 },
  { text: 'lonely', pos: 'adj', semanticClass: 'feeling', freq: 0.80 },
  { text: 'bored', pos: 'adj', semanticClass: 'feeling', freq: 0.82 },
  { text: 'fine', pos: 'adj', semanticClass: 'feeling', freq: 0.88 },
  { text: 'calm', pos: 'adj', semanticClass: 'feeling', freq: 0.78 },
  { text: 'stressed', pos: 'adj', semanticClass: 'feeling', freq: 0.76 },
  { text: 'feeling', pos: 'noun', semanticClass: 'feeling', number: 'sg', freq: 0.84 },

  // body adjectives
  { text: 'sore', pos: 'adj', semanticClass: 'body', freq: 0.92 },
  { text: 'stiff', pos: 'adj', semanticClass: 'body', freq: 0.88 },
  { text: 'swollen', pos: 'adj', semanticClass: 'body', freq: 0.82 },
  { text: 'bad', pos: 'adj', semanticClass: 'body', freq: 0.90 },
  { text: 'sharp', pos: 'adj', semanticClass: 'body', freq: 0.78 },
  { text: 'numb', pos: 'adj', semanticClass: 'body', freq: 0.76 },

  // entertainment nouns & adjs
  { text: 'TV', pos: 'noun', semanticClass: 'entertainment', number: 'sg', freq: 0.98 },
  { text: 'movie', pos: 'noun', semanticClass: 'entertainment', number: 'sg', freq: 0.93 },
  { text: 'show', pos: 'noun', semanticClass: 'entertainment', number: 'sg', freq: 0.92 },
  { text: 'music', pos: 'noun', semanticClass: 'entertainment', number: 'uncount', freq: 0.94 },
  { text: 'channel', pos: 'noun', semanticClass: 'entertainment', number: 'sg', freq: 0.86 },
  { text: 'news', pos: 'noun', semanticClass: 'entertainment', number: 'uncount', freq: 0.88 },
  { text: 'fun', pos: 'adj', semanticClass: 'entertainment', freq: 0.90 },
  { text: 'exciting', pos: 'adj', semanticClass: 'entertainment', freq: 0.82 },
  { text: 'great', pos: 'adj', semanticClass: 'entertainment', freq: 0.91 },
  { text: 'nice', pos: 'adj', semanticClass: 'entertainment', freq: 0.90 },
  { text: 'interesting', pos: 'adj', semanticClass: 'entertainment', freq: 0.78 },

  // person nouns
  { text: 'Dad', pos: 'noun', semanticClass: 'person', number: 'sg', freq: 0.96 },
  { text: 'Mom', pos: 'noun', semanticClass: 'person', number: 'sg', freq: 0.95 },
  { text: 'doctor', pos: 'noun', semanticClass: 'person', number: 'sg', freq: 0.94 },
  { text: 'nurse', pos: 'noun', semanticClass: 'person', number: 'sg', freq: 0.95 },
  { text: 'family', pos: 'noun', semanticClass: 'person', number: 'sg', freq: 0.90 },
  { text: 'friend', pos: 'noun', semanticClass: 'person', number: 'sg', freq: 0.88 },
  { text: 'here', pos: 'adv', semanticClass: 'person', freq: 0.90 },
  { text: 'late', pos: 'adj', semanticClass: 'person', freq: 0.84 },
  { text: 'early', pos: 'adj', semanticClass: 'person', freq: 0.78 },

  // place nouns & adjs
  { text: 'home', pos: 'noun', semanticClass: 'place', number: 'sg', freq: 0.97 },
  { text: 'room', pos: 'noun', semanticClass: 'place', number: 'sg', freq: 0.92 },
  { text: 'restroom', pos: 'noun', semanticClass: 'place', number: 'sg', freq: 0.94 },
  { text: 'kitchen', pos: 'noun', semanticClass: 'place', number: 'sg', freq: 0.86 },
  { text: 'outside', pos: 'noun', semanticClass: 'place', number: 'uncount', freq: 0.88 },
  { text: 'quiet', pos: 'adj', semanticClass: 'place', freq: 0.90 },
  { text: 'clean', pos: 'adj', semanticClass: 'place', freq: 0.82 },
  { text: 'open', pos: 'adj', semanticClass: 'place', freq: 0.86 },
  { text: 'closed', pos: 'adj', semanticClass: 'place', freq: 0.82 },
  { text: 'busy', pos: 'adj', semanticClass: 'place', freq: 0.78 },

  // room_control nouns & adjs
  { text: 'light', pos: 'noun', semanticClass: 'room_control', number: 'sg', freq: 0.95 },
  { text: 'lights', pos: 'noun', semanticClass: 'room_control', number: 'pl', freq: 0.94 },
  { text: 'fan', pos: 'noun', semanticClass: 'room_control', number: 'sg', freq: 0.90 },
  { text: 'AC', pos: 'noun', semanticClass: 'room_control', number: 'sg', freq: 0.88 },
  { text: 'heater', pos: 'noun', semanticClass: 'room_control', number: 'sg', freq: 0.86 },
  { text: 'door', pos: 'noun', semanticClass: 'room_control', number: 'sg', freq: 0.92 },
  { text: 'window', pos: 'noun', semanticClass: 'room_control', number: 'sg', freq: 0.88 },
  { text: 'volume', pos: 'noun', semanticClass: 'room_control', number: 'uncount', freq: 0.86 },
  { text: 'too loud', pos: 'adj', semanticClass: 'room_control', freq: 0.92 },
  { text: 'too bright', pos: 'adj', semanticClass: 'room_control', freq: 0.90 },
  { text: 'broken', pos: 'adj', semanticClass: 'room_control', freq: 0.82 },
  { text: 'missing', pos: 'adj', semanticClass: 'comfort', freq: 0.84 },
];

// ---------------------------------------------------------------------------
// Layer 2: Weighted Grammar-Slot Transition Matrix
// Keys can be:
//   - trigram: "slotA>slotB>slotC"
//   - bigram:  "slotA>slotB"
//   - unigram: "pos:semanticClass:number" | "pos:semanticClass" | "pos:number" | "pos:tense" | "pos"
// Each rule entry is either:
//   - { literal, weight, pos?, semanticClass? }
//   - { pos, semanticClass?, number?, tense?, weight, maxItems? }
//     (number: 'match' enforces sg/pl agreement with the triggering token)
// ---------------------------------------------------------------------------
export const MATRIX_SLOT_TRANSITIONS = {
  // === Trigrams (3-slot chains for natural 4-5 word depth) ===
  'noun:sport>copula>prep': [
    { literal: 'TV', weight: 0.97, pos: 'noun', semanticClass: 'entertainment' },
    { literal: 'channel', weight: 0.86, pos: 'noun', semanticClass: 'entertainment' },
    { literal: 'right now', weight: 0.88, pos: 'time' },
    { literal: 'tonight', weight: 0.84, pos: 'time' },
    { literal: 'later', weight: 0.76, pos: 'time' },
  ],
  'noun:entertainment>copula>prep': [
    { literal: 'TV', weight: 0.97, pos: 'noun', semanticClass: 'entertainment' },
    { literal: 'right now', weight: 0.92, pos: 'time' },
    { literal: 'channel', weight: 0.85, pos: 'noun', semanticClass: 'entertainment' },
    { literal: 'tonight', weight: 0.84, pos: 'time' },
    { literal: 'later', weight: 0.78, pos: 'time' },
  ],
  'noun:food>copula>adj': [
    { literal: 'now', weight: 0.95, pos: 'time' },
    { literal: 'for dinner', weight: 0.90, pos: 'prep' },
    { literal: 'for lunch', weight: 0.86, pos: 'prep' },
    { literal: 'to eat', weight: 0.84, pos: 'verb', semanticClass: 'food' },
    { literal: 'please', weight: 0.82, pos: 'reply' },
  ],
  'noun:drink>copula>adj': [
    { literal: 'right now', weight: 0.94, pos: 'time' },
    { literal: 'with ice', weight: 0.90, pos: 'prep' },
    { literal: 'please', weight: 0.88, pos: 'reply' },
    { literal: 'for me', weight: 0.80, pos: 'prep' },
    { literal: 'to drink', weight: 0.76, pos: 'verb', semanticClass: 'drink' },
  ],
  'noun:body>copula>adj': [
    { literal: 'right now', weight: 0.96, pos: 'time' },
    { literal: 'today', weight: 0.90, pos: 'time' },
    { literal: 'please', weight: 0.86, pos: 'reply' },
    { literal: 'a little', weight: 0.80, pos: 'adv' },
    { literal: 'help me', weight: 0.76, pos: 'reply' },
  ],
  'noun:comfort>copula>adj': [
    { literal: 'right now', weight: 0.94, pos: 'time' },
    { literal: 'please', weight: 0.92, pos: 'reply' },
    { literal: 'on my back', weight: 0.82, pos: 'prep' },
    { literal: 'today', weight: 0.78, pos: 'time' },
    { literal: 'for me', weight: 0.74, pos: 'prep' },
  ],
  'noun:person>copula>verb': [
    { literal: 'today', weight: 0.95, pos: 'time' },
    { literal: 'soon', weight: 0.91, pos: 'time' },
    { literal: 'later', weight: 0.88, pos: 'time' },
    { literal: 'tonight', weight: 0.84, pos: 'time' },
    { literal: 'here', weight: 0.80, pos: 'adv' },
    { literal: 'please', weight: 0.72, pos: 'reply' },
  ],
  'noun:place>copula>adj': [
    { literal: 'right now', weight: 0.95, pos: 'time' },
    { literal: 'today', weight: 0.90, pos: 'time' },
    { literal: 'tonight', weight: 0.82, pos: 'time' },
    { literal: 'please', weight: 0.78, pos: 'reply' },
    { literal: 'later', weight: 0.76, pos: 'time' },
  ],
  'noun:room_control>copula>adj': [
    { literal: 'right now', weight: 0.95, pos: 'time' },
    { literal: 'please', weight: 0.93, pos: 'reply' },
    { literal: 'tonight', weight: 0.84, pos: 'time' },
    { literal: 'turn down', weight: 0.78, pos: 'verb', semanticClass: 'room_control' },
    { literal: 'turn off', weight: 0.74, pos: 'verb', semanticClass: 'room_control' },
  ],
  'noun:sport>copula>adj': [
    { literal: 'tonight', weight: 0.94, pos: 'time' },
    { literal: 'right now', weight: 0.90, pos: 'time' },
    { literal: 'on TV', weight: 0.88, pos: 'prep' },
    { literal: 'today', weight: 0.82, pos: 'time' },
    { literal: 'to watch', weight: 0.78, pos: 'verb', semanticClass: 'entertainment' },
  ],
  'noun:entertainment>copula>adj': [
    { literal: 'tonight', weight: 0.94, pos: 'time' },
    { literal: 'right now', weight: 0.90, pos: 'time' },
    { literal: 'on TV', weight: 0.86, pos: 'prep' },
    { literal: 'to watch', weight: 0.80, pos: 'verb', semanticClass: 'entertainment' },
    { literal: 'please', weight: 0.76, pos: 'reply' },
  ],
  'noun:body>verb:body>time': [
    { literal: 'please', weight: 0.95, pos: 'reply' },
    { literal: 'help me', weight: 0.88, pos: 'reply' },
    { literal: 'a little', weight: 0.82, pos: 'adv' },
    { literal: 'bad', weight: 0.76, pos: 'adj', semanticClass: 'body' },
  ],
  'copula>prep>noun:entertainment': [
    { literal: 'tonight', weight: 0.96, pos: 'time' },
    { literal: 'right now', weight: 0.93, pos: 'time' },
    { literal: 'later', weight: 0.88, pos: 'time' },
    { literal: 'now', weight: 0.84, pos: 'time' },
    { literal: 'please', weight: 0.78, pos: 'reply' },
  ],
  'copula>verb:person>adv': [
    { literal: 'today', weight: 0.94, pos: 'time' },
    { literal: 'soon', weight: 0.90, pos: 'time' },
    { literal: 'later', weight: 0.86, pos: 'time' },
    { literal: 'tonight', weight: 0.82, pos: 'time' },
  ],

  // === Bigrams (semanticClass × next slot) ===
  'noun:sport>copula': [
    { literal: 'on', weight: 0.97, pos: 'prep' },
    { literal: 'starting', weight: 0.92, pos: 'verb', semanticClass: 'sport' },
    { literal: 'tonight', weight: 0.88, pos: 'time' },
    { literal: 'fun', weight: 0.85, pos: 'adj', semanticClass: 'entertainment' },
    { literal: 'great', weight: 0.82, pos: 'adj', semanticClass: 'entertainment' },
    { literal: 'exciting', weight: 0.78, pos: 'adj', semanticClass: 'entertainment' },
    { literal: 'almost over', weight: 0.74, pos: 'adj' },
    { literal: 'over', weight: 0.70, pos: 'adj' },
  ],
  'noun:food>copula': [
    { literal: 'ready', weight: 0.96, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'hot', weight: 0.91, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'cold', weight: 0.88, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'good', weight: 0.86, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'too hot', weight: 0.80, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'for dinner', weight: 0.76, pos: 'prep' },
    { literal: 'for lunch', weight: 0.74, pos: 'prep' },
  ],
  'noun:drink>copula': [
    { literal: 'cold', weight: 0.95, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'hot', weight: 0.90, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'good', weight: 0.86, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'too hot', weight: 0.82, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'ready', weight: 0.78, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'with ice', weight: 0.75, pos: 'prep' },
  ],
  'noun:body>copula': [
    { literal: 'sore', weight: 0.96, pos: 'adj', semanticClass: 'body' },
    { literal: 'stiff', weight: 0.92, pos: 'adj', semanticClass: 'body' },
    { literal: 'swollen', weight: 0.86, pos: 'adj', semanticClass: 'body' },
    { literal: 'better', weight: 0.84, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'bad', weight: 0.82, pos: 'adj', semanticClass: 'body' },
    { literal: 'cold', weight: 0.76, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'numb', weight: 0.72, pos: 'adj', semanticClass: 'body' },
  ],
  'noun:comfort>copula': [
    { literal: 'too hot', weight: 0.94, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'cold', weight: 0.90, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'good', weight: 0.88, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'comfortable', weight: 0.86, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'ready', weight: 0.82, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'missing', weight: 0.78, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'soft', weight: 0.72, pos: 'adj', semanticClass: 'comfort' },
  ],
  'noun:feeling>copula': [
    { literal: 'better', weight: 0.94, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'worse', weight: 0.88, pos: 'adj', semanticClass: 'feeling' },
    { literal: 'bad', weight: 0.84, pos: 'adj', semanticClass: 'body' },
    { literal: 'strong', weight: 0.78, pos: 'adj' },
    { literal: 'calm', weight: 0.74, pos: 'adj', semanticClass: 'feeling' },
  ],
  'noun:entertainment>copula': [
    { literal: 'on', weight: 0.97, pos: 'prep' },
    { literal: 'great', weight: 0.90, pos: 'adj', semanticClass: 'entertainment' },
    { literal: 'fun', weight: 0.86, pos: 'adj', semanticClass: 'entertainment' },
    { literal: 'interesting', weight: 0.82, pos: 'adj', semanticClass: 'entertainment' },
    { literal: 'too loud', weight: 0.78, pos: 'adj', semanticClass: 'room_control' },
    { literal: 'starting', weight: 0.74, pos: 'verb', semanticClass: 'sport' },
  ],
  'noun:person>copula': [
    { literal: 'coming', weight: 0.96, pos: 'verb', semanticClass: 'person' },
    { literal: 'here', weight: 0.93, pos: 'adv', semanticClass: 'person' },
    { literal: 'visiting', weight: 0.86, pos: 'verb', semanticClass: 'person' },
    { literal: 'late', weight: 0.82, pos: 'adj', semanticClass: 'person' },
    { literal: 'early', weight: 0.78, pos: 'adj', semanticClass: 'person' },
    { literal: 'okay', weight: 0.76, pos: 'reply' },
    { literal: 'calling', weight: 0.72, pos: 'verb', semanticClass: 'person' },
  ],
  'noun:place>copula': [
    { literal: 'quiet', weight: 0.95, pos: 'adj', semanticClass: 'place' },
    { literal: 'nice', weight: 0.91, pos: 'adj', semanticClass: 'entertainment' },
    { literal: 'cold', weight: 0.88, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'warm', weight: 0.86, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'open', weight: 0.82, pos: 'adj', semanticClass: 'place' },
    { literal: 'closed', weight: 0.78, pos: 'adj', semanticClass: 'place' },
    { literal: 'clean', weight: 0.74, pos: 'adj', semanticClass: 'place' },
  ],
  'noun:room_control>copula': [
    { literal: 'too loud', weight: 0.94, pos: 'adj', semanticClass: 'room_control' },
    { literal: 'on', weight: 0.92, pos: 'prep' },
    { literal: 'off', weight: 0.90, pos: 'prep' },
    { literal: 'too bright', weight: 0.86, pos: 'adj', semanticClass: 'room_control' },
    { literal: 'open', weight: 0.82, pos: 'adj', semanticClass: 'place' },
    { literal: 'closed', weight: 0.80, pos: 'adj', semanticClass: 'place' },
    { literal: 'too cold', weight: 0.76, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'broken', weight: 0.72, pos: 'adj', semanticClass: 'room_control' },
  ],
  'noun:body>verb:body': [
    { literal: 'right now', weight: 0.96, pos: 'time' },
    { literal: 'bad', weight: 0.90, pos: 'adj', semanticClass: 'body' },
    { literal: 'a little', weight: 0.86, pos: 'adv' },
    { literal: 'today', weight: 0.82, pos: 'time' },
    { literal: 'please', weight: 0.76, pos: 'reply' },
  ],
  'noun:sport>verb:sport': [
    { literal: 'tonight', weight: 0.95, pos: 'time' },
    { literal: 'soon', weight: 0.90, pos: 'time' },
    { literal: 'on TV', weight: 0.88, pos: 'prep' },
    { literal: 'today', weight: 0.82, pos: 'time' },
    { literal: 'right now', weight: 0.78, pos: 'time' },
  ],
  'noun:entertainment>verb:entertainment': [
    { literal: 'tonight', weight: 0.94, pos: 'time' },
    { literal: 'on TV', weight: 0.90, pos: 'prep' },
    { literal: 'right now', weight: 0.86, pos: 'time' },
    { literal: 'later', weight: 0.80, pos: 'time' },
  ],
  'pronoun>verb': [
    { literal: 'to', weight: 0.92, pos: 'prep' },
    { literal: 'some', weight: 0.84, pos: 'det' },
    { literal: 'the', weight: 0.80, pos: 'det' },
    { pos: 'noun', semanticClass: 'drink', weight: 0.78, maxItems: 3 },
    { pos: 'noun', semanticClass: 'food', weight: 0.76, maxItems: 3 },
    { pos: 'noun', semanticClass: 'comfort', weight: 0.74, maxItems: 2 },
  ],
  'pronoun>modal': [
    { pos: 'verb', tense: 'base', weight: 0.92, maxItems: 8 },
    { literal: 'be', weight: 0.84, pos: 'copula' },
    { literal: 'like to', weight: 0.88, pos: 'verb' },
    { literal: 'rather', weight: 0.80, pos: 'adv' },
  ],
  'verb:entertainment>noun:sport': [
    { literal: 'tonight', weight: 0.96, pos: 'time' },
    { literal: 'on TV', weight: 0.92, pos: 'prep' },
    { literal: 'right now', weight: 0.88, pos: 'time' },
    { literal: 'later', weight: 0.82, pos: 'time' },
    { literal: 'with Dad', weight: 0.78, pos: 'prep' },
  ],
  'verb:entertainment>noun:entertainment': [
    { literal: 'tonight', weight: 0.95, pos: 'time' },
    { literal: 'on TV', weight: 0.91, pos: 'prep' },
    { literal: 'right now', weight: 0.88, pos: 'time' },
    { literal: 'later', weight: 0.82, pos: 'time' },
    { literal: 'please', weight: 0.76, pos: 'reply' },
  ],
  'verb:food>noun:food': [
    { literal: 'now', weight: 0.94, pos: 'time' },
    { literal: 'later', weight: 0.90, pos: 'time' },
    { literal: 'for dinner', weight: 0.88, pos: 'prep' },
    { literal: 'for lunch', weight: 0.84, pos: 'prep' },
    { literal: 'please', weight: 0.80, pos: 'reply' },
  ],
  'verb:drink>noun:drink': [
    { literal: 'now', weight: 0.94, pos: 'time' },
    { literal: 'with ice', weight: 0.92, pos: 'prep' },
    { literal: 'please', weight: 0.88, pos: 'reply' },
    { literal: 'later', weight: 0.80, pos: 'time' },
  ],
  'copula:feel>adj:feeling': [
    { literal: 'right now', weight: 0.96, pos: 'time' },
    { literal: 'today', weight: 0.92, pos: 'time' },
    { literal: 'a little', weight: 0.86, pos: 'adv' },
    { literal: 'about', weight: 0.80, pos: 'prep' },
    { literal: 'tonight', weight: 0.76, pos: 'time' },
  ],
  'adj:feeling>time': [
    { literal: 'please', weight: 0.92, pos: 'reply' },
    { literal: 'help me', weight: 0.86, pos: 'reply' },
    { literal: 'can we', weight: 0.82, pos: 'modal' },
    { literal: 'talk', weight: 0.78, pos: 'verb', semanticClass: 'feeling' },
    { literal: 'rest', weight: 0.74, pos: 'verb', semanticClass: 'comfort' },
  ],
  'adj:feeling>prep': [
    { literal: 'today', weight: 0.92, pos: 'time' },
    { literal: 'tomorrow', weight: 0.88, pos: 'time' },
    { literal: 'tonight', weight: 0.84, pos: 'time' },
    { literal: 'that', weight: 0.80, pos: 'pronoun' },
    { literal: 'my', weight: 0.76, pos: 'possessive' },
  ],

  // === Semantic-Class Unigrams (automatic inheritance for ANY new tagged word) ===
  'noun:sport': [
    { pos: 'copula', number: 'match', tense: 'present', weight: 0.97, maxItems: 1 },
    { pos: 'verb', semanticClass: 'sport', number: 'match', tense: 'present', weight: 0.90, maxItems: 2 },
    { literal: 'tonight', weight: 0.88, pos: 'time' },
    { literal: 'on TV', weight: 0.84, pos: 'prep' },
    { literal: 'game', weight: 0.80, pos: 'noun', semanticClass: 'sport' },
    { literal: 'score', weight: 0.76, pos: 'noun', semanticClass: 'sport' },
    { literal: 'later', weight: 0.72, pos: 'time' },
    { literal: 'please', weight: 0.68, pos: 'reply' },
  ],
  'noun:food': [
    { pos: 'copula', number: 'match', tense: 'present', weight: 0.97, maxItems: 1 },
    { literal: 'please', weight: 0.91, pos: 'reply' },
    { literal: 'for dinner', weight: 0.88, pos: 'prep' },
    { literal: 'for lunch', weight: 0.85, pos: 'prep' },
    { literal: 'now', weight: 0.82, pos: 'time' },
    { literal: 'later', weight: 0.78, pos: 'time' },
    { literal: 'sounds good', weight: 0.74, pos: 'reply' },
  ],
  'noun:drink': [
    { pos: 'copula', number: 'match', tense: 'present', weight: 0.96, maxItems: 1 },
    { literal: 'with ice', weight: 0.92, pos: 'prep' },
    { literal: 'please', weight: 0.90, pos: 'reply' },
    { literal: 'right now', weight: 0.86, pos: 'time' },
    { literal: 'cold', weight: 0.80, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'hot', weight: 0.76, pos: 'adj', semanticClass: 'comfort' },
    { literal: 'later', weight: 0.72, pos: 'time' },
  ],
  'noun:body': [
    { pos: 'verb', semanticClass: 'body', number: 'match', tense: 'present', weight: 0.98, maxItems: 2 },
    { pos: 'copula', number: 'match', tense: 'present', weight: 0.94, maxItems: 1 },
    { literal: 'feels', weight: 0.88, pos: 'copula', number: 'sg' },
    { literal: 'right now', weight: 0.84, pos: 'time' },
    { literal: 'today', weight: 0.80, pos: 'time' },
    { literal: 'please', weight: 0.74, pos: 'reply' },
  ],
  'noun:body:pl': [
    { literal: 'hurt', weight: 0.98, pos: 'verb', semanticClass: 'body', number: 'pl' },
    { literal: 'are', weight: 0.95, pos: 'copula', number: 'pl' },
    { literal: 'ache', weight: 0.86, pos: 'verb', semanticClass: 'body', number: 'pl' },
    { literal: 'feel', weight: 0.84, pos: 'copula', number: 'pl' },
    { literal: 'right now', weight: 0.80, pos: 'time' },
    { literal: 'today', weight: 0.76, pos: 'time' },
  ],
  'noun:comfort': [
    { pos: 'copula', number: 'match', tense: 'present', weight: 0.96, maxItems: 1 },
    { literal: 'please', weight: 0.92, pos: 'reply' },
    { literal: 'right now', weight: 0.88, pos: 'time' },
    { literal: 'on my back', weight: 0.82, pos: 'prep' },
    { literal: 'later', weight: 0.78, pos: 'time' },
    { literal: 'for me', weight: 0.74, pos: 'prep' },
  ],
  'noun:feeling': [
    { pos: 'copula', number: 'match', tense: 'present', weight: 0.96, maxItems: 1 },
    { literal: 'right now', weight: 0.90, pos: 'time' },
    { literal: 'today', weight: 0.86, pos: 'time' },
    { literal: 'please', weight: 0.78, pos: 'reply' },
    { literal: 'about', weight: 0.74, pos: 'prep' },
  ],
  'noun:entertainment': [
    { pos: 'copula', number: 'match', tense: 'present', weight: 0.97, maxItems: 1 },
    { literal: 'on TV', weight: 0.92, pos: 'prep' },
    { literal: 'tonight', weight: 0.89, pos: 'time' },
    { literal: 'right now', weight: 0.86, pos: 'time' },
    { literal: 'channel', weight: 0.80, pos: 'noun', semanticClass: 'entertainment' },
    { literal: 'later', weight: 0.76, pos: 'time' },
    { literal: 'please', weight: 0.72, pos: 'reply' },
  ],
  'noun:person': [
    { pos: 'copula', number: 'match', tense: 'present', weight: 0.97, maxItems: 1 },
    { literal: 'called', weight: 0.90, pos: 'verb', semanticClass: 'person', tense: 'past' },
    { literal: 'can', weight: 0.86, pos: 'modal' },
    { literal: 'coming', weight: 0.82, pos: 'verb', semanticClass: 'person', tense: 'gerund' },
    { literal: 'today', weight: 0.78, pos: 'time' },
    { literal: 'later', weight: 0.74, pos: 'time' },
    { literal: 'please', weight: 0.70, pos: 'reply' },
  ],
  'noun:place': [
    { pos: 'copula', number: 'match', tense: 'present', weight: 0.96, maxItems: 1 },
    { literal: 'right now', weight: 0.90, pos: 'time' },
    { literal: 'today', weight: 0.86, pos: 'time' },
    { literal: 'later', weight: 0.82, pos: 'time' },
    { literal: 'with Dad', weight: 0.78, pos: 'prep' },
    { literal: 'please', weight: 0.74, pos: 'reply' },
  ],
  'noun:room_control': [
    { pos: 'copula', number: 'match', tense: 'present', weight: 0.97, maxItems: 1 },
    { literal: 'please', weight: 0.92, pos: 'reply' },
    { literal: 'right now', weight: 0.88, pos: 'time' },
    { literal: 'off', weight: 0.84, pos: 'prep' },
    { literal: 'on', weight: 0.82, pos: 'prep' },
    { literal: 'tonight', weight: 0.76, pos: 'time' },
  ],

  // Semantic-class verbs & adjectives
  'adj:feeling': [
    { literal: 'right now', weight: 0.96, pos: 'time' },
    { literal: 'today', weight: 0.92, pos: 'time' },
    { literal: 'about', weight: 0.86, pos: 'prep' },
    { literal: 'tonight', weight: 0.82, pos: 'time' },
    { literal: 'a little', weight: 0.78, pos: 'adv' },
    { literal: 'sometimes', weight: 0.72, pos: 'time' },
  ],
  'adj:comfort': [
    { literal: 'right now', weight: 0.95, pos: 'time' },
    { literal: 'please', weight: 0.91, pos: 'reply' },
    { literal: 'today', weight: 0.84, pos: 'time' },
    { literal: 'for me', weight: 0.78, pos: 'prep' },
  ],
  'adj:body': [
    { literal: 'right now', weight: 0.95, pos: 'time' },
    { literal: 'today', weight: 0.90, pos: 'time' },
    { literal: 'please', weight: 0.84, pos: 'reply' },
    { literal: 'a little', weight: 0.78, pos: 'adv' },
  ],
  'adj:entertainment': [
    { literal: 'right now', weight: 0.92, pos: 'time' },
    { literal: 'tonight', weight: 0.88, pos: 'time' },
    { literal: 'please', weight: 0.80, pos: 'reply' },
  ],
  'adj:place': [
    { literal: 'right now', weight: 0.94, pos: 'time' },
    { literal: 'today', weight: 0.88, pos: 'time' },
    { literal: 'please', weight: 0.80, pos: 'reply' },
  ],
  'adj:room_control': [
    { literal: 'right now', weight: 0.95, pos: 'time' },
    { literal: 'please', weight: 0.93, pos: 'reply' },
    { literal: 'turn down', weight: 0.84, pos: 'verb', semanticClass: 'room_control' },
    { literal: 'turn off', weight: 0.80, pos: 'verb', semanticClass: 'room_control' },
  ],
  'adj:person': [
    { literal: 'today', weight: 0.92, pos: 'time' },
    { literal: 'tonight', weight: 0.86, pos: 'time' },
    { literal: 'right now', weight: 0.82, pos: 'time' },
  ],
  'verb:body': [
    { literal: 'my', weight: 0.92, pos: 'possessive' },
    { literal: 'right now', weight: 0.90, pos: 'time' },
    { literal: 'slowly', weight: 0.84, pos: 'adv' },
    { literal: 'please', weight: 0.80, pos: 'reply' },
    { literal: 'today', weight: 0.76, pos: 'time' },
  ],
  'verb:sport': [
    { literal: 'tonight', weight: 0.92, pos: 'time' },
    { literal: 'today', weight: 0.88, pos: 'time' },
    { literal: 'on TV', weight: 0.84, pos: 'prep' },
    { literal: 'later', weight: 0.78, pos: 'time' },
  ],
  'verb:food': [
    { literal: 'now', weight: 0.92, pos: 'time' },
    { literal: 'later', weight: 0.88, pos: 'time' },
    { literal: 'for dinner', weight: 0.84, pos: 'prep' },
    { literal: 'for lunch', weight: 0.80, pos: 'prep' },
  ],
  'verb:drink': [
    { literal: 'with ice', weight: 0.92, pos: 'prep' },
    { literal: 'now', weight: 0.88, pos: 'time' },
    { literal: 'please', weight: 0.84, pos: 'reply' },
    { literal: 'later', weight: 0.78, pos: 'time' },
  ],
  'verb:comfort': [
    { literal: 'now', weight: 0.92, pos: 'time' },
    { literal: 'right now', weight: 0.88, pos: 'time' },
    { literal: 'please', weight: 0.84, pos: 'reply' },
    { literal: 'later', weight: 0.80, pos: 'time' },
  ],
  'verb:entertainment': [
    { pos: 'noun', semanticClass: 'entertainment', weight: 0.90, maxItems: 3 },
    { pos: 'noun', semanticClass: 'sport', weight: 0.86, maxItems: 2 },
    { literal: 'tonight', weight: 0.82, pos: 'time' },
    { literal: 'please', weight: 0.76, pos: 'reply' },
  ],
  'verb:person': [
    { pos: 'noun', semanticClass: 'person', weight: 0.92, maxItems: 4 },
    { literal: 'today', weight: 0.84, pos: 'time' },
    { literal: 'soon', weight: 0.80, pos: 'time' },
    { literal: 'later', weight: 0.76, pos: 'time' },
  ],
  'verb:place': [
    { literal: 'to', weight: 0.92, pos: 'prep' },
    { literal: 'now', weight: 0.86, pos: 'time' },
    { literal: 'later', weight: 0.82, pos: 'time' },
    { literal: 'please', weight: 0.76, pos: 'reply' },
  ],
  'verb:room_control': [
    { literal: 'the', weight: 0.94, pos: 'det' },
    { pos: 'noun', semanticClass: 'room_control', weight: 0.90, maxItems: 4 },
    { literal: 'please', weight: 0.84, pos: 'reply' },
    { literal: 'right now', weight: 0.78, pos: 'time' },
  ],
  'verb:feeling': [
    { literal: 'about', weight: 0.90, pos: 'prep' },
    { literal: 'now', weight: 0.86, pos: 'time' },
    { literal: 'later', weight: 0.82, pos: 'time' },
    { literal: 'please', weight: 0.78, pos: 'reply' },
  ],

  // === General POS Fallbacks (all 13 POS tags covered) ===
  'pronoun': [
    { pos: 'verb', tense: 'base', weight: 0.86, maxItems: 4 },
    { pos: 'copula', number: 'match', tense: 'present', weight: 0.84, maxItems: 1 },
    { pos: 'modal', weight: 0.80, maxItems: 3 },
  ],
  'modal': [
    { literal: 'you', weight: 0.90, pos: 'pronoun' },
    { literal: 'I', weight: 0.88, pos: 'pronoun' },
    { literal: 'we', weight: 0.84, pos: 'pronoun' },
    { pos: 'verb', tense: 'base', weight: 0.80, maxItems: 4 },
  ],
  'copula': [
    { pos: 'adj', weight: 0.86, maxItems: 4 },
    { literal: 'on', weight: 0.82, pos: 'prep' },
    { literal: 'here', weight: 0.78, pos: 'adv' },
    { literal: 'ready', weight: 0.76, pos: 'adj', semanticClass: 'comfort' },
  ],
  'verb': [
    { literal: 'please', weight: 0.84, pos: 'reply' },
    { literal: 'right now', weight: 0.82, pos: 'time' },
    { literal: 'later', weight: 0.78, pos: 'time' },
    { literal: 'today', weight: 0.74, pos: 'time' },
  ],
  'noun': [
    { pos: 'copula', number: 'match', tense: 'present', weight: 0.90, maxItems: 1 },
    { literal: 'please', weight: 0.84, pos: 'reply' },
    { literal: 'right now', weight: 0.80, pos: 'time' },
    { literal: 'today', weight: 0.76, pos: 'time' },
  ],
  'adj': [
    { literal: 'right now', weight: 0.90, pos: 'time' },
    { literal: 'today', weight: 0.86, pos: 'time' },
    { literal: 'please', weight: 0.82, pos: 'reply' },
  ],
  'reply': [
    { literal: 'thank you', weight: 0.88, pos: 'reply' },
    { literal: 'maybe later', weight: 0.82, pos: 'reply' },
    { literal: 'right now', weight: 0.78, pos: 'time' },
  ],
  'time': [
    { literal: 'please', weight: 0.92, pos: 'reply' },
    { literal: 'thank you', weight: 0.86, pos: 'reply' },
    { literal: 'maybe later', weight: 0.80, pos: 'reply' },
    { literal: 'okay', weight: 0.76, pos: 'reply' },
  ],
  'possessive': [
    { pos: 'noun', semanticClass: 'body', weight: 0.86, maxItems: 3 },
    { pos: 'noun', semanticClass: 'comfort', weight: 0.84, maxItems: 2 },
    { pos: 'noun', semanticClass: 'person', weight: 0.80, maxItems: 2 },
  ],
  'adv': [
    { literal: 'right now', weight: 0.88, pos: 'time' },
    { literal: 'today', weight: 0.84, pos: 'time' },
    { literal: 'please', weight: 0.80, pos: 'reply' },
  ],
  'det': [
    { pos: 'noun', semanticClass: 'room_control', weight: 0.84, maxItems: 2 },
    { pos: 'noun', semanticClass: 'sport', weight: 0.82, maxItems: 2 },
    { pos: 'noun', semanticClass: 'comfort', weight: 0.80, maxItems: 2 },
    { pos: 'noun', semanticClass: 'place', weight: 0.78, maxItems: 2 },
  ],
  'prep': [
    { literal: 'the', weight: 0.86, pos: 'det' },
    { literal: 'my', weight: 0.82, pos: 'possessive' },
    { pos: 'time', weight: 0.80, maxItems: 3 },
    { pos: 'noun', semanticClass: 'entertainment', weight: 0.78, maxItems: 2 },
  ],
  'wh': [
    { literal: 'is', weight: 0.90, pos: 'copula', number: 'sg' },
    { literal: 'are', weight: 0.88, pos: 'copula', number: 'pl' },
    { literal: 'will', weight: 0.84, pos: 'modal' },
    { literal: 'can', weight: 0.82, pos: 'modal' },
  ],
};

// ---------------------------------------------------------------------------
// Runtime Custom Vocabulary Registry (per-session / caregiver-extensible)
// ---------------------------------------------------------------------------
const matrixCustomVocabMap = new Map();
const matrixBaseVocabMap = new Map();
const matrixBaseVocabByPos = new Map();

function matrixIndexEntry(map, byPos, entry) {
  const key = normalizeMatrixKey(entry.text);
  if (!key) return;
  map.set(key, entry);
  if (byPos) {
    const posKey = entry.pos;
    if (!byPos.has(posKey)) byPos.set(posKey, []);
    byPos.get(posKey).push(entry);
  }
}

export function validateMatrixVocabEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const text = String(entry.text || '').trim();
  const pos = normalizeMatrixKey(entry.pos);
  if (!text || !MATRIX_POS_SET.has(pos)) return null;
  const rawClass = entry.semanticClass ? normalizeMatrixKey(entry.semanticClass) : null;
  const semanticClass = rawClass && MATRIX_SEMANTIC_SET.has(rawClass) ? rawClass : null;
  const rawNum = entry.number ? normalizeMatrixKey(entry.number) : 'sg';
  const number = MATRIX_NUMBER_SET.has(rawNum) ? rawNum : 'sg';
  const rawTense = entry.tense ? normalizeMatrixKey(entry.tense) : null;
  const tense = rawTense && MATRIX_TENSE_SET.has(rawTense) ? rawTense : null;
  const rawFreq = Number(entry.freq);
  const freq = Number.isFinite(rawFreq) && rawFreq > 0 ? Math.min(1, rawFreq) : 0.75;
  return { text, pos, semanticClass, number, tense, freq };
}

for (const raw of MATRIX_VOCAB) {
  const entry = validateMatrixVocabEntry(raw);
  if (entry) matrixIndexEntry(matrixBaseVocabMap, matrixBaseVocabByPos, entry);
}

export function registerMatrixWord(entry) {
  const normalized = validateMatrixVocabEntry(entry);
  if (!normalized) return null;
  matrixCustomVocabMap.set(normalizeMatrixKey(normalized.text), normalized);
  return normalized;
}

export function registerMatrixWords(entries) {
  if (!Array.isArray(entries)) return [];
  const added = [];
  for (const raw of entries) {
    const res = registerMatrixWord(raw);
    if (res) added.push(res);
  }
  return added;
}

export function unregisterMatrixWord(text) {
  return matrixCustomVocabMap.delete(normalizeMatrixKey(text));
}

export function resetMatrixCustomVocab() {
  matrixCustomVocabMap.clear();
}

function matrixBuildExtraMap(extraVocab) {
  if (!extraVocab) return null;
  const map = new Map();
  const list = Array.isArray(extraVocab)
    ? extraVocab
    : (typeof extraVocab === 'object' ? Object.values(extraVocab) : []);
  for (const raw of list) {
    const normalized = validateMatrixVocabEntry(raw);
    if (normalized) map.set(normalizeMatrixKey(normalized.text), normalized);
  }
  return map.size > 0 ? map : null;
}

export function lookupMatrixWord(text, extraVocab = null) {
  const key = normalizeMatrixKey(text);
  if (!key) return null;
  if (extraVocab instanceof Map && extraVocab.has(key)) {
    return extraVocab.get(key);
  }
  if (extraVocab && !(extraVocab instanceof Map)) {
    const extraMap = matrixBuildExtraMap(extraVocab);
    if (extraMap && extraMap.has(key)) return extraMap.get(key);
  }
  if (matrixCustomVocabMap.has(key)) return matrixCustomVocabMap.get(key);
  return matrixBaseVocabMap.get(key) || null;
}

export function getMatrixVocabIndex(extraVocab = null) {
  const merged = new Map(matrixBaseVocabMap);
  for (const [k, v] of matrixCustomVocabMap.entries()) {
    merged.set(k, v);
  }
  const extraMap = extraVocab instanceof Map ? extraVocab : matrixBuildExtraMap(extraVocab);
  if (extraMap) {
    for (const [k, v] of extraMap.entries()) {
      merged.set(k, v);
    }
  }
  return merged;
}

function matrixCleanTokens(tokens) {
  return (Array.isArray(tokens) ? tokens : [])
    .map(t => String(t || '').trim())
    .filter(Boolean);
}

// Match tokens from the end against the vocabulary index (supports 2-word tagged
// entries like "heating pad", "right now", "turn off", "too hot").
function matrixTagSequence(cleanTokens, vocabIndex) {
  const words = cleanTokens.join(' ').split(/\s+/).filter(Boolean);
  const tagged = [];
  let i = words.length - 1;
  while (i >= 0 && tagged.length < 4) {
    let matched = null;
    if (i >= 1) {
      const twoKey = normalizeMatrixKey(`${words[i - 1]} ${words[i]}`);
      if (vocabIndex.has(twoKey)) {
        matched = { word: `${words[i - 1]} ${words[i]}`, key: twoKey, wordCount: 2, entry: vocabIndex.get(twoKey) };
        i -= 2;
      }
    }
    if (!matched) {
      const oneKey = normalizeMatrixKey(words[i]);
      matched = {
        word: words[i],
        key: oneKey,
        wordCount: 1,
        entry: vocabIndex.get(oneKey) || null,
      };
      i -= 1;
    }
    tagged.unshift(matched);
  }
  return { words, tagged };
}

export function hasCustomMatrixVocabToken(tokens, options = {}) {
  const cleanTokens = matrixCleanTokens(tokens);
  if (cleanTokens.length === 0) return false;
  const extraMap = matrixBuildExtraMap(options.vocab || options.customVocab);
  if (!extraMap && matrixCustomVocabMap.size === 0) return false;

  const words = cleanTokens.join(' ').split(/\s+/).filter(Boolean);
  const lastKeys = [];
  for (let n = Math.min(2, words.length); n >= 1; n--) {
    lastKeys.push(normalizeMatrixKey(words.slice(-n).join(' ')));
    if (words.length >= n + 1) {
      lastKeys.push(normalizeMatrixKey(words.slice(-(n + 1), -1).join(' ')));
    }
  }
  for (const key of lastKeys) {
    if (!key) continue;
    if (extraMap && extraMap.has(key)) return true;
    if (matrixCustomVocabMap.has(key)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Layer 1 Query: Exact High-Frequency Phrases & Idioms
// ---------------------------------------------------------------------------
export function getMatrixPhraseMatches(tokens) {
  const cleanTokens = matrixCleanTokens(tokens);
  if (cleanTokens.length === 0) return [];
  const words = cleanTokens.join(' ').split(/\s+/).filter(Boolean);
  const suffixKeys = [];
  for (let n = Math.min(4, words.length); n >= 1; n--) {
    const key = normalizeMatrixKey(words.slice(-n).join(' '));
    if (key && !suffixKeys.includes(key)) suffixKeys.push(key);
  }
  const matches = [];
  const seen = new Set();
  for (const key of suffixKeys) {
    const list = MATRIX_PHRASE_LAYERS[key];
    if (!Array.isArray(list)) continue;
    const wc = key.split(/\s+/).length;
    const matchedContext = words.slice(words.length - wc).join(' ');
    for (const item of list) {
      const norm = normalizeMatrixKey(item.text);
      if (seen.has(norm)) continue;
      seen.add(norm);
      matches.push({
        text: item.text,
        weight: item.weight,
        layer: 1,
        source: 'matrix_phrase',
        baseScore: matrixRoundScore(MATRIX_LAYER_WEIGHTS.EXACT_PHRASE + item.weight * MATRIX_LAYER_WEIGHTS.PHRASE_SCALE),
        matchedContext,
        slot: key,
        pos: item.pos || null,
        semanticClass: item.semanticClass || null,
      });
    }
  }
  return matches;
}

// ---------------------------------------------------------------------------
// Layer 2 Query: Tagged Vocabulary × Grammar-Slot Transition Matrix
// ---------------------------------------------------------------------------
function matrixBuildSlotVariants(entry) {
  if (!entry) return [];
  const variants = [];
  const { pos, semanticClass, number, tense } = entry;
  if (semanticClass && number && number !== 'any') {
    variants.push(`${pos}:${semanticClass}:${number}`);
  }
  if (semanticClass && tense) {
    variants.push(`${pos}:${semanticClass}:${tense}`);
  }
  if (semanticClass) {
    variants.push(`${pos}:${semanticClass}`);
  }
  if (pos === 'copula' && entry.text) {
    variants.push(`${pos}:${normalizeMatrixKey(entry.text)}`);
  }
  if (number && number !== 'any') {
    variants.push(`${pos}:${number}`);
  }
  if (tense) {
    variants.push(`${pos}:${tense}`);
  }
  variants.push(pos);
  return variants;
}

function matrixNumberMatches(candidateNumber, triggerNumber) {
  if (!triggerNumber || triggerNumber === 'any') return true;
  if (!candidateNumber || candidateNumber === 'any') return true;
  if (triggerNumber === 'uncount') return candidateNumber === 'sg' || candidateNumber === 'uncount';
  return candidateNumber === triggerNumber;
}

function matrixResolveSlotCandidates(rule, triggerEntry, vocabPool) {
  if (rule.literal) {
    return [{
      text: rule.literal,
      weight: rule.weight,
      pos: rule.pos || null,
      semanticClass: rule.semanticClass || null,
    }];
  }
  const desiredPos = rule.pos;
  if (!desiredPos) return [];
  const candidates = (vocabPool.get(desiredPos) || []).filter(c => {
    if (rule.semanticClass && c.semanticClass !== rule.semanticClass) return false;
    if (rule.tense && c.tense !== rule.tense) return false;
    if (rule.number === 'match') {
      if (!matrixNumberMatches(c.number, triggerEntry?.number)) return false;
    } else if (rule.number && rule.number !== 'any') {
      if (!matrixNumberMatches(c.number, rule.number)) return false;
    }
    return true;
  });

  candidates.sort((a, b) => (b.freq || 0.7) - (a.freq || 0.7));
  const maxItems = Number.isInteger(rule.maxItems) && rule.maxItems > 0 ? rule.maxItems : 4;
  return candidates.slice(0, maxItems).map((c, idx) => ({
    text: c.text,
    weight: Math.max(0.1, rule.weight - idx * 0.03),
    pos: c.pos,
    semanticClass: c.semanticClass || null,
  }));
}

function matrixFindContextRuleKeys(tagged) {
  const keys = [];
  const len = tagged.length;
  if (len === 0) return keys;

  const last = tagged[len - 1];
  if (!last.entry) return keys;

  // 1. Trigram slot keys
  if (len >= 3 && tagged[len - 3].entry && tagged[len - 2].entry) {
    const t3 = matrixBuildSlotVariants(tagged[len - 3].entry);
    const t2 = matrixBuildSlotVariants(tagged[len - 2].entry);
    const t1 = matrixBuildSlotVariants(last.entry);
    const wc = tagged[len - 3].wordCount + tagged[len - 2].wordCount + last.wordCount;
    for (const a of t3) {
      for (const b of t2) {
        for (const c of t1) {
          const k = `${a}>${b}>${c}`;
          if (MATRIX_SLOT_TRANSITIONS[k]) {
            keys.push({ key: k, wordCount: wc, tierBoost: 0.14 });
          }
        }
      }
    }
  }

  // 2. Bigram slot keys
  if (len >= 2 && tagged[len - 2].entry) {
    const t2 = matrixBuildSlotVariants(tagged[len - 2].entry);
    const t1 = matrixBuildSlotVariants(last.entry);
    const wc = tagged[len - 2].wordCount + last.wordCount;
    for (const a of t2) {
      for (const b of t1) {
        const k = `${a}>${b}`;
        if (MATRIX_SLOT_TRANSITIONS[k]) {
          keys.push({ key: k, wordCount: wc, tierBoost: 0.08 });
        }
      }
    }
  }

  // 3. Unigram slot keys (preferring most specific pos:semanticClass:number -> pos:semanticClass -> pos)
  const t1 = matrixBuildSlotVariants(last.entry);
  for (let i = 0; i < t1.length; i++) {
    const k = t1[i];
    if (MATRIX_SLOT_TRANSITIONS[k]) {
      const specificityBoost = k.includes(':') ? (k.split(':').length >= 3 ? 0.05 : 0.03) : 0.0;
      keys.push({ key: k, wordCount: last.wordCount, tierBoost: specificityBoost });
    }
  }

  return keys;
}

function matrixFindSubjectEntryForAgreement(tagged) {
  if (tagged.length === 0) return null;
  const last = tagged[tagged.length - 1];
  if (last.entry && (last.entry.pos === 'noun' || last.entry.pos === 'pronoun')) {
    return last.entry;
  }
  return last.entry;
}

function matrixBuildVocabByPos(extraVocab) {
  if (!extraVocab && matrixCustomVocabMap.size === 0) {
    return matrixBaseVocabByPos;
  }
  const byPos = new Map();
  for (const [pos, arr] of matrixBaseVocabByPos.entries()) {
    byPos.set(pos, arr.slice());
  }
  for (const entry of matrixCustomVocabMap.values()) {
    if (!byPos.has(entry.pos)) byPos.set(entry.pos, []);
    byPos.get(entry.pos).push(entry);
  }
  const extraMap = matrixBuildExtraMap(extraVocab);
  if (extraMap) {
    for (const entry of extraMap.values()) {
      if (!byPos.has(entry.pos)) byPos.set(entry.pos, []);
      byPos.get(entry.pos).push(entry);
    }
  }
  return byPos;
}

export function getMatrixGrammarMatches(tokens, options = {}) {
  const cleanTokens = matrixCleanTokens(tokens);
  if (cleanTokens.length === 0) return [];
  const extraVocab = options.vocab || options.customVocab || null;
  const vocabIndex = getMatrixVocabIndex(extraVocab);
  const { words, tagged } = matrixTagSequence(cleanTokens, vocabIndex);
  const matchedKeys = matrixFindContextRuleKeys(tagged);
  if (matchedKeys.length === 0) return [];

  const vocabPool = matrixBuildVocabByPos(extraVocab);
  const agreementEntry = matrixFindSubjectEntryForAgreement(tagged);
  const seen = new Set();
  const matches = [];

  for (const { key, wordCount, tierBoost } of matchedKeys) {
    const rules = MATRIX_SLOT_TRANSITIONS[key];
    const matchedContext = words.slice(Math.max(0, words.length - wordCount)).join(' ');
    for (const rule of rules) {
      const resolved = matrixResolveSlotCandidates(rule, agreementEntry, vocabPool);
      for (const cand of resolved) {
        const norm = normalizeMatrixKey(cand.text);
        if (!norm || seen.has(norm)) continue;
        seen.add(norm);
        const effWeight = Math.min(1.25, cand.weight + tierBoost);
        matches.push({
          text: cand.text,
          weight: matrixRoundScore(effWeight),
          layer: 2,
          source: 'matrix_grammar',
          baseScore: matrixRoundScore(MATRIX_LAYER_WEIGHTS.GRAMMAR_SLOT + effWeight * MATRIX_LAYER_WEIGHTS.GRAMMAR_SCALE),
          matchedContext,
          slot: key,
          pos: cand.pos || null,
          semanticClass: cand.semanticClass || null,
        });
      }
    }
  }

  return matches;
}

// ---------------------------------------------------------------------------
// Layer 3 Helper: Private On-Device Learned Transition Frequency Boost
// ---------------------------------------------------------------------------
export function computeLearnedBoost(count) {
  const n = Number(count) || 0;
  if (n <= 0) return 0;
  return matrixRoundScore(Math.log1p(n) * MATRIX_LAYER_WEIGHTS.LEARNED_BOOST_FACTOR);
}

function matrixCollectLearnedCounts(words, learnedTransitions) {
  const counts = new Map(); // normText -> { text, count, matchedContext }
  if (!learnedTransitions || typeof learnedTransitions !== 'object') return counts;

  const keys = [];
  const seenKeys = new Set();
  for (let n = Math.min(2, words.length); n >= 1; n--) {
    const key = normalizeMatrixKey(words.slice(-n).join(' '));
    if (key && !seenKeys.has(key)) {
      seenKeys.add(key);
      keys.push({ key, wc: n });
    }
  }

  for (const { key, wc } of keys) {
    const bucket = learnedTransitions[key];
    if (!bucket || typeof bucket !== 'object') continue;
    const matchedContext = words.slice(words.length - wc).join(' ');
    for (const [nextPhrase, rawCount] of Object.entries(bucket)) {
      const count = Number(rawCount) || 0;
      if (count <= 0) continue;
      const cleaned = String(nextPhrase || '').trim();
      const norm = normalizeMatrixKey(cleaned);
      if (!norm) continue;
      const prev = counts.get(norm);
      if (prev) {
        prev.count += count;
      } else {
        counts.set(norm, { text: cleaned, count, matchedContext });
      }
    }
  }
  return counts;
}

// ---------------------------------------------------------------------------
// Combined 3-Layer Matrix Engine
// ---------------------------------------------------------------------------
export function getMatrixPredictions(tokens, options = {}) {
  const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 24;
  const cleanTokens = matrixCleanTokens(tokens);
  if (cleanTokens.length === 0) return [];

  const words = cleanTokens.join(' ').split(/\s+/).filter(Boolean);
  const lastWord = normalizeMatrixKey(words[words.length - 1]);
  const lastTileKey = normalizeMatrixKey(cleanTokens[cleanTokens.length - 1]);
  const learnedCounts = matrixCollectLearnedCounts(words, options.learnedTransitions);

  const byKey = new Map();
  const upsert = (cand) => {
    const norm = normalizeMatrixKey(cand.text);
    if (!norm || norm === lastTileKey) return;
    const firstCandWord = norm.split(/\s+/)[0] || '';
    if (lastWord && firstCandWord === lastWord) return;
    const learnedInfo = learnedCounts.get(norm);
    const learnedCount = learnedInfo ? learnedInfo.count : 0;
    const learnedBoost = computeLearnedBoost(learnedCount);
    const score = matrixRoundScore(cand.baseScore + learnedBoost);

    const existing = byKey.get(norm);
    if (!existing) {
      byKey.set(norm, {
        text: cand.text,
        layer: cand.layer,
        source: cand.source,
        baseScore: cand.baseScore,
        learnedCount,
        learnedBoost,
        score,
        matchedContext: cand.matchedContext,
        slot: cand.slot || null,
        pos: cand.pos || null,
        semanticClass: cand.semanticClass || null,
      });
    } else if (score > existing.score) {
      byKey.set(norm, {
        ...existing,
        ...cand,
        learnedCount,
        learnedBoost,
        score,
      });
    }
  };

  // Layer 1: Exact high-frequency phrases & idioms
  const phraseMatches = getMatrixPhraseMatches(cleanTokens);
  for (const m of phraseMatches) upsert(m);

  // Layer 2: Tagged vocabulary × grammar-slot transition matrix
  const grammarMatches = getMatrixGrammarMatches(cleanTokens, options);
  for (const m of grammarMatches) upsert(m);

  // Layer 3: Pure on-device learned transitions not already in Layers 1–2
  for (const [norm, info] of learnedCounts.entries()) {
    if (byKey.has(norm)) continue;
    upsert({
      text: info.text,
      layer: 3,
      source: 'learned',
      baseScore: MATRIX_LAYER_WEIGHTS.LEARNED_ONLY,
      matchedContext: info.matchedContext,
      slot: 'learned',
      pos: null,
      semanticClass: null,
    });
  }

  const ranked = [...byKey.values()];
  ranked.sort((a, b) => b.score - a.score || a.layer - b.layer);
  return ranked.slice(0, limit);
}

export function getMatrixContextLabel(tokens, options = {}) {
  const cleanTokens = matrixCleanTokens(tokens);
  if (cleanTokens.length === 0) return null;

  const phraseMatches = getMatrixPhraseMatches(cleanTokens);
  if (phraseMatches.length > 0) {
    return phraseMatches[0].matchedContext;
  }

  const grammarMatches = getMatrixGrammarMatches(cleanTokens, options);
  if (grammarMatches.length > 0) {
    // Prefer the longest (most specific trigram/bigram) matched context
    let best = grammarMatches[0];
    for (const m of grammarMatches) {
      const mLen = m.matchedContext.split(/\s+/).length;
      const bLen = best.matchedContext.split(/\s+/).length;
      if (mLen > bLen || (mLen === bLen && m.baseScore > best.baseScore)) {
        best = m;
      }
    }
    return best.matchedContext;
  }

  return null;
}
