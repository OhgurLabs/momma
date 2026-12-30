import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_VOICE_ENGINE,
  VOICE_ENGINES,
  getNeuralVoicesForLang,
  getNeuralVoiceById,
  createNeuralTTS,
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
});
