#!/usr/bin/env node
// Momma Voice — Deterministic 4-to-5 Word Chain Generator & Linguistic Anomaly Gate
// Run fast deterministic audit: node scripts/audit-chains.mjs --no-browser
// Reusable exports are imported directly by test/predictions.test.mjs.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CATEGORY_BOARDS,
  DEFAULT_PEOPLE,
  PREDICTION_RULES,
  formatSentence,
  getPredictionContextLabel,
  getPredictions,
  normalizeKey,
} from '../predictions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const REPORT_DIR = path.join(ROOT_DIR, 'audit-reports', 'latest');
const CHAINS_JSON_PATH = path.join(REPORT_DIR, 'chains.json');

export const ENGLISH_AUDIT_BOARDS = [
  'starters',
  'statements',
  'questions',
  'momma',
  'urgent',
  'people',
  'tv',
];

export const DECLARATIVE_SUBJECT_AUX_PAIRS = [
  // Subject + Copula (present & past)
  ['You', 'are'], ['We', 'are'], ['They', 'are'],
  ['I', 'am'], ['He', 'is'], ['She', 'is'], ['It', 'is'],
  ['That', 'is'], ['This', 'is'], ['There', 'is'], ['There', 'are'],
  ['I', 'was'], ['You', 'were'], ['We', 'were'], ['They', 'were'],
  ['He', 'was'], ['She', 'was'], ['It', 'was'], ['This', 'was'],
  ['Dad', 'is'], ['Mom', 'is'], ['Dad', 'was'],
  ['The', 'doctor', 'is'], ['The', 'nurse', 'is'], ['The', 'therapist', 'is'],
  ['The', 'results', 'are'], ['My', 'glasses', 'are'],
  // Subject + Modal
  ['I', 'can'], ['You', 'can'], ['We', 'can'], ['They', 'can'], ['He', 'can'], ['She', 'can'], ['It', 'can'],
  ['I', 'could'], ['You', 'could'], ['We', 'could'], ['They', 'could'], ['He', 'could'], ['She', 'could'], ['It', 'could'],
  ['I', 'will'], ['You', 'will'], ['We', 'will'], ['They', 'will'], ['He', 'will'], ['She', 'will'], ['It', 'will'],
  ['I', 'would'], ['You', 'would'], ['We', 'would'], ['They', 'would'], ['He', 'would'], ['She', 'would'], ['It', 'would'],
  ['I', 'should'], ['You', 'should'], ['We', 'should'], ['They', 'should'], ['He', 'should'], ['She', 'should'], ['It', 'should'],
  ['Dad', 'can'], ['The', 'doctor', 'will'], ['The', 'nurse', 'should'],
  // Subject + have / has / had
  ['I', 'have'], ['You', 'have'], ['We', 'have'], ['They', 'have'], ['He', 'has'], ['She', 'has'], ['It', 'has'],
  ['I', 'had'], ['You', 'had'], ['We', 'had'], ['They', 'had'], ['He', 'had'], ['She', 'had'], ['It', 'had'],
  // Subject + do / does / did
  ['I', 'do'], ['You', 'do'], ['We', 'do'], ['They', 'do'], ['He', 'does'], ['She', 'does'], ['It', 'does'],
  ['I', 'did'], ['You', 'did'], ['We', 'did'], ['They', 'did'], ['He', 'did'], ['She', 'did'], ['It', 'did'],
  ['The', 'medicine', 'does'],
];

export const INTERROGATIVE_WH_TRIPLETS = [
  ['When', 'will', 'I'],
  ['When', 'will', 'the'],
  ['When', 'will', 'the', 'doctor'],
  ['When', 'will', 'Dad'],
  ['When', 'is', 'the'],
  ['What', 'did', 'the'],
  ['What', 'did', 'the', 'doctor'],
  ['What', 'are', 'you'],
  ['What', 'are', 'we'],
  ['What', 'are', 'they'],
  ['What', 'is', 'that'],
  ['What', 'is', 'this'],
  ['What', 'time', 'is', 'it'],
  ['What', 'time', 'will'],
  ['Where', 'is', 'my'],
  ['Where', 'is', 'that'],
  ['Where', 'are', 'you'],
  ['Where', 'are', 'my'],
  ['Who', 'is', 'that'],
  ['Who', 'is', 'coming'],
  ['How', 'is', 'that'],
  ['How', 'long', 'is'],
  ['Why', 'is', 'that'],
  ['Why', 'are', 'you'],
  ['Why', 'did', 'you'],
  ['Can', 'you', 'help', 'me'],
  ['Can', 'you', 'call'],
  ['Can', 'I', 'have'],
  ['Did', 'the', 'doctor'],
  ['Have', 'you', 'called'],
];

export const OBJECT_PRONOUN_CHAINS = [
  ['I', 'want', 'to', 'tell', 'you'],
  ['Can', 'you', 'help', 'me'],
  ['Please', 'call', 'Dad'],
  ['Please', 'tell', 'Dad'],
  ['Please', 'ask', 'him'],
  ['Please', 'ask', 'her'],
  ['Please', 'tell', 'them'],
  ['Please', 'tell', 'us'],
  ['Come', 'with', 'me'],
  ['Wait', 'for', 'us'],
  ['Talk', 'to', 'you'],
  ['I', 'love', 'you'],
  ['I', 'miss', 'you'],
  ['I', 'want', 'to', 'see', 'them'],
  ['Thank', 'you'],
  ['I', 'need', 'you'],
  ['Check on', 'Dad'],
];

export const TARGET_ADULT_CHAINS = [
  { steps: ['You', 'are', 'going to', 'be', 'okay'], expected: 'You are going to be okay', board: 'starters' },
  { steps: ['You', 'are', 'the best', 'thank you'], expected: 'You are the best thank you', board: 'starters' },
  { steps: ['I', 'want', 'to', 'call', 'Dad', 'tonight'], expected: 'I want to call Dad tonight', board: 'statements' },
  { steps: ['When', 'will', 'I', 'go home', 'from here'], expected: 'When will I go home from here?', board: 'questions' },
  { steps: ['When', 'will', 'the', 'doctor', 'come back'], expected: 'When will the doctor come back?', board: 'questions' },
  { steps: ['Can', 'you', 'help', 'me', 'sit up', 'please'], expected: 'Can you help me sit up please?', board: 'questions' },
  { steps: ['We', 'are', 'waiting', 'for', 'the doctor'], expected: 'We are waiting for the doctor', board: 'statements' },
  { steps: ['Please', 'tell', 'Dad', 'I', 'love him'], expected: 'Please tell Dad I love him', board: 'statements' },
  { steps: ['Check on', 'Dad', 'tonight', 'please'], expected: 'Check on Dad tonight please', board: 'momma' },
  { steps: ['What', 'did', 'the', 'doctor', 'say'], expected: 'What did the doctor say?', board: 'questions' },
  { steps: ['She', 'is', 'coming', 'back', 'soon'], expected: 'She is coming back soon', board: 'statements' },
];

const AUX_WORDS = new Set([
  'are', 'is', 'am', 'was', 'were',
  'can', 'could', 'will', 'would', 'should', 'must', 'may', 'might',
  'do', 'does', 'did',
  'have', 'has', 'had',
]);

const DECL_SUBJECT_WORDS = new Set([
  'i', 'you', 'we', 'they', 'he', 'she', 'it', 'that', 'this', 'there',
  'doctor', 'nurse', 'therapist', 'medicine', 'results', 'glasses', 'family', 'game', 'food',
  ...DEFAULT_PEOPLE.map(p => p.toLowerCase()),
]);

const INVERTED_QUESTION_LEAK_TILES = new Set([
  'you', 'we', 'they', 'i', 'he', 'she', 'the',
  'you okay', 'you coming', 'you staying', 'you leaving',
  'we ready', 'we leaving', 'they coming', 'they okay',
  'my glasses here', 'there visitors', 'the doctor here', 'the nurse coming',
  'you get nurse', 'you help me', 'you know',
]);

const OBJECT_PRONOUN_PREV = new Set([
  'tell', 'call', 'help', 'see', 'ask', 'thank', 'love', 'miss',
  'with', 'for', 'to',
]);

const OBJECT_PRONOUN_WORDS = new Set(['you', 'me', 'him', 'her', 'them', 'us']);

const BARE_SUBJECT_STARTER_VERBS = new Set([
  'are', 'is', 'am', 'was', 'were',
  'can', 'could', 'will', 'would', 'should',
  'did', 'does', 'need to', 'have to',
]);

const PREPOSITIONS = new Set(['to', 'for', 'with', 'in', 'on', 'about', 'at', 'from', 'of', 'by', 'into']);
const ARTICLES_POSSESSIVES = new Set(['the', 'a', 'an', 'my', 'your', 'our', 'his', 'her', 'their']);
const WH_WORDS = new Set(['when', 'what', 'where', 'who', 'why', 'how']);
const INCOMPLETE_CLAUSE_TAIL = new Set([
  ...ARTICLES_POSSESSIVES,
  ...PREPOSITIONS,
  ...AUX_WORDS,
  ...WH_WORDS,
  'and', 'but', 'or', 'if', 'because',
  'going', 'supposed', 'trying', 'want', 'need', 'feel',
  'tell', 'ask', 'check', 'give', 'bring', 'hand', 'show',
]);

const DO_MODAL_OR_HAVE_AUX = new Set([
  'will', 'can', 'could', 'would', 'should', 'must', 'may', 'might',
  'do', 'did', 'does', 'have', 'has', 'had',
]);

const DEMONSTRATIVES = new Set(['this', 'that', 'these', 'those']);

export function tracePredictionRule(tokens, options = {}) {
  const cleanTokens = (Array.isArray(tokens) ? tokens : [])
    .map(t => String(t || '').trim())
    .filter(Boolean);
  const words = cleanTokens.join(' ').split(/\s+/).filter(Boolean);
  const contextLabel = getPredictionContextLabel(cleanTokens, options);
  const preds = getPredictions(cleanTokens, options);
  const sources = {};
  for (const p of preds) {
    sources[p.source] = (sources[p.source] || 0) + 1;
  }
  const normalizedCtx = normalizeKey(contextLabel);
  const hasExplicitRule = Boolean(normalizedCtx && Array.isArray(PREDICTION_RULES[normalizedCtx]));
  const primaryLayer = preds.length > 0 ? preds[0].source : 'empty';
  return {
    contextLabel,
    matchedKey: hasExplicitRule ? normalizedCtx : null,
    primaryLayer,
    sourceCounts: sources,
    optionCount: preds.length,
  };
}

function getAllBoardStarters() {
  const out = [];
  const seen = new Set();
  for (const boardId of ENGLISH_AUDIT_BOARDS) {
    const board = CATEGORY_BOARDS[boardId];
    if (!board || !Array.isArray(board.items)) continue;
    for (const item of board.items) {
      const key = normalizeKey(item.text);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        board: boardId,
        boardLabel: board.label,
        text: item.text,
        role: item.role || 'starter',
        instantSpeak: Boolean(item.instantSpeak),
      });
    }
  }
  return out;
}

export function generateAuditChains(options = {}) {
  const maxDepth = Number.isInteger(options.maxDepth) ? options.maxDepth : 5;
  const starters = getAllBoardStarters();

  const states = new Map();
  const chains = [];
  const chainKeys = new Set();

  const recordState = (tokens, meta) => {
    const stateKey = tokens.map(normalizeKey).join('|');
    if (states.has(stateKey)) {
      const existing = states.get(stateKey);
      if (!existing.categories.includes(meta.category)) {
        existing.categories.push(meta.category);
      }
      if (!existing.boards.includes(meta.board)) {
        existing.boards.push(meta.board);
      }
      return existing;
    }
    const preds = getPredictions(tokens, options);
    const ruleTrace = tracePredictionRule(tokens, options);
    const entry = {
      tokens: [...tokens],
      formatted: formatSentence(tokens, options),
      depth: tokens.length,
      boards: [meta.board],
      categories: [meta.category],
      contextLabel: ruleTrace.contextLabel,
      ruleTrace,
      predictions: preds.map(p => ({ text: p.text, source: p.source, role: p.role })),
    };
    states.set(stateKey, entry);
    return entry;
  };

  const recordChain = (tokens, meta) => {
    const key = `${meta.category}:${tokens.map(normalizeKey).join('|')}`;
    if (chainKeys.has(key)) return;
    chainKeys.add(key);
    chains.push({
      id: `chain_${chains.length + 1}`,
      category: meta.category,
      board: meta.board,
      tokens: [...tokens],
      formatted: formatSentence(tokens, options),
      wordCount: tokens.join(' ').trim().split(/\s+/).filter(Boolean).length,
      contextLabel: getPredictionContextLabel(tokens, options),
    });
  };

  const walkFromSeed = (seedTokens, meta, targetDepth, firstBranch = 3, nextBranch = 2) => {
    const walk = (tokens, depth) => {
      const state = recordState(tokens, meta);
      const wordCount = tokens.join(' ').trim().split(/\s+/).filter(Boolean).length;
      if (depth >= targetDepth || wordCount >= 5) {
        recordChain(tokens, meta);
        return;
      }
      const branch = depth === seedTokens.length ? firstBranch : nextBranch;
      const candidates = state.predictions.filter(p => p.source !== 'fallback').slice(0, branch);
      if (candidates.length === 0) {
        recordChain(tokens, meta);
        return;
      }
      for (const cand of candidates) {
        walk([...tokens, cand.text], depth + 1);
      }
    };
    walk(seedTokens, seedTokens.length);
  };

  // 1. All starters from all 7 English boards walked to depth 4-5
  for (const s of starters) {
    const targetDepth = s.instantSpeak ? 4 : maxDepth;
    walkFromSeed([s.text], { board: s.board, category: 'board_starter' }, targetDepth, 3, 2);
  }

  // 2. All declarative Subject + aux/copula/modal/have/do pairs
  for (const seed of DECLARATIVE_SUBJECT_AUX_PAIRS) {
    walkFromSeed(seed, { board: 'statements', category: 'declarative_subj_aux' }, Math.max(seed.length + 2, 4), 2, 1);
  }

  // 3. All interrogative WH + aux + subject triples
  for (const seed of INTERROGATIVE_WH_TRIPLETS) {
    walkFromSeed(seed, { board: 'questions', category: 'interrogative_wh' }, Math.max(seed.length + 2, 4), 2, 1);
  }

  // 4. All object-pronoun chains
  for (const seed of OBJECT_PRONOUN_CHAINS) {
    walkFromSeed(seed, { board: 'statements', category: 'object_pronoun' }, Math.max(seed.length + 1, 4), 2, 1);
  }

  // 5. All target adult 4-to-5 word chains
  for (const target of TARGET_ADULT_CHAINS) {
    recordChain(target.steps, { board: target.board, category: 'target_adult' });
    for (let i = 1; i <= target.steps.length; i++) {
      recordState(target.steps.slice(0, i), { board: target.board, category: 'target_adult' });
    }
  }

  const allStates = [...states.values()];
  return {
    generatedAt: new Date().toISOString(),
    boards: ENGLISH_AUDIT_BOARDS.map(id => ({
      id,
      label: CATEGORY_BOARDS[id].label,
      starterCount: CATEGORY_BOARDS[id].items.length,
    })),
    stats: {
      uniqueStarters: starters.length,
      totalChains: chains.length,
      totalStates: allStates.length,
      byCategory: chains.reduce((acc, c) => {
        acc[c.category] = (acc[c.category] || 0) + 1;
        return acc;
      }, {}),
    },
    chains,
    states: allStates,
  };
}

const PHRASAL_COMPLETE_BIGRAMS = new Set([
  'come by', 'stop by', 'drop by', 'pass by', 'go by',
]);

function isPrematureQuestion(tokens, formatted) {
  if (!formatted || !formatted.endsWith('?')) return null;
  const words = tokens.join(' ').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const lastWord = words[words.length - 1];
  const prevWord = words.length >= 2 ? words[words.length - 2] : '';

  if (AUX_WORDS.has(lastWord)) return `ends in auxiliary "${lastWord}"`;
  if (ARTICLES_POSSESSIVES.has(lastWord)) return `ends in article/possessive "${lastWord}"`;
  if (PREPOSITIONS.has(lastWord) && !PHRASAL_COMPLETE_BIGRAMS.has(`${prevWord} ${lastWord}`)) {
    return `ends in preposition "${lastWord}"`;
  }
  if (WH_WORDS.has(lastWord)) return `ends in WH word "${lastWord}"`;

  if (
    WH_WORDS.has(words[0]) &&
    DO_MODAL_OR_HAVE_AUX.has(prevWord) &&
    DECL_SUBJECT_WORDS.has(lastWord) &&
    !DEMONSTRATIVES.has(lastWord)
  ) {
    return `incomplete WH+aux+subject "${words.slice(-3).join(' ')}"`;
  }
  return null;
}

export function auditChainAnomalies(auditResult, options = {}) {
  const anomalies = [];
  const seenAnomalyKey = new Set();

  const pushAnomaly = (item) => {
    const key = `${item.type}:${item.chain}:${item.offendingTile || ''}`;
    if (seenAnomalyKey.has(key)) return;
    seenAnomalyKey.add(key);
    anomalies.push(item);
  };

  for (const state of auditResult.states) {
    const { tokens, formatted, depth, predictions, contextLabel, ruleTrace, boards, categories } = state;
    const chainLabel = tokens.join(' -> ');
    const words = tokens.join(' ').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const lastWord = words[words.length - 1] || '';
    const prevWord = words.length >= 2 ? words[words.length - 2] : '';

    // 8. < 6 valid next options
    if (predictions.length < 6) {
      pushAnomaly({
        type: 'TOO_FEW_OPTIONS',
        chain: chainLabel,
        tokens,
        offendingTile: null,
        contextLabel,
        ruleTrace,
        boards,
        categories,
        message: `Expected >= 6 valid next options, got ${predictions.length}`,
      });
    }

    // 4. Premature generic NATURAL_ENDINGS blockage on incomplete clauses at depth 1-4
    const nonFallbackCount = predictions.filter(p => p.source !== 'fallback').length;
    const firstFallbackIdx = predictions.findIndex(p => p.source === 'fallback');
    if (
      depth <= 4 &&
      INCOMPLETE_CLAUSE_TAIL.has(lastWord) &&
      (nonFallbackCount === 0 || (firstFallbackIdx !== -1 && firstFallbackIdx < 12))
    ) {
      pushAnomaly({
        type: 'PREMATURE_NATURAL_ENDINGS_BLOCKAGE',
        chain: chainLabel,
        tokens,
        offendingTile: firstFallbackIdx >= 0 ? predictions[firstFallbackIdx].text : null,
        contextLabel,
        ruleTrace,
        boards,
        categories,
        message: `Incomplete clause ending in "${lastWord}" hit NATURAL_ENDINGS at slot ${firstFallbackIdx} (${nonFallbackCount} non-fallback options)`,
      });
    }

    // 5. Premature '?' on incomplete clauses
    const prematureReason = isPrematureQuestion(tokens, formatted);
    if (prematureReason) {
      pushAnomaly({
        type: 'PREMATURE_QUESTION_MARK',
        chain: chainLabel,
        tokens,
        offendingTile: '?',
        contextLabel,
        ruleTrace,
        boards,
        categories,
        message: `Premature "?" on "${formatted}" (${prematureReason})`,
      });
    }

    // Check adjacent duplicates inside the already-built token sequence
    for (let i = 1; i < words.length; i++) {
      if (words[i] === words[i - 1]) {
        pushAnomaly({
          type: 'ADJACENT_DUPLICATE_WORD',
          chain: chainLabel,
          tokens,
          offendingTile: words[i],
          contextLabel,
          ruleTrace,
          boards,
          categories,
          message: `Adjacent duplicate word "${words[i - 1]} ${words[i]}" inside chain`,
        });
      }
    }

    const seenTileNorms = new Set();
    const isDeclSubjAux = AUX_WORDS.has(lastWord) && DECL_SUBJECT_WORDS.has(prevWord);
    const isObjPronoun = OBJECT_PRONOUN_WORDS.has(lastWord) && OBJECT_PRONOUN_PREV.has(prevWord);

    for (const pred of predictions) {
      const label = String(pred.text || '').trim();
      // 7. Empty labels
      if (!label) {
        pushAnomaly({
          type: 'EMPTY_LABEL',
          chain: chainLabel,
          tokens,
          offendingTile: pred.text,
          contextLabel,
          ruleTrace,
          boards,
          categories,
          message: 'Offered prediction has empty label',
        });
        continue;
      }

      const norm = normalizeKey(label);
      // 6. Duplicate tiles
      if (seenTileNorms.has(norm)) {
        pushAnomaly({
          type: 'DUPLICATE_TILE',
          chain: chainLabel,
          tokens,
          offendingTile: label,
          contextLabel,
          ruleTrace,
          boards,
          categories,
          message: `Duplicate tile "${label}" offered`,
        });
      }
      seenTileNorms.add(norm);

      // 2. Adjacent duplicate words between chain tail and candidate tile
      const firstCandWord = norm.split(/\s+/)[0] || '';
      if (lastWord && firstCandWord === lastWord) {
        pushAnomaly({
          type: 'ADJACENT_DUPLICATE_WORD',
          chain: chainLabel,
          tokens,
          offendingTile: label,
          contextLabel,
          ruleTrace,
          boards,
          categories,
          message: `Adjacent duplicate word "${lastWord} ${firstCandWord}" via tile "${label}"`,
        });
      }

      // 1. Subject/question-inversion stutter after declarative Subject + aux
      if (isDeclSubjAux) {
        const isItHaveValid = (lastWord === 'have' || lastWord === 'has' || lastWord === 'had') && norm === 'it';
        const isLeak =
          INVERTED_QUESTION_LEAK_TILES.has(norm) ||
          (!isItHaveValid && norm === 'it' && (lastWord === 'are' || lastWord === 'is' || lastWord === 'am' || lastWord === 'was' || lastWord === 'were'));
        if (isLeak) {
          pushAnomaly({
            type: 'SUBJECT_QUESTION_INVERSION_STUTTER',
            chain: chainLabel,
            tokens,
            offendingTile: label,
            contextLabel,
            ruleTrace,
            boards,
            categories,
            message: `Declarative "${prevWord} ${lastWord}" leaked inverted/stutter tile "${label}"`,
          });
        }
      }

      // 3. Object-pronoun falling back to subject-starter verb
      if (isObjPronoun && BARE_SUBJECT_STARTER_VERBS.has(norm)) {
        pushAnomaly({
          type: 'OBJECT_PRONOUN_SUBJECT_FALLBACK',
          chain: chainLabel,
          tokens,
          offendingTile: label,
          contextLabel,
          ruleTrace,
          boards,
          categories,
          message: `Object pronoun "${prevWord} ${lastWord}" leaked subject-starter verb "${label}"`,
        });
      }
    }
  }

  // 9. Verify every target adult 4-to-5 word chain is clickable step-by-step
  for (const target of TARGET_ADULT_CHAINS) {
    const built = [target.steps[0]];
    for (let i = 1; i < target.steps.length; i++) {
      const nextStep = target.steps[i];
      const preds = getPredictions(built, options);
      const found = preds.find(p => normalizeKey(p.text) === normalizeKey(nextStep));
      if (!found) {
        pushAnomaly({
          type: 'BROKEN_TARGET_CHAIN',
          chain: target.steps.join(' -> '),
          tokens: [...built],
          offendingTile: nextStep,
          contextLabel: getPredictionContextLabel(built, options),
          ruleTrace: tracePredictionRule(built, options),
          boards: [target.board],
          categories: ['target_adult'],
          message: `Target chain missing tile "${nextStep}" after "${built.join(' ')}"`,
        });
        break;
      }
      built.push(nextStep);
    }
    const formatted = formatSentence(target.steps, options);
    if (formatted !== target.expected) {
      pushAnomaly({
        type: 'BROKEN_TARGET_CHAIN',
        chain: target.steps.join(' -> '),
        tokens: [...target.steps],
        offendingTile: formatted,
        contextLabel: getPredictionContextLabel(target.steps, options),
        ruleTrace: tracePredictionRule(target.steps, options),
        boards: [target.board],
        categories: ['target_adult'],
        message: `Expected formatted "${target.expected}", got "${formatted}"`,
      });
    }
  }

  return anomalies;
}

export function runAudit({ writeReport = true } = {}) {
  const auditResult = generateAuditChains();
  const anomalies = auditChainAnomalies(auditResult);

  if (writeReport) {
    fs.mkdirSync(REPORT_DIR, { recursive: true });
    const payload = {
      ...auditResult,
      anomalyCount: anomalies.length,
      anomalies,
    };
    fs.writeFileSync(CHAINS_JSON_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  }

  return { auditResult, anomalies, chainsJsonPath: CHAINS_JSON_PATH };
}

function formatAnomalyReport(anomalies) {
  const lines = [`FAIL: ${anomalies.length} linguistic/structural anomaly(ies) detected:`];
  for (const a of anomalies.slice(0, 50)) {
    lines.push(
      `  [${a.type}] chain="${a.chain}" | tile=${JSON.stringify(a.offendingTile)} | ctx=${JSON.stringify(a.contextLabel)} | trace=${JSON.stringify(a.ruleTrace)} | ${a.message}`,
    );
  }
  if (anomalies.length > 50) {
    lines.push(`  ... and ${anomalies.length - 50} more anomaly(ies)`);
  }
  return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const args = new Set(process.argv.slice(2));
  const noBrowser = args.has('--no-browser');
  const { auditResult, anomalies, chainsJsonPath } = runAudit({ writeReport: true });

  console.log(
    `Generated ${auditResult.stats.totalChains} chains (${auditResult.stats.totalStates} unique states) from ${auditResult.stats.uniqueStarters} starters across ${auditResult.boards.length} English boards.`,
  );
  console.log(`Wrote ${path.relative(ROOT_DIR, chainsJsonPath)}`);
  console.log(`Category breakdown: ${JSON.stringify(auditResult.stats.byCategory)}`);

  if (anomalies.length > 0) {
    console.error(formatAnomalyReport(anomalies));
    process.exit(1);
  }

  console.log('PASS: 0 anomalies across all boards, declarative pairs, interrogative triples, object-pronoun chains, and target adult chains.');
  if (!noBrowser) {
    console.log('Note: Visual browser chain audit (--visual) is added in the next step; run with --no-browser for fast deterministic checks.');
  }
}
