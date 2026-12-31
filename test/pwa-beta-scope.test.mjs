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
