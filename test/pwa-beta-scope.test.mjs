import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'https://example.test';
const MAIN = `${ORIGIN}/momma-voice/`;
const BETA = `${MAIN}beta/`;

let work;
let site;
let legacyWork;
let legacySite;
const read = (rel, siteDir = site) => fs.readFileSync(path.join(siteDir, rel), 'utf8');

// Exact activate/precache behavior deployed on origin/main (9a7db21, v1.1.6):
// evicts every cache !== CACHE_NAME unless dual-channel assembly scopes it.
const LEGACY_MAIN_SW = `const CACHE_NAME = 'momma-voice-v24';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './langs.js',
  './predictions.js',
  './search-vocab.js',
  './tts-neural.js',
  './app.js',
  './manifest.webmanifest',
  './icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  let isSameOrigin = false;
  try {
    isSameOrigin = new URL(event.request.url).origin === self.location.origin;
  } catch {
    isSameOrigin = false;
  }
  const isNavigation = event.request.mode === 'navigate';
  if (!isSameOrigin && !isNavigation) return;
  event.respondWith(
    fetch(event.request)
      .then((resp) => {
        if (isSameOrigin && resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        }
        return resp;
      })
      .catch((err) =>
        caches.match(event.request).then((cached) => {
          if (cached) return cached;
          if (isNavigation || isSameOrigin) return caches.match('./index.html');
          throw err;
        })
      )
  );
});
`;

function assembleDualChannel(prefix, mainSwOverride, workflowText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  for (const src of ['main-src', 'beta-src']) {
    fs.mkdirSync(path.join(dir, src));
    for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
      if (entry.isFile()) fs.copyFileSync(path.join(ROOT, entry.name), path.join(dir, src, entry.name));
    }
  }
  if (mainSwOverride !== undefined) {
    fs.writeFileSync(path.join(dir, 'main-src', 'sw.js'), mainSwOverride, 'utf8');
  }
  const workflow = workflowText ?? fs.readFileSync(path.join(ROOT, '.github/workflows/pages.yml'), 'utf8');
  const block = workflow.match(/- name: Assemble dual-branch site[^\n]*\n\s*run: \|\n([\s\S]*?)\n\s*- name: Setup Pages/);
  assert.ok(block, 'assembly step not found in pages.yml');
  try {
    execFileSync('bash', ['-c', block[1].replace(/^ {10}/gm, '')], { cwd: dir });
  } catch (err) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw err;
  }
  return { dir, siteDir: path.join(dir, '_site') };
}

// Run the real assembly script from pages.yml for both HEAD+HEAD and legacy origin/main+HEAD.
before(() => {
  ({ dir: work, siteDir: site } = assembleDualChannel('iris-pwa-'));
  ({ dir: legacyWork, siteDir: legacySite } = assembleDualChannel('iris-pwa-legacy-', LEGACY_MAIN_SW));
});

after(() => {
  fs.rmSync(work, { recursive: true, force: true });
  fs.rmSync(legacyWork, { recursive: true, force: true });
});

// Minimal service-worker host: real sw.js, in-memory CacheStorage, switchable network.
function loadWorker(swRel, scope, store = new Map(), siteDir = site) {
  const net = { online: true };
  const respond = (url) => {
    const rel = new URL(url).pathname.replace('/momma-voice/', '').replace(/(^|\/)$/, '$1index.html');
    const file = path.join(siteDir, rel);
    const ok = fs.existsSync(file);
    const body = ok ? fs.readFileSync(file, 'utf8') : '';
    const resp = { url, status: ok ? 200 : 404, type: 'basic', body, clone: () => resp };
    return resp;
  };
  const fetch = async (req) => {
    if (!net.online) throw new TypeError('offline');
    return respond(req.url);
  };
  const abs = (req) => new URL(typeof req === 'string' ? req : req.url, `${scope}sw.js`).href;
  const open = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    const cache = store.get(name);
    return {
      put: async (req, resp) => void cache.set(abs(req), resp),
      addAll: async (list) => {
        for (const item of list) {
          const resp = await fetch({ url: abs(item) });
          assert.equal(resp.status, 200, `precache asset missing: ${abs(item)}`);
          cache.set(abs(item), resp);
        }
      },
    };
  };
  const caches = {
    open: async (name) => open(name),
    keys: async () => [...store.keys()],
    delete: async (name) => store.delete(name),
    match: async (req) => {
      for (const cache of store.values()) if (cache.has(abs(req))) return cache.get(abs(req));
      return undefined;
    },
  };
  const handlers = {};
  const self = {
    location: new URL(`${scope}sw.js`),
    addEventListener: (type, fn) => { handlers[type] = fn; },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  vm.runInNewContext(read(swRel, siteDir), { self, caches, fetch, URL });

  const lifecycle = async (type) => {
    let done;
    handlers[type]({ waitUntil: (p) => { done = p; } });
    await done;
  };
  return {
    net,
    store,
    install: () => lifecycle('install'),
    activate: () => lifecycle('activate'),
    async request(url, mode = 'no-cors') {
      let response;
      handlers.fetch({ request: { url, mode, method: 'GET' }, respondWith: (p) => { response = p; } });
      return response;
    },
  };
}

describe('beta manifest and launch metadata', () => {
  it('resolves start_url, scope and icons beneath /beta/', () => {
    const manifest = JSON.parse(read('beta/manifest.webmanifest'));
    const manifestUrl = new URL('manifest.webmanifest', BETA);
    assert.equal(new URL(manifest.start_url, manifestUrl).href, `${BETA}index.html`);
    assert.equal(new URL(manifest.scope, manifestUrl).href, BETA);
    for (const icon of manifest.icons) {
      assert.ok(new URL(icon.src, manifestUrl).href.startsWith(BETA));
      assert.ok(fs.existsSync(path.join(site, 'beta', icon.src)));
    }
  });

  it('declares a standalone, beta-named app linked relatively from index.html', () => {
    const manifest = JSON.parse(read('beta/manifest.webmanifest'));
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.short_name, 'IRIS Beta');
    const html = read('beta/index.html');
    assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest"/);
    assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes"/);
    assert.match(html, /viewport-fit=cover/);
  });

  it('registers ./sw.js so the default scope is the beta directory', () => {
    const calls = [...read('beta/app.js').matchAll(/serviceWorker\.register\(([^)]*)\)/g)];
    assert.deepEqual(calls.map((c) => c[1]), ["'./sw.js'"]);
    const script = new URL('./sw.js', `${BETA}index.html`);
    assert.equal(new URL('./', script).href, BETA);
  });
});

describe('beta offline launch', () => {
  it('precaches every local module and linked asset the launch needs', async () => {
    const worker = loadWorker('beta/sw.js', BETA);
    await worker.install();
    const [cache] = worker.store.values();

    const needed = new Set([`${BETA}index.html`]);
    for (const [, ref] of read('beta/index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) {
      needed.add(new URL(ref, BETA).href);
    }
    for (const url of needed) {
      if (!url.endsWith('.js')) continue;
      const source = read(`beta/${url.slice(BETA.length)}`);
      for (const [, ref] of source.matchAll(/^(?:import|export)\b[^;]*?from\s*['"](\.[^'"]+)['"]/gm)) {
        needed.add(new URL(ref, url).href);
      }
    }
    assert.ok(needed.has(`${BETA}matrix.js`), 'transitive imports are followed');
    for (const url of needed) assert.ok(cache.has(url), `not precached: ${url}`);
  });

  it('serves the beta shell from cache when the network is gone', async () => {
    const store = new Map();
    const main = loadWorker('sw.js', MAIN, store);
    const beta = loadWorker('beta/sw.js', BETA, store);
    await beta.install();
    await beta.activate();
    await main.install();
    await main.activate();
    beta.net.online = false;

    for (const url of [`${BETA}index.html`, BETA, `${BETA}index.html?source=homescreen`]) {
      const resp = await beta.request(url, 'navigate');
      assert.ok(resp.url.startsWith(BETA), `${url} left beta scope: ${resp.url}`);
      assert.match(resp.body, /<title>IRIS \(Beta\)<\/title>/);
    }
    const script = await beta.request(`${BETA}app.js`);
    assert.equal(script.url, `${BETA}app.js`);
  });

  it('evicts momma-voice-v42-beta, preserves main cache, and runs pain screen offline with 6 faces, 0-10 selection, and zero fetch() calls', async () => {
    const store = new Map([
      ['momma-voice-v42', new Map([['https://example.test/momma-voice/index.html', { status: 200, body: 'main' }]])],
      ['momma-voice-v42-beta', new Map([['https://example.test/momma-voice/beta/index.html', { status: 200, body: 'old-beta' }]])],
      ['transformers-cache', new Map()],
    ]);
    const beta = loadWorker('beta/sw.js', BETA, store);
    await beta.install();
    await beta.activate();

    assert.equal(store.has('momma-voice-v42-beta'), false, 'old beta cache momma-voice-v42-beta must be evicted');
    assert.equal(store.has('momma-voice-v42'), true, 'main cache momma-voice-v42 must be preserved');
    assert.equal(store.has('transformers-cache'), true, 'transformers-cache must be preserved');
    assert.equal(store.has('momma-voice-v46-beta'), true, 'new beta cache momma-voice-v46-beta must exist');

    // Disable network and serve app shell + all pain-screen assets from cache.
    beta.net.online = false;
    const cachedAssets = {};
    for (const rel of [
      'index.html',
      'styles.css',
      'app.js',
      'langs.js',
      'predictions.js',
      'pain-scale.js',
      'pain-faces.js',
    ]) {
      const resp = await beta.request(`${BETA}${rel}`, rel === 'index.html' ? 'navigate' : 'no-cors');
      assert.ok(resp && resp.status === 200, `missing offline cached response for ${rel}`);
      assert.equal(resp.url, `${BETA}${rel}`, `offline response left beta scope for ${rel}`);
      assert.ok(resp.body.length > 0, `empty offline cached body for ${rel}`);
      cachedAssets[rel] = resp.body;
    }

    assert.match(cachedAssets['index.html'], /id="btn-pain"/);
    assert.match(cachedAssets['index.html'], /id="pain-panel"/);
    assert.doesNotMatch(cachedAssets['index.html'], /id="pain-modal"/);

    // Strip ES module import/export syntax so we execute the exact cached module bodies.
    const stripExports = (src) =>
      src
        .replace(/^export\s*\{[^}]*\}(?:\s*from\s*['"][^'"]+['"])?;?\s*/gm, '')
        .replace(/^export\s+/gm, '');
    const painScaleSrc = stripExports(cachedAssets['pain-scale.js']);
    const painFacesSrc = stripExports(
      cachedAssets['pain-faces.js'].replace(/^import\s+[\s\S]*?from\s+['"]\.\/pain-scale\.js['"];?\s*/gm, '')
    );
    const cachedApp = cachedAssets['app.js'];
    const openCloseStart = cachedApp.indexOf('function openModal(id)');
    const openCloseEnd = cachedApp.indexOf('function updateVolumeUI(');
    const painStart = cachedApp.indexOf('// ── Pain-Response Screen (0–10 Scale & Original SVG Faces) ──────────');
    const painEnd = cachedApp.indexOf("if ('serviceWorker' in navigator)");
    assert.ok(openCloseStart !== -1 && openCloseEnd > openCloseStart, 'missing openModal/closeModal in cached app.js');
    assert.ok(painStart !== -1 && painEnd > painStart, 'missing pain section in cached app.js');
    const openCloseSrc = cachedApp.slice(openCloseStart, openCloseEnd);
    const painSectionSrc = cachedApp.slice(painStart, painEnd);

    const makeHTMLCollection = (items) => new Proxy({
      get length() { return items.length; },
      item: (i) => items[i] ?? null,
      [Symbol.iterator]: () => items[Symbol.iterator](),
    }, {
      get(target, prop, receiver) {
        if (typeof prop === 'string' && /^(?:0|[1-9]\d*)$/.test(prop)) return items[Number(prop)];
        return Reflect.get(target, prop, receiver);
      },
    });

    const els = new Map();
    const makeEl = (tag = 'div', id = '') => {
      const attrs = new Map();
      const classes = new Set();
      const listeners = new Map();
      const childNodes = [];
      const children = makeHTMLCollection(childNodes);
      const el = {
        tagName: String(tag).toUpperCase(),
        id,
        type: '',
        hidden: false,
        disabled: false,
        textContent: '',
        dataset: {},
        get children() { return children; },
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
    const spokenCalls = [];
    const sandbox = {
      document: doc,
      prefs: { lang: 'en', history: [] },
      tokenObjects: [{ text: 'I need' }, { text: 'water' }],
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
        throw new Error('offline pain screen must not call fetch()');
      },
    };

    vm.createContext(sandbox);
    vm.runInContext(`${painScaleSrc}\n${painFacesSrc}\n${openCloseSrc}\n${painSectionSrc}`, sandbox);

    // Open inline pain panel while offline.
    elBtnPain.click();
    assert.equal(elPainPanel.hidden, false, '#pain-panel must open inline offline');
    assert.equal(elGrid.hidden, true, '#tile-grid must hide while #pain-panel is open');
    assert.equal(sandbox.painSelectedLevel, null, 'opening #pain-panel must not preselect a value');

    // Default ('faces'): only 6 faces visible, never both
    assert.equal(elPainFaceRow.hidden, false);
    assert.equal(elPainNumberGrid.hidden, true);
    assert.equal(elPainNumberGrid.children.length, 0);
    const faces = [...elPainFaceRow.children];
    assert.equal(faces.length, 6, 'all 6 inline SVG faces must render offline');
    for (const faceBtn of faces) {
      const art = [...faceBtn.children].find((c) => c.className === 'pain-face-art');
      assert.ok(art && art.innerHTML.includes('<svg') && art.innerHTML.includes('role="img"'), 'face must contain inline SVG');
    }

    // Switch to 'numbers': only 0-10 numbers visible, never both
    sandbox.prefs.painScaleStyle = 'numbers';
    sandbox.renderPainPanelContent();
    assert.equal(elPainFaceRow.hidden, true);
    assert.equal(elPainFaceRow.children.length, 0);
    assert.equal(elPainNumberGrid.hidden, false);
    const nums = [...elPainNumberGrid.children];
    assert.equal(nums.length, 11, 'all numbers 0-10 must render offline');
    for (let level = 0; level <= 10; level += 1) {
      spokenCalls.length = 0;
      nums[level].click();
      assert.equal(sandbox.painSelectedLevel, level);
      assert.equal(elPainResult.dataset.band, sandbox.getPainSeverity(level));
      assert.equal(elPainResultText.textContent, sandbox.formatPainSentence(level));
      assert.equal(elPainResultSeverity.hidden, false);
      assert.equal(spokenCalls.length, 1);
      assert.equal(spokenCalls[0].text, sandbox.formatPainSentence(level));
    }

    assert.equal(fetchCalls, 0, 'opening #pain-panel and selecting 0-10 must make zero fetch() calls');
  });
});

describe('beta cache isolation', () => {
  const version = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/CACHE_NAME = '([^']+)'/)[1];
  const seeded = () => new Map(
    ['momma-voice-v30', 'momma-voice-v30-beta', version, `${version}-beta`, 'transformers-cache']
      .map((name) => [name, new Map()]),
  );

  it('suffixes only the beta cache name', () => {
    assert.match(read('sw.js'), new RegExp(`CACHE_NAME = '${version}';`));
    assert.match(read('beta/sw.js'), new RegExp(`CACHE_NAME = '${version}-beta';`));
  });

  it('main activation evicts only old main caches', async () => {
    const worker = loadWorker('sw.js', MAIN, seeded());
    await worker.activate();
    assert.deepEqual(
      [...worker.store.keys()].sort(),
      ['momma-voice-v30-beta', version, `${version}-beta`, 'transformers-cache'].sort(),
    );
  });

  it('beta activation evicts only old beta caches', async () => {
    const worker = loadWorker('beta/sw.js', BETA, seeded());
    await worker.activate();
    assert.deepEqual(
      [...worker.store.keys()].sort(),
      ['momma-voice-v30', version, `${version}-beta`, 'transformers-cache'].sort(),
    );
  });

  it('scopes legacy origin/main (9a7db21) worker during assembly so it cannot delete beta caches', async () => {
    const assembledMainSw = read('sw.js', legacySite);
    assert.match(assembledMainSw, /CACHE_NAME = 'momma-voice-v24';/);
    assert.doesNotMatch(assembledMainSw, /keys\.filter\(\(k\)\s*=>\s*k\s*!==\s*CACHE_NAME\)/);

    const store = new Map(
      ['momma-voice-v23', 'momma-voice-v24', 'momma-voice-v30-beta', `${version}-beta`, 'transformers-cache']
        .map((name) => [name, new Map()]),
    );
    const legacyMain = loadWorker('sw.js', MAIN, store, legacySite);
    await legacyMain.activate();
    assert.deepEqual(
      [...store.keys()].sort(),
      ['momma-voice-v24', 'momma-voice-v30-beta', `${version}-beta`, 'transformers-cache'].sort(),
    );
  });

  it('keeps beta launching offline after visiting assembled legacy origin/main (9a7db21)', async () => {
    const store = new Map();
    const legacyMain = loadWorker('sw.js', MAIN, store, legacySite);
    const beta = loadWorker('beta/sw.js', BETA, store, legacySite);

    // Install and activate beta first, then visit/activate main on the same origin.
    await beta.install();
    await beta.activate();
    await legacyMain.install();
    await legacyMain.activate();

    assert.ok(store.has(`${version}-beta`), 'beta cache must survive main activation');
    assert.ok(store.has('momma-voice-v24'), 'main cache must stay present');

    beta.net.online = false;
    for (const url of [`${BETA}index.html`, BETA, `${BETA}index.html?source=homescreen`]) {
      const resp = await beta.request(url, 'navigate');
      assert.ok(resp, `missing offline response for ${url}`);
      assert.ok(resp.url.startsWith(BETA), `${url} left beta scope: ${resp.url}`);
      assert.match(resp.body, /<title>IRIS \(Beta\)<\/title>/);
    }
    const script = await beta.request(`${BETA}app.js`);
    assert.ok(script, 'beta app.js must remain cached offline');
    assert.equal(script.url, `${BETA}app.js`);
  });

  it('refuses to assemble a main worker the guard cannot stop from deleting beta caches', () => {
    const unrecognized = LEGACY_MAIN_SW.replace(
      'keys.filter((k) => k !== CACHE_NAME)',
      'keys.filter((key) => key !== CACHE_NAME)',
    );
    assert.throws(
      () => assembleDualChannel('iris-pwa-unsafe-', unrecognized),
      /can delete beta caches/,
    );
  });

  it('refuses to assemble when matrix.js is omitted from the copy list', () => {
    const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/pages.yml'), 'utf8');
    const copy = workflow.match(/for f in [^;\n]+/);
    assert.ok(copy, 'copy list not found');
    assert.match(copy[0], /\bmatrix\.js\b/);
    const stripped = workflow.replace(copy[0], copy[0].replace(/\s*\bmatrix\.js\b/, ''));
    assert.doesNotMatch(stripped, /for f in [^;\n]*\bmatrix\.js\b/);
    assert.throws(
      () => assembleDualChannel('iris-pwa-omit-matrix-', undefined, stripped),
      /refusing to deploy: precached assets missing:[\s\S]*matrix\.js/,
    );
  });

  it('keeps legacy origin/main cache intact when HEAD beta activates', async () => {
    const store = new Map(
      ['momma-voice-v24', 'momma-voice-v30-beta', `${version}-beta`, 'transformers-cache']
        .map((name) => [name, new Map()]),
    );
    const beta = loadWorker('beta/sw.js', BETA, store, legacySite);
    await beta.activate();
    assert.deepEqual(
      [...store.keys()].sort(),
      ['momma-voice-v24', `${version}-beta`, 'transformers-cache'].sort(),
    );
  });
});
