import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  VISUAL_VIEWPORTS,
  SCROLL_FIT_VIEWPORTS,
  SCROLL_FIT_MAX_BOTTOM_GAP_PX,
  SCROLL_FIT_MIN_ROW_HEIGHT_PX,
  SAFE_AREA_VIEWPORTS,
  runScrollFitAudit,
  runSafeAreaAudit,
  scrollFitLetterErrors,
} from '../scripts/audit-chains.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const stylesCss = fs.readFileSync(path.join(rootDir, 'styles.css'), 'utf8');
const appJs = fs.readFileSync(path.join(rootDir, 'app.js'), 'utf8');

function extractSection(text, startMarker, endMarker) {
  const start = text.indexOf(startMarker);
  assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
  const end = endMarker ? text.indexOf(endMarker, start + startMarker.length) : text.length;
  assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
  return text.slice(start, end);
}

function createFakeGrid({ clientHeight = 0, childCount = 0, gap = 12, paddingTop = 0 } = {}) {
  const props = new Map();
  const dataset = {};
  const attrs = new Map();
  let setCalls = 0;

  return {
    clientHeight,
    children: { length: childCount },
    childElementCount: childCount,
    dataset,
    _props: props,
    _gap: gap,
    _paddingTop: paddingTop,
    _getSetCalls() { return setCalls; },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === 'data-scroll-fit') dataset.scrollFit = String(v);
    },
    getAttribute(k) {
      if (k === 'data-scroll-fit') return dataset.scrollFit ?? null;
      return attrs.get(k) ?? null;
    },
    removeAttribute(k) {
      attrs.delete(k);
      if (k === 'data-scroll-fit') delete dataset.scrollFit;
    },
    style: {
      setProperty(k, v) {
        setCalls += 1;
        props.set(k, String(v));
      },
      getPropertyValue(k) {
        return props.get(k) ?? '';
      },
      removeProperty(k) {
        props.delete(k);
      },
    },
  };
}

function loadScrollingHarness({
  width = 1366,
  height = 768,
  navigationMode = 'scrolling',
  cols = 'auto',
  activeTab = 'starters',
  searchOpen = false,
  selectedPreviewItem = null,
  clientHeight = 0,
  childCount = 24,
  gap,
  paddingTop = 0,
  safeTop = 0,
  safeBottom = 0,
  safeTopMin = 10,
  safeBottomMin = 12,
} = {}) {
  const colsSrc = extractSection(
    appJs,
    'function normalizeColsPref(value)',
    'function updateGridColsNote()'
  );
  const metricsSrc = extractSection(
    appJs,
    '// ── Viewport-Fitting Scrolling Metrics (Tablet/Laptop/Desktop > 720px) ──',
    'function resetToFirstPage()'
  );

  const grid = createFakeGrid({ clientHeight, childCount, gap, paddingTop });
  const rootVars = {
    '--safe-top': `${safeTop}px`,
    '--safe-bottom': `${safeBottom}px`,
    '--safe-top-min': `${safeTopMin}px`,
    '--safe-bottom-min': `${safeBottomMin}px`,
  };
  const fakeDoc = { documentElement: {} };
  const win = {
    innerWidth: width,
    innerHeight: height,
    getComputedStyle(el) {
      if (el === fakeDoc.documentElement) {
        return {
          getPropertyValue(name) {
            return rootVars[name] ?? '';
          },
        };
      }
      const activeGap = el._gap !== undefined ? el._gap : 12;
      return {
        rowGap: `${activeGap}px`,
        gap: `${activeGap}px`,
        paddingTop: `${el._paddingTop || 0}px`,
      };
    },
  };

  const sandbox = {
    window: win,
    document: fakeDoc,
    elGrid: grid,
    prefs: { navigationMode, cols },
    activeTab,
    searchOpen,
    selectedPreviewItem,
    Number,
    Math,
    Boolean,
    String,
    parseFloat,
  };
  vm.createContext(sandbox);
  vm.runInContext(colsSrc + '\n' + metricsSrc, sandbox);

  return {
    grid,
    sandbox,
    rootVars,
    updateScrollingGridMetrics: (count) => sandbox.updateScrollingGridMetrics(count),
    setViewport(w, h, nextClientHeight) {
      win.innerWidth = w;
      win.innerHeight = h;
      if (nextClientHeight !== undefined) grid.clientHeight = nextClientHeight;
    },
    setState(patch = {}) {
      if ('activeTab' in patch) sandbox.activeTab = patch.activeTab;
      if ('searchOpen' in patch) sandbox.searchOpen = patch.searchOpen;
      if ('selectedPreviewItem' in patch) sandbox.selectedPreviewItem = patch.selectedPreviewItem;
      if ('navigationMode' in patch) sandbox.prefs.navigationMode = patch.navigationMode;
      if ('cols' in patch) sandbox.prefs.cols = patch.cols;
      if ('clientHeight' in patch) grid.clientHeight = patch.clientHeight;
      if ('childCount' in patch) {
        grid.children.length = patch.childCount;
        grid.childElementCount = patch.childCount;
      }
      if ('gap' in patch) grid._gap = patch.gap;
    },
  };
}

describe('styles.css viewport-fitting scrolling rules', () => {
  it('defines stretch and scroll data-scroll-fit rules scoped away from Topics hub', () => {
    assert.match(
      stylesCss,
      /\.tile-grid\.is-scrolling:not\(\.is-topics-hub\)\[data-scroll-fit="stretch"\][\s\S]*?grid-template-rows:\s*repeat\(var\(--scroll-rows,\s*3\),\s*minmax\(0,\s*1fr\)\)\s*!important;[\s\S]*?align-content:\s*stretch;/
    );
    assert.match(
      stylesCss,
      /\.tile-grid\.is-scrolling:not\(\.is-topics-hub\)\[data-scroll-fit="scroll"\][\s\S]*?grid-template-rows:\s*none\s*!important;[\s\S]*?grid-auto-rows:\s*minmax\(var\(--scroll-row-height,\s*120px\),\s*auto\);[\s\S]*?align-content:\s*start;/
    );
    assert.doesNotMatch(stylesCss, /grid-auto-rows:\s*minmax\(82px,\s*auto\)/);
  });

  it('keeps phone (@media max-width: 720px) scrolling ergonomics at minmax(74px, auto) with align-content: start', () => {
    assert.match(
      stylesCss,
      /@media\s*\(max-width:\s*720px\)\s*\{\s*\.tile-grid\.is-scrolling:not\(\.is-topics-hub\)\s*\{[\s\S]*?grid-auto-rows:\s*minmax\(74px,\s*auto\);[\s\S]*?align-content:\s*start;/
    );
  });

  it('preserves Topics hub 3x2 desktop / 2x3 mobile rules untouched', () => {
    assert.match(
      stylesCss,
      /\.tile-grid\.is-topics-hub[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);[\s\S]*?grid-template-rows:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/
    );
    assert.match(
      stylesCss,
      /@media\s*\(max-width:\s*720px\)[\s\S]*?\.tile-grid\.is-topics-hub[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);[\s\S]*?grid-template-rows:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/
    );
  });
});

describe('app.js scrolling viewport-fit wiring contract', () => {
  it('calls updateScrollingGridMetrics from renderTiles, resize, orientationchange, fullscreenchange, and ResizeObserver', () => {
    assert.match(appJs, /function updateScrollingGridMetrics\(itemCount\)/);
    assert.match(appJs, /updateScrollingGridMetrics\(0\)/);
    assert.match(appJs, /updateScrollingGridMetrics\(visibleItems\.length\)/);
    assert.match(appJs, /window\.addEventListener\('resize',\s*onViewportChange\)/);
    assert.match(appJs, /window\.addEventListener\('orientationchange',\s*onViewportChange\)/);
    assert.match(appJs, /document\.addEventListener\('fullscreenchange',\s*onFullscreenLayoutChange\)/);
    assert.match(appJs, /document\.addEventListener\('webkitfullscreenchange',\s*onFullscreenLayoutChange\)/);
    assert.match(appJs, /typeof ResizeObserver === 'function' && elGrid/);
    assert.match(appJs, /gridResizeObserver\.observe\(elGrid\)/);
  });
});

describe('updateScrollingGridMetrics behavioral matrix across viewports', () => {
  it('1366x768 laptop: stretches 12-tile boards to fill grid and keeps >=110px rows for 24-tile & 72-result Search', () => {
    const h = loadScrollingHarness({ width: 1366, height: 768, clientHeight: 524, childCount: 12, activeTab: 'urgent' });
    const urgent = h.updateScrollingGridMetrics(12);
    assert.equal(urgent.fit, 'stretch');
    assert.equal(urgent.rows, 3);
    assert.ok(urgent.rowHeight >= 160, `Expected >=160px on 1366x768 Urgent, got ${urgent.rowHeight}`);
    assert.equal(h.grid.dataset.scrollFit, 'stretch');
    assert.equal(h.grid.style.getPropertyValue('--scroll-rows'), '3');

    h.setState({ activeTab: 'starters', childCount: 24 });
    const home = h.updateScrollingGridMetrics(24);
    assert.equal(home.fit, 'scroll');
    assert.equal(home.rows, 6);
    assert.ok(home.rowHeight >= 115 && home.rowHeight <= 148, `Unexpected Home rowHeight: ${home.rowHeight}`);
    assert.equal(h.grid.dataset.scrollFit, 'scroll');
    assert.equal(h.grid.style.getPropertyValue('--scroll-row-height'), `${home.rowHeight}px`);

    // 72-result Search uses auto 4 cols on starters (18 rows) and caps dense prefs at 6 cols on >900px
    h.setState({ searchOpen: true, clientHeight: 388, childCount: 72 });
    const search = h.updateScrollingGridMetrics(72);
    assert.equal(search.fit, 'scroll');
    assert.equal(search.cols, 4);
    assert.equal(search.rows, 18);
    assert.ok(search.rowHeight >= 110, `Expected >=110px on 1366x768 Search, got ${search.rowHeight}`);

    h.setState({ cols: 8 });
    const searchCapped = h.updateScrollingGridMetrics(72);
    assert.equal(searchCapped.fit, 'scroll');
    assert.equal(searchCapped.cols, 6);
    assert.equal(searchCapped.rows, 12);
    assert.ok(searchCapped.rowHeight >= 110, `Expected >=110px on 1366x768 capped 6-col Search, got ${searchCapped.rowHeight}`);
  });

  it('1440x900 desktop: stretches 24 tiles in 5 cols (5 rows) and keeps generous scrolling for 6+ rows & 72-result Search', () => {
    const h = loadScrollingHarness({ width: 1440, height: 900, clientHeight: 656, cols: 5, activeTab: 'starters' });
    const fiveCol = h.updateScrollingGridMetrics(24);
    assert.equal(fiveCol.fit, 'stretch');
    assert.equal(fiveCol.rows, 5);
    assert.ok(fiveCol.rowHeight >= 118, `Expected >=118px stretched 5-row height, got ${fiveCol.rowHeight}`);
    assert.equal(h.grid.dataset.scrollFit, 'stretch');

    // Auto 4 cols (6 rows) scrolls smoothly with 5 full rows filling the viewport
    h.setState({ cols: 'auto', childCount: 24 });
    const home = h.updateScrollingGridMetrics(24);
    assert.equal(home.fit, 'scroll');
    assert.equal(home.visibleFitRows, 5);
    assert.ok(home.rowHeight >= 118, `Expected >=118px on 1440x900 Home, got ${home.rowHeight}`);

    // Urgent 12 tiles stretches generously
    h.setState({ activeTab: 'urgent', childCount: 12 });
    const urgent = h.updateScrollingGridMetrics(12);
    assert.equal(urgent.fit, 'stretch');
    assert.ok(urgent.rowHeight >= 200, `Expected >=200px on 1440x900 Urgent, got ${urgent.rowHeight}`);

    // 72-result Search keeps generous >=110px rows
    h.setState({ searchOpen: true, clientHeight: 452, childCount: 72 });
    const search = h.updateScrollingGridMetrics(72);
    assert.equal(search.fit, 'scroll');
    assert.ok(search.rowHeight >= 110, `Expected >=110px on 1440x900 Search, got ${search.rowHeight}`);
  });

  it('1280x720 laptop: stretches 3-row boards and keeps >=110px rows on Home & 72-result Search', () => {
    const h = loadScrollingHarness({ width: 1280, height: 720, clientHeight: 476, activeTab: 'urgent' });
    const urgent = h.updateScrollingGridMetrics(12);
    assert.equal(urgent.fit, 'stretch');
    assert.ok(urgent.rowHeight >= 140, `Expected >=140px on 1280x720 Urgent, got ${urgent.rowHeight}`);

    h.setState({ activeTab: 'starters', childCount: 24 });
    const home = h.updateScrollingGridMetrics(24);
    assert.equal(home.fit, 'scroll');
    assert.ok(home.rowHeight >= 110 && home.rowHeight <= 148);

    h.setState({ searchOpen: true, clientHeight: 340, childCount: 72 });
    const search = h.updateScrollingGridMetrics(72);
    assert.equal(search.fit, 'scroll');
    assert.ok(search.rowHeight >= 110);
  });

  it('1180x820 iPad & 768x820 Z Fold unfolded: stretches 3-row boards and keeps >=110px rows in overflow & Search', () => {
    for (const [w, hVal, searchCap] of [[1180, 820, 6], [768, 820, 4]]) {
      const h = loadScrollingHarness({ width: w, height: hVal, clientHeight: 576, activeTab: 'urgent' });
      const urgent = h.updateScrollingGridMetrics(12);
      assert.equal(urgent.fit, 'stretch', `${w}x${hVal} Urgent should stretch`);
      assert.ok(urgent.rowHeight >= 175, `${w}x${hVal} Urgent rowHeight too small: ${urgent.rowHeight}`);

      h.setState({ activeTab: 'starters', childCount: 24 });
      const home = h.updateScrollingGridMetrics(24);
      assert.equal(home.fit, 'scroll');
      assert.ok(home.rowHeight >= 120, `${w}x${hVal} Home rowHeight too small: ${home.rowHeight}`);

      h.setState({ searchOpen: true, cols: 8, clientHeight: 440, childCount: 72 });
      const search = h.updateScrollingGridMetrics(72);
      assert.equal(search.fit, 'scroll');
      assert.equal(search.cols, searchCap);
      assert.ok(search.rowHeight >= 110, `${w}x${hVal} Search rowHeight too small: ${search.rowHeight}`);
    }
  });

  it('390x690 phone: leaves scrolling attributes untouched and clears stale desktop values on resize', () => {
    const h = loadScrollingHarness({ width: 1366, height: 768, clientHeight: 524, activeTab: 'urgent' });
    h.updateScrollingGridMetrics(12);
    assert.equal(h.grid.dataset.scrollFit, 'stretch');

    // Resize down to phone
    h.setViewport(390, 690, 468);
    const phone = h.updateScrollingGridMetrics(12);
    assert.equal(phone.mode, 'default');
    assert.equal(phone.fit, null);
    assert.equal(h.grid.dataset.scrollFit, undefined);
    assert.equal(h.grid.style.getPropertyValue('--scroll-rows'), '');
    assert.equal(h.grid.style.getPropertyValue('--scroll-row-height'), '');
  });

  it('short landscape phone viewports (667x375, 844x390, 932x430): clears stale desktop metrics and restores on rotate/resize back', () => {
    for (const [lw, lh, lClientH] of [
      [667, 375, 220],
      [844, 390, 235],
      [932, 430, 275],
    ]) {
      const h = loadScrollingHarness({ width: 1366, height: 768, clientHeight: 524, activeTab: 'urgent' });
      const initial = h.updateScrollingGridMetrics(12);
      assert.equal(initial.mode, 'scrolling');
      assert.equal(initial.fit, 'stretch');
      assert.equal(h.grid.dataset.scrollFit, 'stretch');
      assert.equal(h.grid.style.getPropertyValue('--scroll-rows'), '3');
      assert.notEqual(h.grid.style.getPropertyValue('--scroll-row-height'), '');

      // Rotate/resize into short landscape phone viewport
      h.setViewport(lw, lh, lClientH);
      const landscape = h.updateScrollingGridMetrics(12);
      assert.equal(landscape.mode, 'default', `${lw}x${lh} should return default mode`);
      assert.equal(landscape.fit, null, `${lw}x${lh} should return null fit`);
      assert.equal(h.grid.dataset.scrollFit, undefined, `${lw}x${lh} should clear data-scroll-fit`);
      assert.equal(h.grid.style.getPropertyValue('--scroll-rows'), '', `${lw}x${lh} should clear --scroll-rows`);
      assert.equal(h.grid.style.getPropertyValue('--scroll-row-height'), '', `${lw}x${lh} should clear --scroll-row-height`);

      // Also verify scroll-mode boards (24 tiles) stay cleared in short landscape
      h.setState({ activeTab: 'starters', childCount: 24 });
      const landscapeStarters = h.updateScrollingGridMetrics(24);
      assert.equal(landscapeStarters.mode, 'default');
      assert.equal(landscapeStarters.fit, null);
      assert.equal(h.grid.dataset.scrollFit, undefined);
      assert.equal(h.grid.style.getPropertyValue('--scroll-rows'), '');
      assert.equal(h.grid.style.getPropertyValue('--scroll-row-height'), '');

      // Rotate/resize back to larger viewports and verify stretch & scroll metrics are restored
      for (const [rw, rh, rClientH] of [
        [1366, 768, 524],
        [1180, 820, 576],
        [768, 820, 576],
      ]) {
        h.setViewport(rw, rh, rClientH);
        h.setState({ activeTab: 'urgent', childCount: 12 });
        const restoredStretch = h.updateScrollingGridMetrics(12);
        assert.equal(restoredStretch.mode, 'scrolling', `${lw}x${lh} -> ${rw}x${rh} Urgent should restore scrolling mode`);
        assert.equal(restoredStretch.fit, 'stretch', `${lw}x${lh} -> ${rw}x${rh} Urgent should restore stretch fit`);
        assert.equal(h.grid.dataset.scrollFit, 'stretch');
        assert.equal(h.grid.style.getPropertyValue('--scroll-rows'), '3');
        assert.ok(restoredStretch.rowHeight >= 160, `${lw}x${lh} -> ${rw}x${rh} Urgent rowHeight too small: ${restoredStretch.rowHeight}`);

        h.setState({ activeTab: 'starters', childCount: 24 });
        const restoredScroll = h.updateScrollingGridMetrics(24);
        assert.equal(restoredScroll.mode, 'scrolling', `${lw}x${lh} -> ${rw}x${rh} Starters should restore scrolling mode`);
        assert.equal(restoredScroll.fit, 'scroll', `${lw}x${lh} -> ${rw}x${rh} Starters should restore scroll fit`);
        assert.equal(h.grid.dataset.scrollFit, 'scroll');
        assert.equal(h.grid.style.getPropertyValue('--scroll-rows'), '6');
        assert.equal(h.grid.style.getPropertyValue('--scroll-row-height'), `${restoredScroll.rowHeight}px`);

        // Clear back down through the landscape viewport before testing next restore target
        h.setViewport(lw, lh, lClientH);
        const reCleared = h.updateScrollingGridMetrics(24);
        assert.equal(reCleared.mode, 'default');
        assert.equal(reCleared.fit, null);
        assert.equal(h.grid.dataset.scrollFit, undefined);
        assert.equal(h.grid.style.getPropertyValue('--scroll-rows'), '');
        assert.equal(h.grid.style.getPropertyValue('--scroll-row-height'), '');
      }
    }
  });

  it('1920x1080 wide desktop: stretches all 6 rows of Home (24 tiles) with zero scrolling', () => {
    const h = loadScrollingHarness({ width: 1920, height: 1080, clientHeight: 836, activeTab: 'starters' });
    const home = h.updateScrollingGridMetrics(24);
    assert.equal(home.fit, 'stretch');
    assert.equal(home.rows, 6);
    assert.equal(home.visibleFitRows, 6);
    assert.ok(home.rowHeight >= 125, `Expected >=125px on 1920x1080 Home, got ${home.rowHeight}`);
  });

  it('excludes Topics hub and Paging mode, clearing any prior scrolling metrics', () => {
    const h = loadScrollingHarness({ width: 1366, height: 768, clientHeight: 524, activeTab: 'urgent' });
    h.updateScrollingGridMetrics(12);
    assert.equal(h.grid.dataset.scrollFit, 'stretch');

    h.setState({ activeTab: 'topics', childCount: 6 });
    const topics = h.updateScrollingGridMetrics(6);
    assert.equal(topics.mode, 'default');
    assert.equal(h.grid.dataset.scrollFit, undefined);
    assert.equal(h.grid.style.getPropertyValue('--scroll-rows'), '');
    assert.equal(h.grid.style.getPropertyValue('--scroll-row-height'), '');

    h.setState({ activeTab: 'urgent', navigationMode: 'paging', childCount: 12 });
    const paging = h.updateScrollingGridMetrics(12);
    assert.equal(paging.mode, 'default');
    assert.equal(h.grid.dataset.scrollFit, undefined);
  });

  it('uses viewport height fallback cleanly when clientHeight is 0', () => {
    const h1366 = loadScrollingHarness({ width: 1366, height: 768, clientHeight: 0, activeTab: 'starters' });
    const r1366 = h1366.updateScrollingGridMetrics(24);
    assert.equal(r1366.availableHeight, 524);
    assert.equal(r1366.fit, 'scroll');
    assert.ok(r1366.rowHeight >= 115);

    const h1440 = loadScrollingHarness({ width: 1440, height: 900, clientHeight: 0, activeTab: 'starters' });
    const r1440 = h1440.updateScrollingGridMetrics(24);
    assert.equal(r1440.availableHeight, 656);
    assert.equal(r1440.fit, 'scroll');

    const hSearch = loadScrollingHarness({ width: 1366, height: 768, clientHeight: 0, searchOpen: true });
    const rSearch = hSearch.updateScrollingGridMetrics(72);
    assert.equal(rSearch.availableHeight, 388);
    assert.equal(rSearch.fit, 'scroll');
    assert.ok(rSearch.rowHeight >= 110);
  });

  it('keeps sparse Search results (2 items) in scroll mode instead of stretching into a giant wall', () => {
    const h = loadScrollingHarness({ width: 1440, height: 900, clientHeight: 452, searchOpen: true });
    const sparse = h.updateScrollingGridMetrics(2);
    assert.equal(sparse.fit, 'scroll');
    assert.ok(sparse.rowHeight >= 110 && sparse.rowHeight <= 148, `Expected crisp row height, got ${sparse.rowHeight}`);
  });

  it('recomputes smoothly on fullscreen height expansion and avoids redundant style writes', () => {
    const h = loadScrollingHarness({ width: 1440, height: 770, clientHeight: 526, cols: 5, activeTab: 'starters' });
    const windowed = h.updateScrollingGridMetrics(24);
    assert.equal(windowed.fit, 'scroll'); // 5 rows doesn't fit at >=110px in 520px

    const writesBefore = h.grid._getSetCalls();
    h.updateScrollingGridMetrics(24);
    assert.equal(h.grid._getSetCalls(), writesBefore, 'Identical recompute should not rewrite CSS vars');

    // Simulate entering fullscreen: height grows from 770 to 900 (clientHeight 526 -> 656)
    h.setViewport(1440, 900, 656);
    const fs = h.updateScrollingGridMetrics(24);
    assert.equal(fs.fit, 'stretch');
    assert.equal(fs.rows, 5);
    assert.ok(fs.rowHeight >= 120);
    assert.equal(h.grid.dataset.scrollFit, 'stretch');
  });

  it('exposes full static board items (36-tile Statements/Questions + custom words) while keeping TOTAL_LIMIT on Next Words', () => {
    const fnSrc = extractSection(appJs, 'function getCurrentTiles()', 'function renderPagination(');
    assert.match(fnSrc, /if \(activeTab === 'next' && tokens\.length > 0\)[\s\S]*?limit:\s*TOTAL_LIMIT/);
    assert.match(fnSrc, /return board\.items;/);
    assert.doesNotMatch(fnSrc, /board\.items\.slice\(/);
  });

  it('allows .nav-strip to wrap on phone (<=720px) so #btn-quick-edit-people and #btn-back-topics do not clip or hide tabs', () => {
    assert.doesNotMatch(stylesCss, /flex-wrap:\s*nowrap\s*!important;/);
    // Sibling rules in the same min-width: 721px block are allowed; only nowrap on wide screens is required.
    assert.match(stylesCss, /@media \(min-width:\s*721px\)\s*\{[\s\S]*?\.nav-strip\s*\{\s*flex-wrap:\s*nowrap;\s*\}/);
    assert.match(stylesCss, /@media \(max-width:\s*720px\)\s*\{[\s\S]*?\.nav-strip\s*\{[^}]*flex-wrap:\s*wrap;[^}]*\}[\s\S]*?\.tab-scroll\s*\{[^}]*flex:\s*1 1 0;[^}]*min-width:\s*0;[^}]*\}[\s\S]*?#btn-quick-edit-people,\s*#btn-back-topics\s*\{[^}]*flex:\s*0 0 100%;[^}]*width:\s*100%;[^}]*order:\s*3;/);
  });

  it('adds compact landscape-phone (@media max-height: 520px and orientation: landscape) scroll-unlocked layout rules', () => {
    const landscapeSection = extractSection(
      stylesCss,
      '@media (max-height: 520px) and (orientation: landscape)',
      null
    );

    // Outer document scrolling unlocked so keyboard/Search can never trap scrolling
    assert.match(
      landscapeSection,
      /html,\s*body\s*\{[^}]*height:\s*auto;[^}]*min-height:\s*100%;[^}]*overflow-y:\s*auto;[^}]*overflow-x:\s*hidden;/
    );
    assert.match(
      landscapeSection,
      /\.app-shell[\s\S]*?height:\s*auto;[\s\S]*?min-height:\s*100dvh;[\s\S]*?gap:\s*4px;/
    );
    assert.match(landscapeSection, /html:fullscreen \.app-shell,\s*html:-webkit-full-screen \.app-shell/);

    // Compact top-bar (>= 44px tap targets) and single-row nav-strip with inline quick-edit/back buttons even <= 720px
    assert.match(landscapeSection, /\.top-bar[\s\S]*?min-height:\s*44px;/);
    assert.match(landscapeSection, /\.mode-badge\s*\{\s*display:\s*none;\s*\}/);
    assert.match(landscapeSection, /\.nav-strip\s*\{[^}]*flex-wrap:\s*nowrap;[^}]*min-height:\s*(?:3[89]|40)px;/);
    assert.match(
      landscapeSection,
      /#btn-quick-edit-people,\s*#btn-back-topics\s*\{[^}]*width:\s*auto;[^}]*flex:\s*0 0 auto;[^}]*order:\s*0;/
    );

    // Nested min-width: 560px keeps sentence bar + Speak / Undo / Clear on one horizontal row
    const wideLandscape = extractSection(landscapeSection, '@media (min-width: 560px)', '/* Compact Search drawer');
    assert.match(wideLandscape, /\.sentence-bar\s*\{[^}]*flex-direction:\s*row;[^}]*min-height:\s*4[2-6]px;/);
    assert.match(wideLandscape, /\.inline-filter-wrap\s*\{/);
    assert.match(wideLandscape, /\.sentence-actions\s*\{[^}]*flex:\s*0 0 auto;/);
    assert.match(wideLandscape, /\.action-btn\s*\{[^}]*min-height:\s*4[2-6]px;/);

    // Guaranteed touch-scrollable tile grid, tappable >= 54px tiles, and scrollable Topics hub
    assert.match(
      landscapeSection,
      /\.tile-grid,\s*\.tile-grid\.is-scrolling:not\(\.is-topics-hub\)[\s\S]*?min-height:\s*180px;[\s\S]*?overflow-y:\s*auto;[\s\S]*?-webkit-overflow-scrolling:\s*touch;[\s\S]*?touch-action:\s*pan-y;[\s\S]*?overscroll-behavior-y:\s*auto;[\s\S]*?grid-template-rows:\s*none\s*!important;[\s\S]*?grid-auto-rows:\s*minmax\(58px,\s*auto\);[\s\S]*?align-content:\s*start;[\s\S]*?gap:\s*7px;/
    );
    assert.match(landscapeSection, /\.word-tile\s*\{[^}]*min-height:\s*54px;/);
    assert.match(
      landscapeSection,
      /\.tile-grid\.is-topics-hub[\s\S]*?min-height:\s*180px;[\s\S]*?overflow-y:\s*auto;[\s\S]*?grid-template-rows:\s*none\s*!important;/
    );

    // Compact Search drawer, preview bar, and Essential/Standard support-level overrides
    assert.match(landscapeSection, /#search-bar\s*\{/);
    assert.match(landscapeSection, /#word-preview-bar\s*\{/);
    assert.match(landscapeSection, /body\[data-support-level="essential"\]\s+\.top-actions\s+\.icon-btn/);
    assert.match(landscapeSection, /body\[data-support-level="standard"\]\s+\.top-actions\s+\.icon-btn/);
    assert.match(landscapeSection, /body\[data-support-level="essential"\]\s+\.word-tile\s*\{[^}]*min-height:\s*64px;/);
    assert.doesNotMatch(
      landscapeSection,
      /body\[data-support-level="(?:standard|full)"\]\s+(?:\.inline-filter-wrap|#inline-letter-input|#btn-inline-filter-clear)/
    );
  });

  it('keeps #btn-fullscreen aligned with sibling .top-bar .icon-btn across desktop, Fold, phone, and landscape', () => {
    assert.match(stylesCss, /\.top-bar #btn-fullscreen\s*\{[^}]*min-width:\s*56px;[^}]*min-height:\s*52px;/);
    const foldSection = extractSection(stylesCss, '@media (max-width: 860px) and (min-width: 601px)', '@media (max-width: 600px)');
    assert.match(foldSection, /\.top-bar #btn-fullscreen\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*52px;/);
    const narrowPhone = extractSection(stylesCss, '@media (max-width: 440px)', '/* ── Ergonomic Non-Squish Overrides');
    assert.match(narrowPhone, /\.top-bar #btn-fullscreen\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/);
    const landscapeSection = extractSection(stylesCss, '@media (max-height: 520px) and (orientation: landscape)', null);
    assert.match(landscapeSection, /\.top-bar \.icon-btn,\s*\.top-bar #btn-fullscreen,[\s\S]*?min-height:\s*44px;[\s\S]*?min-width:\s*44px;/);
  });

  it('handles inline filter, Word Preview, and Standard vs Full scrolling interactions cleanly', () => {
    const h = loadScrollingHarness({ width: 1366, height: 768, clientHeight: 524, activeTab: 'urgent', childCount: 12 });
    const stretched = h.updateScrollingGridMetrics(12);
    assert.equal(stretched.fit, 'stretch');

    // Inline sentence-bar filter (searchOpen=false, searchQuery='e') enters scroll mode with >=110px rows
    h.sandbox.searchQuery = 'e';
    h.setState({ childCount: 72 });
    const filtered = h.updateScrollingGridMetrics(72);
    assert.equal(filtered.fit, 'scroll');
    assert.ok(filtered.rowHeight >= 110, `Expected >=110px during inline filter, got ${filtered.rowHeight}`);

    // Clearing inline filter restores stretch fit on 12-tile Urgent board
    h.sandbox.searchQuery = '';
    h.setState({ childCount: 12 });
    const restored = h.updateScrollingGridMetrics(12);
    assert.equal(restored.fit, 'stretch');

    // Word Preview open reduces available height and switches to scroll mode with >=110px rows
    h.setState({ activeTab: 'starters', selectedPreviewItem: { text: 'I' }, clientHeight: 352, childCount: 24 });
    const preview = h.updateScrollingGridMetrics(24);
    assert.equal(preview.fit, 'scroll');
    assert.ok(preview.rowHeight >= 110, `Expected >=110px with Word Preview open, got ${preview.rowHeight}`);

    // ClientHeight=0 fallback subtracts Word Preview chrome cleanly
    h.setState({ clientHeight: 0 });
    const previewFallback = h.updateScrollingGridMetrics(24);
    assert.equal(previewFallback.availableHeight, 414);
    assert.equal(previewFallback.fit, 'scroll');

    // CSS specificity: [data-scroll-fit="scroll"] beats body.is-searching/is-filtering/has-word-preview and essential rules
    assert.match(
      stylesCss,
      /\.tile-grid\.is-scrolling:not\(\.is-topics-hub\)\[data-scroll-fit="scroll"\]\s*\{[^}]*grid-auto-rows:\s*minmax\(var\(--scroll-row-height,\s*120px\),\s*auto\);/
    );
    assert.match(
      stylesCss,
      /body\.is-searching \.tile-grid:not\(\.is-topics-hub\),\s*body\.is-filtering \.tile-grid:not\(\.is-topics-hub\),\s*body\.has-word-preview \.tile-grid:not\(\.is-topics-hub\)\s*\{/
    );
  });

  it('orders renderTiles() so syncInlineFilterUI and renderWordPreview run before updateScrollingGridMetrics', () => {
    const fnSrc = extractSection(appJs, 'function renderTiles()', 'function renderAll()');
    const syncIdx = fnSrc.lastIndexOf('syncInlineFilterUI()');
    const previewIdx = fnSrc.lastIndexOf('renderWordPreview()');
    const metricsIdx = fnSrc.lastIndexOf('updateScrollingGridMetrics(visibleItems.length)');
    assert.ok(syncIdx !== -1 && previewIdx !== -1 && metricsIdx !== -1, 'Expected all three calls in renderTiles');
    assert.ok(syncIdx < metricsIdx, 'syncInlineFilterUI must run before updateScrollingGridMetrics');
    assert.ok(previewIdx < metricsIdx, 'renderWordPreview must run before updateScrollingGridMetrics');
  });
});

describe('Shared 1-tap searchQuery', () => {
  it('keeps letter taps and #inline-letter-input on the same searchQuery, with 1-tap add unless previewMode', () => {
    const letterTap = extractSection(appJs, 'function createGridLetterButton(', 'function renderGridLetterAlphabet()');
    assert.match(letterTap, /onSearchQueryInput\(String\(searchQuery \|\| ''\) \+ ch\.toLowerCase\(\)\)/);

    const inlineInput = extractSection(
      appJs,
      "elInlineLetterInput?.addEventListener('input'",
      "elInlineLetterInput?.addEventListener('keydown'"
    );
    assert.match(inlineInput, /onSearchQueryInput\(elInlineLetterInput\.value \|\| ''\)/);

    const sync = extractSection(appJs, 'function syncSearchInputs()', 'function clearSearchQueryAndInputs()');
    assert.match(sync, /elInlineLetterInput\.value = value/);

    const onInput = extractSection(appJs, 'function onSearchQueryInput(', 'function handleTileTap(');
    assert.match(onInput, /searchQuery = String\(nextValue/);
    assert.match(onInput, /syncSearchInputs\(\)/);

    const highlight = extractSection(appJs, 'function shouldHighlightBeforeAdd(item)', 'function handleTilePress(');
    assert.match(highlight, /return Boolean\(previewMode\)/);
    assert.doesNotMatch(highlight, /searchOpen\s*\|\|\s*previewMode/);

    const press = extractSection(appJs, 'function handleTilePress(item)', 'function renderWordPreview(');
    assert.match(press, /if \(!shouldHighlightBeforeAdd\(item\)\) \{\s*handleTileTap\(item\);/);
  });
});

describe('scripts/audit-chains.mjs scroll_fit viewport exports and thresholds', () => {
  it('exports SCROLL_FIT_VIEWPORTS and keeps VISUAL_VIEWPORTS unchanged', () => {
    assert.deepEqual(
      VISUAL_VIEWPORTS.map((v) => [v.width, v.height]),
      [[1104, 840], [390, 690]]
    );
    assert.deepEqual(
      SCROLL_FIT_VIEWPORTS.map((v) => [v.width, v.height]),
      [
        [1366, 768],
        [1440, 900],
        [1180, 820],
        [768, 820],
        [390, 690],
      ]
    );
    assert.equal(typeof runScrollFitAudit, 'function');
  });

  it('exports bottom-gap (<= 8px) and laptop row-height (>= 110px) thresholds', () => {
    assert.ok(
      Number.isFinite(SCROLL_FIT_MAX_BOTTOM_GAP_PX) && SCROLL_FIT_MAX_BOTTOM_GAP_PX > 0 && SCROLL_FIT_MAX_BOTTOM_GAP_PX <= 8,
      `Expected SCROLL_FIT_MAX_BOTTOM_GAP_PX <= 8, got ${SCROLL_FIT_MAX_BOTTOM_GAP_PX}`
    );
    assert.ok(
      Number.isFinite(SCROLL_FIT_MIN_ROW_HEIGHT_PX) && SCROLL_FIT_MIN_ROW_HEIGHT_PX >= 110,
      `Expected SCROLL_FIT_MIN_ROW_HEIGHT_PX >= 110, got ${SCROLL_FIT_MIN_ROW_HEIGHT_PX}`
    );
  });

  it('lets swipes on tiles chain to the page in phone landscape (no overscroll containment)', () => {
    const landscapeSection = extractSection(stylesCss, '@media (max-height: 520px) and (orientation: landscape)', null);
    assert.doesNotMatch(landscapeSection, /overscroll-behavior(?:-y)?:\s*(?:contain|none)/);
  });

  it('wires runScrollFitAudit into runV12FeatureAudit using #inline-letter-input and non-urgent preview taps', () => {
    const auditSrc = fs.readFileSync(path.join(rootDir, 'scripts', 'audit-chains.mjs'), 'utf8');
    assert.match(auditSrc, /runScrollFitAudit\(\{\s*cdp,\s*viewports:\s*scrollFitViewports\s*\}\)/);
    assert.match(auditSrc, /kind:\s*'scroll_fit'/);
    assert.match(auditSrc, /getElementById\('inline-letter-input'\)/);
    assert.doesNotMatch(auditSrc, /getElementById\('search-input'\)/);
    assert.match(auditSrc, /#tile-grid \.word-tile:not\(\[data-role="urgent"\]\)/);
  });

  it('measures 26 A–Z keys during Search and InlineFilter instead of 72 word tiles', () => {
    const auditSrc = fs.readFileSync(path.join(rootDir, 'scripts', 'audit-chains.mjs'), 'utf8');
    const scrollFit = extractSection(auditSrc, 'export async function runScrollFitAudit', 'export async function runSafeAreaAudit');
    const metricsFn = extractSection(auditSrc, 'async function inspectScrollFitMetrics', 'async function setSearchQueryViaUi');
    assert.doesNotMatch(scrollFit, /expectedCount:\s*72/);
    assert.doesNotMatch(scrollFit, /expected 72 tiles/);
    assert.match(metricsFn, /querySelectorAll\('\.grid-letter-btn'\)/);
    assert.match(metricsFn, /is-letter-alphabet/);
    assert.match(scrollFit, /scrollFitLetterErrors\(searchMetrics,\s*'Search\("a"\)'\)/);
    assert.match(scrollFit, /scrollFitLetterErrors\(phoneSearch,\s*'Phone Search\("a"\)',\s*\{\s*requireVerticalScroll:\s*true/);
    assert.match(scrollFit, /scrollFitLetterErrors\(interactionMetrics\.inlineFilter,\s*'InlineFilter\("a"\)'\)/);

    const passing = {
      letterAlphabet: true,
      letterCount: 26,
      tileCount: 26,
      wordTileCount: 0,
      minTileWidth: 112,
      maxTileWidth: 112,
      minTileHeight: 108,
      maxTileHeight: 108,
      letterRowCount: 4,
      dataScrollFit: null,
      gridScrollHeight: 900,
      gridClientHeight: 280,
      scrolledTo: 80,
      maxScroll: 620,
      docScrollWidth: 390,
      innerWidth: 390,
    };
    assert.deepEqual(
      scrollFitLetterErrors(passing, 'Phone Search("a")', { requireVerticalScroll: true, expectNoScrollFit: true }),
      [],
    );
    // 108px keys are the letter size, not a failure of the 110px word-tile floor.
    assert.deepEqual(scrollFitLetterErrors({ ...passing, dataScrollFit: 'scroll' }, 'Search("a")'), []);

    const emptyWordTiles = scrollFitLetterErrors({
      letterAlphabet: false,
      letterCount: 0,
      tileCount: 0,
      wordTileCount: 0,
      minTileWidth: 0,
      maxTileWidth: 0,
      minTileHeight: 0,
      maxTileHeight: 0,
      letterRowCount: 0,
      dataScrollFit: 'scroll',
      gridScrollHeight: 280,
      gridClientHeight: 280,
      scrolledTo: 0,
      maxScroll: 0,
      docScrollWidth: 1366,
      innerWidth: 1366,
    }, 'Search("a")', { requireVerticalScroll: true });
    assert.ok(emptyWordTiles.some(error => error.includes('26 .grid-letter-btn')));
    assert.ok(emptyWordTiles.some(error => error.includes('112×108')));
    assert.ok(emptyWordTiles.some(error => error.includes('scroll vertically')));
    assert.ok(emptyWordTiles.some(error => error.includes('did not scroll')));

    const seventyTwo = scrollFitLetterErrors({
      letterAlphabet: false,
      letterCount: 0,
      tileCount: 72,
      wordTileCount: 72,
      minTileWidth: 180,
      maxTileWidth: 200,
      minTileHeight: 110,
      maxTileHeight: 120,
      letterRowCount: 0,
      dataScrollFit: 'scroll',
      gridScrollHeight: 2000,
      gridClientHeight: 400,
      scrolledTo: 200,
      maxScroll: 1600,
      docScrollWidth: 1366,
      innerWidth: 1366,
    }, 'Search("a")');
    assert.ok(seventyTwo.some(error => error.includes('.word-tile')));
    assert.ok(seventyTwo.some(error => error.includes('26 .grid-letter-btn')));
  });
});

describe('bottom safe-area consolidation, zero-inset minimum, and viewport-fit accounting', () => {
  it('disables pinch zoom while keeping scrolling', () => {
    assert.match(indexHtml, /name="viewport"\s+content="[^"]*maximum-scale=1, user-scalable=no/);
    assert.match(stylesCss, /html,\nbody \{\n  touch-action: pan-x pan-y;\n\}/);
    assert.match(appJs, /\['gesturestart', 'gesturechange'\][\s\S]{0,120}preventDefault\(\), \{ passive: false \}/);
  });

  it('preserves viewport-fit=cover and uses opaque black iOS status bar + additive safe-top clearance', () => {
    assert.match(indexHtml, /<meta\s+name="viewport"\s+content="[^"]*viewport-fit=cover[^"]*"\s*\/>/);
    assert.match(indexHtml, /<meta\s+name="apple-mobile-web-app-status-bar-style"\s+content="black"\s*\/>/);
    assert.doesNotMatch(indexHtml, /apple-mobile-web-app-status-bar-style"\s+content="black-translucent"/);
    assert.match(indexHtml, /<meta\s+name="theme-color"\s+content="#121212"\s*\/>/);
    const shellBlock = extractSection(stylesCss, '.app-shell {', '}');
    assert.match(shellBlock, /--app-pad-top:\s*calc\(var\(--safe-top\)\s*\+\s*var\(--safe-top-min\)\);/);
  });

  it('consolidates env(safe-area-inset-bottom) into :root custom properties without double-padding #tile-grid or .pagination-bar', () => {
    const envBottomMatches = stylesCss.match(/env\(safe-area-inset-bottom/g) || [];
    assert.equal(envBottomMatches.length, 1, 'Expected a single consolidated env(safe-area-inset-bottom, 0px) token in :root');

    const rootBlock = extractSection(stylesCss, ':root {', '}');
    assert.match(rootBlock, /--safe-bottom:\s*env\(safe-area-inset-bottom,\s*0px\);/);
    assert.match(rootBlock, /--safe-bottom-min:\s*12px;/);

    const shellBlock = extractSection(stylesCss, '.app-shell {', '}');
    assert.match(shellBlock, /--app-pad-bottom:\s*max\(var\(--safe-bottom-min\),\s*var\(--safe-bottom\)\);/);
    assert.match(shellBlock, /padding:\s*var\(--app-pad-top\)\s+var\(--app-pad-right\)\s+var\(--app-pad-bottom\)\s+var\(--app-pad-left\);/);

    // Short phone & narrow phone keep >= 12px minimum; short landscape keeps >= 10px minimum and >= 44px page buttons
    const shortPhone = extractSection(stylesCss, '@media (max-width: 720px) and (max-height: 740px)', '/* ── RTL Support');
    assert.match(shortPhone, /--safe-bottom-min:\s*12px;/);
    const narrowPhone = extractSection(stylesCss, '@media (max-width: 380px)', '/* ── Ergonomic Non-Squish Overrides');
    assert.match(narrowPhone, /--safe-bottom-min:\s*12px;/);
    const landscapeSection = extractSection(stylesCss, '@media (max-height: 520px) and (orientation: landscape)', null);
    assert.match(landscapeSection, /--safe-bottom-min:\s*10px;/);
    assert.match(landscapeSection, /\.page-btn,\s*\.page-indicator\s*\{[^}]*min-height:\s*44px;/);
    assert.match(landscapeSection, /\.pagination-bar\s*\{[^}]*padding-top:\s*0;/);

    // Fixed overlays outside .app-shell respect safe-area insets
    const toastBlock = extractSection(stylesCss, '.toast {', '}');
    assert.match(toastBlock, /bottom:\s*calc\(max\(var\(--safe-bottom-min\),\s*var\(--safe-bottom\)\)\s*\+/);
    const modalBackdrop = extractSection(stylesCss, '.modal-backdrop {', '}');
    assert.match(modalBackdrop, /var\(--safe-bottom\)/);
    const modalCard = extractSection(stylesCss, '.modal-card {', '}');
    assert.match(modalCard, /max-height:\s*calc\(100dvh\s*-\s*max\(14px,\s*var\(--safe-top\)\)\s*-\s*max\(14px,\s*max\(var\(--safe-bottom-min\),\s*var\(--safe-bottom\)\)\)\);/);

    // Flex children inside .app-shell must not double-pad safe-area-inset-bottom
    const paginationBlock = extractSection(stylesCss, '.pagination-bar {', '}');
    assert.doesNotMatch(paginationBlock, /safe-bottom|safe-area-inset/);
    const tileGridScrollBlock = extractSection(stylesCss, '.tile-grid.is-scrolling:not(.is-topics-hub) {', '}');
    assert.doesNotMatch(tileGridScrollBlock, /safe-bottom|safe-area-inset/);
  });

  it('accounts for nonzero safe-area insets in fallback height without double-subtracting measured clientHeight', () => {
    // Measured clientHeight > 0 already excludes .app-shell padding; safeAreaExtraPx must be 0
    const measured = loadScrollingHarness({
      width: 1366,
      height: 768,
      clientHeight: 524,
      safeBottom: 34,
      safeTop: 47,
    });
    const mRes = measured.updateScrollingGridMetrics(24);
    assert.equal(mRes.availableHeight, 524);
    assert.equal(mRes.safeAreaExtraPx, 0);

    // Fallback (clientHeight = 0) adds full safeTop (--app-pad-top = safeTop + safeTopMin) plus extra bottom inset (47 + (34-12) = 69)
    const fallbackZero = loadScrollingHarness({
      width: 1366,
      height: 768,
      clientHeight: 0,
      safeBottom: 0,
      safeTop: 0,
    });
    const zRes = fallbackZero.updateScrollingGridMetrics(24);
    assert.equal(zRes.safeAreaExtraPx, 0);
    assert.equal(zRes.availableHeight, 524);

    const fallbackNonzero = loadScrollingHarness({
      width: 1366,
      height: 768,
      clientHeight: 0,
      safeBottom: 34,
      safeTop: 47,
    });
    const nzRes = fallbackNonzero.updateScrollingGridMetrics(24);
    assert.equal(nzRes.safeAreaExtraPx, 69);
    assert.equal(nzRes.availableHeight, 524 - 69);

    // visualViewport resize listener wired for mobile browser chrome changes
    assert.match(appJs, /window\.visualViewport\.addEventListener\('resize',\s*onVisualViewportResize\)/);
  });

  it('keeps type-a-letter alphabet keys at 2× strip size in paging, scrolling, phone, and tablet', () => {
    assert.doesNotMatch(stylesCss, /\.search-letter-btn\b/);
    assert.match(stylesCss, /56×54 → 112×108/);

    const letterCss = extractSection(stylesCss, '/* letter-alphabet-grid */', '/* letter-alphabet-grid-end */');
    assert.match(letterCss, /\.tile-grid\.is-paging\.is-letter-alphabet/);
    assert.match(letterCss, /\.tile-grid\.is-scrolling\.is-letter-alphabet\[data-scroll-fit="scroll"\]/);
    assert.match(letterCss, /\.tile-grid\.is-scrolling\.is-letter-alphabet\[data-scroll-fit="stretch"\]/);
    assert.match(letterCss, /body\.is-filtering \.tile-grid\.is-letter-alphabet:not\(\.is-topics-hub\)/);
    assert.match(letterCss, /grid-template-columns:\s*repeat\(auto-fill,\s*112px\)\s*!important/);
    assert.match(letterCss, /grid-template-rows:\s*none\s*!important/);
    assert.match(letterCss, /grid-auto-rows:\s*108px\s*!important/);
    assert.match(letterCss, /align-content:\s*start\s*!important/);
    assert.match(letterCss, /overflow-y:\s*auto\s*!important/);
    assert.match(letterCss, /-webkit-overflow-scrolling:\s*touch/);
    assert.match(letterCss, /touch-action:\s*pan-y/);
    assert.doesNotMatch(letterCss, /1fr|minmax\(var\(--scroll-row-height|overflow-y:\s*hidden|@media/);

    const btn = extractSection(letterCss, '.grid-letter-btn {', '}');
    assert.match(btn, /min-width:\s*112px/);
    assert.match(btn, /min-height:\s*108px/);
    assert.match(btn, /max-width:\s*112px/);
    assert.match(btn, /max-height:\s*108px/);
    assert.match(btn, /font-size:\s*46px/);
    assert.doesNotMatch(btn, /word-tile/);

    assert.match(letterCss, /body\.is-searching #pagination-bar[\s\S]*display:\s*none\s*!important/);
    assert.match(appJs, /letterPickerOpen/);
    assert.match(appJs, /renderGridLetterAlphabet\(\)/);
    assert.match(appJs, /renderPagination\(\{ page: 1, totalPages: 1, hasPrev: false, hasNext: false \}, false, ui\)/);
    assert.match(indexHtml, /data-letter-alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ"/);

    const renderSrc = extractSection(appJs, 'function renderTiles()', 'function renderAll()');
    const letterIdx = renderSrc.indexOf('if (letterPickerOpen)');
    const pagingIdx = renderSrc.indexOf('if (isPaging)');
    assert.ok(letterIdx !== -1 && pagingIdx !== -1 && letterIdx < pagingIdx, 'alphabet replaces paged word tiles while the picker is open');
  });

  it('exports SAFE_AREA_VIEWPORTS (390x690 & 690x390) and wires runSafeAreaAudit into runV12FeatureAudit', () => {
    assert.deepEqual(
      SAFE_AREA_VIEWPORTS.map((v) => [v.width, v.height]),
      [[390, 690], [690, 390]]
    );
    assert.equal(typeof runSafeAreaAudit, 'function');
    const auditSrc = fs.readFileSync(path.join(rootDir, 'scripts', 'audit-chains.mjs'), 'utf8');
    assert.match(auditSrc, /runSafeAreaAudit\(\{\s*cdp\s*\}\)/);
    assert.match(auditSrc, /--safe-area-only/);
  });
});
