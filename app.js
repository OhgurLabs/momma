import {
  CATEGORY_BOARDS,
  getPredictions,
  formatSentence,
  recordLearnedSentence,
  normalizeKey,
} from './predictions.js';

const STORAGE_KEY = 'momma-voice-state-v2';

const defaultPrefs = {
  speakOnTap: true,
  rate: 0.92,
  volume: 1.0,
  voiceName: '',
  theme: 'classic',
  cols: 4, // Extra-large buttons by default for dexterity
  customPeople: [],
  customRules: {},
  learnedTransitions: {},
  history: [],
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...defaultPrefs };
    const parsed = JSON.parse(raw);
    return {
      ...defaultPrefs,
      ...parsed,
      customPeople: Array.isArray(parsed.customPeople) ? parsed.customPeople : [],
      customRules: parsed.customRules && typeof parsed.customRules === 'object' ? parsed.customRules : {},
      learnedTransitions: parsed.learnedTransitions && typeof parsed.learnedTransitions === 'object' ? parsed.learnedTransitions : {},
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return { ...defaultPrefs };
  }
}

let prefs = loadPrefs();
let tokens = [];
let activeTab = 'starters';
let availableVoices = [];
let lastTapKey = '';
let lastTapAt = 0;

function savePrefs() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch {}
}

const elGrid = document.getElementById('tile-grid');
const elTabs = document.getElementById('category-tabs');
const elSentenceDisplay = document.getElementById('sentence-display');
const elSentenceContent = document.getElementById('sentence-content');
const elModeBadge = document.getElementById('mode-badge');
const elBtnSpeak = document.getElementById('btn-speak');
const elBtnUndo = document.getElementById('btn-undo');
const elBtnClear = document.getElementById('btn-clear');
const elBtnTheme = document.getElementById('btn-theme');
const elThemeIcon = document.getElementById('theme-icon');
const elToast = document.getElementById('toast');

let toastTimer = null;
function showToast(msg) {
  elToast.textContent = msg;
  elToast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { elToast.hidden = true; }, 2200);
}

function loadVoices() {
  if (!('speechSynthesis' in window)) return;
  const list = window.speechSynthesis.getVoices() || [];
  if (list.length > 0) {
    availableVoices = list.filter(v => /^en/i.test(v.lang));
    if (availableVoices.length === 0) availableVoices = list;
    renderVoiceSelect();
  }
}

// Keep active utterance referenced so Chrome/iOS GC never kills speech mid-sentence
let activeUtterance = null;
let speakPulseTimeout = null;

function pickBestLocalVoice() {
  if (!availableVoices.length) loadVoices();
  if (prefs.voiceName) {
    const exact = availableVoices.find(v => v.name === prefs.voiceName);
    if (exact) return exact;
  }
  // Prefer on-device (localService) English voices so offline/5G never goes silent!
  const localEn = availableVoices.filter(v => v.localService && /^en/i.test(v.lang));
  if (localEn.length > 0) {
    return localEn.find(v => /en[-_]US/i.test(v.lang) && /samantha|female|natural|google|samsung/i.test(v.name))
      || localEn.find(v => /en[-_]US/i.test(v.lang))
      || localEn[0];
  }
  // Return null to let the OS default English TTS voice speak reliably
  return null;
}

function speakText(text, { isFullSentence = false } = {}) {
  const clean = String(text || '').trim();
  if (!clean) return;

  if (window.MommaNativeTTS && typeof window.MommaNativeTTS.speak === 'function') {
    if (isFullSentence) pulseSpeakButton(true);
    window.MommaNativeTTS.speak(clean, Number(prefs.rate) || 0.92, clampVolume(prefs.volume));
    if (isFullSentence) setTimeout(() => pulseSpeakButton(false), 1200);
    return;
  }

  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    showToast('Open in Chrome or Safari to enable speaker');
    return;
  }

  try {
    const synth = window.speechSynthesis;
    // Unstick paused synth (common Chrome Android & iOS Safari quirk)
    if (synth.paused) {
      try { synth.resume(); } catch {}
    }

    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = 'en-US';
    utter.rate = Number(prefs.rate) || 0.92;
    utter.pitch = 1.0;
    utter.volume = clampVolume(prefs.volume);
    const chosen = pickBestLocalVoice();
    if (chosen) utter.voice = chosen;

    activeUtterance = utter;
    clearTimeout(speakPulseTimeout);

    if (isFullSentence) {
      pulseSpeakButton(true);
      // Safety timeout in case Android/iOS doesn't fire onend
      speakPulseTimeout = setTimeout(() => pulseSpeakButton(false), Math.max(1500, clean.length * 110));
    }

    utter.onend = () => {
      if (activeUtterance === utter) activeUtterance = null;
      pulseSpeakButton(false);
    };
    utter.onerror = (ev) => {
      if (activeUtterance === utter) activeUtterance = null;
      pulseSpeakButton(false);
      if (ev && ev.error && ev.error !== 'interrupted' && ev.error !== 'canceled') {
        showToast('Check phone volume & open in Chrome/Safari');
      }
    };

    // CRITICAL Chrome Android / iOS Safari fix:
    // Calling cancel() unconditionally right before speak() silently drops audio on many phones!
    // Only cancel if something is actively speaking/pending.
    if (synth.speaking || synth.pending) {
      synth.cancel();
      // Keep direct speak on iOS; short queue settle only if still speaking
      setTimeout(() => {
        try {
          if (synth.paused) synth.resume();
          synth.speak(utter);
        } catch {
          pulseSpeakButton(false);
        }
      }, 40);
    } else {
      synth.speak(utter);
    }
  } catch {
    pulseSpeakButton(false);
    showToast('Check volume & open in Chrome or Safari');
  }
}

function pulseSpeakButton(active) {
  elBtnSpeak.classList.toggle('is-speaking', Boolean(active));
}

function applyThemeAndGrid() {
  const isNight = prefs.theme === 'night';
  document.body.classList.toggle('theme-night', isNight);
  elThemeIcon.innerHTML = isNight
    ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
    : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  const useCols = activeTab === 'momma' ? 5 : (prefs.cols === 5 ? 5 : 4);
  document.documentElement.style.setProperty('--cols', String(useCols));
  elGrid.classList.toggle('cols-5', useCols === 5);
}

function renderSentenceBar() {
  const formatted = formatSentence(tokens);
  const hasText = formatted.length > 0;
  elSentenceDisplay.classList.toggle('is-empty', !hasText);
  if (hasText) {
    elSentenceContent.className = 'sentence-text';
    elSentenceContent.textContent = formatted;
  } else {
    elSentenceContent.className = 'sentence-placeholder';
    elSentenceContent.textContent = 'Tap any button below…';
  }
  elBtnSpeak.disabled = !hasText;
  elBtnUndo.disabled = !hasText;
  elBtnClear.disabled = !hasText;
}

function renderTabs() {
  const tabs = [];
  if (tokens.length > 0) {
    tabs.push({ id: 'next', label: 'Next Words' });
  }
  for (const [id, board] of Object.entries(CATEGORY_BOARDS)) {
    tabs.push({ id, label: board.label });
  }

  elTabs.innerHTML = '';
  for (const t of tabs) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab-btn'
      + (activeTab === t.id ? ' is-active' : '')
      + (t.id === 'urgent' ? ' is-urgent-tab' : '');
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(activeTab === t.id));
    btn.textContent = t.label;
    btn.addEventListener('click', () => {
      activeTab = t.id;
      renderAll();
    });
    elTabs.appendChild(btn);
  }
}

function getCurrentTiles() {
  const limit = activeTab === 'momma' ? 15 : (prefs.cols === 5 ? 15 : 12);
  if (activeTab === 'next' && tokens.length > 0) {
    return getPredictions(tokens, {
      limit,
      customRules: prefs.customRules,
      learnedTransitions: prefs.learnedTransitions,
      customPeople: prefs.customPeople,
    });
  }

  if (activeTab === 'people' && prefs.customPeople.length > 0) {
    const base = CATEGORY_BOARDS.people.items;
    const customItems = prefs.customPeople.map(name => ({ text: name, role: 'custom' }));
    const seen = new Set(customItems.map(i => normalizeKey(i.text)));
    const merged = [...customItems];
    for (const item of base) {
      if (!seen.has(normalizeKey(item.text))) merged.push(item);
    }
    return merged.slice(0, limit);
  }

  const board = CATEGORY_BOARDS[activeTab] || CATEGORY_BOARDS.starters;
  return board.items.slice(0, limit);
}

function renderTiles() {
  const items = getCurrentTiles();
  const lastWord = tokens.length > 0 ? tokens[tokens.length - 1] : '';
  if (activeTab === 'next' && lastWord) {
    elModeBadge.textContent = `After "${lastWord}"`;
  } else {
    elModeBadge.textContent = CATEGORY_BOARDS[activeTab]?.label || 'Home';
  }

  elGrid.innerHTML = '';
  for (const item of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'word-tile';
    btn.dataset.role = item.role || 'next';
    const maxWordLen = Math.max(...item.text.split(/\s+/).map(w => w.length));
    if (item.text.length >= 14 || maxWordLen >= 11) {
      btn.classList.add('is-xlong');
    } else if (item.text.length >= 10 || maxWordLen >= 9) {
      btn.classList.add('is-long');
    }

    const span = document.createElement('span');
    span.className = 'word-tile-label';
    span.textContent = item.text;
    btn.appendChild(span);

    btn.addEventListener('click', () => handleTileTap(item));
    elGrid.appendChild(btn);
  }
}

function renderAll() {
  applyThemeAndGrid();
  renderSentenceBar();
  renderTabs();
  renderTiles();
}

function handleTileTap(item) {
  const displayOrSpoken = String(item.speakText || item.text || '').trim();
  if (!displayOrSpoken) return;

  // Dexterity guard: ignore accidental tremor double-tap on the same tile within 280ms
  const now = Date.now();
  const tapKey = normalizeKey(displayOrSpoken);
  if (tapKey === lastTapKey && (now - lastTapAt) < 280) return;
  lastTapKey = tapKey;
  lastTapAt = now;

  // If urgent/quick-reply tile is tapped when sentence is empty, speak the full clear phrase immediately!
  if (item.instantSpeak && tokens.length === 0) {
    tokens = [displayOrSpoken];
    activeTab = 'next';
    renderAll();
    handleSpeakSentence();
    return;
  }

  tokens.push(item.text.trim());
  activeTab = 'next';
  if (prefs.speakOnTap) {
    speakText(item.text.trim(), { isFullSentence: false });
  }
  renderAll();
}

function handleSpeakSentence() {
  const formatted = formatSentence(tokens);
  if (!formatted) return;
  speakText(formatted, { isFullSentence: true });

  prefs.learnedTransitions = recordLearnedSentence(prefs.learnedTransitions, tokens);
  prefs.history = [formatted, ...prefs.history.filter(h => h !== formatted)].slice(0, 25);
  savePrefs();
}

function handleUndo() {
  if (tokens.length === 0) return;
  tokens.pop();
  activeTab = tokens.length === 0 ? 'starters' : 'next';
  renderAll();
}

function handleClear() {
  tokens = [];
  activeTab = 'starters';
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
  pulseSpeakButton(false);
  renderAll();
}

function openModal(id) { document.getElementById(id).hidden = false; }
function closeModal(id) { document.getElementById(id).hidden = true; }

function renderHistoryModal() {
  const list = document.getElementById('history-list');
  list.innerHTML = '';
  if (prefs.history.length === 0) {
    list.innerHTML = '<div style="color:var(--text-muted);font-size:17px;">Spoken sentences appear here so she can replay them with one big tap.</div>';
    return;
  }
  for (const sentence of prefs.history) {
    const row = document.createElement('div');
    row.className = 'history-item';
    const txt = document.createElement('div');
    txt.className = 'history-text';
    txt.textContent = sentence;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'action-btn btn-speak';
    btn.style.minHeight = '54px';
    btn.style.minWidth = '112px';
    btn.textContent = 'Speak';
    btn.addEventListener('click', () => speakText(sentence, { isFullSentence: true }));
    row.append(txt, btn);
    list.appendChild(row);
  }
}

function renderVoiceSelect() {
  const sel = document.getElementById('voice-select');
  if (!sel) return;
  sel.innerHTML = '<option value="">Automatic (Best English Voice)</option>';
  for (const v of availableVoices) {
    const opt = document.createElement('option');
    opt.value = v.name;
    opt.textContent = `${v.name} (${v.lang})`;
    if (v.name === prefs.voiceName) opt.selected = true;
    sel.appendChild(opt);
  }
}

function renderCaregiverLists() {
  const peopleEl = document.getElementById('custom-people-list');
  peopleEl.innerHTML = '';
  for (const name of prefs.customPeople) {
    const chip = document.createElement('span');
    chip.className = 'removable-chip';
    chip.textContent = name;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.textContent = '×';
    rm.setAttribute('aria-label', `Remove ${name}`);
    rm.addEventListener('click', () => {
      prefs.customPeople = prefs.customPeople.filter(n => n !== name);
      savePrefs();
      renderCaregiverLists();
      renderAll();
    });
    chip.appendChild(rm);
    peopleEl.appendChild(chip);
  }

  const rulesEl = document.getElementById('custom-rules-list');
  rulesEl.innerHTML = '';
  for (const [trigger, list] of Object.entries(prefs.customRules)) {
    const chip = document.createElement('span');
    chip.className = 'removable-chip';
    chip.textContent = `${trigger} → ${list.join(', ')}`;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.textContent = '×';
    rm.addEventListener('click', () => {
      delete prefs.customRules[trigger];
      savePrefs();
      renderCaregiverLists();
      renderAll();
    });
    chip.appendChild(rm);
    rulesEl.appendChild(chip);
  }
}

function clampVolume(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1.0;
  return Math.max(0, Math.min(1, Math.round(n * 100) / 100));
}

function updateVolumeUI(vol) {
  const v = clampVolume(vol);
  const slider = document.getElementById('volume-slider');
  const label = document.getElementById('volume-value');
  if (slider) slider.value = String(v);
  if (label) label.textContent = `${Math.round(v * 100)}%`;
}

function openSettingsModal() {
  document.getElementById('rate-slider').value = String(prefs.rate);
  document.getElementById('rate-value').textContent = `${Number(prefs.rate).toFixed(2)}×`;
  updateVolumeUI(prefs.volume);
  document.getElementById('toggle-speak-tap').checked = Boolean(prefs.speakOnTap);
  document.getElementById('grid-cols-select').value = String(prefs.cols === 5 ? 5 : 4);
  renderVoiceSelect();
  renderCaregiverLists();
  openModal('modal-settings');
}

elBtnSpeak.addEventListener('click', handleSpeakSentence);
elSentenceDisplay.addEventListener('click', handleSpeakSentence);
elBtnUndo.addEventListener('click', handleUndo);
elBtnClear.addEventListener('click', handleClear);

elBtnTheme.addEventListener('click', () => {
  prefs.theme = prefs.theme === 'night' ? 'classic' : 'night';
  savePrefs();
  applyThemeAndGrid();
});

document.getElementById('btn-history').addEventListener('click', () => {
  renderHistoryModal();
  openModal('modal-history');
});

document.getElementById('btn-keyboard').addEventListener('click', () => {
  const input = document.getElementById('kbd-input');
  input.value = '';
  openModal('modal-keyboard');
  setTimeout(() => input.focus(), 80);
});

document.getElementById('kbd-add-only').addEventListener('click', () => {
  const val = document.getElementById('kbd-input').value.trim();
  if (val) handleTileTap({ text: val });
  closeModal('modal-keyboard');
});

document.getElementById('kbd-add-speak').addEventListener('click', () => {
  const val = document.getElementById('kbd-input').value.trim();
  if (val) {
    tokens.push(val);
    activeTab = 'next';
    renderAll();
    handleSpeakSentence();
  }
  closeModal('modal-keyboard');
});

document.getElementById('btn-settings').addEventListener('click', openSettingsModal);
document.getElementById('voice-select').addEventListener('change', (e) => { prefs.voiceName = e.target.value; savePrefs(); });
document.getElementById('rate-slider').addEventListener('input', (e) => {
  prefs.rate = Number(e.target.value) || 0.92;
  document.getElementById('rate-value').textContent = `${prefs.rate.toFixed(2)}×`;
  savePrefs();
});
document.getElementById('toggle-speak-tap').addEventListener('change', (e) => { prefs.speakOnTap = e.target.checked; savePrefs(); });
document.getElementById('grid-cols-select').addEventListener('change', (e) => {
  prefs.cols = Number(e.target.value) === 5 ? 5 : 4;
  savePrefs();
  renderAll();
});

document.getElementById('btn-add-person').addEventListener('click', () => {
  const input = document.getElementById('new-person-input');
  const name = input.value.trim();
  if (!name) return;
  if (!prefs.customPeople.some(n => normalizeKey(n) === normalizeKey(name))) {
    prefs.customPeople.unshift(name);
    savePrefs();
    renderCaregiverLists();
    renderAll();
    showToast(`Added "${name}"`);
  }
  input.value = '';
});

document.getElementById('btn-add-rule').addEventListener('click', () => {
  const trig = normalizeKey(document.getElementById('rule-trigger-input').value);
  const nextRaw = document.getElementById('rule-next-input').value;
  const items = nextRaw.split(',').map(s => s.trim()).filter(Boolean);
  if (!trig || items.length === 0) return;
  prefs.customRules[trig] = items;
  savePrefs();
  renderCaregiverLists();
  renderAll();
  document.getElementById('rule-trigger-input').value = '';
  document.getElementById('rule-next-input').value = '';
  showToast(`Saved rule for "${trig}"`);
});

document.getElementById('btn-test-speech').addEventListener('click', () => {
  speakText('Hello Momma, this voice is ready.', { isFullSentence: true });
});

document.getElementById('volume-slider').addEventListener('input', (e) => {
  prefs.volume = clampVolume(e.target.value);
  updateVolumeUI(prefs.volume);
  savePrefs();
});

document.getElementById('btn-volume-down').addEventListener('click', () => {
  prefs.volume = clampVolume(prefs.volume - 0.1);
  updateVolumeUI(prefs.volume);
  savePrefs();
});

document.getElementById('btn-volume-up').addEventListener('click', () => {
  prefs.volume = clampVolume(prefs.volume + 0.1);
  updateVolumeUI(prefs.volume);
  savePrefs();
});

document.getElementById('btn-export-json').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(prefs, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'momma-voice-backup.json';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Backup downloaded');
});

document.getElementById('import-json-input').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    prefs = { ...defaultPrefs, ...parsed };
    savePrefs();
    renderCaregiverLists();
    renderAll();
    showToast('Backup restored');
  } catch {
    showToast('Could not read backup file');
  }
});

document.querySelectorAll('[data-close-modal]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
});

document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) backdrop.hidden = true;
  });
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

if ('speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

renderAll();
