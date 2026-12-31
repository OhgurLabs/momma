import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_LANGUAGES, getLanguageMeta } from '../predictions.js';
import {
  DEFAULT_VOICE_ENGINE,
  VOICE_ENGINES,
  getDefaultNeuralVoice,
  getNeuralVoicesForLang,
  getNeuralVoiceById,
  createNeuralTTS,
  normalizeEngine,
} from '../tts-neural.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const stylesCss = fs.readFileSync(path.join(rootDir, 'styles.css'), 'utf8');
const appJs = fs.readFileSync(path.join(rootDir, 'app.js'), 'utf8');

function extractSection(html, startMarker, endMarker) {
  const start = html.indexOf(startMarker);
  assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
  const end = endMarker ? html.indexOf(endMarker, start + startMarker.length) : html.length;
  assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
  return html.slice(start, end);
}

describe('index.html Voice Engine & Natural Voices UI contract', () => {
  const settingsModal = extractSection(indexHtml, 'id="modal-settings"', '<div class="toast"');

  it('places #voice-engine-select inside #modal-settings with all 3 required options', () => {
    const selectMatch = settingsModal.match(/<select[^>]*id="voice-engine-select"[^>]*>([\s\S]*?)<\/select>/);
    assert.ok(selectMatch, '#voice-engine-select not found inside #modal-settings');
    const selectInner = selectMatch[1];

    const decodeEntities = (s) => s.replace(/&amp;/g, '&').trim();
    const options = [...selectInner.matchAll(/<option\s+value="([^"]+)"[^>]*>([\s\S]*?)<\/option>/g)]
      .map(([, value, label]) => ({ value, label: decodeEntities(label) }));

    assert.deepEqual(
      options,
      VOICE_ENGINES.map(({ id, label }) => ({ value: id, label }))
    );
    assert.equal(options[0].value, 'os');
    assert.equal(options[0].label, 'Built-in Phone Voice (Instant)');
    assert.equal(options[1].value, 'kokoro');
    assert.equal(options[1].label, 'Natural Neural Voice — Kokoro (Warm US/UK & Global, ~85 MB)');
    assert.equal(options[2].value, 'piper');
    assert.equal(options[2].label, 'Lightweight Neural Voice — Piper (Fast CPU & 30+ Languages, ~20 MB)');
  });

  it('includes #os-voice-tip under Built-in Phone Voice mentioning iOS Enhanced and Android voices', () => {
    const tipMatch = settingsModal.match(/<[^>]*id="os-voice-tip"[^>]*>([\s\S]*?)<\/[a-z0-9]+>/i);
    assert.ok(tipMatch, '#os-voice-tip missing in #modal-settings');
    const tipText = tipMatch[1];
    assert.match(tipText, /Ava\/Samantha/i);
    assert.match(tipText, /Enhanced/i);
    assert.match(tipText, /Android/i);
    assert.match(tipText, /Google/i);
  });

  it('includes #neural-voice-panel hidden by default with picker, status badge, download, progress, and remove controls', () => {
    const panelStart = settingsModal.indexOf('id="neural-voice-panel"');
    assert.notEqual(panelStart, -1, '#neural-voice-panel missing');
    const openTag = settingsModal.slice(settingsModal.lastIndexOf('<div', panelStart), settingsModal.indexOf('>', panelStart) + 1);
    assert.match(openTag, /\bhidden\b/, '#neural-voice-panel must be hidden by default when engine is os');

    const panel = extractSection(settingsModal, 'id="neural-voice-panel"', 'id="os-voice-select-group"');
    assert.match(panel, /id="neural-voice-select"/);
    assert.match(panel, /id="neural-voice-status"/);
    assert.match(panel, /id="btn-download-voice"[^>]*>Download &amp; Enable Voice</);
    assert.match(panel, /id="neural-download-progress"[^>]*\bhidden\b/);
    assert.match(panel, /role="progressbar"/);
    assert.match(panel, /id="neural-download-fill"/);
    assert.match(panel, /id="neural-download-text"/);
    assert.match(panel, /id="btn-remove-voice"[^>]*\bhidden\b[^>]*>Remove Downloaded Voice</);
  });

  it('does not embed remote neural CDN scripts or model weights in index.html', () => {
    assert.doesNotMatch(indexHtml, /kokoro-js/i);
    assert.doesNotMatch(indexHtml, /piper-tts-web/i);
    assert.doesNotMatch(indexHtml, /huggingface/i);
  });
});

describe('styles.css neural voice UI styling & responsiveness', () => {
  it('styles neural controls with theme CSS variables and [hidden] guards', () => {
    for (const selector of [
      '.voice-tip',
      '.neural-voice-panel',
      '.neural-voice-header',
      '.neural-status-badge',
      '.neural-voice-actions',
      '.neural-action-btn',
      '.neural-progress-wrap',
      '.neural-progress-track',
      '.neural-progress-fill',
      '.neural-progress-text',
    ]) {
      assert.ok(stylesCss.includes(selector), `Missing CSS selector: ${selector}`);
    }

    assert.match(stylesCss, /\.neural-voice-panel\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
    assert.match(stylesCss, /\.neural-action-btn\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
    assert.match(stylesCss, /\.neural-progress-wrap\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
    assert.match(stylesCss, /\.voice-tip\[hidden\]\s*\{\s*display:\s*none;\s*\}/);

    // Ensure progress fill uses high-contrast theme variable in both Classic & Night themes
    const fillBlock = extractSection(stylesCss, '.neural-progress-fill {', '}');
    assert.match(fillBlock, /var\(--speak-border\)/);

    // Ensure status badges map states to theme variables
    assert.match(stylesCss, /\.neural-status-badge\[data-state="cached"\][\s\S]*?var\(--speak-bg\)[\s\S]*?var\(--speak-text\)/);
    assert.match(stylesCss, /\.neural-status-badge\[data-state="downloading"\][\s\S]*?var\(--select-bg\)[\s\S]*?var\(--select-text\)/);
    assert.match(stylesCss, /\.neural-status-badge\[data-state="error"\][\s\S]*?var\(--clear-bg\)[\s\S]*?var\(--clear-text\)/);
  });

  it('prevents mid-word wrapping on neural action buttons and stacks cleanly on phones', () => {
    const btnBlock = extractSection(stylesCss, '.neural-action-btn {', '}');
    assert.match(btnBlock, /word-break:\s*keep-all/);
    assert.match(btnBlock, /overflow-wrap:\s*normal/);
    assert.match(btnBlock, /hyphens:\s*none/);
    assert.match(btnBlock, /min-width:\s*0/);

    const mobileSection = extractSection(stylesCss, '@media (max-width: 720px)', 'input[type="range"]');
    assert.match(mobileSection, /\.neural-voice-actions\s*\{[\s\S]*?flex-direction:\s*column/);
    assert.match(mobileSection, /\.neural-action-btn\s*\{[\s\S]*?width:\s*100%/);
  });
});

describe('app.js neural TTS wiring & persistence contract', () => {
  it('imports tts-neural.js cleanly and defaults to zero-wait os engine', () => {
    assert.match(appJs, /from\s+['"]\.\/tts-neural\.js['"]/);
    assert.match(appJs, /voiceEngine:\s*DEFAULT_VOICE_ENGINE/);
    assert.equal(DEFAULT_VOICE_ENGINE, 'os');

    const kokoroDefault = appJs.match(/kokoroVoiceId:\s*'([^']+)'/);
    const piperDefault = appJs.match(/piperVoiceId:\s*'([^']+)'/);
    assert.ok(kokoroDefault, 'kokoroVoiceId default missing in app.js');
    assert.ok(piperDefault, 'piperVoiceId default missing in app.js');
    assert.ok(getNeuralVoiceById('kokoro', kokoroDefault[1]), `Invalid default Kokoro voice: ${kokoroDefault[1]}`);
    assert.ok(getNeuralVoiceById('piper', piperDefault[1]), `Invalid default Piper voice: ${piperDefault[1]}`);
  });

  it('persists and normalizes neural prefs across loadPrefs and backup import/export', () => {
    assert.match(appJs, /function normalizeCachedNeuralVoices\(/);
    assert.match(appJs, /function normalizePrefs\(/);
    assert.match(appJs, /voiceEngine:\s*normalizeEngine\(parsed\.voiceEngine\)/);
    assert.match(appJs, /cachedNeuralVoices:\s*normalizeCachedNeuralVoices\(parsed\.cachedNeuralVoices\)/);
    assert.match(appJs, /prefs = normalizePrefs\(parsed\);/);
  });

  it('routes speakText through neuralTTS with silent OS fallback and stops neural playback on clear', () => {
    const speakFn = extractSection(appJs, 'function speakText(', 'function pulseSpeakButton(');
    assert.match(speakFn, /neuralTTS\.speak\(/);
    assert.match(speakFn, /osFallback:\s*speakWithOS/);
    assert.match(speakFn, /volume,/);
    assert.match(speakFn, /rate,/);
    assert.match(speakFn, /lang:\s*(?:prefs\.lang|targetLang)/);

    const osFn = extractSection(appJs, 'function speakWithOS(', 'const neuralTTS =');
    assert.match(osFn, /window\.MommaNativeTTS/);
    assert.match(osFn, /window\.speechSynthesis/);

    const clearFn = extractSection(appJs, 'function handleClear(', '// ── Modals');
    assert.match(clearFn, /neuralTTS\.stop\(\)/);
    assert.match(clearFn, /window\.speechSynthesis\.cancel\(\)/);
  });

  it('only invokes downloadAndEnableVoice inside explicit download click handler', () => {
    const calls = [...appJs.matchAll(/downloadAndEnableVoice\(/g)];
    assert.equal(calls.length, 1, 'downloadAndEnableVoice must only be called once (inside click handler)');
    const downloadHandler = extractSection(appJs, "getElementById('btn-download-voice').addEventListener('click'", "getElementById('btn-remove-voice')");
    assert.match(downloadHandler, /neuralTTS\.downloadAndEnableVoice\(/);
    assert.match(downloadHandler, /onProgress:/);
    assert.match(downloadHandler, /syncCachedNeuralVoicesFromEngine\(\)/);
    assert.match(downloadHandler, /maybePrecacheUrgentPhrases\(\)/);
  });

  it('wires remove handler to clear cache and revert voiceEngine to os if active voice is removed', () => {
    const removeHandler = extractSection(appJs, "getElementById('btn-remove-voice').addEventListener('click'", "getElementById('rate-slider')");
    assert.match(removeHandler, /neuralTTS\.removeDownloadedVoice\(/);
    assert.match(removeHandler, /syncCachedNeuralVoicesFromEngine\(\)/);
    assert.match(removeHandler, /prefs\.voiceEngine = DEFAULT_VOICE_ENGINE/);
  });

  it('wires language switch, engine switch, neural voice switch, and live volume control', () => {
    const langHandler = extractSection(appJs, "getElementById('language-select').addEventListener('change'", "getElementById('btn-add-board-word')");
    assert.match(langHandler, /renderNeuralVoiceUI\(\)/);
    assert.match(langHandler, /maybePrecacheUrgentPhrases\(\)/);

    const engineHandler = extractSection(appJs, "getElementById('voice-engine-select').addEventListener('change'", "getElementById('neural-voice-select')");
    assert.match(engineHandler, /normalizeEngine\(e\.target\.value\)/);
    assert.match(engineHandler, /renderNeuralVoiceUI\(\)/);
    assert.match(engineHandler, /maybePrecacheUrgentPhrases\(\)/);

    const neuralVoiceHandler = extractSection(appJs, "getElementById('neural-voice-select').addEventListener('change'", "getElementById('btn-download-voice')");
    assert.match(neuralVoiceHandler, /setSelectedNeuralVoiceId\(/);
    assert.match(neuralVoiceHandler, /maybePrecacheUrgentPhrases\(\)/);

    assert.equal([...appJs.matchAll(/neuralTTS\.setVolume\(prefs\.volume\)/g)].length, 3);
  });

  it('verifies end-to-end default voices behave safely with no auto-download on startup', async () => {
    let loaderCalled = false;
    const osSpoken = [];
    const tts = createNeuralTTS({
      localStorage: {
        getItem: () => null,
        setItem: () => {},
      },
      loadKokoro: async () => { loaderCalled = true; throw new Error('Should not load'); },
      loadPiper: async () => { loaderCalled = true; throw new Error('Should not load'); },
      osFallback: (text, opts) => osSpoken.push({ text, opts }),
    });

    const kokoroEn = getNeuralVoicesForLang('kokoro', 'en');
    const piperEn = getNeuralVoicesForLang('piper', 'en');
    assert.ok(kokoroEn.some(v => v.id === 'af_heart'));
    assert.ok(piperEn.some(v => v.id === 'en_US-hfc_female-medium'));

    // Startup precache attempt for uncached neural engine must skip silently
    const pre = await tts.precacheUrgentPhrases({ lang: 'en', engine: 'kokoro', voiceId: 'af_heart' });
    assert.equal(pre.skipped, true);
    assert.equal(pre.reason, 'not-cached');
    assert.equal(loaderCalled, false);

    // Speaking with uncached neural engine must fall back silently to OS speech
    const res = await tts.speak('Water', { engine: 'kokoro', voiceId: 'af_heart', lang: 'en', volume: 0.75, rate: 0.88 });
    assert.equal(res.fallback, true);
    assert.equal(loaderCalled, false);
    assert.equal(osSpoken.length, 1);
    assert.equal(osSpoken[0].text, 'Water');
    assert.equal(osSpoken[0].opts.volume, 0.75);
    assert.equal(osSpoken[0].opts.rate, 0.88);
  });

  it('includes #missing-os-voice-notice hidden by default inside #modal-settings with theme styling', () => {
    const settingsModal = extractSection(indexHtml, 'id="modal-settings"', '<div class="toast"');
    const noticeMatch = settingsModal.match(/<div[^>]*id="missing-os-voice-notice"[^>]*>/);
    assert.ok(noticeMatch, '#missing-os-voice-notice missing inside #modal-settings');
    assert.match(noticeMatch[0], /\bhidden\b/);
    assert.match(noticeMatch[0], /role="status"/);
    assert.match(stylesCss, /\.missing-voice-notice\s*\{[\s\S]*?var\(--urgent-bg\)[\s\S]*?var\(--urgent-text\)/);
    assert.match(stylesCss, /\.missing-voice-notice\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
  });
});

describe('app.js BCP-47 voice matching (pt-BR/pt-PT) & missing-OS-voice handling (behavioral)', () => {
  function createFakeEl(tag = 'div') {
    const el = {
      tagName: tag.toUpperCase(),
      value: '',
      textContent: '',
      hidden: false,
      disabled: false,
      selected: false,
      dataset: {},
      children: [],
      set innerHTML(val) {
        this._innerHTML = val;
        if (val === '') this.children = [];
      },
      get innerHTML() { return this._innerHTML || ''; },
      appendChild(node) { this.children.push(node); return node; },
    };
    return el;
  }

  function createVoiceHarness({ lang = 'en', speakLang = 'same', voiceEngine = 'os', voiceName = '', voices = [] } = {}) {
    const els = {
      'voice-select': createFakeEl('select'),
      'missing-os-voice-notice': createFakeEl('div'),
      'voice-engine-select': createFakeEl('select'),
      'os-voice-tip': createFakeEl('p'),
      'neural-voice-panel': createFakeEl('div'),
      'neural-voice-select': createFakeEl('select'),
      'neural-voice-status': createFakeEl('span'),
      'btn-download-voice': createFakeEl('button'),
      'btn-remove-voice': createFakeEl('button'),
      'neural-download-progress': createFakeEl('div'),
    };
    const toasts = [];
    let now = 10000;

    const effectiveSrc = extractSection(appJs, 'function normalizeSpeakLang(', 'function getHistoryEntryText(')
      + '\n' + extractSection(appJs, 'function getEffectiveSpeakLang()', 'const elGrid =')
      + '\n' + extractSection(appJs, 'function normalizeBcp47(', 'function speakWithOS(')
      + '\n' + extractSection(appJs, 'function getSelectedNeuralVoiceId(', 'function formatBytesMB(')
      + '\n' + extractSection(appJs, 'function renderMissingOsVoiceNotice()', 'function updateDownloadProgressUI(')
      + '\n' + extractSection(appJs, 'function renderNeuralVoiceUI()', 'function resolveHistoryReplay(');

    const sandbox = {
      prefs: {
        lang,
        speakLang,
        voiceEngine,
        voiceName,
        kokoroVoiceId: 'af_heart',
        piperVoiceId: 'en_US-hfc_female-medium',
      },
      allVoices: voices,
      lastMissingVoiceToastKey: '',
      lastMissingVoiceToastAt: 0,
      isDownloadingVoice: false,
      lastDownloadError: '',
      SUPPORTED_LANGUAGES,
      getLanguageMeta,
      normalizeEngine,
      getNeuralVoicesForLang,
      getDefaultNeuralVoice,
      neuralTTS: {
        isVoiceCached: () => false,
        getCachedVoices: () => [],
        getBackend: () => null,
      },
      Date: { now: () => now },
      window: {
        speechSynthesis: { getVoices: () => voices },
      },
      document: {
        getElementById: (id) => els[id] || null,
        createElement: (tag) => createFakeEl(tag),
      },
      showToast: (msg) => toasts.push(msg),
    };

    vm.createContext(sandbox);
    vm.runInContext(effectiveSrc, sandbox);

    return {
      sandbox,
      els,
      toasts,
      advanceMs: (ms) => { now += ms; },
      matchesLangPrefix: (vLang, code) => sandbox.matchesLangPrefix(vLang, code),
      getMatchingOSVoices: (code) => Array.from(sandbox.getMatchingOSVoices(code)),
      pickBestLocalVoice: (code) => sandbox.pickBestLocalVoice(code),
      hasMissingOSVoice: (code) => sandbox.hasMissingOSVoice(code),
      maybeToastMissingOSVoice: (code) => sandbox.maybeToastMissingOSVoice(code),
      renderVoiceSelect: () => sandbox.renderVoiceSelect(),
      renderNeuralVoiceUI: () => sandbox.renderNeuralVoiceUI(),
    };
  }

  it('matches exact BCP-47 primary subtags and prefers pt-BR while gracefully falling back to pt-PT', () => {
    const both = [
      { name: 'Joana', lang: 'pt-PT', localService: true },
      { name: 'Luciana', lang: 'pt-BR', localService: true },
      { name: 'Fake', lang: 'pta-BR', localService: true },
      { name: 'Western', lang: 'hyw-AM', localService: true },
      { name: 'Eastern', lang: 'hy_AM', localService: true },
      { name: 'English', lang: 'en-US', localService: true },
    ];
    const hBoth = createVoiceHarness({ lang: 'pt', voices: both });
    assert.equal(hBoth.matchesLangPrefix('pt-BR', 'pt'), true);
    assert.equal(hBoth.matchesLangPrefix('pt-PT', 'pt'), true);
    assert.equal(hBoth.matchesLangPrefix('pt', 'pt'), true);
    assert.equal(hBoth.matchesLangPrefix('pta-BR', 'pt'), false);
    assert.equal(hBoth.matchesLangPrefix('hy_AM', 'hy'), true);
    assert.equal(hBoth.matchesLangPrefix('hyw-AM', 'hy'), false);
    assert.equal(hBoth.matchesLangPrefix('hmn', 'hmn'), true);
    assert.equal(hBoth.matchesLangPrefix('hmn-US', 'hmn'), true);

    assert.equal(hBoth.pickBestLocalVoice('pt').name, 'Luciana');
    assert.equal(hBoth.pickBestLocalVoice('hy').name, 'Eastern');
    assert.equal(hBoth.getMatchingOSVoices('pt').length, 2);

    // Fallback to pt-PT when pt-BR is absent
    const ptPtOnly = [
      { name: 'Joana', lang: 'pt-PT', localService: true },
      { name: 'English', lang: 'en-US', localService: true },
    ];
    const hPtPt = createVoiceHarness({ lang: 'pt', voices: ptPtOnly });
    assert.equal(hPtPt.pickBestLocalVoice('pt').name, 'Joana');
    assert.equal(hPtPt.hasMissingOSVoice('pt'), false);

    // Respect explicit user choice of pt-PT when both exist
    const hChosen = createVoiceHarness({ lang: 'pt', voiceName: 'Joana', voices: both });
    assert.equal(hChosen.pickBestLocalVoice('pt').name, 'Joana');
  });

  it('on iPhone and iPad, Automatic English prefers Samantha over novelty voices that sort first', () => {
    const voices = [
      { name: 'Albert', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.Albert' },
      { name: 'Alex', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.Alex' },
      { name: 'Bad News', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.BadNews' },
      { name: 'Fred', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.Fred' },
      { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.Samantha' },
      { name: 'Samantha (Enhanced)', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.enhanced.en-US.Samantha' },
      { name: 'Zarvox', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.Zarvox' },
      { name: 'Mónica', lang: 'es-ES', localService: true, voiceURI: 'com.apple.voice.compact.es-ES.Monica' },
    ];
    const iphone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)', maxTouchPoints: 5 };
    const ipadDesktop = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15', maxTouchPoints: 5 };
    const mac = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15', maxTouchPoints: 0 };
    const android = { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel Tablet)', maxTouchPoints: 5 };

    const hPhone = createVoiceHarness({ lang: 'en', voices });
    hPhone.sandbox.navigator = iphone;
    assert.equal(hPhone.pickBestLocalVoice('en').name, 'Samantha (Enhanced)');
    hPhone.renderVoiceSelect();
    assert.match(hPhone.els['voice-select'].innerHTML, /Automatic \(Samantha \(Enhanced\)\)/);

    const hPad = createVoiceHarness({ lang: 'en', voices });
    hPad.sandbox.navigator = ipadDesktop;
    assert.equal(hPad.pickBestLocalVoice('en').name, 'Samantha (Enhanced)');

    const compactOnly = voices.filter((v) => v.name !== 'Samantha (Enhanced)');
    const hCompact = createVoiceHarness({ lang: 'en', voices: compactOnly });
    hCompact.sandbox.navigator = iphone;
    assert.equal(hCompact.pickBestLocalVoice('en').name, 'Samantha');

    const uriOnly = [
      { name: 'Albert', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.Albert' },
      { name: 'English (United States)', lang: 'en-US', localService: false, voiceURI: 'com.apple.ttsbundle.Samantha-compact' },
    ];
    const hUri = createVoiceHarness({ lang: 'en', voices: uriOnly });
    hUri.sandbox.navigator = iphone;
    assert.equal(hUri.pickBestLocalVoice('en').voiceURI, 'com.apple.ttsbundle.Samantha-compact');

    const noSamantha = voices.filter((v) => !/samantha/i.test(`${v.name} ${v.voiceURI}`));
    const hAlex = createVoiceHarness({ lang: 'en', voices: noSamantha });
    hAlex.sandbox.navigator = iphone;
    assert.equal(hAlex.pickBestLocalVoice('en').name, 'Alex');

    const hChosen = createVoiceHarness({ lang: 'en', voiceName: 'Zarvox', voices });
    hChosen.sandbox.navigator = iphone;
    assert.equal(hChosen.pickBestLocalVoice('en').name, 'Zarvox');

    const hEs = createVoiceHarness({ lang: 'es', voices });
    hEs.sandbox.navigator = iphone;
    assert.equal(hEs.pickBestLocalVoice('es').name, 'Mónica');

    const hAndroid = createVoiceHarness({ lang: 'en', voices });
    hAndroid.sandbox.navigator = android;
    assert.equal(hAndroid.pickBestLocalVoice('en').name, 'Albert');
    hAndroid.renderVoiceSelect();
    assert.match(hAndroid.els['voice-select'].innerHTML, /Automatic \(English On-Device Voice\)/);

    const hMac = createVoiceHarness({ lang: 'en', voices });
    hMac.sandbox.navigator = mac;
    assert.equal(hMac.pickBestLocalVoice('en').name, 'Albert');
  });

  it('shows non-blocking missing-OS-voice notice & throttled toast for hmn/hy and hides it in Two-Way Translation Mode', () => {
    const enOnly = [{ name: 'Samantha', lang: 'en-US', localService: true }];

    for (const code of ['hmn', 'hy']) {
      const h = createVoiceHarness({ lang: code, speakLang: 'same', voiceEngine: 'os', voices: enOnly });
      assert.equal(h.hasMissingOSVoice(code), true);
      assert.equal(h.pickBestLocalVoice(code), null);

      h.renderVoiceSelect();
      assert.equal(h.els['missing-os-voice-notice'].hidden, false);
      assert.match(h.els['missing-os-voice-notice'].textContent, /Two-Way Translation Mode/);
      assert.match(h.els['missing-os-voice-notice'].textContent, /no offline neural voice is available/i);

      // Throttled gentle toast when speaking
      h.maybeToastMissingOSVoice(code);
      h.maybeToastMissingOSVoice(code);
      assert.equal(h.toasts.length, 1);
      assert.match(h.toasts[0], /Two-Way Translation Mode/);

      // Switch Speak Language to English (Two-Way Translation Mode) -> notice hides!
      h.sandbox.prefs.speakLang = 'en';
      h.renderVoiceSelect();
      assert.equal(h.els['missing-os-voice-notice'].hidden, true);
      assert.equal(h.pickBestLocalVoice('en').name, 'Samantha');
    }
  });

  it('shows honest unavailable message in renderNeuralVoiceUI for hmn/hy instead of suggesting Piper', () => {
    const enOnly = [{ name: 'Samantha', lang: 'en-US', localService: true }];

    for (const code of ['hmn', 'hy']) {
      for (const engine of ['kokoro', 'piper']) {
        const h = createVoiceHarness({ lang: code, speakLang: 'same', voiceEngine: engine, voices: enOnly });
        h.renderNeuralVoiceUI();
        const optText = h.els['neural-voice-select'].children[0]?.textContent || '';
        assert.match(optText, /No offline neural voice available/i);
        assert.doesNotMatch(optText, /try Piper/i);
        assert.equal(h.els['neural-voice-select'].disabled, true);
        assert.equal(h.els['btn-download-voice'].disabled, true);
        assert.equal(h.els['neural-voice-status'].dataset.state, 'unavailable');
        assert.equal(h.els['missing-os-voice-notice'].hidden, false);
      }
    }

    // For German on Kokoro, Piper IS available, so suggesting Piper is accurate
    const hDe = createVoiceHarness({ lang: 'de', speakLang: 'same', voiceEngine: 'kokoro', voices: enOnly });
    hDe.renderNeuralVoiceUI();
    assert.match(hDe.els['neural-voice-select'].children[0]?.textContent || '', /try Piper/i);

    // When hmn displays on screen and speakLang is 'en', renderNeuralVoiceUI binds to getEffectiveSpeakLang() ('en')
    const hTrans = createVoiceHarness({ lang: 'hmn', speakLang: 'en', voiceEngine: 'kokoro', voices: enOnly });
    hTrans.renderNeuralVoiceUI();
    assert.equal(hTrans.els['neural-voice-select'].disabled, false);
    assert.equal(hTrans.els['neural-voice-select'].children[0]?.value, 'af_heart');
    assert.equal(hTrans.els['missing-os-voice-notice'].hidden, true);
  });

  it('does not toast or trigger futile OS speakOnTap when tapping hmn/hy words in Two-Way Translation Mode', () => {
    const enOnly = [{ name: 'Samantha', lang: 'en-US', localService: true }];

    function createTranslationTapHarness({ lang, speakLang, cachedNeural = false, speakOnTap = true }) {
      const toasts = [];
      const spokenCalls = [];
      const synthSpoken = [];
      let now = 20000;

      const src = extractSection(appJs, 'function normalizeSpeakLang(', 'function getHistoryEntryText(')
        + '\n' + extractSection(appJs, 'function getTokenTexts()', 'const elGrid =')
        + '\n' + extractSection(appJs, 'function normalizeBcp47(', 'const neuralTTS =')
        + '\n' + extractSection(appJs, 'function handleTileTap(', 'function handleSpeakSentence(');

      function FakeUtterance(text) {
        this.text = text;
        this.lang = '';
        this.rate = 1;
        this.pitch = 1;
        this.volume = 1;
        this.voice = null;
      }

      const sandbox = {
        prefs: {
          lang,
          speakLang,
          speakOnTap,
          rate: 0.92,
          volume: 1.0,
          voiceEngine: cachedNeural ? 'piper' : 'os',
          voiceName: '',
          kokoroVoiceId: 'af_heart',
          piperVoiceId: 'en_US-hfc_female-medium',
        },
        tokenObjects: [],
        activeTab: 'starters',
        lastTapKey: '',
        lastTapAt: 0,
        allVoices: enOnly,
        activeUtterance: null,
        speakPulseTimeout: null,
        lastMissingVoiceToastKey: '',
        lastMissingVoiceToastAt: 0,
        SUPPORTED_LANGUAGES,
        getLanguageMeta,
        normalizeEngine,
        getSelectedNeuralVoiceId: () => (cachedNeural ? 'mock-voice' : ''),
        neuralTTS: {
          isVoiceCached: () => cachedNeural,
        },
        SpeechSynthesisUtterance: FakeUtterance,
        window: {
          speechSynthesis: {
            paused: false,
            speaking: false,
            pending: false,
            getVoices: () => enOnly,
            resume: () => {},
            cancel: () => {},
            speak: (u) => synthSpoken.push(u),
          },
        },
        Date: { now: () => now },
        setTimeout,
        clearTimeout,
        normalizeKey: (s) => String(s || '').trim().toLowerCase(),
        resetToFirstPage: () => {},
        renderAll: () => {},
        pulseSpeakButton: () => {},
        clampVolume: (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(1, Number(v))) : 1),
        handleSpeakSentence: () => {},
        showToast: (msg) => toasts.push(msg),
        speakText: (text, opts) => {
          spokenCalls.push({ text, opts });
          sandbox.speakWithOS(text, opts);
        },
      };

      vm.createContext(sandbox);
      vm.runInContext(src, sandbox);

      return {
        toasts,
        spokenCalls,
        synthSpoken,
        getTokenTexts: () => Array.from(sandbox.getTokenTexts()),
        tap(item) {
          now += 500;
          sandbox.handleTileTap(item);
        },
        speakWithOS: (text, opts) => sandbox.speakWithOS(text, opts),
        maybeToastMissingOSVoice: (code) => sandbox.maybeToastMissingOSVoice(code),
      };
    }

    // 1. hmn -> en and hy -> en: tapping display-language words emits no toast and skips futile OS speakOnTap
    for (const [code, word] of [['hmn', 'Kuv'], ['hy', 'Ես']]) {
      const h = createTranslationTapHarness({ lang: code, speakLang: 'en' });
      h.tap({ text: word, conceptId: 'core.i' });
      assert.deepEqual(h.getTokenTexts(), [word]);
      assert.equal(h.spokenCalls.length, 0);
      assert.equal(h.synthSpoken.length, 0);
      assert.equal(h.toasts.length, 0);

      // Even a direct speakWithOS / maybeToastMissingOSVoice call in the display language must not toast
      h.speakWithOS(word, { lang: code, isFullSentence: false });
      h.maybeToastMissingOSVoice(code);
      assert.equal(h.toasts.length, 0);

      // When a neural voice IS cached for the display language, speakOnTap still runs
      const hCached = createTranslationTapHarness({ lang: code, speakLang: 'en', cachedNeural: true });
      hCached.tap({ text: word, conceptId: 'core.i' });
      assert.equal(hCached.spokenCalls.length, 1);
      assert.equal(hCached.spokenCalls[0].opts.lang, code);
      assert.equal(hCached.toasts.length, 0);
    }

    // 2. en -> hmn / en -> hy (reversed Two-Way Translation Mode where Speak Language lacks a voice):
    // tapping English works normally, and missing-voice toast for the Speak Language suggests picking
    // a Speak Language with a built-in voice (not "try Two-Way Translation Mode").
    for (const code of ['hmn', 'hy']) {
      const h = createTranslationTapHarness({ lang: 'en', speakLang: code });
      h.tap({ text: 'I need', conceptId: 'core.i_need' });
      assert.equal(h.spokenCalls.length, 1);
      assert.equal(h.spokenCalls[0].opts.lang, 'en');
      assert.equal(h.synthSpoken.length, 1);
      assert.equal(h.synthSpoken[0].voice.name, 'Samantha');
      assert.equal(h.toasts.length, 0);

      h.speakWithOS('Water', { lang: code, isFullSentence: true });
      assert.equal(h.toasts.length, 1);
      assert.match(h.toasts[0], /choose a Speak Language with a built-in voice/i);
      assert.doesNotMatch(h.toasts[0], /try Two-Way Translation Mode/i);
    }
  });
});
