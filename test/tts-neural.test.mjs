import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SUPPORTED_LANGUAGES, getLocalizedBoards } from '../predictions.js';
import {
  DEFAULT_VOICE_ENGINE,
  NEURAL_VOICE_CATALOG,
  VOICE_ENGINES,
  clampNeuralRate,
  clampNeuralVolume,
  createNeuralTTS,
  detectWebGPU,
  getDefaultNeuralVoice,
  getNeuralVoiceById,
  getNeuralVoicesForLang,
  getUrgentPhrasesForLang,
  makeUrgentCacheKey,
  normalizeEngine,
} from '../tts-neural.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    _map: map,
  };
}

function createFakeAudioContext() {
  const sources = [];
  const gains = [];
  let resumed = false;

  const ctx = {
    state: 'suspended',
    destination: { kind: 'destination' },
    sources,
    gains,
    get resumed() { return resumed; },
    async resume() {
      resumed = true;
      ctx.state = 'running';
    },
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        _data: data,
        getChannelData() { return data; },
        copyToChannel(src) { data.set(src); },
      };
    },
    createBufferSource() {
      const src = {
        buffer: null,
        playbackRate: { value: 1 },
        connectedTo: null,
        startedAt: null,
        stopped: false,
        disconnected: false,
        onended: null,
        connect(node) { src.connectedTo = node; },
        disconnect() { src.disconnected = true; },
        start(when = 0) { src.startedAt = when; },
        stop() { src.stopped = true; },
      };
      sources.push(src);
      return src;
    },
    createGain() {
      const gain = {
        gain: { value: 1 },
        connectedTo: null,
        disconnected: false,
        connect(node) { gain.connectedTo = node; },
        disconnect() { gain.disconnected = true; },
      };
      gains.push(gain);
      return gain;
    },
    async decodeAudioData(arrayBuf) {
      const bytes = arrayBuf instanceof ArrayBuffer ? arrayBuf.byteLength : 16;
      return ctx.createBuffer(1, Math.max(4, bytes), 22050);
    },
  };
  return ctx;
}

function createFakeCaches(initialNames = []) {
  const set = new Set(initialNames);
  const deleted = [];
  return {
    deleted,
    async keys() { return [...set]; },
    async delete(name) {
      deleted.push(name);
      return set.delete(name);
    },
    _set: set,
  };
}

function createFakeIndexedDB(initialNames = []) {
  const set = new Set(initialNames);
  const deleted = [];
  return {
    deleted,
    async databases() {
      return [...set].map(name => ({ name, version: 1 }));
    },
    deleteDatabase(name) {
      deleted.push(name);
      set.delete(name);
      const req = { onsuccess: null, onerror: null, onblocked: null };
      queueMicrotask(() => req.onsuccess?.({ target: req }));
      return req;
    },
    _set: set,
  };
}

describe('Natural Neural TTS — Catalog & Defaults', () => {
  it('keeps built-in OS voice as the zero-wait default engine', () => {
    assert.equal(DEFAULT_VOICE_ENGINE, 'os');
    assert.equal(normalizeEngine(undefined), 'os');
    assert.equal(normalizeEngine('unknown'), 'os');
    assert.equal(normalizeEngine('kokoro'), 'kokoro');
    assert.equal(normalizeEngine('PIPER'), 'piper');
    assert.deepEqual(VOICE_ENGINES.map(e => e.id), ['os', 'kokoro', 'piper']);
  });

  it('exposes curated Kokoro voices for English plus es/fr/hi/pt/ja/zh', () => {
    const enIds = getNeuralVoicesForLang('kokoro', 'en').map(v => v.id);
    for (const id of ['af_heart', 'af_bella', 'af_nicole', 'bf_emma', 'am_michael']) {
      assert.ok(enIds.includes(id), `Missing curated Kokoro English voice: ${id}`);
    }
    assert.equal(getDefaultNeuralVoice('kokoro', 'en'), 'af_heart');
    assert.equal(getDefaultNeuralVoice('kokoro', 'en-US'), 'af_heart');

    const supportedCodes = new Set(SUPPORTED_LANGUAGES.map(l => l.code));
    for (const code of ['es', 'fr', 'hi', 'pt', 'ja', 'zh']) {
      assert.ok(supportedCodes.has(code), `Expected ${code} in SUPPORTED_LANGUAGES`);
      const voices = getNeuralVoicesForLang('kokoro', code);
      assert.ok(voices.length >= 1, `Expected at least one Kokoro voice for ${code}`);
      assert.ok(getDefaultNeuralVoice('kokoro', code));
    }

    assert.equal(getNeuralVoicesForLang('os', 'en').length, 0);
    assert.equal(getDefaultNeuralVoice('os', 'en'), null);
    assert.equal(getNeuralVoiceById('kokoro', 'af_heart').locale, 'en-US');
  });

  it('exposes curated ~20 MB Piper voices covering English accents plus es/fr/de/ar/ko/zh/hi/pt/ja', () => {
    const supportedCodes = new Set(SUPPORTED_LANGUAGES.map(l => l.code));
    const enVoices = getNeuralVoicesForLang('piper', 'en');
    assert.ok(enVoices.length >= 4, 'Expected multiple English Piper accents');
    assert.ok(enVoices.some(v => v.locale === 'en-US'));
    assert.ok(enVoices.some(v => v.locale === 'en-GB'));
    assert.ok(enVoices.every(v => v.sizeMB === 20));

    for (const code of ['en', 'es', 'fr', 'de', 'ar', 'ko', 'zh', 'hi', 'pt', 'ja']) {
      assert.ok(supportedCodes.has(code), `Expected ${code} in SUPPORTED_LANGUAGES`);
      const voices = getNeuralVoicesForLang('piper', code);
      assert.ok(voices.length >= 1, `Expected Piper voice for ${code}`);
      assert.ok(voices.every(v => v.sizeMB <= 25));
    }
    assert.equal(NEURAL_VOICE_CATALOG.piper.every(v => v.engine === 'piper'), true);
  });

  it('clamps volume (0..1) and rate (0.5..2.0) safely', () => {
    assert.equal(clampNeuralVolume(-0.4), 0);
    assert.equal(clampNeuralVolume(1.8), 1);
    assert.equal(clampNeuralVolume(0.654), 0.65);
    assert.equal(clampNeuralVolume(NaN), 1);

    assert.equal(clampNeuralRate(0.1), 0.5);
    assert.equal(clampNeuralRate(3.0), 2.0);
    assert.equal(clampNeuralRate(0.85), 0.85);
    assert.equal(clampNeuralRate(undefined), 0.92);
  });
});

describe('Natural Neural TTS — WebGPU Detection & WASM Fallback', () => {
  it('selects webgpu when navigator.gpu.requestAdapter() returns an adapter', async () => {
    const backend = await detectWebGPU({
      gpu: { requestAdapter: async () => ({ name: 'fake-gpu' }) },
    });
    assert.equal(backend, 'webgpu');
  });

  it('falls back to wasm when WebGPU is missing, returns null, or throws', async () => {
    assert.equal(await detectWebGPU({}), 'wasm');
    assert.equal(await detectWebGPU({ gpu: { requestAdapter: async () => null } }), 'wasm');
    assert.equal(await detectWebGPU({ gpu: { requestAdapter: async () => { throw new Error('blocked'); } } }), 'wasm');
  });

  it('retries Kokoro initialization on wasm when webgpu fails at runtime', async () => {
    const devicesTried = [];
    const storage = createMemoryStorage();
    const tts = createNeuralTTS({
      localStorage: storage,
      navigator: { gpu: { requestAdapter: async () => ({ name: 'flaky-gpu' }) } },
      audioContext: createFakeAudioContext(),
      loadKokoro: async () => ({
        KokoroTTS: {
          from_pretrained: async (_id, opts) => {
            devicesTried.push(opts.device);
            if (opts.device === 'webgpu') throw new Error('WebGPU shader failure');
            return {
              generate: async () => ({ audio: new Float32Array([0.1, 0.2]), sampling_rate: 24000 }),
            };
          },
        },
      }),
    });

    const result = await tts.downloadAndEnableVoice({ engine: 'kokoro', voiceId: 'af_heart' });
    assert.deepEqual(devicesTried, ['webgpu', 'wasm']);
    assert.equal(result.backend, 'wasm');
    assert.equal(tts.getBackend(), 'wasm');
  });
});

describe('Natural Neural TTS — Routing, No-Auto-Download Guard & Fallback', () => {
  it('routes default os engine directly to OS fallback without calling neural loaders', async () => {
    let kokoroLoaded = 0;
    let piperLoaded = 0;
    const osCalls = [];
    const tts = createNeuralTTS({
      localStorage: createMemoryStorage(),
      loadKokoro: async () => { kokoroLoaded += 1; throw new Error('should not load'); },
      loadPiper: async () => { piperLoaded += 1; throw new Error('should not load'); },
      osFallback: (text, opts) => osCalls.push({ text, opts }),
    });

    const res = await tts.speak('Hello Momma', { engine: 'os', lang: 'en', volume: 0.7, rate: 0.85 });
    assert.equal(res.engine, 'os');
    assert.equal(res.fallback, false);
    assert.equal(res.spoken, true);
    assert.equal(kokoroLoaded, 0);
    assert.equal(piperLoaded, 0);
    assert.deepEqual(osCalls, [{ text: 'Hello Momma', opts: { lang: 'en', volume: 0.7, rate: 0.85, isFullSentence: false } }]);
  });

  it('never auto-downloads uncached neural models on speak() or precacheUrgentPhrases()', async () => {
    let kokoroLoaded = 0;
    let piperLoaded = 0;
    const osCalls = [];
    const tts = createNeuralTTS({
      localStorage: createMemoryStorage(),
      loadKokoro: async () => { kokoroLoaded += 1; throw new Error('should not auto-download'); },
      loadPiper: async () => { piperLoaded += 1; throw new Error('should not auto-download'); },
      osFallback: (text, opts) => osCalls.push({ text, opts }),
    });

    const kokoroRes = await tts.speak('Water', { engine: 'kokoro', voiceId: 'af_heart', lang: 'en', volume: 0.8, rate: 0.9 });
    assert.equal(kokoroRes.engine, 'os');
    assert.equal(kokoroRes.fallback, true);
    assert.equal(kokoroRes.reason, 'not-cached');

    const piperRes = await tts.speak('Pain', { engine: 'piper', voiceId: 'en_US-amy-medium', lang: 'en', volume: 0.6, rate: 1.0 });
    assert.equal(piperRes.engine, 'os');
    assert.equal(piperRes.fallback, true);
    assert.equal(piperRes.reason, 'not-cached');

    const precacheRes = await tts.precacheUrgentPhrases({ lang: 'en', engine: 'kokoro', voiceId: 'af_heart' });
    assert.equal(precacheRes.skipped, true);
    assert.equal(precacheRes.reason, 'not-cached');
    assert.equal(precacheRes.cachedCount, 0);

    assert.equal(kokoroLoaded, 0);
    assert.equal(piperLoaded, 0);
    assert.equal(osCalls.length, 2);
  });

  it('silently falls back to OS speech when a cached neural engine fails to initialize or synthesize', async () => {
    const storage = createMemoryStorage();
    const osCalls = [];
    let shouldFailGenerate = false;

    const tts = createNeuralTTS({
      localStorage: storage,
      audioContext: createFakeAudioContext(),
      osFallback: (text, opts) => osCalls.push({ text, opts }),
      loadKokoro: async () => ({
        KokoroTTS: {
          from_pretrained: async () => ({
            generate: async () => {
              if (shouldFailGenerate) throw new Error('Out of memory');
              return { audio: new Float32Array([0.1, 0.2]), sampling_rate: 24000 };
            },
          }),
        },
      }),
    });

    // Mark cached as if previously downloaded, then simulate failure
    tts.markVoiceCached('kokoro', 'af_heart', { sizeMB: 85, backend: 'wasm' });
    shouldFailGenerate = true;
    const res = await tts.speak('Help me', { engine: 'kokoro', voiceId: 'af_heart', lang: 'en', volume: 0.9, rate: 0.95 });
    assert.equal(res.engine, 'os');
    assert.equal(res.fallback, true);
    assert.equal(res.reason, 'error');
    assert.match(res.error, /Out of memory/);
    assert.equal(osCalls.length, 1);
    assert.equal(osCalls[0].text, 'Help me');

    // Init failure case
    const failingInit = createNeuralTTS({
      localStorage: storage,
      audioContext: createFakeAudioContext(),
      osFallback: (text) => osCalls.push({ text }),
      loadPiper: async () => { throw new Error('Network unreachable'); },
    });
    failingInit.markVoiceCached('piper', 'en_US-amy-medium', { sizeMB: 20 });
    const initRes = await failingInit.speak('Nurse', { engine: 'piper', voiceId: 'en_US-amy-medium', lang: 'en' });
    assert.equal(initRes.engine, 'os');
    assert.equal(initRes.fallback, true);
    assert.equal(initRes.reason, 'error');
    assert.match(initRes.error, /Network unreachable/);
    assert.equal(osCalls.length, 2);
  });
});

describe('Natural Neural TTS — Web Audio Volume/Rate Wiring & Stop Cancellation', () => {
  it('wires clamped prefs.volume to GainNode and prefs.rate to AudioBufferSourceNode.playbackRate, and cancels via stop()', async () => {
    const storage = createMemoryStorage();
    const audioCtx = createFakeAudioContext();
    let started = 0;
    let ended = 0;

    const tts = createNeuralTTS({
      localStorage: storage,
      audioContext: audioCtx,
      loadKokoro: async () => ({
        KokoroTTS: {
          from_pretrained: async () => ({
            generate: async () => ({ audio: new Float32Array([0.1, -0.1, 0.2]), sampling_rate: 24000 }),
          }),
        },
      }),
    });

    await tts.downloadAndEnableVoice({ engine: 'kokoro', voiceId: 'af_heart' });
    const res = await tts.speak('I am okay', {
      engine: 'kokoro',
      voiceId: 'af_heart',
      lang: 'en',
      volume: 1.5, // clamped to 1.0
      rate: 0.78,
      onStart: () => { started += 1; },
      onEnd: () => { ended += 1; },
    });

    assert.equal(res.engine, 'kokoro');
    assert.equal(res.spoken, true);
    assert.equal(audioCtx.resumed, true);
    assert.equal(audioCtx.sources.length, 1);
    assert.equal(audioCtx.gains.length, 1);
    assert.equal(audioCtx.gains[0].gain.value, 1);
    assert.equal(audioCtx.sources[0].playbackRate.value, 0.78);
    assert.equal(audioCtx.sources[0].connectedTo, audioCtx.gains[0]);
    assert.equal(audioCtx.gains[0].connectedTo, audioCtx.destination);
    assert.equal(started, 1);

    tts.setVolume(0.35);
    assert.equal(audioCtx.gains[0].gain.value, 0.35);

    tts.stop();
    assert.equal(audioCtx.sources[0].stopped, true);
    assert.equal(audioCtx.sources[0].disconnected, true);
    assert.equal(audioCtx.gains[0].disconnected, true);

    // Second play with lower volume & over-max rate + onEnd callback
    await tts.speak('Thank you', {
      engine: 'kokoro',
      voiceId: 'af_heart',
      lang: 'en',
      volume: -0.2,
      rate: 2.5,
      onEnd: () => { ended += 1; },
    });
    assert.equal(audioCtx.gains[1].gain.value, 0);
    assert.equal(audioCtx.sources[1].playbackRate.value, 2);
    audioCtx.sources[1].onended?.();
    assert.equal(ended, 1);
  });

  it('cancels in-flight synthesis when stop() is called before audio playback begins', async () => {
    const audioCtx = createFakeAudioContext();
    let resolveGenerate;
    let signalStarted;
    const generateStarted = new Promise((resolve) => { signalStarted = resolve; });
    const tts = createNeuralTTS({
      localStorage: createMemoryStorage(),
      audioContext: audioCtx,
      loadKokoro: async () => ({
        KokoroTTS: {
          from_pretrained: async () => ({
            generate: () => {
              signalStarted();
              return new Promise((resolve) => { resolveGenerate = resolve; });
            },
          }),
        },
      }),
    });

    tts.markVoiceCached('kokoro', 'af_heart', { sizeMB: 85 });
    const pendingSpeak = tts.speak('Please wait', { engine: 'kokoro', voiceId: 'af_heart', lang: 'en' });
    await generateStarted;
    tts.stop();
    resolveGenerate({ audio: new Float32Array([0.1, 0.2]), sampling_rate: 24000 });
    const res = await pendingSpeak;
    assert.equal(res.cancelled, true);
    assert.equal(res.spoken, false);
    assert.equal(audioCtx.sources.length, 0);
  });
});

describe('Natural Neural TTS — Explicit Download, Persistence & Clean Removal', () => {
  it('reports live download progress, persists cache metadata, and clears Cache API + IndexedDB cleanly on removal', async () => {
    const storage = createMemoryStorage();
    const caches = createFakeCaches(['momma-voice-v7', 'transformers-cache', 'piper-voices-cache']);
    const indexedDB = createFakeIndexedDB(['transformers-cache', 'momma-other-db', 'piper-tts-web']);
    const progressEvents = [];
    const piperRemoved = [];

    const tts = createNeuralTTS({
      localStorage: storage,
      caches,
      indexedDB,
      audioContext: createFakeAudioContext(),
      loadKokoro: async () => ({
        KokoroTTS: {
          from_pretrained: async (_id, opts) => {
            opts.progress_callback?.({ status: 'downloading', file: 'model_q8.onnx', loaded: 42 * 1024 * 1024, total: 85 * 1024 * 1024 });
            opts.progress_callback?.({ status: 'downloading', file: 'model_q8.onnx', loaded: 85 * 1024 * 1024, total: 85 * 1024 * 1024 });
            return { generate: async () => ({ audio: new Float32Array([0.1]), sampling_rate: 24000 }) };
          },
        },
      }),
      loadPiper: async () => ({
        download: async (_voiceId, cb) => {
          cb?.({ url: 'voice.onnx', loaded: 10 * 1024 * 1024, total: 20 * 1024 * 1024 });
          cb?.({ url: 'voice.onnx', loaded: 20 * 1024 * 1024, total: 20 * 1024 * 1024 });
        },
        predict: async () => new Blob([new Uint8Array(64)], { type: 'audio/wav' }),
        remove: async (voiceId) => { piperRemoved.push(voiceId); },
      }),
    });

    // Kokoro download & progress
    const dlKokoro = await tts.downloadAndEnableVoice({
      engine: 'kokoro',
      voiceId: 'af_heart',
      onProgress: (e) => progressEvents.push(e),
    });
    assert.equal(dlKokoro.ok, true);
    assert.equal(progressEvents[0].status, 'starting');
    assert.ok(progressEvents.some(e => e.percent > 0 && e.percent < 100 && e.loadedBytes > 0));
    assert.equal(progressEvents.at(-1).status, 'ready');
    assert.equal(progressEvents.at(-1).percent, 100);
    assert.equal(tts.isVoiceCached('kokoro', 'af_heart'), true);
    // Shared Kokoro weights allow switching between curated Kokoro voices
    assert.equal(tts.isVoiceCached('kokoro', 'bf_emma'), true);

    // Persisted across a fresh instance
    const reloaded = createNeuralTTS({ localStorage: storage });
    assert.equal(reloaded.isVoiceCached('kokoro', 'af_heart'), true);
    assert.equal(reloaded.isVoiceCached('piper', 'en_US-amy-medium'), false);

    // Piper download (only downloaded voice should be marked cached)
    const piperEvents = [];
    await tts.downloadAndEnableVoice({
      engine: 'piper',
      voiceId: 'en_US-amy-medium',
      onProgress: (e) => piperEvents.push(e),
    });
    assert.equal(tts.isVoiceCached('piper', 'en_US-amy-medium'), true);
    assert.equal(tts.isVoiceCached('piper', 'en_GB-alba-medium'), false);
    assert.ok(piperEvents.some(e => e.percent === 50));
    assert.equal(piperEvents.at(-1).percent, 100);

    // Remove Kokoro: clears transformers-cache only, preserves app shell & piper & unrelated DB
    const rmKokoro = await tts.removeDownloadedVoice({ engine: 'kokoro', voiceId: 'af_heart' });
    assert.equal(rmKokoro.ok, true);
    assert.equal(tts.isVoiceCached('kokoro', 'af_heart'), false);
    assert.ok(rmKokoro.removedCaches.includes('transformers-cache'));
    assert.ok(!rmKokoro.removedCaches.includes('momma-voice-v7'));
    assert.ok(rmKokoro.removedDatabases.includes('transformers-cache'));
    assert.ok(!rmKokoro.removedDatabases.includes('momma-other-db'));
    assert.equal(tts.isVoiceCached('piper', 'en_US-amy-medium'), true);

    // Remove Piper voice: calls piper.remove() and clears piper cache/DB once empty
    const rmPiper = await tts.removeDownloadedVoice({ engine: 'piper', voiceId: 'en_US-amy-medium' });
    assert.equal(rmPiper.ok, true);
    assert.deepEqual(piperRemoved, ['en_US-amy-medium']);
    assert.equal(tts.isVoiceCached('piper', 'en_US-amy-medium'), false);
    assert.ok(rmPiper.removedCaches.includes('piper-voices-cache'));
    assert.ok(rmPiper.removedDatabases.includes('piper-tts-web'));
    assert.ok(caches._set.has('momma-voice-v7'), 'App shell cache must never be deleted');
    assert.ok(indexedDB._set.has('momma-other-db'), 'Unrelated IndexedDB must never be deleted');
  });
});

describe('Natural Neural TTS — 0ms Urgent Pre-Cache', () => {
  it('resolves the 4 localized urgent phrases deterministically and plays cache hits with zero re-synthesis', async () => {
    const enUrgent = getUrgentPhrasesForLang('en');
    assert.equal(enUrgent.length, 4);
    assert.deepEqual(
      enUrgent.map(p => p.text),
      getLocalizedBoards('en').starters.items.slice(0, 4).map(i => i.speakText || i.text),
    );

    const esUrgent = getUrgentPhrasesForLang('es');
    assert.equal(esUrgent.length, 4);
    assert.deepEqual(
      esUrgent.map(p => p.text),
      getLocalizedBoards('es').starters.items.slice(0, 4).map(i => i.speakText || i.text),
    );

    // Deterministic key normalization
    assert.equal(
      makeUrgentCacheKey('KOKORO', 'AF_HEART', 'en-US', '  Please   get the nurse '),
      makeUrgentCacheKey('kokoro', 'af_heart', 'en', 'please get the nurse'),
    );

    const synthesizedTexts = [];
    const audioCtx = createFakeAudioContext();
    const tts = createNeuralTTS({
      localStorage: createMemoryStorage(),
      audioContext: audioCtx,
      loadKokoro: async () => ({
        KokoroTTS: {
          from_pretrained: async () => ({
            generate: async (text) => {
              synthesizedTexts.push(text);
              return { audio: new Float32Array([0.1, 0.2, 0.3]), sampling_rate: 24000 };
            },
          }),
        },
      }),
    });

    await tts.downloadAndEnableVoice({ engine: 'kokoro', voiceId: 'af_heart' });
    const pre = await tts.precacheUrgentPhrases({ lang: 'en', engine: 'kokoro', voiceId: 'af_heart', rate: 0.9 });
    assert.equal(pre.skipped, false);
    assert.equal(pre.cachedCount, 4);
    assert.equal(pre.keys.length, 4);
    assert.equal(tts.getUrgentCacheSize(), 4);
    assert.equal(synthesizedTexts.length, 4);

    // Calling speak on an urgent phrase must hit cache with ZERO extra synthesize calls
    const restroomText = enUrgent[0].text;
    const hit = await tts.speak(restroomText, { engine: 'kokoro', voiceId: 'af_heart', lang: 'en', volume: 0.82, rate: 0.88 });
    assert.equal(hit.cacheHit, true);
    assert.equal(hit.spoken, true);
    assert.equal(hit.fallback, false);
    assert.equal(synthesizedTexts.length, 4, 'Urgent phrase playback must not re-synthesize');
    assert.equal(audioCtx.gains[0].gain.value, 0.82);
    assert.equal(audioCtx.sources[0].playbackRate.value, 0.88);

    // Removing the voice clears urgent cache entries
    await tts.removeDownloadedVoice({ engine: 'kokoro', voiceId: 'af_heart' });
    assert.equal(tts.getUrgentCacheSize(), 0);
  });
});

describe('Natural Neural TTS — Portuguese (pt-BR/pt-PT) & Hmong/Armenian Safe Fallback', () => {
  it('resolves Portuguese Kokoro (pf_dora, pm_alex) and Piper (pt_BR-faber-medium) voices across pt, pt-BR, and pt-PT', () => {
    for (const tag of ['pt', 'pt-BR', 'pt-PT']) {
      const kokoro = getNeuralVoicesForLang('kokoro', tag).map(v => v.id);
      assert.deepEqual(kokoro, ['pf_dora', 'pm_alex'], `Expected Kokoro pt voices for ${tag}`);
      assert.equal(getDefaultNeuralVoice('kokoro', tag), 'pf_dora');

      const piper = getNeuralVoicesForLang('piper', tag).map(v => v.id);
      assert.deepEqual(piper, ['pt_BR-faber-medium'], `Expected Piper pt voice for ${tag}`);
      assert.equal(getDefaultNeuralVoice('piper', tag), 'pt_BR-faber-medium');

      const urgent = getUrgentPhrasesForLang(tag);
      assert.equal(urgent.length, 4, `Expected 4 urgent phrases for ${tag}`);
      assert.ok(urgent.every(u => u.text.length > 0));
    }
  });

  it('safely handles hmn, hy, and hy-AM with no neural voices, zero exceptions, and clean OS fallback', async () => {
    let loaderCalled = false;
    const osCalls = [];
    const tts = createNeuralTTS({
      localStorage: createMemoryStorage(),
      loadKokoro: async () => { loaderCalled = true; throw new Error('Should never load for hmn/hy'); },
      loadPiper: async () => { loaderCalled = true; throw new Error('Should never load for hmn/hy'); },
      osFallback: (text, opts) => osCalls.push({ text, opts }),
    });

    for (const tag of ['hmn', 'hy', 'hy-AM']) {
      assert.deepEqual(getNeuralVoicesForLang('kokoro', tag), []);
      assert.deepEqual(getNeuralVoicesForLang('piper', tag), []);
      assert.equal(getDefaultNeuralVoice('kokoro', tag), null);
      assert.equal(getDefaultNeuralVoice('piper', tag), null);
      assert.equal(getUrgentPhrasesForLang(tag).length, 4);

      for (const engine of ['kokoro', 'piper']) {
        const speakRes = await tts.speak('Hello', { engine, lang: tag, volume: 0.9, rate: 0.9 });
        assert.equal(speakRes.engine, 'os');
        assert.equal(speakRes.fallback, true);
        assert.equal(speakRes.reason, 'no-voice-for-lang');
        assert.equal(speakRes.spoken, true);

        const preRes = await tts.precacheUrgentPhrases({ lang: tag, engine });
        assert.equal(preRes.skipped, true);
        assert.equal(preRes.reason, 'no-voice-for-lang');
        assert.equal(preRes.cachedCount, 0);
      }

      await assert.rejects(
        () => tts.downloadAndEnableVoice({ engine: 'kokoro', lang: tag }),
        /No kokoro voice available/i,
      );
      await assert.rejects(
        () => tts.downloadAndEnableVoice({ engine: 'piper', lang: tag }),
        /No piper voice available/i,
      );
    }

    assert.equal(loaderCalled, false);
    assert.equal(osCalls.length, 6);
  });
});
