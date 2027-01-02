#!/usr/bin/env node
// IRIS — Pain-Response Screen Evidence Capture (Raw CDP, zero new npm dependencies)
// Reuses the findChromiumBinary(), startStaticServer(), waitForDevToolsEndpoint(),
// and raw WebSocket CDP client approach from scripts/audit-chains.mjs.
//
// Usage: node scripts/capture-pain-evidence.mjs [--strict]

import { execFileSync } from 'node:child_process';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');
export const EVIDENCE_DIR = path.join(ROOT_DIR, 'docs', 'pain-scale-evidence');
export const MANIFEST_PATH = path.join(EVIDENCE_DIR, 'manifest.json');

export const MIN_TAP_TARGET_PX = 48;
export const WCAG_AA_NORMAL = 4.5;
export const WCAG_AA_LARGE = 3.0;
export const STORAGE_KEY = 'momma-voice-state-v2';

export const VIEWPORTS = [
  { name: 'zfold-folded', label: 'Z Fold (folded, 344×882)', width: 344, height: 882, deviceScaleFactor: 2, mobile: true },
  { name: 'zfold-unfolded', label: 'Z Fold (unfolded, 768×820)', width: 768, height: 820, deviceScaleFactor: 1, mobile: false },
  { name: 'ipad', label: 'iPad (1180×820)', width: 1180, height: 820, deviceScaleFactor: 1, mobile: false },
  { name: 'iphone', label: 'iPhone (390×690)', width: 390, height: 690, deviceScaleFactor: 2, mobile: true },
];

export const THEMES = ['classic', 'night'];

export const STATES = [
  { id: 'main', label: 'Main screen showing #btn-pain', modalOpen: false, painStyle: 'faces', selectLevel: null, expectedBand: null },
  { id: 'unselected', label: 'Inline pain panel unselected (faces style)', modalOpen: true, painStyle: 'faces', selectLevel: null, expectedBand: 'empty' },
  { id: 'band-none', label: 'Inline pain panel level 0 (none, faces style)', modalOpen: true, painStyle: 'faces', selectLevel: 0, expectedBand: 'none' },
  { id: 'band-mild', label: 'Inline pain panel level 2 (mild, faces style)', modalOpen: true, painStyle: 'faces', selectLevel: 2, expectedBand: 'mild' },
  { id: 'band-moderate', label: 'Inline pain panel level 5 (moderate, numbers style)', modalOpen: true, painStyle: 'numbers', selectLevel: 5, expectedBand: 'moderate' },
  { id: 'band-severe', label: 'Inline pain panel level 8 (severe, numbers style)', modalOpen: true, painStyle: 'numbers', selectLevel: 8, expectedBand: 'severe' },
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.wasm': 'application/wasm',
};

export function findChromiumBinary() {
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
  throw new Error('Could not find Chromium/Chrome binary. Set CHROME_PATH or install Chromium under ~/.cache/ms-playwright.');
}

export function formatChromiumBinaryForManifest(chromePath) {
  if (!chromePath) return 'unknown';
  const normalized = path.resolve(chromePath);
  const homeDir = path.resolve(os.homedir());
  if (normalized === homeDir) return '~';
  if (normalized.startsWith(homeDir + path.sep)) {
    const rel = path.relative(homeDir, normalized).split(path.sep).join('/');
    return `~/${rel}`;
  }
  const unixHomeMatch = normalized.match(/^\/(?:home|Users)\/[^/]+(\/.*)$/);
  if (unixHomeMatch) {
    return `~${unixHomeMatch[1]}`;
  }
  return normalized;
}

export function startStaticServer(rootDir) {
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
        port: addr.port,
        close: () => new Promise((res) => server.close(() => res())),
      });
    });
  });
}

export function waitForDevToolsEndpoint(proc, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chromium DevTools endpoint. stderr:\n${buffer}`));
    }, timeoutMs);

    const onExit = (code, signal) => {
      clearTimeout(timer);
      reject(new Error(`Chromium exited early (code=${code}, signal=${signal}). stderr:\n${buffer}`));
    };

    const onData = (chunk) => {
      buffer += chunk.toString('utf8');
      const match = buffer.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        proc.stderr.off('data', onData);
        proc.off('exit', onExit);
        resolve(match[1]);
      }
    };

    proc.stderr.on('data', onData);
    proc.once('exit', onExit);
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

async function launchChromium(chromePath) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'iris-pain-evidence-'));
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
  const close = async () => {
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
    for (let attempt = 0; attempt < 20; attempt++) {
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
    return {
      cdp,
      async shutdown() {
        cdp.close();
        await close();
      },
    };
  } catch (err) {
    await close();
    throw err;
  }
}

async function evalJson(cdp, expression, { userGesture = false } = {}) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
    userGesture,
  });
  if (result.exceptionDetails) {
    const msg = result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'Evaluation failed';
    throw new Error(`Browser eval error: ${msg}`);
  }
  return result.result?.value;
}

async function settleLayout(cdp) {
  await evalJson(cdp, `new Promise((resolve) => {
    const finish = () => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 100)));
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(finish, finish);
    } else {
      finish();
    }
  })`);
}

async function waitForAppReady(cdp, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ready = await evalJson(
      cdp,
      `Boolean(document.querySelector('#tile-grid .word-tile') && document.querySelector('#btn-pain') && document.querySelector('#btn-theme'))`
    );
    if (ready) return;
    await new Promise((r) => setTimeout(r, 60));
  }
  throw new Error('Timed out waiting for IRIS UI to render');
}

export function parsePngDimensions(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 24) {
    throw new Error('Invalid PNG buffer: too short');
  }
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!buffer.subarray(0, 8).equals(pngSignature)) {
    throw new Error('Invalid PNG signature');
  }
  const chunkType = buffer.subarray(12, 16).toString('ascii');
  if (chunkType !== 'IHDR') {
    throw new Error(`Expected IHDR chunk, got ${chunkType}`);
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

export function sha256Buffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function sha256File(filePath) {
  return sha256Buffer(fs.readFileSync(filePath));
}

function gitCommand(args) {
  return execFileSync('git', args, { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
}

export function screenshotFileName(viewportName, theme, stateId) {
  return `${viewportName}__${theme}__${stateId}.png`;
}

// Browser-side helper source injected into each measurement evaluation.
const BROWSER_MEASURE_HELPERS = `
function parseRgba(input) {
  if (!input || input === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  const s = String(input).trim();
  const rgbMatch = s.match(/^rgba?\\(\\s*([\\d.]+)[,\\s]+([\\d.]+)[,\\s]+([\\d.]+)(?:\\s*[,/]\\s*([\\d.]+%?))?\\s*\\)$/i);
  if (rgbMatch) {
    let a = 1;
    if (rgbMatch[4] !== undefined) {
      a = rgbMatch[4].endsWith('%') ? parseFloat(rgbMatch[4]) / 100 : parseFloat(rgbMatch[4]);
    }
    return {
      r: Math.max(0, Math.min(255, parseFloat(rgbMatch[1]))),
      g: Math.max(0, Math.min(255, parseFloat(rgbMatch[2]))),
      b: Math.max(0, Math.min(255, parseFloat(rgbMatch[3]))),
      a: Math.max(0, Math.min(1, a)),
    };
  }
  // Fallback via offscreen 1x1 canvas for any modern CSS color syntax.
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = s;
  ctx.fillRect(0, 0, 1, 1);
  const d = ctx.getImageData(0, 0, 1, 1).data;
  return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
}

function blendOver(fg, bg) {
  const outA = fg.a + bg.a * (1 - fg.a);
  if (outA <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  return {
    r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / outA,
    g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / outA,
    b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / outA,
    a: outA,
  };
}

function toHex(c) {
  const h = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
  return ('#' + h(c.r) + h(c.g) + h(c.b)).toUpperCase();
}

function linearizeChannel(v) {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(c) {
  return 0.2126 * linearizeChannel(c.r) + 0.7152 * linearizeChannel(c.g) + 0.0722 * linearizeChannel(c.b);
}

function contrastRatio(fg, bg) {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function getEffectiveOpacity(el) {
  let op = 1;
  let cur = el;
  while (cur && cur.nodeType === 1) {
    const cs = getComputedStyle(cur);
    const val = parseFloat(cs.opacity);
    if (Number.isFinite(val)) op *= val;
    cur = cur.parentElement;
  }
  return op;
}

function getCompositedBackground(el) {
  // Build ancestor chain from element up to root, then composite from root down over opaque white.
  const chain = [];
  let cur = el;
  while (cur && cur.nodeType === 1) {
    chain.push(cur);
    cur = cur.parentElement;
  }
  chain.reverse();
  let bg = { r: 255, g: 255, b: 255, a: 1 };
  let hasBgImage = false;
  for (const node of chain) {
    const cs = getComputedStyle(node);
    if (cs.backgroundImage && cs.backgroundImage !== 'none') hasBgImage = true;
    const nodeOpacity = Number.isFinite(parseFloat(cs.opacity)) ? parseFloat(cs.opacity) : 1;
    const layer = parseRgba(cs.backgroundColor);
    if (layer.a > 0) {
      bg = blendOver({ r: layer.r, g: layer.g, b: layer.b, a: layer.a * nodeOpacity }, bg);
    }
  }
  return { color: bg, hasBgImage };
}

function isElementVisible(el) {
  if (!el) return false;
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden') return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function measureContrast(selector, el, { label, contextSelector = null } = {}) {
  if (!el) {
    return { id: label || selector, selector, found: false, visible: false, pass: false };
  }
  const cs = getComputedStyle(el);
  const visible = isElementVisible(el);
  const bgInfo = getCompositedBackground(el);
  const rawFg = parseRgba(cs.color);
  const effOpacity = getEffectiveOpacity(el);
  const fgWithAlpha = { r: rawFg.r, g: rawFg.g, b: rawFg.b, a: rawFg.a * effOpacity };
  const compositedFg = blendOver(fgWithAlpha, bgInfo.color);
  const ratio = contrastRatio(compositedFg, bgInfo.color);
  const fontSizePx = parseFloat(cs.fontSize) || 0;
  const fontWeight = cs.fontWeight === 'bold' ? 700 : (cs.fontWeight === 'normal' ? 400 : (parseInt(cs.fontWeight, 10) || 400));
  const isLargeText = fontSizePx >= 24 || (fontSizePx >= 18.6667 && fontWeight >= 700);
  const requiredRatio = isLargeText ? ${WCAG_AA_LARGE} : ${WCAG_AA_NORMAL};
  const ownerBtn = contextSelector ? el.closest(contextSelector) : el.closest('button');
  const disabled = Boolean(el.disabled || (ownerBtn && ownerBtn.disabled));
  return {
    id: label || selector,
    selector,
    text: (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 80),
    found: true,
    visible,
    disabled,
    fgColor: toHex(compositedFg),
    bgColor: toHex(bgInfo.color),
    hasBgImage: bgInfo.hasBgImage,
    opacity: round2(effOpacity),
    fontSizePx: round2(fontSizePx),
    fontWeight,
    isLargeText,
    requiredRatio,
    ratio: round2(ratio),
    pass: visible ? ratio >= requiredRatio : false,
  };
}

function measureTapTarget(id, selector, el) {
  if (!el) {
    return { id, selector, found: false, visible: false, width: 0, height: 0, pass: false };
  }
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const visible = cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  const width = round2(r.width);
  const height = round2(r.height);
  const inViewport = r.left >= -1 && r.top >= -1 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1;
  return {
    id,
    selector,
    found: true,
    visible,
    disabled: Boolean(el.disabled),
    left: round2(r.left),
    top: round2(r.top),
    right: round2(r.right),
    bottom: round2(r.bottom),
    width,
    height,
    inViewport,
    minRequiredPx: ${MIN_TAP_TARGET_PX},
    pass: visible && r.width >= ${MIN_TAP_TARGET_PX} && r.height >= ${MIN_TAP_TARGET_PX},
  };
}

function findOverlaps(elements) {
  const overlaps = [];
  for (let i = 0; i < elements.length; i++) {
    for (let j = i + 1; j < elements.length; j++) {
      const a = elements[i];
      const b = elements[j];
      const ra = a.el.getBoundingClientRect();
      const rb = b.el.getBoundingClientRect();
      const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ix > 1 && iy > 1) {
        overlaps.push({ a: a.id, b: b.id, overlapWidth: round2(ix), overlapHeight: round2(iy) });
      }
    }
  }
  return overlaps;
}
`;

async function measureMainState(cdp) {
  return evalJson(cdp, `(() => {
    ${BROWSER_MEASURE_HELPERS}
    const btnPain = document.getElementById('btn-pain');
    const lblPain = document.getElementById('lbl-pain');
    const painModal = document.getElementById('pain-panel');
    const targets = [measureTapTarget('btn-pain', '#btn-pain', btnPain)];
    const btnPainTextTarget = (lblPain && isElementVisible(lblPain)) ? lblPain : btnPain;
    const contrast = [
      measureContrast('#btn-pain', btnPainTextTarget, { label: 'btn-pain' }),
    ];
    const docOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    const painRect = btnPain ? btnPain.getBoundingClientRect() : null;
    const topBar = document.querySelector('.top-bar');
    const topBarRect = topBar ? topBar.getBoundingClientRect() : null;
    const clippedInViewport = painRect
      ? (painRect.left < -1 || painRect.right > window.innerWidth + 1 || painRect.top < -1 || painRect.bottom > window.innerHeight + 1)
      : true;
    const clippedInTopBar = (painRect && topBarRect)
      ? (painRect.left < topBarRect.left - 1 || painRect.right > topBarRect.right + 1 || painRect.top < topBarRect.top - 1 || painRect.bottom > topBarRect.bottom + 1)
      : false;
    return {
      themeClass: document.body.classList.contains('theme-night') ? 'night' : 'classic',
      storedTheme: (() => { try { return JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}) || '{}').theme || 'classic'; } catch { return null; } })(),
      modalHidden: Boolean(painModal && painModal.hidden),
      targets,
      contrast,
      overflow: {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        docScrollWidth: document.documentElement.scrollWidth,
        docScrollHeight: document.documentElement.scrollHeight,
        horizontalOverflow: docOverflow,
        btnPainClippedInViewport: clippedInViewport,
        btnPainClippedInTopBar: clippedInTopBar,
      },
    };
  })()`);
}

async function measureModalState(cdp, state) {
  return evalJson(cdp, `(() => {
    ${BROWSER_MEASURE_HELPERS}
    const modal = document.getElementById('pain-panel');
    const card = modal;
    const body = modal;
    const btnClose = document.getElementById('btn-pain-close');
    const faceBtns = [...document.querySelectorAll('#pain-face-row .pain-face-btn')];
    const numBtns = [...document.querySelectorAll('#pain-number-grid .pain-num-btn')];
    const btnRepeat = document.getElementById('btn-pain-repeat');
    const btnChange = document.getElementById('btn-pain-change');
    const btnBack = document.getElementById('btn-pain-back');
    const resultEl = document.getElementById('pain-result');
    const resultTextEl = document.getElementById('pain-result-text');
    const resultSevEl = document.getElementById('pain-result-severity');
    const instructionsEl = document.getElementById('pain-instructions');
    const disclaimerEl = document.getElementById('pain-disclaimer');

    const targets = [
      measureTapTarget('btn-pain-close', '#btn-pain-close', btnClose),
      ...faceBtns.map((el) => measureTapTarget('face:' + (el.dataset.faceId || el.dataset.level), '.pain-face-btn[data-face-id="' + el.dataset.faceId + '"]', el)),
      ...numBtns.map((el) => measureTapTarget('num:' + el.dataset.level, '.pain-num-btn[data-level="' + el.dataset.level + '"]', el)),
      measureTapTarget('btn-pain-repeat', '#btn-pain-repeat', btnRepeat),
      measureTapTarget('btn-pain-change', '#btn-pain-change', btnChange),
      measureTapTarget('btn-pain-back', '#btn-pain-back', btnBack),
    ];

    const contrast = [
      measureContrast('#pain-result-text', resultTextEl, { label: 'pain-result:' + (resultEl?.dataset.band || 'unknown') + ':main' }),
      ...(resultSevEl && isElementVisible(resultSevEl)
        ? [measureContrast('#pain-result-severity', resultSevEl, { label: 'pain-result:' + (resultEl?.dataset.band || 'unknown') + ':severity' })]
        : []),
      measureContrast('#pain-instructions', instructionsEl, { label: 'pain-instructions' }),
      measureContrast('#pain-disclaimer', disclaimerEl, { label: 'pain-disclaimer' }),
      ...faceBtns.flatMap((el) => {
        const fid = el.dataset.faceId || el.dataset.level;
        const lvlEl = el.querySelector('.pain-face-level');
        const capEl = el.querySelector('.pain-face-caption');
        return [
          measureContrast('.pain-face-btn[data-face-id="' + fid + '"] .pain-face-level', lvlEl, { label: 'face:' + fid + ':level', contextSelector: '.pain-face-btn' }),
          measureContrast('.pain-face-btn[data-face-id="' + fid + '"] .pain-face-caption', capEl, { label: 'face:' + fid + ':caption', contextSelector: '.pain-face-btn' }),
        ];
      }),
      ...numBtns.flatMap((el) => {
        const lvl = el.dataset.level;
        const valEl = el.querySelector('.pain-num-value');
        const sevEl = el.querySelector('.pain-num-severity');
        return [
          measureContrast('.pain-num-btn[data-level="' + lvl + '"] .pain-num-value', valEl, { label: 'num:' + lvl + ':value', contextSelector: '.pain-num-btn' }),
          measureContrast('.pain-num-btn[data-level="' + lvl + '"] .pain-num-severity', sevEl, { label: 'num:' + lvl + ':severity', contextSelector: '.pain-num-btn' }),
        ];
      }),
      measureContrast('#btn-pain-repeat', btnRepeat, { label: 'pain-ctrl:repeat' }),
      measureContrast('#btn-pain-change', btnChange, { label: 'pain-ctrl:change' }),
      measureContrast('#btn-pain-back', btnBack, { label: 'pain-ctrl:back' }),
      measureContrast('#btn-pain-close', btnClose, { label: 'btn-pain-close' }),
    ];

    const interactiveEntries = [
      { id: 'btn-pain-close', el: btnClose },
      ...faceBtns.map((el) => ({ id: 'face:' + el.dataset.faceId, el })),
      ...numBtns.map((el) => ({ id: 'num:' + el.dataset.level, el })),
      { id: 'btn-pain-repeat', el: btnRepeat },
      { id: 'btn-pain-change', el: btnChange },
      { id: 'btn-pain-back', el: btnBack },
    ].filter((x) => x.el);

    const cardRect = card ? card.getBoundingClientRect() : null;
    const clippedControls = cardRect
      ? interactiveEntries
          .filter((x) => {
            const r = x.el.getBoundingClientRect();
            return r.left < cardRect.left - 1 || r.right > cardRect.right + 1;
          })
          .map((x) => x.id)
      : [];

    const overlaps = findOverlaps(interactiveEntries);
    const selectedNums = numBtns.filter((b) => b.classList.contains('is-selected') || b.getAttribute('aria-pressed') === 'true').map((b) => Number(b.dataset.level));
    const selectedFaces = faceBtns.filter((b) => b.classList.contains('is-selected') || b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.faceId);

    return {
      themeClass: document.body.classList.contains('theme-night') ? 'night' : 'classic',
      storedTheme: (() => { try { return JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}) || '{}').theme || 'classic'; } catch { return null; } })(),
      modalHidden: Boolean(modal && modal.hidden),
      resultBand: resultEl?.dataset.band || null,
      resultText: (resultTextEl?.textContent || '').trim(),
      resultSeverityVisible: isElementVisible(resultSevEl),
      resultSeverityText: (resultSevEl?.textContent || '').trim(),
      selectedNums,
      selectedFaces,
      faceCount: faceBtns.length,
      numCount: numBtns.length,
      repeatDisabled: Boolean(btnRepeat?.disabled),
      changeDisabled: Boolean(btnChange?.disabled),
      targets,
      contrast,
      overflow: {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        docScrollWidth: document.documentElement.scrollWidth,
        docHorizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        cardClientWidth: card ? card.clientWidth : 0,
        cardScrollWidth: card ? card.scrollWidth : 0,
        cardClientHeight: card ? card.clientHeight : 0,
        cardScrollHeight: card ? card.scrollHeight : 0,
        cardHorizontalOverflow: card ? card.scrollWidth > card.clientWidth + 1 : false,
        cardVerticalScrollNeeded: card ? card.scrollHeight > card.clientHeight + 1 : false,
        bodyClientWidth: body ? body.clientWidth : 0,
        bodyScrollWidth: body ? body.scrollWidth : 0,
        bodyClientHeight: body ? body.clientHeight : 0,
        bodyScrollHeight: body ? body.scrollHeight : 0,
        bodyHorizontalOverflow: body ? body.scrollWidth > body.clientWidth + 1 : false,
        bodyVerticalScrollNeeded: body ? body.scrollHeight > body.clientHeight + 1 : false,
        clippedControls,
        overlaps,
      },
    };
  })()`);
}

async function run() {
  const strictMode = process.argv.includes('--strict');
  const chromePath = findChromiumBinary();
  const testedCommit = gitCommand(['rev-parse', 'HEAD']);
  const branch = gitCommand(['rev-parse', '--abbrev-ref', 'HEAD']);
  const dirtyStatus = gitCommand(['status', '--porcelain']);

  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  // Remove stale PNGs so the folder matches the manifest cleanly.
  for (const name of fs.readdirSync(EVIDENCE_DIR)) {
    if (name.endsWith('.png')) {
      fs.unlinkSync(path.join(EVIDENCE_DIR, name));
    }
  }

  const server = await startStaticServer(ROOT_DIR);
  const { cdp, shutdown } = await launchChromium(chromePath);

  const networkErrors = [];
  const externalRequests = [];
  const runtimeErrors = [];
  const consoleErrors = [];
  const requestUrlById = new Map();

  const localOrigin = `http://127.0.0.1:${server.port}`;

  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');

    cdp.on('Network.requestWillBeSent', (params) => {
      const url = params?.request?.url || '';
      requestUrlById.set(params.requestId, url);
      if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('about:')) return;
      if (!url.startsWith(localOrigin)) {
        externalRequests.push({ url, type: params.type || 'unknown' });
      }
    });

    cdp.on('Network.responseReceived', (params) => {
      const status = params?.response?.status ?? 0;
      const url = params?.response?.url || '';
      if (status >= 400) {
        networkErrors.push({ kind: 'http-status', status, url });
      }
    });

    cdp.on('Network.loadingFailed', (params) => {
      const url = requestUrlById.get(params.requestId) || '';
      if (params.canceled && params.errorText === 'net::ERR_ABORTED') return;
      networkErrors.push({ kind: 'loading-failed', url, errorText: params.errorText || 'unknown' });
    });

    cdp.on('Runtime.exceptionThrown', (params) => {
      const text = params?.exceptionDetails?.exception?.description || params?.exceptionDetails?.text || 'Runtime exception';
      runtimeErrors.push({ text });
    });

    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const msg = (params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        consoleErrors.push({ text: msg });
      }
    });

    const screenshots = [];
    const measurements = {};
    const targetFailures = [];
    const contrastFailures = [];
    const overflowIssues = [];

    let minTargetWidth = Infinity;
    let minTargetWidthRecord = null;
    let minTargetHeight = Infinity;
    let minTargetHeightRecord = null;
    let minContrastRatio = Infinity;
    let minContrastRecord = null;
    let totalTargetsChecked = 0;
    let totalContrastChecked = 0;

    const recordTarget = (vpName, theme, stateId, t) => {
      totalTargetsChecked++;
      if (t.width < minTargetWidth) {
        minTargetWidth = t.width;
        minTargetWidthRecord = { viewport: vpName, theme, state: stateId, id: t.id, width: t.width, height: t.height };
      }
      if (t.height < minTargetHeight) {
        minTargetHeight = t.height;
        minTargetHeightRecord = { viewport: vpName, theme, state: stateId, id: t.id, width: t.width, height: t.height };
      }
      if (!t.pass) targetFailures.push({ viewport: vpName, theme, state: stateId, ...t });
    };

    for (const vp of VIEWPORTS) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: vp.deviceScaleFactor,
        mobile: vp.mobile,
      });

      // Navigate fresh per viewport so storage and layout start cleanly.
      await cdp.send('Page.navigate', { url: server.url });
      await waitForAppReady(cdp);
      await evalJson(cdp, `(() => { localStorage.clear(); return true; })()`);
      await cdp.send('Page.navigate', { url: server.url });
      await waitForAppReady(cdp);
      await settleLayout(cdp);

      measurements[vp.name] = {};

      for (const theme of THEMES) {
        // Ensure theme matches via #btn-theme click (exercising real prefs.theme path).
        const curTheme = await evalJson(cdp, `document.body.classList.contains('theme-night') ? 'night' : 'classic'`);
        if (curTheme !== theme) {
          await evalJson(cdp, `document.getElementById('btn-theme').click()`);
          await settleLayout(cdp);
        }
        const afterTheme = await evalJson(cdp, `document.body.classList.contains('theme-night') ? 'night' : 'classic'`);
        if (afterTheme !== theme) {
          throw new Error(`Expected theme "${theme}" on ${vp.name}, got "${afterTheme}"`);
        }

        // Ensure modal starts closed & toast hidden for clean main shot.
        await evalJson(cdp, `(() => {
          const modal = document.getElementById('pain-panel');
          if (modal && !modal.hidden) {
            const closeBtn = document.getElementById('btn-pain-close');
            if (closeBtn) closeBtn.click();
          }
          const toast = document.getElementById('toast');
          if (toast) toast.hidden = true;
          return true;
        })()`);
        await settleLayout(cdp);

        const vpThemeKey = {
          viewport: vp,
          theme,
          main: null,
          modalUnselected: null,
          bands: {},
        };

        for (const state of STATES) {
          if (!state.modalOpen) {
            await evalJson(cdp, `(() => {
              const modal = document.getElementById('pain-panel');
              if (modal && !modal.hidden) document.getElementById('btn-pain-close').click();
              const toast = document.getElementById('toast');
              if (toast) toast.hidden = true;
              return true;
            })()`);
            await settleLayout(cdp);

            const m = await measureMainState(cdp);
            if (!m.modalHidden) throw new Error(`Modal should be hidden in main state (${vp.name}/${theme})`);
            vpThemeKey.main = m;

            for (const t of m.targets) {
              recordTarget(vp.name, theme, state.id, t);
            }
            for (const c of m.contrast) {
              totalContrastChecked++;
              if (c.ratio < minContrastRatio) {
                minContrastRatio = c.ratio;
                minContrastRecord = { viewport: vp.name, theme, state: state.id, id: c.id, ratio: c.ratio, requiredRatio: c.requiredRatio };
              }
              if (!c.pass) contrastFailures.push({ viewport: vp.name, theme, state: state.id, ...c });
            }
            if (m.overflow.horizontalOverflow || m.overflow.btnPainClippedInViewport || m.overflow.btnPainClippedInTopBar) {
              overflowIssues.push({ viewport: vp.name, theme, state: state.id, ...m.overflow });
            }
          } else {
            await evalJson(cdp, `(() => {
              const sel = document.getElementById('pain-scale-style-select');
              if (sel && sel.value !== ${JSON.stringify(state.painStyle)}) {
                sel.value = ${JSON.stringify(state.painStyle)};
                sel.dispatchEvent(new Event('change', { bubbles: true }));
              }
              return true;
            })()`);

            if (state.selectLevel === null) {
              await evalJson(cdp, `(() => {
                const modal = document.getElementById('pain-panel');
                if (modal && !modal.hidden) document.getElementById('btn-pain-close').click();
                document.getElementById('btn-pain').click();
                const toast = document.getElementById('toast');
                if (toast) toast.hidden = true;
                if (modal) modal.scrollTop = 0;
                return true;
              })()`);
            } else {
              await evalJson(cdp, `(() => {
                const modal = document.getElementById('pain-panel');
                if (!modal || modal.hidden) document.getElementById('btn-pain').click();
                const selector = ${JSON.stringify(state.painStyle)} === 'faces'
                  ? '#pain-face-row .pain-face-btn[data-level="${state.selectLevel}"]'
                  : '#pain-number-grid .pain-num-btn[data-level="${state.selectLevel}"]';
                const btn = document.querySelector(selector);
                if (!btn) throw new Error('Missing pain button ' + selector);
                btn.click();
                const toast = document.getElementById('toast');
                if (toast) toast.hidden = true;
                if (modal) modal.scrollTop = 0;
                return true;
              })()`);
            }
            await settleLayout(cdp);

            const m = await measureModalState(cdp, state);
            if (m.modalHidden) throw new Error(`Panel stayed hidden in ${state.id} (${vp.name}/${theme})`);
            const expectedFaces = state.painStyle === 'faces' ? 6 : 0;
            const expectedNums = state.painStyle === 'numbers' ? 11 : 0;
            if (m.faceCount !== expectedFaces) throw new Error(`Expected ${expectedFaces} faces in ${state.painStyle} style, got ${m.faceCount}`);
            if (m.numCount !== expectedNums) throw new Error(`Expected ${expectedNums} numbers in ${state.painStyle} style, got ${m.numCount}`);
            if (m.resultBand !== state.expectedBand) {
              throw new Error(`Expected band "${state.expectedBand}" for ${state.id} (${vp.name}/${theme}), got "${m.resultBand}"`);
            }
            if (state.selectLevel === null) {
              if (m.selectedNums.length !== 0 || m.selectedFaces.length !== 0) {
                throw new Error(`Unselected state preselected a value (${vp.name}/${theme}): nums=${m.selectedNums} faces=${m.selectedFaces}`);
              }
              vpThemeKey.modalUnselected = m;
              for (const t of m.targets) {
                recordTarget(vp.name, theme, state.id, t);
              }
              for (const c of m.contrast) {
                if (c.disabled) continue;
                totalContrastChecked++;
                if (c.ratio < minContrastRatio) {
                  minContrastRatio = c.ratio;
                  minContrastRecord = { viewport: vp.name, theme, state: state.id, id: c.id, ratio: c.ratio, requiredRatio: c.requiredRatio };
                }
                if (!c.pass) contrastFailures.push({ viewport: vp.name, theme, state: state.id, ...c });
              }
            } else {
              if (state.painStyle === 'numbers') {
                if (!m.selectedNums.includes(state.selectLevel)) {
                  throw new Error(`Expected level ${state.selectLevel} selected (${vp.name}/${theme}), got ${m.selectedNums}`);
                }
              } else {
                if (m.selectedFaces.length !== 1) {
                  throw new Error(`Expected 1 face selected for level ${state.selectLevel} (${vp.name}/${theme}), got ${m.selectedFaces}`);
                }
              }
              if (!m.resultSeverityVisible || !m.resultSeverityText) {
                throw new Error(`Severity text label missing for ${state.id} (${vp.name}/${theme})`);
              }
              if (state.id === 'band-moderate') {
                for (const t of m.targets.filter((x) => x.id.startsWith('num:'))) {
                  recordTarget(vp.name, theme, state.id, t);
                }
              }
              vpThemeKey.bands[state.id] = {
                painStyle: state.painStyle,
                faceCount: m.faceCount,
                numCount: m.numCount,
                selectedLevel: state.selectLevel,
                resultBand: m.resultBand,
                resultText: m.resultText,
                resultSeverityText: m.resultSeverityText,
                selectedNums: m.selectedNums,
                selectedFaces: m.selectedFaces,
                repeatDisabled: m.repeatDisabled,
                changeDisabled: m.changeDisabled,
                targets: state.id === 'band-moderate' ? m.targets.filter((x) => x.id.startsWith('num:')) : [],
                contrast: m.contrast.filter((c) => c.id.startsWith('pain-result:') || c.id.startsWith('pain-ctrl:') || (state.id === 'band-moderate' && c.id.startsWith('num:'))),
                overflow: m.overflow,
              };
              for (const c of vpThemeKey.bands[state.id].contrast) {
                totalContrastChecked++;
                if (c.ratio < minContrastRatio) {
                  minContrastRatio = c.ratio;
                  minContrastRecord = { viewport: vp.name, theme, state: state.id, id: c.id, ratio: c.ratio, requiredRatio: c.requiredRatio };
                }
                if (!c.pass) contrastFailures.push({ viewport: vp.name, theme, state: state.id, ...c });
              }
            }

            if (
              m.overflow.docHorizontalOverflow ||
              m.overflow.cardHorizontalOverflow ||
              m.overflow.bodyHorizontalOverflow ||
              m.overflow.clippedControls.length > 0 ||
              m.overflow.overlaps.length > 0
            ) {
              overflowIssues.push({ viewport: vp.name, theme, state: state.id, ...m.overflow });
            }
          }

          const fileName = screenshotFileName(vp.name, theme, state.id);
          const absPath = path.join(EVIDENCE_DIR, fileName);
          const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
          const pngBuffer = Buffer.from(data, 'base64');
          fs.writeFileSync(absPath, pngBuffer);
          const dims = parsePngDimensions(pngBuffer);
          const sha256 = sha256Buffer(pngBuffer);

          screenshots.push({
            file: `docs/pain-scale-evidence/${fileName}`,
            fileName,
            viewport: vp.name,
            viewportLabel: vp.label,
            cssWidth: vp.width,
            cssHeight: vp.height,
            deviceScaleFactor: vp.deviceScaleFactor,
            theme,
            state: state.id,
            stateLabel: state.label,
            selectedLevel: state.selectLevel,
            expectedBand: state.expectedBand,
            bytes: pngBuffer.length,
            width: dims.width,
            height: dims.height,
            sha256,
          });
        }

        measurements[vp.name][theme] = vpThemeKey;
      }
    }

    const summary = {
      expectedScreenshots: VIEWPORTS.length * THEMES.length * STATES.length,
      capturedScreenshots: screenshots.length,
      minTapTargetRequiredPx: MIN_TAP_TARGET_PX,
      totalTargetsChecked,
      minTargetWidth: Number.isFinite(minTargetWidth) ? minTargetWidth : 0,
      minTargetWidthRecord,
      minTargetHeight: Number.isFinite(minTargetHeight) ? minTargetHeight : 0,
      minTargetHeightRecord,
      targetFailuresCount: targetFailures.length,
      allTapTargetsPass: targetFailures.length === 0,
      wcagAANormal: WCAG_AA_NORMAL,
      wcagAALarge: WCAG_AA_LARGE,
      totalContrastChecked,
      minContrastRatio: Number.isFinite(minContrastRatio) ? minContrastRatio : 0,
      minContrastRecord,
      contrastFailuresCount: contrastFailures.length,
      allContrastPass: contrastFailures.length === 0,
      overflowIssuesCount: overflowIssues.length,
      allOverflowClean: overflowIssues.length === 0,
      networkErrorsCount: networkErrors.length,
      externalRequestsCount: externalRequests.length,
      runtimeErrorsCount: runtimeErrors.length,
      consoleErrorsCount: consoleErrors.length,
    };

    const manifest = {
      schemaVersion: 1,
      testedCommit,
      branch,
      generatedAt: new Date().toISOString(),
      dirtyWorkingTreeAtCapture: dirtyStatus.length > 0,
      chromiumBinary: formatChromiumBinaryForManifest(chromePath),
      serverOrigin: 'http://127.0.0.1',
      viewports: VIEWPORTS,
      themes: THEMES,
      states: STATES,
      summary,
      targetFailures,
      contrastFailures,
      overflowIssues,
      networkErrors,
      externalRequests,
      runtimeErrors,
      consoleErrors,
      screenshots,
      measurements,
    };

    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

    console.log(`Captured ${screenshots.length}/${summary.expectedScreenshots} screenshots for ${testedCommit.slice(0, 7)} (${branch}).`);
    console.log(`Manifest: ${path.relative(ROOT_DIR, MANIFEST_PATH)}`);
    console.log(`Tap targets: ${totalTargetsChecked} checked, min ${summary.minTargetWidth}×${summary.minTargetHeight} px, failures=${targetFailures.length}`);
    console.log(`Contrast: ${totalContrastChecked} checked, min ${summary.minContrastRatio}:1, failures=${contrastFailures.length}`);
    console.log(`Overflow/clipping/overlap issues: ${overflowIssues.length}`);
    console.log(`Errors: network=${networkErrors.length}, external=${externalRequests.length}, runtime=${runtimeErrors.length}, console=${consoleErrors.length}`);

    if (networkErrors.length > 0 || externalRequests.length > 0 || runtimeErrors.length > 0) {
      console.error('Fatal network/external/runtime errors detected:', JSON.stringify({ networkErrors, externalRequests, runtimeErrors }, null, 2));
      process.exitCode = 1;
    } else if (strictMode && (targetFailures.length > 0 || contrastFailures.length > 0 || overflowIssues.length > 0)) {
      console.error('Strict mode failure: target/contrast/overflow issues detected.');
      process.exitCode = 1;
    }
  } finally {
    await shutdown();
    await server.close();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  run().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
