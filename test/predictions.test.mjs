import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PEOPLE,
  DEFAULT_PERSON_FOLLOW_UPS,
  DEFAULT_STARTERS,
  STATEMENTS_BOARD,
  QUESTIONS_BOARD,
  URGENT_BOARD,
  MOMMA_BOARD,
  REPLIES_BOARD,
  CATEGORY_BOARDS,
  DEFAULT_TAB_IDS,
  TOPIC_BOARD_IDS,
  PREDICTION_RULES,
  EN_UI,
  resolvePeopleList,
  addPerson,
  renamePerson,
  movePerson,
  removePerson,
  resetPeopleList,
  getPredictions,
  getPredictionContextLabel,
  formatSentence,
  recordLearnedSentence,
  paginateItems,
} from '../predictions.js';
import {
  generateAuditChains,
  auditChainAnomalies,
  auditMultilingualChains,
  TARGET_ADULT_CHAINS,
  ANSWER_STARTER_FLOWS,
  MATRIX_GENERALIZATION_CHAINS,
  MULTILINGUAL_VISUAL_AUDIT_CHAINS,
  ENGLISH_AUDIT_BOARDS,
} from '../scripts/audit-chains.mjs';

describe('Momma Voice Large-Button Predictive Engine', () => {
  it('places Restroom, Get nurse, Pain, Water and core starters on Page 1 and 12 expanded starters on Page 2 of Home (24 tiles)', () => {
    const preds = getPredictions([]);
    assert.equal(preds.length, 24);
    assert.equal(DEFAULT_STARTERS.length, 24);
    const texts = preds.map(p => p.text);
    const norms = texts.map(t => t.toLowerCase());
    assert.equal(new Set(norms).size, 24, 'Home starters must have zero duplicates');

    const page1 = texts.slice(0, 12);
    for (const must of ['Restroom', 'Get nurse', 'Pain', 'Water', 'I', 'You', 'When', 'What', 'The', 'Can', 'Call', 'Check on']) {
      assert.ok(page1.includes(must), `Missing Page 1 home starter: ${must}`);
    }
    const page2 = texts.slice(12, 24);
    for (const must of ['How', 'Are', 'Is', 'Where', 'Who', 'We', 'Do', 'Please', 'My', 'He', 'She', 'They']) {
      assert.ok(page2.includes(must), `Missing Page 2 home starter: ${must}`);
    }
    assert.deepEqual(page2, ['How', 'Are', 'Is', 'Where', 'Who', 'We', 'Do', 'Please', 'My', 'He', 'She', 'They']);

    const restroom = preds.find(p => p.text === 'Restroom');
    assert.equal(restroom.instantSpeak, true);
    assert.equal(restroom.speakText, 'I need to use the restroom');
    const nurse = preds.find(p => p.text === 'Get nurse');
    assert.equal(nurse.instantSpeak, true);
    assert.equal(nurse.speakText, 'Please get the nurse');
  });

  it('exposes 36 unique tiles (3 exact 12-tile pages) on Statements and Questions boards plus EN_UI tabs and pagination labels', () => {
    const expectedStatements = [
      // Page 1
      'I', "I'm", 'I need', 'I want', 'I have', 'I feel',
      'You', 'We', 'The', 'My', 'Please', 'Thank you',
      // Page 2
      'It', 'This', 'That', 'There', 'Here', 'He',
      'She', 'They', 'Want', 'Need', "Don't", 'Sorry',
      // Page 3
      "Let's", 'Tell', 'Ask', 'Give', 'Bring', 'Help',
      'Call', 'Check on', 'Go', 'Your', 'Our', 'Pay',
    ];
    const expectedQuestions = [
      // Page 1
      'When', 'What', 'Where', 'Who', 'Why', 'How',
      'Is', 'Are', 'Can', 'Do', 'Did', 'Will',
      // Page 2
      'Could', 'Would', 'Have', 'Should', 'May', 'Does',
      'Was', 'Were', 'Whose', 'Which', 'Can you', 'Can I',
      // Page 3
      'Have you', 'Did the doctor', 'What time', 'When is', 'Where is', 'How long',
      'How much', 'Would you', 'How is', 'How are', 'Do you', 'Is your',
    ];

    assert.equal(STATEMENTS_BOARD.length, 36);
    assert.deepEqual(STATEMENTS_BOARD.map(x => x.text), expectedStatements);
    assert.equal(new Set(STATEMENTS_BOARD.map(x => x.text.toLowerCase())).size, 36);

    assert.equal(QUESTIONS_BOARD.length, 36);
    assert.deepEqual(QUESTIONS_BOARD.map(x => x.text), expectedQuestions);
    assert.equal(new Set(QUESTIONS_BOARD.map(x => x.text.toLowerCase())).size, 36);

    assert.equal(CATEGORY_BOARDS.statements.label, 'Statements');
    assert.equal(CATEGORY_BOARDS.questions.label, 'Questions');
    assert.equal(CATEGORY_BOARDS.statements.items, STATEMENTS_BOARD);
    assert.equal(CATEGORY_BOARDS.questions.items, QUESTIONS_BOARD);

    assert.equal(EN_UI.tabs.statements, 'Statements');
    assert.equal(EN_UI.tabs.questions, 'Questions');
    assert.ok(EN_UI.prevPage && EN_UI.nextPage && EN_UI.pageLabel);

    const boards = getLocalizedBoards('en');
    assert.equal(boards.statements.items.length, 36);
    assert.equal(boards.questions.items.length, 36);
  });

  it('expands I -> need / want / have / feel / am with 24 unique predictions', () => {
    const preds = getPredictions(['I']).map(p => p.text);
    assert.equal(preds.length, 24);
    assert.equal(preds[0], 'need');
    assert.equal(preds[1], 'want');
    assert.equal(preds[2], 'have');
    assert.ok(preds.includes('feel'));
    assert.ok(preds.includes('am'));
    const norms = preds.map(p => p.toLowerCase());
    assert.equal(new Set(norms).size, 24);
  });

  it('expands all new statement and question starters to 24 unique predictions with contextual leads', () => {
    const newStarters = [
      ['it', 'is'],
      ['this', 'is'],
      ['that', 'is'],
      ['he', 'is'],
      ['she', 'is'],
      ['they', 'are'],
      ['who', 'is'],
      ['why', 'is'],
      ['how', 'are you'],
      ['is', 'it'],
      ['are', 'you'],
      ['do', 'you'],
      ['did', 'you'],
      ['does', 'it'],
      ['have you', 'seen the nurse'],
      ["let's", 'go'],
      ["don't", 'know'],
      ['could', 'you'],
      ['will', 'you'],
      ['my', 'phone'],
      ["i'm", 'okay'],
      ['need', 'the restroom'],
      ['would you', 'help me'],
      ['did the doctor', 'say anything'],
      ['what time', 'is it'],
      ['how long', 'until the nurse'],
      ['how much', 'longer'],
      ['thank you', 'so much'],
    ];

    for (const [starter, expectedLead] of newStarters) {
      const next = getPredictions([starter]);
      assert.equal(next.length, 24, `Expected 24 predictions after "${starter}"`);
      assert.equal(next[0].text, expectedLead, `Expected "${expectedLead}" first after "${starter}", got "${next[0].text}"`);
      const norms = next.map(n => n.text.toLowerCase());
      assert.equal(new Set(norms).size, 24, `Duplicate predictions found after "${starter}"`);
      assert.ok(!norms.includes(starter.toLowerCase()), `Should not echo last tile "${starter}"`);
    }
  });

  it('expands multi-step chains I -> want -> to -> call -> all 10 family names', () => {
    const family = ['Dad', 'Mom', 'Cindy', 'Brett', 'Michael', 'Mason', 'Ellie', 'Logan', 'Caydence', 'Friend'];
    const afterCall = getPredictions(['I', 'want', 'to', 'call']).map(p => p.text);
    assert.equal(afterCall.length, 24);
    for (const name of family) {
      assert.ok(afterCall.includes(name), `Missing family name after Call: ${name}`);
    }
    const afterCheck = getPredictions(['Check on']).map(p => p.text);
    assert.equal(afterCheck.length, 24);
    for (const name of family) {
      assert.ok(afterCheck.includes(name), `Missing family name after Check on: ${name}`);
    }
  });

  it('preserves every tile from Momma current board and expands cleanly to 24 unique items', () => {
    const required = [
      'Want', 'Go', 'Call', 'I', 'You',
      'Basketball', 'Girl', 'Friend', 'Pay', 'Check on',
      'TV', 'Watch', 'Listen', 'Pain', 'What up doc',
    ];
    const mommaTexts = MOMMA_BOARD.map(x => x.text);
    for (const w of required) {
      assert.ok(mommaTexts.includes(w), `Missing Momma tile: ${w}`);
      const next = getPredictions([w]);
      assert.equal(next.length, 24);
      const norms = next.map(n => n.text.toLowerCase());
      assert.equal(new Set(norms).size, norms.length);
    }
  });

  it('prioritizes caregiver custom rules, custom people, and learned transitions', () => {
    let learned = {};
    learned = recordLearnedSentence(learned, ['I', 'want', 'ice cream']);
    const afterWant = getPredictions(['I', 'want'], { learnedTransitions: learned }).map(p => p.text);
    assert.equal(afterWant[0], 'ice cream');

    const withCustom = getPredictions(['I'], { customRules: { i: ['want my Lakers'] } }).map(p => p.text);
    assert.equal(withCustom[0], 'want my Lakers');
  });

  it('formats sentences with proper capitalization and auto-adds ? for all 36 Questions starters', () => {
    assert.equal(formatSentence(['i', 'want', 'to', 'call', 'caydence']), 'I want to call Caydence');
    assert.equal(formatSentence(['when', 'is', 'the doctor coming']), 'When is the doctor coming?');
    assert.equal(formatSentence(['what', 'is', 'on', 'tv']), 'What is on TV?');
    assert.equal(formatSentence(['What up doc']), 'What up doc');
    assert.equal(formatSentence(['have you', 'seen the nurse']), 'Have you seen the nurse?');
    assert.equal(formatSentence(['Have', 'a', 'good', 'day']), 'Have a good day');
    assert.equal(formatSentence(['I', 'have', 'a', 'question']), 'I have a question');

    for (const item of QUESTIONS_BOARD) {
      if (item.text === 'Have' || item.text === 'Is your') continue; // 'Have' needs subject; 'Is your' needs noun + predicate
      const formatted = formatSentence([item.text, 'that']);
      assert.ok(formatted.endsWith('?'), `Expected "?" for question starter "${item.text}" -> "${formatted}"`);
    }
    assert.equal(formatSentence(['Is your', 'family', 'okay']), 'Is your family okay?');
    assert.equal(formatSentence(['Have', 'you', 'seen the nurse']), 'Have you seen the nurse?');
    assert.equal(formatSentence(['Have', 'we', 'called']), 'Have we called?');
    assert.equal(formatSentence(['Have', 'they', 'left']), 'Have they left?');
    assert.equal(formatSentence(['Have', 'a', 'good', 'day']), 'Have a good day');
    assert.equal(formatSentence(['Should', 'I', 'wait']), 'Should I wait?');
    assert.equal(formatSentence(['May', 'I', 'have water']), 'May I have water?');
    assert.equal(formatSentence(['Was', 'he', 'here']), 'Was he here?');
    assert.equal(formatSentence(['Were', 'they', 'waiting']), 'Were they waiting?');
    assert.equal(formatSentence(['Whose', 'glasses', 'are these']), 'Whose glasses are these?');
    assert.equal(formatSentence(['Which', 'doctor', 'is coming']), 'Which doctor is coming?');
    const incompleteMultiWordQuestions = new Set([
      'Can you', 'Can I', 'Have you', 'Did the doctor', 'When is', 'Where is', 'Would you',
      'How is', 'How are', 'Do you', 'Is your',
    ]);
    for (const item of QUESTIONS_BOARD.filter(q => q.text.includes(' '))) {
      const formatted = formatSentence([item.text]);
      if (incompleteMultiWordQuestions.has(item.text)) {
        assert.ok(!formatted.endsWith('?'), `Expected no premature "?" for incomplete question starter "${item.text}" -> "${formatted}"`);
      } else {
        assert.ok(formatted.endsWith('?'), `Expected "?" for complete multi-word question starter "${item.text}" -> "${formatted}"`);
      }
    }

    // Non-premature '?' while composing incomplete auxiliaries/articles/pronouns/subject-NPs
    for (const incomplete of [
      ['When', 'will'],
      ['When', 'is'],
      ['Where', 'is'],
      ['When', 'will', 'I'],
      ['When', 'will', 'the'],
      ['When', 'will', 'the', 'doctor'],
      ['When', 'will', 'the doctor'],
      ['When', 'will', 'the', 'nurse'],
      ['When', 'will', 'the', 'medicine'],
      ['When', 'will', 'therapy'],
      ['When', 'will', 'Dad'],
      ['When', 'will', 'that'],
      ['Will', 'the', 'doctor'],
      ['Did', 'the', 'doctor'],
      ['What', 'did', 'the'],
      ['What', 'did', 'the', 'nurse'],
      ['What', 'time', 'will', 'the', 'doctor'],
      ['Why', "can't", 'the', 'nurse'],
      ['Can', 'the', 'nurse', 'please'],
      ['Where', 'did', 'you'],
      ['Why', "can't"],
      ['Can', 'you', 'please'],
      ['When', 'will', 'I', 'talk to'],
      ['What', 'can'],
      ['How', 'will'],
    ]) {
      const formatted = formatSentence(incomplete);
      assert.ok(!formatted.endsWith('?'), `Expected no premature "?" for ${JSON.stringify(incomplete)} -> "${formatted}"`);
    }

    assert.equal(formatSentence(['When', 'will', 'the', 'doctor']), 'When will the doctor');
    assert.equal(formatSentence(['When', 'will', 'Pops'], { peopleList: ['Pops', 'Aunt Bea'] }), 'When will Pops');
    assert.equal(formatSentence(['When', 'will', 'Aunt', 'Bea'], { peopleList: ['Pops', 'Aunt Bea'] }), 'When will Aunt Bea');
    assert.equal(formatSentence(['When', 'will', 'Aunt', 'Bea', 'come'], { peopleList: ['Pops', 'Aunt Bea'] }), 'When will Aunt Bea come?');

    // Completed questions retain '?'
    for (const complete of [
      ['When', 'will', 'I', 'go home'],
      ['When', 'will', 'the', 'doctor', 'come'],
      ['When', 'will', 'the doctor', 'come'],
      ['When', 'will', 'the', 'nurse', 'be here'],
      ['When', 'will', 'the', 'medicine', 'work'],
      ['When', 'will', 'therapy', 'start'],
      ['When', 'will', 'Dad', 'call'],
      ['Will', 'the', 'doctor', 'come'],
      ['Did', 'the', 'doctor', 'call'],
      ['What', 'did', 'the', 'doctor say'],
      ['What', 'did', 'the', 'nurse', 'say'],
      ['Where', 'did', 'you', 'go'],
      ['Can', 'you', 'help me'],
      ['Have', 'you', 'seen the nurse'],
      ['Are', 'you'],
      ['Is', 'he'],
    ]) {
      const formatted = formatSentence(complete);
      assert.ok(formatted.endsWith('?'), `Expected "?" for completed question ${JSON.stringify(complete)} -> "${formatted}"`);
    }
  });

  it('expands When -> will -> I / the and every required 2-word and 3-word combo without dead-end fallbacks', () => {
    const whenWill = getPredictions(['When', 'will']);
    const whenWillTexts = whenWill.map(p => p.text);
    assert.equal(whenWill.length, 24);
    for (const subj of ['I', 'you', 'we', 'the', 'he', 'she', 'they', 'the doctor', 'the nurse', 'it', 'therapy', 'Dad']) {
      assert.ok(whenWillTexts.includes(subj), `Missing "${subj}" after When -> will`);
    }
    assert.ok(whenWill.slice(0, 12).every(p => p.source !== 'fallback'), 'When -> will top 12 must not fall back to NATURAL_ENDINGS');

    const whenWillI = getPredictions(['When', 'will', 'I']);
    const whenWillITexts = whenWillI.map(p => p.text);
    assert.equal(whenWillI.length, 24);
    for (const verb of ['go home', 'eat', 'drink', 'know', 'get', 'see', 'feel better', 'start therapy', 'get up', 'talk to']) {
      assert.ok(whenWillITexts.includes(verb), `Missing "${verb}" after When -> will -> I`);
    }
    assert.ok(whenWillI.slice(0, 12).every(p => p.source !== 'fallback'), 'When -> will -> I top 12 must not fall back');

    const whenWillThe = getPredictions(['When', 'will', 'the']);
    const whenWillTheTexts = whenWillThe.map(p => p.text);
    assert.equal(whenWillThe.length, 24);
    for (const noun of ['doctor', 'nurse', 'medicine', 'game']) {
      assert.ok(whenWillTheTexts.includes(noun), `Missing "${noun}" after When -> will -> the`);
    }
    assert.ok(whenWillThe.slice(0, 12).every(p => p.source !== 'fallback'), 'When -> will -> the top 12 must not fall back');

    const followUpFlows = [
      { tokens: ['When', 'will', 'the', 'doctor'], verbs: ['come', 'be here', 'be back', 'call'], completion: 'come', expected: 'When will the doctor come?' },
      { tokens: ['When', 'will', 'the doctor'], verbs: ['come', 'be here', 'be back', 'call'], completion: 'come', expected: 'When will the doctor come?' },
      { tokens: ['When', 'will', 'the', 'nurse'], verbs: ['come', 'be here', 'bring medicine'], completion: 'come', expected: 'When will the nurse come?' },
      { tokens: ['When', 'will', 'the', 'medicine'], verbs: ['work', 'wear off', 'kick in', 'arrive'], completion: 'work', expected: 'When will the medicine work?' },
      { tokens: ['When', 'will', 'therapy'], verbs: ['start', 'come', 'be here', 'end'], completion: 'start', expected: 'When will therapy start?' },
      { tokens: ['When', 'will', 'Dad'], verbs: ['come', 'be here', 'call', 'visit'], completion: 'call', expected: 'When will Dad call?' },
      { tokens: ['Will', 'the', 'doctor'], verbs: ['come', 'be here', 'call', 'check on me'], completion: 'come', expected: 'Will the doctor come?' },
    ];
    for (const { tokens, verbs, completion, expected } of followUpFlows) {
      const preds = getPredictions(tokens);
      const texts = preds.map(p => p.text);
      assert.equal(preds.length, 24, `Expected 24 predictions for ${JSON.stringify(tokens)}`);
      assert.ok(preds.slice(0, 12).every(p => p.source !== 'fallback'), `Top 12 for ${JSON.stringify(tokens)} must not fall back`);
      for (const verb of verbs) {
        assert.ok(texts.includes(verb), `Missing bare-infinitive "${verb}" after ${JSON.stringify(tokens)}: ${JSON.stringify(texts)}`);
      }
      for (const bad of ['is coming', 'called', 'said']) {
        assert.ok(!texts.includes(bad), `Unexpected declarative predicate "${bad}" after ${JSON.stringify(tokens)}`);
      }
      assert.ok(!formatSentence(tokens).endsWith('?'), `Expected no premature "?" for ${JSON.stringify(tokens)}`);
      assert.equal(formatSentence([...tokens, completion]), expected);
    }

    const requiredCombos = [
      ['when', 'will'], ['when', 'can'], ['when', 'is'], ['when', 'are'], ['when', 'do'], ['when', 'did'], ['when', 'does'],
      ['what', 'will'], ['what', 'can'], ['what', 'is'], ['what', 'are'], ['what', 'do'], ['what', 'did'], ['what', 'does'],
      ['where', 'is'], ['where', 'are'], ['where', 'can'], ['where', 'did'], ['where', 'do'], ['where', 'will'],
      ['who', 'is'], ['who', 'are'], ['who', 'can'], ['who', 'will'], ['who', 'did'],
      ['why', 'is'], ['why', 'are'], ['why', "can't"], ['why', 'did'], ['why', 'do'],
      ['how', 'is'], ['how', 'are'], ['how', 'can'], ['how', 'do'], ['how', 'long'], ['how', 'much'], ['how', 'will'],
      ['can', 'I'], ['can', 'you'], ['can', 'we'], ['can', 'they'],
      ['could', 'I'], ['could', 'you'],
      ['will', 'I'], ['will', 'you'], ['will', 'the'], ['will', 'we'], ['will', 'he'], ['will', 'she'], ['will', 'they'],
      ['is', 'the'], ['is', 'it'], ['is', 'he'], ['is', 'she'],
      ['are', 'you'], ['are', 'we'], ['are', 'they'],
      ['do', 'you'], ['do', 'I'],
      ['did', 'you'], ['did', 'the'],
      ['have', 'you'], ['would', 'you'],
      ['when', 'will', 'I'], ['when', 'will', 'you'], ['when', 'will', 'we'], ['when', 'will', 'the'],
      ['when', 'will', 'he'], ['when', 'will', 'she'], ['when', 'will', 'they'],
      ['what', 'did', 'the'], ['where', 'did', 'you'], ['can', 'you', 'please'],
      ['I', 'want', 'to'], ['I', 'need', 'to'], ['you', 'need', 'to'], ['we', 'need', 'to'],
      ['he', 'is'], ['she', 'is'], ['they', 'are'], ['it', 'is'],
    ];

    for (const combo of requiredCombos) {
      const preds = getPredictions(combo);
      assert.equal(preds.length, 24, `Expected 24 predictions for ${JSON.stringify(combo)}`);
      const norms = preds.map(p => p.text.toLowerCase());
      assert.equal(new Set(norms).size, 24, `Duplicate predictions for ${JSON.stringify(combo)}`);
      const lastNorm = combo[combo.length - 1].toLowerCase();
      assert.ok(!norms.includes(lastNorm), `Should not echo last tile "${lastNorm}" for ${JSON.stringify(combo)}`);
      assert.ok(
        preds.slice(0, 12).every(p => p.source !== 'fallback'),
        `Top 12 predictions for ${JSON.stringify(combo)} fell through to NATURAL_ENDINGS: ${JSON.stringify(preds.slice(0, 12))}`,
      );
    }
  });

  it('applies defense-in-depth grammar-class fallbacks (source: grammar) before NATURAL_ENDINGS', () => {
    const cases = [
      { tokens: ['Tomorrow', 'should'], expectAny: ['be', 'be okay', 'be better', 'go', 'help', 'work'] },
      { tokens: ['When', 'might'], expectAny: ['I', 'you', 'we', 'the', 'the doctor', 'the nurse'] },
      { tokens: ['They', 'must'], expectAny: ['be', 'be here', 'go', 'come', 'know', 'wait'] },
      { tokens: ['When', 'should', 'I'], expectAny: ['go home', 'eat', 'drink', 'know', 'get', 'see'] },
      { tokens: ['Can', 'he'], expectAny: ['go home', 'eat', 'drink', 'help', 'come back', 'call'] },
      { tokens: ['Where', 'is', 'her'], expectAny: ['doctor', 'nurse', 'phone', 'glasses', 'medicine'] },
      { tokens: ['Give', 'me', 'a'], expectAny: ['blanket', 'pillow', 'phone', 'doctor', 'nurse'] },
      { tokens: ['I', 'am', 'in'], expectAny: ['my bed', 'the restroom', 'my head', 'my back'] },
      { tokens: ['Waiting', 'for'], expectAny: ['the nurse', 'the doctor', 'Dad', 'medicine', 'water'] },
      { tokens: ['Ask', 'about'], expectAny: ['medicine', 'therapy', 'the bill', 'the doctor'] },
      { tokens: ['Ready', 'to'], expectAny: ['go home', 'eat', 'rest', 'sit up', 'call'] },
    ];

    for (const { tokens, expectAny } of cases) {
      const preds = getPredictions(tokens);
      assert.equal(preds.length, 24, `Expected 24 predictions for ${JSON.stringify(tokens)}`);
      assert.ok(
        preds.every(p => p.source !== 'fallback'),
        `Expected zero fallback endings for ${JSON.stringify(tokens)}, got sources ${JSON.stringify(preds.map(p => [p.text, p.source]))}`,
      );
      assert.ok(
        preds.some(p => p.source === 'grammar'),
        `Expected at least one source: 'grammar' prediction for ${JSON.stringify(tokens)}`,
      );
      const texts = preds.map(p => p.text);
      for (const expected of expectAny) {
        assert.ok(texts.includes(expected), `Expected "${expected}" after ${JSON.stringify(tokens)}, got ${JSON.stringify(texts)}`);
      }
    }

    // Pronoun after modal/do auxiliary must skip declarative bare pronoun rule (e.g., no "Can he is")
    const canHe = getPredictions(['Can', 'he']).map(p => p.text);
    assert.ok(!canHe.includes('is'), `Did not expect "is" after "Can he": ${JSON.stringify(canHe)}`);
    assert.ok(!canHe.includes('was'), `Did not expect "was" after "Can he": ${JSON.stringify(canHe)}`);
  });

  it('passes exhaustive 1-step and 2-step graph-completeness audit across all 14 v1.2 boards', () => {
    const incompleteEndings = new Set([
      'will', 'can', 'could', 'would', 'should', 'must', 'may', 'might',
      'do', 'did', 'does', 'is', 'are', 'was', 'were', 'am', 'have', 'has',
      'the', 'a', 'an', 'my', 'your', 'our', 'his', 'her', 'their',
      'to', 'for', 'with', 'in', 'on', 'about', 'at', 'from',
    ]);
    const objectHerTriggers = new Set([
      'call', 'check', 'tell', 'ask', 'love', 'miss', 'see', 'help', 'thank', 'text',
      'told', 'called', 'helped', 'saw', 'with', 'for', 'to', 'about', 'on', 'from',
    ]);
    const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

    const boards = {
      Home: DEFAULT_STARTERS,
      Statements: STATEMENTS_BOARD,
      Questions: QUESTIONS_BOARD,
      Momma: MOMMA_BOARD,
      Urgent: URGENT_BOARD,
      People: CATEGORY_BOARDS.people.items,
      'TV & Fun': CATEGORY_BOARDS.tv.items,
      Replies: REPLIES_BOARD,
    };
    for (const topicId of TOPIC_BOARD_IDS) {
      boards[CATEGORY_BOARDS[topicId].label] = CATEGORY_BOARDS[topicId].items;
    }

    const seenStep1 = new Set();
    const seenStep2 = new Set();
    let step2Count = 0;

    for (const [boardName, items] of Object.entries(boards)) {
      for (const item of items) {
        const starter = item.text;
        const starterKey = norm(starter);
        if (seenStep1.has(starterKey)) continue;
        seenStep1.add(starterKey);

        const p1 = getPredictions([starter]);
        assert.equal(p1.length, 24, `[${boardName}] Expected 24 predictions after "${starter}"`);
        const p1Norms = p1.map(p => norm(p.text));
        assert.equal(new Set(p1Norms).size, 24, `[${boardName}] Duplicate predictions after "${starter}"`);
        assert.ok(!p1Norms.includes(starterKey), `[${boardName}] Should not echo "${starter}"`);
        assert.notEqual(
          p1[0].source,
          'fallback',
          `[${boardName}] Starter "${starter}" fell through immediately to NATURAL_ENDINGS`,
        );

        const s1Words = starterKey.split(/\s+/).filter(Boolean);
        const s1Last = s1Words[s1Words.length - 1];
        if (incompleteEndings.has(s1Last)) {
          assert.ok(
            p1.slice(0, 12).every(p => p.source !== 'fallback'),
            `[${boardName}] Incomplete starter "${starter}" returned fallback in top 12`,
          );
          assert.ok(
            p1.every(p => p.source !== 'fallback'),
            `[${boardName}] Incomplete starter "${starter}" returned fallback in top 24`,
          );
        }

        for (const next of p1) {
          const nextKey = norm(next.text);
          const pairKey = `${starterKey}|||${nextKey}`;
          if (seenStep2.has(pairKey)) continue;
          seenStep2.add(pairKey);
          step2Count++;

          const p2 = getPredictions([starter, next.text]);
          assert.equal(p2.length, 24, `[${boardName}] Expected 24 predictions for "${starter}" -> "${next.text}"`);
          const p2Norms = p2.map(p => norm(p.text));
          assert.equal(new Set(p2Norms).size, 24, `[${boardName}] Duplicate predictions for "${starter}" -> "${next.text}"`);
          assert.ok(!p2Norms.includes(nextKey), `[${boardName}] Should not echo "${next.text}" after "${starter}"`);

          const words = `${starterKey} ${nextKey}`.split(/\s+/).filter(Boolean);
          const lastWord = words[words.length - 1];
          const prevWord = words.length >= 2 ? words[words.length - 2] : '';
          if (incompleteEndings.has(lastWord)) {
            assert.ok(
              p2.slice(0, 12).every(p => p.source !== 'fallback'),
              `[${boardName}] Incomplete combo "${starter}" -> "${next.text}" returned fallback in top 12: ${JSON.stringify(p2.slice(0, 12))}`,
            );
            const isObjectHer = lastWord === 'her' && prevWord && objectHerTriggers.has(prevWord);
            if (!isObjectHer) {
              assert.ok(
                p2.every(p => p.source !== 'fallback'),
                `[${boardName}] Incomplete combo "${starter}" -> "${next.text}" returned fallback in top 24: ${JSON.stringify(p2.filter(p => p.source === 'fallback'))}`,
              );
            }
          }
        }
      }
    }

    assert.equal(Object.keys(boards).length, 14, 'v1.2 graph audit must cover 8 core boards plus 6 topic boards');
    assert.ok(seenStep1.size >= 250, `Expected >= 250 unique starters across 14 v1.2 boards, got ${seenStep1.size}`);
    assert.ok(step2Count >= 6000, `Expected >= 6000 unique 2-step combos across 14 v1.2 boards, got ${step2Count}`);

    // Key multi-step 3-word chains & natural adult continuations
    const keyChains = [
      { tokens: ['When', 'will', 'I'], mustInclude: ['go home', 'eat', 'drink', 'know', 'get', 'see'] },
      { tokens: ['When', 'will', 'the'], mustInclude: ['doctor', 'nurse', 'medicine', 'game'] },
      { tokens: ['What', 'did', 'the'], mustInclude: ['doctor say', 'nurse say', 'test show'] },
      { tokens: ['Where', 'did', 'you'], mustInclude: ['go', 'put it', 'put my phone', 'find it'] },
      { tokens: ['Can', 'you', 'please'], mustInclude: ['help me', 'get the nurse', 'bring water', 'call'] },
      { tokens: ['I', 'want', 'to'], mustInclude: ['watch', 'call', 'go', 'eat', 'drink'] },
      { tokens: ['I', 'need', 'to'], mustInclude: ['use restroom', 'go', 'sit up', 'rest', 'call'] },
      { tokens: ['you', 'need', 'to'], mustInclude: ['rest', 'eat', 'call', 'check on'] },
      { tokens: ['we', 'need', 'to'], mustInclude: ['go', 'go home', 'call', 'ask the nurse'] },
      { tokens: ['When', 'is', 'the doctor'], mustInclude: ['coming', 'here', 'back', 'calling'] },
      { tokens: ['When', 'is', 'the nurse'], mustInclude: ['coming', 'here', 'back', 'bringing medicine'] },
      { tokens: ['What', 'is', 'on'], mustInclude: ['TV', 'the menu', 'the schedule'] },
      { tokens: ['Have you', 'checked on'], mustInclude: ['Dad', 'Mom', 'Cindy'] },
      { tokens: ['you', 'should'], mustInclude: ['call', 'check on', 'rest', 'ask the nurse'] },
      { tokens: ['it', 'was'], mustInclude: ['good', 'bad', 'cold', 'hot'] },
      { tokens: ['can', 'he'], mustInclude: ['come', 'help', 'call', 'go home'] },
      { tokens: ['do you', 'have'], mustInclude: ['my phone', 'my glasses', 'water', 'time'] },
      { tokens: ['Call doctor', 'tell her'], mustInclude: ['hi', 'to call me', 'I am in pain'] },
    ];

    for (const { tokens, mustInclude } of keyChains) {
      const preds = getPredictions(tokens);
      assert.equal(preds.length, 24, `Expected 24 predictions for ${JSON.stringify(tokens)}`);
      assert.ok(
        preds.slice(0, 12).every(p => p.source === 'rule' || p.source === 'people'),
        `Expected top 12 for ${JSON.stringify(tokens)} to be rule/people predictions, got ${JSON.stringify(preds.slice(0, 12))}`,
      );
      const texts = preds.map(p => p.text);
      for (const expected of mustInclude) {
        assert.ok(texts.includes(expected), `Missing "${expected}" in ${JSON.stringify(tokens)} -> ${JSON.stringify(texts)}`);
      }
    }

    // Object pronoun "her" vs possessive determiner "her"
    const callHer = getPredictions(['Girl', 'call her']);
    assert.ok(callHer.slice(0, 6).every(p => p.source === 'rule'));
    assert.ok(!callHer.slice(0, 6).some(p => ['doctor', 'nurse', 'restroom'].includes(p.text)));

    // Subject-verb agreement in grammar fallback tails
    const afterDoes = getPredictions(['does']).map(p => p.text);
    for (const bad of ['I', 'you', 'we', 'they']) {
      assert.ok(!afterDoes.includes(bad), `Did not expect "${bad}" after "does": ${JSON.stringify(afterDoes)}`);
    }
    const afterAre = getPredictions(['are']).map(p => p.text);
    for (const bad of ['I', 'he', 'she', 'it']) {
      assert.ok(!afterAre.includes(bad), `Did not expect "${bad}" after "are": ${JSON.stringify(afterAre)}`);
    }
    const afterIs = getPredictions(['is']).map(p => p.text);
    for (const bad of ['I', 'you', 'we', 'they']) {
      assert.ok(!afterIs.includes(bad), `Did not expect "${bad}" after "is": ${JSON.stringify(afterIs)}`);
    }
    const afterHaveYou = getPredictions(['have you']).map(p => p.text);
    for (const bad of ['can', 'did', 'are', 'should']) {
      assert.ok(!afterHaveYou.includes(bad), `Did not expect "${bad}" after "have you": ${JSON.stringify(afterHaveYou)}`);
    }
  });

  it('expands modal/do-auxiliary + subject-noun-phrase combinations to bare-infinitive verbs instead of declarative noun rules or NATURAL_ENDINGS', () => {
    const declarativeBans = ['is coming', 'called', 'said', 'is here', 'is late', 'left', 'is on'];
    const modalNounCases = [
      { tokens: ['When', 'will', 'the', 'doctor'], expectAny: ['come', 'be here', 'be back', 'call', 'check on me', 'talk to me'] },
      { tokens: ['When', 'will', 'the doctor'], expectAny: ['come', 'be here', 'be back', 'call', 'check on me', 'talk to me'] },
      { tokens: ['Will', 'the', 'doctor'], expectAny: ['come', 'be here', 'be back', 'call', 'check on me', 'talk to me'] },
      { tokens: ['What', 'will', 'the', 'doctor'], expectAny: ['do', 'say', 'order', 'check', 'give me', 'tell us'] },
      { tokens: ['Can', 'the', 'doctor'], expectAny: ['come', 'help', 'call', 'check on me', 'talk to me'] },
      { tokens: ['When', 'will', 'the', 'nurse'], expectAny: ['come', 'be here', 'be back', 'bring medicine', 'check on me'] },
      { tokens: ['Will', 'the', 'nurse'], expectAny: ['come', 'be here', 'be back', 'bring medicine', 'check on me'] },
      { tokens: ['What', 'did', 'the', 'nurse'], expectAny: ['say', 'do', 'bring', 'tell you', 'check'] },
      { tokens: ['When', 'will', 'Dad'], expectAny: ['come', 'be here', 'be back', 'call', 'visit'] },
      { tokens: ['When', 'will', 'Mom'], expectAny: ['come', 'be here', 'be back', 'call', 'visit'] },
      { tokens: ['When', 'will', 'the', 'game'], expectAny: ['start', 'be on', 'end', 'finish'] },
      { tokens: ['When', 'will', 'the', 'medicine'], expectAny: ['work', 'wear off', 'kick in', 'help', 'arrive'] },
      { tokens: ['When', 'will', 'the', 'test'], expectAny: ['start', 'be done', 'be over', 'come back'] },
      { tokens: ['When', 'will', 'the', 'results'], expectAny: ['come back', 'be ready', 'arrive'] },
      { tokens: ['When', 'will', 'the', 'food'], expectAny: ['come', 'get here', 'be ready', 'arrive'] },
      { tokens: ['When', 'will', 'the', 'therapy'], expectAny: ['start', 'come', 'be here', 'end'] },
      { tokens: ['When', 'will', 'therapy'], expectAny: ['start', 'come', 'be here', 'end'] },
      { tokens: ['When', 'will', 'dinner'], expectAny: ['come', 'get here', 'be ready', 'arrive'] },
      { tokens: ['When', 'will', 'lunch'], expectAny: ['come', 'get here', 'be ready', 'arrive'] },
      // Generalized fallback cases without dedicated explicit rules
      { tokens: ['Will', 'the', 'scan'], expectAny: ['come', 'start', 'work', 'arrive', 'be ready'] },
      { tokens: ['Can', 'the', 'therapist'], expectAny: ['come', 'help', 'call', 'start', 'be here'] },
      { tokens: ['Does', 'the', 'machine'], expectAny: ['work', 'stop', 'start', 'help'] },
      { tokens: ['When', 'will', 'Cindy'], expectAny: ['come', 'be here', 'be back', 'call', 'start'] },
      { tokens: ['When', 'will', 'breakfast'], expectAny: ['come', 'get here', 'be ready', 'arrive'] },
    ];

    for (const { tokens, expectAny } of modalNounCases) {
      const preds = getPredictions(tokens);
      assert.equal(preds.length, 24, `Expected 24 predictions for ${JSON.stringify(tokens)}`);
      assert.ok(
        preds.every(p => p.source !== 'fallback'),
        `Expected zero NATURAL_ENDINGS fallback for ${JSON.stringify(tokens)}, got ${JSON.stringify(preds.filter(p => p.source === 'fallback'))}`,
      );
      const texts = preds.map(p => p.text);
      for (const expected of expectAny) {
        assert.ok(texts.includes(expected), `Expected bare-infinitive "${expected}" for ${JSON.stringify(tokens)}, got ${JSON.stringify(texts)}`);
      }
      for (const bad of declarativeBans) {
        assert.ok(!texts.includes(bad), `Unexpected declarative predicate "${bad}" for ${JSON.stringify(tokens)}: ${JSON.stringify(texts)}`);
      }
    }

    // Custom single-word and multi-word people after modal/do auxiliaries skip DEFAULT_PERSON_FOLLOW_UPS
    const customPeople = ['Pops', 'Aunt Bea'];
    for (const tokens of [['When', 'will', 'Pops'], ['Will', 'Aunt', 'Bea'], ['Can', 'Aunt Bea']]) {
      const preds = getPredictions(tokens, { peopleList: customPeople });
      const texts = preds.map(p => p.text);
      assert.ok(preds.every(p => p.source !== 'fallback'), `Fallback leaked for ${JSON.stringify(tokens)}`);
      assert.ok(texts.includes('come') && texts.includes('call'), `Expected bare-infinitive verbs for ${JSON.stringify(tokens)}, got ${JSON.stringify(texts)}`);
      assert.ok(!texts.includes('is coming') && !texts.includes('called'), `Declarative person follow-up leaked for ${JSON.stringify(tokens)}: ${JSON.stringify(texts)}`);
    }

    // Declarative sentences and complete copula WH-questions must NOT be overridden
    const whenIsDoctor = getPredictions(['When', 'is', 'the', 'doctor']).map(p => p.text);
    assert.ok(whenIsDoctor.includes('coming') && whenIsDoctor.includes('here'));
    assert.ok(!whenIsDoctor.includes('is coming'), `Did not expect "is coming" after "When is the doctor": ${JSON.stringify(whenIsDoctor)}`);

    const callHer = getPredictions(['Girl', 'call her']).map(p => p.text);
    assert.equal(callHer[0], 'please');

    const havePhone = getPredictions(['I', 'have', 'the', 'phone']);
    assert.ok(havePhone.length === 24);
    assert.ok(!havePhone.slice(0, 6).every(p => p.source === 'grammar' && p.text === 'seen'), 'Declarative "I have the phone" must not trigger question participle fallback');

    const dontWant = getPredictions(["Don't", 'want']);
    assert.equal(dontWant[0].text, 'to');
  });

  it('paginates 24-item lists cleanly and clamps out-of-range pages', () => {
    const p1 = paginateItems(DEFAULT_STARTERS, 1, 12);
    assert.equal(p1.items.length, 12);
    assert.equal(p1.page, 1);
    assert.equal(p1.pageSize, 12);
    assert.equal(p1.totalPages, 2);
    assert.equal(p1.totalItems, 24);
    assert.equal(p1.hasPrev, false);
    assert.equal(p1.hasNext, true);
    assert.equal(p1.items[0].text, 'Restroom');

    const p2 = paginateItems(DEFAULT_STARTERS, 2, 12);
    assert.equal(p2.items.length, 12);
    assert.equal(p2.page, 2);
    assert.equal(p2.hasPrev, true);
    assert.equal(p2.hasNext, false);
    assert.equal(p2.items[0].text, 'How');

    const stmtP1 = paginateItems(STATEMENTS_BOARD, 1, 12);
    const stmtP3 = paginateItems(STATEMENTS_BOARD, 3, 12);
    assert.equal(stmtP1.totalPages, 3);
    assert.equal(stmtP3.items.length, 12);
    assert.equal(stmtP3.hasNext, false);

    const qP1 = paginateItems(QUESTIONS_BOARD, 1, 12);
    const qP3 = paginateItems(QUESTIONS_BOARD, 3, 12);
    assert.equal(qP1.totalPages, 3);
    assert.equal(qP3.items.length, 12);
    assert.equal(qP3.hasNext, false);

    const p1Five = paginateItems(DEFAULT_STARTERS, 1, 15);
    assert.equal(p1Five.items.length, 15);
    assert.equal(p1Five.totalPages, 2);
    assert.equal(p1Five.hasNext, true);

    const p2Five = paginateItems(DEFAULT_STARTERS, 2, 15);
    assert.equal(p2Five.items.length, 9);
    assert.equal(p2Five.hasPrev, true);
    assert.equal(p2Five.hasNext, false);

    assert.equal(paginateItems(DEFAULT_STARTERS, 0, 12).page, 1);
    assert.equal(paginateItems(DEFAULT_STARTERS, -5, 12).page, 1);
    assert.equal(paginateItems(DEFAULT_STARTERS, 99, 12).page, 2);
    assert.equal(paginateItems(DEFAULT_STARTERS, NaN, 12).page, 1);

    const empty = paginateItems([], 2, 12);
    assert.deepEqual(empty, {
      items: [],
      page: 1,
      pageSize: 12,
      totalPages: 1,
      totalItems: 0,
      hasPrev: false,
      hasNext: false,
    });

    const single = paginateItems(URGENT_BOARD, 1, 12);
    assert.equal(single.items.length, 12);
    assert.equal(single.totalPages, 1);
    assert.equal(single.hasPrev, false);
    assert.equal(single.hasNext, false);
  });

  it('has complete Urgent and category boards', () => {
    assert.equal(URGENT_BOARD.length, 12);
    assert.equal(DEFAULT_STARTERS.length, 24);
    for (const [id, board] of Object.entries(CATEGORY_BOARDS)) {
      assert.ok(board.items.length >= 12, `Category ${id} should have >=12 tiles`);
    }
  });

  it('exposes six 24-tile English topic boards and contextual Basketball and Coffee next words', () => {
    const expected = {
      sports: {
        label: 'Sports & Games',
        texts: [
          'Basketball', 'Football', 'Baseball', 'Golf', 'Tennis', 'Cards',
          'Board game', 'Puzzle', 'Trivia', 'Crossword', 'Play a game', 'Watch the game',
          'Who won', "What's the score", 'Team', 'Halftime', 'Overtime', 'Next game',
          'Win', 'Lose', 'Cheer', 'Friends', 'Couch', 'Snacks',
        ],
      },
      food: {
        label: 'Food & Drinks',
        texts: [
          'Water', 'Ice', 'Coffee', 'Tea', 'Juice', 'Soda',
          'Soup', 'Toast', 'Fruit', 'Yogurt', 'Pudding', 'Crackers',
          'Chicken', 'Pasta', 'Salad', 'Sandwich', 'Breakfast', 'Lunch',
          'Dinner', 'Snack', 'Hungry', 'Thirsty', 'Full', 'No thanks',
        ],
      },
      comfort: {
        label: 'Comfort & Body',
        texts: [
          'Head', 'Neck', 'Back', 'Arm', 'Hand', 'Leg',
          'Foot', 'Chest', 'Stomach', 'Throat', 'Eyes', 'Glasses',
          'Hearing aid', 'Blanket', 'Pillow', 'Socks', 'Gown', 'Lip balm',
          'Tissue', 'Cold', 'Hot', 'Itchy', 'Dizzy', 'Tired',
        ],
      },
      entertainment: {
        label: 'TV, Music & Room',
        texts: [
          'TV', 'Music', 'Radio', 'Movie', 'News', 'Show',
          'Book', 'Phone', 'Charger', 'Volume up', 'Volume down', 'Change channel',
          'Turn on', 'Turn off', 'Lights', 'Window', 'Curtains', 'Door',
          'Quiet', 'Too loud', 'Bright', 'Dark', 'Sit up', 'Lie down',
        ],
      },
      feelings: {
        label: 'Feelings & Social',
        texts: [
          'Happy', 'Sad', 'Worried', 'Scared', 'Frustrated', 'Grateful',
          'Proud', 'Bored', 'Lonely', 'Confused', 'Calm', 'Overwhelmed',
          'Love you', 'Miss you', 'Thank you', 'Sorry', 'Good morning', 'Good night',
          "Glad you're here", 'Visit', 'Hug', 'Smile', 'Laugh', 'Pray',
        ],
      },
      places: {
        label: 'Time & Places',
        texts: [
          'Home', 'Room', 'Hallway', 'Outside', 'Chair', 'Bed',
          'Hospital', 'Therapy', 'Today', 'Tonight', 'Tomorrow', 'Later',
          'Soon', 'Now', 'Morning', 'Afternoon', 'Evening', 'Night',
          'Weekend', 'Yesterday', 'Next week', 'Wait', 'Early', 'Late',
        ],
      },
    };

    for (const [id, spec] of Object.entries(expected)) {
      const board = CATEGORY_BOARDS[id];
      assert.ok(board, `Missing topic board ${id}`);
      assert.equal(board.label, spec.label);
      assert.equal(board.items.length, 24, `${id} should have exactly 24 tiles`);
      assert.deepEqual(board.items.map(item => item.text), spec.texts);
      const norms = board.items.map(item => item.text.trim().toLowerCase());
      assert.equal(new Set(norms).size, 24, `${id} has duplicate tiles`);
      const conceptIds = [];
      for (const item of board.items) {
        assert.equal(typeof item.conceptId, 'string', `${id} tile "${item.text}" missing conceptId`);
        assert.ok(item.conceptId.trim().length > 0, `${id} tile "${item.text}" has empty conceptId`);
        conceptIds.push(item.conceptId);
        const next = getLocalizedPredictions([item.text]);
        assert.equal(next.length, 24, `Expected 24 next words after "${item.text}"`);
        assert.notEqual(next[0].source, 'fallback', `"${item.text}" fell through to generic endings`);
        assert.ok(
          next.slice(0, 12).some(pred => pred.source === 'rule'),
          `"${item.text}" did not jump to a contextual rule`,
        );
      }
      assert.equal(new Set(conceptIds).size, 24, `${id} conceptIds must be unique on the board`);
    }

    const basketball = getLocalizedPredictions(['Basketball']).map(pred => pred.text.toLowerCase());
    for (const phrase of ['game', 'tonight', 'on tv', 'who won', "what's the score"]) {
      assert.ok(basketball.includes(phrase), `Basketball next words missing "${phrase}": ${JSON.stringify(basketball)}`);
    }
    const coffee = getLocalizedPredictions(['Coffee']).map(pred => pred.text.toLowerCase());
    for (const phrase of ['please', 'hot', 'iced', 'with cream', 'not now']) {
      assert.ok(coffee.includes(phrase), `Coffee next words missing "${phrase}": ${JSON.stringify(coffee)}`);
    }
  });
});

import {
  SUPPORTED_LANGUAGES,
  LANGUAGE_PACKS,
  CONCEPT_PHRASES,
  PAIN_LOCATION_CONCEPTS,
  COMMON_CONCEPTS,
  FRAGMENT_CONCEPTS,
  REQUIRED_CONCEPT_IDS,
  CONCEPT_TRANSLATIONS,
  getConceptTranslation,
  lookupConceptIdForText,
  translateTokens,
  getLanguageMeta,
  getUiStrings,
  getLocalizedBoards,
  getLocalizedPredictions,
  formatLocalizedSentence,
  normalizeKey,
} from '../predictions.js';

describe('World Languages (12) & Per-Device Custom Words', () => {
  it('exposes all 12 languages with localized tabs, pagination UI, 24-tile boards, and 24 unique predictions', () => {
    assert.equal(SUPPORTED_LANGUAGES.length, 12);
    const codes = SUPPORTED_LANGUAGES.map(l => l.code);
    for (const c of ['en', 'es', 'zh', 'hi', 'ar', 'fr', 'pt', 'de', 'ja', 'ko', 'hmn', 'hy']) {
      assert.ok(codes.includes(c), `Missing language: ${c}`);
      const meta = getLanguageMeta(c);
      assert.match(meta.bcp47, /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, `Expected valid BCP-47 tag for ${c}: ${meta.bcp47}`);

      const ui = getUiStrings(c);
      assert.ok(ui.speak && ui.undo && ui.clear && ui.testPhrase);
      assert.ok(ui.tabs.statements, `Missing statements tab label for ${c}`);
      assert.ok(ui.tabs.questions, `Missing questions tab label for ${c}`);
      assert.ok(ui.prevPage, `Missing prevPage UI label for ${c}`);
      assert.ok(ui.nextPage, `Missing nextPage UI label for ${c}`);
      assert.ok(ui.pageLabel && ui.pageLabel.includes('{page}') && ui.pageLabel.includes('{total}'), `Invalid pageLabel for ${c}: ${ui.pageLabel}`);

      if (c !== 'en') {
        const pack = LANGUAGE_PACKS[c];
        assert.ok(pack.ui?.tabs?.statements, `${c} must define pack.ui.tabs.statements explicitly`);
        assert.ok(pack.ui?.tabs?.questions, `${c} must define pack.ui.tabs.questions explicitly`);
        assert.ok(pack.ui?.prevPage, `${c} must define pack.ui.prevPage explicitly`);
        assert.ok(pack.ui?.nextPage, `${c} must define pack.ui.nextPage explicitly`);
        assert.ok(pack.ui?.pageLabel, `${c} must define pack.ui.pageLabel explicitly`);
        assert.ok(Array.isArray(pack.statements) && pack.statements.length === 36, `${c} must define 36 pack.statements items`);
        assert.ok(Array.isArray(pack.questions) && pack.questions.length === 36, `${c} must define 36 pack.questions items`);
        assert.ok(Array.isArray(pack.endings) && pack.endings.length >= 24, `${c} must define >=24 pack.endings`);
        const endingNorms = pack.endings.map(e => e.trim().toLowerCase());
        assert.equal(new Set(endingNorms).size, endingNorms.length, `Duplicate endings in ${c}`);
      }

      const boards = getLocalizedBoards(c);
      for (const bid of ['starters', 'statements', 'questions', 'urgent', 'people', 'momma', 'tv', 'replies']) {
        assert.ok(boards[bid].items.length >= 12, `${c}.${bid} must have >=12 items`);
      }

      for (const bid of ['starters', 'statements', 'questions']) {
        const items = boards[bid].items;
        const expectedLen = (bid === 'statements' || bid === 'questions') ? 36 : 24;
        const expectedPages = expectedLen / 12;
        assert.equal(items.length, expectedLen, `Expected ${expectedLen} tiles in ${c}.${bid}, got ${items.length}`);
        const norms = items.map(i => i.text.trim().toLowerCase());
        assert.equal(new Set(norms).size, expectedLen, `Duplicate tile in ${c}.${bid}`);

        const p1 = paginateItems(items, 1, 12);
        const p2 = paginateItems(items, 2, 12);
        assert.equal(p1.totalPages, expectedPages, `Expected ${expectedPages} pages for ${c}.${bid}`);
        assert.equal(p1.items.length, 12);
        assert.equal(p2.items.length, 12);
        if (expectedPages === 3) {
          assert.equal(paginateItems(items, 3, 12).items.length, 12);
        }
      }

      // Empty tokens return 24 unique localized starters
      const emptyNext = getLocalizedPredictions([], { lang: c });
      assert.equal(emptyNext.length, 24, `Expected 24 empty-token predictions in ${c}`);
      assert.equal(new Set(emptyNext.map(n => n.text.trim().toLowerCase())).size, 24, `Duplicate empty-token prediction in ${c}`);

      // Every tile across starters, statements, and questions expands to 24 unique predictions
      for (const bid of ['starters', 'statements', 'questions']) {
        for (const tile of boards[bid].items) {
          const next = getLocalizedPredictions([tile.text], { lang: c });
          assert.equal(next.length, 24, `Expected 24 predictions in ${c}.${bid} after "${tile.text}", got ${next.length}`);
          const norms = next.map(n => n.text.trim().toLowerCase());
          assert.equal(new Set(norms).size, 24, `Duplicate prediction in ${c}.${bid} after "${tile.text}"`);
          assert.ok(!norms.includes(tile.text.trim().toLowerCase()), `Should not echo last tile "${tile.text}" in ${c}.${bid}`);
        }
      }
    }
    assert.equal(getLanguageMeta('ar').dir, 'rtl');
    assert.equal(getLanguageMeta('en').dir, 'ltr');
  });

  it('wires non-English pack.statements, pack.questions, and pack.momma into getLocalizedBoards without English leaks', () => {
    for (const c of ['es', 'zh', 'hi', 'ar', 'fr', 'pt', 'de', 'ja', 'ko', 'hmn', 'hy']) {
      const boards = getLocalizedBoards(c);
      assert.deepEqual(boards.statements.items, LANGUAGE_PACKS[c].statements, `${c} statements should come from pack.statements`);
      assert.deepEqual(boards.questions.items, LANGUAGE_PACKS[c].questions, `${c} questions should come from pack.questions`);
      if (LANGUAGE_PACKS[c].momma) {
        assert.deepEqual(boards.momma.items, LANGUAGE_PACKS[c].momma, `${c} momma should come from pack.momma`);
      }
    }
  });

  it('formats CJK sentences without spaces and Spanish/Arabic sentences cleanly', () => {
    assert.equal(formatLocalizedSentence(['我', '想要', '喝水'], 'zh'), '我想要喝水');
    assert.equal(formatLocalizedSentence(['私は', 'お水が欲しい'], 'ja'), '私はお水が欲しい');
    assert.equal(formatLocalizedSentence(['yo', 'necesito', 'agua'], 'es'), 'Yo necesito agua');
    assert.equal(formatLocalizedSentence(['أنا', 'أحتاج', 'ماء'], 'ar'), 'أنا أحتاج ماء');
  });

  it('merges per-device custom board words at the front without duplicates', () => {
    const boards = getLocalizedBoards('en', {
      customBoardWords: {
        starters: [
          { text: 'Ice cream', speakText: 'I would like some ice cream', instantSpeak: true },
          { text: 'Water', speakText: 'Cold water please', instantSpeak: true },
        ],
      },
    });
    assert.equal(boards.starters.items[0].text, 'Ice cream');
    assert.equal(boards.starters.items[0].instantSpeak, true);
    assert.equal(boards.starters.items[1].text, 'Water');
    const waterCount = boards.starters.items.filter(i => i.text.toLowerCase() === 'water').length;
    assert.equal(waterCount, 1, 'Custom word should override without duplicating built-in tile');
  });

  it('surfaces How, Are/Is/Do/We, Where, Who, and pronouns on Home across all 12 languages with 36-tile Statements & Questions', () => {
    const expectedCoreOnHome = {
      en: ['q.how', 'q.are', 'q.is', 'q.do', 'core.we', 'q.where', 'q.who'],
      es: ['q.how', 'q.are', 'q.is', 'q.do_you_do', 'core.we', 'q.where', 'q.who'],
      zh: ['q.how', 'q.are_you_there', 'q.is', 'q.do_you_want', 'core.we', 'q.where', 'q.who'],
      hi: ['q.how', 'q.yn_they', 'q.yn_this', 'q.yn_you', 'core.we', 'q.where', 'q.who'],
      ar: ['q.how', 'q.are_they', 'q.is_this', 'q.do', 'core.we', 'q.where', 'q.who'],
      fr: ['q.how', 'q.are_they', 'q.is_it', 'q.does', 'core.we', 'q.where', 'q.who'],
      pt: ['q.how', 'q.are', 'q.is', 'q.do_you', 'core.we', 'q.where', 'q.who'],
      de: ['q.how', 'q.are', 'q.is', 'q.do_you_do', 'core.we', 'q.where', 'q.who'],
      ja: ['q.how', 'q.are_they_here', 'q.is_it', 'q.do_you_do', 'core.we', 'q.where', 'q.who'],
      ko: ['q.how', 'q.is_there', 'q.is_it', 'q.do_you_do', 'core.we', 'q.where', 'q.who'],
      hmn: ['q.how', 'q.are', 'q.is', 'q.do', 'core.we', 'q.where', 'q.who'],
      hy: ['q.how', 'q.is_there', 'q.is', 'q.did', 'core.we', 'q.where', 'q.who'],
    };

    for (const [code, requiredCids] of Object.entries(expectedCoreOnHome)) {
      const boards = getLocalizedBoards(code);
      const homeCids = new Set(boards.starters.items.map(i => i.conceptId));
      for (const cid of requiredCids) {
        assert.ok(homeCids.has(cid), `Expected ${code} Home board to surface conceptId "${cid}"`);
      }
      assert.equal(boards.statements.items.length, 36, `${code} statements must have 36 tiles`);
      assert.equal(boards.questions.items.length, 36, `${code} questions must have 36 tiles`);
      const qCids = new Set(boards.questions.items.map(i => i.conceptId));
      for (const qcid of ['q.would', 'q.have', 'q.should', 'q.may', 'q.was', 'q.were', 'q.whose', 'q.which', 'q.how_is', 'q.how_are', 'q.do_you', 'q.is_your']) {
        assert.ok(qCids.has(qcid), `Expected ${code} Questions board to include "${qcid}"`);
      }
      const sCids = new Set(boards.statements.items.map(i => i.conceptId));
      for (const scid of ['core.give', 'core.bring', 'core.help', 'reply.sorry', 'core.your', 'core.our', 'core.go', 'core.pay']) {
        assert.ok(sCids.has(scid), `Expected ${code} Statements board to include "${scid}"`);
      }
    }
  });

  it('expands localized How/Are/Is/Do/We and family-chain rules with rule-backed top predictions across all 11 non-English languages', () => {
    const localizedChains = {
      es: [['Cómo'], ['Cómo', 'está'], ['Cómo', 'está', 'tu'], ['Cómo', 'están'], ['Cómo', 'están', 'tus'], ['Están', 'mis'], ['Está', 'tu'], ['Nosotros'], ['Dar'], ['Traer'], ['Ayudar'], ['Lo siento']],
      zh: [['怎么'], ['怎么样'], ['还好吗'], ['是不是'], ['在吗'], ['我们'], ['让我们'], ['你是否'], ['请问你的'], ['给'], ['拿来'], ['帮忙'], ['对不起']],
      hi: [['कैसे'], ['कैसा है'], ['कैसे हैं'], ['क्या आप'], ['क्या वे'], ['क्या यह'], ['हम'], ['देना'], ['लाना'], ['मदद'], ['माफ़ कीजिए']],
      ar: [['كيف'], ['كيف حال'], ['كيف حالكم'], ['هل'], ['هل هم'], ['هل هذا'], ['نحن'], ['أعطِ'], ['أحضر'], ['ساعد'], ['آسف']],
      fr: [['Comment'], ['Comment va'], ['Comment vont'], ['Est-ce'], ['Est-ce que'], ['Est-ce que tu'], ['Sont-ils'], ['Nous'], ['Donner'], ['Apporter'], ['Aider'], ['Désolé']],
      pt: [['Como'], ['Como está'], ['Como está', 'seu'], ['Como estão'], ['Estão'], ['Estão', 'meus'], ['Está'], ['Nós'], ['Você faz'], ['Dar'], ['Trazer'], ['Ajudar'], ['Desculpa']],
      de: [['Wie'], ['Wie geht es'], ['Wie geht es euch'], ['Sind'], ['Sind', 'meine'], ['Ist'], ['Ist', 'meine'], ['Ist', 'dein'], ['Ist', 'deine'], ['Dein'], ['Deine'], ['Wir'], ['Tun Sie'], ['Gib'], ['Bring'], ['Hilfe'], ['Tut mir leid']],
      ja: [['どう'], ['調子はどう'], ['お元気ですか'], ['いますか'], ['ですか'], ['しますか'], ['私たち'], ['あなたは'], ['ください'], ['持ってきて'], ['手伝う'], ['ごめんなさい']],
      ko: [['어떻게'], ['어때요'], ['어떠세요'], ['있나요'], ['인가요'], ['하나요'], ['우리'], ['당신은'], ['주다'], ['가져오다'], ['도와'], ['미안해요']],
      hmn: [['Li cas'], ['Zoo li cas'], ['Nyob li cas'], ['Puas nyob'], ['Puas yog'], ['Puas ua'], ['Peb'], ['Koj puas'], ['Muab'], ['Nqa'], ['Pab'], ['Thov txim']],
      hy: [['Ինչպե՞ս'], ['Ինչպե՞ս է'], ['Ինչպե՞ս եք'], ['Արդյո՞ք'], ['Կա՞'], ['Մենք'], ['Արդյո՞ք դուք'], ['Արդյո՞ք քո'], ['Տվեք'], ['Բերեք'], ['Օգնեք'], ['Ներողություն']],
    };

    for (const [lang, chains] of Object.entries(localizedChains)) {
      for (const tokens of chains) {
        const preds = getLocalizedPredictions(tokens, { lang });
        assert.equal(preds.length, 24, `Expected 24 predictions for ${lang} ${JSON.stringify(tokens)}`);
        assert.ok(
          preds.slice(0, 12).every(p => p.source !== 'fallback'),
          `Expected Page 1 (top 12) for ${lang} ${JSON.stringify(tokens)} to be rule-backed, got ${JSON.stringify(preds.slice(0, 12))}`,
        );
      }
    }
    // Check explicit multi-step Spanish family chain: Cómo -> está -> tu -> papá
    assert.ok(getLocalizedPredictions(['Cómo'], { lang: 'es' }).some(p => p.text === 'está'));
    assert.ok(getLocalizedPredictions(['Cómo', 'está'], { lang: 'es' }).some(p => p.text === 'tu'));
    assert.ok(getLocalizedPredictions(['Cómo', 'está', 'tu'], { lang: 'es' }).some(p => p.text === 'papá'));
    assert.ok(getLocalizedPredictions(['Están', 'mis'], { lang: 'es' }).some(p => p.text === 'lentes'));
    // Check explicit German grammatical number/gender agreement chains:
    // Plural 'Sind meine' excludes singular nouns ('Brille', 'Familie') and includes plural ('Schuhe')
    const deSindMeine = getLocalizedPredictions(['Sind', 'meine'], { lang: 'de' }).map(p => p.text);
    assert.ok(deSindMeine.includes('Schuhe'), 'Expected "Sind meine Schuhe"');
    assert.ok(!deSindMeine.includes('Brille'), 'Did not expect singular "Brille" after plural "Sind meine"');
    assert.ok(!deSindMeine.includes('Familie'), 'Did not expect singular "Familie" after plural "Sind meine"');
    // Singular feminine 'Ist meine' includes 'Brille' and 'Familie'
    const deIst = getLocalizedPredictions(['Ist'], { lang: 'de' }).map(p => p.text);
    assert.ok(deIst.includes('meine'), 'Expected "meine" after "Ist"');
    assert.ok(deIst.includes('deine'), 'Expected "deine" after "Ist"');
    const deIstMeine = getLocalizedPredictions(['Ist', 'meine'], { lang: 'de' }).map(p => p.text);
    assert.ok(deIstMeine.includes('Brille'), 'Expected "Ist meine Brille"');
    assert.ok(deIstMeine.includes('Familie'), 'Expected "Ist meine Familie"');
    // Masculine/neuter 'Ist dein' includes 'Vater'/'Handy' and excludes feminine nouns
    const deIstDein = getLocalizedPredictions(['Ist', 'dein'], { lang: 'de' }).map(p => p.text);
    assert.ok(deIstDein.includes('Vater'), 'Expected "Ist dein Vater"');
    assert.ok(deIstDein.includes('Handy'), 'Expected "Ist dein Handy"');
    for (const fem of ['Mutter', 'Familie', 'Arbeit', 'Schwester', 'Tochter']) {
      assert.ok(!deIstDein.includes(fem), `Did not expect feminine "${fem}" after masculine/neuter "Ist dein"`);
    }
    // Feminine 'Ist deine' includes 'Mutter', 'Familie', 'Arbeit', 'Schwester', 'Tochter'
    const deIstDeine = getLocalizedPredictions(['Ist', 'deine'], { lang: 'de' }).map(p => p.text);
    for (const fem of ['Mutter', 'Familie', 'Arbeit', 'Schwester', 'Tochter']) {
      assert.ok(deIstDeine.includes(fem), `Expected feminine "${fem}" after "Ist deine"`);
    }
    // Standalone possessive 'Dein' vs 'Deine' agreement
    const deDein = getLocalizedPredictions(['Dein'], { lang: 'de' }).map(p => p.text);
    assert.ok(deDein.includes('Vater') && deDein.includes('Handy'));
    for (const fem of ['Mutter', 'Familie', 'Arbeit', 'Schwester', 'Tochter']) {
      assert.ok(!deDein.includes(fem), `Did not expect feminine "${fem}" after masculine/neuter "Dein"`);
    }
    const deDeine = getLocalizedPredictions(['Deine'], { lang: 'de' }).map(p => p.text);
    for (const fem of ['Mutter', 'Familie', 'Arbeit', 'Schwester', 'Tochter']) {
      assert.ok(deDeine.includes(fem), `Expected feminine "${fem}" after "Deine"`);
    }
    // Check explicit Portuguese family chain: Como -> está -> seu -> pai
    assert.ok(getLocalizedPredictions(['Como', 'está', 'seu'], { lang: 'pt' }).some(p => p.text === 'pai'));
  });

  it('prevents localized starters from repeating the starter token or creating adjacent duplicate words', () => {
    for (const { code } of SUPPORTED_LANGUAGES) {
      if (code === 'en') continue;
      const boards = getLocalizedBoards(code);
      const checked = new Set();
      for (const bid of ['starters', 'questions', 'statements']) {
        for (const item of boards[bid].items) {
          const text = item.text;
          const norm = text.trim().toLowerCase();
          if (checked.has(norm)) continue;
          checked.add(norm);
          const words = norm.split(/\s+/).filter(Boolean);
          const lastWord = words[words.length - 1] || '';
          const preds = getLocalizedPredictions([text], { lang: code });
          for (const p of preds) {
            // Hmong pain-context rule entries ("mob heev" / "mob me ntsis") are explicitly
            // preserved for pain.bad concept mapping (verified separately below).
            if (code === 'hmn' && item.conceptId === 'urgent.pain' && p.source === 'rule') continue;
            const pNorm = p.text.trim().toLowerCase();
            const firstCandWord = pNorm.split(/\s+/)[0] || '';
            assert.notEqual(
              firstCandWord,
              lastWord,
              `Adjacent duplicate after ${code}.${bid} "${text}": "${p.text}"`,
            );
          }
          if (item.conceptId === 'q.how') {
            for (const p of preds) {
              assert.ok(
                !p.text.trim().toLowerCase().includes(norm),
                `Localized q.how starter ${code} "${text}" repeated inside prediction "${p.text}"`,
              );
            }
          }
        }
      }
    }

    // Verify clean composition & rule chaining for the 5 fixed localized 'How' rules
    const hiHow = getLocalizedPredictions(['कैसे'], { lang: 'hi' }).map(p => p.text);
    assert.ok(!hiHow.includes('कैसा है') && !hiHow.includes('कैसे हैं'));
    assert.ok(hiHow.includes('हैं') && hiHow.includes('है'));
    assert.ok(getLocalizedPredictions(['कैसे', 'हैं'], { lang: 'hi' }).slice(0, 12).every(p => p.source !== 'fallback'));
    assert.ok(getLocalizedPredictions(['कैसे', 'है'], { lang: 'hi' }).slice(0, 12).every(p => p.source !== 'fallback'));

    const arHow = getLocalizedPredictions(['كيف'], { lang: 'ar' }).map(p => p.text);
    assert.ok(!arHow.includes('كيف حال') && !arHow.includes('كيف حالكم'));
    assert.ok(arHow.includes('حال') && arHow.includes('حالكم'));
    assert.ok(getLocalizedPredictions(['كيف', 'حال'], { lang: 'ar' }).some(p => p.text === 'والدك'));
    assert.ok(getLocalizedPredictions(['كيف', 'حالكم'], { lang: 'ar' }).some(p => p.text === 'اليوم'));

    const jaHow = getLocalizedPredictions(['どう'], { lang: 'ja' }).map(p => p.text);
    assert.ok(!jaHow.includes('お元気ですか') && !jaHow.includes('調子はどう'));
    assert.ok(jaHow.includes('ですか'));

    const hmnHow = getLocalizedPredictions(['Li cas'], { lang: 'hmn' }).map(p => p.text);
    assert.ok(!hmnHow.includes('zoo li cas') && !hmnHow.includes('nyob li cas') && !hmnHow.includes('siv li cas'));

    const hyHow = getLocalizedPredictions(['Ինչպե՞ս'], { lang: 'hy' }).map(p => p.text);
    assert.ok(!hyHow.includes('ինչպե՞ս է') && !hyHow.includes('ինչպե՞ս եք'));
    assert.ok(hyHow.includes('է') && hyHow.includes('եք'));
    assert.ok(getLocalizedPredictions(['Ինչպե՞ս', 'է'], { lang: 'hy' }).some(p => p.text === 'քո հայրը'));
    assert.ok(getLocalizedPredictions(['Ինչպե՞ս', 'եք'], { lang: 'hy' }).some(p => p.text === 'դուք'));
  });

  it('keeps Chinese q.is_your a prefix so 吗 is not embedded mid-sentence', () => {
    const tile = getLocalizedBoards('zh').questions.items.find(i => i.conceptId === 'q.is_your');
    assert.equal(tile.text, '请问你的');
    assert.equal(CONCEPT_PHRASES['q.is_your'].zh, tile.text);
    assert.equal(tile.text.includes('…'), false);
    assert.equal(tile.text.endsWith('吗'), false);

    const preds = getLocalizedPredictions([tile.text], { lang: 'zh' });
    assert.equal(preds[0].text, '家人还好吗');
    assert.equal(preds[1].text, '爸爸还好吗');
    assert.equal(preds.filter(p => p.source === 'rule').length, 12);

    for (const pred of preds.filter(p => p.source === 'rule')) {
      const sentence = formatLocalizedSentence([tile.text, pred.text], 'zh');
      assert.equal(sentence.includes('…'), false, sentence);
      assert.equal(sentence.indexOf('吗'), sentence.length - 1, `吗 embedded mid-sentence in "${sentence}"`);
    }
    assert.equal(formatLocalizedSentence([tile.text, preds[0].text], 'zh'), '请问你的家人还好吗');

    const enTile = getLocalizedBoards('en').questions.items.find(i => i.conceptId === 'q.is_your');
    assert.deepEqual(translateTokens([tile], 'en'), {
      translatedSentence: 'Is your',
      hasUntranslated: false,
      targetLangCode: 'en',
    });
    assert.deepEqual(translateTokens([enTile], 'zh'), {
      translatedSentence: '请问你的',
      hasUntranslated: false,
      targetLangCode: 'zh',
    });
  });

  it('joins multi-token CJK suffixes without spaces for meta.noSpaces languages (zh, ja)', () => {
    // Chinese: ['怎么', '样'] matches pack.rules['怎么样'] rather than '怎么 样'
    const zhHowAre = getLocalizedPredictions(['怎么', '样'], { lang: 'zh' });
    assert.equal(zhHowAre.length, 24);
    assert.ok(
      zhHowAre.slice(0, 12).every(p => p.source === 'rule'),
      `Expected top 12 after ['怎么', '样'] to be rule-backed, got ${JSON.stringify(zhHowAre.slice(0, 12))}`,
    );
    const zhHowAreTexts = zhHowAre.slice(0, 12).map(p => p.text);
    for (const expected of ['你的', '爸爸', '妈妈', '家人']) {
      assert.ok(zhHowAreTexts.includes(expected), `Expected '${expected}' in ${JSON.stringify(zhHowAreTexts)}`);
    }
    assert.ok(!zhHowAreTexts.includes('样'), 'Should not repeat last token 样');
    assert.equal(formatLocalizedSentence(['怎么', '样', '你的'], 'zh'), '怎么样你的');

    // Longer no-space rule keys take precedence over shorter trailing keys
    const zhINeed = getLocalizedPredictions(['我', '需要'], { lang: 'zh' });
    assert.equal(zhINeed[0].text, '去洗手间');
    assert.equal(zhINeed[0].source, 'rule');
    const zhRestroom = getLocalizedPredictions(['我', '需要', '去洗手间'], { lang: 'zh' });
    assert.ok(zhRestroom.slice(0, 12).every(p => p.source === 'rule'));
    assert.equal(zhRestroom[0].text, '现在');
    assert.ok(zhRestroom.slice(0, 12).some(p => p.text === '请扶我起来'));

    // Preserve customRules, learnedTransitions, person-trigger matching, and duplicate filtering
    const zhWithCustomAndLearned = getLocalizedPredictions(['怎么', '样'], {
      lang: 'zh',
      customRules: { 怎么样: ['我的朋友', '样'], '怎么 样': ['不应匹配'] },
      learnedTransitions: { 怎么样: { 谢谢: 2 } },
    });
    assert.equal(zhWithCustomAndLearned[0].text, '我的朋友');
    assert.equal(zhWithCustomAndLearned[0].source, 'custom');
    assert.ok(!zhWithCustomAndLearned.some(p => p.text === '不应匹配'));
    assert.ok(!zhWithCustomAndLearned.some(p => p.text === '样'));
    const learnedIdx = zhWithCustomAndLearned.findIndex(p => p.text === '谢谢' && p.source === 'learned');
    assert.equal(learnedIdx, 1, 'Expected learned transition from no-space key 怎么样 immediately after custom rule');

    const zhPersonTrigger = getLocalizedPredictions(['打', '电话'], {
      lang: 'zh',
      peopleList: ['Pops'],
    });
    assert.ok(
      zhPersonTrigger.some(p => p.text === 'Pops' && p.source === 'people'),
      `Expected no-space person trigger '打电话' to surface Pops, got ${JSON.stringify(zhPersonTrigger.slice(0, 6))}`,
    );

    // Japanese: multi-token no-space rule matching (both fallback-avoidance and precedence)
    const jaHow = getLocalizedPredictions(['調子', 'はどう'], { lang: 'ja' });
    assert.equal(jaHow.length, 24);
    assert.ok(
      jaHow.slice(0, 12).every(p => p.source === 'rule'),
      `Expected top 12 after ['調子', 'はどう'] to be rule-backed, got ${JSON.stringify(jaHow.slice(0, 12))}`,
    );
    const jaHowTexts = jaHow.slice(0, 12).map(p => p.text);
    for (const expected of ['お父さん', 'お母さん', 'ご家族']) {
      assert.ok(jaHowTexts.includes(expected), `Expected '${expected}' in ${JSON.stringify(jaHowTexts)}`);
    }
    assert.equal(formatLocalizedSentence(['調子', 'はどう', 'お父さん'], 'ja'), '調子はどうお父さん');

    const jaGenki = getLocalizedPredictions(['お元気', 'ですか'], { lang: 'ja' });
    assert.ok(
      jaGenki.slice(0, 12).every(p => p.source === 'rule'),
      `Expected top 12 after ['お元気', 'ですか'] to be rule-backed, got ${JSON.stringify(jaGenki.slice(0, 12))}`,
    );
    const jaGenkiTexts = jaGenki.slice(0, 12).map(p => p.text);
    for (const expected of ['あなた', 'お子さん', 'ご両親', 'ご家族']) {
      assert.ok(jaGenkiTexts.includes(expected), `Expected '${expected}' in ${JSON.stringify(jaGenkiTexts)}`);
    }
    assert.ok(!jaGenkiTexts.includes('ですか'), 'Should not repeat last token ですか');
  });
});

describe('Editable Per-Device peopleList & 12-Language Propagation', () => {
  it('initializes from DEFAULT_PEOPLE and migrates legacy customPeople to the front without duplicates', () => {
    assert.deepEqual(resolvePeopleList(), DEFAULT_PEOPLE);

    const migrated = resolvePeopleList({ customPeople: ['Pops', 'dad', '  Nana  ', 'pops'] });
    assert.equal(migrated[0], 'Pops');
    assert.equal(migrated[1], 'dad');
    assert.equal(migrated[2], 'Nana');
    assert.equal(migrated.filter(n => n.toLowerCase() === 'dad').length, 1);
    assert.equal(migrated.filter(n => n.toLowerCase() === 'pops').length, 1);
    assert.equal(migrated.length, DEFAULT_PEOPLE.length + 2);

    // Explicit peopleList is authoritative (including empty list and removed defaults)
    assert.deepEqual(resolvePeopleList({ peopleList: ['Mom', 'Pops', 'mom'], customPeople: ['Ignored'] }), ['Mom', 'Pops']);
    assert.deepEqual(resolvePeopleList({ peopleList: [], customPeople: ['Ignored'] }), []);
  });

  it('supports pure add, rename, reorder (up/down), remove-default, and reset helpers', () => {
    let list = resetPeopleList();
    assert.deepEqual(list, DEFAULT_PEOPLE);

    // Add (prepends, trims, rejects empty/duplicate)
    list = addPerson(list, '  Pops  ');
    assert.equal(list[0], 'Pops');
    assert.equal(list.length, DEFAULT_PEOPLE.length + 1);
    assert.deepEqual(addPerson(list, 'pops'), list);
    assert.deepEqual(addPerson(list, '   '), list);

    // Rename (by name and by index, casing update allowed, collision rejected)
    list = renamePerson(list, 'Dad', 'Grandpa');
    assert.ok(list.includes('Grandpa'));
    assert.ok(!list.includes('Dad'));
    list = renamePerson(list, 0, 'pops');
    assert.equal(list[0], 'pops');
    list = renamePerson(list, 0, 'Pops');
    assert.equal(list[0], 'Pops');
    assert.deepEqual(renamePerson(list, 'Pops', 'Mom'), list);
    assert.deepEqual(renamePerson(list, 'Pops', '   '), list);

    // Reorder (up/down and -1/+1, clamps at boundaries)
    assert.deepEqual(movePerson(['A', 'B', 'C'], 'A', 'up'), ['A', 'B', 'C']);
    assert.deepEqual(movePerson(['A', 'B', 'C'], 'C', 'down'), ['A', 'B', 'C']);
    assert.deepEqual(movePerson(['A', 'B', 'C'], 'B', 'up'), ['B', 'A', 'C']);
    assert.deepEqual(movePerson(['A', 'B', 'C'], 0, 1), ['B', 'A', 'C']);
    assert.deepEqual(movePerson(['A', 'B', 'C'], 'A', 1), ['B', 'A', 'C']);
    assert.deepEqual(movePerson(['A', 'B', 'C'], 2, -1), ['A', 'C', 'B']);

    // Remove built-in defaults cleanly
    list = removePerson(list, 'Friend');
    list = removePerson(list, 'Grandpa');
    assert.ok(!list.includes('Friend'));
    assert.ok(!list.includes('Grandpa'));

    // Reset restores defaults without mutating previous list
    const reset = resetPeopleList();
    assert.deepEqual(reset, DEFAULT_PEOPLE);
    assert.notEqual(reset, DEFAULT_PEOPLE);
    assert.ok(list.includes('Pops'));
  });

  it('renders resolved peopleList followed by localized Nurse and Doctor tiles and Quick Edit UI strings across all 12 languages', () => {
    const customList = ['Pops', 'Nana'];
    const expectedExtras = {
      en: ['Nurse', 'Doctor'],
      es: ['Enfermera', 'Doctor'],
      zh: ['护士', '医生'],
      hi: ['नर्स', 'डॉक्टर'],
      ar: ['الممرضة', 'الطبيب'],
      fr: ['Infirmière', 'Médecin'],
      pt: ['Enfermeira', 'Médico'],
      de: ['Pflegekraft', 'Arzt'],
      ja: ['看護師さん', '先生'],
      ko: ['간호사', '의사'],
      hmn: ['Neeg saib mob', 'Kws kho mob'],
      hy: ['Բուժքույր', 'Բժիշկ'],
    };

    for (const [code, [nurse, doctor]] of Object.entries(expectedExtras)) {
      const boards = getLocalizedBoards(code, { peopleList: customList });
      assert.deepEqual(
        boards.people.items.map(i => i.text),
        ['Pops', 'Nana', nurse, doctor],
        `Unexpected People tiles for ${code}`,
      );
      assert.equal(boards.people.items[2].role, 'urgent');
      assert.equal(boards.people.items[3].role, 'person');

      const ui = getUiStrings(code);
      for (const key of ['quickEditPeople', 'addPerson', 'addPersonPlaceholder', 'renamePerson', 'moveUp', 'moveDown', 'removePerson', 'resetPeople', 'resetPeopleConfirm', 'save', 'cancel']) {
        assert.ok(ui[key] && String(ui[key]).trim().length > 0, `Missing UI string ${code}.${key}`);
        if (code !== 'en') {
          assert.ok(LANGUAGE_PACKS[code].ui?.[key], `Non-English pack ${code} must explicitly define ui.${key}`);
        }
      }
    }

    // Empty peopleList still renders Nurse and Doctor tiles
    assert.deepEqual(
      getLocalizedBoards('es', { peopleList: [] }).people.items.map(i => i.text),
      ['Enfermera', 'Doctor'],
    );
  });

  it('propagates peopleList into Call/Check on/Tell/Ask and excludes removed defaults across English', () => {
    const peopleList = ['Pops', 'Mom', 'Cindy']; // Dad, Friend, Brett, Michael, Mason, Ellie, Logan, Caydence removed
    const learned = recordLearnedSentence({}, ['call', 'Dad']);

    for (const tokens of [['Call'], ['I', 'want', 'to', 'call'], ['to call'], ['Check on'], ['to check on'], ['Tell'], ['Ask']]) {
      const preds = getPredictions(tokens, { peopleList, learnedTransitions: learned });
      const texts = preds.map(p => p.text);
      assert.equal(preds.length, 24);
      assert.deepEqual(texts.slice(0, 3), ['Pops', 'Mom', 'Cindy'], `Expected custom order first after ${JSON.stringify(tokens)}`);
      assert.equal(preds[0].role, 'person');
      for (const removed of ['Dad', 'Friend', 'Brett', 'Michael', 'Mason', 'Ellie', 'Logan', 'Caydence']) {
        assert.ok(!texts.includes(removed), `Removed default "${removed}" leaked after ${JSON.stringify(tokens)}`);
      }
    }

    // Empty peopleList excludes all 10 built-in defaults after Call while keeping Nurse/Doctor
    const afterCallEmpty = getPredictions(['Call'], { peopleList: [] }).map(p => p.text);
    for (const def of DEFAULT_PEOPLE) {
      assert.ok(!afterCallEmpty.includes(def), `Removed default "${def}" leaked with empty peopleList`);
    }
    assert.ok(afterCallEmpty.includes('the nurse'));
    assert.ok(afterCallEmpty.includes('the doctor'));

    // Default behavior preserved when peopleList is omitted
    const defaultAfterCall = getPredictions(['Call']).map(p => p.text);
    assert.equal(defaultAfterCall[0], 'Dad');
    assert.ok(defaultAfterCall.includes('Friend'));
  });

  it('propagates peopleList and excludes removed defaults across all 11 non-English trigger sets', () => {
    const expectedTriggers = {
      es: ['llamar', 'revisar', 'decir', 'preguntar'],
      zh: ['打电话', '看看', '告诉', '问'],
      hi: ['फ़ोन करें', 'देखें', 'बताएं', 'पूछें'],
      ar: ['اتصل بـ', 'اطمئن على', 'أخبر', 'اسأل'],
      fr: ['appeler', 'vérifier', 'dire', 'demander'],
      pt: ['ligar', 'ver como está', 'dizer', 'perguntar'],
      de: ['anrufen', 'nachsehen', 'sagen', 'fragen'],
      ja: ['電話', '確認', '伝えて', '聞いて'],
      ko: ['전화', '확인', '말해줘요', '물어봐요'],
      hmn: ['hu', 'saib xyuas', 'qhia', 'nug'],
      hy: ['զանգել', 'ստուգել', 'ասել', 'հարցնել'],
    };

    const peopleList = ['Pops', 'Nana'];
    for (const [code, triggers] of Object.entries(expectedTriggers)) {
      assert.deepEqual(LANGUAGE_PACKS[code].personTriggers, triggers, `Unexpected personTriggers for ${code}`);
      for (const trigger of triggers) {
        const preds = getLocalizedPredictions([trigger], { lang: code, peopleList });
        const texts = preds.map(p => p.text);
        assert.equal(preds.length, 24, `Expected 24 predictions for ${code} trigger "${trigger}"`);
        assert.deepEqual(texts.slice(0, 2), ['Pops', 'Nana'], `Expected peopleList first for ${code} trigger "${trigger}"`);
        assert.equal(preds[0].role, 'person');
        for (const removed of DEFAULT_PEOPLE) {
          assert.ok(!texts.includes(removed), `Removed default "${removed}" leaked in ${code} after "${trigger}"`);
        }
      }
    }
  });

  it('returns natural dynamic follow-ups for custom/renamed people in English and all 11 localized languages', () => {
    const peopleList = ['Pops', 'Aunt Bea', 'Mom'];
    const enFollowUps = getPredictions(['Pops'], { peopleList }).map(p => p.text);
    assert.equal(enFollowUps.length, 24);
    for (const phrase of ['is coming', 'called', 'please call', 'check on', 'tell them hi', 'I love you']) {
      assert.ok(enFollowUps.includes(phrase), `Missing dynamic follow-up "${phrase}" for Pops`);
    }
    assert.deepEqual(enFollowUps.slice(0, DEFAULT_PERSON_FOLLOW_UPS.length), DEFAULT_PERSON_FOLLOW_UPS);

    for (const code of ['es', 'zh', 'hi', 'ar', 'fr', 'pt', 'de', 'ja', 'ko', 'hmn', 'hy']) {
      const pack = LANGUAGE_PACKS[code];
      assert.ok(Array.isArray(pack.personFollowUps) && pack.personFollowUps.length >= 12, `Missing personFollowUps for ${code}`);
      const next = getLocalizedPredictions(['Pops'], { lang: code, peopleList });
      const texts = next.map(p => p.text);
      assert.equal(next.length, 24, `Expected 24 follow-ups for Pops in ${code}`);
      assert.deepEqual(texts.slice(0, 6), pack.personFollowUps.slice(0, 6), `Expected pack.personFollowUps first for Pops in ${code}`);
    }
  });

  it('preserves proper-noun capitalization for peopleList entries in formatSentence and formatLocalizedSentence', () => {
    const peopleList = ['Pops', 'Aunt Bea', 'Mom'];
    assert.equal(formatSentence(['i', 'want', 'to', 'call', 'pops'], { peopleList }), 'I want to call Pops');
    assert.equal(formatSentence(['check on', 'aunt bea'], { peopleList }), 'Check on Aunt Bea');
    assert.equal(formatSentence(['pops', 'called'], { peopleList }), 'Pops called');
    assert.equal(formatSentence(['i', 'love', 'dad']), 'I love Dad');
    assert.equal(formatLocalizedSentence(['llamar', 'pops'], 'es', { peopleList }), 'Llamar Pops');
    assert.equal(formatLocalizedSentence(['اتصل بـ', 'pops'], 'ar', { peopleList }), 'اتصل بـ Pops');
    assert.equal(formatLocalizedSentence(['llamar', 'aunt bea'], 'es', { peopleList }), 'Llamar Aunt Bea');
    assert.equal(formatLocalizedSentence(['打电话', 'Pops'], 'zh', { peopleList }), '打电话Pops');
  });
});

describe('Canonical Concept-ID Parity Across All 12 Languages', () => {
  const BOARD_ORDER = ['urgent', 'tv', 'replies', 'statements', 'questions', 'starters', 'people', ...TOPIC_BOARD_IDS];

  function buildConceptMap(langCode) {
    const boards = getLocalizedBoards(langCode);
    const map = new Map();
    for (const [cid, table] of Object.entries(CONCEPT_PHRASES)) {
      if (table[langCode]) map.set(cid, { text: table[langCode], speakText: table[langCode], board: 'phrases' });
    }
    for (const bid of BOARD_ORDER) {
      for (const item of boards[bid].items) {
        if (item.conceptId && !map.has(item.conceptId)) {
          map.set(item.conceptId, {
            text: item.text,
            speakText: item.speakText || item.text,
            board: bid,
          });
        }
      }
    }
    for (const [cid, table] of Object.entries(PAIN_LOCATION_CONCEPTS)) {
      map.set(cid, { text: table[langCode], speakText: table[langCode], board: 'pain' });
    }
    for (const [cid, table] of Object.entries(COMMON_CONCEPTS)) {
      map.set(cid, { text: table[langCode], speakText: table[langCode], board: 'common' });
    }
    return map;
  }

  it('assigns non-empty conceptId to every built-in board item (or marks people-list proper names)', () => {
    const defaultPeopleSet = new Set(DEFAULT_PEOPLE.map(n => n.toLowerCase()));
    for (const { code } of SUPPORTED_LANGUAGES) {
      const boards = getLocalizedBoards(code);
      for (const bid of ['starters', 'statements', 'questions', 'urgent', 'tv', 'replies', 'momma', ...TOPIC_BOARD_IDS]) {
        for (const item of boards[bid].items) {
          assert.ok(
            typeof item.conceptId === 'string' && item.conceptId.trim().length > 0,
            `Missing conceptId on ${code}.${bid}: "${item.text}"`,
          );
        }
      }
      for (const item of boards.people.items) {
        const hasConcept = typeof item.conceptId === 'string' && item.conceptId.trim().length > 0;
        const isDefaultPerson = item.role === 'person' && defaultPeopleSet.has(item.text.toLowerCase());
        assert.ok(
          hasConcept || isDefaultPerson,
          `Untagged non-person item on ${code}.people: "${item.text}"`,
        );
      }
      const peopleConceptIds = boards.people.items.map(i => i.conceptId).filter(Boolean);
      assert.ok(peopleConceptIds.includes('people.nurse'), `Missing people.nurse in ${code}`);
      assert.ok(peopleConceptIds.includes('people.doctor'), `Missing people.doctor in ${code}`);
    }
  });

  it('translates MOMMA_BOARD tiles cleanly including Pain, Girl, Friend, Go, and Pay', () => {
    const byText = Object.fromEntries(MOMMA_BOARD.map(item => [item.text, item]));
    assert.equal(byText.Pain.conceptId, 'urgent.pain');
    assert.equal(byText.Want.conceptId, 'core.want');
    assert.equal(byText.Go.conceptId, 'core.go');
    assert.equal(byText.Call.conceptId, 'core.call');
    assert.equal(byText.I.conceptId, 'core.i');
    assert.equal(byText.You.conceptId, 'core.you');
    assert.equal(byText.Basketball.conceptId, 'tv.basketball');
    assert.equal(byText.Girl.conceptId, 'people.girl');
    assert.equal(byText.Friend.conceptId, 'people.friend');
    assert.equal(byText.Pay.conceptId, 'core.pay');
    assert.equal(byText['Check on'].conceptId, 'core.check_on');
    assert.equal(byText.TV.conceptId, 'tv.tv');
    assert.equal(byText.Watch.conceptId, 'tv.watch');
    assert.equal(byText.Listen.conceptId, 'tv.listen');
    assert.equal(byText['What up doc'].conceptId, 'reply.what_up_doc');

    // One-tap Pain on Momma board translates en -> es cleanly
    assert.deepEqual(translateTokens([byText.Pain], 'es'), {
      translatedSentence: 'Tengo dolor',
      hasUntranslated: false,
      targetLangCode: 'es',
    });

    // Common nouns Girl and Friend translate (not treated as untranslated person names)
    assert.deepEqual(translateTokens([byText.Girl], 'es'), {
      translatedSentence: 'Chica',
      hasUntranslated: false,
      targetLangCode: 'es',
    });
    assert.deepEqual(translateTokens([byText.Friend], 'es'), {
      translatedSentence: 'Amigo',
      hasUntranslated: false,
      targetLangCode: 'es',
    });
    assert.deepEqual(translateTokens([byText.Go], 'es'), {
      translatedSentence: 'Ir',
      hasUntranslated: false,
      targetLangCode: 'es',
    });
    assert.deepEqual(translateTokens([byText.Pay], 'es'), {
      translatedSentence: 'Pagar',
      hasUntranslated: false,
      targetLangCode: 'es',
    });

    // All Momma tiles translate cleanly except idioms/fragments with no faithful equivalent
    for (const item of MOMMA_BOARD) {
      for (const { code } of SUPPORTED_LANGUAGES) {
        const result = translateTokens([item], code);
        if (item.conceptId === 'reply.what_up_doc' && !['en', 'es'].includes(code)) {
          assert.equal(result.hasUntranslated, true, `Expected hasUntranslated for ${item.text} -> ${code}`);
          assert.equal(result.translatedSentence, 'What up doc');
        } else if (item.conceptId === 'core.want' && code === 'ar') {
          assert.equal(result.hasUntranslated, true, `Expected hasUntranslated for ${item.text} -> ${code}`);
          assert.equal(result.translatedSentence, 'Want');
        } else {
          assert.equal(result.hasUntranslated, false, `Expected verified translation for MOMMA_BOARD "${item.text}" -> ${code}`);
          assert.ok(result.translatedSentence.length > 0, `Empty translation for MOMMA_BOARD "${item.text}" -> ${code}`);
        }
      }
    }
  });

  it('guarantees unique, non-empty native text for every required conceptId across all 12 languages', () => {
    assert.ok(REQUIRED_CONCEPT_IDS.length >= 247);
    assert.equal(new Set(REQUIRED_CONCEPT_IDS).size, REQUIRED_CONCEPT_IDS.length, 'REQUIRED_CONCEPT_IDS must have no duplicates');
    assert.equal(Object.keys(PAIN_LOCATION_CONCEPTS).length, 12);

    for (const { code } of SUPPORTED_LANGUAGES) {
      const map = buildConceptMap(code);
      const seenBoardTexts = new Map();
      const seenPainTexts = new Map();
      const seenTopicTextsByBoard = new Map();

      for (const cid of REQUIRED_CONCEPT_IDS) {
        const entry = map.get(cid);
        assert.ok(entry, `Missing required conceptId "${cid}" in ${code}`);
        const text = String(entry.text || '').trim();
        const speakText = String(entry.speakText || '').trim();
        assert.ok(text.length > 0, `Empty text for ${code}:${cid}`);
        assert.ok(speakText.length > 0, `Empty speakText for ${code}:${cid}`);

        const isPain = cid.startsWith('pain.');
        const isTopic = cid.startsWith('topic.');
        const keyVal = (cid.startsWith('urgent.') ? speakText : text).toLowerCase();
        let targetSeen = seenBoardTexts;
        if (isPain) {
          targetSeen = seenPainTexts;
        } else if (isTopic) {
          const topicBoardId = cid.split('.')[1];
          if (!seenTopicTextsByBoard.has(topicBoardId)) {
            seenTopicTextsByBoard.set(topicBoardId, new Map());
          }
          targetSeen = seenTopicTextsByBoard.get(topicBoardId);
        }
        assert.ok(
          !targetSeen.has(keyVal),
          `Duplicate native text "${keyVal}" in ${code} for ${targetSeen.get(keyVal)} and ${cid}`,
        );
        targetSeen.set(keyVal, cid);
      }
    }
  });

  it('localizes Topics tab label and all six 24-tile topic boards across all 12 languages without adding them to DEFAULT_TAB_IDS or Home', () => {
    assert.deepEqual(TOPIC_BOARD_IDS, ['sports', 'food', 'comfort', 'entertainment', 'feelings', 'places']);
    for (const topicId of TOPIC_BOARD_IDS) {
      assert.ok(!DEFAULT_TAB_IDS.includes(topicId), `Topic board "${topicId}" must not appear in DEFAULT_TAB_IDS`);
    }
    assert.equal(EN_UI.tabs.topics, 'Topics');

    const enBoards = getLocalizedBoards('en');
    const enConceptIdsByTopic = Object.fromEntries(
      TOPIC_BOARD_IDS.map(id => [id, enBoards[id].items.map(item => item.conceptId)]),
    );

    for (const { code } of SUPPORTED_LANGUAGES) {
      const ui = getUiStrings(code);
      assert.ok(typeof ui.tabs.topics === 'string' && ui.tabs.topics.trim().length > 0, `Missing topics tab label for ${code}`);
      if (code !== 'en') {
        assert.ok(LANGUAGE_PACKS[code].ui?.tabs?.topics, `${code} must define pack.ui.tabs.topics explicitly`);
      }

      const boards = getLocalizedBoards(code);
      assert.equal(boards.starters.items.length, 24, `${code} Home board must stay 24 tiles`);
      for (const topicId of TOPIC_BOARD_IDS) {
        assert.ok(typeof ui.tabs[topicId] === 'string' && ui.tabs[topicId].trim().length > 0, `Missing ${topicId} tab label for ${code}`);
        const board = boards[topicId];
        assert.ok(board, `Missing localized topic board ${code}.${topicId}`);
        assert.equal(board.label, ui.tabs[topicId], `Label mismatch for ${code}.${topicId}`);
        assert.equal(board.items.length, 24, `Expected 24 tiles in ${code}.${topicId}, got ${board.items.length}`);
        if (code !== 'en') {
          assert.ok(LANGUAGE_PACKS[code].ui?.tabs?.[topicId], `${code} must define pack.ui.tabs.${topicId} explicitly`);
          assert.deepEqual(board.items, LANGUAGE_PACKS[code][topicId], `${code}.${topicId} should come from pack.${topicId}`);
        }

        const norms = board.items.map(item => item.text.trim().toLowerCase());
        assert.equal(new Set(norms).size, 24, `Duplicate tile text in ${code}.${topicId}`);

        const cids = board.items.map(item => item.conceptId);
        assert.ok(cids.every(cid => typeof cid === 'string' && cid.trim().length > 0), `Empty conceptId in ${code}.${topicId}`);
        assert.equal(new Set(cids).size, 24, `Duplicate conceptId in ${code}.${topicId}`);
        assert.deepEqual(cids, enConceptIdsByTopic[topicId], `conceptId mismatch in ${code}.${topicId}`);
      }
    }
  });

  it('aligns conceptIds semantically rather than positionally across reordered boards (zh, hi, ar, ja, ko)', () => {
    const maps = Object.fromEntries(SUPPORTED_LANGUAGES.map(({ code }) => [code, buildConceptMap(code)]));

    // zh starters has '请' (reply.please) at index 8 and '谢谢' (reply.thank_you) at index 23
    assert.equal(maps.zh.get('reply.please').text, '请');
    assert.equal(maps.zh.get('reply.thank_you').text, '谢谢');
    assert.equal(maps.zh.get('q.who').text, '谁');
    assert.equal(maps.zh.get('q.where').text, '哪里');

    // hi questions reorders when_is / where_is / how_long / how_much / what_time / did_doctor / have_you
    assert.equal(maps.hi.get('q.when_is').text, 'कब है');
    assert.equal(maps.hi.get('q.where_is').text, 'कहाँ है');
    assert.equal(maps.hi.get('q.how_long').text, 'कितना समय');
    assert.equal(maps.hi.get('q.how_much').text, 'कितना');
    assert.equal(maps.hi.get('q.what_time').text, 'क्या समय');
    assert.equal(maps.hi.get('q.did_doctor').text, 'क्या डॉक्टर ने');
    assert.equal(maps.hi.get('q.have_you').text, 'क्या आपने');
    assert.equal(maps.hi.get('core.i').text, 'मैं');
    assert.equal(maps.hi.get('reply.okay').text, 'मैं ठीक हूँ');

    // ar statements places 'أشعر' (core.i_feel) at index 1 and 'أنا بخير' (reply.okay) at index 5
    assert.equal(maps.ar.get('core.i_feel').text, 'أشعر');
    assert.equal(maps.ar.get('reply.okay').text, 'أنا بخير');
    assert.equal(maps.ar.get('reply.say_again').text, 'أعد الكلام');
    assert.equal(maps.ar.get('reply.understand').text, 'أفهم');
    assert.equal(maps.ar.get('reply.not_now').text, 'ليس الآن');

    // ja / ko semantic mappings on reordered starters and replies
    assert.equal(maps.ja.get('q.when').text, 'いつ');
    assert.equal(maps.ja.get('q.what').text, '何');
    assert.equal(maps.ja.get('q.where').text, 'どこ');
    assert.equal(maps.ja.get('reply.love_you').text, '愛してる');
    assert.equal(maps.ja.get('reply.okay').text, '大丈夫です');
    assert.equal(maps.ko.get('reply.say_again').text, '다시 말해줘요');
    assert.equal(maps.ko.get('reply.understand').text, '알겠어요');
    assert.equal(maps.ko.get('reply.not_now').text, '지금은 안돼요');

    // Pain location concepts across key languages
    assert.equal(PAIN_LOCATION_CONCEPTS['pain.head'].es, 'en la cabeza');
    assert.equal(PAIN_LOCATION_CONCEPTS['pain.chest'].zh, '胸口疼');
    assert.equal(PAIN_LOCATION_CONCEPTS['pain.stomach'].ar, 'في المعدة');
    assert.equal(PAIN_LOCATION_CONCEPTS['pain.better'].ja, '良くなりました');
    assert.equal(PAIN_LOCATION_CONCEPTS['pain.bad'].ko, '아주 아파요');
  });
});

describe('Offline Canonical Two-Way Translation (12 x 12 pairs)', () => {
  // [lang, tile text, reviewed English meaning (null = no faithful English phrase, must be flagged)]
  const REVIEWED_TILE_MEANINGS = [
    ['ja', '見ましたか', 'Have you seen'], ['ko', '보셨나요', 'Have you seen'],
    ['pt', 'Você viu', 'Have you seen'], ['ar', 'هل رأيت', 'Have you seen'],
    ['ar', 'هل سيأتي', 'Will he come'], ['ja', '来ますか', 'Will they come'], ['ko', '올까요', 'Will they come'],
    ['hi', 'क्या होगा', 'What will happen'], ['fr', 'Va-t-il', 'Will he'],
    ['ja', '手伝って', 'Help me'], ['ko', '도와줄래요', 'Will you help me'],
    ['ar', 'هل تمانع', 'Would you mind'], ['hi', 'बता सकते हैं', 'Can you tell me'],
    ['zh', '医生怎么说', 'What did the doctor say'], ['es', 'Dijo el doctor', 'Did the doctor say'],
    ['fr', 'Le médecin', 'The doctor'], ['de', 'Der Arzt', 'The doctor'], ['ja', '先生は', 'The doctor'],
    ['ja', 'いくら', 'How much does it cost'], ['ko', '얼마예요', 'How much does it cost'],
    ['ja', 'どのくらい', 'How long or how much'], ['ar', 'متى سيأتي', 'When will he come'],
    ['ja', 'ありますか', 'Is there'], ['zh', '有没有', 'Is there'], ['ar', 'هل يعمل', 'Does it work'],
    ['es', 'Quiero', 'I want'], ['ar', 'أحتاج', 'I need'], ['ja', '見たい', 'I want to watch'],
    ['ja', 'みんな', 'Everyone'], ['ar', 'لي', 'For me'], ['zh', '我很着急', "I'm anxious"],
    ['hi', 'क्या आप', null], ['de', 'Sie alle', null], ['de', 'Geht es', null],
  ];

  it('translates tiles by their reviewed meaning, not by board position', () => {
    for (const [lang, text, meaning] of REVIEWED_TILE_MEANINGS) {
      const boards = getLocalizedBoards(lang);
      const tiles = ['starters', 'statements', 'questions', 'tv', 'replies']
        .flatMap(id => boards[id].items).filter(i => i.text === text);
      assert.ok(tiles.length > 0, `Missing tile ${lang}: "${text}"`);
      for (const tile of tiles) {
        const { translatedSentence, hasUntranslated } = translateTokens([tile], 'en');
        assert.equal(hasUntranslated, meaning === null, `${lang}: "${text}"`);
        assert.equal(translatedSentence.replace(/\?$/, ''), meaning ?? text, `${lang}: "${text}"`);
      }
    }
  });

  it('flags English fragments that have no faithful equivalent instead of substituting a different phrase', () => {
    const missing = {
      'q.have_you': ['ar', 'pt', 'ja', 'ko'],
      'q.will': ['hi', 'fr', 'ja', 'ko'],
      'q.would_you': ['hi', 'ar', 'pt', 'ja', 'ko'],
      'q.did_doctor': ['es', 'ar', 'pt', 'ja', 'ko'],
      'core.my': ['ar'],
      'core.lets': ['fr', 'ja', 'ko'],
    };
    const { statements, questions } = getLocalizedBoards('en');
    for (const [cid, langs] of Object.entries(missing)) {
      const tile = [...statements.items, ...questions.items].find(i => i.conceptId === cid);
      for (const { code } of SUPPORTED_LANGUAGES) {
        if (code === 'en') continue;
        assert.equal(translateTokens([tile], code).hasUntranslated, langs.includes(code), `${cid} -> ${code}`);
      }
    }
    assert.equal(translateTokens([questions.items.find(i => i.conceptId === 'q.did_doctor')], 'zh').translatedSentence, '医生有没有');
  });

  it('exposes complete CONCEPT_TRANSLATIONS and returns null for unknown/missing concepts without guessing', () => {
    for (const { code } of SUPPORTED_LANGUAGES) {
      assert.ok(CONCEPT_TRANSLATIONS[code], `Missing CONCEPT_TRANSLATIONS bucket for ${code}`);
      for (const cid of REQUIRED_CONCEPT_IDS) {
        const entry = getConceptTranslation(cid, code);
        assert.ok(entry && entry.text && entry.speakText, `Missing translation for ${code}:${cid}`);
      }
    }
    assert.equal(getConceptTranslation('does.not.exist', 'es'), null);
    assert.equal(getConceptTranslation('', 'en'), null);
    assert.equal(getConceptTranslation(null, 'en'), null);
    // Optional concept absent in Hindi must return null instead of English fallback
    assert.equal(getConceptTranslation('core.he', 'hi'), null);
    assert.equal(lookupConceptIdForText('completely unknown custom phrase', 'en'), null);
    assert.equal(lookupConceptIdForText('in my head', 'en', { preferPain: true }), 'pain.head');
    assert.equal(lookupConceptIdForText('en la cabeza', 'es', { preferPain: true }), 'pain.head');
    assert.equal(lookupConceptIdForText('胸口疼', 'zh', { preferPain: true }), 'pain.chest');
  });

  it('handles empty inputs and invalid targetLangCode safely', () => {
    assert.deepEqual(translateTokens([], 'es'), {
      translatedSentence: '',
      hasUntranslated: false,
      targetLangCode: 'es',
    });
    assert.deepEqual(translateTokens([{ text: '   ' }], 'zh'), {
      translatedSentence: '',
      hasUntranslated: false,
      targetLangCode: 'zh',
    });
    assert.deepEqual(translateTokens(null, 'invalid-code'), {
      translatedSentence: '',
      hasUntranslated: false,
      targetLangCode: 'en',
    });
  });

  it('translates es -> en, zh -> en, ar -> en, and en -> es across urgent, starters, questions, pain locations, TV, and replies', () => {
    const cases = [
      // es -> en
      { tokens: [{ text: 'Baño', speakText: 'Necesito ir al baño', conceptId: 'urgent.restroom', instantSpeak: true }], target: 'en', expected: 'I need to use the restroom' },
      { tokens: [{ text: 'Enfermera', speakText: 'Por favor llame a la enfermera', conceptId: 'urgent.nurse', instantSpeak: true }], target: 'en', expected: 'Please get the nurse' },
      { tokens: [{ text: 'Yo', conceptId: 'core.i' }], target: 'en', expected: 'I' },
      { tokens: [{ text: 'Cuándo es', conceptId: 'q.when_is' }], target: 'en', expected: 'When is' },
      { tokens: [{ text: 'Qué hora', conceptId: 'q.what_time' }], target: 'en', expected: 'What time?' },
      { tokens: [{ text: 'Tengo dolor', conceptId: 'urgent.pain', instantSpeak: true }, { text: 'en la cabeza', conceptId: 'pain.head' }], target: 'en', expected: 'I am in pain in my head' },
      { tokens: [{ text: 'Subir volumen', conceptId: 'tv.volume_up', instantSpeak: true }], target: 'en', expected: 'Volume up' },
      { tokens: [{ text: 'Repite', speakText: 'Por favor repite eso', conceptId: 'reply.say_again', instantSpeak: true }], target: 'en', expected: 'Please say that again' },
      // zh -> en
      { tokens: [{ text: '洗手间', speakText: '我需要去洗手间', conceptId: 'urgent.restroom', instantSpeak: true }], target: 'en', expected: 'I need to use the restroom' },
      { tokens: [{ text: '喝水', speakText: '我想喝水', conceptId: 'urgent.water', instantSpeak: true }], target: 'en', expected: 'I need water' },
      { tokens: [{ text: '我们', conceptId: 'core.we' }], target: 'en', expected: 'We' },
      { tokens: [{ text: '多久', conceptId: 'q.how_long' }], target: 'en', expected: 'How long?' },
      { tokens: [{ text: '我很疼', conceptId: 'urgent.pain', instantSpeak: true }, { text: '胸口疼', conceptId: 'pain.chest' }], target: 'en', expected: 'I am in pain in my chest' },
      { tokens: [{ text: '打开电视', conceptId: 'tv.turn_on', instantSpeak: true }], target: 'en', expected: 'Turn on TV' },
      { tokens: [{ text: '请再说一遍', conceptId: 'reply.say_again', instantSpeak: true }], target: 'en', expected: 'Please say that again' },
      // ar -> en
      { tokens: [{ text: 'الحمّام', speakText: 'أحتاج إلى الذهاب للحمام', conceptId: 'urgent.restroom', instantSpeak: true }], target: 'en', expected: 'I need to use the restroom' },
      { tokens: [{ text: 'نادِ الطبيب', speakText: 'من فضلك نادِ الطبيب', conceptId: 'urgent.doctor', instantSpeak: true }], target: 'en', expected: 'Please call the doctor' },
      { tokens: [{ text: 'أنا', conceptId: 'core.i' }], target: 'en', expected: 'I' },
      { tokens: [{ text: 'أين', conceptId: 'q.where' }], target: 'en', expected: 'Where' },
      { tokens: [{ text: 'أشعر بألم', conceptId: 'urgent.pain', instantSpeak: true }, { text: 'في المعدة', conceptId: 'pain.stomach' }], target: 'en', expected: 'I am in pain in my stomach' },
      { tokens: [{ text: 'هدوء', conceptId: 'tv.quiet', instantSpeak: true }], target: 'en', expected: 'Quiet please' },
      { tokens: [{ text: 'أفهم', conceptId: 'reply.understand', instantSpeak: true }], target: 'en', expected: 'I understand' },
      // en -> es
      { tokens: [{ text: 'Restroom', speakText: 'I need to use the restroom', conceptId: 'urgent.restroom', instantSpeak: true }], target: 'es', expected: 'Necesito ir al baño' },
      { tokens: [{ text: 'I', conceptId: 'core.i' }], target: 'es', expected: 'Yo' },
      { tokens: [{ text: 'Where is', conceptId: 'q.where_is' }], target: 'es', expected: 'Dónde está' },
      { tokens: [{ text: 'I am in pain', conceptId: 'urgent.pain', instantSpeak: true }, { text: 'in my back', conceptId: 'pain.back' }], target: 'es', expected: 'Tengo dolor en la espalda' },
      { tokens: [{ text: 'Turn off TV', conceptId: 'tv.turn_off', instantSpeak: true }], target: 'es', expected: 'Apagar TV' },
      { tokens: [{ text: 'Thank you', conceptId: 'reply.thank_you', instantSpeak: true }], target: 'es', expected: 'Gracias' },
      // hmn -> en
      { tokens: [{ text: 'Chav dej', speakText: 'Kuv xav mus chav dej', conceptId: 'urgent.restroom', instantSpeak: true }], target: 'en', expected: 'I need to use the restroom' },
      { tokens: [{ text: 'Hu neeg saib mob', speakText: 'Thov hu tus neeg saib mob', conceptId: 'urgent.nurse', instantSpeak: true }], target: 'en', expected: 'Please get the nurse' },
      { tokens: [{ text: 'Kuv', conceptId: 'core.i' }], target: 'en', expected: 'I' },
      { tokens: [{ text: 'Thaum twg yog', conceptId: 'q.when_is' }], target: 'en', expected: 'When is' },
      { tokens: [{ text: 'Ntev npaum li cas', conceptId: 'q.how_long' }], target: 'en', expected: 'How long?' },
      { tokens: [{ text: 'Kuv mob', conceptId: 'urgent.pain', instantSpeak: true }, { text: 'hauv kuv lub taub hau', conceptId: 'pain.head' }], target: 'en', expected: 'I am in pain in my head' },
      { tokens: [{ text: 'Qhib TV', conceptId: 'tv.turn_on', instantSpeak: true }], target: 'en', expected: 'Turn on TV' },
      { tokens: [{ text: 'Hais dua', speakText: 'Thov hais dua ib zaug', conceptId: 'reply.say_again', instantSpeak: true }], target: 'en', expected: 'Please say that again' },
      // en -> hmn
      { tokens: [{ text: 'Restroom', speakText: 'I need to use the restroom', conceptId: 'urgent.restroom', instantSpeak: true }], target: 'hmn', expected: 'Kuv xav mus chav dej' },
      { tokens: [{ text: 'I am in pain', conceptId: 'urgent.pain', instantSpeak: true }, { text: 'in my head', conceptId: 'pain.head' }], target: 'hmn', expected: 'Kuv mob hauv kuv lub taub hau' },
      { tokens: [{ text: 'Thank you', conceptId: 'reply.thank_you', instantSpeak: true }], target: 'hmn', expected: 'Ua tsaug' },
      // hy -> en
      { tokens: [{ text: 'Զուգարան', speakText: 'Ինձ պետք է գնալ զուգարան', conceptId: 'urgent.restroom', instantSpeak: true }], target: 'en', expected: 'I need to use the restroom' },
      { tokens: [{ text: 'Կանչեք բուժքույրին', speakText: 'Խնդրում եմ կանչեք բուժքույրին', conceptId: 'urgent.nurse', instantSpeak: true }], target: 'en', expected: 'Please get the nurse' },
      { tokens: [{ text: 'Ես', conceptId: 'core.i' }], target: 'en', expected: 'I' },
      { tokens: [{ text: 'Ե՞րբ է', conceptId: 'q.when_is' }], target: 'en', expected: 'When is' },
      { tokens: [{ text: 'Որքա՞ն ժամանակ', conceptId: 'q.how_long' }], target: 'en', expected: 'How long?' },
      { tokens: [{ text: 'Ես ցավ ունեմ', conceptId: 'urgent.pain', instantSpeak: true }, { text: 'գլխումս', conceptId: 'pain.head' }], target: 'en', expected: 'I am in pain in my head' },
      { tokens: [{ text: 'Միացրեք հեռուստացույցը', conceptId: 'tv.turn_on', instantSpeak: true }], target: 'en', expected: 'Turn on TV' },
      { tokens: [{ text: 'Կրկնեք', speakText: 'Խնդրում եմ կրկնեք մեկ անգամ էլ', conceptId: 'reply.say_again', instantSpeak: true }], target: 'en', expected: 'Please say that again' },
      // en -> hy
      { tokens: [{ text: 'Restroom', speakText: 'I need to use the restroom', conceptId: 'urgent.restroom', instantSpeak: true }], target: 'hy', expected: 'Ինձ պետք է գնալ զուգարան' },
      { tokens: [{ text: 'I am in pain', conceptId: 'urgent.pain', instantSpeak: true }, { text: 'in my head', conceptId: 'pain.head' }], target: 'hy', expected: 'Ես ցավ ունեմ գլխումս' },
      { tokens: [{ text: 'Thank you', conceptId: 'reply.thank_you', instantSpeak: true }], target: 'hy', expected: 'Շնորհակալություն' },
      // noSpaces (zh/ja) and RTL (ar) formatting
      { tokens: [{ text: 'I am in pain', conceptId: 'urgent.pain', instantSpeak: true }, { text: 'in my head', conceptId: 'pain.head' }], target: 'zh', expected: '我很疼头疼' },
      { tokens: [{ text: 'I am in pain', conceptId: 'urgent.pain', instantSpeak: true }, { text: 'in my head', conceptId: 'pain.head' }], target: 'ja', expected: '痛いです頭が痛い' },
      { tokens: [{ text: 'I am in pain', conceptId: 'urgent.pain', instantSpeak: true }, { text: 'in my stomach', conceptId: 'pain.stomach' }], target: 'ar', expected: 'أشعر بألم في المعدة' },
    ];

    for (const { tokens, target, expected } of cases) {
      const result = translateTokens(tokens, target);
      assert.equal(result.targetLangCode, target);
      assert.equal(result.hasUntranslated, false, `Expected no untranslated flag for ${JSON.stringify(tokens)} -> ${target}`);
      assert.equal(result.translatedSentence, expected, `Unexpected translation for ${target}`);
    }
  });

  it('supports lossless round-trip translation across all 12 x 12 language pairs for every required conceptId', () => {
    const codes = SUPPORTED_LANGUAGES.map(l => l.code);
    for (const cid of REQUIRED_CONCEPT_IDS) {
      for (const src of codes) {
        const srcEntry = getConceptTranslation(cid, src);
        for (const dst of codes) {
          if (src === dst) continue;
          const forward = translateTokens(
            [{ text: srcEntry.text, speakText: srcEntry.speakText, conceptId: cid }],
            dst,
          );
          assert.equal(forward.hasUntranslated, false, `Missing concept ${cid} for ${src} -> ${dst}`);
          assert.equal(forward.targetLangCode, dst);
          assert.ok(forward.translatedSentence.length > 0, `Empty translation ${cid} ${src} -> ${dst}`);

          const back = translateTokens(
            [{ text: forward.translatedSentence, conceptId: cid }],
            src,
          );
          assert.equal(back.hasUntranslated, false, `Round-trip untranslated for ${cid} ${dst} -> ${src}`);
          const expectedBack = translateTokens(
            [{ text: srcEntry.text, speakText: srcEntry.speakText, conceptId: cid }],
            src,
          );
          assert.equal(back.translatedSentence, expectedBack.translatedSentence, `Round-trip mismatch for ${cid} ${src} <-> ${dst}`);
        }
      }
    }
  });

  it('preserves person names verbatim without marking hasUntranslated', () => {
    assert.deepEqual(
      translateTokens(
        [{ text: 'Llamar', conceptId: 'core.call' }, { text: 'Michael', isPerson: true }],
        'en',
      ),
      { translatedSentence: 'Call Michael', hasUntranslated: false, targetLangCode: 'en' },
    );
    assert.deepEqual(
      translateTokens(
        [{ text: 'Call', conceptId: 'core.call' }, { text: 'Michael', isPerson: true }],
        'es',
      ),
      { translatedSentence: 'Llamar Michael', hasUntranslated: false, targetLangCode: 'es' },
    );
    assert.deepEqual(
      translateTokens(
        [{ text: 'Call', conceptId: 'core.call' }, { text: 'Pops', isPerson: true }],
        'zh',
        { peopleList: ['Pops'] },
      ),
      { translatedSentence: '打电话Pops', hasUntranslated: false, targetLangCode: 'zh' },
    );
    assert.deepEqual(
      translateTokens(
        [{ text: 'Call', conceptId: 'core.call' }, { text: 'Michael', isPerson: true }],
        'ar',
      ),
      { translatedSentence: 'اتصل بـ Michael', hasUntranslated: false, targetLangCode: 'ar' },
    );
  });

  it('enforces clinical safety guardrail by passing custom/free-typed/unmapped tokens verbatim with hasUntranslated: true', () => {
    // Mixed verified + free-typed custom token
    assert.deepEqual(
      translateTokens(
        [{ text: 'Quiero', conceptId: 'core.i_want' }, { text: 'mint tea', isCustom: true }],
        'en',
      ),
      { translatedSentence: 'I want mint tea', hasUntranslated: true, targetLangCode: 'en' },
    );
    // Custom flag overrides conceptId — never fake-translate caregiver custom words
    assert.deepEqual(
      translateTokens(
        [{ text: 'Restroom', conceptId: 'urgent.restroom', isCustom: true }],
        'es',
      ),
      { translatedSentence: 'Restroom', hasUntranslated: true, targetLangCode: 'es' },
    );
    // Token with no conceptId and not marked isPerson
    assert.deepEqual(
      translateTokens(
        [{ text: 'Call', conceptId: 'core.call' }, { text: 'pharmacy' }],
        'es',
      ),
      { translatedSentence: 'Llamar pharmacy', hasUntranslated: true, targetLangCode: 'es' },
    );
    // Plain string tokens
    assert.deepEqual(
      translateTokens(['blue blanket'], 'es'),
      { translatedSentence: 'Blue blanket', hasUntranslated: true, targetLangCode: 'es' },
    );
    // Concept absent in target language (core.he missing in hi)
    assert.deepEqual(
      translateTokens([{ text: 'He', conceptId: 'core.he' }], 'hi'),
      { translatedSentence: 'He', hasUntranslated: true, targetLangCode: 'hi' },
    );
  });

  it('attaches conceptId and isPerson to getPredictions and getLocalizedPredictions including pain-location follow-ups', () => {
    // English Pain -> in my head -> translates cleanly to es
    const enPainNext = getPredictions(['Pain']);
    const inMyHead = enPainNext.find(p => p.text === 'in my head');
    assert.equal(inMyHead?.conceptId, 'pain.head');
    assert.equal(enPainNext.find(p => p.text === 'is bad')?.conceptId, 'pain.bad');
    assert.equal(enPainNext.find(p => p.text === 'is better')?.conceptId, 'pain.better');
    assert.equal(enPainNext.find(p => p.text === 'get the nurse')?.conceptId, 'pain.get_nurse');
    const enPainToEs = translateTokens(
      [DEFAULT_STARTERS.find(s => s.conceptId === 'urgent.pain'), inMyHead],
      'es',
    );
    assert.deepEqual(enPainToEs, {
      translatedSentence: 'Tengo dolor en la cabeza',
      hasUntranslated: false,
      targetLangCode: 'es',
    });

    // Spanish Tengo dolor -> en la cabeza -> translates cleanly to en
    const esPainNext = getLocalizedPredictions(['Tengo dolor'], { lang: 'es' });
    const enLaCabeza = esPainNext.find(p => p.text === 'en la cabeza');
    assert.equal(enLaCabeza?.conceptId, 'pain.head');
    assert.equal(esPainNext.find(p => p.text === 'es fuerte')?.conceptId, 'pain.bad');
    const esPainToEn = translateTokens(
      [LANGUAGE_PACKS.es.urgent.find(u => u.conceptId === 'urgent.pain'), enLaCabeza],
      'en',
    );
    assert.deepEqual(esPainToEn, {
      translatedSentence: 'I am in pain in my head',
      hasUntranslated: false,
      targetLangCode: 'en',
    });

    // Mandarin 我身上疼 -> 胸口疼 -> translates cleanly to en
    const zhPainNext = getLocalizedPredictions(['我身上疼'], { lang: 'zh' });
    const chestZh = zhPainNext.find(p => p.text === '胸口疼');
    assert.equal(chestZh?.conceptId, 'pain.chest');
    const zhPainToEn = translateTokens(
      [LANGUAGE_PACKS.zh.urgent.find(u => u.conceptId === 'urgent.pain'), chestZh],
      'en',
    );
    assert.deepEqual(zhPainToEn, {
      translatedSentence: 'I am in pain in my chest',
      hasUntranslated: false,
      targetLangCode: 'en',
    });

    // Hmong Kuv mob -> hauv kuv lub taub hau -> translates cleanly to en
    const hmnPainNext = getLocalizedPredictions(['Kuv mob'], { lang: 'hmn' });
    const headHmn = hmnPainNext.find(p => p.text === 'hauv kuv lub taub hau');
    assert.equal(headHmn?.conceptId, 'pain.head');
    assert.equal(hmnPainNext.find(p => p.text === 'mob heev')?.conceptId, 'pain.bad');
    assert.equal(hmnPainNext.find(p => p.text === 'zoo dua lawm')?.conceptId, 'pain.better');
    assert.equal(hmnPainNext.find(p => p.text === 'hu neeg saib mob')?.conceptId, 'pain.get_nurse');
    const hmnPainToEn = translateTokens(
      [LANGUAGE_PACKS.hmn.urgent.find(u => u.conceptId === 'urgent.pain'), headHmn],
      'en',
    );
    assert.deepEqual(hmnPainToEn, {
      translatedSentence: 'I am in pain in my head',
      hasUntranslated: false,
      targetLangCode: 'en',
    });

    // Armenian Ես ցավ ունեմ -> գլխումս -> translates cleanly to en
    const hyPainNext = getLocalizedPredictions(['Ես ցավ ունեմ'], { lang: 'hy' });
    const headHy = hyPainNext.find(p => p.text === 'գլխումս');
    assert.equal(headHy?.conceptId, 'pain.head');
    assert.equal(hyPainNext.find(p => p.text === 'շատ ուժեղ է')?.conceptId, 'pain.bad');
    assert.equal(hyPainNext.find(p => p.text === 'ավելի լավ է')?.conceptId, 'pain.better');
    assert.equal(hyPainNext.find(p => p.text === 'կանչեք բուժքույրին')?.conceptId, 'pain.get_nurse');
    const hyPainToEn = translateTokens(
      [LANGUAGE_PACKS.hy.urgent.find(u => u.conceptId === 'urgent.pain'), headHy],
      'en',
    );
    assert.deepEqual(hyPainToEn, {
      translatedSentence: 'I am in pain in my head',
      hasUntranslated: false,
      targetLangCode: 'en',
    });

    // Person names in predictions carry isPerson: true and NO conceptId
    const callEn = getPredictions(['Call']);
    const michaelEn = callEn.find(p => p.text === 'Michael');
    assert.equal(michaelEn?.isPerson, true);
    assert.equal(michaelEn?.conceptId, undefined);
    assert.deepEqual(
      translateTokens([DEFAULT_STARTERS.find(s => s.conceptId === 'core.call'), michaelEn], 'es'),
      { translatedSentence: 'Llamar Michael', hasUntranslated: false, targetLangCode: 'es' },
    );

    // Custom rule entries never receive conceptId
    const customPreds = getPredictions(['I'], { customRules: { i: ['water'] } });
    assert.equal(customPreds[0].source, 'custom');
    assert.equal(customPreds[0].conceptId, undefined);
  });

  it('keeps FRAGMENT_CONCEPTS unique and non-empty across all 12 languages', () => {
    const fragmentIds = Object.keys(FRAGMENT_CONCEPTS);
    assert.ok(fragmentIds.length >= 9);
    for (const { code } of SUPPORTED_LANGUAGES) {
      const seen = new Set();
      for (const cid of fragmentIds) {
        const val = String(FRAGMENT_CONCEPTS[cid][code] || '').trim();
        assert.ok(val.length > 0, `Empty fragment translation for ${code}:${cid}`);
        const norm = val.toLowerCase();
        assert.ok(!seen.has(norm), `Duplicate fragment text "${val}" in ${code}`);
        seen.add(norm);
        const entry = getConceptTranslation(cid, code);
        assert.deepEqual(entry, { text: val, speakText: val });
      }
    }
  });

  it('never tags prediction fragments with standalone urgent.* or full-sentence concepts across all 12 languages', () => {
    const bannedPredictionConcepts = new Set([
      'reply.wait',
      'reply.say_again',
      'reply.not_now',
      'reply.okay',
      'reply.frustrated',
      'reply.understand',
      'reply.what_up_doc',
      'reply.yes_please',
      'reply.no_thank_you',
      'reply.maybe_later',
      'reply.sounds_good',
      'reply.dont_know',
      'reply.let_me_think',
      'reply.something_else',
      'reply.either_one',
      'reply.both',
      'tv.quiet',
    ]);
    for (const { code } of SUPPORTED_LANGUAGES) {
      const boards = getLocalizedBoards(code);
      const seen = new Set();
      for (const bid of ['starters', 'statements', 'questions', 'urgent', 'people', 'tv', 'replies']) {
        for (const starter of boards[bid].items) {
          if (seen.has(starter.text)) continue;
          seen.add(starter.text);
          const preds = getLocalizedPredictions([starter.text], { lang: code });
          for (const pred of preds) {
            if (!pred.conceptId) continue;
            assert.ok(
              !pred.conceptId.startsWith('urgent.'),
              `Prediction "${pred.text}" after "${starter.text}" (${code}) leaked urgent concept "${pred.conceptId}"`,
            );
            assert.ok(
              !bannedPredictionConcepts.has(pred.conceptId),
              `Prediction "${pred.text}" after "${starter.text}" (${code}) leaked standalone concept "${pred.conceptId}"`,
            );
          }
        }
      }
    }

    // Standalone urgent board buttons still keep their urgent.* conceptId and full-sentence translation
    const esRestroom = getLocalizedBoards('es').urgent.items.find(u => u.conceptId === 'urgent.restroom');
    assert.deepEqual(translateTokens([esRestroom], 'en'), {
      translatedSentence: 'I need to use the restroom',
      hasUntranslated: false,
      targetLangCode: 'en',
    });
    const dePillow = getLocalizedBoards('de').urgent.items.find(u => u.conceptId === 'urgent.pillow');
    assert.deepEqual(translateTokens([dePillow], 'en'), {
      translatedSentence: 'Please adjust my pillow',
      hasUntranslated: false,
      targetLangCode: 'en',
    });
  });

  it('translates multi-tap predictions from getLocalizedPredictions after core.i_need and core.i_want accurately in all 12 languages', () => {
    const cases = [
      // en -> es
      { lang: 'en', target: 'es', starterCid: 'core.i_need', predText: 'water',       expected: 'Necesito agua',        hasUntranslated: false },
      { lang: 'en', target: 'es', starterCid: 'core.i_need', predText: 'medicine',    expected: 'Necesito medicina',    hasUntranslated: false },
      { lang: 'en', target: 'es', starterCid: 'core.i_need', predText: 'help',        expected: 'Necesito ayuda',       hasUntranslated: false },
      { lang: 'en', target: 'es', starterCid: 'core.i_need', predText: 'to sit up',   expected: 'Necesito sentarme',    hasUntranslated: false },
      { lang: 'en', target: 'es', starterCid: 'core.i_need', predText: 'to lie down', expected: 'Necesito acostarme',   hasUntranslated: false },
      { lang: 'en', target: 'es', starterCid: 'core.i_want', predText: 'water',       expected: 'Quiero agua',          hasUntranslated: false },
      // es -> en
      { lang: 'es', target: 'en', starterCid: 'core.i_need', predText: 'agua',        expected: 'I need water',         hasUntranslated: false },
      { lang: 'es', target: 'en', starterCid: 'core.i_need', predText: 'medicina',    expected: 'I need medicine',      hasUntranslated: false },
      { lang: 'es', target: 'en', starterCid: 'core.i_need', predText: 'ayuda',       expected: 'I need help',          hasUntranslated: false },
      { lang: 'es', target: 'en', starterCid: 'core.i_need', predText: 'sentarme',    expected: 'I need to sit up',     hasUntranslated: false },
      { lang: 'es', target: 'en', starterCid: 'core.i_need', predText: 'acostarme',   expected: 'I need to lie down',   hasUntranslated: false },
      { lang: 'es', target: 'en', starterCid: 'core.i_want', predText: 'agua',        expected: 'I want water',         hasUntranslated: false },
      // zh -> en
      { lang: 'zh', target: 'en', starterCid: 'core.i_need', predText: '喝水',        expected: 'I need to drink water', hasUntranslated: false },
      { lang: 'zh', target: 'en', starterCid: 'core.i_need', predText: '帮助',        expected: 'I need help',           hasUntranslated: false },
      { lang: 'zh', target: 'en', starterCid: 'core.i_need', predText: '坐起来',      expected: 'I need to sit up',      hasUntranslated: false },
      { lang: 'zh', target: 'en', starterCid: 'core.i_need', predText: '躺下',        expected: 'I need to lie down',    hasUntranslated: false },
      { lang: 'zh', target: 'en', starterCid: 'core.i_want', predText: '喝水',        expected: 'I want to drink water', hasUntranslated: false },
      // hi -> en
      { lang: 'hi', target: 'en', starterCid: 'core.i_need', predText: 'पानी',        expected: 'I need water',          hasUntranslated: false },
      { lang: 'hi', target: 'en', starterCid: 'core.i_need', predText: 'बाथरूम',      expected: 'I need restroom',       hasUntranslated: false },
      { lang: 'hi', target: 'en', starterCid: 'core.i_need', predText: 'दवाई',        expected: 'I need medicine',       hasUntranslated: false },
      { lang: 'hi', target: 'en', starterCid: 'core.i_need', predText: 'मदद',         expected: 'I need help',           hasUntranslated: false },
      { lang: 'hi', target: 'en', starterCid: 'core.i_need', predText: 'तकिया',       expected: 'I need pillow',         hasUntranslated: false },
      { lang: 'hi', target: 'en', starterCid: 'core.i_want', predText: 'पानी पीना',   expected: 'I want to drink water', hasUntranslated: false },
      { lang: 'hi', target: 'en', starterCid: 'core.i_want', predText: 'बैठना',       expected: 'I want to sit up',      hasUntranslated: false },
      { lang: 'hi', target: 'en', starterCid: 'core.i_want', predText: 'लेटना',       expected: 'I want to lie down',    hasUntranslated: false },
      // ar -> en
      { lang: 'ar', target: 'en', starterCid: 'core.i_need', predText: 'ماء',         expected: 'I need water',          hasUntranslated: false },
      { lang: 'ar', target: 'en', starterCid: 'core.i_need', predText: 'الحمّام',     expected: 'I need restroom',       hasUntranslated: false },
      { lang: 'ar', target: 'en', starterCid: 'core.i_need', predText: 'دواء',        expected: 'I need medicine',       hasUntranslated: false },
      { lang: 'ar', target: 'en', starterCid: 'core.i_need', predText: 'مساعدة',      expected: 'I need help',           hasUntranslated: false },
      { lang: 'ar', target: 'en', starterCid: 'core.i_need', predText: 'الجلوس',      expected: 'I need to sit up',      hasUntranslated: false },
      { lang: 'ar', target: 'en', starterCid: 'core.i_need', predText: 'الاستلقاء',   expected: 'I need to lie down',    hasUntranslated: false },
      { lang: 'ar', target: 'en', starterCid: 'core.i_want', predText: 'ماء',         expected: 'I want water',          hasUntranslated: false },
      // fr -> en (unverified prepositional fragments pass through honestly with hasUntranslated: true)
      { lang: 'fr', target: 'en', starterCid: 'core.i_need', predText: 'd’eau',       expected: 'I need d’eau',          hasUntranslated: true },
      { lang: 'fr', target: 'en', starterCid: 'core.i_want', predText: "de l'eau",    expected: "I want de l'eau",       hasUntranslated: true },
      // pt -> en
      { lang: 'pt', target: 'en', starterCid: 'core.i_need', predText: 'sentar',      expected: 'I need to sit up',      hasUntranslated: false },
      { lang: 'pt', target: 'en', starterCid: 'core.i_need', predText: 'deitar',      expected: 'I need to lie down',    hasUntranslated: false },
      { lang: 'pt', target: 'en', starterCid: 'core.i_want', predText: 'água',        expected: 'I want water',          hasUntranslated: false },
      // de -> en
      { lang: 'de', target: 'en', starterCid: 'core.i_need', predText: 'Wasser',      expected: 'I need water',          hasUntranslated: false },
      { lang: 'de', target: 'en', starterCid: 'core.i_need', predText: 'Medikamente', expected: 'I need medicine',       hasUntranslated: false },
      { lang: 'de', target: 'en', starterCid: 'core.i_need', predText: 'Kissen',      expected: 'I need pillow',         hasUntranslated: false },
      { lang: 'de', target: 'en', starterCid: 'core.i_need', predText: 'Hilfe',       expected: 'I need help',           hasUntranslated: false },
      { lang: 'de', target: 'en', starterCid: 'core.i_want', predText: 'Wasser',      expected: 'I want water',          hasUntranslated: false },
      { lang: 'de', target: 'en', starterCid: 'core.i_want', predText: 'aufsetzen',   expected: 'I want to sit up',      hasUntranslated: false },
      { lang: 'de', target: 'en', starterCid: 'core.i_want', predText: 'hinlegen',    expected: 'I want to lie down',    hasUntranslated: false },
      // ja -> en (including untagged whole-phrase candidates)
      { lang: 'ja', target: 'en', starterCid: 'core.i_need', predText: 'もう一度',    expected: 'I need もう一度',       hasUntranslated: true },
      { lang: 'ja', target: 'en', starterCid: 'core.i_need', predText: '待って',      expected: 'I need 待って',         hasUntranslated: true },
      { lang: 'ja', target: 'en', starterCid: 'core.i_need', predText: '大丈夫',      expected: 'I need 大丈夫',         hasUntranslated: true },
      { lang: 'ja', target: 'en', starterCid: 'core.i_want', predText: 'お水',        expected: 'I want water',          hasUntranslated: false },
      { lang: 'ja', target: 'en', starterCid: 'core.i_want', predText: 'お薬',        expected: 'I want medicine',       hasUntranslated: false },
      { lang: 'ja', target: 'en', starterCid: 'core.i_want', predText: '枕',          expected: 'I want pillow',         hasUntranslated: false },
      { lang: 'ja', target: 'en', starterCid: 'core.i_want', predText: '助け',        expected: 'I want help',           hasUntranslated: false },
      // ko -> en
      { lang: 'ko', target: 'en', starterCid: 'core.i_need', predText: '화장실',      expected: 'I need restroom',       hasUntranslated: false },
      { lang: 'ko', target: 'en', starterCid: 'core.i_need', predText: '물',          expected: 'I need water',          hasUntranslated: false },
      { lang: 'ko', target: 'en', starterCid: 'core.i_need', predText: '약',          expected: 'I need medicine',       hasUntranslated: false },
      { lang: 'ko', target: 'en', starterCid: 'core.i_need', predText: '도움',        expected: 'I need help',           hasUntranslated: false },
      { lang: 'ko', target: 'en', starterCid: 'core.i_need', predText: '베개',        expected: 'I need pillow',         hasUntranslated: false },
      { lang: 'ko', target: 'en', starterCid: 'core.i_want', predText: '물',          expected: 'I want water',          hasUntranslated: false },
      // hmn -> en
      { lang: 'hmn', target: 'en', starterCid: 'core.i_need', predText: 'dej',       expected: 'I need water',          hasUntranslated: false },
      { lang: 'hmn', target: 'en', starterCid: 'core.i_need', predText: 'chav dej',  expected: 'I need restroom',       hasUntranslated: false },
      { lang: 'hmn', target: 'en', starterCid: 'core.i_need', predText: 'tshuaj',    expected: 'I need medicine',       hasUntranslated: false },
      { lang: 'hmn', target: 'en', starterCid: 'core.i_need', predText: 'kev pab',   expected: 'I need help',           hasUntranslated: false },
      { lang: 'hmn', target: 'en', starterCid: 'core.i_need', predText: 'hauv ncoo', expected: 'I need pillow',         hasUntranslated: false },
      { lang: 'hmn', target: 'en', starterCid: 'core.i_want', predText: 'haus dej',  expected: 'I want to drink water', hasUntranslated: false },
      { lang: 'hmn', target: 'en', starterCid: 'core.i_want', predText: 'zaum',      expected: 'I want to sit up',      hasUntranslated: false },
      { lang: 'hmn', target: 'en', starterCid: 'core.i_want', predText: 'pw',        expected: 'I want to lie down',    hasUntranslated: false },
      // hy -> en
      { lang: 'hy', target: 'en', starterCid: 'core.i_need', predText: 'ջուր',       expected: 'I need water',          hasUntranslated: false },
      { lang: 'hy', target: 'en', starterCid: 'core.i_need', predText: 'զուգարան',   expected: 'I need restroom',       hasUntranslated: false },
      { lang: 'hy', target: 'en', starterCid: 'core.i_need', predText: 'դեղ',        expected: 'I need medicine',       hasUntranslated: false },
      { lang: 'hy', target: 'en', starterCid: 'core.i_need', predText: 'օգնություն', expected: 'I need help',           hasUntranslated: false },
      { lang: 'hy', target: 'en', starterCid: 'core.i_need', predText: 'բարձ',       expected: 'I need pillow',         hasUntranslated: false },
      { lang: 'hy', target: 'en', starterCid: 'core.i_want', predText: 'ջուր խմել',  expected: 'I want to drink water', hasUntranslated: false },
      { lang: 'hy', target: 'en', starterCid: 'core.i_want', predText: 'նստել',      expected: 'I want to sit up',      hasUntranslated: false },
      { lang: 'hy', target: 'en', starterCid: 'core.i_want', predText: 'պառկել',     expected: 'I want to lie down',    hasUntranslated: false },
    ];

    // Confirm all 12 languages are covered by both starter assertions
    const coveredLangs = new Set(cases.map(c => c.lang));
    assert.equal(coveredLangs.size, 12);
    for (const { code } of SUPPORTED_LANGUAGES) {
      assert.ok(cases.some(c => c.lang === code && c.starterCid === 'core.i_need'), `Missing core.i_need test for ${code}`);
      assert.ok(cases.some(c => c.lang === code && c.starterCid === 'core.i_want'), `Missing core.i_want test for ${code}`);
    }

    for (const { lang, target, starterCid, predText, expected, hasUntranslated } of cases) {
      const starter = getLocalizedBoards(lang).statements.items.find(i => i.conceptId === starterCid);
      assert.ok(starter, `Missing ${starterCid} in ${lang}`);
      const pred = getLocalizedPredictions([starter.text], { lang }).find(p => p.text === predText);
      assert.ok(pred, `Missing prediction "${predText}" after "${starter.text}" in ${lang}`);
      const result = translateTokens([starter, pred], target);
      assert.deepEqual(
        result,
        { translatedSentence: expected, hasUntranslated, targetLangCode: target },
        `Wrong multi-tap translation for ${lang}->${target}: "${starter.text}" + "${predText}"`,
      );
    }
  });

  it('separates declarative vs interrogative auxiliary concept IDs so I -> have -> pain translates cleanly to Spanish', () => {
    const starterI = getLocalizedBoards('en').starters.items.find(i => i.conceptId === 'core.i');
    assert.ok(starterI, 'Missing core.i starter tile');

    // Walk getPredictions(['I']) -> 'have' -> getPredictions(['I', 'have']) -> 'pain'
    const afterI = getPredictions([starterI.text]);
    const haveTok = afterI.find(p => p.text.toLowerCase() === 'have');
    assert.ok(haveTok, 'Expected "have" in predictions after "I"');
    assert.equal(haveTok.conceptId, 'core.have', 'Declarative "have" after "I" must map to core.have, never q.have');

    const afterIHave = getPredictions([starterI.text, haveTok.text]);
    const painTok = afterIHave.find(p => p.text.toLowerCase() === 'pain');
    assert.ok(painTok, 'Expected "pain" in predictions after "I have"');
    assert.equal(painTok.conceptId, 'noun.pain');

    const esTranslation = translateTokens([starterI, haveTok, painTok], 'es');
    assert.deepEqual(esTranslation, {
      translatedSentence: 'Yo tengo dolor',
      hasUntranslated: false,
      targetLangCode: 'es',
    });
    assert.ok(!esTranslation.translatedSentence.includes('Han'));

    // Non-1st-person-singular contexts must not receive q.have or 1st-person core.have
    const afterTheyHave = getPredictions(['They']).find(p => p.text.toLowerCase() === 'have');
    assert.ok(afterTheyHave, 'Expected "have" after "They"');
    assert.equal(afterTheyHave.conceptId, undefined);
    const afterCanYouHave = getPredictions(['Can you']).find(p => p.text.toLowerCase() === 'have');
    assert.ok(afterCanYouHave, 'Expected "have" after "Can you"');
    assert.equal(afterCanYouHave.conceptId, undefined);

    // Multi-token interrogative chains ending in "I" must not attach 1st-person declarative core.have
    for (const auxTokens of [['Should', 'I'], ['Do', 'I'], ['May', 'I'], ['Can', 'I'], ['Could', 'I']]) {
      const auxHave = getPredictions(auxTokens).find(p => p.text.toLowerCase() === 'have');
      assert.ok(auxHave, `Expected "have" in predictions after ${JSON.stringify(auxTokens)}`);
      assert.equal(auxHave.conceptId, undefined, `${JSON.stringify(auxTokens)} -> "have" must not attach conceptId "${auxHave.conceptId}"`);
    }
    const qBoardForCheck = getLocalizedBoards('en').questions.items;
    const shouldTile = qBoardForCheck.find(i => i.text === 'Should');
    const shouldIHave = getPredictions(['Should', 'I']).find(p => p.text.toLowerCase() === 'have');
    const shouldIHaveEs = translateTokens([shouldTile, starterI, shouldIHave], 'es');
    assert.equal(shouldIHaveEs.hasUntranslated, true, 'Interrogative "Should -> I -> have" must not silently translate as declarative "Yo tengo"');
    assert.ok(!shouldIHaveEs.translatedSentence.includes('tengo'), `Unexpected declarative "tengo" in ${shouldIHaveEs.translatedSentence}`);

    // Default declarative lookups of colliding auxiliaries must NEVER return q.* IDs
    const collidingAuxiliaries = [
      'have', 'would', 'should', 'may', 'was', 'were',
      'is', 'are', 'will', 'can', 'could', 'do', 'does', 'did',
    ];
    for (const aux of collidingAuxiliaries) {
      const cid = lookupConceptIdForText(aux, 'en');
      assert.ok(!cid || !cid.startsWith('q.'), `Declarative lookup for "${aux}" leaked interrogative conceptId "${cid}"`);
    }
    assert.equal(lookupConceptIdForText('have', 'en'), 'core.have');
    // Interrogative lookup still resolves q.* when explicitly requested (and core.have still wins for "have")
    assert.equal(lookupConceptIdForText('would', 'en', { allowInterrogative: true }), 'q.would');
    assert.equal(lookupConceptIdForText('have', 'en', { allowInterrogative: true }), 'core.have');

    // Direct Questions-board tiles keep their q.* conceptIds untouched
    const qBoard = getLocalizedBoards('en').questions.items;
    for (const [text, expectedCid] of [
      ['Have', 'q.have'],
      ['Would', 'q.would'],
      ['Should', 'q.should'],
      ['May', 'q.may'],
      ['Was', 'q.was'],
      ['Were', 'q.were'],
      ['Is', 'q.is'],
      ['Are', 'q.are'],
      ['Will', 'q.will'],
    ]) {
      const tile = qBoard.find(i => i.text === text);
      assert.equal(tile?.conceptId, expectedCid, `Expected Questions tile "${text}" to keep ${expectedCid}`);
    }

    // Declarative subject predictions across English and non-English languages never leak interrogative auxiliary IDs
    const bannedInterrogativeAux = new Set([
      'q.have', 'q.would', 'q.should', 'q.may', 'q.was', 'q.were',
      'q.is', 'q.are', 'q.will', 'q.can', 'q.could', 'q.do', 'q.does', 'q.did',
      'q.can_i', 'q.can_we', 'q.can_you', 'q.would_you', 'q.have_you',
    ]);
    for (const subject of ['I', 'You', 'We', 'They', 'He', 'She', 'It', 'That', 'This', 'There']) {
      for (const pred of getPredictions([subject])) {
        assert.ok(
          !bannedInterrogativeAux.has(pred.conceptId),
          `Declarative English prediction "${subject}" -> "${pred.text}" leaked ${pred.conceptId}`,
        );
      }
    }
    for (const [lang, subjects] of [
      ['es', ['Yo']],
      ['de', ['Wir', 'Ich']],
      ['pt', ['Eu', 'Nós', 'Ele', 'Ela']],
      ['zh', ['我们', '他', '她', '他们']],
    ]) {
      for (const subject of subjects) {
        for (const pred of getLocalizedPredictions([subject], { lang })) {
          assert.ok(
            !bannedInterrogativeAux.has(pred.conceptId),
            `Declarative ${lang} prediction "${subject}" -> "${pred.text}" leaked ${pred.conceptId}`,
          );
        }
      }
    }
  });

  it('guards core.have in getLocalizedPredictions to standalone 1st-person singular subjects', () => {
    // Uninflected existential/possessive words in non-1st-person or locative contexts must NOT get core.have
    const nonFirstPersonCases = [
      { lang: 'ko', tokens: ['어디'], predText: '있어요' },
      { lang: 'zh', tokens: ['那里'], predText: '有' },
      { lang: 'ja', tokens: ['あそこ'], predText: 'あります' },
      { lang: 'hmn', tokens: ['Lawv'], predText: 'muaj' },
    ];
    for (const { lang, tokens, predText } of nonFirstPersonCases) {
      const pred = getLocalizedPredictions(tokens, { lang }).find(p => p.text === predText);
      assert.ok(pred, `Expected "${predText}" in ${lang} predictions after ${JSON.stringify(tokens)}`);
      assert.notEqual(
        pred.conceptId,
        'core.have',
        `${lang} ${JSON.stringify(tokens)} -> "${predText}" must not receive 1st-person conceptId "core.have"`,
      );
      assert.equal(pred.conceptId, undefined);
    }

    // Multi-token chains ending in core.i must also not attach core.have (requires cleanTokens.length === 1)
    const multiTokenHmn = getLocalizedPredictions(['Koj', 'Kuv'], { lang: 'hmn' }).find(p => p.text === 'muaj');
    assert.ok(multiTokenHmn, 'Expected "muaj" in hmn predictions after ["Koj", "Kuv"]');
    assert.equal(multiTokenHmn.conceptId, undefined);

    // Standalone 1st-person singular subject (core.i) still attaches core.have cleanly
    for (const [lang, subject, expectedHave] of [
      ['es', 'Yo', 'tengo'],
      ['pt', 'Eu', 'tenho'],
      ['de', 'Ich', 'habe'],
      ['hmn', 'Kuv', 'muaj'],
      ['hy', 'Ես', 'ունեմ'],
    ]) {
      const pred = getLocalizedPredictions([subject], { lang }).find(p => p.text === expectedHave);
      assert.ok(pred, `Expected "${expectedHave}" in ${lang} predictions after "${subject}"`);
      assert.equal(pred.conceptId, 'core.have');
    }
  });
});

describe('Declarative vs Interrogative Rules, Object-Pronoun Guards, Duplicates & Context Labels', () => {
  it('prevents question-inversion collisions on all declarative Subject + Copula pairs', () => {
    const invertedQuestionLeaks = new Set([
      'you', 'we', 'they', 'i', 'he', 'she', 'it', 'the',
      'you okay', 'you coming', 'you staying', 'you leaving',
      'we ready', 'we leaving', 'they coming', 'they okay',
      'my glasses here', 'there visitors', 'the doctor here', 'the nurse coming',
    ]);
    const copulaPairs = [
      { tokens: ['You', 'are'], mustInclude: ['going to', 'the best', 'okay', 'right'] },
      { tokens: ['We', 'are'], mustInclude: ['waiting', 'going to', 'ready', 'here'] },
      { tokens: ['They', 'are'], mustInclude: ['coming', 'here', 'late', 'okay'] },
      { tokens: ['He', 'is'], mustInclude: ['coming', 'here', 'okay', 'late'] },
      { tokens: ['She', 'is'], mustInclude: ['coming', 'here', 'okay', 'late'] },
      { tokens: ['It', 'is'], mustInclude: ['good', 'bad', 'cold', 'hot'] },
      { tokens: ['That', 'is'], mustInclude: ['good', 'fine', 'right', 'okay'] },
      { tokens: ['This', 'is'], mustInclude: ['good', 'fine', 'better', 'okay'] },
      { tokens: ['I', 'am'], mustInclude: ['okay', 'tired', 'cold', 'in pain'] },
      { tokens: ['I', 'was'], mustInclude: ['sleeping', 'waiting', 'tired', 'okay'] },
      { tokens: ['You', 'were'], mustInclude: ['right', 'here', 'late', 'okay'] },
      { tokens: ['We', 'were'], mustInclude: ['waiting', 'watching', 'ready', 'here'] },
      { tokens: ['They', 'were'], mustInclude: ['here', 'late', 'nice', 'waiting'] },
      { tokens: ['This', 'was'], mustInclude: ['good', 'nice', 'helpful', 'okay'] },
      { tokens: ['Dad', 'is'], mustInclude: ['coming', 'here', 'okay', 'late'] },
      { tokens: ['Mom', 'is'], mustInclude: ['coming', 'here', 'okay', 'late'] },
      { tokens: ['Pops', 'is'], opts: { peopleList: ['Pops', 'Dad'] }, mustInclude: ['okay', 'here', 'ready', 'coming'] },
      { tokens: ['Pops', 'was'], opts: { peopleList: ['Pops', 'Dad'] }, mustInclude: ['here', 'okay', 'tired', 'fine'] },
      { tokens: ['The', 'doctor', 'is'], mustInclude: ['coming', 'here', 'back', 'late'] },
      { tokens: ['The', 'nurse', 'is'], mustInclude: ['coming', 'here', 'back', 'late'] },
      { tokens: ['The', 'therapist', 'is'], mustInclude: ['okay', 'here', 'ready', 'coming'] },
      { tokens: ['The', 'results', 'are'], mustInclude: ['back', 'ready', 'good', 'fine'] },
      { tokens: ['There', 'is'], mustInclude: ['a problem', 'pain', 'water', 'time'] },
      { tokens: ['There', 'are'], mustInclude: ['visitors', 'messages', 'questions', 'results'] },
    ];

    for (const { tokens, opts = {}, mustInclude } of copulaPairs) {
      const preds = getPredictions(tokens, opts);
      assert.equal(preds.length, 24, `Expected 24 predictions for ${JSON.stringify(tokens)}`);
      assert.ok(
        preds.every(p => p.source !== 'fallback'),
        `Unexpected fallback after declarative ${JSON.stringify(tokens)}: ${JSON.stringify(preds.filter(p => p.source === 'fallback'))}`,
      );
      const texts = preds.map(p => p.text);
      const norms = texts.map(t => t.toLowerCase());
      assert.equal(new Set(norms).size, 24, `Duplicate tiles for ${JSON.stringify(tokens)}`);
      for (const norm of norms) {
        assert.ok(
          !invertedQuestionLeaks.has(norm),
          `Inverted question tile "${norm}" leaked into declarative ${JSON.stringify(tokens)}: ${JSON.stringify(texts)}`,
        );
      }
      for (const expected of mustInclude) {
        assert.ok(texts.includes(expected), `Missing "${expected}" in ${JSON.stringify(tokens)} -> ${JSON.stringify(texts)}`);
      }
    }
  });

  it('routes all declarative Subject + Modal, Have, and Do pairs cleanly without question-inversion rules', () => {
    const bareSubjects = new Set(['i', 'you', 'we', 'they', 'he', 'she', 'the', 'you get nurse', 'you help me', 'you know']);
    const declPairs = [
      ['I', 'can'], ['You', 'can'], ['We', 'can'], ['They', 'can'], ['He', 'can'], ['She', 'can'], ['It', 'can'],
      ['I', 'could'], ['You', 'could'], ['We', 'could'], ['They', 'could'], ['He', 'could'], ['She', 'could'], ['It', 'could'],
      ['I', 'will'], ['You', 'will'], ['We', 'will'], ['They', 'will'], ['He', 'will'], ['She', 'will'], ['It', 'will'],
      ['I', 'would'], ['You', 'would'], ['We', 'would'], ['They', 'would'], ['He', 'would'], ['She', 'would'], ['It', 'would'],
      ['I', 'should'], ['You', 'should'], ['We', 'should'], ['They', 'should'], ['He', 'should'], ['She', 'should'], ['It', 'should'],
      ['I', 'have'], ['You', 'have'], ['We', 'have'], ['They', 'have'], ['He', 'has'], ['She', 'has'], ['It', 'has'],
      ['I', 'had'], ['You', 'had'], ['We', 'had'], ['They', 'had'], ['He', 'had'], ['She', 'had'], ['It', 'had'],
      ['I', 'do'], ['You', 'do'], ['We', 'do'], ['They', 'do'], ['He', 'does'], ['She', 'does'], ['It', 'does'],
      ['I', 'did'], ['You', 'did'], ['We', 'did'], ['They', 'did'], ['He', 'did'], ['She', 'did'], ['It', 'did'],
      ['Dad', 'can'], ['The', 'doctor', 'will'], ['The', 'nurse', 'should'], ['The', 'medicine', 'does'],
      ['Pops', 'can'], ['Aunt', 'Bea', 'will'], ['They', 'must'], ['Tomorrow', 'should'],
    ];
    const opts = { peopleList: ['Pops', 'Aunt Bea', 'Dad'] };

    for (const tokens of declPairs) {
      const preds = getPredictions(tokens, opts);
      assert.equal(preds.length, 24, `Expected 24 predictions for ${JSON.stringify(tokens)}`);
      assert.ok(
        preds.every(p => p.source !== 'fallback'),
        `Unexpected fallback after ${JSON.stringify(tokens)}: ${JSON.stringify(preds.filter(p => p.source === 'fallback'))}`,
      );
      const norms = preds.map(p => p.text.toLowerCase());
      assert.equal(new Set(norms).size, 24, `Duplicate tiles for ${JSON.stringify(tokens)}`);
      for (const bad of bareSubjects) {
        assert.ok(!norms.includes(bad), `Question-inversion subject "${bad}" leaked into declarative ${JSON.stringify(tokens)}: ${JSON.stringify(norms)}`);
      }
    }

    // Subject-specific agreement sanity for "do" complements
    assert.ok(!getPredictions(['I', 'do']).map(p => p.text).includes('their best'));
    assert.ok(!getPredictions(['You', 'do']).map(p => p.text).includes('my best'));
  });

  it('keeps clause-start and WH+aux inverted auxiliary questions working properly', () => {
    const auxStarters = [
      'are', 'is', 'am', 'was', 'were',
      'can', 'could', 'will', 'would', 'should',
      'do', 'does', 'did',
      'have', 'has', 'had',
    ];
    for (const aux of auxStarters) {
      const preds = getPredictions([aux]);
      assert.equal(preds.length, 24, `Expected 24 predictions for clause-start "${aux}"`);
      assert.ok(
        preds.every(p => p.source !== 'fallback'),
        `Clause-start "${aux}" must not fall back to NATURAL_ENDINGS`,
      );
    }

    // Explicit interrogative checks
    assert.ok(getPredictions(['Are']).map(p => p.text).includes('you'));
    assert.ok(getPredictions(['Is']).map(p => p.text).includes('it'));
    assert.ok(getPredictions(['Am']).map(p => p.text).includes('I'));
    assert.ok(getPredictions(['When', 'will']).map(p => p.text).includes('I'));
    assert.ok(getPredictions(['When', 'might']).map(p => p.text).includes('I'));
    assert.ok(getPredictions(['What', 'time', 'will']).map(p => p.text).includes('the'));
    assert.ok(getPredictions(['How', 'long', 'is']).map(p => p.text).includes('it'));
    assert.ok(getPredictions(['Can', 'he']).map(p => p.text).includes('come'));
  });

  it('guards object-position pronouns from matching 1-word subject-starter rules', () => {
    const bannedVerbStarters = new Set(['are', 'is', 'am', 'was', 'were', 'can', 'could', 'will', 'would', 'should', 'did', 'does', 'need to', 'have to']);
    const objectCases = [
      ['I', 'want', 'to', 'tell', 'you'],
      ['Can', 'you', 'help', 'me'],
      ['Please', 'call', 'you'],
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
    ];

    for (const tokens of objectCases) {
      const preds = getPredictions(tokens);
      assert.equal(preds.length, 24, `Expected 24 predictions for ${JSON.stringify(tokens)}`);
      const norms = preds.map(p => p.text.toLowerCase());
      for (const bad of bannedVerbStarters) {
        assert.ok(
          !norms.includes(bad),
          `Object pronoun ${JSON.stringify(tokens)} matched subject-starter verb "${bad}": ${JSON.stringify(norms)}`,
        );
      }
      assert.ok(
        preds.every(p => p.source !== 'fallback'),
        `Unexpected fallback after object pronoun ${JSON.stringify(tokens)}`,
      );
    }
  });

  it('filters adjacent duplicate-word suggestions across all built-in rules', () => {
    const cases = [
      ['I', 'want', 'to'],
      ['I', 'want', 'to', 'go', 'to'],
      ['the'],
      ['When', 'will', 'the'],
      ['You'],
      ['You', 'are'],
      ['When', 'is'],
      ['I'],
      ['a'],
      ['in'],
    ];

    for (const tokens of cases) {
      const words = tokens.join(' ').trim().toLowerCase().split(/\s+/);
      const lastWord = words[words.length - 1];
      const preds = getPredictions(tokens);
      for (const pred of preds) {
        const firstCandWord = pred.text.trim().toLowerCase().split(/\s+/)[0];
        assert.notEqual(
          firstCandWord,
          lastWord,
          `Adjacent duplicate "${lastWord} ${firstCandWord}" offered for ${JSON.stringify(tokens)} via tile "${pred.text}"`,
        );
      }
    }
  });

  it('exports accurate getPredictionContextLabel matching multi-word phrases and grammar contexts', () => {
    assert.equal(getPredictionContextLabel([]), '');
    assert.equal(getPredictionContextLabel(['are']), 'are');
    assert.equal(getPredictionContextLabel(['You', 'are']), 'You are');
    assert.equal(getPredictionContextLabel(['We', 'are']), 'We are');
    assert.equal(getPredictionContextLabel(['When', 'will', 'I']), 'When will I');
    assert.equal(getPredictionContextLabel(['When', 'will', 'the', 'doctor']), 'When will the doctor');
    assert.equal(getPredictionContextLabel(['What', 'did', 'the']), 'What did the');
    assert.equal(getPredictionContextLabel(['What', 'time', 'will']), 'What time will');
    assert.equal(getPredictionContextLabel(['When', 'might']), 'When might');
    assert.equal(getPredictionContextLabel(['I', 'want', 'to', 'tell', 'you']), 'tell you');
    assert.equal(getPredictionContextLabel(['Can', 'you', 'help', 'me']), 'Can you help me');
    assert.equal(getPredictionContextLabel(['Please', 'ask', 'him']), 'ask him');
    assert.equal(getPredictionContextLabel(['Come', 'with', 'me']), 'with me');
    assert.equal(getPredictionContextLabel(['Pops', 'is'], { peopleList: ['Pops', 'Dad'] }), 'Pops is');
    assert.equal(getPredictionContextLabel(['The', 'therapist', 'is']), 'The therapist is');
    assert.equal(getPredictionContextLabel(['They', 'must']), 'They must');
    assert.equal(getPredictionContextLabel(['I', 'want', 'to', 'call']), 'to call');
    assert.equal(getPredictionContextLabel(['You', 'are'], { customRules: { 'you are': ['wonderful'] } }), 'You are');
    assert.equal(getPredictionContextLabel(['Yo', 'necesito'], { lang: 'es' }), 'necesito');
  });

  it('supports smooth 4-to-5 word declarative and interrogative target completions', () => {
    const assertChain = (steps, expectedSentence) => {
      const built = [];
      for (let i = 0; i < steps.length; i++) {
        if (i > 0) {
          const preds = getPredictions(built).map(p => p.text.toLowerCase());
          assert.ok(
            preds.includes(steps[i].toLowerCase()),
            `Chain broken at ${JSON.stringify(built)} -> expected "${steps[i]}", got ${JSON.stringify(preds)}`,
          );
        }
        built.push(steps[i]);
      }
      assert.equal(formatSentence(built), expectedSentence);
    };

    assertChain(['You', 'are', 'going to', 'be okay'], 'You are going to be okay');
    assertChain(['You', 'are', 'the best', 'thank you'], 'You are the best thank you');
    assertChain(['We', 'are', 'waiting', 'for the doctor'], 'We are waiting for the doctor');
    assertChain(['She', 'is', 'coming', 'back', 'soon'], 'She is coming back soon');
    assertChain(['When', 'will', 'I', 'go home', 'from here'], 'When will I go home from here?');
    assertChain(['When', 'will', 'the', 'doctor', 'come'], 'When will the doctor come?');
    assertChain(['Can', 'you', 'help me', 'sit up', 'please'], 'Can you help me sit up please?');
    assertChain(['I', 'want', 'to', 'call', 'Dad', 'tonight'], 'I want to call Dad tonight');
    assertChain(['What', 'did', 'the', 'doctor say'], 'What did the doctor say?');
  });
});

describe('Deterministic 14-Board Chain Audit Gate & Adult 4-to-5 Word Target Chains', () => {
  it('passes the full deterministic 4-to-5 word chain anomaly gate with zero anomalies', () => {
    const auditResult = generateAuditChains();
    assert.ok(auditResult.stats.uniqueStarters >= 250, `Expected >= 250 unique starters, got ${auditResult.stats.uniqueStarters}`);
    assert.ok(auditResult.stats.totalChains >= 800, `Expected >= 800 generated chains, got ${auditResult.stats.totalChains}`);
    assert.equal(auditResult.boards.length, 14);
    assert.deepEqual(auditResult.boards.map(b => b.id), ENGLISH_AUDIT_BOARDS);
    assert.deepEqual(ENGLISH_AUDIT_BOARDS.slice(-6), TOPIC_BOARD_IDS);

    const anomalies = auditChainAnomalies(auditResult);
    assert.deepEqual(
      anomalies,
      [],
      `Expected 0 anomalies, found ${anomalies.length}: ${JSON.stringify(anomalies.slice(0, 10), null, 2)}`,
    );
  });

  it('supports every exact target 4-to-5 word adult conversational chain', () => {
    for (const target of TARGET_ADULT_CHAINS) {
      const built = [target.steps[0]];
      for (let i = 1; i < target.steps.length; i++) {
        const preds = getPredictions(built).map(p => p.text.toLowerCase());
        assert.ok(
          preds.includes(target.steps[i].toLowerCase()),
          `Target chain broken at ${JSON.stringify(built)} -> expected "${target.steps[i]}", got ${JSON.stringify(preds)}`,
        );
        built.push(target.steps[i]);
      }
      assert.equal(formatSentence(built), target.expected);
    }
  });

  it('tracks explicit possessive/family/aux regression targets in TARGET_ADULT_CHAINS', () => {
    const requiredTargets = [
      { steps: ['How', 'is', 'your', 'dad', 'doing'], expected: 'How is your dad doing?' },
      { steps: ['How', 'are', 'you', 'doing', 'today'], expected: 'How are you doing today?' },
      { steps: ['Are', 'my', 'glasses', 'here'], expected: 'Are my glasses here?' },
      { steps: ['Are', 'you', 'coming', 'back', 'tomorrow'], expected: 'Are you coming back tomorrow?' },
      { steps: ['Is', 'your', 'family', 'okay'], expected: 'Is your family okay?' },
      { steps: ['Do', 'you', 'know', 'when', 'the doctor'], expected: 'Do you know when the doctor' },
      { steps: ['Not', 'right', 'now'], expected: 'Not right now' },
      { steps: ['Not', 'right now', 'maybe', 'later'], expected: 'Not right now maybe later' },
      { steps: ['Maybe', 'later'], expected: 'Maybe later' },
      { steps: ['What', 'are', 'our', 'options'], expected: 'What are our options?' },
      { steps: ['Which', 'one'], expected: 'Which one?' },
      { steps: ['Which', 'game', 'should', 'we', 'play'], expected: 'Which game should we play?' },
      { steps: ['That', 'sounds', 'good'], expected: 'That sounds good' },
      { steps: ['That sounds', 'good'], expected: 'That sounds good' },
      { steps: ['That sounds', 'nice'], expected: 'That sounds nice' },
      { steps: ['I', 'would', 'like to', 'call', 'Dad'], expected: 'I would like to call Dad' },
    ];

    for (const req of requiredTargets) {
      const entry = TARGET_ADULT_CHAINS.find(
        t => JSON.stringify(t.steps) === JSON.stringify(req.steps),
      );
      assert.ok(entry, `Missing TARGET_ADULT_CHAINS entry for ${req.steps.join(' -> ')}`);
      assert.equal(entry.expected, req.expected);

      const built = [req.steps[0]];
      for (let i = 1; i < req.steps.length; i++) {
        const preds = getPredictions(built);
        const hit = preds.find(p => p.text.toLowerCase() === req.steps[i].toLowerCase());
        assert.ok(hit, `Broken step "${req.steps[i]}" after ${JSON.stringify(built)}`);
        assert.notEqual(hit.source, 'fallback', `Step "${req.steps[i]}" after ${JSON.stringify(built)} fell back to NATURAL_ENDINGS`);
        built.push(hit.text);
      }
      assert.equal(formatSentence(built), req.expected);
    }
  });

  it('disambiguates WH+be+pronoun/demonstrative questions and verb+person object follow-ups', () => {
    assert.equal(getPredictionContextLabel(['What', 'are', 'you']), 'What are you');
    assert.ok(getPredictions(['What', 'are', 'you']).map(p => p.text).includes('doing'));
    assert.equal(getPredictionContextLabel(['What', 'is', 'that']), 'What is that');
    assert.ok(getPredictions(['What', 'is', 'that']).map(p => p.text).includes('noise'));
    assert.equal(getPredictionContextLabel(['What', 'time', 'is', 'it']), 'What time is it');
    assert.ok(getPredictions(['What', 'time', 'is', 'it']).map(p => p.text).includes('right now'));
    assert.equal(getPredictionContextLabel(["Let's", 'watch', 'TV']), 'watch TV');
    assert.ok(!getPredictions(["Let's", 'watch', 'TV']).map(p => p.text).includes('off'));

    for (const phrase of [['Please', 'tell', 'Dad'], ['Call', 'Dad'], ['Check on', 'Dad'], ['Ask', 'Dad']]) {
      const preds = getPredictions(phrase).map(p => p.text.toLowerCase());
      assert.ok(!preds.includes('called'), `Object-position ${JSON.stringify(phrase)} must not offer "called"`);
      assert.ok(!preds.includes('is coming'), `Object-position ${JSON.stringify(phrase)} must not offer "is coming"`);
    }

    assert.equal(formatSentence(['Why', 'did', 'you', 'check on']), 'Why did you check on');
    assert.equal(formatSentence(['Did', 'you', 'check on']), 'Did you check on');
    assert.equal(formatSentence(['Did', 'the', 'doctor', 'come by']), 'Did the doctor come by?');
  });

  it('includes object pronouns after tell, ask, and call while keeping active people first', () => {
    const afterTell = getPredictions(['I', 'want', 'to', 'tell']).map(p => p.text);
    assert.equal(afterTell[0], 'Dad');
    for (const p of ['you', 'him', 'her', 'them', 'us', 'me', 'everyone']) {
      assert.ok(afterTell.includes(p), `Missing "${p}" after I -> want -> to -> tell`);
    }
    const exactYou = getPredictions(['I', 'want', 'to', 'tell']).find(p => p.text === 'you');
    assert.equal(exactYou?.source, 'rule');
    assert.equal(getPredictionContextLabel(['I', 'want', 'to', 'tell', 'you']), 'tell you');
    assert.equal(formatSentence(['I', 'want', 'to', 'tell', 'you', 'something']), 'I want to tell you something');

    const afterTellEveryone = getPredictions(['I', 'want', 'to', 'tell', 'everyone']);
    assert.ok(afterTellEveryone.slice(0, 12).every(p => p.source === 'rule'));

    const afterAsk = getPredictions(['Please', 'ask']).map(p => p.text);
    assert.equal(afterAsk[0], 'Dad');
    for (const p of ['you', 'him', 'her', 'them', 'us', 'me', 'everyone']) {
      assert.ok(afterAsk.includes(p), `Missing "${p}" after Please -> ask`);
    }

    const afterAskEveryone = getPredictions(['Please', 'ask', 'everyone']);
    assert.ok(afterAskEveryone.slice(0, 12).every(p => p.source === 'rule'));

    for (const tokens of [['Call'], ['I', 'want', 'to', 'call']]) {
      const afterCall = getPredictions(tokens).map(p => p.text);
      assert.equal(afterCall[0], 'Dad');
      for (const p of ['you', 'him', 'her', 'them', 'me']) {
        assert.ok(afterCall.includes(p), `Missing "${p}" after ${JSON.stringify(tokens)}`);
      }
    }
  });

  it('expands incomplete transitive verbs adjust, get, and see with natural object/complement continuations', () => {
    const cases = [
      {
        tokens: ['Can', 'you', 'adjust'],
        ctx: 'adjust',
        mustInclude: ['my pillow', 'the bed', 'the blanket', 'the TV', 'the volume', 'the light', 'the AC', 'the heat', 'my chair', 'the fan', 'it', 'that'],
      },
      {
        tokens: ['I', 'need', 'you', 'to', 'adjust'],
        ctx: 'adjust',
        mustInclude: ['my pillow', 'the bed', 'the blanket', 'the light'],
      },
      {
        tokens: ['When', 'will', 'I', 'get'],
        ctx: 'get',
        mustInclude: ['water', 'medicine', 'the nurse', 'the doctor', 'my phone', 'my glasses', 'a blanket', 'a pillow', 'some rest', 'better', 'home', 'up', 'food', 'ice'],
      },
      {
        tokens: ['Can', 'you', 'get'],
        ctx: 'get',
        mustInclude: ['water', 'medicine', 'the nurse', 'the doctor', 'my phone', 'my glasses'],
      },
      {
        tokens: ['When', 'will', 'I', 'see'],
        ctx: 'see',
        mustInclude: ['the doctor', 'the nurse', 'Dad', 'Mom', 'my family', 'you', 'him', 'her', 'them', 'the results', 'it', 'that', 'better', 'clearly'],
      },
      {
        tokens: ['I', 'want', 'to', 'see'],
        ctx: 'see',
        mustInclude: ['the doctor', 'the nurse', 'Dad', 'Mom', 'my family', 'you', 'the results'],
      },
      {
        tokens: ['Can', 'you', 'see'],
        ctx: 'see',
        mustInclude: ['the doctor', 'the nurse', 'it', 'that', 'better', 'clearly'],
      },
    ];

    for (const { tokens, ctx, mustInclude } of cases) {
      const preds = getPredictions(tokens);
      assert.equal(preds.length, 24, `Expected 24 predictions for ${JSON.stringify(tokens)}`);
      assert.ok(
        preds.slice(0, 12).every(p => p.source === 'rule'),
        `Expected Page 1 (top 12) for ${JSON.stringify(tokens)} to be rule predictions, got ${JSON.stringify(preds.slice(0, 12))}`,
      );
      assert.equal(getPredictionContextLabel(tokens), ctx, `Unexpected context label for ${JSON.stringify(tokens)}`);
      const texts = preds.map(p => p.text);
      for (const expected of mustInclude) {
        assert.ok(texts.includes(expected), `Missing "${expected}" after ${JSON.stringify(tokens)}: ${JSON.stringify(texts)}`);
      }
      assert.ok(!['please', 'now', 'right now', 'later'].includes(texts[0]), `Slot 0 for ${JSON.stringify(tokens)} should not be a generic NATURAL_ENDINGS word, got "${texts[0]}"`);
    }

    assert.equal(formatSentence(['Can', 'you', 'adjust', 'my pillow']), 'Can you adjust my pillow?');
    assert.equal(formatSentence(['When', 'will', 'I', 'get', 'home']), 'When will I get home?');
    assert.equal(formatSentence(['When', 'will', 'I', 'see', 'the doctor']), 'When will I see the doctor?');
    assert.equal(formatSentence(['I', 'want', 'to', 'see', 'my family']), 'I want to see my family');
  });

  it('expands deep possessive and family chains for Are, How, and Is (4-5 words)', () => {
    const assertStepsInclude = (steps, mustInclude) => {
      const preds = getPredictions(steps);
      assert.equal(preds.length, 24, `Expected 24 predictions for ${JSON.stringify(steps)}`);
      const texts = preds.map(p => p.text.toLowerCase());
      for (const word of mustInclude) {
        assert.ok(
          texts.includes(word.toLowerCase()),
          `Missing "${word}" after ${JSON.stringify(steps)}: ${JSON.stringify(texts)}`,
        );
      }
      return preds;
    };

    const assertChain = (steps, expectedSentence, opts = {}) => {
      const built = [steps[0]];
      for (let i = 1; i < steps.length; i++) {
        const texts = getPredictions(built, opts).map(p => p.text.toLowerCase());
        assert.ok(
          texts.includes(steps[i].toLowerCase()),
          `Chain broken at ${JSON.stringify(built)} -> expected "${steps[i]}", got ${JSON.stringify(texts)}`,
        );
        built.push(steps[i]);
      }
      assert.equal(formatSentence(built, opts), expectedSentence);
    };

    // 1. 'Are' chains
    assertStepsInclude(['Are'], ['you', 'we', 'they', 'my', 'your', 'our', 'the', 'there']);
    assertStepsInclude(['Are', 'my'], ['glasses', 'shoes', 'things', 'clothes', 'pills', 'results', 'kids', 'family']);
    for (const noun of ['glasses', 'shoes', 'things', 'clothes', 'pills', 'results', 'kids', 'family']) {
      const preds = assertStepsInclude(['Are', 'my', noun], ['here', 'ready', 'okay', 'coming', 'at home']);
      assert.ok(
        !preds.map(p => p.text.toLowerCase()).includes('are missing'),
        `Double-verb leak "are missing" after Are -> my -> ${noun}`,
      );
    }
    assertStepsInclude(['Are', 'your'], ['kids', 'parents', 'hands']);
    for (const noun of ['kids', 'parents', 'hands']) {
      assertStepsInclude(['Are', 'your', noun], ['okay', 'here', 'coming']);
    }
    assertStepsInclude(['Are', 'you'], ['doing', 'feeling', 'okay', 'coming', 'staying', 'leaving', 'ready', 'tired', 'hungry']);
    assertChain(['Are', 'my', 'glasses', 'here'], 'Are my glasses here?');
    assertChain(['Are', 'you', 'coming', 'back', 'tomorrow'], 'Are you coming back tomorrow?');
    assertChain(['Are', 'your', 'kids', 'okay'], 'Are your kids okay?');

    // 2. 'How' chains
    assertStepsInclude(['How'], ['is', 'are', 'did', 'long', 'are you']);
    assertStepsInclude(['How', 'is'], ['your', 'my', 'the', 'it', 'he', 'she', 'that']);
    const howIsYourNouns = [
      'dad', 'mom', 'wife', 'husband', 'family', 'day', 'week',
      'back', 'head', 'leg', 'job', 'brother', 'sister', 'son', 'daughter',
    ];
    assertStepsInclude(['How', 'is', 'your'], howIsYourNouns);
    for (const noun of howIsYourNouns) {
      const preds = assertStepsInclude(['How', 'is', 'your', noun], ['doing', 'feeling', 'going', 'today']);
      assert.ok(!preds.map(p => p.text.toLowerCase()).includes('called'), `Leak "called" after How is your ${noun}`);
      assert.ok(!preds.map(p => p.text.toLowerCase()).includes('is coming'), `Leak "is coming" after How is your ${noun}`);
    }
    assertChain(['How', 'is', 'your', 'dad', 'doing'], 'How is your dad doing?');
    assertChain(['How', 'is', 'your', 'dad', 'doing', 'today'], 'How is your dad doing today?');
    assertChain(['How', 'is', 'Dad', 'doing', 'today'], 'How is Dad doing today?');
    assertChain(['How', 'is', 'your', 'day', 'going', 'today'], 'How is your day going today?');
    assertChain(['How', 'is', 'your', 'back', 'feeling', 'today'], 'How is your back feeling today?');

    assertStepsInclude(['How', 'are'], ['you', 'your', 'they', 'we']);
    assertStepsInclude(['How', 'are', 'you'], ['doing', 'feeling', 'holding up', 'sleeping', 'today']);
    assertChain(['How', 'are', 'you', 'doing', 'today'], 'How are you doing today?');
    assertStepsInclude(['How', 'are', 'your'], ['kids', 'parents', 'family']);
    for (const noun of ['kids', 'parents', 'family']) {
      assertStepsInclude(['How', 'are', 'your', noun], ['doing', 'today']);
    }

    assertStepsInclude(['How', 'did'], ['you', 'it', 'the']);
    assertStepsInclude(['How', 'did', 'you'], ['sleep', 'go', 'do', 'feel']);
    assertStepsInclude(['How', 'did', 'it'], ['go', 'do', 'feel']);
    assertStepsInclude(['How', 'did', 'the'], ['test', 'game', 'doctor', 'nurse']);
    assertStepsInclude(['How', 'did', 'the', 'test'], ['go', 'do', 'feel']);
    assertChain(['How', 'did', 'you', 'sleep', 'last night'], 'How did you sleep last night?');

    assertStepsInclude(['How', 'long'], ['will', 'until']);
    assertStepsInclude(['How', 'long', 'will'], ['I', 'this', 'the']);
    assertStepsInclude(['How', 'long', 'until'], ['I', 'this', 'the']);
    assertChain(['How', 'long', 'will', 'this', 'take'], 'How long will this take?');
    assertChain(['How', 'long', 'until', 'the', 'doctor'], 'How long until the doctor?');

    // 3. 'Is' chains
    assertStepsInclude(['Is'], ['your', 'my', 'the', 'it', 'he', 'she', 'there']);
    assertChain(['Is', 'your', 'family', 'okay'], 'Is your family okay?');
    assertChain(['Is', 'your', 'family', 'okay', 'today'], 'Is your family okay today?');
    assertChain(['Is', 'my', 'phone', 'here'], 'Is my phone here?');
    assertChain(['Is', 'the', 'doctor', 'coming'], 'Is the doctor coming?');
    assertChain(['Is', 'there', 'any news', 'today'], 'Is there any news today?');
    assertChain(['Is', 'he', 'coming', 'tomorrow'], 'Is he coming tomorrow?');
    assertChain(['Is', 'she', 'coming', 'tomorrow'], 'Is she coming tomorrow?');
  });

  it('propagates dynamic peopleList (add, rename, reorder, remove) into "how is" and "is" without crowding out core leads', () => {
    const initial = ['Dad', 'Mom', 'Cindy', 'Brett'];
    const renamed = renamePerson(initial, 'Dad', 'Pops');
    const added = addPerson(renamed, 'Aunt Bea'); // [Aunt Bea, Pops, Mom, Cindy, Brett]
    const reordered = movePerson(added, 'Aunt Bea', 'down'); // [Pops, Aunt Bea, Mom, Cindy, Brett]
    const peopleList = removePerson(reordered, 'Brett'); // [Pops, Aunt Bea, Mom, Cindy]
    const learned = recordLearnedSentence(recordLearnedSentence({}, ['how is', 'Dad']), ['is', 'Dad']);

    // Check 'how is'
    const howIs = getPredictions(['How', 'is'], { peopleList, learnedTransitions: learned });
    assert.equal(howIs.length, 24);
    const howIsTop12 = howIs.slice(0, 12).map(p => p.text);
    for (const core of ['your', 'my', 'the', 'it', 'he', 'she', 'that']) {
      assert.ok(howIsTop12.includes(core), `Core lead "${core}" crowded off Page 1 of "How is": ${JSON.stringify(howIsTop12)}`);
    }
    const howIsPeople = howIs.filter(p => p.isPerson).map(p => p.text);
    assert.deepEqual(howIsPeople, ['Pops', 'Aunt Bea', 'Mom', 'Cindy']);
    for (const removed of ['Dad', 'Brett', 'Michael', 'Mason', 'Ellie', 'Logan', 'Caydence', 'Friend']) {
      assert.ok(!howIs.map(p => p.text).includes(removed), `Removed default "${removed}" leaked after "How is"`);
    }

    // Check 'is'
    const isPreds = getPredictions(['Is'], { peopleList, learnedTransitions: learned });
    assert.equal(isPreds.length, 24);
    const isTop12 = isPreds.slice(0, 12).map(p => p.text);
    for (const core of ['your', 'my', 'the', 'it', 'he', 'she', 'there']) {
      assert.ok(isTop12.includes(core), `Core lead "${core}" crowded off Page 1 of "Is": ${JSON.stringify(isTop12)}`);
    }
    const isPeople = isPreds.filter(p => p.isPerson).map(p => p.text);
    assert.deepEqual(isPeople, ['Pops', 'Aunt Bea', 'Mom', 'Cindy']);
    for (const removed of ['Dad', 'Brett', 'Michael', 'Mason', 'Ellie', 'Logan', 'Caydence', 'Friend']) {
      assert.ok(!isPreds.map(p => p.text).includes(removed), `Removed default "${removed}" leaked after "Is"`);
    }

    // Check single-word and multi-word custom person follow-ups after 'How is' and 'Is'
    for (const person of ['Pops', 'Aunt Bea']) {
      const howIsPerson = getPredictions(['How', 'is', person], { peopleList }).map(p => p.text.toLowerCase());
      for (const expected of ['doing', 'feeling', 'today']) {
        assert.ok(howIsPerson.includes(expected), `Missing "${expected}" after How is ${person}`);
      }
      assert.ok(!howIsPerson.includes('called'), `Leak "called" after How is ${person}`);
      assert.ok(!howIsPerson.includes('is coming'), `Leak "is coming" after How is ${person}`);

      const isPerson = getPredictions(['Is', person], { peopleList }).map(p => p.text.toLowerCase());
      for (const expected of ['coming', 'here', 'okay']) {
        assert.ok(isPerson.includes(expected), `Missing "${expected}" after Is ${person}`);
      }
      assert.ok(!isPerson.includes('called'), `Leak "called" after Is ${person}`);
      assert.ok(!isPerson.includes('is coming'), `Leak "is coming" after Is ${person}`);
    }

    // Empty peopleList excludes all defaults while keeping core leads
    const howIsEmpty = getPredictions(['How', 'is'], { peopleList: [] }).map(p => p.text);
    const isEmpty = getPredictions(['Is'], { peopleList: [] }).map(p => p.text);
    for (const def of DEFAULT_PEOPLE) {
      assert.ok(!howIsEmpty.includes(def), `Default "${def}" leaked on "How is" with empty peopleList`);
      assert.ok(!isEmpty.includes(def), `Default "${def}" leaked on "Is" with empty peopleList`);
    }
    assert.ok(howIsEmpty.slice(0, 12).includes('your'));
    assert.ok(isEmpty.slice(0, 12).includes('your'));
    assert.ok(isEmpty.slice(0, 12).includes('there'));

    // Declarative 'Dad is' / 'Pops is' must NOT trigger interrogative peopleList injection
    const declPopsIs = getPredictions(['Pops', 'is'], { peopleList }).map(p => p.text);
    assert.ok(!declPopsIs.includes('Aunt Bea'), 'Declarative "Pops is" must not inject other people');
    assert.ok(!declPopsIs.includes('Cindy'), 'Declarative "Pops is" must not inject other people');
    assert.ok(declPopsIs.includes('coming'));

    // Default 'How is Dad' and 'Is Dad' skip standalone DEFAULT_PERSON_FOLLOW_UPS
    for (const tokens of [['How', 'is', 'Dad'], ['Is', 'Dad'], ['How', 'is', 'your', 'dad'], ['Is', 'your', 'dad'], ['Is', 'my', 'mom']]) {
      const preds = getPredictions(tokens).map(p => p.text.toLowerCase());
      assert.ok(!preds.includes('called'), `Leak "called" after ${JSON.stringify(tokens)}`);
      assert.ok(!preds.includes('is coming'), `Leak "is coming" after ${JSON.stringify(tokens)}`);
    }
  });

  it('suppresses premature "?" on incomplete possessive/family/aux question frames', () => {
    for (const incomplete of [
      ['How', 'is', 'your'],
      ['Are', 'my'],
      ['Is', 'your'],
      ['Are', 'your'],
      ['How', 'are', 'your'],
      ['How', 'is'],
      ['How', 'are'],
      ['How', 'did', 'you'],
      ['How', 'long', 'will'],
      ['How', 'long', 'until'],
      ['How', 'long', 'will', 'I'],
      ['How', 'long', 'will', 'this'],
      ['Are', 'my', 'glasses'],
      ['Are', 'your', 'kids'],
      ['Is', 'your', 'family'],
      ['Is', 'my', 'phone'],
      ['Is', 'the', 'doctor'],
    ]) {
      const formatted = formatSentence(incomplete);
      assert.ok(!formatted.endsWith('?'), `Expected no premature "?" for ${JSON.stringify(incomplete)} -> "${formatted}"`);
    }

    assert.equal(formatSentence(['How', 'is', 'your', 'dad']), 'How is your dad?');
    assert.equal(formatSentence(['How', 'is', 'your', 'dad', 'doing']), 'How is your dad doing?');
    assert.equal(formatSentence(['How', 'is', 'Dad', 'doing']), 'How is Dad doing?');
    assert.equal(formatSentence(['Is', 'your', 'mom', 'okay']), 'Is your mom okay?');
    assert.equal(formatSentence(['Are', 'my', 'glasses', 'here']), 'Are my glasses here?');
    assert.equal(formatSentence(['Are', 'you', 'coming', 'back', 'tomorrow']), 'Are you coming back tomorrow?');
    assert.equal(formatSentence(['Is', 'your', 'family', 'okay']), 'Is your family okay?');
    assert.equal(formatSentence(['How', 'are', 'you', 'doing', 'today']), 'How are you doing today?');
    assert.equal(formatSentence(['How', 'did', 'you', 'sleep']), 'How did you sleep?');
  });

  it('expands deep Do, Did, We, Let\'s, Tell, Ask, Give, Bring, and Help chains (4-5 words)', () => {
    const assertStepsInclude = (steps, mustInclude) => {
      const preds = getPredictions(steps);
      assert.equal(preds.length, 24, `Expected 24 predictions for ${JSON.stringify(steps)}`);
      const texts = preds.map(p => p.text.toLowerCase());
      for (const word of mustInclude) {
        assert.ok(
          texts.includes(word.toLowerCase()),
          `Missing "${word}" after ${JSON.stringify(steps)}: ${JSON.stringify(texts)}`,
        );
      }
      assert.ok(
        preds.slice(0, 12).every(p => p.source !== 'fallback'),
        `Top 12 after ${JSON.stringify(steps)} fell back to NATURAL_ENDINGS: ${JSON.stringify(preds.slice(0, 12))}`,
      );
      return preds;
    };

    const assertChain = (steps, expectedSentence, opts = {}) => {
      const built = [steps[0]];
      for (let i = 1; i < steps.length; i++) {
        const texts = getPredictions(built, opts).map(p => p.text.toLowerCase());
        assert.ok(
          texts.includes(steps[i].toLowerCase()),
          `Chain broken at ${JSON.stringify(built)} -> expected "${steps[i]}", got ${JSON.stringify(texts)}`,
        );
        built.push(steps[i]);
      }
      assert.equal(formatSentence(built, opts), expectedSentence);
    };

    // 1. Do & Did -> you, we, they, I, the -> core verbs
    const coreDoVerbs = ['know', 'have', 'want', 'need', 'see', 'hear', 'talk to', 'call', 'check on', 'sleep'];
    assertStepsInclude(['Do'], ['you', 'we', 'they', 'I', 'the']);
    assertStepsInclude(['Did'], ['you', 'we', 'they', 'I', 'the']);

    for (const aux of ['Do', 'Did']) {
      for (const subj of ['you', 'we', 'they', 'I']) {
        assertStepsInclude([aux, subj], coreDoVerbs);
      }
    }
    assertStepsInclude(['Do', 'the'], ['doctors', 'nurses', 'kids', 'results']);
    assertStepsInclude(['Do', 'the', 'doctors'], coreDoVerbs);
    assertStepsInclude(['Do', 'the', 'nurses'], coreDoVerbs);
    assertStepsInclude(['Did', 'the'], ['doctor', 'nurse', 'test', 'results']);
    assertStepsInclude(['Did', 'the', 'doctor'], coreDoVerbs);
    assertStepsInclude(['Did', 'the', 'nurse'], coreDoVerbs);

    // Key 4-5 word Do / Did chains including 'Do -> you -> know -> when -> the doctor'
    assertChain(['Do', 'you', 'know', 'when', 'the doctor', 'is coming'], 'Do you know when the doctor is coming?');
    assertChain(['Do', 'you', 'know', 'when', 'the', 'doctor', 'is coming'], 'Do you know when the doctor is coming?');
    assertStepsInclude(['Do', 'you', 'know', 'when', 'the doctor'], ['is coming', 'will be here', 'gets here', 'is back']);
    assertStepsInclude(['Do', 'you', 'know', 'where', 'my phone'], ['is', 'went', 'is charging']);
    assertStepsInclude(['Do', 'you', 'know', 'where', 'my glasses'], ['are', 'went', 'are at']);
    assertChain(['Do', 'you', 'talk to', 'Dad', 'today'], 'Do you talk to Dad today?');
    assertChain(['Did', 'you', 'sleep', 'well', 'last night'], 'Did you sleep well last night?');
    assertChain(['Did', 'you', 'hear', 'from Dad'], 'Did you hear from Dad?');
    assertChain(['Did', 'you', 'talk to', 'the doctor', 'about pain'], 'Did you talk to the doctor about pain?');
    assertChain(['Do', 'you', 'call', 'the doctor', 'today'], 'Do you call the doctor today?');
    assertChain(['Did', 'you', 'check on', 'the house', 'today'], 'Did you check on the house today?');

    // Dynamic peopleList propagation on 'talk to'
    const customPeople = ['Pops', 'Aunt Bea', 'Mom'];
    const afterTalkTo = getPredictions(['Do', 'you', 'talk to'], { peopleList: customPeople });
    assert.deepEqual(afterTalkTo.slice(0, 3).map(p => p.text), ['Pops', 'Aunt Bea', 'Mom']);
    assert.ok(!afterTalkTo.map(p => p.text).includes('Dad'), 'Removed default "Dad" must not leak after "talk to"');

    // Suppress premature '?' on incomplete embedded WH clauses
    for (const incomplete of [
      ['Do', 'you', 'know', 'when'],
      ['Do', 'you', 'know', 'where'],
      ['Do', 'you', 'know', 'who'],
      ['Do', 'you', 'know', 'when', 'the'],
      ['Do', 'you', 'know', 'when', 'the doctor'],
      ['Do', 'you', 'know', 'where', 'my phone'],
      ['Do', 'you', 'know', 'when', 'Dad'],
      ['Do', 'you', 'talk to'],
      ['Did', 'you', 'check on'],
    ]) {
      const formatted = formatSentence(incomplete);
      assert.ok(!formatted.endsWith('?'), `Expected no premature "?" for ${JSON.stringify(incomplete)} -> "${formatted}"`);
    }

    // 2. We, Let's, Tell, Ask, Give, Bring, Help natural 4-5 word chains
    assertChain(['We', 'need to', 'ask', 'the doctor', 'about pain'], 'We need to ask the doctor about pain');
    assertChain(['We', 'have to', 'go', 'home'], 'We have to go home');
    assertChain(['We', 'want to', 'watch', 'the game', 'tonight'], 'We want to watch the game tonight');
    assertChain(['We', 'are', 'waiting', 'for the doctor', 'now'], 'We are waiting for the doctor now');
    assertStepsInclude(['We', 'are', 'waiting', 'for the doctor'], ['now', 'here', 'to come', 'to call']);
    assertOkNoDeclarativeLeak(['We', 'are', 'waiting', 'for the doctor'], ['called', 'is coming', 'said']);

    assertChain(["Let's", 'go', 'back to bed'], "Let's go back to bed");
    assertChain(["Let's", 'watch', 'the game', 'tonight'], "Let's watch the game tonight");
    assertChain(["Let's", 'ask the doctor', 'about going home', 'today'], "Let's ask the doctor about going home today");
    assertChain(["Let's", 'ask the nurse', 'for water', 'please'], "Let's ask the nurse for water please");

    assertChain(['Tell', 'Dad', 'I', 'love him', 'so much'], 'Tell Dad I love him so much');
    assertChain(['Tell', 'the nurse', 'I am in pain', 'right now'], 'Tell the nurse I am in pain right now');
    assertChain(['Tell', 'the doctor', 'to call me', 'today'], 'Tell the doctor to call me today');
    assertOkNoDeclarativeLeak(['Tell', 'the nurse'], ['is coming', 'called', 'said']);
    assertOkNoDeclarativeLeak(['Tell', 'the doctor'], ['is coming', 'called', 'said']);

    assertChain(['Ask', 'the doctor', 'about', 'going home', 'today'], 'Ask the doctor about going home today');
    assertChain(['Ask', 'the nurse', 'about', 'medicine', 'now'], 'Ask the nurse about medicine now');
    assertChain(['Ask', 'Dad', 'about', 'the bill'], 'Ask Dad about the bill');
    assertOkNoDeclarativeLeak(['Ask', 'the doctor'], ['is coming', 'called', 'said']);
    assertOkNoDeclarativeLeak(['Ask', 'the nurse'], ['is coming', 'called', 'said']);

    assertChain(['Give', 'me', 'a minute', 'please'], 'Give me a minute please');
    assertChain(['Give', 'me', 'water', 'with ice', 'please'], 'Give me water with ice please');
    assertChain(['Give', 'it', 'to me', 'please'], 'Give it to me please');
    assertStepsInclude(['Give', 'me'], ['water', 'a minute', 'a blanket', 'my phone', 'my glasses']);
    assertStepsInclude(['Give', 'him'], ['time', 'water', 'a minute', 'it']);
    assertOkNoDeclarativeLeak(['Give', 'the nurse'], ['is coming', 'called', 'said']);
    assertOkNoDeclarativeLeak(['Give', 'Dad'], ['is coming', 'called', 'said']);

    assertChain(['Bring', 'me', 'water', 'please'], 'Bring me water please');
    assertChain(['Bring', 'it', 'here', 'now'], 'Bring it here now');
    assertStepsInclude(['Bring', 'him'], ['water', 'food', 'a blanket', 'medicine']);
    assertOkNoDeclarativeLeak(['Bring', 'the nurse'], ['is coming', 'called', 'said']);
    assertOkNoDeclarativeLeak(['Bring', 'Dad'], ['is coming', 'called', 'said']);

    assertChain(['Help', 'me', 'sit up', 'slowly'], 'Help me sit up slowly');
    assertChain(['Help', 'me', 'find', 'my glasses'], 'Help me find my glasses');
    assertChain(['Help', 'me', 'get', 'water', 'with ice'], 'Help me get water with ice');
    assertChain(['Help', 'me', 'with', 'my pillow'], 'Help me with my pillow');
    assertChain(['Help', 'me', 'call', 'Dad', 'tonight'], 'Help me call Dad tonight');
    assertOkNoDeclarativeLeak(['Help', 'the nurse'], ['is coming', 'called', 'said']);
    assertOkNoDeclarativeLeak(['Help', 'Dad'], ['is coming', 'called', 'said']);

    function assertOkNoDeclarativeLeak(steps, banned) {
      const texts = getPredictions(steps).map(p => p.text.toLowerCase());
      for (const word of banned) {
        assert.ok(!texts.includes(word.toLowerCase()), `Declarative leak "${word}" after ${JSON.stringify(steps)}: ${JSON.stringify(texts)}`);
      }
    }
  });

  it('prevents double-verb and yes/no rule leaks on "How is the <noun>" and "How is my <noun>" chains', () => {
    const doubleVerbBanned = ['is coming', 'is here', 'is late', 'is on', 'called', 'said'];

    // 'How is the doctor/nurse/game' and other 'how is the <noun>' nouns
    for (const noun of ['doctor', 'nurse', 'game', 'weather', 'food', 'traffic', 'baby', 'dog', 'house', 'line', 'coffee', 'soup', 'test', 'pain', 'swelling', 'therapy']) {
      const preds = getPredictions(['How', 'is', 'the', noun]);
      const texts = preds.map(p => p.text.toLowerCase());
      for (const bad of doubleVerbBanned) {
        assert.ok(!texts.includes(bad), `Double-verb/declarative leak "${bad}" after How is the ${noun}: ${JSON.stringify(texts)}`);
      }
      assert.ok(!['please', 'now', 'right now', 'later'].includes(texts[0]), `Slot 0 for How is the ${noun} should not be generic fallback, got "${texts[0]}"`);
    }
    assert.ok(getPredictions(['How', 'is', 'the', 'doctor']).slice(0, 5).map(p => p.text).includes('doing'));
    assert.ok(getPredictions(['How', 'is', 'the', 'nurse']).slice(0, 5).map(p => p.text).includes('doing'));
    assert.ok(getPredictions(['How', 'is', 'the', 'game']).slice(0, 5).map(p => p.text).includes('going'));
    assert.equal(formatSentence(['How', 'is', 'the', 'doctor', 'doing']), 'How is the doctor doing?');
    assert.equal(formatSentence(['How', 'is', 'the', 'nurse', 'doing']), 'How is the nurse doing?');
    assert.equal(formatSentence(['How', 'is', 'the', 'game', 'going']), 'How is the game going?');

    // 'How was the game/doctor/nurse' also guarded against 'the <noun>' double-verb leaks
    for (const noun of ['doctor', 'nurse', 'game']) {
      const texts = getPredictions(['How', 'was', 'the', noun]).map(p => p.text.toLowerCase());
      for (const bad of doubleVerbBanned) {
        assert.ok(!texts.includes(bad), `Double-verb leak "${bad}" after How was the ${noun}: ${JSON.stringify(texts)}`);
      }
    }

    // 'How is my dad/mom/family' must NOT be shadowed by yes/no 'is my ...' rules
    for (const person of ['dad', 'mom', 'family']) {
      const top5 = getPredictions(['How', 'is', 'my', person]).slice(0, 5).map(p => p.text.toLowerCase());
      assert.ok(top5.includes('doing'), `Expected "doing" in top 5 of How is my ${person}, got ${JSON.stringify(top5)}`);
      assert.ok(top5.includes('feeling'), `Expected "feeling" in top 5 of How is my ${person}, got ${JSON.stringify(top5)}`);
      assert.ok(top5.includes('today'), `Expected "today" in top 5 of How is my ${person}, got ${JSON.stringify(top5)}`);
      const all = getPredictions(['How', 'is', 'my', person]).map(p => p.text.toLowerCase());
      for (const leak of ['here', 'coming', 'calling', 'available', 'outside', 'on the way']) {
        assert.ok(!all.includes(leak), `Yes/no rule leak "${leak}" after How is my ${person}: ${JSON.stringify(all)}`);
      }
      assert.equal(formatSentence(['How', 'is', 'my', person, 'doing']), `How is my ${person} doing?`);
    }

    // Other 'how is my <noun>' nouns should not fall through to generic 'please' or yes/no rules
    for (const noun of ['leg', 'back', 'head', 'heart', 'stomach', 'arm', 'chest', 'medicine', 'blood pressure', 'fever', 'pain', 'test', 'chart']) {
      const texts = getPredictions(['How', 'is', 'my', noun]).map(p => p.text.toLowerCase());
      assert.ok(!['please', 'now', 'right now', 'later'].includes(texts[0]), `Slot 0 for How is my ${noun} should not be generic fallback, got "${texts[0]}"`);
      for (const bad of doubleVerbBanned) {
        assert.ok(!texts.includes(bad), `Leak "${bad}" after How is my ${noun}: ${JSON.stringify(texts)}`);
      }
    }
    assert.ok(getPredictions(['How', 'is', 'my', 'medicine']).slice(0, 3).map(p => p.text).includes('working'));
    assert.ok(getPredictions(['How', 'is', 'my', 'test']).slice(0, 3).map(p => p.text).includes('looking'));

    // Custom/renamed person under 'How is my <person>' also gets HOW_IS_PERSON_FOLLOW_UPS
    const customPreds = getPredictions(['How', 'is', 'my', 'Pops'], { peopleList: ['Pops', 'Mom'] }).slice(0, 5).map(p => p.text.toLowerCase());
    assert.ok(customPreds.includes('doing'));
    assert.ok(customPreds.includes('feeling'));
    assert.ok(customPreds.includes('today'));
  });

  it('proves unseen noun:sport and noun:food words chain 4-5 tokens deep without per-word rules', () => {
    assert.equal(MATRIX_GENERALIZATION_CHAINS.length, 2);
    const classes = new Set(MATRIX_GENERALIZATION_CHAINS.map(spec => spec.semanticClass));
    assert.deepEqual([...classes].sort(), ['food', 'sport']);

    for (const spec of MATRIX_GENERALIZATION_CHAINS) {
      assert.equal(Array.isArray(PREDICTION_RULES[spec.entry.text.toLowerCase()]), false, `${spec.entry.text} must not have a hand-coded rule`);
      assert.ok(spec.steps.length >= 4 && spec.steps.length <= 5, `${spec.id} must be 4-5 tokens deep`);
      const vocab = [spec.entry];
      const built = [spec.steps[0]];
      for (let i = 1; i < spec.steps.length; i++) {
        const preds = getPredictions(built, { vocab });
        const hit = preds.find(p => p.text.toLowerCase() === spec.steps[i].toLowerCase());
        assert.ok(hit, `Missing "${spec.steps[i]}" after ${JSON.stringify(built)} for ${spec.semanticClass}`);
        assert.notEqual(hit.source, 'fallback', `Step "${spec.steps[i]}" fell back for ${spec.entry.text}`);
        if (i === 1) assert.equal(hit.source, 'matrix_grammar', `First continuation of unseen ${spec.semanticClass} noun must come from the class matrix`);
        built.push(hit.text);
      }
      assert.equal(formatSentence(built), formatSentence(spec.steps));
    }

    // A second unseen word of the same class inherits the same lead, so the chain is not word-specific.
    const sportSibling = getPredictions(['lacrosse'], {
      vocab: [{ text: 'lacrosse', pos: 'noun', semanticClass: 'sport', number: 'sg' }],
    })[0];
    const foodSibling = getPredictions(['empanadas'], {
      vocab: [{ text: 'empanadas', pos: 'noun', semanticClass: 'food', number: 'pl' }],
    })[0];
    assert.equal(sportSibling.text, 'is');
    assert.equal(sportSibling.source, 'matrix_grammar');
    assert.equal(foodSibling.text, 'are');
    assert.equal(foodSibling.source, 'matrix_grammar');
    assert.equal(Array.isArray(PREDICTION_RULES.lacrosse), false);
    assert.equal(Array.isArray(PREDICTION_RULES.empanadas), false);
  });

  it('keeps required answer-starter flows free of fallback-only breaks', () => {
    const required = [
      ['Not', 'right', 'now'],
      ['Maybe', 'later'],
      ['What', 'are', 'our', 'options'],
      ['Which', 'game', 'should', 'we', 'play'],
      ['That sounds', 'good'],
      ['That sounds', 'nice'],
    ];
    for (const steps of required) {
      const flow = ANSWER_STARTER_FLOWS.find(item => JSON.stringify(item.steps) === JSON.stringify(steps));
      assert.ok(flow, `Missing ANSWER_STARTER_FLOWS entry for ${steps.join(' -> ')}`);
      const built = [steps[0]];
      for (let i = 1; i < steps.length; i++) {
        const preds = getPredictions(built);
        const hit = preds.find(p => p.text.toLowerCase() === steps[i].toLowerCase());
        assert.ok(hit, `Missing "${steps[i]}" after ${JSON.stringify(built)}`);
        assert.notEqual(hit.source, 'fallback', `"${steps[i]}" after ${JSON.stringify(built)} is fallback-only`);
        assert.ok(preds.slice(0, 12).some(p => p.source !== 'fallback'), `Top 12 after ${JSON.stringify(built)} is fallback-only`);
        built.push(hit.text);
      }
      assert.equal(formatSentence(built), flow.expected);
    }
  });

  it('audits representative answer-starter and topic chains across all 12 languages with zero anomalies', () => {
    const report = auditMultilingualChains();
    assert.equal(report.languagesChecked, 12);
    assert.equal(report.anomalies.length, 0, `Multilingual anomalies: ${JSON.stringify(report.anomalies.slice(0, 8), null, 2)}`);

    const langs = new Set(MULTILINGUAL_VISUAL_AUDIT_CHAINS.map(chain => chain.lang));
    assert.equal(langs.size, 12);
    for (const code of langs) {
      const kinds = new Set(MULTILINGUAL_VISUAL_AUDIT_CHAINS.filter(chain => chain.lang === code).map(chain => chain.kind));
      assert.ok(kinds.has('family'), `${code} missing family chain`);
      assert.ok(kinds.has('clinical'), `${code} missing clinical chain`);
      assert.ok(kinds.has('answer_starter'), `${code} missing answer-starter chain`);
      assert.ok(kinds.has('topic'), `${code} missing topic chain`);
    }
    assert.ok(MULTILINGUAL_VISUAL_AUDIT_CHAINS.some(chain => chain.lang === 'ar' && chain.expectDir === 'rtl' && chain.kind === 'answer_starter'));
    assert.ok(MULTILINGUAL_VISUAL_AUDIT_CHAINS.some(chain => chain.lang === 'zh' && chain.expectNoSpaces && chain.kind === 'answer_starter'));
    assert.ok(MULTILINGUAL_VISUAL_AUDIT_CHAINS.some(chain => chain.lang === 'ja' && chain.expectNoSpaces && chain.kind === 'topic'));
    assert.ok(MULTILINGUAL_VISUAL_AUDIT_CHAINS.some(chain => chain.lang === 'hy' && chain.kind === 'topic'));
    assert.ok(MULTILINGUAL_VISUAL_AUDIT_CHAINS.some(chain => chain.lang === 'hmn' && chain.kind === 'answer_starter'));
  });
});

describe('Conversational Answer Starters & Natural Question-Response Chains', () => {
  function assertTop12Contains(tokens, expected, label = JSON.stringify(tokens)) {
    const preds = getPredictions(tokens);
    assert.equal(preds.length, 24, `Expected 24 predictions for ${label}`);
    const norms = preds.map(p => p.text.toLowerCase());
    assert.equal(new Set(norms).size, 24, `Duplicate predictions for ${label}`);
    const lastNorm = tokens[tokens.length - 1].toLowerCase();
    assert.ok(!norms.includes(lastNorm), `Should not echo last tile "${lastNorm}" for ${label}`);
    assert.ok(
      preds.slice(0, 12).every(p => p.source !== 'fallback'),
      `Top 12 for ${label} must not fall back to NATURAL_ENDINGS: ${JSON.stringify(preds.slice(0, 12))}`,
    );
    const top12Texts = preds.slice(0, 12).map(p => p.text);
    for (const item of expected) {
      assert.ok(
        top12Texts.includes(item),
        `Missing "${item}" in top 12 for ${label}: ${JSON.stringify(top12Texts)}`,
      );
    }
    return preds;
  }

  function assertWalksChain(steps, expectedFormatted) {
    for (let i = 1; i < steps.length; i++) {
      const prefix = steps.slice(0, i);
      const next = steps[i];
      const preds = getPredictions(prefix);
      assert.equal(preds.length, 24, `Expected 24 predictions for ${JSON.stringify(prefix)}`);
      const texts = preds.map(p => p.text.toLowerCase());
      assert.ok(
        texts.includes(next.toLowerCase()),
        `Expected "${next}" in predictions after ${JSON.stringify(prefix)}: ${JSON.stringify(texts)}`,
      );
      assert.ok(
        preds.slice(0, 12).every(p => p.source !== 'fallback'),
        `Top 12 for ${JSON.stringify(prefix)} fell back to NATURAL_ENDINGS`,
      );
    }
    assert.equal(formatSentence(steps), expectedFormatted);
  }

  it('preserves Home Page 1 muscle memory exactly untouched', () => {
    const page1 = DEFAULT_STARTERS.slice(0, 12).map(t => t.text);
    assert.deepEqual(page1, [
      'Restroom', 'Get nurse', 'Pain', 'Water',
      'I', 'You', 'When', 'What',
      'The', 'Can', 'Call', 'Check on',
    ]);
    assert.equal(DEFAULT_STARTERS[0].instantSpeak, true);
    assert.equal(DEFAULT_STARTERS[1].instantSpeak, true);
    assert.equal(DEFAULT_STARTERS[2].instantSpeak, true);
    assert.equal(DEFAULT_STARTERS[3].instantSpeak, true);
    assert.deepEqual(getPredictions([]).slice(0, 12).map(t => t.text), page1);
  });

  it('supports "Not" answer starter and 4-5 word incremental chains', () => {
    assertTop12Contains(['Not'], [
      'right now', 'yet', 'really', 'today',
      'sure', 'hungry', 'tired', 'ready',
      'that one', 'feeling well', 'anymore', 'right',
    ]);

    assertWalksChain(['Not', 'right', 'now'], 'Not right now');
    assertWalksChain(['Not', 'right now', 'maybe', 'later'], 'Not right now maybe later');
    assertWalksChain(['Not', 'right', 'now', 'maybe', 'later'], 'Not right now maybe later');
    assertWalksChain(['Not', 'right now', 'after I rest'], 'Not right now after I rest');
    assertWalksChain(['Not', 'yet', 'maybe later'], 'Not yet maybe later');
    assertWalksChain(['Not', 'feeling well', 'get the nurse'], 'Not feeling well get the nurse');

    for (const completion of [
      ['Not', 'right now'],
      ['Not', 'right', 'now'],
      ['Not', 'right now', 'maybe', 'later'],
      ['Not', 'yet'],
      ['Not', 'really'],
      ['Not', 'today'],
      ['Not', 'sure'],
      ['Not', 'hungry'],
      ['Not', 'tired'],
      ['Not', 'ready'],
      ['Not', 'that one'],
      ['Not', 'feeling well'],
      ['Not', 'anymore'],
    ]) {
      const formatted = formatSentence(completion);
      assert.ok(!formatted.endsWith('?'), `Statement "${formatted}" must not end with "?"`);
      const next = getPredictions(completion);
      assert.ok(next.slice(0, 12).every(p => p.source !== 'fallback'), `Top 12 after ${JSON.stringify(completion)} fell back`);
    }
  });

  it('supports "Maybe" answer starter and 4-5 word follow-up chains', () => {
    assertTop12Contains(['Maybe'], [
      'later', 'tomorrow', 'tonight', 'in a little while',
      'after I rest', 'after lunch', 'we can', 'ask Dad',
    ]);

    assertWalksChain(['Maybe', 'later', 'after I rest'], 'Maybe later after I rest');
    assertWalksChain(['Maybe', 'later', 'thank you'], 'Maybe later thank you');
    assertWalksChain(['Maybe', 'we can', 'watch', 'basketball'], 'Maybe we can watch basketball');
    assertWalksChain(['Maybe', 'we can', 'go', 'later'], 'Maybe we can go later');
    assertWalksChain(['Maybe', 'after lunch', 'we can', 'watch', 'basketball'], 'Maybe after lunch we can watch basketball');
    assertWalksChain(['Maybe', 'after I rest', 'ask Dad'], 'Maybe after I rest ask Dad');
    assertWalksChain(['Maybe', 'ask Dad', 'tonight'], 'Maybe ask Dad tonight');

    for (const phrase of [
      ['Maybe', 'later'],
      ['Maybe', 'tomorrow'],
      ['Maybe', 'tonight'],
      ['Maybe', 'in a little while'],
      ['Maybe', 'after I rest'],
      ['Maybe', 'after lunch'],
      ['Maybe', 'we can'],
      ['Maybe', 'ask Dad'],
    ]) {
      assert.ok(!formatSentence(phrase).endsWith('?'), `Statement ${JSON.stringify(phrase)} must not end with "?"`);
      assert.ok(getPredictions(phrase).slice(0, 12).every(p => p.source !== 'fallback'), `Top 12 after ${JSON.stringify(phrase)} fell back`);
    }
  });

  it('supports "What are" and incremental "What -> are -> our -> options?" with "?" only on completion', () => {
    assertTop12Contains(['What', 'are'], [
      'our options', 'the choices', 'we doing', 'we watching',
      'we eating', 'the plans', 'the scores', 'our',
    ]);
    assertTop12Contains(['What', 'are', 'our'], ['options', 'choices', 'plans', 'scores']);

    assert.equal(formatSentence(['What']), 'What');
    assert.equal(formatSentence(['What', 'are']), 'What are');
    assert.equal(formatSentence(['What', 'are', 'our']), 'What are our');
    assert.equal(formatSentence(['What', 'are', 'our', 'options']), 'What are our options?');
    assert.equal(formatSentence(['What', 'are', 'our options']), 'What are our options?');

    assertWalksChain(['What', 'are', 'our', 'options'], 'What are our options?');
    assertWalksChain(['What', 'are', 'our options', 'for today'], 'What are our options for today?');
    assertWalksChain(['What', 'are', 'the choices', 'for dinner'], 'What are the choices for dinner?');
    assertWalksChain(['What', 'are', 'we watching', 'tonight'], 'What are we watching tonight?');
    assertWalksChain(['What', 'are', 'we eating', 'for lunch'], 'What are we eating for lunch?');
    assertWalksChain(['What', 'are', 'the plans', 'for tomorrow'], 'What are the plans for tomorrow?');
    assertWalksChain(['What', 'are', 'the scores', 'right now'], 'What are the scores right now?');
  });

  it('supports "Which" question chains including "Which -> one?"', () => {
    assertTop12Contains(['Which'], [
      'one', 'game', 'show', 'movie',
      'team', 'channel', 'food', 'time',
    ]);

    assert.equal(formatSentence(['Which']), 'Which');
    assertWalksChain(['Which', 'one'], 'Which one?');
    assertWalksChain(['Which', 'one', 'is better'], 'Which one is better?');
    assertWalksChain(['Which', 'game', 'is on TV'], 'Which game is on TV?');
    assertWalksChain(['Which', 'show', 'are we watching'], 'Which show are we watching?');
    assertWalksChain(['Which', 'movie', 'is on TV'], 'Which movie is on TV?');
    assertWalksChain(['Which', 'team', 'is winning'], 'Which team is winning?');
    assertWalksChain(['Which', 'channel', 'has the game'], 'Which channel has the game?');
    assertWalksChain(['Which', 'food', 'is for lunch'], 'Which food is for lunch?');
    assertWalksChain(['Which', 'time', 'works best'], 'Which time works best?');
    assert.ok(!formatSentence(['What', 'is', 'on']).endsWith('?'), 'Incomplete "What is on" must not get premature "?"');
  });

  it('supports "That sounds" and incremental "That -> sounds" chains without "?"', () => {
    assertTop12Contains(['That'], ['is', 'sounds', 'sounds good']);
    assert.equal(getPredictions(['That'])[0].text, 'is');

    const expectedAdjs = ['good', 'great', 'nice', 'fun', 'okay', 'too loud', 'too tiring'];
    assertTop12Contains(['That', 'sounds'], expectedAdjs);
    assertTop12Contains(['That sounds'], expectedAdjs);

    assertWalksChain(['That', 'sounds', 'good', 'thank you'], 'That sounds good thank you');
    assertWalksChain(['That', 'sounds', 'great', 'tonight'], 'That sounds great tonight');
    assertWalksChain(['That', 'sounds', 'nice', 'after lunch'], 'That sounds nice after lunch');
    assertWalksChain(['That', 'sounds', 'fun', 'tomorrow'], 'That sounds fun tomorrow');
    assertWalksChain(['That', 'sounds', 'too loud', 'turn it down'], 'That sounds too loud turn it down');
    assertWalksChain(['That', 'sounds', 'too tiring', 'maybe later'], 'That sounds too tiring maybe later');
    assertWalksChain(['Sounds good', 'thank you'], 'Sounds good thank you');

    for (const adj of expectedAdjs) {
      assert.ok(!formatSentence(['That', 'sounds', adj]).endsWith('?'));
      assert.ok(getPredictions(['That', 'sounds', adj]).slice(0, 12).every(p => p.source !== 'fallback'));
    }
  });

  it('supports "I would", "I\'d", and "I\'d like" chains cleanly without adjacent duplicate words', () => {
    const expectedWould = ['like to', 'rather', 'prefer', 'love to', 'not right now'];
    assertTop12Contains(['I', 'would'], expectedWould);
    assertTop12Contains(["I'd"], expectedWould);

    assertWalksChain(['I', 'would', 'like to', 'watch', 'basketball'], 'I would like to watch basketball');
    assertWalksChain(['I', 'would', 'rather', 'wait'], 'I would rather wait');
    assertWalksChain(['I', 'would', 'prefer', 'that one'], 'I would prefer that one');
    assertWalksChain(['I', 'would', 'love to', 'go', 'later'], 'I would love to go later');
    assertWalksChain(['I', 'would', 'not right now', 'maybe', 'later'], 'I would not right now maybe later');

    assertWalksChain(["I'd", 'like to', 'rest'], "I'd like to rest");
    assertWalksChain(["I'd like", 'to', 'watch', 'basketball'], "I'd like to watch basketball");
    assertWalksChain(["I'd like", 'not right now'], "I'd like not right now");
    assert.ok(
      !getPredictions(["I'd like"]).map(p => p.text.toLowerCase()).includes('like to'),
      'Must not echo "like" after "I\'d like"',
    );
  });

  it('keeps zero statement/question rule collisions', () => {
    // Yes/no "Are our" retains yes/no noun leads instead of being overwritten by WH "What are our"
    const areOurTop = getPredictions(['Are', 'our']).slice(0, 6).map(p => p.text);
    assert.ok(areOurTop.includes('kids') && areOurTop.includes('things'));
    assert.equal(getPredictionContextLabel(['Are', 'our']), 'Are our');
    assert.equal(getPredictionContextLabel(['What', 'are', 'our']), 'What are our');
    assert.equal(getPredictions(['What', 'are', 'our'])[0].text, 'options');
    assert.equal(formatSentence(['Are', 'our', 'kids', 'here']), 'Are our kids here?');
    assert.equal(formatSentence(['What', 'are', 'our', 'options']), 'What are our options?');

    // Answer starters never emit "?"
    for (const stmt of [
      ['Not', 'right', 'now'],
      ['Maybe', 'later'],
      ['That', 'sounds', 'good'],
      ['I', 'would', 'like to', 'rest'],
      ["I'd like", 'water'],
    ]) {
      assert.ok(!formatSentence(stmt).endsWith('?'), `Unexpected "?" on statement ${JSON.stringify(stmt)}`);
    }

    // Completed questions emit "?" while incomplete prefixes do not
    assert.ok(!formatSentence(['What', 'are', 'our']).endsWith('?'));
    assert.ok(formatSentence(['What', 'are', 'our', 'options']).endsWith('?'));
    assert.ok(!formatSentence(['Which']).endsWith('?'));
    assert.ok(formatSentence(['Which', 'one']).endsWith('?'));
  });
});

describe('Expanded 24-Tile Replies Board & 12-Language Parity', () => {
  const SHARED_REPLY_CONCEPT_IDS = [
    'reply.yes', 'reply.no', 'reply.yes_please', 'reply.no_thank_you',
    'reply.not_now', 'reply.maybe_later', 'reply.sounds_good', 'reply.dont_know',
    'reply.let_me_think', 'reply.something_else', 'reply.either_one', 'reply.both',
    'reply.wait', 'reply.not', 'reply.maybe', 'reply.that_sounds',
    'reply.thank_you', 'reply.please', 'reply.love_you', 'reply.okay',
    'reply.say_again', 'reply.understand',
  ];

  const LEGACY_EN_REPLY_CONCEPT_IDS = [
    'reply.yes', 'reply.no', 'reply.wait', 'reply.thank_you',
    'reply.please', 'reply.love_you', 'reply.okay', 'reply.frustrated',
    'reply.say_again', 'reply.understand', 'reply.not_now', 'reply.what_up_doc',
  ];

  it('exports 24-tile REPLIES_BOARD across 2 exact 12-tile pages preserving legacy conceptIds and surfacing all quick answers & starters', () => {
    assert.equal(REPLIES_BOARD.length, 24);
    assert.equal(CATEGORY_BOARDS.replies.items, REPLIES_BOARD);

    const norms = REPLIES_BOARD.map(t => t.text.trim().toLowerCase());
    assert.equal(new Set(norms).size, 24, 'REPLIES_BOARD must have 24 unique tile texts');

    const conceptIds = REPLIES_BOARD.map(t => t.conceptId);
    assert.equal(new Set(conceptIds).size, 24, 'REPLIES_BOARD must have 24 unique conceptIds');
    for (const cid of LEGACY_EN_REPLY_CONCEPT_IDS) {
      assert.ok(conceptIds.includes(cid), `Missing preserved English reply conceptId: ${cid}`);
    }

    const texts = REPLIES_BOARD.map(t => t.text);
    for (const must of [
      'Not right now', 'Maybe later', 'Sounds good', 'Yes, please',
      'No, thank you', "I don't know", 'Let me think', 'Something else',
      'Either one', 'Both', 'Wait a minute', 'Not', 'Maybe', 'That sounds',
    ]) {
      assert.ok(texts.includes(must), `Missing required Replies tile: ${must}`);
    }

    // Conversational answer-starter tiles must compose (no instantSpeak)
    for (const starter of ['Not', 'Maybe', 'That sounds']) {
      const tile = REPLIES_BOARD.find(t => t.text === starter);
      assert.ok(!tile.instantSpeak, `Answer starter "${starter}" must not be instantSpeak`);
    }

    const p1 = paginateItems(REPLIES_BOARD, 1, 12);
    const p2 = paginateItems(REPLIES_BOARD, 2, 12);
    assert.equal(p1.totalPages, 2);
    assert.equal(p1.items.length, 12);
    assert.equal(p2.items.length, 12);
    assert.equal(p1.hasNext, true);
    assert.equal(p2.hasPrev, true);
    assert.equal(p2.hasNext, false);
  });

  it('maintains 24-tile 2-page pagination and conceptId parity on replies across all 12 languages with clean Two-Way Translation', () => {
    for (const { code } of SUPPORTED_LANGUAGES) {
      const items = getLocalizedBoards(code).replies.items;
      assert.equal(items.length, 24, `Expected 24 replies tiles in ${code}, got ${items.length}`);

      const p1 = paginateItems(items, 1, 12);
      const p2 = paginateItems(items, 2, 12);
      assert.equal(p1.totalPages, 2, `Expected 2 pages for ${code}.replies`);
      assert.equal(p1.items.length, 12);
      assert.equal(p2.items.length, 12);

      const norms = items.map(t => t.text.trim().toLowerCase());
      assert.equal(new Set(norms).size, 24, `Duplicate tile text in ${code}.replies`);

      const cids = items.map(t => t.conceptId);
      assert.ok(cids.every(Boolean), `Every tile in ${code}.replies must have a conceptId`);
      assert.equal(new Set(cids).size, 24, `Duplicate conceptId in ${code}.replies`);

      for (const cid of SHARED_REPLY_CONCEPT_IDS) {
        assert.ok(cids.includes(cid), `Missing shared conceptId "${cid}" in ${code}.replies`);
      }

      if (code === 'zh') {
        assert.ok(cids.includes('reply.anxious') && cids.includes('reply.hello_doctor'));
      } else if (code === 'en' || code === 'es') {
        assert.ok(cids.includes('reply.frustrated') && cids.includes('reply.what_up_doc'));
      } else {
        assert.ok(cids.includes('reply.frustrated') && cids.includes('reply.good'));
      }

      // Starter tiles must not be instantSpeak in any language
      for (const cid of ['reply.not', 'reply.maybe', 'reply.that_sounds']) {
        const tile = items.find(t => t.conceptId === cid);
        assert.ok(!tile.instantSpeak, `${code}.${cid} must not be instantSpeak`);
      }

      // Two-Way Translation check for every shared conceptId (code -> en and en -> code)
      if (code !== 'en') {
        for (const cid of SHARED_REPLY_CONCEPT_IDS) {
          const localizedTile = items.find(t => t.conceptId === cid);
          const toEn = translateTokens([localizedTile], 'en');
          assert.equal(toEn.hasUntranslated, false, `Untranslated ${code}:${cid} -> en`);
          assert.ok(toEn.translatedSentence.length > 0);

          const enTile = REPLIES_BOARD.find(t => t.conceptId === cid);
          const toCode = translateTokens([enTile], code);
          assert.equal(toCode.hasUntranslated, false, `Untranslated en:${cid} -> ${code}`);
          assert.ok(toCode.translatedSentence.length > 0);
        }
        if (code !== 'es' && code !== 'zh') {
          const goodTile = items.find(t => t.conceptId === 'reply.good');
          assert.deepEqual(translateTokens([goodTile], 'en'), {
            translatedSentence: 'Good',
            hasUntranslated: false,
            targetLangCode: 'en',
          });
        }
      }
    }
  });

  it('produces non-fallback top-12 predictions for every English Replies tile and localized answer starters', () => {
    for (const tile of REPLIES_BOARD) {
      const preds = getPredictions([tile.text]);
      assert.equal(preds.length, 24, `Expected 24 predictions after Replies tile "${tile.text}"`);
      const norms = preds.map(p => p.text.toLowerCase());
      assert.equal(new Set(norms).size, 24, `Duplicate predictions after Replies tile "${tile.text}"`);
      assert.ok(!norms.includes(tile.text.toLowerCase()), `Should not echo Replies tile "${tile.text}"`);
      assert.ok(
        preds.slice(0, 12).every(p => p.source !== 'fallback'),
        `Top 12 after English Replies tile "${tile.text}" fell back: ${JSON.stringify(preds.slice(0, 12))}`,
      );
    }

    for (const { code } of SUPPORTED_LANGUAGES) {
      if (code === 'en') continue;
      const items = getLocalizedBoards(code).replies.items;
      for (const cid of ['reply.not', 'reply.maybe', 'reply.that_sounds']) {
        const tile = items.find(t => t.conceptId === cid);
        const preds = getLocalizedPredictions([tile.text], { lang: code });
        assert.equal(preds.length, 24, `Expected 24 predictions for ${code}:${cid} ("${tile.text}")`);
        assert.ok(
          preds.slice(0, 12).every(p => p.source !== 'fallback'),
          `Top 12 for ${code}:${cid} ("${tile.text}") fell back: ${JSON.stringify(preds.slice(0, 12))}`,
        );
      }
    }
  });

  it('produces natural Mandarin continuations after zh "不" without double-negations or ungrammatical phrases', () => {
    const preds = getLocalizedPredictions(['不'], { lang: 'zh' });
    const top12 = preds.slice(0, 12).map(p => p.text);
    const expected = ['用了', '想', '要', '是', '确定', '饿', '累', '舒服', '太好', '行', '能', '一定'];
    assert.deepEqual(top12, expected);

    const banned = ['现在不要', '还没', '真的不', '今天不', '那个', '准备好'];
    for (const pred of top12) {
      assert.ok(!banned.includes(pred), `Unexpected bad zh "不" continuation: "${pred}"`);
      const composed = formatLocalizedSentence(['不', pred], 'zh');
      assert.ok(!composed.includes('不不'), `Double negation in composed zh sentence: "${composed}"`);
      assert.ok(!composed.includes('不没'), `Double negation in composed zh sentence: "${composed}"`);
      assert.ok(!composed.startsWith('不现在不要'), `Double negation in composed zh sentence: "${composed}"`);
    }

    assert.deepEqual(
      top12.map(pred => formatLocalizedSentence(['不', pred], 'zh')),
      ['不用了', '不想', '不要', '不是', '不确定', '不饿', '不累', '不舒服', '不太好', '不行', '不能', '不一定'],
    );
  });

  it('produces grammatical German continuations after de "Nicht" without "Nicht noch"', () => {
    const preds = getLocalizedPredictions(['Nicht'], { lang: 'de' });
    const top12 = preds.slice(0, 12).map(p => p.text);
    assert.ok(!top12.includes('noch'), `Unexpected ungrammatical de "Nicht" continuation: "noch"`);
    assert.equal(top12[1], 'so gut');
    assert.equal(formatLocalizedSentence(['Nicht', top12[1]], 'de'), 'Nicht so gut');
    for (const pred of top12) {
      const composed = formatLocalizedSentence(['Nicht', pred], 'de');
      assert.notEqual(composed, 'Nicht noch', `Ungrammatical German word order: "${composed}"`);
    }
  });

  it('strips trailing ellipsis from reply.not starter chains and keeps reply.not reverse lookups across all 12 languages', () => {
    for (const { code } of SUPPORTED_LANGUAGES) {
      const items = getLocalizedBoards(code).replies.items;
      const notTile = items.find(t => t.conceptId === 'reply.not');
      const noTile = items.find(t => t.conceptId === 'reply.no');
      assert.ok(notTile && noTile, `Missing reply.not or reply.no in ${code}`);

      const solo = formatLocalizedSentence([notTile.text], code);
      assert.equal(solo.includes('…'), false, `Solo reply.not in ${code} kept ellipsis: "${solo}"`);

      const preds = getLocalizedPredictions([notTile.text], { lang: code });
      for (const pred of preds) {
        const sentence = formatLocalizedSentence([notTile.text, pred.text], code);
        assert.equal(
          sentence.includes('…'),
          false,
          `Ellipsis leaked into ${code} reply.not chain "${sentence}"`,
        );
      }

      // reply.no must never be hijacked by reply.not's speakText
      assert.equal(lookupConceptIdForText(noTile.text, code), 'reply.no', `${code} reply.no lookup mismatch`);
      assert.equal(lookupConceptIdForText(notTile.text, code), 'reply.not', `${code} reply.not lookup mismatch`);
    }

    assert.equal(lookupConceptIdForText('not', 'en'), 'reply.not');
    assert.equal(formatSentence(['Not…', 'right', 'now']), 'Not right now');
    assert.equal(formatLocalizedSentence(['No…', 'ahora mismo'], 'es'), 'No ahora mismo');
    assert.equal(formatLocalizedSentence(['नहीं…', 'अभी'], 'hi'), 'नहीं अभी');
    assert.equal(formatLocalizedSentence(['Não…', 'agora'], 'pt'), 'Não agora');
    assert.equal(formatLocalizedSentence(['いいえ…', '今は'], 'ja'), 'いいえ今は');
    assert.equal(formatLocalizedSentence(['Ոչ…', 'հիմա'], 'hy'), 'Ոչ հիմա');
  });

  it('localizes v1.2 topic names, hub/pin chrome, and fullscreen strings across all 12 languages with zero English leaks', () => {
    const tabIds = ['topics', ...TOPIC_BOARD_IDS];
    const chromeKeys = [
      'close',
      'topicsHub',
      'topicsHubHint',
      'pinToTabbar',
      'unpinFromTabbar',
      'pinnedToTabbar',
      'pinnedCount',
      'fullscreenEnter',
      'fullscreenExit',
      'fullscreenIosFallback',
      'fullscreenAndroidFallback',
    ];
    const nativeScript = {
      zh: /\p{Script=Han}/u,
      ja: /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u,
      ko: /\p{Script=Hangul}/u,
      ar: /\p{Script=Arabic}/u,
      hi: /\p{Script=Devanagari}/u,
      hy: /\p{Script=Armenian}/u,
    };
    const englishPhrases = [
      'Sports & Games', 'Food & Drinks', 'Comfort & Body', 'TV, Music & Room',
      'Feelings & Social', 'Time & Places', 'Pin Favorite Topics', 'Pin to tab bar',
      'Unpin from tab bar', 'Exit fullscreen', 'For Fullscreen on iPhone',
      'Home Screen', 'Checked topics appear',
    ];

    const enUi = getUiStrings('en');
    assert.equal(enUi, EN_UI);
    for (const id of tabIds) assert.ok(enUi.tabs[id], `Missing English tabs.${id}`);
    for (const key of chromeKeys) assert.ok(enUi[key], `Missing English ui.${key}`);
    assert.equal(enUi.topicsHub, enUi.tabs.topics);
    assert.ok(enUi.pinnedCount.includes('{count}'), 'English pinnedCount must include {count}');

    const enBoards = getLocalizedBoards('en');
    for (const id of TOPIC_BOARD_IDS) {
      assert.equal(enBoards[id].label, EN_UI.tabs[id], `English ${id} board label`);
      assert.equal(enBoards[id].items.length, 24, `English ${id} board should have 24 tiles`);
    }

    assert.equal(SUPPORTED_LANGUAGES.length, 12);
    for (const { code } of SUPPORTED_LANGUAGES) {
      if (code === 'en') continue;
      const packUi = LANGUAGE_PACKS[code].ui;
      const ui = getUiStrings(code);
      const values = [];

      for (const id of tabIds) {
        assert.ok(packUi.tabs[id], `${code} missing pack ui.tabs.${id}`);
        assert.equal(ui.tabs[id], packUi.tabs[id], `${code} getUiStrings tabs.${id}`);
        assert.notEqual(ui.tabs[id], EN_UI.tabs[id], `${code} tabs.${id} fell back to English`);
        values.push(ui.tabs[id]);
      }
      for (const key of chromeKeys) {
        assert.ok(packUi[key], `${code} missing pack ui.${key}`);
        assert.equal(ui[key], packUi[key], `${code} getUiStrings ${key}`);
        assert.notEqual(ui[key], EN_UI[key], `${code} ui.${key} fell back to English`);
        values.push(ui[key]);
      }

      assert.equal(ui.topicsHub, ui.tabs.topics, `${code} topicsHub should match tabs.topics`);
      assert.ok(ui.pinnedCount.includes('{count}'), `${code} pinnedCount must include {count}`);

      const blob = values.join('\n');
      for (const phrase of englishPhrases) {
        assert.equal(blob.includes(phrase), false, `${code} leaked English phrase "${phrase}"`);
      }

      if (nativeScript[code]) {
        for (const [idx, value] of values.entries()) {
          const checkVal = value.replace('{count}', '');
          assert.match(checkVal, nativeScript[code], `${code} copy should use its native script: ${value}`);
          // Allow the standard international acronym "TV" only in the entertainment topic label
          const isEntertainmentLabel = idx === tabIds.indexOf('entertainment');
          const stripped = isEntertainmentLabel ? checkVal.replace(/TV/g, '') : checkVal;
          assert.equal(/[A-Za-z]/.test(stripped), false, `${code} copy has unexpected Latin letters: ${value}`);
        }
      }
      if (code === 'hmn') {
        assert.equal(
          /\b(Fullscreen|Topics|Pinned|Sports|Games|Food|Drinks|Comfort|Entertainment|Feelings|browser|iPhone|Home|Close)\b/.test(blob),
          false,
          `hmn leaked English word in v1.2 chrome: ${blob}`,
        );
      }
      if (code === 'ar') {
        assert.equal(getLanguageMeta(code).dir, 'rtl');
      }

      const boards = getLocalizedBoards(code);
      for (const id of TOPIC_BOARD_IDS) {
        assert.equal(boards[id].label, ui.tabs[id], `${code} board ${id} should use localized category name`);
        assert.equal(boards[id].items.length, 24, `${code} ${id} board should have 24 tiles`);
        for (const item of boards[id].items) {
          assert.notEqual(item.text, EN_UI.tabs[id], `${code} ${id} tile leaked English category name`);
        }
      }
    }
  });

  it('maintains 12-language canonical conceptId parity, 12x12 round-trip translations, and localized chains for v1.2 answer starters', () => {
    const answerStarterConceptIds = [
      'reply.not_now', 'reply.maybe_later', 'reply.sounds_good',
      'reply.that_sounds', 'reply.that_sounds_good', 'reply.that_sounds_nice',
      'reply.not', 'reply.maybe',
      'q.what_are_our_options', 'q.which_one', 'q.which_game_should_we_play',
    ];
    const nativeScript = {
      zh: /\p{Script=Han}/u,
      ja: /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u,
      ko: /\p{Script=Hangul}/u,
      ar: /\p{Script=Arabic}/u,
      hi: /\p{Script=Devanagari}/u,
      hy: /\p{Script=Armenian}/u,
    };

    for (const cid of answerStarterConceptIds) {
      assert.ok(REQUIRED_CONCEPT_IDS.includes(cid), `Missing ${cid} from REQUIRED_CONCEPT_IDS`);
    }

    // 1. Canonical presence + native script / zero-English-leak checks across all 12 languages
    for (const { code } of SUPPORTED_LANGUAGES) {
      const langTable = CONCEPT_TRANSLATIONS[code];
      assert.ok(langTable, `Missing CONCEPT_TRANSLATIONS table for ${code}`);
      for (const cid of answerStarterConceptIds) {
        const entry = langTable[cid];
        assert.ok(entry && entry.text.trim().length > 0, `Missing ${code}:${cid}`);
        if (code !== 'en') {
          assert.notEqual(entry.text, CONCEPT_TRANSLATIONS.en[cid].text, `${code}:${cid} leaked English text`);
        }
        if (nativeScript[code]) {
          assert.match(entry.text, nativeScript[code], `${code}:${cid} missing native script: "${entry.text}"`);
          assert.equal(/[A-Za-z]/.test(entry.text.replace(/TV/g, '')), false, `${code}:${cid} leaked Latin letters: "${entry.text}"`);
        }
        if (code === 'hmn') {
          assert.equal(
            /\b(Not|Maybe|What|Which|options|sounds|good|nice|game|should|play)\b/i.test(entry.text),
            false,
            `hmn:${cid} leaked English word: "${entry.text}"`,
          );
        }
      }
      if (code === 'ar') {
        assert.equal(getLanguageMeta(code).dir, 'rtl');
      }
    }

    // 2. Full 12x12 round-trip translations with hasUntranslated: false
    for (const cid of answerStarterConceptIds) {
      for (const { code: src } of SUPPORTED_LANGUAGES) {
        const srcEntry = CONCEPT_TRANSLATIONS[src][cid];
        const srcToken = { text: srcEntry.text, speakText: srcEntry.speakText, conceptId: cid };
        for (const { code: dst } of SUPPORTED_LANGUAGES) {
          const fwd = translateTokens([srcToken], dst);
          assert.equal(fwd.hasUntranslated, false, `Untranslated ${cid} ${src} -> ${dst}`);
          assert.ok(fwd.translatedSentence.length > 0, `Empty translation ${cid} ${src} -> ${dst}`);
          const back = translateTokens([{ text: fwd.translatedSentence, conceptId: cid }], src);
          assert.equal(back.hasUntranslated, false, `Untranslated round-trip ${cid} ${dst} -> ${src}`);
          assert.ok(back.translatedSentence.length > 0, `Empty round-trip ${cid} ${dst} -> ${src}`);
        }
      }
    }

    // Mid-sentence casing for composed "That sounds good" (no stray capital B in Spanish)
    assert.deepEqual(
      translateTokens([
        { text: 'That sounds', conceptId: 'reply.that_sounds' },
        { text: 'good', conceptId: 'reply.good' },
      ], 'es'),
      { translatedSentence: 'Eso suena bien', hasUntranslated: false, targetLangCode: 'es' },
    );
    assert.deepEqual(
      translateTokens([
        { text: 'Good', conceptId: 'reply.good' },
      ], 'es'),
      { translatedSentence: 'Bien', hasUntranslated: false, targetLangCode: 'es' },
    );

    // 3. Zero ambiguous concept collisions on Arabic back/afternoon and Korean "그 생각은"
    assert.equal(lookupConceptIdForText('الظهر', 'ar'), 'topic.comfort.back');
    assert.equal(lookupConceptIdForText('بعد الظهر', 'ar'), 'topic.places.afternoon');
    const koSoundsPreds = getLocalizedPredictions(['그 생각은'], { lang: 'ko' });
    assert.ok(
      koSoundsPreds.slice(0, 12).every(p => p.conceptId !== 'topic.food.no_thanks'),
      'ko "그 생각은" continuations must not resolve to topic.food.no_thanks',
    );

    // 4. English "Which -> game -> should -> we -> play" chain
    for (const [prefix, next] of [
      [['Which'], 'game'],
      [['Which', 'game'], 'should'],
      [['Which', 'game', 'should'], 'we'],
      [['Which', 'game', 'should', 'we'], 'play'],
    ]) {
      const preds = getPredictions(prefix);
      assert.ok(
        preds.slice(0, 12).some(p => p.text.toLowerCase() === next.toLowerCase() && p.source !== 'fallback'),
        `Expected "${next}" in rule-backed top 12 for ${JSON.stringify(prefix)}`,
      );
    }
    assert.equal(formatSentence(['Which', 'game', 'should', 'we', 'play']), 'Which game should we play?');

    // 5. Ellipsis-stripped reply.not rules work identically for all 5 ellipsis languages
    for (const [lang, bareToken] of [['es', 'No'], ['hi', 'नहीं'], ['pt', 'Não'], ['ja', 'いいえ'], ['hy', 'Ոչ']]) {
      const preds = getLocalizedPredictions([bareToken], { lang });
      assert.ok(
        preds.slice(0, 12).every(p => p.source === 'rule'),
        `Expected rule-backed top 12 for ellipsis-stripped ${lang} ["${bareToken}"]`,
      );
    }

    // 6. CJK no-space multi-token suffix lookup & localized q.what/q.which answer-starter chains
    const whichGameChains = {
      es: [['Cuál'], 'juego', ['Cuál', 'juego'], 'jugamos'],
      zh: [['哪个'], '游戏', ['哪个', '游戏'], '我们玩'],
      hi: [['कौन सा'], 'खेल', ['कौन सा', 'खेल'], 'खेलें'],
      ar: [['أي'], 'لعبة', ['أي', 'لعبة'], 'نلعب'],
      fr: [['Lequel'], 'jeu', ['Lequel', 'jeu'], 'jouer'],
      pt: [['Qual'], 'jogo', ['Qual', 'jogo'], 'jogamos'],
      de: [['Welche'], 'Spiele', ['Welche', 'Spiele'], 'spielen wir'],
      ja: [['どれ'], 'のゲーム', ['どれ', 'のゲーム'], 'する'],
      ko: [['어느'], '게임', ['어느', '게임'], '할까요'],
      hmn: [['lub twg'], 'kev ua si', ['lub twg', 'kev ua si'], 'peb ua si'],
      hy: [['Ո՞ր'], 'խաղը', ['Ո՞ր', 'խաղը'], 'խաղանք'],
    };
    const whatOptionsLeads = {
      es: ['Qué', 'nuestras opciones'],
      zh: ['什么', '选择'],
      hi: ['क्या', 'हमारे विकल्प हैं'],
      ar: ['ماذا', 'خياراتنا'],
      fr: ['Que', 'sont nos options'],
      pt: ['O que', 'opções temos'],
      de: ['Was', 'sind unsere Optionen'],
      ja: ['何', '選択肢ですか'],
      ko: ['무엇', '선택지'],
      hmn: ['Dab tsi', 'peb muaj xaiv'],
      hy: ['Ի՞նչ', 'տարբերակներ ունենք'],
    };
    for (const { code } of SUPPORTED_LANGUAGES) {
      if (code === 'en') continue;
      const [firstPrefix, firstNext, secondPrefix, secondNext] = whichGameChains[code];
      const p1 = getLocalizedPredictions(firstPrefix, { lang: code });
      assert.ok(p1.some(p => p.text === firstNext && p.source === 'rule'), `${code} ${JSON.stringify(firstPrefix)} should suggest "${firstNext}"`);
      const p2 = getLocalizedPredictions(secondPrefix, { lang: code });
      assert.ok(p2.some(p => p.text === secondNext && p.source === 'rule'), `${code} ${JSON.stringify(secondPrefix)} should suggest "${secondNext}"`);

      const [whatTok, optNext] = whatOptionsLeads[code];
      const pw = getLocalizedPredictions([whatTok], { lang: code });
      assert.ok(pw.some(p => p.text === optNext && p.source === 'rule'), `${code} ["${whatTok}"] should suggest "${optNext}"`);
    }
    // Verify zh multi-token no-space join for "那" + "听起来"
    assert.ok(
      getLocalizedPredictions(['那', '听起来'], { lang: 'zh' }).slice(0, 4).every(p => p.source === 'rule'),
      'zh ["那", "听起来"] should join without spaces and match rule',
    );
  });

  it('provides 24 unique valid localized tiles on all 6 Unlockable Topic boards across all 12 languages with contextual Next Words', () => {
    assert.deepEqual(TOPIC_BOARD_IDS, ['sports', 'food', 'comfort', 'entertainment', 'feelings', 'places']);

    const enBoards = getLocalizedBoards('en');
    const canonicalByTopic = {};
    for (const topicId of TOPIC_BOARD_IDS) {
      const items = enBoards[topicId].items;
      assert.equal(items.length, 24, `Expected 24 English tiles on topic "${topicId}"`);
      assert.equal(paginateItems(items, 1, 12).totalPages, 2, `Expected 2 pages for en.${topicId}`);
      canonicalByTopic[topicId] = items.map(item => item.conceptId);
      assert.ok(canonicalByTopic[topicId].every(Boolean), `Every en.${topicId} tile must have a conceptId`);
      assert.equal(new Set(canonicalByTopic[topicId]).size, 24, `Duplicate conceptId on en.${topicId}`);
      assert.equal(new Set(items.map(i => normalizeKey(i.text))).size, 24, `Duplicate text on en.${topicId}`);
    }

    const nativeScript = {
      zh: /\p{Script=Han}/u,
      ja: /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u,
      ko: /\p{Script=Hangul}/u,
      ar: /\p{Script=Arabic}/u,
      hi: /\p{Script=Devanagari}/u,
      hy: /\p{Script=Armenian}/u,
    };

    for (const { code } of SUPPORTED_LANGUAGES) {
      const boards = getLocalizedBoards(code);
      for (const topicId of TOPIC_BOARD_IDS) {
        const board = boards[topicId];
        assert.ok(board, `Missing topic board "${topicId}" in ${code}`);
        assert.equal(board.items.length, 24, `Expected 24 tiles on ${code}.${topicId}`);

        const p1 = paginateItems(board.items, 1, 12);
        const p2 = paginateItems(board.items, 2, 12);
        assert.equal(p1.totalPages, 2, `Expected 2 pages for ${code}.${topicId}`);
        assert.equal(p1.items.length, 12);
        assert.equal(p2.items.length, 12);

        const normTexts = board.items.map(item => normalizeKey(item.text));
        assert.equal(new Set(normTexts).size, 24, `Duplicate tile text in ${code}.${topicId}`);
        assert.ok(normTexts.every(t => t.length > 0), `Empty tile text in ${code}.${topicId}`);

        const cids = board.items.map(item => item.conceptId);
        assert.ok(cids.every(Boolean), `Missing conceptId in ${code}.${topicId}`);
        assert.equal(new Set(cids).size, 24, `Duplicate conceptId in ${code}.${topicId}`);
        assert.deepEqual(
          [...cids].sort(),
          [...canonicalByTopic[topicId]].sort(),
          `ConceptId parity mismatch for ${code}.${topicId}`,
        );

        for (const item of board.items) {
          if (code !== 'en') {
            if (nativeScript[code] && item.conceptId !== 'tv.tv') {
              assert.match(item.text, nativeScript[code], `${code}.${topicId}:${item.conceptId} missing native script: "${item.text}"`);
              const stripped = item.text.replace(/\b(TV|DVD|Wi-Fi|WiFi|AC)\b/g, '');
              assert.equal(/[A-Za-z]/.test(stripped), false, `${code}.${topicId}:${item.conceptId} leaked Latin letters: "${item.text}"`);
            }
            const toEn = translateTokens([item], 'en');
            assert.equal(toEn.hasUntranslated, false, `Untranslated ${code}.${topicId}:${item.conceptId} -> en`);
            assert.ok(toEn.translatedSentence.length > 0);
            const enItem = enBoards[topicId].items.find(t => t.conceptId === item.conceptId);
            const fromEn = translateTokens([enItem], code);
            assert.equal(fromEn.hasUntranslated, false, `Untranslated en.${topicId}:${item.conceptId} -> ${code}`);
            assert.ok(fromEn.translatedSentence.length > 0);
          }

          // Step 1 contextual Next Words expansion
          const preds1 = getLocalizedPredictions([item.text], { lang: code });
          assert.equal(preds1.length, 24, `Expected 24 step-1 predictions for ${code}.${topicId} "${item.text}"`);
          const norms1 = preds1.map(p => normalizeKey(p.text));
          assert.equal(new Set(norms1).size, 24, `Duplicate step-1 predictions for ${code}.${topicId} "${item.text}"`);
          assert.ok(norms1.every(Boolean), `Empty step-1 prediction for ${code}.${topicId} "${item.text}"`);
          assert.ok(!norms1.includes(normalizeKey(item.text)), `Echoed tile "${item.text}" in ${code}.${topicId}`);

          if (code === 'en') {
            assert.ok(
              preds1.slice(0, 12).every(p => p.source === 'rule'),
              `Expected rule-backed top-12 for en.${topicId} "${item.text}": ${JSON.stringify(preds1.slice(0, 12))}`,
            );
          }

          // Step 2 continuation stays clean and non-empty
          const step2Token = preds1[0].text;
          const preds2 = getLocalizedPredictions([item.text, step2Token], { lang: code });
          assert.equal(preds2.length, 24, `Expected 24 step-2 predictions for ${code}.${topicId} "${item.text}" -> "${step2Token}"`);
          assert.equal(new Set(preds2.map(p => normalizeKey(p.text))).size, 24, `Duplicate step-2 predictions for ${code}.${topicId} "${item.text}" -> "${step2Token}"`);
          const composed = formatLocalizedSentence([item.text, step2Token], code);
          assert.ok(composed.length > 0 && !composed.includes('…'), `Malformed sentence "${composed}" for ${code}.${topicId}`);
        }
      }
    }

    // Representative contextual Next Words assertions across all 6 English topic boards
    const expectedTopicNext = [
      ['sports', 'tv.basketball', ['game', 'tonight', 'who won', 'score']],
      ['food', 'topic.food.coffee', ['please', 'hot', 'iced', 'not now']],
      ['comfort', 'topic.comfort.blanket', ['another one', 'warmer', 'please']],
      ['entertainment', 'tv.music', ['please', 'turn it on', 'volume up', 'volume down']],
      ['feelings', 'topic.feelings.happy', ['today', 'so much', 'with you']],
      ['places', 'topic.places.home', ['go home', 'soon', 'today', 'tomorrow']],
    ];
    for (const [topicId, cid, expectedTerms] of expectedTopicNext) {
      const tile = enBoards[topicId].items.find(i => i.conceptId === cid);
      assert.ok(tile, `Missing en.${topicId}:${cid}`);
      const nextTexts = getLocalizedPredictions([tile.text], { lang: 'en' }).map(p => normalizeKey(p.text));
      for (const term of expectedTerms) {
        assert.ok(
          nextTexts.some(t => t === term || t.includes(term)),
          `Expected contextual continuation "${term}" after en.${topicId} "${tile.text}", got: ${nextTexts.slice(0, 12).join(', ')}`,
        );
      }
    }
  });
});
