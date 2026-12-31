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
const read = (rel) => fs.readFileSync(path.join(site, rel), 'utf8');

// Run the real assembly script from pages.yml (both channels from this checkout).
before(() => {
  work = fs.mkdtempSync(path.join(os.tmpdir(), 'iris-pwa-'));
  for (const src of ['main-src', 'beta-src']) {
    fs.mkdirSync(path.join(work, src));
    for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
      if (entry.isFile()) fs.copyFileSync(path.join(ROOT, entry.name), path.join(work, src, entry.name));
    }
  }
  const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/pages.yml'), 'utf8');
  const block = workflow.match(/- name: Assemble dual-branch site[^\n]*\n\s*run: \|\n([\s\S]*?)\n\s*- name: Setup Pages/);
  assert.ok(block, 'assembly step not found in pages.yml');
  execFileSync('bash', ['-c', block[1].replace(/^ {10}/gm, '')], { cwd: work });
  site = path.join(work, '_site');
});

after(() => fs.rmSync(work, { recursive: true, force: true }));

// Minimal service-worker host: real sw.js, in-memory CacheStorage, switchable network.
function loadWorker(swRel, scope, store = new Map()) {
  const net = { online: true };
  const respond = (url) => {
    const rel = new URL(url).pathname.replace('/momma-voice/', '').replace(/(^|\/)$/, '$1index.html');
    const file = path.join(site, rel);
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
  vm.runInNewContext(read(swRel), { self, caches, fetch, URL });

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
    await main.install();
    await beta.install();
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
});
