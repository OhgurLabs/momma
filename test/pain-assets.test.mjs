import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { PAIN_FACE_MAP, PAIN_LEVELS, getPainSeverity, resolveFaceToLevel } from '../pain-scale.js';
import { PAIN_FACES, PAIN_FACE_CAPTIONS } from '../pain-faces.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const EXCLUDED_SCALE_PATTERN = /wong|baker|fps-r|faces pain scale|flacc/i;
const MOOD_WORDING_PATTERN = /\b(?:happy|happier|happiest|sad|sadder|saddest|smile|smiling|frown|frowning|cheerful|joy|joyful|unhappy|cry|crying)\b/i;

function assertValidSvgStructure(svg, faceId) {
  assert.equal(typeof svg, 'string', `${faceId} SVG must be a string`);
  const trimmed = svg.trim();
  assert.match(trimmed, /^<svg\b[^>]*>[\s\S]*<\/svg>$/, `${faceId} must have a single <svg> root element`);

  const openMatch = trimmed.match(/^<svg\b([^>]*)>/);
  assert.ok(openMatch, `${faceId} missing opening <svg> tag`);
  const rootAttrs = openMatch[1];

  const vbMatch = rootAttrs.match(/\bviewBox="([^"]+)"/);
  assert.ok(vbMatch, `${faceId} missing viewBox attribute`);
  const parts = vbMatch[1].trim().split(/[\s,]+/).map(Number);
  assert.equal(parts.length, 4, `${faceId} viewBox must have 4 numeric components`);
  assert.ok(parts.every(Number.isFinite), `${faceId} viewBox values must be finite numbers`);
  assert.ok(parts[2] > 0 && parts[3] > 0, `${faceId} viewBox width and height must be positive`);

  assert.match(rootAttrs, /\brole="img"/, `${faceId} must declare role="img"`);
  assert.match(trimmed, /currentColor|var\(--/, `${faceId} must use currentColor or CSS variables for theming`);
  assert.doesNotMatch(trimmed, /<(?:script|image|foreignObject)\b/i, `${faceId} must not contain script, image, or foreignObject elements`);

  const urls = [...trimmed.matchAll(/https?:\/\/[^\s"'<>]+/gi)].map((m) => m[0]);
  for (const url of urls) {
    assert.equal(url, 'http://www.w3.org/2000/svg', `${faceId} contains unexpected external URL: ${url}`);
  }

  // Verify balanced XML tags (ignoring attributes and text content).
  const withoutText = trimmed.replace(/>[^<]*</g, '><');
  const tagRegex = /<\/?([a-zA-Z][\w:-]*)\b[^>]*\/?>/g;
  const stack = [];
  for (const m of withoutText.matchAll(tagRegex)) {
    const token = m[0];
    const tag = m[1];
    if (token.endsWith('/>')) continue;
    if (token.startsWith('</')) {
      const popped = stack.pop();
      assert.equal(popped, tag, `${faceId} mismatched closing tag </${tag}> (expected </${popped ?? 'none'}>)`);
    } else {
      stack.push(tag);
    }
  }
  assert.deepEqual(stack, [], `${faceId} has unclosed tags: ${stack.join(', ')}`);
}

describe('pain-faces.js original SVG artwork', () => {
  it('exports exactly 6 faces matching PAIN_FACE_MAP', () => {
    const faceIds = Object.keys(PAIN_FACES);
    const mapIds = Object.keys(PAIN_FACE_MAP);
    assert.equal(faceIds.length, 6);
    assert.deepEqual(faceIds.sort(), mapIds.sort());
    for (const id of mapIds) {
      assert.ok(Object.prototype.hasOwnProperty.call(PAIN_FACES, id), `missing artwork for ${id}`);
      const level = resolveFaceToLevel(id);
      assert.ok(PAIN_LEVELS.includes(level), `${id} resolved to invalid level ${level}`);
      assert.equal(getPainSeverity(level), PAIN_FACE_MAP[id].band, `${id} band mismatch`);
    }
  });

  it('parses every face as valid inline SVG with viewBox, role="img", and themeable color', () => {
    for (const [id, svg] of Object.entries(PAIN_FACES)) {
      assertValidSvgStructure(svg, id);
    }
  });

  it('uses distinct artwork for each progression step', () => {
    const unique = new Set(Object.values(PAIN_FACES));
    assert.equal(unique.size, 6, 'all 6 faces should be visually distinct');
  });

  it('provides pain-focused captions without happy or sad wording', () => {
    assert.deepEqual(Object.keys(PAIN_FACE_CAPTIONS).sort(), Object.keys(PAIN_FACE_MAP).sort());
    for (const [id, caption] of Object.entries(PAIN_FACE_CAPTIONS)) {
      assert.equal(typeof caption, 'string');
      assert.ok(caption.trim().length > 0, `${id} caption must be non-empty`);
      assert.doesNotMatch(caption, MOOD_WORDING_PATTERN, `${id} caption must not use mood wording: ${caption}`);

      const svg = PAIN_FACES[id];
      const titleMatch = svg.match(/<title>([^<]+)<\/title>/);
      assert.ok(titleMatch, `${id} SVG must include a <title>`);
      assert.equal(titleMatch[1], caption, `${id} <title> must match caption`);
      assert.doesNotMatch(titleMatch[1], MOOD_WORDING_PATTERN, `${id} <title> must not use mood wording`);

      const ariaMatch = svg.match(/\baria-label="([^"]+)"/);
      assert.ok(ariaMatch, `${id} SVG must include aria-label`);
      assert.equal(ariaMatch[1], caption, `${id} aria-label must match caption`);
    }
  });
});

describe('offline precache and packaging', () => {
  it('lists pain-scale.js and pain-faces.js in sw.js ASSETS', () => {
    const sw = read('sw.js');
    assert.match(sw, /const CACHE_NAME = 'momma-voice-v46';/);
    const block = sw.match(/const ASSETS\s*=\s*\[([\s\S]*?)\]/);
    assert.ok(block, 'ASSETS list missing from sw.js');
    for (const asset of [
      './pain-scale.js',
      './pain-faces.js',
      './index.html',
      './styles.css',
      './app.js',
      './langs.js',
      './predictions.js',
    ]) {
      assert.ok(block[1].includes(`'${asset}'`), `sw.js ASSETS missing ${asset}`);
    }
  });

  it('serves all pain-screen assets offline after beta sw activation and opens inline #pain-panel with 6 SVG faces and 0-10 selection with zero fetch/XHR calls', async () => {
    const betaScope = 'https://example.test/momma-voice/beta/';
    const betaSwSource = read('sw.js').replace(
      /const CACHE_NAME\s*=\s*'([^']+)'/,
      "const CACHE_NAME = '$1-beta'",
    );
    const store = new Map([
      ['momma-voice-v42', new Map([['https://example.test/momma-voice/index.html', { status: 200, body: 'main' }]])],
      ['momma-voice-v42-beta', new Map([['https://example.test/momma-voice/beta/index.html', { status: 200, body: 'old-beta' }]])],
      ['transformers-cache', new Map()],
    ]);
    const net = { online: true };
    const abs = (req) => new URL(typeof req === 'string' ? req : req.url, `${betaScope}sw.js`).href;
    const swFetch = async (req) => {
      if (!net.online) throw new TypeError('offline');
      const pathname = new URL(req.url).pathname;
      const rel = pathname.replace('/momma-voice/beta/', '').replace(/^$/, 'index.html');
      const file = path.join(ROOT, rel);
      const ok = fs.existsSync(file) && fs.statSync(file).isFile();
      const resp = { url: req.url, status: ok ? 200 : 404, type: 'basic', body: ok ? fs.readFileSync(file, 'utf8') : '', clone: () => resp };
      return resp;
    };
    const caches = {
      open: async (name) => {
        if (!store.has(name)) store.set(name, new Map());
        const cache = store.get(name);
        return {
          put: async (req, resp) => { cache.set(abs(req), resp); },
          addAll: async (list) => {
            for (const item of list) {
              const resp = await swFetch({ url: abs(item) });
              assert.equal(resp.status, 200, `precache asset missing: ${item}`);
              cache.set(abs(item), resp);
            }
          },
        };
      },
      keys: async () => [...store.keys()],
      delete: async (name) => store.delete(name),
      match: async (req) => {
        for (const cache of store.values()) if (cache.has(abs(req))) return cache.get(abs(req));
        return undefined;
      },
    };
    const handlers = {};
    const self = {
      location: new URL(`${betaScope}sw.js`),
      addEventListener: (type, fn) => { handlers[type] = fn; },
      skipWaiting: async () => {},
      clients: { claim: async () => {} },
    };
    let swXhrCalls = 0;
    class FakeSwXMLHttpRequest {
      constructor() {
        swXhrCalls += 1;
        throw new Error('service worker must not use XMLHttpRequest');
      }
    }
    vm.runInNewContext(betaSwSource, { self, caches, fetch: swFetch, XMLHttpRequest: FakeSwXMLHttpRequest, URL });

    const runLifecycle = async (type) => {
      let done;
      handlers[type]({ waitUntil: (p) => { done = p; } });
      await done;
    };
    await runLifecycle('install');
    await runLifecycle('activate');

    assert.equal(store.has('momma-voice-v42-beta'), false, 'momma-voice-v42-beta must be evicted');
    assert.equal(store.has('momma-voice-v42'), true, 'main cache momma-voice-v42 must be preserved');
    assert.equal(store.has('transformers-cache'), true, 'transformers-cache must be preserved');
    assert.equal(store.has('momma-voice-v46-beta'), true, 'momma-voice-v46-beta must be created');

    net.online = false;
    const swRequest = async (url, mode = 'no-cors') => {
      let response;
      handlers.fetch({ request: { url, mode, method: 'GET' }, respondWith: (p) => { response = p; } });
      return response;
    };

    const cached = {};
    for (const rel of ['index.html', 'styles.css', 'app.js', 'langs.js', 'predictions.js', 'pain-scale.js', 'pain-faces.js']) {
      const resp = await swRequest(`${betaScope}${rel}`, rel === 'index.html' ? 'navigate' : 'no-cors');
      assert.equal(resp?.status, 200, `expected cached 200 for ${rel}`);
      assert.ok(resp.body.length > 0, `expected non-empty cached body for ${rel}`);
      cached[rel] = resp.body;
    }

    const stripExports = (src) => src.replace(/^export\s*\{[^}]*\}(?:\s*from\s*['"][^'"]+['"])?;?\s*/gm, '').replace(/^export\s+/gm, '');
    const painScaleSrc = stripExports(cached['pain-scale.js']);
    const painFacesSrc = stripExports(
      cached['pain-faces.js'].replace(/^import\s+[\s\S]*?from\s+['"]\.\/pain-scale\.js['"];?\s*/gm, ''),
    );
    const appSrc = cached['app.js'];
    const openCloseSrc = appSrc.slice(appSrc.indexOf('function openModal(id)'), appSrc.indexOf('function updateVolumeUI('));
    const painSectionSrc = appSrc.slice(
      appSrc.indexOf('// ── Pain-Response Screen (0–10 Scale & Original SVG Faces) ──────────'),
      appSrc.indexOf("if ('serviceWorker' in navigator)"),
    );

    const els = new Map();
    const makeEl = (tag = 'div', id = '') => {
      const attrs = new Map();
      const classes = new Set();
      const listeners = new Map();
      const childNodes = [];
      const el = {
        tagName: String(tag).toUpperCase(),
        id,
        hidden: false,
        disabled: false,
        textContent: '',
        dataset: {},
        children: childNodes,
        _innerHTML: '',
        set innerHTML(val) {
          this._innerHTML = String(val);
          if (val === '') childNodes.length = 0;
        },
        get innerHTML() { return this._innerHTML; },
        classList: {
          add(...names) { for (const n of names) if (n) classes.add(n); },
          remove(...names) { for (const n of names) classes.delete(n); },
          toggle(name, force) {
            const on = force === undefined ? !classes.has(name) : Boolean(force);
            if (on) classes.add(name);
            else classes.delete(name);
          },
          contains(name) { return classes.has(name); },
        },
        set className(val) {
          classes.clear();
          for (const n of String(val || '').split(/\s+/).filter(Boolean)) classes.add(n);
        },
        get className() { return [...classes].join(' '); },
        setAttribute(k, v) { attrs.set(k, String(v)); },
        getAttribute(k) { return attrs.get(k) ?? null; },
        removeAttribute(k) { attrs.delete(k); },
        appendChild(child) { childNodes.push(child); return child; },
        addEventListener(type, fn) {
          const list = listeners.get(type) || [];
          list.push(fn);
          listeners.set(type, list);
        },
        click() {
          if (this.disabled) return;
          for (const fn of (listeners.get('click') || [])) fn({ target: el });
        },
        focus() { doc.activeElement = el; },
        querySelectorAll() { return []; },
      };
      if (id) els.set(id, el);
      return el;
    };

    const doc = {
      documentElement: { dir: 'ltr', lang: 'en' },
      activeElement: null,
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => els.get(id) || null,
      addEventListener() {},
    };
    const elBtnPain = makeEl('button', 'btn-pain');
    makeEl('span', 'lbl-pain');
    const elPainPanel = makeEl('section', 'pain-panel');
    elPainPanel.hidden = true;
    const elGrid = makeEl('main', 'tile-grid');
    const elPainResult = makeEl('div', 'pain-result');
    const elPainResultText = makeEl('div', 'pain-result-text');
    const elPainResultSeverity = makeEl('div', 'pain-result-severity');
    const elPainFaceRow = makeEl('div', 'pain-face-row');
    const elPainNumberGrid = makeEl('div', 'pain-number-grid');
    const elBtnPainRepeat = makeEl('button', 'btn-pain-repeat');
    const elBtnPainChange = makeEl('button', 'btn-pain-change');
    const elBtnPainClose = makeEl('button', 'btn-pain-close');
    const elBtnPainBack = makeEl('button', 'btn-pain-back');

    let fetchCalls = 0;
    let xhrCalls = 0;
    const spokenCalls = [];
    class FakeXMLHttpRequest {
      constructor() {
        xhrCalls += 1;
        throw new Error('pain screen must not use XMLHttpRequest offline');
      }
      open() {
        xhrCalls += 1;
        throw new Error('pain screen must not call XMLHttpRequest.open() offline');
      }
      send() {
        xhrCalls += 1;
        throw new Error('pain screen must not call XMLHttpRequest.send() offline');
      }
    }
    const sandbox = {
      document: doc,
      prefs: { lang: 'en', history: [] },
      tokenObjects: [],
      editingPersonIndex: -1,
      confirmingResetPeople: false,
      painOpen: false,
      painSelectedLevel: null,
      painReturnFocusEl: null,
      painGridFocusIndex: 0,
      elBtnPain,
      elPainPanel,
      elGrid,
      elPaginationBar: makeEl('nav', 'pagination-bar'),
      elSearchBar: makeEl('section', 'search-bar'),
      elWordPreviewBar: makeEl('section', 'word-preview-bar'),
      elModeBadge: makeEl('span', 'mode-badge'),
      elPainTitle: makeEl('h2', 'pain-panel-title'),
      elPainInstructions: makeEl('p', 'pain-instructions'),
      elPainResult,
      elPainResultText,
      elPainResultSeverity,
      elPainFaceRow,
      elPainNumberGrid,
      elBtnPainRepeat,
      elBtnPainChange,
      elBtnPainClose,
      elBtnPainBack,
      elPainDisclaimer: makeEl('p', 'pain-disclaimer'),
      getUiStrings: () => ({}),
      speakText: (text, opts) => { spokenCalls.push({ text, opts }); },
      fetch: () => {
        fetchCalls += 1;
        throw new Error('pain screen must not call fetch() offline');
      },
      XMLHttpRequest: FakeXMLHttpRequest,
    };

    vm.createContext(sandbox);
    vm.runInContext(`${painScaleSrc}\n${painFacesSrc}\n${openCloseSrc}\n${painSectionSrc}`, sandbox);

    // Default painScaleStyle ('faces') shows ONLY 6 faces (never both)
    elBtnPain.click();
    assert.equal(elPainPanel.hidden, false);
    assert.equal(elGrid.hidden, true);
    assert.equal(sandbox.painSelectedLevel, null);
    assert.equal(elPainFaceRow.hidden, false);
    assert.equal(elPainFaceRow.children.length, 6);
    assert.equal(elPainNumberGrid.hidden, true);
    assert.equal(elPainNumberGrid.children.length, 0);
    for (const faceBtn of elPainFaceRow.children) {
      const art = faceBtn.children.find((c) => c.className === 'pain-face-art');
      assert.ok(art && art.innerHTML.includes('<svg') && art.innerHTML.includes('role="img"'));
    }

    // Switching to painScaleStyle: 'numbers' shows ONLY 0-10 numbers (never both)
    sandbox.prefs.painScaleStyle = 'numbers';
    sandbox.renderPainPanelContent();
    assert.equal(elPainFaceRow.hidden, true);
    assert.equal(elPainFaceRow.children.length, 0);
    assert.equal(elPainNumberGrid.hidden, false);
    assert.equal(elPainNumberGrid.children.length, 11);
    for (const level of PAIN_LEVELS) {
      spokenCalls.length = 0;
      elPainNumberGrid.children[level].click();
      assert.equal(sandbox.painSelectedLevel, level);
      assert.equal(elPainResult.dataset.band, getPainSeverity(level));
      assert.equal(elPainResultText.textContent, sandbox.formatPainSentence(level));
      assert.equal(elPainResultSeverity.hidden, false);
      assert.equal(spokenCalls.length, 1);
      assert.equal(spokenCalls[0].text, sandbox.formatPainSentence(level));
    }

    assert.equal(fetchCalls, 0);
    assert.equal(xhrCalls, 0);
    assert.equal(swXhrCalls, 0);
  });

  it('copies pain-scale.js and pain-faces.js in Pages workflow assembly', () => {
    const workflow = read('.github/workflows/pages.yml');
    const copy = workflow.match(/for f in ([^;]+);/);
    assert.ok(copy, 'copy_app list missing in pages.yml');
    assert.match(copy[1], /\bpain-scale\.js\b/);
    assert.match(copy[1], /\bpain-faces\.js\b/);
  });

  it('includes pain-scale.js and pain-faces.js in scripts/build-offline.mjs', () => {
    const buildOffline = read('scripts/build-offline.mjs');
    assert.match(buildOffline, /pain-scale\.js/);
    assert.match(buildOffline, /pain-faces\.js/);
  });
});

describe('provenance documentation and clean shipped files', () => {
  it('ships docs/PAIN_SCALE_PROVENANCE.md with required statements', () => {
    const docPath = path.join(ROOT, 'docs', 'PAIN_SCALE_PROVENANCE.md');
    assert.ok(fs.existsSync(docPath), 'docs/PAIN_SCALE_PROVENANCE.md must exist');
    const doc = fs.readFileSync(docPath, 'utf8');
    assert.match(doc, /Ohgur Labs/);
    assert.match(doc, /original/i);
    assert.match(doc, /\b20\d{2}-\d{2}-\d{2}\b/, 'provenance doc must record creation date');
    assert.match(doc, /numeric rating/i);
    assert.match(doc, /method/i);
    assert.match(doc, /wong-baker/i);
    assert.match(doc, /fps-r/i);
    assert.match(doc, /flacc/i);
    assert.match(doc, /self-report/i);
    assert.match(doc, /not clinically validated/i);
    assert.match(doc, /does not diagnose/i);
  });

  it('contains no excluded third-party scale names in tracked shipped files', () => {
    const rootPainModules = fs.readdirSync(ROOT).filter((name) => /^pain-.*\.js$/.test(name));
    assert.ok(rootPainModules.includes('pain-scale.js'));
    assert.ok(rootPainModules.includes('pain-faces.js'));

    const shippedFiles = [
      'index.html',
      'app.js',
      'styles.css',
      'langs.js',
      'predictions.js',
      'sw.js',
      ...rootPainModules,
    ];

    for (const rel of shippedFiles) {
      const contents = read(rel);
      assert.doesNotMatch(
        contents,
        EXCLUDED_SCALE_PATTERN,
        `${rel} must not mention excluded third-party pain scales`,
      );
    }
  });
});
