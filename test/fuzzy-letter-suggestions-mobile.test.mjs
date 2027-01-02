import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const MOBILE_VIEWPORT = {
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true,
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.wasm': 'application/wasm',
};

function findChromiumBinary() {
  const envPath = process.env.CHROME_PATH;
  if (envPath && fs.existsSync(envPath)) return envPath;

  const pwBase = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (fs.existsSync(pwBase)) {
    try {
      const entries = fs.readdirSync(pwBase).sort().reverse();
      for (const entry of entries) {
        if (!entry.startsWith('chromium-')) continue;
        const dir = path.join(pwBase, entry);
        for (const sub of fs.readdirSync(dir)) {
          if (!sub.startsWith('chrome-linux')) continue;
          const candidate = path.join(dir, sub, 'chrome');
          if (fs.existsSync(candidate)) return candidate;
        }
      }
      for (const entry of entries) {
        if (!entry.startsWith('chromium_headless_shell-')) continue;
        const dir = path.join(pwBase, entry);
        for (const sub of fs.readdirSync(dir)) {
          if (!sub.startsWith('chrome-headless-shell-linux')) continue;
          const candidate = path.join(dir, sub, 'chrome-headless-shell');
          if (fs.existsSync(candidate)) return candidate;
        }
      }
    } catch {
      // ignore unreadable cache directory
    }
  }

  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const name of ['chromium-browser', 'chromium', 'google-chrome']) {
    for (const dir of pathDirs) {
      const candidate = path.join(dir, name);
      try {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
      } catch {
        // continue
      }
    }
  }

  throw new Error('Could not find Chromium/Chrome binary. Set CHROME_PATH or install chromium-browser.');
}

function startStaticServer(rootDir) {
  const resolvedRoot = path.resolve(rootDir);
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    let relPath = decodeURIComponent(reqUrl.pathname);
    if (relPath === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (relPath === '/') relPath = '/index.html';
    const filePath = path.resolve(resolvedRoot, '.' + relPath);
    if (!filePath.startsWith(resolvedRoot + path.sep) && filePath !== resolvedRoot) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
      return;
    }
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(data);
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        url: `http://127.0.0.1:${addr.port}/`,
        close: () => new Promise((res) => server.close(() => res())),
      });
    });
  });
}

async function tryImportPlaywright() {
  for (const modName of ['playwright', 'playwright-core']) {
    try {
      const mod = await import(modName);
      if (mod?.chromium?.launch) return mod;
    } catch {
      // Not installed; fall back to direct CDP launch.
    }
  }
  return null;
}

function waitForDevToolsEndpoint(proc, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chromium DevTools endpoint. stderr:\n${buffer}`));
    }, timeoutMs);

    const onData = (chunk) => {
      buffer += chunk.toString('utf8');
      const match = buffer.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        proc.stderr.off('data', onData);
        resolve(match[1]);
      }
    };

    proc.stderr.on('data', onData);
    proc.once('exit', (code, signal) => {
      clearTimeout(timer);
      reject(new Error(`Chromium exited prematurely (code=${code}, signal=${signal}). stderr:\n${buffer}`));
    });
  });
}

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    const listeners = new Map();
    let closed = false;

    const cleanup = (err) => {
      if (closed) return;
      closed = true;
      for (const [, p] of pending) {
        clearTimeout(p.timer);
        p.reject(err || new Error('CDP WebSocket closed'));
      }
      pending.clear();
    };

    ws.addEventListener('open', () => {
      resolve({
        send(method, params = {}, timeoutMs = 15000) {
          if (closed) return Promise.reject(new Error(`CDP closed before ${method}`));
          const id = nextId++;
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              pending.delete(id);
              rej(new Error(`CDP timeout on ${method}`));
            }, timeoutMs);
            pending.set(id, { resolve: res, reject: rej, timer });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        on(eventName, handler) {
          if (!listeners.has(eventName)) listeners.set(eventName, new Set());
          listeners.get(eventName).add(handler);
        },
        off(eventName, handler) {
          listeners.get(eventName)?.delete(handler);
        },
        close() {
          if (closed) return;
          cleanup(new Error('CDP client closed'));
          try { ws.close(); } catch {}
        },
      });
    });

    ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (typeof msg.id === 'number') {
        const entry = pending.get(msg.id);
        if (!entry) return;
        pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) entry.reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
        else entry.resolve(msg.result);
      } else if (msg.method) {
        const handlers = listeners.get(msg.method);
        if (handlers) {
          for (const h of handlers) {
            try { h(msg.params); } catch {}
          }
        }
      }
    });

    ws.addEventListener('error', (err) => {
      if (!closed && pending.size === 0) reject(new Error(`CDP WebSocket error: ${err?.message || err}`));
      cleanup(new Error('CDP WebSocket error'));
    });

    ws.addEventListener('close', () => cleanup(new Error('CDP WebSocket closed')));
  });
}

async function launchBrowserSession(chromePath, pageUrl) {
  const pw = await tryImportPlaywright();
  if (pw) {
    const browser = await pw.chromium.launch({
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--mute-audio'],
    });
    const context = await browser.newContext({
      viewport: { width: MOBILE_VIEWPORT.width, height: MOBILE_VIEWPORT.height },
      deviceScaleFactor: MOBILE_VIEWPORT.deviceScaleFactor,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err?.message || err)));
    await page.goto(pageUrl, { waitUntil: 'load' });
    await page.waitForSelector('#inline-letter-input');
    await page.waitForSelector('#tile-grid .word-tile');

    return {
      pageErrors,
      async evaluate(fnOrExpr) {
        return page.evaluate(fnOrExpr);
      },
      async focusInlineInput() {
        await page.locator('#inline-letter-input').focus();
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      },
      async clearAndType(text) {
        const input = page.locator('#inline-letter-input');
        await input.focus();
        await input.fill('');
        await page.keyboard.type(text);
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 40)))));
      },
      async close() {
        await browser.close();
      },
    };
  }

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'iris-fuzzy-mobile-'));
  const isHeadlessShell = path.basename(chromePath).includes('headless-shell');
  const args = [
    ...(isHeadlessShell ? [] : ['--headless=new']),
    '--disable-gpu',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-sync',
    '--disable-default-apps',
    '--mute-audio',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ];

  const proc = spawn(chromePath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const stopProc = async () => {
    try {
      if (proc.exitCode === null && !proc.killed) {
        proc.kill('SIGTERM');
        await new Promise((res) => {
          const t = setTimeout(() => {
            try { proc.kill('SIGKILL'); } catch {}
            res();
          }, 2000);
          proc.once('exit', () => {
            clearTimeout(t);
            res();
          });
        });
      }
    } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  };

  try {
    const browserWsUrl = await waitForDevToolsEndpoint(proc);
    const httpPort = new URL(browserWsUrl).port;
    let targetWsUrl = '';
    for (let attempt = 0; attempt < 25; attempt++) {
      const resp = await fetch(`http://127.0.0.1:${httpPort}/json/list`);
      const targets = await resp.json();
      const pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) {
        targetWsUrl = pageTarget.webSocketDebuggerUrl;
        break;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    if (!targetWsUrl) throw new Error('Could not find Chromium page target WebSocket URL');

    const cdp = await createCdpClient(targetWsUrl);
    const pageErrors = [];
    cdp.on('Runtime.exceptionThrown', (params) => {
      const text = params?.exceptionDetails?.exception?.description
        || params?.exceptionDetails?.text
        || 'Unknown page exception';
      pageErrors.push(text);
    });

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: MOBILE_VIEWPORT.width,
      height: MOBILE_VIEWPORT.height,
      deviceScaleFactor: MOBILE_VIEWPORT.deviceScaleFactor,
      mobile: MOBILE_VIEWPORT.mobile,
    });
    await cdp.send('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 5,
    });

    const loadDone = new Promise((resolve) => {
      const onLoad = () => {
        cdp.off('Page.loadEventFired', onLoad);
        resolve();
      };
      cdp.on('Page.loadEventFired', onLoad);
    });
    await cdp.send('Page.navigate', { url: pageUrl });
    await loadDone;

    const evalJson = async (expression) => {
      const result = await cdp.send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (result.exceptionDetails) {
        const msg = result.exceptionDetails.exception?.description
          || result.exceptionDetails.text
          || 'Evaluation failed';
        throw new Error(`Browser eval error: ${msg}`);
      }
      return result.result?.value;
    };

    const settle = async (delayMs = 40) => {
      await evalJson(
        `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, ${delayMs}))))`
      );
    };

    const deadline = Date.now() + 10000;
    let ready = false;
    while (Date.now() < deadline) {
      ready = await evalJson(
        `Boolean(document.querySelector('#inline-letter-input') && document.querySelector('#tile-grid .word-tile'))`
      );
      if (ready) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    if (!ready) throw new Error('Timed out waiting for IRIS UI to render');

    return {
      pageErrors,
      async evaluate(fnOrExpr) {
        const expr = typeof fnOrExpr === 'function' ? `(${fnOrExpr.toString()})()` : String(fnOrExpr);
        return evalJson(expr);
      },
      async focusInlineInput() {
        await evalJson(`(() => {
          const input = document.getElementById('inline-letter-input');
          if (!input) throw new Error('Missing #inline-letter-input');
          input.focus();
          input.click();
        })()`);
        await settle(50);
      },
      async clearAndType(text) {
        await evalJson(`(() => {
          const clearBtn = document.getElementById('btn-inline-filter-clear');
          const input = document.getElementById('inline-letter-input');
          if (clearBtn && !clearBtn.hidden) {
            clearBtn.click();
          } else if (input && input.value) {
            input.value = '';
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
          if (input) input.focus();
        })()`);
        await settle(30);
        for (const ch of text) {
          await cdp.send('Input.insertText', { text: ch });
        }
        await settle(60);
      },
      async close() {
        cdp.close();
        await stopProc();
      },
    };
  } catch (err) {
    await stopProc();
    throw err;
  }
}

function inspectSuggestionsAndLayout() {
  const round2 = (n) => Math.round(n * 100) / 100;
  const docEl = document.documentElement;
  const body = document.body;
  const input = document.getElementById('inline-letter-input');
  const searchBar = document.getElementById('search-bar');
  const strip = document.getElementById('search-word-options');

  const stripRect = strip ? strip.getBoundingClientRect() : null;
  const stripStyle = strip ? getComputedStyle(strip) : null;
  const optionEls = strip ? [...strip.querySelectorAll('.search-word-option')] : [];

  const options = optionEls.map((btn, index) => {
    const r = btn.getBoundingClientRect();
    const cs = getComputedStyle(btn);
    return {
      index,
      text: (btn.textContent || '').trim(),
      rawText: btn.textContent || '',
      customInsert: btn.dataset.customInsert === 'true',
      insertText: btn.dataset.insertText || '',
      textOverflow: cs.textOverflow,
      whiteSpace: cs.whiteSpace,
      scrollWidth: round2(btn.scrollWidth),
      clientWidth: round2(btn.clientWidth),
      scrollHeight: round2(btn.scrollHeight),
      clientHeight: round2(btn.clientHeight),
      rect: {
        top: round2(r.top),
        bottom: round2(r.bottom),
        left: round2(r.left),
        right: round2(r.right),
        width: round2(r.width),
        height: round2(r.height),
      },
    };
  });

  return {
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio,
    docScrollWidth: docEl.scrollWidth,
    docClientWidth: docEl.clientWidth,
    bodyScrollWidth: body.scrollWidth,
    bodyClientWidth: body.clientWidth,
    inputValue: input ? input.value : null,
    inputPlaceholder: input ? input.placeholder : null,
    activeElementId: document.activeElement?.id || null,
    searchBarHidden: Boolean(searchBar?.hidden),
    strip: stripRect
      ? {
          overflowX: stripStyle?.overflowX || '',
          scrollWidth: round2(strip.scrollWidth),
          clientWidth: round2(strip.clientWidth),
          rect: {
            top: round2(stripRect.top),
            bottom: round2(stripRect.bottom),
            left: round2(stripRect.left),
            right: round2(stripRect.right),
            width: round2(stripRect.width),
            height: round2(stripRect.height),
          },
        }
      : null,
    options,
  };
}

function assertCleanMobileSuggestionStrip(snapshot, { typed, expectedWord }) {
  assert.equal(snapshot.innerWidth, MOBILE_VIEWPORT.width, `Expected 390px viewport width, got ${snapshot.innerWidth}`);
  assert.equal(snapshot.innerHeight, MOBILE_VIEWPORT.height, `Expected 844px viewport height, got ${snapshot.innerHeight}`);
  assert.equal(
    snapshot.devicePixelRatio,
    MOBILE_VIEWPORT.deviceScaleFactor,
    `Expected deviceScaleFactor ${MOBILE_VIEWPORT.deviceScaleFactor}, got ${snapshot.devicePixelRatio}`
  );
  assert.equal(snapshot.inputPlaceholder, 'Type letter…', `Expected #inline-letter-input placeholder "Type letter…", got "${snapshot.inputPlaceholder}"`);
  assert.equal(snapshot.activeElementId, 'inline-letter-input', `Expected #inline-letter-input to stay focused, got "${snapshot.activeElementId}"`);
  assert.equal(snapshot.inputValue, typed, `Expected #inline-letter-input value "${typed}", got "${snapshot.inputValue}"`);
  assert.equal(snapshot.searchBarHidden, false, `#search-bar should be visible when typing "${typed}"`);
  assert.ok(snapshot.strip, '#search-word-options must exist and have layout bounds');
  assert.ok(snapshot.strip.rect.width > 0 && snapshot.strip.rect.height > 0, '#search-word-options must be visible');

  // Assert zero page horizontal overflow
  assert.ok(
    snapshot.docScrollWidth <= snapshot.docClientWidth + 1,
    `Document overflows horizontally for "${typed}": scrollWidth=${snapshot.docScrollWidth} > clientWidth=${snapshot.docClientWidth}`
  );
  assert.ok(
    snapshot.bodyScrollWidth <= snapshot.bodyClientWidth + 1,
    `Body overflows horizontally for "${typed}": scrollWidth=${snapshot.bodyScrollWidth} > clientWidth=${snapshot.bodyClientWidth}`
  );

  // Assert #search-word-options stays within viewport horizontally (internal horizontal scrolling is allowed)
  assert.ok(
    snapshot.strip.rect.left >= -1,
    `#search-word-options extends past left viewport edge for "${typed}": left=${snapshot.strip.rect.left}`
  );
  assert.ok(
    snapshot.strip.rect.right <= snapshot.innerWidth + 1,
    `#search-word-options extends past right viewport edge for "${typed}": right=${snapshot.strip.rect.right} > innerWidth=${snapshot.innerWidth}`
  );
  assert.ok(
    snapshot.strip.overflowX === 'auto' || snapshot.strip.overflowX === 'scroll',
    `#search-word-options should allow horizontal scroll, got overflowX="${snapshot.strip.overflowX}"`
  );

  // Assert expected fuzzy suggestion and Use "<typed>" control are rendered
  const labels = snapshot.options.map((o) => o.text);
  assert.ok(
    labels.some((l) => l.toLowerCase() === expectedWord.toLowerCase()),
    `Expected #search-word-options for "${typed}" to include "${expectedWord}", got: ${labels.slice(0, 12).join(', ')}`
  );

  const expectedUseLabel = `Use "${typed}"`;
  const useOpt = snapshot.options.find((o) => o.text === expectedUseLabel);
  assert.ok(
    useOpt,
    `Expected #search-word-options for "${typed}" to include ${expectedUseLabel}, got: ${labels.slice(0, 12).join(', ')}`
  );
  assert.equal(useOpt.customInsert, true, `${expectedUseLabel} button should have data-custom-insert="true"`);
  assert.equal(useOpt.insertText, typed, `${expectedUseLabel} button should have data-insert-text="${typed}"`);

  // Assert every .search-word-option stays inside the strip vertically and is not clipped by ellipsis
  for (const opt of snapshot.options) {
    assert.ok(opt.text.length > 0, `Option #${opt.index} must have non-empty label text`);
    assert.ok(
      opt.rect.width > 0 && opt.rect.height > 0,
      `Option "${opt.text}" must have non-zero size (${JSON.stringify(opt.rect)})`
    );
    assert.ok(
      opt.rect.top >= snapshot.strip.rect.top - 1,
      `Option "${opt.text}" top (${opt.rect.top}) overflows strip top (${snapshot.strip.rect.top})`
    );
    assert.ok(
      opt.rect.bottom <= snapshot.strip.rect.bottom + 1,
      `Option "${opt.text}" bottom (${opt.rect.bottom}) overflows strip bottom (${snapshot.strip.rect.bottom})`
    );
    assert.notEqual(
      opt.textOverflow,
      'ellipsis',
      `Option "${opt.text}" must not clip label with text-overflow: ellipsis`
    );
    assert.ok(
      opt.scrollWidth <= opt.clientWidth + 1,
      `Option "${opt.text}" label overflows button width (scrollWidth=${opt.scrollWidth} > clientWidth=${opt.clientWidth})`
    );
    assert.ok(
      opt.scrollHeight <= opt.clientHeight + 1,
      `Option "${opt.text}" label overflows button height (scrollHeight=${opt.scrollHeight} > clientHeight=${opt.clientHeight})`
    );
  }
}

describe('Mobile browser check: fuzzy Type-a-letter suggestions render cleanly', () => {
  let server = null;
  let session = null;

  before(async () => {
    const chromePath = findChromiumBinary();
    server = await startStaticServer(ROOT_DIR);
    session = await launchBrowserSession(chromePath, `${server.url}index.html`);
  });

  after(async () => {
    if (session) await session.close();
    if (server) await server.close();
  });

  it('renders fuzzy suggestions for "watte" and "considdered" at 390x844 mobile viewport with zero overflow', async () => {
    await session.focusInlineInput();

    await session.clearAndType('watte');
    const watteSnap = await session.evaluate(inspectSuggestionsAndLayout);
    assertCleanMobileSuggestionStrip(watteSnap, {
      typed: 'watte',
      expectedWord: 'water',
    });

    await session.clearAndType('considdered');
    const consideredSnap = await session.evaluate(inspectSuggestionsAndLayout);
    assertCleanMobileSuggestionStrip(consideredSnap, {
      typed: 'considdered',
      expectedWord: 'considered',
    });

    assert.deepEqual(
      session.pageErrors,
      [],
      `Expected zero browser page errors, got: ${session.pageErrors.join(' | ')}`
    );
  });
});
