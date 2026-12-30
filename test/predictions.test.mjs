import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STARTERS,
  URGENT_BOARD,
  MOMMA_BOARD,
  CATEGORY_BOARDS,
  getPredictions,
  formatSentence,
  recordLearnedSentence,
} from '../predictions.js';

describe('Momma Voice Large-Button Predictive Engine', () => {
  it('places Restroom, Get nurse, Pain, Water and core starters on the 12-tile Home screen', () => {
    const preds = getPredictions([]);
    assert.equal(preds.length, 12);
    const texts = preds.map(p => p.text);
    for (const must of ['Restroom', 'Get nurse', 'Pain', 'Water', 'I', 'The', 'When', 'What', 'Call', 'Check on']) {
      assert.ok(texts.includes(must), `Missing home starter: ${must}`);
    }
    const restroom = preds.find(p => p.text === 'Restroom');
    assert.equal(restroom.instantSpeak, true);
    assert.equal(restroom.speakText, 'I need to use the restroom');
    const nurse = preds.find(p => p.text === 'Get nurse');
    assert.equal(nurse.instantSpeak, true);
    assert.equal(nurse.speakText, 'Please get the nurse');
  });

  it('expands I -> need / want / have / feel / am', () => {
    const preds = getPredictions(['I']).map(p => p.text);
    assert.equal(preds.length, 12);
    assert.equal(preds[0], 'need');
    assert.equal(preds[1], 'want');
    assert.equal(preds[2], 'have');
    assert.ok(preds.includes('feel'));
    assert.ok(preds.includes('am'));
  });

  it('expands multi-step chains I -> want -> to -> call -> all 10 family names', () => {
    const family = ['Dad', 'Mom', 'Cindy', 'Brett', 'Michael', 'Mason', 'Ellie', 'Logan', 'Caydence', 'Friend'];
    const afterCall = getPredictions(['I', 'want', 'to', 'call']).map(p => p.text);
    for (const name of family) {
      assert.ok(afterCall.includes(name), `Missing family name after Call: ${name}`);
    }
    const afterCheck = getPredictions(['Check on']).map(p => p.text);
    for (const name of family) {
      assert.ok(afterCheck.includes(name), `Missing family name after Check on: ${name}`);
    }
  });

  it('preserves every tile from Momma current board and expands cleanly', () => {
    const required = [
      'Want', 'Go', 'Call', 'I', 'You',
      'Basketball', 'Girl', 'Friend', 'Pay', 'Check on',
      'TV', 'Watch', 'Listen', 'Pain', 'What up doc',
    ];
    const mommaTexts = MOMMA_BOARD.map(x => x.text);
    for (const w of required) {
      assert.ok(mommaTexts.includes(w), `Missing Momma tile: ${w}`);
      const next = getPredictions([w]);
      assert.equal(next.length, 12);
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

  it('formats sentences with proper capitalization and question marks', () => {
    assert.equal(formatSentence(['i', 'want', 'to', 'call', 'caydence']), 'I want to call Caydence');
    assert.equal(formatSentence(['when', 'is', 'the doctor coming']), 'When is the doctor coming?');
    assert.equal(formatSentence(['what', 'is', 'on', 'tv']), 'What is on TV?');
    assert.equal(formatSentence(['What up doc']), 'What up doc');
  });

  it('has complete Urgent and category boards', () => {
    assert.equal(URGENT_BOARD.length, 12);
    assert.equal(DEFAULT_STARTERS.length, 12);
    for (const [id, board] of Object.entries(CATEGORY_BOARDS)) {
      assert.ok(board.items.length >= 12, `Category ${id} should have >=12 tiles`);
    }
  });
});

import {
  SUPPORTED_LANGUAGES,
  getLanguageMeta,
  getUiStrings,
  getLocalizedBoards,
  getLocalizedPredictions,
  formatLocalizedSentence,
} from '../predictions.js';

describe('Top 10 World Languages & Per-Device Custom Words', () => {
  it('exposes all 10 world languages with complete boards, UI strings, and native predictions', () => {
    assert.equal(SUPPORTED_LANGUAGES.length, 10);
    const codes = SUPPORTED_LANGUAGES.map(l => l.code);
    for (const c of ['en', 'es', 'zh', 'hi', 'ar', 'fr', 'pt', 'de', 'ja', 'ko']) {
      assert.ok(codes.includes(c), `Missing language: ${c}`);
      const meta = getLanguageMeta(c);
      assert.ok(meta.bcp47.includes('-'), `Expected BCP-47 locale for ${c}`);
      const ui = getUiStrings(c);
      assert.ok(ui.speak && ui.undo && ui.clear && ui.testPhrase);
      const boards = getLocalizedBoards(c);
      for (const bid of ['starters', 'urgent', 'people', 'momma', 'tv', 'replies']) {
        assert.ok(boards[bid].items.length >= 12, `${c}.${bid} must have >=12 items`);
      }
      // First non-urgent starter expands cleanly to 12 unique predictions
      const starterWord = boards.starters.items[4].text;
      const next = getLocalizedPredictions([starterWord], { lang: c });
      assert.equal(next.length, 12, `Expected 12 predictions in ${c} after ${starterWord}`);
      const norms = next.map(n => n.text.toLowerCase());
      assert.equal(new Set(norms).size, norms.length, `Duplicate prediction in ${c}`);
    }
    assert.equal(getLanguageMeta('ar').dir, 'rtl');
    assert.equal(getLanguageMeta('en').dir, 'ltr');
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
