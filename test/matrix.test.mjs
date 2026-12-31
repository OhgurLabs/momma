import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

import {
  MATRIX_POS_TAGS,
  MATRIX_SEMANTIC_CLASSES,
  MATRIX_LAYER_WEIGHTS,
  MATRIX_VOCAB,
  MATRIX_SLOT_TRANSITIONS,
  validateMatrixVocabEntry,
  registerMatrixWord,
  registerMatrixWords,
  unregisterMatrixWord,
  resetMatrixCustomVocab,
  lookupMatrixWord,
  hasCustomMatrixVocabToken,
  getMatrixPhraseMatches,
  getMatrixGrammarMatches,
  getMatrixPredictions,
  getMatrixContextLabel,
  computeLearnedBoost,
} from '../matrix.js';

import {
  getPredictions,
  getPredictionContextLabel,
  recordLearnedSentence,
} from '../predictions.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

describe('Semantic-Grammar Transition Matrix — Structure & Registry', () => {
  afterEach(() => {
    resetMatrixCustomVocab();
  });

  it('exposes all 13 required POS tags and all 10 semantic classes with matrix coverage', () => {
    const expectedPos = [
      'pronoun', 'modal', 'copula', 'verb', 'noun', 'adj',
      'reply', 'time', 'possessive', 'adv', 'det', 'prep', 'wh',
    ];
    const expectedClasses = [
      'sport', 'food', 'drink', 'body', 'comfort',
      'feeling', 'entertainment', 'person', 'place', 'room_control',
    ];

    assert.deepEqual([...MATRIX_POS_TAGS].sort(), [...expectedPos].sort());
    assert.deepEqual([...MATRIX_SEMANTIC_CLASSES].sort(), [...expectedClasses].sort());

    const seenPos = new Set(MATRIX_VOCAB.map(v => v.pos));
    const seenClasses = new Set(MATRIX_VOCAB.map(v => v.semanticClass).filter(Boolean));
    for (const p of expectedPos) {
      assert.ok(seenPos.has(p), `MATRIX_VOCAB missing pos "${p}"`);
      assert.ok(Array.isArray(MATRIX_SLOT_TRANSITIONS[p]), `MATRIX_SLOT_TRANSITIONS missing pos "${p}"`);
    }
    for (const sc of expectedClasses) {
      assert.ok(seenClasses.has(sc), `MATRIX_VOCAB missing semanticClass "${sc}"`);
    }
  });

  it('validates, registers, looks up, and removes custom tagged words safely', () => {
    assert.equal(validateMatrixVocabEntry(null), null);
    assert.equal(validateMatrixVocabEntry({ text: '', pos: 'noun' }), null);
    assert.equal(validateMatrixVocabEntry({ text: 'foo', pos: 'unknown_pos' }), null);

    const added = registerMatrixWord({
      text: 'Pickleball',
      pos: 'noun',
      semanticClass: 'sport',
      number: 'sg',
      freq: 0.9,
    });
    assert.ok(added);
    assert.equal(lookupMatrixWord('pickleball')?.semanticClass, 'sport');
    assert.equal(hasCustomMatrixVocabToken(['pickleball']), true);
    assert.equal(hasCustomMatrixVocabToken(['water']), false);

    assert.equal(unregisterMatrixWord('pickleball'), true);
    assert.equal(lookupMatrixWord('pickleball'), null);

    const batch = registerMatrixWords([
      { text: 'tamales', pos: 'noun', semanticClass: 'food', number: 'pl' },
      { text: 'invalid', pos: 'bad' },
    ]);
    assert.equal(batch.length, 1);
    assert.equal(lookupMatrixWord('tamales')?.number, 'pl');
  });
});

describe('Semantic-Grammar Transition Matrix — 3 Ranked Layers', () => {
  it('ranks Layer 1 exact phrases & idioms ahead of unboosted Layer 2 grammar slots', () => {
    const preds = getMatrixPredictions(['That', 'sounds']);
    assert.ok(preds.length > 0);
    assert.equal(preds[0].layer, 1);
    assert.equal(preds[0].source, 'matrix_phrase');
    assert.equal(preds[0].text, 'good');
    assert.ok(preds[0].baseScore >= MATRIX_LAYER_WEIGHTS.EXACT_PHRASE);

    const layer1 = preds.filter(p => p.layer === 1);
    const layer2 = preds.filter(p => p.layer === 2);
    assert.ok(layer1.length >= 5, 'Expected multiple Layer 1 phrase matches for "That sounds"');
    assert.ok(layer2.length >= 1, 'Expected Layer 2 grammar fallback entries');
    assert.ok(
      Math.min(...layer1.map(p => p.baseScore)) > Math.max(...layer2.map(p => p.baseScore)),
      'Layer 1 baseScores must strictly outrank Layer 2 baseScores',
    );
  });

  it('produces Layer 1 exact phrase chains for multi-word idioms', () => {
    const notRight = getMatrixPhraseMatches(['Not', 'right']).map(m => m.text);
    assert.equal(notRight[0], 'now');

    const notRightNow = getMatrixPhraseMatches(['Not', 'right', 'now']).map(m => m.text);
    assert.ok(notRightNow.includes('maybe later'));

    const maybe = getMatrixPhraseMatches(['Maybe']).map(m => m.text);
    assert.equal(maybe[0], 'later');
    assert.ok(maybe.includes('tomorrow'));
    assert.ok(maybe.includes('after I rest'));

    const idLike = getMatrixPhraseMatches(["I'd", 'like']).map(m => m.text);
    assert.equal(idLike[0], 'to');
  });

  it('applies Layer 3 private on-device learnedTransitions frequency boost', () => {
    assert.equal(computeLearnedBoost(0), 0);
    assert.ok(computeLearnedBoost(5) > computeLearnedBoost(1));

    const baseline = getMatrixPredictions(['That', 'sounds']);
    const tooLoudBase = baseline.find(p => p.text === 'too loud');
    assert.ok(tooLoudBase);
    assert.equal(tooLoudBase.learnedBoost, 0);

    // Boost an existing Layer 1 candidate so it overtakes the default top choice
    const learned = {
      'that sounds': {
        'too loud': 8,
        'horchata': 2,
      },
    };
    const boosted = getMatrixPredictions(['That', 'sounds'], { learnedTransitions: learned });
    const tooLoudBoosted = boosted.find(p => p.text === 'too loud');
    assert.ok(tooLoudBoosted);
    assert.equal(tooLoudBoosted.learnedCount, 8);
    assert.ok(tooLoudBoosted.learnedBoost > 0);
    assert.ok(tooLoudBoosted.score > tooLoudBase.score);
    assert.equal(boosted[0].text, 'too loud', 'High-frequency learned choice should climb to #1');

    // Pure Layer 3 entry not present in Layer 1 or Layer 2
    const pureLearned = boosted.find(p => p.text === 'horchata');
    assert.ok(pureLearned);
    assert.equal(pureLearned.layer, 3);
    assert.equal(pureLearned.source, 'learned');
    assert.equal(pureLearned.learnedCount, 2);
    assert.ok(pureLearned.learnedBoost > 0);
  });

  it('does not leak duplicate adjacent words or repeat the last token', () => {
    const preds = getMatrixPredictions(['right', 'now']);
    for (const p of preds) {
      assert.notEqual(p.text.toLowerCase(), 'now');
      assert.notEqual(p.text.toLowerCase().split(/\s+/)[0], 'now');
    }
  });
});

describe('Semantic-Grammar Transition Matrix — Automatic 4–5 Word Chain Inheritance', () => {
  afterEach(() => {
    resetMatrixCustomVocab();
  });

  // One completely unseen custom word for EVERY single one of the 10 semantic classes
  const customChainCases = [
    {
      entry: { text: 'pickleball', pos: 'noun', semanticClass: 'sport', number: 'sg' },
      steps: ['is', 'on', 'TV', 'tonight'],
    },
    {
      entry: { text: 'tamales', pos: 'noun', semanticClass: 'food', number: 'pl' },
      steps: ['are', 'ready', 'for dinner', 'please'],
    },
    {
      entry: { text: 'horchata', pos: 'noun', semanticClass: 'drink', number: 'uncount' },
      steps: ['is', 'cold', 'right now', 'please'],
    },
    {
      entry: { text: 'elbow', pos: 'noun', semanticClass: 'body', number: 'sg' },
      steps: ['hurts', 'right now', 'please'],
    },
    {
      entry: { text: 'heating pad', pos: 'noun', semanticClass: 'comfort', number: 'sg' },
      steps: ['is', 'too hot', 'right now', 'please'],
    },
    {
      entry: { text: 'anxious', pos: 'adj', semanticClass: 'feeling' },
      steps: ['right now', 'please', 'thank you'],
    },
    {
      entry: { text: 'jeopardy', pos: 'noun', semanticClass: 'entertainment', number: 'sg' },
      steps: ['is', 'on', 'TV', 'tonight'],
    },
    {
      entry: { text: 'grandma', pos: 'noun', semanticClass: 'person', number: 'sg' },
      steps: ['is', 'coming', 'today', 'please'],
    },
    {
      entry: { text: 'porch', pos: 'noun', semanticClass: 'place', number: 'sg' },
      steps: ['is', 'quiet', 'right now', 'please'],
    },
    {
      entry: { text: 'humidifier', pos: 'noun', semanticClass: 'room_control', number: 'sg' },
      steps: ['is', 'too loud', 'right now', 'please'],
    },
  ];

  it('inherits valid 4–5 word chains across all 10 semantic classes without manual pair rules', () => {
    const coveredClasses = new Set();
    for (const { entry, steps } of customChainCases) {
      coveredClasses.add(entry.semanticClass);
      const tokens = [entry.text];
      for (const expectedNext of steps) {
        const preds = getMatrixPredictions(tokens, { vocab: [entry], limit: 12 });
        const texts = preds.map(p => p.text);
        assert.ok(
          texts.includes(expectedNext),
          `[${entry.semanticClass}] Expected "${expectedNext}" after ${JSON.stringify(tokens)}, got ${JSON.stringify(texts)}`,
        );
        tokens.push(expectedNext);
      }
      assert.ok(tokens.length >= 4 && tokens.length <= 5, `Expected 4–5 word chain for ${entry.semanticClass}, got ${JSON.stringify(tokens)}`);
    }
    assert.equal(coveredClasses.size, 10, 'Must test all 10 semantic classes');
  });

  it('enforces singular vs plural agreement for newly tagged custom words', () => {
    const sgFood = { text: 'lasagna', pos: 'noun', semanticClass: 'food', number: 'sg' };
    const plFood = { text: 'pierogi', pos: 'noun', semanticClass: 'food', number: 'pl' };
    const sgBody = { text: 'ankle', pos: 'noun', semanticClass: 'body', number: 'sg' };
    const plBody = { text: 'wrists', pos: 'noun', semanticClass: 'body', number: 'pl' };

    const afterSgFood = getMatrixGrammarMatches(['lasagna'], { vocab: [sgFood] }).map(m => m.text);
    const afterPlFood = getMatrixGrammarMatches(['pierogi'], { vocab: [plFood] }).map(m => m.text);
    assert.equal(afterSgFood[0], 'is');
    assert.equal(afterPlFood[0], 'are');

    const afterSgBody = getMatrixGrammarMatches(['ankle'], { vocab: [sgBody] }).map(m => m.text);
    const afterPlBody = getMatrixGrammarMatches(['wrists'], { vocab: [plBody] }).map(m => m.text);
    assert.equal(afterSgBody[0], 'hurts');
    assert.equal(afterPlBody[0], 'hurt');
  });

  it('inherits semantic-class chains for custom verbs and adjectives via tense/pos tags', () => {
    const stretch = { text: 'stretch', pos: 'verb', semanticClass: 'body', tense: 'base' };
    const afterStretch = getMatrixPredictions(['stretch'], { vocab: [stretch] }).map(p => p.text);
    assert.ok(afterStretch.includes('my'));
    assert.ok(afterStretch.includes('slowly'));
    assert.ok(afterStretch.includes('right now'));

    const cozy = { text: 'cozy', pos: 'adj', semanticClass: 'comfort' };
    const afterCozy = getMatrixPredictions(['cozy'], { vocab: [cozy] }).map(p => p.text);
    assert.ok(afterCozy.includes('right now'));
    assert.ok(afterCozy.includes('please'));
  });
});

describe('predictions.js Wiring & Precedence Preservation', () => {
  afterEach(() => {
    resetMatrixCustomVocab();
  });

  it('wires Layer 1 phrases and Layer 2 custom words into getPredictions() and getPredictionContextLabel()', () => {
    // PREDICTION_RULES takes precedence over Layer 1 matrix phrase for shared answer starters
    const thatSounds = getPredictions(['That', 'sounds']);
    assert.equal(thatSounds[0].text, 'good');
    assert.equal(thatSounds[0].source, 'rule');
    assert.equal(getPredictionContextLabel(['That', 'sounds']), 'That sounds');

    const notRight = getPredictions(['Not', 'right']);
    assert.equal(notRight[0].text, 'now');
    assert.equal(notRight[0].source, 'rule');
    assert.equal(getPredictionContextLabel(['Not', 'right']), 'Not right');

    // Layer 1 matrix-only phrases surface directly through predictions.js
    const letMe = getPredictions(['Let', 'me']);
    assert.equal(letMe[0].text, 'think');
    assert.equal(letMe[0].source, 'matrix_phrase');
    assert.equal(getPredictionContextLabel(['Let', 'me']), 'Let me');

    const waitA = getPredictions(['Wait', 'a']);
    assert.equal(waitA[0].text, 'minute');
    assert.equal(waitA[0].source, 'matrix_phrase');
    assert.equal(getPredictionContextLabel(['Wait', 'a']), 'Wait a');

    // Layer 2 custom tagged word surfaced through predictions.js
    const vocab = [{ text: 'pickleball', pos: 'noun', semanticClass: 'sport', number: 'sg' }];
    const afterPickleball = getPredictions(['pickleball'], { vocab });
    assert.equal(afterPickleball[0].text, 'is');
    assert.equal(afterPickleball[0].source, 'matrix_grammar');
    assert.equal(getPredictionContextLabel(['pickleball'], { vocab }), 'pickleball');

    const afterPickleballIs = getPredictions(['pickleball', 'is'], { vocab });
    assert.equal(afterPickleballIs[0].text, 'on');
    assert.equal(afterPickleballIs[0].source, 'matrix_grammar');
    assert.equal(getPredictionContextLabel(['pickleball', 'is'], { vocab }), 'pickleball is');
  });

  it('preserves customRules, peopleList, learnedTransitions, and grammar guard precedence', () => {
    // customRules always wins over Layer 1 matrix phrase
    const customOverride = getPredictions(['That', 'sounds'], {
      customRules: { 'that sounds': ['awesome'] },
    });
    assert.equal(customOverride[0].text, 'awesome');
    assert.equal(customOverride[0].source, 'custom');

    // learnedTransitions still promotes direct learned phrase
    const learned = recordLearnedSentence({}, ['That', 'sounds', 'hilarious']);
    const learnedOverride = getPredictions(['That', 'sounds'], { learnedTransitions: learned });
    assert.equal(learnedOverride[0].text, 'hilarious');
    assert.equal(learnedOverride[0].source, 'learned');

    // Statement/question grammar guards remain intact
    const canHe = getPredictions(['Can', 'he']).map(p => p.text);
    assert.ok(!canHe.includes('is'));
    assert.ok(!canHe.includes('was'));
    assert.equal(getPredictionContextLabel(['When', 'might']), 'When might');
    assert.equal(getPredictionContextLabel(['They', 'must']), 'They must');
    assert.equal(getPredictionContextLabel(['You', 'are']), 'You are');

    // peopleList precedence preserved
    const callPreds = getPredictions(['Call'], { peopleList: ['Pops', 'Nana'] });
    assert.equal(callPreds[0].text, 'Pops');
    assert.equal(callPreds[0].source, 'people');
  });

  it('returns null context label from getMatrixContextLabel for unknown untagged tokens', () => {
    assert.equal(getMatrixContextLabel([]), null);
    assert.equal(getMatrixContextLabel(['zzz_unknown_token_xyz']), null);
  });
});

describe('Offline Packaging & 0ms Execution Guarantee', () => {
  it('registers ./matrix.js in sw.js and bundles cleanly in scripts/build-offline.mjs', () => {
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    assert.match(sw, /['"]\.\/matrix\.js['"]/);
    assert.doesNotMatch(sw, /momma-voice-v19/);

    const buildScript = fs.readFileSync(path.join(ROOT, 'scripts', 'build-offline.mjs'), 'utf8');
    assert.match(buildScript, /matrix\.js/);
    assert.match(
      buildScript,
      /for\s*\(\s*const\s+name\s+of\s+\[[\s\S]*?'LICENSE'[\s\S]*?'ADDITIONAL-PERMISSIONS\.md'[\s\S]*?'NOTICE'[\s\S]*?\]\)\s*\{[\s\S]*?copyFileSync\(\s*path\.join\(\s*root\s*,\s*name\s*\)\s*,\s*path\.join\(\s*root\s*,\s*'dist'\s*,\s*name\s*\)\s*\)/,
      'build-offline.mjs must copy LICENSE, ADDITIONAL-PERMISSIONS.md, and NOTICE into dist/'
    );
  });

  it('copies matrix.js in GitHub Pages copy_app() so deploy does not 404 the module', () => {
    const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'pages.yml'), 'utf8');
    const copyApp = workflow.match(/copy_app\(\)\s*\{[\s\S]*?\n\s*\}/);
    assert.ok(copyApp, 'copy_app() function must exist in pages.yml');
    assert.match(
      copyApp[0],
      /\bmatrix\.js\b/,
      'copy_app() must copy matrix.js (predictions.js imports it; sw.js precaches it)'
    );
    for (const name of ['LICENSE', 'ADDITIONAL-PERMISSIONS.md', 'NOTICE']) {
      assert.ok(
        copyApp[0].includes(name),
        `copy_app() must copy ${name} alongside the app`
      );
    }
  });

  it('executes offline in sub-millisecond average time (0ms class) with no network/DOM calls', () => {
    const vocab = [
      { text: 'pickleball', pos: 'noun', semanticClass: 'sport', number: 'sg' },
      { text: 'tamales', pos: 'noun', semanticClass: 'food', number: 'pl' },
    ];
    const learned = { 'that sounds': { great: 4, nice: 2 }, pickleball: { tonight: 3 } };
    const samples = [
      ['That', 'sounds'],
      ['Not', 'right', 'now'],
      ['Maybe'],
      ['pickleball'],
      ['pickleball', 'is'],
      ['pickleball', 'is', 'on'],
      ['tamales'],
      ['tamales', 'are'],
    ];

    const iterations = 600;
    const t0 = performance.now();
    for (let i = 0; i < iterations; i++) {
      const res = getMatrixPredictions(samples[i % samples.length], {
        vocab,
        learnedTransitions: learned,
      });
      assert.ok(res.length > 0);
    }
    const elapsedMs = performance.now() - t0;
    const avgMs = elapsedMs / iterations;
    assert.ok(avgMs < 0.5, `Expected sub-millisecond average latency, got ${avgMs.toFixed(4)}ms/call`);
  });
});
