import { getLocalizedBoards, normalizeKey } from './predictions.js';

// Momma’s Voice — Opt-in On-Device Natural Neural TTS Module
// Supports zero-wait OS speech (default), Kokoro-82M (~85 MB, WebGPU + WASM),
// and Piper (~20 MB per voice, fast CPU / ONNX Runtime Web).
// Zero binary weights are committed to git; libraries & weights load dynamically
// only after explicit user opt-in via downloadAndEnableVoice().

export const DEFAULT_VOICE_ENGINE = 'os';
export const NEURAL_CACHE_META_KEY = 'momma-voice-neural-cache-v1';

export const KOKORO_MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';
export const KOKORO_CDN_URL = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm';
export const PIPER_CDN_URL = 'https://cdn.jsdelivr.net/npm/@mintplex-labs/piper-tts-web@1.0.4/+esm';

export const VOICE_ENGINES = [
  {
    id: 'os',
    label: 'Built-in Phone Voice (Instant)',
    approxSizeMB: 0,
    requiresDownload: false,
  },
  {
    id: 'kokoro',
    label: 'Natural Neural Voice — Kokoro (Warm US/UK & Global, ~85 MB)',
    approxSizeMB: 85,
    requiresDownload: true,
  },
  {
    id: 'piper',
    label: 'Lightweight Neural Voice — Piper (Fast CPU & 30+ Languages, ~20 MB)',
    approxSizeMB: 20,
    requiresDownload: true,
  },
];

export const NEURAL_VOICE_CATALOG = {
  kokoro: [
    // English (US & UK)
    { id: 'af_heart', label: 'Heart (Warm US Female)', lang: 'en', locale: 'en-US', gender: 'female', style: 'warm', sizeMB: 85, engine: 'kokoro' },
    { id: 'af_bella', label: 'Bella (Clear US Female)', lang: 'en', locale: 'en-US', gender: 'female', style: 'clear', sizeMB: 85, engine: 'kokoro' },
    { id: 'af_nicole', label: 'Nicole (Gentle US Female)', lang: 'en', locale: 'en-US', gender: 'female', style: 'gentle', sizeMB: 85, engine: 'kokoro' },
    { id: 'bf_emma', label: 'Emma (British Female)', lang: 'en', locale: 'en-GB', gender: 'female', style: 'warm', sizeMB: 85, engine: 'kokoro' },
    { id: 'am_michael', label: 'Michael (US Male)', lang: 'en', locale: 'en-US', gender: 'male', style: 'clear', sizeMB: 85, engine: 'kokoro' },
    // Spanish
    { id: 'ef_dora', label: 'Dora (Spanish Female)', lang: 'es', locale: 'es-ES', gender: 'female', style: 'warm', sizeMB: 85, engine: 'kokoro' },
    { id: 'em_alex', label: 'Alex (Spanish Male)', lang: 'es', locale: 'es-ES', gender: 'male', style: 'clear', sizeMB: 85, engine: 'kokoro' },
    // French
    { id: 'ff_siwis', label: 'Siwis (French Female)', lang: 'fr', locale: 'fr-FR', gender: 'female', style: 'clear', sizeMB: 85, engine: 'kokoro' },
    // Hindi
    { id: 'hf_alpha', label: 'Alpha (Hindi Female)', lang: 'hi', locale: 'hi-IN', gender: 'female', style: 'clear', sizeMB: 85, engine: 'kokoro' },
    { id: 'hm_omega', label: 'Omega (Hindi Male)', lang: 'hi', locale: 'hi-IN', gender: 'male', style: 'clear', sizeMB: 85, engine: 'kokoro' },
    // Portuguese
    { id: 'pf_dora', label: 'Dora (Portuguese Female)', lang: 'pt', locale: 'pt-BR', gender: 'female', style: 'warm', sizeMB: 85, engine: 'kokoro' },
    { id: 'pm_alex', label: 'Alex (Portuguese Male)', lang: 'pt', locale: 'pt-BR', gender: 'male', style: 'clear', sizeMB: 85, engine: 'kokoro' },
    // Japanese
    { id: 'jf_alpha', label: 'Alpha (Japanese Female)', lang: 'ja', locale: 'ja-JP', gender: 'female', style: 'clear', sizeMB: 85, engine: 'kokoro' },
    // Mandarin Chinese
    { id: 'zf_xiaobei', label: 'Xiaobei (Mandarin Female)', lang: 'zh', locale: 'zh-CN', gender: 'female', style: 'warm', sizeMB: 85, engine: 'kokoro' },
    { id: 'zm_yunxi', label: 'Yunxi (Mandarin Male)', lang: 'zh', locale: 'zh-CN', gender: 'male', style: 'clear', sizeMB: 85, engine: 'kokoro' },
  ],
  piper: [
    // English accents (~20 MB each)
    { id: 'en_US-hfc_female-medium', label: 'HFC Female (Clear US Female, ~20 MB)', lang: 'en', locale: 'en-US', gender: 'female', style: 'clear', sizeMB: 20, engine: 'piper' },
    { id: 'en_US-amy-medium', label: 'Amy (Warm US Female, ~20 MB)', lang: 'en', locale: 'en-US', gender: 'female', style: 'warm', sizeMB: 20, engine: 'piper' },
    { id: 'en_US-lessac-medium', label: 'Lessac (Natural US Female, ~20 MB)', lang: 'en', locale: 'en-US', gender: 'female', style: 'natural', sizeMB: 20, engine: 'piper' },
    { id: 'en_US-ryan-medium', label: 'Ryan (Clear US Male, ~20 MB)', lang: 'en', locale: 'en-US', gender: 'male', style: 'clear', sizeMB: 20, engine: 'piper' },
    { id: 'en_GB-alba-medium', label: 'Alba (British Female, ~20 MB)', lang: 'en', locale: 'en-GB', gender: 'female', style: 'warm', sizeMB: 20, engine: 'piper' },
    { id: 'en_GB-alan-medium', label: 'Alan (British Male, ~20 MB)', lang: 'en', locale: 'en-GB', gender: 'male', style: 'clear', sizeMB: 20, engine: 'piper' },
    // Spanish
    { id: 'es_ES-davefx-medium', label: 'Dave (Spanish Male, ~20 MB)', lang: 'es', locale: 'es-ES', gender: 'male', style: 'clear', sizeMB: 20, engine: 'piper' },
    { id: 'es_MX-ald-medium', label: 'Ald (Mexican Spanish Male, ~20 MB)', lang: 'es', locale: 'es-MX', gender: 'male', style: 'clear', sizeMB: 20, engine: 'piper' },
    // French
    { id: 'fr_FR-siwis-medium', label: 'Siwis (French Female, ~20 MB)', lang: 'fr', locale: 'fr-FR', gender: 'female', style: 'clear', sizeMB: 20, engine: 'piper' },
    // German
    { id: 'de_DE-thorsten-medium', label: 'Thorsten (German Male, ~20 MB)', lang: 'de', locale: 'de-DE', gender: 'male', style: 'clear', sizeMB: 20, engine: 'piper' },
    // Arabic
    { id: 'ar_JO-kareem-medium', label: 'Kareem (Arabic Male, ~20 MB)', lang: 'ar', locale: 'ar-JO', gender: 'male', style: 'clear', sizeMB: 20, engine: 'piper' },
    // Korean
    { id: 'ko_KR-kss-medium', label: 'KSS (Korean Female, ~20 MB)', lang: 'ko', locale: 'ko-KR', gender: 'female', style: 'clear', sizeMB: 20, engine: 'piper' },
    // Mandarin Chinese
    { id: 'zh_CN-huayan-medium', label: 'Huayan (Mandarin Female, ~20 MB)', lang: 'zh', locale: 'zh-CN', gender: 'female', style: 'clear', sizeMB: 20, engine: 'piper' },
    // Hindi
    { id: 'hi_IN-priyamvada-medium', label: 'Priyamvada (Hindi Female, ~20 MB)', lang: 'hi', locale: 'hi-IN', gender: 'female', style: 'warm', sizeMB: 20, engine: 'piper' },
    { id: 'hi_IN-pratham-medium', label: 'Pratham (Hindi Male, ~20 MB)', lang: 'hi', locale: 'hi-IN', gender: 'male', style: 'clear', sizeMB: 20, engine: 'piper' },
    // Portuguese
    { id: 'pt_BR-faber-medium', label: 'Faber (Brazilian Portuguese Male, ~20 MB)', lang: 'pt', locale: 'pt-BR', gender: 'male', style: 'clear', sizeMB: 20, engine: 'piper' },
    // Japanese
    { id: 'ja_JP-amitaro-medium', label: 'Amitaro (Japanese Female, ~20 MB)', lang: 'ja', locale: 'ja-JP', gender: 'female', style: 'warm', sizeMB: 20, engine: 'piper' },
  ],
};

const NEURAL_CACHE_PATTERNS = ['transformers', 'kokoro', 'piper', 'onnx', 'huggingface'];
const KNOWN_NEURAL_DB_NAMES = ['transformers-cache', 'onnx-cache', 'piper-tts-web', 'piper', 'kokoro'];
const BYTES_PER_MB = 1024 * 1024;
const URGENT_PHRASE_COUNT = 4;

export function normalizeEngine(engine) {
  const value = String(engine || '').trim().toLowerCase();
  if (value === 'kokoro' || value === 'piper' || value === 'os') return value;
  return DEFAULT_VOICE_ENGINE;
}

export function normalizeLangCode(langCode) {
  const raw = String(langCode || 'en').trim().toLowerCase();
  if (!raw) return 'en';
  return raw.split(/[-_]/)[0] || 'en';
}

export function clampNeuralVolume(volume) {
  const n = Number(volume);
  if (!Number.isFinite(n)) return 1.0;
  return Math.max(0, Math.min(1, Math.round(n * 100) / 100));
}

export function clampNeuralRate(rate) {
  const n = Number(rate);
  if (!Number.isFinite(n)) return 0.92;
  return Math.max(0.5, Math.min(2.0, Math.round(n * 100) / 100));
}

export function getNeuralVoicesForLang(engine, langCode = 'en') {
  const eng = normalizeEngine(engine);
  if (eng === 'os') return [];
  const catalog = NEURAL_VOICE_CATALOG[eng] || [];
  const lang = normalizeLangCode(langCode);
  return catalog.filter(v => v.lang === lang).map(v => ({ ...v }));
}

export function getDefaultNeuralVoice(engine, langCode = 'en') {
  const voices = getNeuralVoicesForLang(engine, langCode);
  return voices.length > 0 ? voices[0].id : null;
}

export function getNeuralVoiceById(engine, voiceId) {
  const eng = normalizeEngine(engine);
  if (eng === 'os' || !voiceId) return null;
  const target = String(voiceId).trim();
  const match = (NEURAL_VOICE_CATALOG[eng] || []).find(v => v.id === target);
  return match ? { ...match } : null;
}

export function getUrgentPhrasesForLang(langCode = 'en') {
  const lang = normalizeLangCode(langCode);
  const boards = getLocalizedBoards(lang);
  const items = Array.isArray(boards?.starters?.items)
    ? boards.starters.items.slice(0, URGENT_PHRASE_COUNT)
    : [];
  return items.map(item => ({
    label: String(item.text || '').trim(),
    text: String(item.speakText || item.text || '').trim(),
  })).filter(entry => entry.text.length > 0);
}

export function makeUrgentCacheKey(engine, voiceId, lang, text) {
  const eng = normalizeEngine(engine);
  const voice = String(voiceId || '').trim().toLowerCase();
  const langKey = normalizeLangCode(lang);
  const phraseKey = normalizeKey(text);
  return `${eng}::${voice}::${langKey}::${phraseKey}`;
}

export async function detectWebGPU(nav = globalThis.navigator) {
  try {
    if (!nav || !nav.gpu || typeof nav.gpu.requestAdapter !== 'function') {
      return 'wasm';
    }
    const adapter = await nav.gpu.requestAdapter();
    return adapter ? 'webgpu' : 'wasm';
  } catch {
    return 'wasm';
  }
}

function createEmptyCacheState() {
  return {
    kokoro: { modelReady: false, voices: [], sizeMB: 0, backend: null, downloadedAt: null },
    piper: { voices: [], sizesMB: {}, downloadedAt: null },
  };
}

function normalizeCacheState(raw) {
  const base = createEmptyCacheState();
  if (!raw || typeof raw !== 'object') return base;
  if (raw.kokoro && typeof raw.kokoro === 'object') {
    base.kokoro.modelReady = Boolean(raw.kokoro.modelReady);
    base.kokoro.voices = Array.isArray(raw.kokoro.voices)
      ? [...new Set(raw.kokoro.voices.map(v => String(v || '').trim()).filter(Boolean))]
      : [];
    base.kokoro.sizeMB = Number.isFinite(Number(raw.kokoro.sizeMB)) ? Number(raw.kokoro.sizeMB) : 0;
    base.kokoro.backend = raw.kokoro.backend === 'webgpu' || raw.kokoro.backend === 'wasm'
      ? raw.kokoro.backend
      : null;
    base.kokoro.downloadedAt = typeof raw.kokoro.downloadedAt === 'string' ? raw.kokoro.downloadedAt : null;
  }
  if (raw.piper && typeof raw.piper === 'object') {
    base.piper.voices = Array.isArray(raw.piper.voices)
      ? [...new Set(raw.piper.voices.map(v => String(v || '').trim()).filter(Boolean))]
      : [];
    base.piper.sizesMB = raw.piper.sizesMB && typeof raw.piper.sizesMB === 'object'
      ? { ...raw.piper.sizesMB }
      : {};
    base.piper.downloadedAt = typeof raw.piper.downloadedAt === 'string' ? raw.piper.downloadedAt : null;
  }
  return base;
}

export function readNeuralCacheState(storage = null, storageKey = NEURAL_CACHE_META_KEY) {
  try {
    const store = storage ?? (typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null);
    if (!store || typeof store.getItem !== 'function') return createEmptyCacheState();
    const raw = store.getItem(storageKey);
    if (!raw) return createEmptyCacheState();
    return normalizeCacheState(JSON.parse(raw));
  } catch {
    return createEmptyCacheState();
  }
}

export function writeNeuralCacheState(state, storage = null, storageKey = NEURAL_CACHE_META_KEY) {
  const normalized = normalizeCacheState(state);
  try {
    const store = storage ?? (typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null);
    if (store && typeof store.setItem === 'function') {
      store.setItem(storageKey, JSON.stringify(normalized));
    }
  } catch {
    // Ignore storage quota or private-browsing failures
  }
  return normalized;
}

function isNeuralCacheName(name) {
  const lower = String(name || '').toLowerCase();
  if (!lower || lower.startsWith('momma-voice-v')) return false;
  return NEURAL_CACHE_PATTERNS.some(pattern => lower.includes(pattern));
}

function isEngineCacheName(name, engine) {
  const lower = String(name || '').toLowerCase();
  if (!isNeuralCacheName(lower)) return false;
  if (engine === 'kokoro') {
    return lower.includes('transformers') || lower.includes('kokoro') || lower.includes('huggingface') || lower.includes('onnx');
  }
  if (engine === 'piper') {
    return lower.includes('piper') || lower.includes('onnx');
  }
  return true;
}

function deleteIndexedDatabase(idb, dbName) {
  return new Promise((resolve) => {
    try {
      const req = idb.deleteDatabase(dbName);
      if (!req) {
        resolve(true);
        return;
      }
      if (typeof req.then === 'function') {
        req.then(() => resolve(true), () => resolve(false));
        return;
      }
      if ('onsuccess' in req || 'onerror' in req || 'onblocked' in req) {
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
        req.onblocked = () => resolve(true);
        return;
      }
      resolve(true);
    } catch {
      resolve(false);
    }
  });
}

function computeProgressPercent(loadedBytes, totalBytes, rawProgress = null) {
  if (Number.isFinite(rawProgress)) {
    const pct = rawProgress <= 1 && loadedBytes === 0 && totalBytes === 0
      ? rawProgress * 100
      : rawProgress;
    return Math.max(0, Math.min(100, Math.round(pct)));
  }
  if (totalBytes > 0) {
    return Math.max(0, Math.min(100, Math.round((loadedBytes / totalBytes) * 100)));
  }
  return 0;
}

async function defaultLoadKokoro() {
  return await import(/* @vite-ignore */ KOKORO_CDN_URL);
}

async function defaultLoadPiper() {
  return await import(/* @vite-ignore */ PIPER_CDN_URL);
}

export function createNeuralTTS(deps = {}) {
  const nav = deps.navigator ?? globalThis.navigator;
  const cacheStorageKey = deps.cacheStorageKey || NEURAL_CACHE_META_KEY;
  const getStorage = () => {
    if ('localStorage' in deps) return deps.localStorage;
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  };
  const getCachesApi = () => {
    if ('caches' in deps) return deps.caches;
    return typeof globalThis.caches !== 'undefined' ? globalThis.caches : null;
  };
  const getIndexedDBApi = () => {
    if ('indexedDB' in deps) return deps.indexedDB;
    return typeof globalThis.indexedDB !== 'undefined' ? globalThis.indexedDB : null;
  };
  const loadKokoroFn = deps.loadKokoro || defaultLoadKokoro;
  const loadPiperFn = deps.loadPiper || defaultLoadPiper;
  const defaultOsFallback = typeof deps.osFallback === 'function' ? deps.osFallback : null;
  const onStatusChange = typeof deps.onStatusChange === 'function' ? deps.onStatusChange : null;

  let cacheState = readNeuralCacheState(getStorage(), cacheStorageKey);
  let detectedBackend = null;
  let kokoroInstance = null;
  let kokoroInitPromise = null;
  let piperModule = null;
  let piperInitPromise = null;

  let audioCtx = deps.audioContext || null;
  let activeSource = null;
  let activeGain = null;
  let playToken = 0;

  const urgentCache = new Map();

  function persistCacheState() {
    cacheState = writeNeuralCacheState(cacheState, getStorage(), cacheStorageKey);
    return cacheState;
  }

  function reloadCacheState() {
    cacheState = readNeuralCacheState(getStorage(), cacheStorageKey);
    return cacheState;
  }

  function emitStatus(payload) {
    if (onStatusChange) {
      try { onStatusChange(payload); } catch {}
    }
  }

  function getOrCreateAudioContext() {
    if (audioCtx) return audioCtx;
    const AudioCtxCtor = deps.AudioContext || globalThis.AudioContext || globalThis.webkitAudioContext;
    if (typeof AudioCtxCtor !== 'function') {
      throw new Error('Web Audio API is unavailable in this environment');
    }
    audioCtx = new AudioCtxCtor();
    return audioCtx;
  }

  async function ensureAudioContextReady() {
    const ctx = getOrCreateAudioContext();
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      await ctx.resume();
    }
    return ctx;
  }

  function stop() {
    playToken += 1;
    if (activeSource) {
      try { activeSource.onended = null; } catch {}
      try { activeSource.stop(); } catch {}
      try { activeSource.disconnect(); } catch {}
      activeSource = null;
    }
    if (activeGain) {
      try { activeGain.disconnect(); } catch {}
      activeGain = null;
    }
  }

  function setVolume(volume) {
    const clamped = clampNeuralVolume(volume);
    if (activeGain && activeGain.gain) {
      activeGain.gain.value = clamped;
    }
    return clamped;
  }

  async function detectBackend() {
    detectedBackend = await detectWebGPU(nav);
    return detectedBackend;
  }

  function getBackend() {
    return detectedBackend;
  }

  function getCacheState() {
    return normalizeCacheState(reloadCacheState());
  }

  function getCachedVoices(engine = null) {
    const state = getCacheState();
    if (!engine) {
      return {
        kokoro: [...state.kokoro.voices],
        piper: [...state.piper.voices],
      };
    }
    const eng = normalizeEngine(engine);
    if (eng === 'kokoro') return [...state.kokoro.voices];
    if (eng === 'piper') return [...state.piper.voices];
    return [];
  }

  function isVoiceCached(engine, voiceId) {
    const eng = normalizeEngine(engine);
    if (eng === 'os') return true;
    const state = getCacheState();
    const target = String(voiceId || '').trim();
    if (eng === 'kokoro') {
      if (!target) return state.kokoro.modelReady;
      return state.kokoro.modelReady && Boolean(getNeuralVoiceById('kokoro', target) || state.kokoro.voices.includes(target));
    }
    if (eng === 'piper') {
      if (!target) return state.piper.voices.length > 0;
      return state.piper.voices.includes(target);
    }
    return false;
  }

  function markVoiceCached(engine, voiceId, meta = {}) {
    const eng = normalizeEngine(engine);
    const target = String(voiceId || '').trim();
    if (eng === 'os' || !target) return getCacheState();
    const state = reloadCacheState();
    const voiceMeta = getNeuralVoiceById(eng, target);
    const nowIso = meta.downloadedAt || new Date().toISOString();

    if (eng === 'kokoro') {
      state.kokoro.modelReady = true;
      if (!state.kokoro.voices.includes(target)) state.kokoro.voices.push(target);
      state.kokoro.sizeMB = Number.isFinite(Number(meta.sizeMB)) ? Number(meta.sizeMB) : (voiceMeta?.sizeMB || 85);
      if (meta.backend === 'webgpu' || meta.backend === 'wasm') state.kokoro.backend = meta.backend;
      state.kokoro.downloadedAt = nowIso;
    } else if (eng === 'piper') {
      if (!state.piper.voices.includes(target)) state.piper.voices.push(target);
      state.piper.sizesMB[target] = Number.isFinite(Number(meta.sizeMB)) ? Number(meta.sizeMB) : (voiceMeta?.sizeMB || 20);
      state.piper.downloadedAt = nowIso;
    }

    cacheState = state;
    return normalizeCacheState(persistCacheState());
  }

  async function toAudioBuffer(rawAudio, ctx) {
    if (!rawAudio) {
      throw new Error('Neural engine returned empty audio');
    }
    // Already an AudioBuffer-like object
    if (typeof rawAudio.getChannelData === 'function') {
      return rawAudio;
    }
    // Kokoro RawAudio shape: { audio: Float32Array, sampling_rate | samplingRate }
    if (rawAudio.audio && typeof rawAudio.audio.length === 'number') {
      const samples = rawAudio.audio instanceof Float32Array
        ? rawAudio.audio
        : new Float32Array(rawAudio.audio);
      const sampleRate = Number(rawAudio.sampling_rate || rawAudio.samplingRate) || 24000;
      const buf = ctx.createBuffer(1, samples.length, sampleRate);
      if (typeof buf.copyToChannel === 'function') {
        buf.copyToChannel(samples, 0);
      } else if (typeof buf.getChannelData === 'function') {
        buf.getChannelData(0).set(samples);
      }
      return buf;
    }
    // Blob / ArrayBuffer / TypedArray (e.g. Piper WAV Blob)
    if (typeof rawAudio.arrayBuffer === 'function') {
      const arrayBuf = await rawAudio.arrayBuffer();
      return await ctx.decodeAudioData(arrayBuf);
    }
    if (rawAudio instanceof ArrayBuffer) {
      return await ctx.decodeAudioData(rawAudio);
    }
    if (ArrayBuffer.isView(rawAudio)) {
      const slice = rawAudio.buffer.slice(rawAudio.byteOffset, rawAudio.byteOffset + rawAudio.byteLength);
      return await ctx.decodeAudioData(slice);
    }
    throw new Error('Unsupported neural audio format');
  }

  async function playAudioBuffer(audioBuffer, { volume = 1.0, rate = 0.92, onStart, onEnd } = {}) {
    stop();
    const myToken = playToken;
    const ctx = await ensureAudioContextReady();
    if (myToken !== playToken) return false;

    const source = ctx.createBufferSource();
    const gainNode = ctx.createGain();
    source.buffer = audioBuffer;
    source.playbackRate.value = clampNeuralRate(rate);
    gainNode.gain.value = clampNeuralVolume(volume);

    source.connect(gainNode);
    gainNode.connect(ctx.destination);

    activeSource = source;
    activeGain = gainNode;

    source.onended = () => {
      if (activeSource === source) {
        activeSource = null;
        activeGain = null;
      }
      if (typeof onEnd === 'function') {
        try { onEnd(); } catch {}
      }
    };

    if (typeof onStart === 'function') {
      try { onStart(); } catch {}
    }
    source.start(0);
    return true;
  }

  async function initKokoro(onProgress = null, allowDownload = false) {
    if (kokoroInstance) return kokoroInstance;
    if (kokoroInitPromise) return kokoroInitPromise;
    if (!allowDownload && !isVoiceCached('kokoro')) {
      throw new Error('Kokoro model is not cached');
    }

    kokoroInitPromise = (async () => {
      const mod = await loadKokoroFn();
      const KokoroTTS = mod?.KokoroTTS || mod?.default?.KokoroTTS || mod?.default;
      if (!KokoroTTS || typeof KokoroTTS.from_pretrained !== 'function') {
        throw new Error('kokoro-js module did not expose KokoroTTS.from_pretrained');
      }

      const preferredDevice = await detectBackend();
      const fileProgress = new Map();
      const expectedTotalBytes = 85 * BYTES_PER_MB;

      const handleRawProgress = (info) => {
        if (!onProgress || !info || typeof info !== 'object') return;
        const fileKey = String(info.file || 'model');
        const prev = fileProgress.get(fileKey) || { loaded: 0, total: 0 };
        const loaded = Number.isFinite(Number(info.loaded)) ? Number(info.loaded) : prev.loaded;
        const total = Number.isFinite(Number(info.total)) ? Number(info.total) : prev.total;
        fileProgress.set(fileKey, { loaded, total });

        let sumLoaded = 0;
        let sumTotal = 0;
        for (const entry of fileProgress.values()) {
          sumLoaded += entry.loaded;
          sumTotal += entry.total;
        }
        const effectiveTotal = sumTotal > 0 ? sumTotal : expectedTotalBytes;
        const percent = computeProgressPercent(sumLoaded, effectiveTotal, Number.isFinite(Number(info.progress)) ? Number(info.progress) : null);
        onProgress({
          engine: 'kokoro',
          percent,
          loadedBytes: sumLoaded,
          totalBytes: effectiveTotal,
          status: info.status || 'downloading',
          file: info.file,
        });
      };

      const createWithDevice = async (device) => {
        return await KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
          dtype: 'q8',
          device,
          progress_callback: handleRawProgress,
        });
      };

      try {
        kokoroInstance = await createWithDevice(preferredDevice);
        detectedBackend = preferredDevice;
      } catch (err) {
        if (preferredDevice === 'webgpu') {
          // Automatic WASM fallback if WebGPU fails at runtime
          detectedBackend = 'wasm';
          kokoroInstance = await createWithDevice('wasm');
        } else {
          throw err;
        }
      }
      return kokoroInstance;
    })();

    try {
      return await kokoroInitPromise;
    } finally {
      kokoroInitPromise = null;
    }
  }

  async function initPiper(allowDownload = false, voiceId = null) {
    if (piperModule) return piperModule;
    if (piperInitPromise) return piperInitPromise;
    if (!allowDownload && !isVoiceCached('piper', voiceId)) {
      throw new Error('Piper voice is not cached');
    }

    piperInitPromise = (async () => {
      const mod = await loadPiperFn();
      const api = mod?.default && typeof mod.default.predict === 'function' ? mod.default : mod;
      if (!api || typeof api.predict !== 'function') {
        throw new Error('piper-tts-web module did not expose predict()');
      }
      detectedBackend = await detectBackend();
      piperModule = api;
      return piperModule;
    })();

    try {
      return await piperInitPromise;
    } finally {
      piperInitPromise = null;
    }
  }

  async function synthesizeToAudioBuffer(text, engine, voiceId) {
    const ctx = getOrCreateAudioContext();
    if (engine === 'kokoro') {
      const instance = await initKokoro(null, false);
      const raw = await instance.generate(text, { voice: voiceId });
      return await toAudioBuffer(raw, ctx);
    }
    if (engine === 'piper') {
      const api = await initPiper(false, voiceId);
      const raw = await api.predict({ text, voiceId });
      return await toAudioBuffer(raw, ctx);
    }
    throw new Error(`Unsupported neural engine: ${engine}`);
  }

  function invokeOsFallback(text, opts, perCallFallback) {
    const fn = typeof perCallFallback === 'function' ? perCallFallback : defaultOsFallback;
    if (typeof fn === 'function') {
      fn(text, opts);
      return true;
    }
    return false;
  }

  async function speak(text, options = {}) {
    const clean = String(text || '').trim();
    if (!clean) {
      return { engine: 'os', backend: 'os', spoken: false, fallback: false, cacheHit: false, reason: 'empty' };
    }

    const effectiveEngine = normalizeEngine(options.engine);
    const lang = normalizeLangCode(options.lang || 'en');
    const volume = clampNeuralVolume(options.volume);
    const rate = clampNeuralRate(options.rate);
    const isFullSentence = Boolean(options.isFullSentence);
    const osOpts = { lang, volume, rate, isFullSentence };

    if (effectiveEngine === 'os') {
      stop();
      const spoken = invokeOsFallback(clean, osOpts, options.osFallback);
      return { engine: 'os', backend: 'os', spoken, fallback: false, cacheHit: false };
    }

    const effectiveVoiceId = String(options.voiceId || getDefaultNeuralVoice(effectiveEngine, lang) || '').trim();
    if (!effectiveVoiceId || !isVoiceCached(effectiveEngine, effectiveVoiceId)) {
      // Strict no-auto-download guard: silently fall back to OS speech
      const spoken = invokeOsFallback(clean, osOpts, options.osFallback);
      return {
        engine: 'os',
        backend: 'os',
        spoken,
        fallback: true,
        cacheHit: false,
        reason: effectiveVoiceId ? 'not-cached' : 'no-voice-for-lang',
      };
    }

    // 0ms urgent pre-cache lookup
    const cacheKey = makeUrgentCacheKey(effectiveEngine, effectiveVoiceId, lang, clean);
    if (urgentCache.has(cacheKey)) {
      try {
        const played = await playAudioBuffer(urgentCache.get(cacheKey), {
          volume,
          rate,
          onStart: options.onStart,
          onEnd: options.onEnd,
        });
        return {
          engine: effectiveEngine,
          voiceId: effectiveVoiceId,
          backend: detectedBackend || (effectiveEngine === 'kokoro' ? (cacheState.kokoro.backend || 'wasm') : 'wasm'),
          spoken: played,
          fallback: false,
          cacheHit: true,
          cacheKey,
        };
      } catch (err) {
        const spoken = invokeOsFallback(clean, osOpts, options.osFallback);
        return {
          engine: 'os',
          backend: 'os',
          spoken,
          fallback: true,
          cacheHit: false,
          reason: 'playback-error',
          error: err?.message || String(err),
        };
      }
    }

    // Synthesize on demand from already-cached weights
    const startToken = playToken + 1;
    stop();
    try {
      const audioBuffer = await synthesizeToAudioBuffer(clean, effectiveEngine, effectiveVoiceId);
      if (playToken !== startToken) {
        return {
          engine: effectiveEngine,
          voiceId: effectiveVoiceId,
          backend: detectedBackend || 'wasm',
          spoken: false,
          fallback: false,
          cacheHit: false,
          cancelled: true,
        };
      }
      const played = await playAudioBuffer(audioBuffer, {
        volume,
        rate,
        onStart: options.onStart,
        onEnd: options.onEnd,
      });
      return {
        engine: effectiveEngine,
        voiceId: effectiveVoiceId,
        backend: detectedBackend || 'wasm',
        spoken: played,
        fallback: false,
        cacheHit: false,
      };
    } catch (err) {
      if (playToken !== startToken) {
        return {
          engine: effectiveEngine,
          voiceId: effectiveVoiceId,
          backend: detectedBackend || 'wasm',
          spoken: false,
          fallback: false,
          cacheHit: false,
          cancelled: true,
        };
      }
      const spoken = invokeOsFallback(clean, osOpts, options.osFallback);
      return {
        engine: 'os',
        backend: 'os',
        spoken,
        fallback: true,
        cacheHit: false,
        reason: 'error',
        error: err?.message || String(err),
      };
    }
  }

  async function downloadAndEnableVoice({ engine, voiceId, lang = 'en', onProgress = null } = {}) {
    const eng = normalizeEngine(engine);
    if (eng === 'os') {
      throw new Error('Built-in OS voice does not require download');
    }
    const targetVoiceId = String(voiceId || getDefaultNeuralVoice(eng, lang) || '').trim();
    if (!targetVoiceId) {
      throw new Error(`No ${eng} voice available for language "${lang}"`);
    }
    const voiceMeta = getNeuralVoiceById(eng, targetVoiceId);
    const expectedTotalBytes = (voiceMeta?.sizeMB || (eng === 'kokoro' ? 85 : 20)) * BYTES_PER_MB;

    const report = (payload) => {
      const enriched = {
        engine: eng,
        voiceId: targetVoiceId,
        ...payload,
      };
      emitStatus(enriched);
      if (typeof onProgress === 'function') onProgress(enriched);
    };

    report({
      percent: 0,
      loadedBytes: 0,
      totalBytes: expectedTotalBytes,
      status: 'starting',
    });

    try {
      if (eng === 'kokoro') {
        await initKokoro((p) => report(p), true);
      } else if (eng === 'piper') {
        const api = await initPiper(true, targetVoiceId);
        if (typeof api.download === 'function') {
          await api.download(targetVoiceId, (info) => {
            const loaded = Number.isFinite(Number(info?.loaded)) ? Number(info.loaded) : 0;
            const total = Number.isFinite(Number(info?.total)) && Number(info.total) > 0
              ? Number(info.total)
              : expectedTotalBytes;
            const percent = computeProgressPercent(loaded, total);
            report({
              percent,
              loadedBytes: loaded,
              totalBytes: total,
              status: 'downloading',
              url: info?.url,
            });
          });
        }
      }

      const backend = detectedBackend || 'wasm';
      const sizeMB = voiceMeta?.sizeMB || (eng === 'kokoro' ? 85 : 20);
      markVoiceCached(eng, targetVoiceId, { sizeMB, backend });

      report({
        percent: 100,
        loadedBytes: expectedTotalBytes,
        totalBytes: expectedTotalBytes,
        status: 'ready',
      });

      return {
        ok: true,
        engine: eng,
        voiceId: targetVoiceId,
        backend,
        cached: true,
        sizeMB,
      };
    } catch (err) {
      report({
        percent: 0,
        loadedBytes: 0,
        totalBytes: expectedTotalBytes,
        status: 'error',
        error: err?.message || String(err),
      });
      throw err;
    }
  }

  function clearUrgentEntries(engine = null, voiceId = null) {
    if (!engine) {
      urgentCache.clear();
      return;
    }
    const eng = normalizeEngine(engine);
    const voice = voiceId ? String(voiceId).trim().toLowerCase() : null;
    const prefix = voice ? `${eng}::${voice}::` : `${eng}::`;
    for (const key of [...urgentCache.keys()]) {
      if (key.startsWith(prefix)) urgentCache.delete(key);
    }
  }

  async function removeDownloadedVoice({ engine, voiceId } = {}) {
    const eng = normalizeEngine(engine);
    const targetVoiceId = voiceId ? String(voiceId).trim() : null;
    const removedCaches = [];
    const removedDatabases = [];

    if (eng === 'os') {
      return { ok: true, engine: 'os', voiceId: null, removedCaches, removedDatabases, remainingCached: [] };
    }

    const state = reloadCacheState();
    let shouldClearEngineStores = false;

    if (eng === 'kokoro') {
      clearUrgentEntries('kokoro');
      kokoroInstance = null;
      state.kokoro = { modelReady: false, voices: [], sizeMB: 0, backend: null, downloadedAt: null };
      shouldClearEngineStores = true;
    } else if (eng === 'piper') {
      if (targetVoiceId) {
        clearUrgentEntries('piper', targetVoiceId);
        state.piper.voices = state.piper.voices.filter(v => v !== targetVoiceId);
        delete state.piper.sizesMB[targetVoiceId];
        if (piperModule && typeof piperModule.remove === 'function') {
          try { await piperModule.remove(targetVoiceId); } catch {}
        }
      } else {
        clearUrgentEntries('piper');
        state.piper.voices = [];
        state.piper.sizesMB = {};
        if (piperModule && typeof piperModule.flush === 'function') {
          try { await piperModule.flush(); } catch {}
        }
      }
      if (state.piper.voices.length === 0) {
        state.piper.downloadedAt = null;
        piperModule = null;
        shouldClearEngineStores = true;
      }
    }

    cacheState = state;
    persistCacheState();

    if (shouldClearEngineStores) {
      // Clear Cache API entries matching this neural engine only (never app shell cache)
      const cachesApi = getCachesApi();
      if (cachesApi && typeof cachesApi.keys === 'function' && typeof cachesApi.delete === 'function') {
        try {
          const names = await cachesApi.keys();
          for (const name of names) {
            if (isEngineCacheName(name, eng)) {
              const deleted = await cachesApi.delete(name);
              if (deleted) removedCaches.push(name);
            }
          }
        } catch {}
      }

      // Clear IndexedDB databases matching this neural engine only
      const idbApi = getIndexedDBApi();
      if (idbApi && typeof idbApi.deleteDatabase === 'function') {
        const candidateNames = new Set(KNOWN_NEURAL_DB_NAMES.filter(name => isEngineCacheName(name, eng)));
        if (typeof idbApi.databases === 'function') {
          try {
            const dbs = await idbApi.databases();
            for (const db of (dbs || [])) {
              if (db && db.name && isEngineCacheName(db.name, eng)) {
                candidateNames.add(db.name);
              }
            }
          } catch {}
        }
        for (const dbName of candidateNames) {
          const ok = await deleteIndexedDatabase(idbApi, dbName);
          if (ok) removedDatabases.push(dbName);
        }
      }
    }

    const remainingCached = eng === 'kokoro' ? [...state.kokoro.voices] : [...state.piper.voices];
    emitStatus({ engine: eng, voiceId: targetVoiceId, status: 'removed', remainingCached });

    return {
      ok: true,
      engine: eng,
      voiceId: targetVoiceId,
      removedCaches,
      removedDatabases,
      remainingCached,
    };
  }

  async function precacheUrgentPhrases({ lang = 'en', engine, voiceId, rate = 1.0 } = {}) {
    const eng = normalizeEngine(engine);
    if (eng === 'os') {
      return { skipped: true, reason: 'os-engine', cachedCount: 0, keys: [], errors: [] };
    }
    const normLang = normalizeLangCode(lang);
    const effectiveVoiceId = String(voiceId || getDefaultNeuralVoice(eng, normLang) || '').trim();
    if (!effectiveVoiceId || !isVoiceCached(eng, effectiveVoiceId)) {
      // Strict no-auto-download guard
      return {
        skipped: true,
        reason: effectiveVoiceId ? 'not-cached' : 'no-voice-for-lang',
        cachedCount: 0,
        keys: [],
        errors: [],
      };
    }

    const phrases = getUrgentPhrasesForLang(normLang);
    const keys = [];
    const errors = [];
    let cachedCount = 0;

    for (const phrase of phrases) {
      const key = makeUrgentCacheKey(eng, effectiveVoiceId, normLang, phrase.text);
      keys.push(key);
      if (urgentCache.has(key)) {
        cachedCount += 1;
        continue;
      }
      try {
        const buffer = await synthesizeToAudioBuffer(phrase.text, eng, effectiveVoiceId);
        // Store base synthesis buffer; playbackRate applies live prefs.rate at speak time
        if (buffer && typeof buffer === 'object') {
          urgentCache.set(key, buffer);
          cachedCount += 1;
        }
      } catch (err) {
        errors.push({ phrase: phrase.text, key, error: err?.message || String(err) });
      }
    }

    return {
      skipped: false,
      engine: eng,
      voiceId: effectiveVoiceId,
      lang: normLang,
      rate: clampNeuralRate(rate),
      cachedCount,
      keys,
      errors,
    };
  }

  return {
    getBackend,
    detectBackend,
    getCacheState,
    getCachedVoices,
    isVoiceCached,
    markVoiceCached,
    hasUrgentCache: (key) => urgentCache.has(key),
    getUrgentCacheSize: () => urgentCache.size,
    clearUrgentCache: () => clearUrgentEntries(),
    getVoicesForLang: getNeuralVoicesForLang,
    getDefaultVoice: getDefaultNeuralVoice,
    getUrgentPhrasesForLang,
    makeUrgentCacheKey,
    speak,
    stop,
    setVolume,
    downloadAndEnableVoice,
    removeDownloadedVoice,
    precacheUrgentPhrases,
  };
}
