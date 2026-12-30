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
