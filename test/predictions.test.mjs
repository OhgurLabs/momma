import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STARTERS,
  STATEMENTS_BOARD,
  QUESTIONS_BOARD,
  URGENT_BOARD,
  MOMMA_BOARD,
  CATEGORY_BOARDS,
  EN_UI,
  getPredictions,
  formatSentence,
  recordLearnedSentence,
  paginateItems,
} from '../predictions.js';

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
    for (const must of ['Please', 'My', 'It', 'This', 'That', 'He', 'She', 'They', 'Want', 'Need', 'Where', 'Who']) {
      assert.ok(page2.includes(must), `Missing Page 2 home starter: ${must}`);
    }

    const restroom = preds.find(p => p.text === 'Restroom');
    assert.equal(restroom.instantSpeak, true);
    assert.equal(restroom.speakText, 'I need to use the restroom');
    const nurse = preds.find(p => p.text === 'Get nurse');
    assert.equal(nurse.instantSpeak, true);
    assert.equal(nurse.speakText, 'Please get the nurse');
  });

  it('exposes 24 unique tiles on Statements and Questions boards plus EN_UI tabs and pagination labels', () => {
    const expectedStatements = [
      'I', "I'm", 'I need', 'I want', 'I have', 'I feel',
      'You', 'We', 'The', 'My', 'Please', 'It',
      'This', 'That', 'He', 'She', 'They', "Don't",
      'Call', 'Check on', 'Tell', 'Ask', "Let's", 'Thank you',
    ];
    const expectedQuestions = [
      'When', 'What', 'Where', 'Who', 'Why', 'How',
      'Can', 'Can you', 'Can I', 'Could', 'Will', 'Is',
      'Are', 'Do', 'Did', 'Does', 'Have you', 'Did the doctor',
      'What time', 'When is', 'Where is', 'How long', 'How much', 'Would you',
    ];

    assert.equal(STATEMENTS_BOARD.length, 24);
    assert.deepEqual(STATEMENTS_BOARD.map(x => x.text), expectedStatements);
    assert.equal(new Set(STATEMENTS_BOARD.map(x => x.text.toLowerCase())).size, 24);

    assert.equal(QUESTIONS_BOARD.length, 24);
    assert.deepEqual(QUESTIONS_BOARD.map(x => x.text), expectedQuestions);
    assert.equal(new Set(QUESTIONS_BOARD.map(x => x.text.toLowerCase())).size, 24);

    assert.equal(CATEGORY_BOARDS.statements.label, 'Statements');
    assert.equal(CATEGORY_BOARDS.questions.label, 'Questions');
    assert.equal(CATEGORY_BOARDS.statements.items, STATEMENTS_BOARD);
    assert.equal(CATEGORY_BOARDS.questions.items, QUESTIONS_BOARD);

    assert.equal(EN_UI.tabs.statements, 'Statements');
    assert.equal(EN_UI.tabs.questions, 'Questions');
    assert.ok(EN_UI.prevPage && EN_UI.nextPage && EN_UI.pageLabel);

    const boards = getLocalizedBoards('en');
    assert.equal(boards.statements.items.length, 24);
    assert.equal(boards.questions.items.length, 24);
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

  it('formats sentences with proper capitalization and auto-adds ? for all 24 Questions starters', () => {
    assert.equal(formatSentence(['i', 'want', 'to', 'call', 'caydence']), 'I want to call Caydence');
    assert.equal(formatSentence(['when', 'is', 'the doctor coming']), 'When is the doctor coming?');
    assert.equal(formatSentence(['what', 'is', 'on', 'tv']), 'What is on TV?');
    assert.equal(formatSentence(['What up doc']), 'What up doc');
    assert.equal(formatSentence(['have you', 'seen the nurse']), 'Have you seen the nurse?');
    assert.equal(formatSentence(['Have', 'a', 'good', 'day']), 'Have a good day');
    assert.equal(formatSentence(['I', 'have', 'a', 'question']), 'I have a question');

    for (const item of QUESTIONS_BOARD) {
      const formatted = formatSentence([item.text, 'that']);
      assert.ok(formatted.endsWith('?'), `Expected "?" for question starter "${item.text}" -> "${formatted}"`);
    }
    for (const item of QUESTIONS_BOARD.filter(q => q.text.includes(' '))) {
      const formatted = formatSentence([item.text]);
      assert.ok(formatted.endsWith('?'), `Expected "?" for multi-word question starter "${item.text}" -> "${formatted}"`);
    }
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
    assert.equal(p2.items[0].text, 'Please');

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
});

import {
  SUPPORTED_LANGUAGES,
  LANGUAGE_PACKS,
  getLanguageMeta,
  getUiStrings,
  getLocalizedBoards,
  getLocalizedPredictions,
  formatLocalizedSentence,
} from '../predictions.js';

describe('Top 10 World Languages & Per-Device Custom Words', () => {
  it('exposes all 10 world languages with localized tabs, pagination UI, 24-tile boards, and 24 unique predictions', () => {
    assert.equal(SUPPORTED_LANGUAGES.length, 10);
    const codes = SUPPORTED_LANGUAGES.map(l => l.code);
    for (const c of ['en', 'es', 'zh', 'hi', 'ar', 'fr', 'pt', 'de', 'ja', 'ko']) {
      assert.ok(codes.includes(c), `Missing language: ${c}`);
      const meta = getLanguageMeta(c);
      assert.ok(meta.bcp47.includes('-'), `Expected BCP-47 locale for ${c}`);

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
        assert.ok(Array.isArray(pack.statements) && pack.statements.length === 24, `${c} must define 24 pack.statements items`);
        assert.ok(Array.isArray(pack.questions) && pack.questions.length === 24, `${c} must define 24 pack.questions items`);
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
        assert.equal(items.length, 24, `Expected 24 tiles in ${c}.${bid}, got ${items.length}`);
        const norms = items.map(i => i.text.trim().toLowerCase());
        assert.equal(new Set(norms).size, 24, `Duplicate tile in ${c}.${bid}`);

        const p1 = paginateItems(items, 1, 12);
        const p2 = paginateItems(items, 2, 12);
        assert.equal(p1.totalPages, 2, `Expected 2 pages for ${c}.${bid}`);
        assert.equal(p1.items.length, 12);
        assert.equal(p2.items.length, 12);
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

  it('wires non-English pack.statements and pack.questions into getLocalizedBoards without English leaks', () => {
    for (const c of ['es', 'zh', 'hi', 'ar', 'fr', 'pt', 'de', 'ja', 'ko']) {
      const boards = getLocalizedBoards(c);
      assert.deepEqual(boards.statements.items, LANGUAGE_PACKS[c].statements, `${c} statements should come from pack.statements`);
      assert.deepEqual(boards.questions.items, LANGUAGE_PACKS[c].questions, `${c} questions should come from pack.questions`);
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
});
