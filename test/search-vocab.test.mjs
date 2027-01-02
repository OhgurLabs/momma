import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import vm from 'node:vm';
import { searchVocabulary, rankLetterWordChips, COMMON_FIRST_NAMES, COMMON_WORDS, isKnownFirstName } from '../search-vocab.js';
import { getPredictions, getLocalizedPredictions, formatSentence, resolvePeopleList, normalizeKey } from '../predictions.js';

describe('Offline Word & Name Finder (search-vocab.js)', () => {
  it('covers all 26 letters A-Z in COMMON_FIRST_NAMES with Rachel, Rebecca, Randy', () => {
    const letters = new Set(COMMON_FIRST_NAMES.map(n => n[0].toUpperCase()));
    assert.equal(letters.size, 26);
    assert.ok(isKnownFirstName('Rachel'));
    assert.ok(isKnownFirstName('Rebecca'));
    assert.ok(isKnownFirstName('Randy'));
  });

  it('filters R -> Rachel/Rebecca/Randy and refines Re -> Rebecca cleanly', () => {
    const rHits = searchVocabulary('R', { peopleList: ['Dad', 'Mom', 'Brett'], limit: 72 }).map(x => x.text);
    assert.ok(rHits.includes('Rachel'), 'R should match Rachel');
    assert.ok(rHits.includes('Rebecca'), 'R should match Rebecca');
    assert.ok(rHits.includes('Randy'), 'R should match Randy');

    const reHits = searchVocabulary('Re', { peopleList: ['Dad', 'Mom', 'Brett'], limit: 72 }).map(x => x.text);
    assert.ok(reHits.includes('Rebecca'), 'Re should match Rebecca');
    assert.ok(!reHits.includes('Randy'), 'Re should filter out Randy');
    assert.ok(!reHits.includes('Rachel'), 'Re should filter out Rachel');
  });

  it('ranks everyday words ahead of common first names for short inline queries while keeping names reachable', () => {
    const defaultPeople = resolvePeopleList({});

    const eHits = searchVocabulary('e', { peopleList: defaultPeople, limit: 72 }).map(x => x.text);
    const top24 = eHits.slice(0, 24);
    assert.ok(top24.includes('eat'), `Expected "eat" in top 24 for "e": ${top24.join(', ')}`);
    assert.ok(top24.includes('easy'), `Expected "easy" in top 24 for "e": ${top24.join(', ')}`);
    const firstNonPeopleName = eHits.findIndex(t => COMMON_FIRST_NAMES.includes(t) && !defaultPeople.includes(t));
    assert.ok(
      firstNonPeopleName === -1 || firstNonPeopleName > top24.indexOf('eat'),
      'Everyday words must rank ahead of non-People common first names'
    );
    assert.ok(
      firstNonPeopleName === -1 || firstNonPeopleName > top24.indexOf('easy'),
      'Everyday words must rank ahead of non-People common first names'
    );

    const maHits = searchVocabulary('ma', { peopleList: defaultPeople, limit: 72 }).map(x => x.text);
    const makeIdx = maHits.indexOf('make');
    const maybeIdx = maHits.indexOf('maybe');
    const mabelIdx = maHits.indexOf('Mabel');
    assert.ok(makeIdx !== -1 && maybeIdx !== -1, `Expected make/maybe for "ma": ${maHits.slice(0, 30).join(', ')}`);
    assert.ok(mabelIdx !== -1, 'Mabel should stay reachable for "ma"');
    assert.ok(makeIdx < mabelIdx && maybeIdx < mabelIdx, 'Everyday words must rank ahead of Mabel');

    const ellieHits = searchVocabulary('e', { peopleList: ['Ellie', 'Dad', 'Mom'], limit: 72 }).map(x => x.text);
    assert.equal(ellieHits[0], 'Ellie', 'Editable People entry must still rank first for "e"');

    const rHits = searchVocabulary('R', { peopleList: defaultPeople, limit: 72 }).map(x => x.text);
    for (const name of ['Rachel', 'Rebecca', 'Randy']) {
      assert.ok(rHits.includes(name), `R at limit 72 should keep ${name} reachable`);
    }
    const reHits = searchVocabulary('Re', { peopleList: defaultPeople, limit: 72 }).map(x => x.text);
    assert.ok(reHits.includes('Rebecca'), 'Re at limit 72 should keep Rebecca reachable');
  });

  it('prioritizes editable People list and provides 1-tap Use "<typed>" fallback for hyper-specific names', () => {
    const bHits = searchVocabulary('Br', { peopleList: ['Dad', 'Brett', 'Cindy'], limit: 24 }).map(x => x.text);
    assert.equal(bHits[0], 'Brett');

    const rare = searchVocabulary('Kowalski', { peopleList: ['Dad', 'Brett'], limit: 24 });
    assert.equal(rare[0].text, 'Use "Kowalski"');
    assert.equal(rare[0].insertText, 'Kowalski');
  });

  it('supports natural email/search chains in predictions.js', () => {
    const afterWantTo = getPredictions(['I', 'want', 'to']).map(x => x.text);
    assert.ok(afterWantTo.includes('search') || afterWantTo.includes('check my email'));

    const afterSearch = getPredictions(['I', 'want', 'to', 'search']).map(x => x.text);
    assert.ok(afterSearch.includes('my email'));
    assert.ok(afterSearch.includes('for'));

    const afterEmail = getPredictions(['I', 'want', 'to', 'search', 'my email']).map(x => x.text);
    assert.ok(afterEmail.includes('for'));

    const sentence = formatSentence(['I', 'want', 'to', 'search', 'my email', 'for', 'Rebecca']);
    assert.equal(sentence, 'I want to search my email for Rebecca');
  });
});

describe('IRIS Brand Metadata, Iris Icon, Large Letter Scroller & Word Preview Wiring', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  const langs = readFileSync(new URL('../langs.js', import.meta.url), 'utf8');

  it('includes the Iris flower brand icon next to IRIS and subtle Iris watermark', () => {
    assert.match(html, /class="iris-brand-icon"/);
    assert.match(html, /class="iris-watermark"/);
    assert.match(html, /<h1 class="app-title">IRIS<\/h1>/);
    assert.ok(COMMON_FIRST_NAMES.includes('Iris'));
  });

  it('enlarges the Iris brand icon responsively, keeps watermark subtle, and styles .settings-about with theme vars', () => {
    assert.match(html, /<svg class="iris-brand-icon" width="36" height="36" viewBox="0 0 64 64"/);

    assert.match(css, /\.iris-brand-icon\s*\{[^}]*width:\s*36px;[^}]*height:\s*36px;/);
    assert.match(css, /@media \(max-width:\s*600px\)\s*\{[\s\S]*?\.iris-brand-icon\s*\{[^}]*width:\s*30px;[^}]*height:\s*30px;/);
    assert.match(css, /@media \(max-width:\s*440px\)\s*\{[\s\S]*?\.iris-brand-icon\s*\{[^}]*width:\s*28px;[^}]*height:\s*28px;/);

    const watermarkMatch = css.match(/\.iris-watermark\s*\{([^}]*)\}/);
    assert.ok(watermarkMatch, 'Expected .iris-watermark rule in styles.css');
    const watermarkRule = watermarkMatch[1];
    const opacityMatch = watermarkRule.match(/opacity:\s*([0-9.]+)/);
    assert.ok(opacityMatch, 'Expected opacity on .iris-watermark');
    assert.equal(Number(opacityMatch[1]), 0.06);
    assert.match(watermarkRule, /pointer-events:\s*none;/);
    assert.match(watermarkRule, /z-index:\s*0;/);

    assert.match(css, /\.app-title\s*\{[^}]*letter-spacing:\s*0\.0\d+em;/);

    const aboutMatch = css.match(/\.settings-about\s*\{([^}]*)\}/);
    assert.ok(aboutMatch, 'Expected .settings-about rule in styles.css');
    assert.match(aboutMatch[1], /color:\s*var\(--text-muted\);/);
    assert.match(aboutMatch[1], /border-top:\s*1px solid var\(--border\);/);
  });

  it('sets IRIS metadata, manifest fields, and Settings dedication footer while preserving data compatibility', () => {
    assert.match(html, /<title>IRIS — Intuitive Recovery Interface for Speech<\/title>/);
    assert.match(html, /<meta name="apple-mobile-web-app-title" content="IRIS" \/>/);

    assert.equal(manifest.name, 'IRIS — Intuitive Recovery Interface for Speech');
    assert.equal(manifest.short_name, 'IRIS');
    assert.match(manifest.description, /offline-first/i);
    assert.match(manifest.description, /predictive AAC/i);
    assert.match(manifest.description, /speech recovery/i);

    const settingsModal = html.slice(html.indexOf('id="modal-settings"'), html.indexOf('id="modal-quick-people"'));
    assert.match(
      settingsModal,
      /class="settings-about"[^>]*>IRIS — Intuitive Recovery Interface for Speech\. Built in the Neuro ICU for Iris \(originally Momma’s Voice\)\. Source-available, currently free during beta\./
    );

    assert.ok(app.includes("const STORAGE_KEY = 'momma-voice-state-v2';"));
    assert.match(html, /<option value="momma">Momma<\/option>/);
    assert.match(langs, /momma:\s*'Momma'/);
  });

  it('puts searchVocabulary word options in the side strip and keeps the scroll arrows', () => {
    assert.doesNotMatch(html, /id="search-letter-groups"|id="search-letters"|letter-group-btn|A–I|J–R|S–Z/);
    assert.match(html, /id="search-word-options"/);
    assert.match(html, /class="search-word-strip"/);
    assert.match(html, /id="btn-letters-prev"/);
    assert.match(html, /id="btn-letters-next"/);
    assert.doesNotMatch(html, /id="btn-search-back"/);
    assert.match(html, /id="btn-native-keyboard"/);
    assert.match(html, /id="btn-search-close"/);
    assert.match(app, /function renderSearchWordOptions\(/);
    assert.match(app, /className = 'search-word-option'/);
    assert.doesNotMatch(app, /function scrollLetterStripTo|search-letter-btn|elSearchLetterGroups/);
    assert.match(css, /\.preview-opt-btn,\s*\.search-word-option \{/);
    assert.doesNotMatch(css, /\.search-letter-groups|\.letter-group-btn|\.search-letter-btn/);
    assert.ok(css.includes('min-width: 56px;'));
  });

  it('removes the letter-pane backspace and keeps Done, keyboard toggle, and >=48px tap targets', () => {
    assert.doesNotMatch(html, /id="btn-search-back"/);
    assert.doesNotMatch(app, /elBtnSearchBack|btn-search-back/);
    assert.doesNotMatch(css, /btn-search-back/);
    assert.match(html, /id="btn-native-keyboard"/);
    assert.match(html, /id="btn-search-close"/);
    assert.match(app, /elBtnSearchClose\?\.addEventListener\('click',[\s\S]*?setSearchOpen\(false, false\)/);
    assert.match(app, /elBtnNativeKeyboard\?\.addEventListener\('click',[\s\S]*?nativeKeyboardOn = !nativeKeyboardOn[\s\S]*?syncInlineInputMode\(\)/);

    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = [...withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .map(([, selector, body]) => ({ selector: selector.trim(), body }));
    const relevant = rules.filter(({ selector }) =>
      selector.includes('.search-ctrl-btn') || selector.includes('.btn-undo') || selector.includes('#btn-undo')
    );
    assert.ok(relevant.some(r => r.selector.includes('.search-ctrl-btn')), 'Expected .search-ctrl-btn rules');
    assert.ok(relevant.some(r => r.selector.includes('#btn-undo')), 'Expected #btn-undo rules');

    for (const { selector, body } of relevant) {
      for (const [, property, value] of body.matchAll(/(min-height|min-width)\s*:\s*([0-9.]+)px/g)) {
        assert.ok(Number(value) >= 48, `${selector} ${property} must be >= 48px, got ${value}px`);
      }
    }

    const minValues = (predicate, property) => relevant
      .filter(predicate)
      .flatMap(r => [...r.body.matchAll(new RegExp(`${property}\\s*:\\s*([0-9.]+)px`, 'g'))].map(m => Number(m[1])));
    const isSearch = r => r.selector.includes('.search-ctrl-btn');
    const isUndo = r => r.selector.includes('#btn-undo') || r.selector.includes('.btn-undo');
    assert.ok(minValues(isSearch, 'min-height').length > 0 && minValues(isSearch, 'min-width').length > 0, 'Expected min-height/min-width on .search-ctrl-btn');
    assert.ok(minValues(isUndo, 'min-height').length > 0 && minValues(isUndo, 'min-width').length > 0, 'Expected min-height/min-width on #btn-undo/.btn-undo');
  });

  it('wires select/deselect word highlight preview bar with Add, Hone, Deselect, and next-choice options', () => {
    assert.match(html, /id="btn-preview-mode"/);
    assert.match(html, /id="word-preview-bar"/);
    assert.match(html, /id="btn-preview-add"/);
    assert.match(html, /id="btn-preview-hone"/);
    assert.match(html, /id="btn-preview-clear"/);
    assert.match(html, /id="word-preview-options"/);
    assert.match(app, /function handleTilePress/);
    assert.match(app, /function renderWordPreview/);
    assert.ok(app.includes("if (item.role === 'urgent') return false;"));
  });

  it('preserves v1.2 #btn-fullscreen and #btn-back-topics and puts #btn-preview-mode where Find was', () => {
    assert.doesNotMatch(html, /id="btn-search"|id="lbl-find"/);
    assert.match(html, /<div class="top-actions">\s*<button type="button" class="icon-btn" id="btn-preview-mode"/);
    assert.equal(html.match(/id="btn-preview-mode"/g).length, 1);
    assert.match(html, /id="btn-fullscreen"/);
    assert.match(html, /id="btn-preview-mode"/);
    assert.match(html, /id="btn-back-topics"/);
    assert.ok(app.includes('split(/\\s+/)'), 'PREDICTION_SEARCH_WORDS must split on whitespace /\\s+/, not /s+/');
    assert.doesNotMatch(app, /split\(\/s\+\/\)/);
    assert.match(app, /const isTopicsHub = !isSearching && activeTab === 'topics';/);
    assert.doesNotMatch(app, /const isTopicsHub = !searchOpen && activeTab === 'topics';/);
    assert.match(
      app,
      /function renderWordPreview\(\)[\s\S]*?isFilterActive\(\)[\s\S]*?const isTopicsHub = !isSearching && activeTab === 'topics';/
    );
    assert.match(app, /if \(isSearching && elBtnBackTopics\) \{\s*elBtnBackTopics\.hidden = true;/);
  });
});

describe('Momma Voice v1.1.4 Responsive 1-to-10 Columns (Phone, Fold & Tablet)', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

  it('exposes Auto and 1 through 10 column options in #grid-cols-select', () => {
    assert.match(html, /id="grid-cols-select"/);
    assert.match(html, /<option value="auto">/);
    for (let c = 1; c <= 10; c++) {
      assert.match(html, new RegExp(`<option value="${c}">`));
    }
    assert.match(html, /id="grid-cols-note"/);
  });

  it('implements viewport-aware clamping for phone, Fold, and tablet plus density CSS tiers', () => {
    assert.ok(app.includes('function normalizeColsPref'));
    assert.ok(app.includes('function getViewportMaxCols'));
    assert.ok(app.includes('function getColsTier'));
    assert.ok(app.includes("window.addEventListener('resize'"));
    assert.ok(css.includes('data-cols-tier="xl"'));
    assert.ok(css.includes('data-cols-tier="md"'));
    assert.ok(css.includes('data-cols-tier="dense"'));
  });
});

describe('Momma Voice v1.1.5 Core Spoken English Dictionary Coverage', () => {
  it('finds make/makes/making when searching Mak and covers core everyday English verbs', () => {
    const mak = searchVocabulary('Mak', { peopleList: ['Dad', 'Brett'], limit: 24 });
    const texts = mak.map(r => r.text.toLowerCase());
    assert.ok(texts.includes('make'), 'Expected "make" when searching "Mak"');
    assert.ok(texts.includes('making'), 'Expected "making" when searching "Mak"');
    assert.ok(texts.includes('makes'), 'Expected "makes" when searching "Mak"');
    assert.ok(COMMON_WORDS.length >= 2000, `Expected >= 2000 everyday words, got ${COMMON_WORDS.length}`);
    for (const [q, expected] of [
      ['Mak', 'make'],
      ['Tak', 'take'],
      ['Giv', 'give'],
      ['Sen', 'send'],
      ['Buy', 'buy'],
      ['Wri', 'write'],
      ['Thi', 'think'],
      ['Kno', 'know'],
      ['Bri', 'bring'],
      ['Re', 'Rebecca'],
    ]) {
      const res = searchVocabulary(q, { peopleList: ['Dad', 'Brett'], limit: 48 }).map(r => r.text);
      assert.ok(res.includes(expected), `Expected "${expected}" when searching "${q}"`);
    }
  });
});

describe('Momma Voice v1.1.6 Default Scrolling Navigation & Topics Hub Preservation', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

  it('defaults navigationMode to scrolling while preserving explicit Paging choice', () => {
    assert.ok(app.includes("navigationMode: 'scrolling'"));
    assert.ok(app.includes("navigationMode: (parsed.navigationMode === 'paging' && parsed.navModeExplicit === true) ? 'paging' : 'scrolling'"));
    assert.ok(app.includes("const isPaging = prefs.navigationMode === 'paging';"));
    assert.ok(html.includes('<option value="scrolling">Scrolling (Default)</option>'));
  });

  it('scopes .tile-grid.is-scrolling and search/preview overrides with :not(.is-topics-hub)', () => {
    assert.match(css, /\.tile-grid\.is-scrolling:not\(\.is-topics-hub\)/);
    assert.doesNotMatch(css, /\.tile-grid\.is-scrolling\s*\{/);
    assert.match(css, /body\.is-searching \.tile-grid:not\(\.is-topics-hub\)/);
    assert.match(css, /body\.has-word-preview \.tile-grid:not\(\.is-topics-hub\)/);
    assert.match(css, /\.tile-grid\.is-topics-hub[\s\S]*?grid-template-rows:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  });
});

describe('1-tap instant add and streamlined phone A–Z chooser', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

  function extractSection(text, startMarker, endMarker) {
    const start = text.indexOf(startMarker);
    assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
    const end = text.indexOf(endMarker, start + startMarker.length);
    assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
    return text.slice(start, end);
  }

  function loadFilterHarness() {
    const src = extractSection(app, 'function syncSearchInputs()', 'function onSearchQueryInput(')
      + extractSection(app, 'function shouldHighlightBeforeAdd(item)', 'function handleTilePress(');
    const removed = [];
    const sandbox = {
      searchQuery: '',
      searchOpen: false,
      previewMode: false,
      elInlineLetterInput: { value: '' },
      elBtnInlineFilterClear: { hidden: true },
      document: {
        body: {
          classList: {
            remove(name) { removed.push(name); },
          },
        },
      },
    };
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox);
    return { sandbox, removed };
  }

  it('adds in 1 tap unless Preview is on, even while the A–Z chooser is open', () => {
    assert.ok(app.includes("if (item.role === 'urgent') return false;"));
    assert.match(app, /return Boolean\(previewMode\);/);
    assert.doesNotMatch(app, /return Boolean\(searchOpen \|\| previewMode\)/);

    const { sandbox } = loadFilterHarness();
    const word = { text: 'eat', role: 'next' };
    sandbox.searchOpen = true;
    sandbox.previewMode = false;
    assert.equal(sandbox.shouldHighlightBeforeAdd(word), false);
    sandbox.previewMode = true;
    assert.equal(sandbox.shouldHighlightBeforeAdd(word), true);
    assert.equal(sandbox.shouldHighlightBeforeAdd({ text: 'Help', role: 'urgent' }), false);
    assert.equal(sandbox.shouldHighlightBeforeAdd({ text: 'Zoe', insertText: 'Zoe' }), false);
    assert.equal(sandbox.shouldHighlightBeforeAdd(null), false);
  });

  it('keeps #inline-letter-input and the big letter buttons on the same searchQuery', () => {
    assert.match(app, /function syncSearchInputs\(\)/);
    assert.match(app, /getElementById\('inline-letter-input'\)/);
    assert.match(app, /getElementById\('btn-inline-filter-clear'\)/);
    assert.match(app, /elInlineLetterInput\.value = value/);

    const letterTap = extractSection(app, 'function createGridLetterButton(', 'function renderGridLetterAlphabet()');
    assert.match(letterTap, /onSearchQueryInput\(String\(searchQuery \|\| ''\) \+ ch\.toLowerCase\(\)\)/);
    assert.doesNotMatch(app, /elBtnSearchBack|btn-search-back/);
    const inlineInput = extractSection(app, "elInlineLetterInput?.addEventListener('input'", "elBtnInlineFilterClear?.addEventListener");
    assert.match(inlineInput, /onSearchQueryInput\(elInlineLetterInput\.value \|\| ''\)/);
    const closeTap = extractSection(app, "elBtnSearchClose?.addEventListener('click'", "document.getElementById('btn-keyboard')");
    assert.match(closeTap, /setSearchOpen\(false, false\)/);
    const keyboardToggle = extractSection(app, "elBtnNativeKeyboard?.addEventListener('click'", "elInlineLetterInput?.addEventListener('keydown'");
    assert.match(keyboardToggle, /nativeKeyboardOn = !nativeKeyboardOn/);
    assert.match(keyboardToggle, /syncInlineInputMode\(\)/);
    assert.match(keyboardToggle, /elInlineLetterInput\?\.blur\(\)/);
    assert.match(keyboardToggle, /elInlineLetterInput\?\.focus\(\)/);
    const setOpen = extractSection(app, 'function setSearchOpen(', 'elBtnLettersPrev?.addEventListener');
    assert.match(setOpen, /clearSearchQueryAndInputs\(\)/);
    assert.match(setOpen, /syncSearchInputs\(\)/);
    const hone = extractSection(app, "elBtnPreviewHone?.addEventListener('click'", "elBtnPreviewClear?.addEventListener");
    assert.match(hone, /searchQuery = chosenText/);
    assert.match(hone, /syncSearchInputs\(\)/);

    const { sandbox } = loadFilterHarness();
    sandbox.searchQuery = 'e';
    sandbox.elInlineLetterInput.value = 'stale';
    sandbox.syncSearchInputs();
    assert.equal(sandbox.elInlineLetterInput.value, 'e');
    assert.equal(sandbox.elBtnInlineFilterClear.hidden, false);

    sandbox.searchQuery = 'ma';
    sandbox.syncSearchInputs();
    assert.equal(sandbox.elInlineLetterInput.value, 'ma');

    sandbox.elInlineLetterInput.value = 're';
    sandbox.searchQuery = 're';
    sandbox.syncSearchInputs();
    assert.equal(sandbox.elInlineLetterInput.value, 're');
  });

  it('clears the letter input when a previewed word is confirmed', () => {
    const addHandler = extractSection(app, "elBtnPreviewAdd?.addEventListener('click'", "elBtnPreviewHone?.addEventListener");
    assert.match(addHandler, /clearSearchQueryAndInputs\(\)/);
    assert.match(app, /function clearSearchQueryAndInputs\(\)/);
    assert.match(app, /elBtnInlineFilterClear\.hidden = value\.trim\(\)\.length === 0/);

    const { sandbox, removed } = loadFilterHarness();
    sandbox.searchQuery = 'eat';
    sandbox.searchOpen = true;
    sandbox.elInlineLetterInput.value = 'eat';
    sandbox.elBtnInlineFilterClear.hidden = false;
    sandbox.clearSearchQueryAndInputs();
    assert.equal(sandbox.searchQuery, '');
    assert.equal(sandbox.elInlineLetterInput.value, '');
    assert.equal(sandbox.elBtnInlineFilterClear.hidden, true);
    assert.ok(removed.includes('is-filtering'));
  });

  it('keeps nav-strip unless the A–Z drawer is open', () => {
    assert.match(css, /body\.is-filtering:not\(\.is-searching\) \.nav-strip \{\s*display: flex;/);
    assert.match(css, /body\.is-searching \.nav-strip \{\s*display: none !important;/);
    assert.doesNotMatch(css, /@media \(max-height: 820px\)[\s\S]*body\.is-searching \.nav-strip/);
    assert.match(css, /body\.is-searching \.tile-grid:not\(\.is-topics-hub\)/);
    assert.match(css, /body\.has-word-preview \.tile-grid:not\(\.is-topics-hub\)/);
    assert.match(html, /id="btn-letters-prev"/);
    assert.match(html, /id="btn-letters-next"/);
    assert.doesNotMatch(html, /id="search-letter-groups"|data-group="A"|data-group="J"|data-group="S"/);

    const scroller = html.slice(html.indexOf('id="search-bar"'), html.indexOf('id="nav-strip"'));
    assert.doesNotMatch(scroller, /id="btn-search-back"/);
    assert.match(scroller, /id="btn-native-keyboard"/);
    assert.match(scroller, /id="btn-search-close"/);
    assert.match(scroller, /id="search-word-options"/);
    assert.doesNotMatch(scroller, /id="search-letters"|letter-group-btn/);
  });
});

describe('Stroke-friendly fuzzy matching (search-vocab.js)', () => {
  it('keeps fuzzy disabled for queries shorter than 3 characters', () => {
    const wtHits = searchVocabulary('wt', { limit: 72 }).map(x => x.text.toLowerCase());
    assert.ok(!wtHits.includes('water'), 'wt must not fuzzy-suggest water');

    const reHits = searchVocabulary('Re', { limit: 72 }).filter(x => !x.isCustomSearchInsert).map(x => x.text);
    assert.ok(reHits.includes('Rebecca'), 'Re should keep prefix match Rebecca');
    for (const label of reHits) {
      const lower = label.toLowerCase();
      assert.ok(
        lower.startsWith('re') || lower.includes('re'),
        `Re must not gain fuzzy-only hit "${label}"`
      );
    }
  });

  it('returns raw prefix hits before any non-prefix fuzzy hit for wat and Mak', () => {
    for (const q of ['wat', 'Mak']) {
      for (const limit of [24, 72]) {
        const res = searchVocabulary(q, { limit });
        const ql = q.toLowerCase();
        let sawNonPrefix = false;
        for (const item of res) {
          if (item.isCustomSearchInsert) continue;
          const isPrefix = item.text.toLowerCase().startsWith(ql);
          if (!isPrefix) {
            sawNonPrefix = true;
          } else {
            assert.equal(sawNonPrefix, false, `Prefix hit "${item.text}" appeared after a non-prefix hit for "${q}" (limit ${limit})`);
          }
        }
        assert.ok(res.some(item => !item.isCustomSearchInsert && item.text.toLowerCase().startsWith(ql)), `Expected prefix hits for "${q}"`);
      }
    }
  });

  it('handles double-tap collapse, insertion, deletion, substitution, and transposition while preserving Use fallback', () => {
    const cases = [
      ['considdered', 'considered'],
      ['watte', 'water'],
      ['docter', 'doctor'],
      ['wtaer', 'water'],
      ['rebbeca', 'Rebecca'],
      ['medcine', 'medicine'],
      ['hhel', 'help'],
    ];

    assert.ok(COMMON_WORDS.includes('considered'), 'COMMON_WORDS should include "considered"');
    assert.equal(COMMON_WORDS[COMMON_WORDS.indexOf('consider') + 1], 'considered', '"considered" should immediately follow "consider"');

    for (const [typed, expected] of cases) {
      const defHits = searchVocabulary(typed);
      const wideHits = searchVocabulary(typed, { limit: 72 });
      assert.ok(
        defHits.some(item => item.text === expected),
        `Default limit 24 for "${typed}" should include "${expected}", got: ${defHits.map(x => x.text).join(', ')}`
      );
      assert.ok(
        wideHits.some(item => item.text === expected),
        `Limit 72 for "${typed}" should include "${expected}", got: ${wideHits.map(x => x.text).join(', ')}`
      );
      const useDef = defHits.find(item => item.isCustomSearchInsert);
      const useWide = wideHits.find(item => item.isCustomSearchInsert);
      assert.ok(useDef && useDef.insertText === typed, `Default limit 24 for "${typed}" must include Use tile with insertText "${typed}"`);
      assert.ok(useWide && useWide.insertText === typed, `Limit 72 for "${typed}" must include Use tile with insertText "${typed}"`);
    }
  });

  it('applies prefix > preferredTexts > urgent/core > personal People > default order inside the fuzzy bucket', () => {
    const res = searchVocabulary('qqxb', {
      extraWords: ['qqxbapple', 'Qqxz', 'Qqxc'],
      preferredTexts: ['Qqxz'],
      customBoardWords: { home: [{ text: 'Qqxa', role: 'urgent' }] },
      peopleList: ['Qqxm'],
      limit: 24,
    }).map(x => x.text);

    const expectedOrder = ['qqxbapple', 'Qqxz', 'Qqxa', 'Qqxm', 'Qqxc'];
    let prevIdx = -1;
    for (const word of expectedOrder) {
      const idx = res.indexOf(word);
      assert.notEqual(idx, -1, `Expected "${word}" in results: ${res.join(', ')}`);
      assert.ok(idx > prevIdx, `Expected "${word}" after previous item in ${expectedOrder.join(' < ')}; got: ${res.join(', ')}`);
      prevIdx = idx;
    }
  });

  it('skips English tier >= 3 fuzzy guesses for non-English lang while still fuzzy-matching people, custom words, and board items', () => {
    const esHits = searchVocabulary('watte', { lang: 'es', limit: 72 });
    assert.ok(!esHits.some(x => x.text.toLowerCase() === 'water'), 'lang "es" must not fuzzy-suggest English "water"');
    assert.ok(esHits.some(x => x.isCustomSearchInsert && x.insertText === 'watte'));

    const esDynamic = searchVocabulary('rebbeca', {
      lang: 'es',
      peopleList: ['Rebecca'],
      customBoardWords: { home: [{ text: 'rebbekah', role: 'need' }] },
      boards: { home: { items: [{ text: 'rebeca', role: 'next' }] } },
      limit: 24,
    }).map(x => x.text);
    assert.ok(esDynamic.includes('Rebecca'), 'Non-English lang should still fuzzy-match People');
    assert.ok(esDynamic.includes('rebbekah'), 'Non-English lang should still fuzzy-match custom words');
    assert.ok(esDynamic.includes('rebeca'), 'Non-English lang should still fuzzy-match board items');
  });

  it('safely falls back for non-Latin scripts without throwing or returning English guesses', () => {
    for (const query of ['医生', 'طبيب', 'բարև']) {
      const res = searchVocabulary(query, { limit: 24 });
      assert.ok(res.some(x => x.text === `Use "${query}"` && x.insertText === query), `Expected Use "${query}" fallback`);
      assert.ok(!res.some(x => !x.isCustomSearchInsert), `Non-Latin query "${query}" must not return English fuzzy guesses`);
    }
  });

  it('stays under 5ms mean per call across 5000+ words and names', () => {
    const total = COMMON_WORDS.length + COMMON_FIRST_NAMES.length;
    assert.ok(total >= 5000, `Expected >= 5000 words+names, got ${total}`);

    for (const query of ['watte', 'considdered']) {
      searchVocabulary(query, { limit: 72 }); // warmup
      const start = performance.now();
      for (let i = 0; i < 20; i++) {
        searchVocabulary(query, { limit: 72 });
      }
      const meanMs = (performance.now() - start) / 20;
      assert.ok(meanMs < 5, `Expected mean < 5ms for "${query}", got ${meanMs.toFixed(3)}ms`);
    }
  });
});

describe('Letter-mode predictive word chip ranking (rankLetterWordChips)', () => {
  it('returns [] when the query is empty or whitespace-only', () => {
    assert.deepEqual(rankLetterWordChips(''), []);
    assert.deepEqual(rankLetterWordChips('   '), []);
    assert.deepEqual(rankLetterWordChips(null, { preferredTexts: ['water'] }), []);
    assert.deepEqual(rankLetterWordChips(undefined, { preferredTexts: ['water'] }), []);
  });

  it('(a) ranks predicted words like "water" ahead of unpredicted prefix matches for "w" after ["I", "want"]', () => {
    const preferredTexts = getLocalizedPredictions(['I', 'want']).map(t => t.text);
    assert.ok(preferredTexts.includes('water'), 'Expected "water" in predictions after ["I", "want"]');

    const chips = rankLetterWordChips('w', { preferredTexts, limit: 24 });
    const texts = chips.map(c => c.text);
    assert.equal(texts[0], 'water', `Expected "water" first for "w" after ["I", "want"], got: ${texts.slice(0, 8).join(', ')}`);
    const unpredictedIdx = texts.findIndex(t => !preferredTexts.some(p => normalizeKey(p) === normalizeKey(t)));
    if (unpredictedIdx !== -1) {
      assert.ok(texts.indexOf('water') < unpredictedIdx, '"water" must rank ahead of unpredicted prefix matches');
    }

    // Multiple predicted words inside the same tier stay in prediction order.
    const multi = rankLetterWordChips('w', {
      preferredTexts: ['window', 'water', 'walk'],
      limit: 24,
    }).map(c => c.text);
    assert.deepEqual(multi.slice(0, 3), ['window', 'water', 'walk']);
  });

  it('(b) keeps an exact match ahead of a predicted substring match', () => {
    const chips = rankLetterWordChips('ice', {
      preferredTexts: ['juice', 'rice', 'ice cream'],
      limit: 24,
    });
    const texts = chips.map(c => c.text);
    assert.equal(texts[0], 'ice', `Expected exact match "ice" first, got: ${texts.slice(0, 8).join(', ')}`);
    const iceCreamIdx = texts.indexOf('ice cream');
    const juiceIdx = texts.indexOf('juice');
    const riceIdx = texts.indexOf('rice');
    assert.ok(iceCreamIdx !== -1 && juiceIdx !== -1 && riceIdx !== -1);
    assert.ok(0 < iceCreamIdx, 'Exact match must beat prefix match');
    assert.ok(iceCreamIdx < juiceIdx && iceCreamIdx < riceIdx, 'Prefix match must beat substring matches');
    assert.ok(juiceIdx < riceIdx, 'Substring matches should follow preferredTexts order');
  });

  it('(c) updates the ranking cleanly from "w" to "wa"', () => {
    const preferredTexts = ['window', 'warm', 'water', 'work'];
    const wTexts = rankLetterWordChips('w', { preferredTexts, limit: 24 }).map(c => c.text);
    const waTexts = rankLetterWordChips('wa', { preferredTexts, limit: 24 }).map(c => c.text);

    assert.notDeepEqual(waTexts, wTexts, 'Ranking should change from "w" to "wa"');
    assert.equal(wTexts[0], 'window');
    assert.equal(wTexts[1], 'warm');
    assert.equal(wTexts[2], 'water');
    assert.equal(wTexts[3], 'work');

    assert.equal(waTexts[0], 'warm');
    assert.equal(waTexts[1], 'water');
    assert.ok(!waTexts.includes('window'), '"window" should drop out for "wa"');
    assert.ok(!waTexts.includes('work'), '"work" should drop out for "wa"');
  });

  it('deduplicates by normalizeKey and preserves Use "<typed>" custom insert within limit', () => {
    const deduped = rankLetterWordChips('wa', {
      preferredTexts: ['Water', 'water'],
      peopleList: ['Water'],
      customBoardWords: { home: [{ text: 'water', role: 'need' }] },
      extraWords: ['  WATER  '],
      limit: 24,
    });
    const keys = deduped.map(c => normalizeKey(c.text));
    assert.equal(keys.length, new Set(keys).size, 'Expected no duplicate normalized keys');
    assert.equal(keys[0], 'water');

    const custom = deduped.find(c => c.isCustomSearchInsert);
    assert.ok(custom, 'Expected Use "wa" custom insert chip to remain reachable');
    assert.equal(custom.insertText, 'wa');
    assert.ok(deduped.length <= 24, 'Expected result length <= limit');
  });
});
