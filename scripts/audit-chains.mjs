#!/usr/bin/env node
// Momma Voice — Reproducible 4-to-5 Word Chain Generator, Linguistic Anomaly Gate & Visual Browser Audit
// Full run (default --visual): node scripts/audit-chains.mjs
// Fast deterministic run:      node scripts/audit-chains.mjs --no-browser
// Inline letter-filter chain:  node scripts/audit-chains.mjs --inline-filter-only
// Scroll-fit (type-a-letter):  node scripts/audit-chains.mjs --scroll-fit-only
// Reusable exports are imported directly by test/predictions.test.mjs.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_LANGUAGES } from '../langs.js';
import {
  CATEGORY_BOARDS,
  DEFAULT_PEOPLE,
  PREDICTION_RULES,
  formatLocalizedSentence,
  formatSentence,
  getLanguageMeta,
  getLocalizedBoards,
  getLocalizedPredictions,
  getPredictionContextLabel,
  getPredictions,
  getUiStrings,
  normalizeKey,
  translateTokens,
  TOPIC_BOARD_IDS,
} from '../predictions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const REPORT_DIR = path.join(ROOT_DIR, 'audit-reports', 'latest');
const SCREENSHOTS_DIR = path.join(REPORT_DIR, 'screenshots');
const CHAINS_JSON_PATH = path.join(REPORT_DIR, 'chains.json');
const REPORT_JSON_PATH = path.join(REPORT_DIR, 'report.json');
const REPORT_HTML_PATH = path.join(REPORT_DIR, 'report.html');

export const VISUAL_VIEWPORTS = [
  { name: 'desktop', label: 'Desktop (1104×840)', width: 1104, height: 840, deviceScaleFactor: 1, mobile: false },
  { name: 'mobile', label: 'Mobile (390×690)', width: 390, height: 690, deviceScaleFactor: 2, mobile: true },
];

export const SCROLL_FIT_VIEWPORTS = [
  { name: 'laptop-1366', label: 'Laptop (1366×768)', width: 1366, height: 768, deviceScaleFactor: 1, mobile: false },
  { name: 'laptop-1440', label: 'Laptop (1440×900)', width: 1440, height: 900, deviceScaleFactor: 1, mobile: false },
  { name: 'ipad-1180', label: 'iPad (1180×820)', width: 1180, height: 820, deviceScaleFactor: 1, mobile: false },
  { name: 'zfold-768', label: 'Z Fold (768×820)', width: 768, height: 820, deviceScaleFactor: 1, mobile: false },
  { name: 'phone-390', label: 'Phone (390×690)', width: 390, height: 690, deviceScaleFactor: 2, mobile: true },
];

export const SCROLL_FIT_MAX_BOTTOM_GAP_PX = 8;
export const SCROLL_FIT_MIN_ROW_HEIGHT_PX = 110;

// Bedside type-a-letter: phone, unfolded Z Fold, and laptop.
// A–Z is in #tile-grid (~112×108, wrapping, vertically scrollable).
// Word options are in #search-word-options. The A–I/J–R/S–Z jumps and letter strip are gone.
export const INLINE_FILTER_VIEWPORTS = [
  { name: 'phone-390', label: 'Phone (390×690)', width: 390, height: 690, deviceScaleFactor: 2, mobile: true },
  { name: 'zfold-768', label: 'Z Fold (768×820)', width: 768, height: 820, deviceScaleFactor: 1, mobile: false },
  { name: 'laptop-1366', label: 'Laptop (1366×768)', width: 1366, height: 768, deviceScaleFactor: 1, mobile: false },
];
// Kept for callers that still import the old word-tile floors. Type-a-letter no longer sizes by them.
export const INLINE_FILTER_MIN_TILE_PX = 54;
export const INLINE_FILTER_MIN_WIDE_TILE_PX = 100;
export const INLINE_FILTER_LETTER_WIDTH_PX = 112;
export const INLINE_FILTER_LETTER_HEIGHT_PX = 108;
export const INLINE_FILTER_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const INLINE_FILTER_STARTERS = ['email', 'search', 'find', 'doctor', 'Dad'];

export const FULLSCREEN_AUDIT_VIEWPORTS = [
  { name: 'phone-390', label: 'Phone (390×690)', width: 390, height: 690, deviceScaleFactor: 2, mobile: true },
  { name: 'landscape-690', label: 'Landscape (690×390)', width: 690, height: 390, deviceScaleFactor: 2, mobile: true },
  { name: 'desktop-1104', label: 'Desktop (1104×840)', width: 1104, height: 840, deviceScaleFactor: 1, mobile: false },
];
export const SAFE_AREA_VIEWPORTS = [
  {
    name: 'phone-390',
    label: 'Phone (390×690)',
    width: 390,
    height: 690,
    deviceScaleFactor: 2,
    mobile: true,
    chromeHiddenHeight: 756,
    minZeroBottomPx: 12,
    nonzeroInsets: { top: 47, right: 0, bottom: 34, left: 0 },
  },
  {
    name: 'landscape-690',
    label: 'Landscape (690×390)',
    width: 690,
    height: 390,
    deviceScaleFactor: 2,
    mobile: true,
    chromeHiddenHeight: 430,
    minZeroBottomPx: 10,
    nonzeroInsets: { top: 0, right: 44, bottom: 21, left: 44 },
  },
];
export const FULLSCREEN_FOLD_VIEWPORT = { name: 'zfold-768', label: 'Z Fold (768×820)', width: 768, height: 820, deviceScaleFactor: 1, mobile: false };
export const FULLSCREEN_SUPPORT_LEVELS = ['essential', 'standard', 'full'];
export const FULLSCREEN_MIN_TARGET_PX = 44;
export const FULLSCREEN_EXPAND_POLYLINE = '15 3 21 3 21 9|9 21 3 21 3 15';
export const FULLSCREEN_COMPRESS_POLYLINE = '4 14 10 14 10 20|20 10 14 10 14 4';
export const ANDROID_DEVICE_VERIFICATION_NOTE = {
  verified: false,
  status: 'hardware_unavailable',
  reason: 'No physical Android device or adb tool is attached in this environment; headless Chromium fullscreen and simulated height-change events do not prove real Android Chrome back/swipe gesture exit.',
};

export const VISUAL_THEMES = [
  { id: 'classic', label: 'Classic' },
  { id: 'night', label: 'Night' },
];

export const SCRIPT_RENDER_LANGS = ['ar', 'zh', 'ja', 'hy', 'hmn'];

export const V12_ANSWER_STARTER_CHAINS = [
  { id: 'not_right_now', board: 'replies', steps: ['Not', 'right', 'now'], label: 'Not → right → now' },
  { id: 'maybe_later', board: 'replies', steps: ['Maybe', 'later'], label: 'Maybe → later' },
  { id: 'what_are_our_options', board: 'questions', steps: ['What', 'are', 'our', 'options'], label: 'What → are → our → options?' },
  { id: 'which_game_should_we_play', board: 'questions', steps: ['Which', 'game', 'should', 'we', 'play'], label: 'Which → game → should → we → play' },
  { id: 'that_sounds_good', board: 'replies', steps: ['That sounds', 'good'], label: 'That sounds → good' },
  { id: 'that_sounds_nice', board: 'replies', steps: ['That sounds', 'nice'], label: 'That sounds → nice' },
];

export const VISUAL_AUDIT_CHAINS = [
  // All 18 target adult chains across Home, Statements, Questions, Momma
  { id: 'you_are_going_to_be_okay', category: 'target_adult', board: 'starters', steps: ['You', 'are', 'going to', 'be', 'okay'], captureSteps: [2], label: 'You → are → going to → be → okay' },
  { id: 'you_are_the_best', category: 'target_adult', board: 'starters', steps: ['You', 'are', 'the best', 'thank you'], captureSteps: [], label: 'You → are → the best → thank you' },
  { id: 'i_want_to_call_dad_tonight', category: 'target_adult', board: 'statements', steps: ['I', 'want', 'to', 'call', 'Dad', 'tonight'], captureSteps: [], label: 'I → want → to → call → Dad → tonight' },
  { id: 'when_will_i_go_home', category: 'target_adult', board: 'questions', steps: ['When', 'will', 'I', 'go home', 'from here'], captureSteps: [3], label: 'When → will → I → go home → from here' },
  { id: 'when_will_the_doctor_come_back', category: 'target_adult', board: 'questions', steps: ['When', 'will', 'the', 'doctor', 'come back'], captureSteps: [], label: 'When → will → the → doctor → come back' },
  { id: 'can_you_help_me_sit_up', category: 'target_adult', board: 'questions', steps: ['Can', 'you', 'help', 'me', 'sit up', 'please'], captureSteps: [4], label: 'Can → you → help → me → sit up → please' },
  { id: 'we_are_waiting_for_doctor', category: 'target_adult', board: 'statements', steps: ['We', 'are', 'waiting', 'for', 'the doctor'], captureSteps: [2], label: 'We → are → waiting → for → the doctor' },
  { id: 'please_tell_dad_i_love_him', category: 'target_adult', board: 'statements', steps: ['Please', 'tell', 'Dad', 'I', 'love him'], captureSteps: [], label: 'Please → tell → Dad → I → love him' },
  { id: 'check_on_dad_tonight_please', category: 'target_adult', board: 'momma', steps: ['Check on', 'Dad', 'tonight', 'please'], captureSteps: [], label: 'Check on → Dad → tonight → please' },
  { id: 'what_did_the_doctor_say', category: 'target_adult', board: 'questions', steps: ['What', 'did', 'the', 'doctor', 'say'], captureSteps: [4], label: 'What → did → the → doctor → say' },
  { id: 'she_is_coming_back_soon', category: 'target_adult', board: 'statements', steps: ['She', 'is', 'coming', 'back', 'soon'], captureSteps: [], label: 'She → is → coming → back → soon' },
  { id: 'how_is_your_dad_doing', category: 'target_adult', board: 'starters', steps: ['How', 'is', 'your', 'dad', 'doing'], captureSteps: [3], label: 'How → is → your → dad → doing' },
  { id: 'how_are_you_doing_today', category: 'target_adult', board: 'questions', steps: ['How', 'are', 'you', 'doing', 'today'], captureSteps: [3], label: 'How → are → you → doing → today' },
  { id: 'are_my_glasses_here', category: 'target_adult', board: 'starters', steps: ['Are', 'my', 'glasses', 'here'], captureSteps: [2], label: 'Are → my → glasses → here' },
  { id: 'are_you_coming_back_tomorrow', category: 'target_adult', board: 'questions', steps: ['Are', 'you', 'coming', 'back', 'tomorrow'], captureSteps: [3], label: 'Are → you → coming → back → tomorrow' },
  { id: 'is_your_family_okay', category: 'target_adult', board: 'starters', steps: ['Is', 'your', 'family', 'okay'], captureSteps: [2], label: 'Is → your → family → okay' },
  { id: 'do_you_know_when_the_doctor', category: 'target_adult', board: 'starters', steps: ['Do', 'you', 'know', 'when', 'the doctor'], captureSteps: [4], label: 'Do → you → know → when → the doctor' },
  // Object-pronoun guard & cross-tab chain
  { id: 'i_want_to_tell_you_something', category: 'object_pronoun', board: 'statements', steps: ['I', 'want', 'to', 'tell', 'you', 'something'], captureSteps: [5], label: 'I → want → to → tell → you → something' },
  // Declarative Subject + Copula / Modal / Have chains
  { id: 'they_are_coming_back_soon', category: 'declarative_subj_aux', board: 'statements', steps: ['They', 'are', 'coming', 'back', 'soon'], captureSteps: [2], label: 'They → are → coming → back → soon' },
  { id: 'i_am_tired_right_now', category: 'declarative_subj_aux', board: 'statements', steps: ['I', 'am', 'tired', 'right now'], captureSteps: [2], label: 'I → am → tired → right now' },
  { id: 'he_is_coming_back_soon', category: 'declarative_subj_aux', board: 'statements', steps: ['He', 'is', 'coming', 'back', 'soon'], captureSteps: [], label: 'He → is → coming → back → soon' },
  { id: 'you_can_help_me_right_now', category: 'declarative_subj_aux', board: 'starters', steps: ['You', 'can', 'help me', 'right now'], captureSteps: [2], label: 'You → can → help me → right now' },
  { id: 'you_should_call_dad_tonight', category: 'declarative_subj_aux', board: 'starters', steps: ['You', 'should', 'call', 'Dad', 'tonight'], captureSteps: [], label: 'You → should → call → Dad → tonight' },
  { id: 'i_have_a_question_for_doctor', category: 'declarative_subj_aux', board: 'statements', steps: ['I', 'have', 'a question', 'for the doctor'], captureSteps: [], label: 'I → have → a question → for the doctor' },
  { id: 'i_need_to_use_restroom', category: 'board_starter', board: 'statements', steps: ['I', 'need', 'to', 'use restroom', 'right now'], captureSteps: [], label: 'I → need → to → use restroom → right now' },
  // Momma, Urgent, People, TV & Fun coverage
  { id: 'momma_go_to_restroom', category: 'board_momma', board: 'momma', steps: ['Go', 'to restroom', 'please', 'get the nurse'], captureSteps: [], label: 'Go → to restroom → please → get the nurse' },
  { id: 'urgent_i_am_in_pain', category: 'board_urgent', board: 'urgent', steps: ['I am in pain', 'in my head', 'right now'], captureSteps: [], label: 'I am in pain → in my head → right now' },
  { id: 'urgent_i_need_water', category: 'board_urgent', board: 'urgent', steps: ['I need water', 'with ice', 'please'], captureSteps: [], label: 'I need water → with ice → please' },
  { id: 'people_dad_is_coming_back', category: 'board_people', board: 'people', steps: ['Dad', 'is coming', 'back', 'soon'], captureSteps: [], label: 'Dad → is coming → back → soon' },
  { id: 'tv_watch_the_game_tonight', category: 'board_tv', board: 'tv', steps: ['Watch', 'the game', 'tonight', 'now'], captureSteps: [], label: 'Watch → the game → tonight → now' },
  // Conversational answer starters & natural question-response chains
  { id: 'not_right_now', category: 'answer_starter', board: 'replies', steps: ['Not', 'right', 'now'], captureSteps: [1, 2], label: 'Not → right → now' },
  { id: 'not_right_now_maybe_later', category: 'answer_starter', board: 'replies', steps: ['Not', 'right now', 'maybe', 'later'], captureSteps: [2], label: 'Not → right now → maybe → later' },
  { id: 'maybe_later', category: 'answer_starter', board: 'replies', steps: ['Maybe', 'later'], captureSteps: [], label: 'Maybe → later' },
  { id: 'what_are_our_options', category: 'answer_starter', board: 'questions', steps: ['What', 'are', 'our', 'options'], captureSteps: [2, 3], label: 'What → are → our → options?' },
  { id: 'which_one', category: 'answer_starter', board: 'questions', steps: ['Which', 'one'], captureSteps: [], label: 'Which → one?' },
  { id: 'which_game_should_we_play', category: 'answer_starter', board: 'questions', steps: ['Which', 'game', 'should', 'we', 'play'], captureSteps: [3, 4], label: 'Which → game → should → we → play' },
  { id: 'that_sounds_good', category: 'answer_starter', board: 'statements', steps: ['That', 'sounds', 'good'], captureSteps: [2], label: 'That → sounds → good' },
  { id: 'that_sounds_good_reply', category: 'answer_starter', board: 'replies', steps: ['That sounds', 'good'], captureSteps: [], label: 'That sounds → good' },
  { id: 'that_sounds_nice', category: 'answer_starter', board: 'replies', steps: ['That sounds', 'nice'], captureSteps: [], label: 'That sounds → nice' },
  { id: 'i_would_like_to_call_dad', category: 'answer_starter', board: 'statements', steps: ['I', 'would', 'like to', 'call', 'Dad'], captureSteps: [3], label: 'I → would → like to → call → Dad' },
];

export const MULTILINGUAL_VISUAL_AUDIT_CHAINS = [
  // English (en)
  { id: 'ml_en_how_is_your_dad_doing', lang: 'en', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['How', 'is', 'your', 'dad', 'doing'], expectedSentence: 'How is your dad doing?', captureSteps: [], label: '[en] How → is → your → dad → doing' },
  { id: 'ml_en_i_have_pain_to_es', lang: 'en', kind: 'clinical', category: 'multilingual_clinical', board: 'statements', steps: ['I', 'have', 'pain'], expectedSentence: 'I have pain', translateTo: 'es', expectedTranslation: 'Yo tengo dolor', forbidInTranslation: ['Han'], captureSteps: [], label: '[en→es] I → have → pain' },
  // Spanish (es)
  { id: 'ml_es_como_esta_tu_papa', lang: 'es', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['Cómo', 'está', 'tu', 'papá'], expectedSentence: 'Cómo está tu papá', captureSteps: [], label: '[es] Cómo → está → tu → papá' },
  { id: 'ml_es_necesito_agua_to_en', lang: 'es', kind: 'clinical', category: 'multilingual_clinical', board: 'statements', steps: ['Necesito', 'agua'], expectedSentence: 'Necesito agua', translateTo: 'en', expectedTranslation: 'I need water', captureSteps: [], label: '[es→en] Necesito → agua' },
  { id: 'ml_es_tengo_dolor_cabeza', lang: 'es', kind: 'clinical', category: 'multilingual_clinical', board: 'urgent', steps: ['Tengo dolor', 'en la cabeza'], expectedSentence: 'Tengo dolor en la cabeza', captureSteps: [], label: '[es] Tengo dolor → en la cabeza' },
  // Mandarin Chinese (zh) — noSpaces + multi-token '怎么' -> '样' suffix rule match
  { id: 'ml_zh_zenmeyang_baba', lang: 'zh', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['怎么', '样', '爸爸'], expectedSentence: '怎么样爸爸', expectNoSpaces: true, expectNextAtStep: { 2: ['你的', '爸爸', '妈妈', '家人'] }, captureSteps: [2], label: '[zh] 怎么 → 样 → 爸爸' },
  { id: 'ml_zh_wo_xuyao_xishoujian', lang: 'zh', kind: 'clinical', category: 'multilingual_clinical', board: 'statements', steps: ['我', '需要', '去洗手间'], expectedSentence: '我需要去洗手间', expectNoSpaces: true, captureSteps: [], label: '[zh] 我 → 需要 → 去洗手间' },
  // Hindi (hi)
  { id: 'ml_hi_kaise_hai_parivar', lang: 'hi', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['कैसे', 'है', 'आपका परिवार'], expectedSentence: 'कैसे है आपका परिवार', captureSteps: [], label: '[hi] कैसे → है → आपका परिवार' },
  { id: 'ml_hi_mujhe_chahiye_paani', lang: 'hi', kind: 'clinical', category: 'multilingual_clinical', board: 'statements', steps: ['मुझे चाहिए', 'पानी'], expectedSentence: 'मुझे चाहिए पानी', captureSteps: [], label: '[hi] मुझे चाहिए → पानी' },
  // Arabic (ar) — RTL
  { id: 'ml_ar_kayfa_hal_walidak', lang: 'ar', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['كيف', 'حال', 'والدك'], expectedSentence: 'كيف حال والدك', expectDir: 'rtl', captureSteps: [], label: '[ar] كيف → حال → والدك' },
  { id: 'ml_ar_ahtaj_maa', lang: 'ar', kind: 'clinical', category: 'multilingual_clinical', board: 'statements', steps: ['أحتاج', 'ماء'], expectedSentence: 'أحتاج ماء', expectDir: 'rtl', captureSteps: [], label: '[ar] أحتاج → ماء' },
  // French (fr)
  { id: 'ml_fr_comment_va_ton_pere', lang: 'fr', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['Comment', 'va', 'ton père'], expectedSentence: 'Comment va ton père', captureSteps: [], label: '[fr] Comment → va → ton père' },
  { id: 'ml_fr_jai_besoin_deau', lang: 'fr', kind: 'clinical', category: 'multilingual_clinical', board: 'statements', steps: ['J’ai besoin', 'd’eau'], expectedSentence: 'J’ai besoin d’eau', captureSteps: [], label: '[fr] J’ai besoin → d’eau' },
  // Portuguese (pt)
  { id: 'ml_pt_como_esta_seu_pai', lang: 'pt', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['Como', 'está', 'seu', 'pai'], expectedSentence: 'Como está seu pai', captureSteps: [], label: '[pt] Como → está → seu → pai' },
  { id: 'ml_pt_estou_com_dor_cabeca', lang: 'pt', kind: 'clinical', category: 'multilingual_clinical', board: 'urgent', steps: ['Estou com dor', 'na cabeça'], expectedSentence: 'Estou com dor na cabeça', captureSteps: [], label: '[pt] Estou com dor → na cabeça' },
  // German (de) — grammatical number/gender agreement
  { id: 'ml_de_sind_meine_schuhe', lang: 'de', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['Sind', 'meine', 'Schuhe'], expectedSentence: 'Sind meine Schuhe', checkGermanAgreement: true, captureSteps: [], label: '[de] Sind → meine → Schuhe' },
  { id: 'ml_de_ist_dein_vater', lang: 'de', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['Ist', 'dein', 'Vater'], expectedSentence: 'Ist dein Vater', checkGermanAgreement: true, captureSteps: [], label: '[de] Ist → dein → Vater' },
  { id: 'ml_de_ich_brauche_wasser', lang: 'de', kind: 'clinical', category: 'multilingual_clinical', board: 'statements', steps: ['Ich brauche', 'Wasser'], expectedSentence: 'Ich brauche Wasser', checkGermanAgreement: true, captureSteps: [], label: '[de] Ich brauche → Wasser' },
  // Japanese (ja) — noSpaces
  { id: 'ml_ja_dou_desuka_daijoubu', lang: 'ja', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['どう', 'ですか', '大丈夫'], expectedSentence: 'どうですか大丈夫', expectNoSpaces: true, captureSteps: [], label: '[ja] どう → ですか → 大丈夫' },
  { id: 'ml_ja_watashi_wa_itai_desu', lang: 'ja', kind: 'clinical', category: 'multilingual_clinical', board: 'statements', steps: ['私は', '痛いです'], expectedSentence: '私は痛いです', expectNoSpaces: true, captureSteps: [], label: '[ja] 私は → 痛いです' },
  // Korean (ko)
  { id: 'ml_ko_eotteoke_eottaeyo_abeonim', lang: 'ko', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['어떻게', '어때요', '아버님'], expectedSentence: '어떻게 어때요 아버님', captureSteps: [], label: '[ko] 어떻게 → 어때요 → 아버님' },
  { id: 'ml_ko_pilyohaeyo_mul', lang: 'ko', kind: 'clinical', category: 'multilingual_clinical', board: 'statements', steps: ['필요해요', '물'], expectedSentence: '필요해요 물', captureSteps: [], label: '[ko] 필요해요 → 물' },
  // Hmong (hmn)
  { id: 'ml_hmn_li_cas_koj_nyob', lang: 'hmn', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['Li cas', 'koj nyob'], expectedSentence: 'Li cas koj nyob', captureSteps: [], label: '[hmn] Li cas → koj nyob' },
  { id: 'ml_hmn_kuv_mob_taub_hau', lang: 'hmn', kind: 'clinical', category: 'multilingual_clinical', board: 'urgent', steps: ['Kuv mob', 'hauv kuv lub taub hau'], expectedSentence: 'Kuv mob hauv kuv lub taub hau', captureSteps: [], label: '[hmn] Kuv mob → hauv kuv lub taub hau' },
  // Armenian (hy)
  { id: 'ml_hy_inchpes_e_hayre', lang: 'hy', kind: 'family', category: 'multilingual_family', board: 'starters', steps: ['Ինչպե՞ս', 'է', 'քո հայրը'], expectedSentence: 'Ինչպե՞ս է քո հայրը', captureSteps: [], label: '[hy] Ինչպե՞ս → է → քո հայրը' },
  { id: 'ml_hy_yes_tsav_unem_glkhums', lang: 'hy', kind: 'clinical', category: 'multilingual_clinical', board: 'urgent', steps: ['Ես ցավ ունեմ', 'գլխումս'], expectedSentence: 'Ես ցավ ունեմ գլխումս', captureSteps: [], label: '[hy] Ես ցավ ունեմ → գլխումս' },
  // v1.2 answer-starter + topic chains (one rule-backed pair per language; CJK no-space, Arabic RTL)
  { id: 'ml_en_not_right_now', lang: 'en', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Not', 'right now'], expectedSentence: 'Not right now', captureSteps: [], label: '[en] Not → right now' },
  { id: 'ml_en_maybe_later', lang: 'en', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Maybe', 'later'], expectedSentence: 'Maybe later', captureSteps: [], label: '[en] Maybe → later' },
  { id: 'ml_en_that_sounds_good', lang: 'en', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['That sounds', 'good'], expectedSentence: 'That sounds good', captureSteps: [], label: '[en] That sounds → good' },
  { id: 'ml_en_which_one', lang: 'en', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'questions', steps: ['Which', 'one'], expectedSentence: 'Which one?', captureSteps: [], label: '[en] Which → one?' },
  { id: 'ml_en_topic_basketball', lang: 'en', kind: 'topic', category: 'multilingual_topic', board: 'sports', steps: ['Basketball', 'game'], expectedSentence: 'Basketball game', captureSteps: [], label: '[en] Basketball → game' },
  { id: 'ml_es_not_ahora', lang: 'es', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['No…', 'ahora mismo'], expectedSentence: 'No ahora mismo', captureSteps: [], label: '[es] No… → ahora mismo' },
  { id: 'ml_es_maybe_despues', lang: 'es', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Tal vez', 'después'], expectedSentence: 'Tal vez después', captureSteps: [], label: '[es] Tal vez → después' },
  { id: 'ml_es_eso_suena_bien', lang: 'es', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Eso suena', 'bien'], expectedSentence: 'Eso suena bien', captureSteps: [], label: '[es] Eso suena → bien' },
  { id: 'ml_es_cual_mejor', lang: 'es', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'questions', steps: ['Cuál', 'es mejor'], expectedSentence: 'Cuál es mejor', captureSteps: [], label: '[es] Cuál → es mejor' },
  { id: 'ml_es_topic_sorry', lang: 'es', kind: 'topic', category: 'multilingual_topic', board: 'feelings', steps: ['Lo siento', 'mucho'], expectedSentence: 'Lo siento mucho', captureSteps: [], label: '[es] Lo siento → mucho' },
  { id: 'ml_zh_not_yongle', lang: 'zh', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['不', '用了'], expectedSentence: '不用了', expectNoSpaces: true, captureSteps: [], label: '[zh] 不 → 用了' },
  { id: 'ml_zh_maybe_yihou', lang: 'zh', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['也许', '以后'], expectedSentence: '也许以后', expectNoSpaces: true, captureSteps: [], label: '[zh] 也许 → 以后' },
  { id: 'ml_zh_that_sounds', lang: 'zh', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['那听起来', '不错'], expectedSentence: '那听起来不错', expectNoSpaces: true, captureSteps: [], label: '[zh] 那听起来 → 不错' },
  { id: 'ml_zh_which', lang: 'zh', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'questions', steps: ['哪个', '更好'], expectedSentence: '哪个更好', expectNoSpaces: true, captureSteps: [], label: '[zh] 哪个 → 更好' },
  { id: 'ml_zh_topic_thanks', lang: 'zh', kind: 'topic', category: 'multilingual_topic', board: 'feelings', steps: ['谢谢', '你'], expectedSentence: '谢谢你', expectNoSpaces: true, captureSteps: [], label: '[zh] 谢谢 → 你' },
  { id: 'ml_hi_not_abhi', lang: 'hi', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['नहीं…', 'अभी'], expectedSentence: 'नहीं अभी', captureSteps: [], label: '[hi] नहीं… → अभी' },
  { id: 'ml_hi_maybe_baad', lang: 'hi', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['शायद', 'बाद में'], expectedSentence: 'शायद बाद में', captureSteps: [], label: '[hi] शायद → बाद में' },
  { id: 'ml_hi_that_sounds', lang: 'hi', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['यह लगता है', 'अच्छा'], expectedSentence: 'यह लगता है अच्छा', captureSteps: [], label: '[hi] यह लगता है → अच्छा' },
  { id: 'ml_hi_which', lang: 'hi', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'questions', steps: ['कौन सा', 'बेहतर है'], expectedSentence: 'कौन सा बेहतर है', captureSteps: [], label: '[hi] कौन सा → बेहतर है' },
  { id: 'ml_hi_topic_sorry', lang: 'hi', kind: 'topic', category: 'multilingual_topic', board: 'feelings', steps: ['माफ़ कीजिए', 'परेशानी के लिए'], expectedSentence: 'माफ़ कीजिए परेशानी के लिए', captureSteps: [], label: '[hi] माफ़ कीजिए → परेशानी के लिए' },
  { id: 'ml_ar_not_alan', lang: 'ar', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['ليس', 'الآن'], expectedSentence: 'ليس الآن', expectDir: 'rtl', captureSteps: [], label: '[ar] ليس → الآن' },
  { id: 'ml_ar_maybe_lahiqan', lang: 'ar', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['ربما', 'لاحقاً'], expectedSentence: 'ربما لاحقاً', expectDir: 'rtl', captureSteps: [], label: '[ar] ربما → لاحقاً' },
  { id: 'ml_ar_that_sounds', lang: 'ar', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['هذا يبدو', 'جيداً'], expectedSentence: 'هذا يبدو جيداً', expectDir: 'rtl', captureSteps: [], label: '[ar] هذا يبدو → جيداً' },
  { id: 'ml_ar_which', lang: 'ar', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'questions', steps: ['أي', 'أفضل'], expectedSentence: 'أي أفضل', expectDir: 'rtl', captureSteps: [], label: '[ar] أي → أفضل' },
  { id: 'ml_ar_topic_sorry', lang: 'ar', kind: 'topic', category: 'multilingual_topic', board: 'feelings', steps: ['آسف', 'جداً'], expectedSentence: 'آسف جداً', expectDir: 'rtl', captureSteps: [], label: '[ar] آسف → جداً' },
  { id: 'ml_fr_not_maintenant', lang: 'fr', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Pas', 'maintenant'], expectedSentence: 'Pas maintenant', captureSteps: [], label: '[fr] Pas → maintenant' },
  { id: 'ml_fr_maybe_plus_tard', lang: 'fr', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Peut-être', 'plus tard'], expectedSentence: 'Peut-être plus tard', captureSteps: [], label: '[fr] Peut-être → plus tard' },
  { id: 'ml_fr_that_sounds', lang: 'fr', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Cela semble', 'bien'], expectedSentence: 'Cela semble bien', captureSteps: [], label: '[fr] Cela semble → bien' },
  { id: 'ml_fr_which', lang: 'fr', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'questions', steps: ['Lequel', 'est mieux'], expectedSentence: 'Lequel est mieux', captureSteps: [], label: '[fr] Lequel → est mieux' },
  { id: 'ml_fr_topic_no_thanks', lang: 'fr', kind: 'topic', category: 'multilingual_topic', board: 'food', steps: ['Non merci', 'beaucoup'], expectedSentence: 'Non merci beaucoup', captureSteps: [], label: '[fr] Non merci → beaucoup' },
  { id: 'ml_pt_not_agora', lang: 'pt', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Não…', 'agora'], expectedSentence: 'Não agora', captureSteps: [], label: '[pt] Não… → agora' },
  { id: 'ml_pt_maybe_depois', lang: 'pt', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Talvez', 'depois'], expectedSentence: 'Talvez depois', captureSteps: [], label: '[pt] Talvez → depois' },
  { id: 'ml_pt_that_sounds', lang: 'pt', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Isso parece', 'bom'], expectedSentence: 'Isso parece bom', captureSteps: [], label: '[pt] Isso parece → bom' },
  { id: 'ml_pt_which', lang: 'pt', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'questions', steps: ['Qual', 'é melhor'], expectedSentence: 'Qual é melhor', captureSteps: [], label: '[pt] Qual → é melhor' },
  { id: 'ml_pt_topic_no_thanks', lang: 'pt', kind: 'topic', category: 'multilingual_topic', board: 'food', steps: ['Não obrigado', 'muito'], expectedSentence: 'Não obrigado muito', captureSteps: [], label: '[pt] Não obrigado → muito' },
  { id: 'ml_de_not_jetzt', lang: 'de', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Nicht', 'jetzt'], expectedSentence: 'Nicht jetzt', checkGermanAgreement: true, captureSteps: [], label: '[de] Nicht → jetzt' },
  { id: 'ml_de_maybe_spaeter', lang: 'de', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Vielleicht', 'später'], expectedSentence: 'Vielleicht später', checkGermanAgreement: true, captureSteps: [], label: '[de] Vielleicht → später' },
  { id: 'ml_de_that_sounds', lang: 'de', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Das klingt', 'gut'], expectedSentence: 'Das klingt gut', checkGermanAgreement: true, captureSteps: [], label: '[de] Das klingt → gut' },
  { id: 'ml_de_which', lang: 'de', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'questions', steps: ['Welche', 'ist besser'], expectedSentence: 'Welche ist besser', checkGermanAgreement: true, captureSteps: [], label: '[de] Welche → ist besser' },
  { id: 'ml_de_topic_score', lang: 'de', kind: 'topic', category: 'multilingual_topic', board: 'sports', steps: ['Wie steht es', 'ist gut'], expectedSentence: 'Wie steht es ist gut', checkGermanAgreement: true, captureSteps: [], label: '[de] Wie steht es → ist gut' },
  { id: 'ml_ja_not_ima', lang: 'ja', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['いいえ…', '今は'], expectedSentence: 'いいえ今は', expectNoSpaces: true, captureSteps: [], label: '[ja] いいえ… → 今は' },
  { id: 'ml_ja_maybe_atode', lang: 'ja', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['たぶん', '後で'], expectedSentence: 'たぶん後で', expectNoSpaces: true, captureSteps: [], label: '[ja] たぶん → 後で' },
  { id: 'ml_ja_that_sounds', lang: 'ja', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['それは', 'いいですね'], expectedSentence: 'それはいいですね', expectNoSpaces: true, captureSteps: [], label: '[ja] それは → いいですね' },
  { id: 'ml_ja_which', lang: 'ja', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'questions', steps: ['どれ', 'がいい'], expectedSentence: 'どれがいい', expectNoSpaces: true, captureSteps: [], label: '[ja] どれ → がいい' },
  { id: 'ml_ja_topic_sorry', lang: 'ja', kind: 'topic', category: 'multilingual_topic', board: 'feelings', steps: ['ごめんなさい', 'ご迷惑を'], expectedSentence: 'ごめんなさいご迷惑を', expectNoSpaces: true, captureSteps: [], label: '[ja] ごめんなさい → ご迷惑を' },
  { id: 'ml_ko_not_jigeum', lang: 'ko', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['아니', '지금은'], expectedSentence: '아니 지금은', captureSteps: [], label: '[ko] 아니 → 지금은' },
  { id: 'ml_ko_maybe_najung', lang: 'ko', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['아마도', '나중에'], expectedSentence: '아마도 나중에', captureSteps: [], label: '[ko] 아마도 → 나중에' },
  { id: 'ml_ko_that_sounds', lang: 'ko', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['그 생각은', '좋아요'], expectedSentence: '그 생각은 좋아요', captureSteps: [], label: '[ko] 그 생각은 → 좋아요' },
  { id: 'ml_ko_which', lang: 'ko', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'questions', steps: ['어느', '게 좋아요'], expectedSentence: '어느 게 좋아요', captureSteps: [], label: '[ko] 어느 → 게 좋아요' },
  { id: 'ml_ko_topic_watch', lang: 'ko', kind: 'topic', category: 'multilingual_topic', board: 'sports', steps: ['경기 보기', 'TV'], expectedSentence: '경기 보기 TV', captureSteps: [], label: '[ko] 경기 보기 → TV' },
  { id: 'ml_hmn_not_tamsim', lang: 'hmn', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Tsis', 'tam sim no'], expectedSentence: 'Tsis tam sim no', captureSteps: [], label: '[hmn] Tsis → tam sim no' },
  { id: 'ml_hmn_maybe_lwm', lang: 'hmn', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Tej zaum', 'lwm zaus'], expectedSentence: 'Tej zaum lwm zaus', captureSteps: [], label: '[hmn] Tej zaum → lwm zaus' },
  { id: 'ml_hmn_that_sounds', lang: 'hmn', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Qhov ntawd hnov', 'zoo'], expectedSentence: 'Qhov ntawd hnov zoo', captureSteps: [], label: '[hmn] Qhov ntawd hnov → zoo' },
  { id: 'ml_hmn_which', lang: 'hmn', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'questions', steps: ['Lub twg', 'zoo dua'], expectedSentence: 'Lub twg zoo dua', captureSteps: [], label: '[hmn] Lub twg → zoo dua' },
  { id: 'ml_hmn_topic_water', lang: 'hmn', kind: 'topic', category: 'multilingual_topic', board: 'food', steps: ['Dej', 'thov'], expectedSentence: 'Dej thov', captureSteps: [], label: '[hmn] Dej → thov' },
  { id: 'ml_hy_not_hima', lang: 'hy', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Ոչ…', 'հիմա'], expectedSentence: 'Ոչ հիմա', captureSteps: [], label: '[hy] Ոչ… → հիմա' },
  { id: 'ml_hy_maybe_ush', lang: 'hy', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Գուցե', 'ավելի ուշ'], expectedSentence: 'Գուցե ավելի ուշ', captureSteps: [], label: '[hy] Գուցե → ավելի ուշ' },
  { id: 'ml_hy_that_sounds', lang: 'hy', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'replies', steps: ['Դա հնչում է', 'լավ'], expectedSentence: 'Դա հնչում է լավ', captureSteps: [], label: '[hy] Դա հնչում է → լավ' },
  { id: 'ml_hy_which', lang: 'hy', kind: 'answer_starter', category: 'multilingual_answer_starter', board: 'questions', steps: ['Ո՞ր', 'ավելի լավ է'], expectedSentence: 'Ո՞ր ավելի լավ է', captureSteps: [], label: '[hy] Ո՞ր → ավելի լավ է' },
  { id: 'ml_hy_topic_water', lang: 'hy', kind: 'topic', category: 'multilingual_topic', board: 'food', steps: ['Ջուր', 'սառը ջուր'], expectedSentence: 'Ջուր սառը ջուր', captureSteps: [], label: '[hy] Ջուր → սառը ջուր' },
];

const GERMAN_FORBIDDEN_AGREEMENT_PATTERNS = [
  { regex: /\bsind meine (brille|familie)\b/i, reason: 'plural "sind meine" paired with singular noun' },
  { regex: /\bist dein (mutter|familie|arbeit|schwester|tochter)\b/i, reason: 'masculine/neuter "ist dein" paired with feminine noun' },
];

export function checkGermanSentenceAgreement(sentence) {
  const issues = [];
  const text = String(sentence || '').trim();
  for (const rule of GERMAN_FORBIDDEN_AGREEMENT_PATTERNS) {
    if (rule.regex.test(text)) {
      issues.push(`German agreement error in "${text}": ${rule.reason}`);
    }
  }
  return issues;
}

export function auditMultilingualChains(chains = MULTILINGUAL_VISUAL_AUDIT_CHAINS) {
  const anomalies = [];
  const supportedCodes = SUPPORTED_LANGUAGES.map(l => l.code);
  const coveredLangs = new Set();
  const familyLangs = new Set();
  const clinicalLangs = new Set();
  const answerStarterLangs = new Set();
  const topicLangs = new Set();

  for (const chain of chains) {
    coveredLangs.add(chain.lang);
    if (chain.kind === 'family') familyLangs.add(chain.lang);
    if (chain.kind === 'clinical') clinicalLangs.add(chain.lang);
    if (chain.kind === 'answer_starter') answerStarterLangs.add(chain.lang);
    if (chain.kind === 'topic') topicLangs.add(chain.lang);

    const meta = getLanguageMeta(chain.lang);
    const expectedDir = chain.expectDir || meta.dir || 'ltr';
    if (meta.dir !== expectedDir) {
      anomalies.push({
        type: 'MULTILINGUAL_RTL_MISMATCH',
        chain: chain.id,
        tokens: chain.steps,
        offendingTile: meta.dir,
        contextLabel: chain.lang,
        ruleTrace: null,
        boards: [chain.board],
        categories: [chain.category],
        message: `Expected dir="${expectedDir}" for ${chain.lang}, got "${meta.dir}"`,
      });
    }

    const boards = getLocalizedBoards(chain.lang);
    const boardItems = boards[chain.board]?.items || [];
    const startNorm = normalizeKey(chain.steps[0]);
    const startHit = boardItems.find(it => normalizeKey(it.text) === startNorm);
    if (!startHit) {
      anomalies.push({
        type: 'MULTILINGUAL_BROKEN_CHAIN',
        chain: chain.id,
        tokens: chain.steps.slice(0, 1),
        offendingTile: chain.steps[0],
        contextLabel: chain.lang,
        ruleTrace: null,
        boards: [chain.board],
        categories: [chain.category],
        message: `[${chain.lang}] Starter "${chain.steps[0]}" not found on board "${chain.board}"`,
      });
      continue;
    }

    const built = [startHit.instantSpeak && startHit.speakText ? startHit.speakText : startHit.text];
    const tokenObjs = [{ ...startHit, lang: chain.lang }];
    let broken = false;
    for (let i = 1; i < chain.steps.length; i++) {
      const targetStep = chain.steps[i];
      const preds = getLocalizedPredictions(built, { lang: chain.lang });
      const hit = preds.find(p => normalizeKey(p.text) === normalizeKey(targetStep));
      if (!hit) {
        anomalies.push({
          type: 'MULTILINGUAL_BROKEN_CHAIN',
          chain: chain.id,
          tokens: [...built],
          offendingTile: targetStep,
          contextLabel: chain.lang,
          ruleTrace: null,
          boards: [chain.board],
          categories: [chain.category],
          message: `[${chain.lang}] Missing prediction "${targetStep}" after ${JSON.stringify(built)}`,
        });
        broken = true;
        break;
      }
      if ((chain.kind === 'answer_starter' || chain.kind === 'topic') && hit.source === 'fallback') {
        anomalies.push({
          type: 'MULTILINGUAL_FALLBACK_ONLY_BREAK',
          chain: chain.id,
          tokens: [...built],
          offendingTile: targetStep,
          contextLabel: chain.lang,
          ruleTrace: null,
          boards: [chain.board],
          categories: [chain.category],
          message: `[${chain.lang}] ${chain.kind} step "${targetStep}" after ${JSON.stringify(built)} is fallback-only`,
        });
        broken = true;
        break;
      }
      built.push(hit.text);
      tokenObjs.push({ ...hit, lang: chain.lang });

      const requiredNext = chain.expectNextAtStep?.[i + 1];
      if (Array.isArray(requiredNext) && requiredNext.length > 0) {
        const nextPreds = getLocalizedPredictions(built, { lang: chain.lang });
        const top12 = nextPreds.slice(0, 12);
        for (const req of requiredNext) {
          const match = top12.find(p => normalizeKey(p.text) === normalizeKey(req));
          if (!match) {
            anomalies.push({
              type: 'MULTILINGUAL_EXPECT_NEXT_MISSING',
              chain: chain.id,
              tokens: [...built],
              offendingTile: req,
              contextLabel: chain.lang,
              ruleTrace: null,
              boards: [chain.board],
              categories: [chain.category],
              message: `[${chain.lang}] Expected "${req}" in top-12 continuations after ${JSON.stringify(built)}`,
            });
          } else if (match.source === 'fallback') {
            anomalies.push({
              type: 'MULTILINGUAL_EXPECT_NEXT_MISSING',
              chain: chain.id,
              tokens: [...built],
              offendingTile: req,
              contextLabel: chain.lang,
              ruleTrace: null,
              boards: [chain.board],
              categories: [chain.category],
              message: `[${chain.lang}] Expected "${req}" after ${JSON.stringify(built)} to be rule-backed, got fallback`,
            });
          }
        }
      }
    }

    if (broken) continue;

    const formatted = formatLocalizedSentence(built, chain.lang);
    if (formatted !== chain.expectedSentence) {
      anomalies.push({
        type: 'MULTILINGUAL_FORMAT_MISMATCH',
        chain: chain.id,
        tokens: [...built],
        offendingTile: formatted,
        contextLabel: chain.lang,
        ruleTrace: null,
        boards: [chain.board],
        categories: [chain.category],
        message: `[${chain.lang}] Expected formatted "${chain.expectedSentence}", got "${formatted}"`,
      });
    }

    if (chain.expectNoSpaces) {
      if (!meta.noSpaces || formatted.includes(' ')) {
        anomalies.push({
          type: 'MULTILINGUAL_NOSPACE_VIOLATION',
          chain: chain.id,
          tokens: [...built],
          offendingTile: formatted,
          contextLabel: chain.lang,
          ruleTrace: null,
          boards: [chain.board],
          categories: [chain.category],
          message: `[${chain.lang}] Expected noSpaces sentence without ASCII spaces, got "${formatted}" (meta.noSpaces=${meta.noSpaces})`,
        });
      }
    }

    if (chain.checkGermanAgreement || chain.lang === 'de') {
      for (const issue of checkGermanSentenceAgreement(formatted)) {
        anomalies.push({
          type: 'MULTILINGUAL_GERMAN_AGREEMENT',
          chain: chain.id,
          tokens: [...built],
          offendingTile: formatted,
          contextLabel: chain.lang,
          ruleTrace: null,
          boards: [chain.board],
          categories: [chain.category],
          message: issue,
        });
      }
    }

    if (chain.translateTo) {
      const tr = translateTokens(tokenObjs, chain.translateTo);
      if (tr.hasUntranslated) {
        anomalies.push({
          type: 'MULTILINGUAL_TRANSLATION_REGRESSION',
          chain: chain.id,
          tokens: [...built],
          offendingTile: tr.translatedSentence,
          contextLabel: `${chain.lang}->${chain.translateTo}`,
          ruleTrace: null,
          boards: [chain.board],
          categories: [chain.category],
          message: `[${chain.lang}→${chain.translateTo}] Unexpected untranslated token(s) in "${tr.translatedSentence}"`,
        });
      }
      if (chain.expectedTranslation && tr.translatedSentence !== chain.expectedTranslation) {
        anomalies.push({
          type: 'MULTILINGUAL_TRANSLATION_REGRESSION',
          chain: chain.id,
          tokens: [...built],
          offendingTile: tr.translatedSentence,
          contextLabel: `${chain.lang}->${chain.translateTo}`,
          ruleTrace: null,
          boards: [chain.board],
          categories: [chain.category],
          message: `[${chain.lang}→${chain.translateTo}] Expected translation "${chain.expectedTranslation}", got "${tr.translatedSentence}"`,
        });
      }
      for (const forbidden of (chain.forbidInTranslation || [])) {
        if (tr.translatedSentence.includes(forbidden)) {
          anomalies.push({
            type: 'MULTILINGUAL_TRANSLATION_REGRESSION',
            chain: chain.id,
            tokens: [...built],
            offendingTile: forbidden,
            contextLabel: `${chain.lang}->${chain.translateTo}`,
            ruleTrace: null,
            boards: [chain.board],
            categories: [chain.category],
            message: `[${chain.lang}→${chain.translateTo}] Forbidden token "${forbidden}" found in "${tr.translatedSentence}"`,
          });
        }
      }
    }
  }

  for (const code of supportedCodes) {
    if (
      !coveredLangs.has(code) ||
      !familyLangs.has(code) ||
      !clinicalLangs.has(code) ||
      !answerStarterLangs.has(code) ||
      !topicLangs.has(code)
    ) {
      anomalies.push({
        type: 'MULTILINGUAL_COVERAGE_GAP',
        chain: `lang:${code}`,
        tokens: [],
        offendingTile: code,
        contextLabel: code,
        ruleTrace: null,
        boards: [],
        categories: ['multilingual'],
        message: `Language "${code}" missing required family+clinical+answer-starter+topic chain coverage (covered=${coveredLangs.has(code)}, family=${familyLangs.has(code)}, clinical=${clinicalLangs.has(code)}, answerStarter=${answerStarterLangs.has(code)}, topic=${topicLangs.has(code)})`,
      });
    }
  }

  return {
    languagesChecked: supportedCodes.length,
    coveredLanguages: [...coveredLangs],
    totalChains: chains.length,
    anomalies,
  };
}

export const ENGLISH_AUDIT_BOARDS = [
  'starters',
  'statements',
  'questions',
  'momma',
  'urgent',
  'people',
  'tv',
  'replies',
  ...TOPIC_BOARD_IDS,
];

export const DECLARATIVE_SUBJECT_AUX_PAIRS = [
  // Subject + Copula (present & past)
  ['You', 'are'], ['We', 'are'], ['They', 'are'],
  ['I', 'am'], ['He', 'is'], ['She', 'is'], ['It', 'is'],
  ['That', 'is'], ['This', 'is'], ['There', 'is'], ['There', 'are'],
  ['I', 'was'], ['You', 'were'], ['We', 'were'], ['They', 'were'],
  ['He', 'was'], ['She', 'was'], ['It', 'was'], ['This', 'was'],
  ['Dad', 'is'], ['Mom', 'is'], ['Dad', 'was'],
  ['The', 'doctor', 'is'], ['The', 'nurse', 'is'], ['The', 'therapist', 'is'],
  ['The', 'results', 'are'], ['My', 'glasses', 'are'],
  // Subject + Modal
  ['I', 'can'], ['You', 'can'], ['We', 'can'], ['They', 'can'], ['He', 'can'], ['She', 'can'], ['It', 'can'],
  ['I', 'could'], ['You', 'could'], ['We', 'could'], ['They', 'could'], ['He', 'could'], ['She', 'could'], ['It', 'could'],
  ['I', 'will'], ['You', 'will'], ['We', 'will'], ['They', 'will'], ['He', 'will'], ['She', 'will'], ['It', 'will'],
  ['I', 'would'], ['You', 'would'], ['We', 'would'], ['They', 'would'], ['He', 'would'], ['She', 'would'], ['It', 'would'],
  ['I', 'should'], ['You', 'should'], ['We', 'should'], ['They', 'should'], ['He', 'should'], ['She', 'should'], ['It', 'should'],
  ['Dad', 'can'], ['The', 'doctor', 'will'], ['The', 'nurse', 'should'],
  // Subject + have / has / had
  ['I', 'have'], ['You', 'have'], ['We', 'have'], ['They', 'have'], ['He', 'has'], ['She', 'has'], ['It', 'has'],
  ['I', 'had'], ['You', 'had'], ['We', 'had'], ['They', 'had'], ['He', 'had'], ['She', 'had'], ['It', 'had'],
  // Subject + do / does / did
  ['I', 'do'], ['You', 'do'], ['We', 'do'], ['They', 'do'], ['He', 'does'], ['She', 'does'], ['It', 'does'],
  ['I', 'did'], ['You', 'did'], ['We', 'did'], ['They', 'did'], ['He', 'did'], ['She', 'did'], ['It', 'did'],
  ['The', 'medicine', 'does'],
];

export const INTERROGATIVE_WH_TRIPLETS = [
  ['When', 'will', 'I'],
  ['When', 'will', 'the'],
  ['When', 'will', 'the', 'doctor'],
  ['When', 'will', 'Dad'],
  ['When', 'is', 'the'],
  ['What', 'did', 'the'],
  ['What', 'did', 'the', 'doctor'],
  ['What', 'are', 'you'],
  ['What', 'are', 'we'],
  ['What', 'are', 'they'],
  ['What', 'is', 'that'],
  ['What', 'is', 'this'],
  ['What', 'time', 'is', 'it'],
  ['What', 'time', 'will'],
  ['Where', 'is', 'my'],
  ['Where', 'is', 'that'],
  ['Where', 'are', 'you'],
  ['Where', 'are', 'my'],
  ['Who', 'is', 'that'],
  ['Who', 'is', 'coming'],
  ['How', 'is', 'that'],
  ['How', 'long', 'is'],
  ['Why', 'is', 'that'],
  ['Why', 'are', 'you'],
  ['Why', 'did', 'you'],
  ['Can', 'you', 'help', 'me'],
  ['Can', 'you', 'call'],
  ['Can', 'I', 'have'],
  ['Did', 'the', 'doctor'],
  ['Have', 'you', 'called'],
];

export const OBJECT_PRONOUN_CHAINS = [
  ['I', 'want', 'to', 'tell', 'you'],
  ['Can', 'you', 'help', 'me'],
  ['Please', 'call', 'Dad'],
  ['Please', 'tell', 'Dad'],
  ['Please', 'ask', 'him'],
  ['Please', 'ask', 'her'],
  ['Please', 'tell', 'them'],
  ['Please', 'tell', 'us'],
  ['Come', 'with', 'me'],
  ['Wait', 'for', 'us'],
  ['Talk', 'to', 'you'],
  ['I', 'love', 'you'],
  ['I', 'miss', 'you'],
  ['I', 'want', 'to', 'see', 'them'],
  ['Thank', 'you'],
  ['I', 'need', 'you'],
  ['Check on', 'Dad'],
];

export const TARGET_ADULT_CHAINS = [
  { steps: ['You', 'are', 'going to', 'be', 'okay'], expected: 'You are going to be okay', board: 'starters' },
  { steps: ['You', 'are', 'the best', 'thank you'], expected: 'You are the best thank you', board: 'starters' },
  { steps: ['I', 'want', 'to', 'call', 'Dad', 'tonight'], expected: 'I want to call Dad tonight', board: 'statements' },
  { steps: ['When', 'will', 'I', 'go home', 'from here'], expected: 'When will I go home from here?', board: 'questions' },
  { steps: ['When', 'will', 'the', 'doctor', 'come back'], expected: 'When will the doctor come back?', board: 'questions' },
  { steps: ['Can', 'you', 'help', 'me', 'sit up', 'please'], expected: 'Can you help me sit up please?', board: 'questions' },
  { steps: ['We', 'are', 'waiting', 'for', 'the doctor'], expected: 'We are waiting for the doctor', board: 'statements' },
  { steps: ['Please', 'tell', 'Dad', 'I', 'love him'], expected: 'Please tell Dad I love him', board: 'statements' },
  { steps: ['Check on', 'Dad', 'tonight', 'please'], expected: 'Check on Dad tonight please', board: 'momma' },
  { steps: ['What', 'did', 'the', 'doctor', 'say'], expected: 'What did the doctor say?', board: 'questions' },
  { steps: ['She', 'is', 'coming', 'back', 'soon'], expected: 'She is coming back soon', board: 'statements' },
  { steps: ['I', 'want', 'to', 'tell', 'you', 'something'], expected: 'I want to tell you something', board: 'statements' },
  { steps: ['How', 'is', 'your', 'dad', 'doing'], expected: 'How is your dad doing?', board: 'starters' },
  { steps: ['How', 'are', 'you', 'doing', 'today'], expected: 'How are you doing today?', board: 'questions' },
  { steps: ['Are', 'my', 'glasses', 'here'], expected: 'Are my glasses here?', board: 'starters' },
  { steps: ['Are', 'you', 'coming', 'back', 'tomorrow'], expected: 'Are you coming back tomorrow?', board: 'questions' },
  { steps: ['Is', 'your', 'family', 'okay'], expected: 'Is your family okay?', board: 'starters' },
  { steps: ['Do', 'you', 'know', 'when', 'the doctor'], expected: 'Do you know when the doctor', board: 'starters' },
  { steps: ['Not', 'right', 'now'], expected: 'Not right now', board: 'replies' },
  { steps: ['Not', 'right now', 'maybe', 'later'], expected: 'Not right now maybe later', board: 'replies' },
  { steps: ['Maybe', 'later'], expected: 'Maybe later', board: 'replies' },
  { steps: ['What', 'are', 'our', 'options'], expected: 'What are our options?', board: 'questions' },
  { steps: ['Which', 'one'], expected: 'Which one?', board: 'questions' },
  { steps: ['Which', 'game', 'should', 'we', 'play'], expected: 'Which game should we play?', board: 'questions' },
  { steps: ['That', 'sounds', 'good'], expected: 'That sounds good', board: 'statements' },
  { steps: ['That sounds', 'good'], expected: 'That sounds good', board: 'replies' },
  { steps: ['That sounds', 'nice'], expected: 'That sounds nice', board: 'replies' },
  { steps: ['I', 'would', 'like to', 'call', 'Dad'], expected: 'I would like to call Dad', board: 'statements' },
];

// Conversational answer-starter flows that must stay rule-backed (never fallback-only).
export const ANSWER_STARTER_FLOWS = [
  { id: 'not_right_now', steps: ['Not', 'right', 'now'], expected: 'Not right now', board: 'replies' },
  { id: 'maybe_later', steps: ['Maybe', 'later'], expected: 'Maybe later', board: 'replies' },
  { id: 'what_are_our_options', steps: ['What', 'are', 'our', 'options'], expected: 'What are our options?', board: 'questions' },
  { id: 'which_game_should_we_play', steps: ['Which', 'game', 'should', 'we', 'play'], expected: 'Which game should we play?', board: 'questions' },
  { id: 'that_sounds_good', steps: ['That sounds', 'good'], expected: 'That sounds good', board: 'replies' },
  { id: 'that_sounds_nice', steps: ['That sounds', 'nice'], expected: 'That sounds nice', board: 'replies' },
];

// Brand-new custom nouns. None of these strings may appear as PREDICTION_RULES keys;
// 4–5 token chains must be inherited from noun:sport / noun:food grammar slots.
export const MATRIX_GENERALIZATION_CHAINS = [
  {
    id: 'custom_noun_sport',
    board: 'sports',
    semanticClass: 'sport',
    entry: { text: 'sepak takraw', pos: 'noun', semanticClass: 'sport', number: 'sg' },
    steps: ['sepak takraw', 'is', 'on', 'TV', 'tonight'],
  },
  {
    id: 'custom_noun_food',
    board: 'food',
    semanticClass: 'food',
    entry: { text: 'arepas', pos: 'noun', semanticClass: 'food', number: 'pl' },
    steps: ['arepas', 'are', 'ready', 'for dinner', 'please'],
  },
];

const AUX_WORDS = new Set([
  'are', 'is', 'am', 'was', 'were',
  'can', 'could', 'will', 'would', 'should', 'must', 'may', 'might',
  'do', 'does', 'did',
  'have', 'has', 'had',
]);

const DECL_SUBJECT_WORDS = new Set([
  'i', 'you', 'we', 'they', 'he', 'she', 'it', 'that', 'this', 'there',
  'doctor', 'nurse', 'therapist', 'medicine', 'results', 'glasses', 'family', 'game', 'food',
  ...DEFAULT_PEOPLE.map(p => p.toLowerCase()),
]);

const INVERTED_QUESTION_LEAK_TILES = new Set([
  'you', 'we', 'they', 'i', 'he', 'she', 'the',
  'you okay', 'you coming', 'you staying', 'you leaving',
  'we ready', 'we leaving', 'they coming', 'they okay',
  'my glasses here', 'there visitors', 'the doctor here', 'the nurse coming',
  'you get nurse', 'you help me', 'you know',
]);

const OBJECT_PRONOUN_PREV = new Set([
  'tell', 'call', 'help', 'see', 'ask', 'thank', 'love', 'miss',
  'with', 'for', 'to',
]);

const OBJECT_PRONOUN_WORDS = new Set(['you', 'me', 'him', 'her', 'them', 'us']);

const BARE_SUBJECT_STARTER_VERBS = new Set([
  'are', 'is', 'am', 'was', 'were',
  'can', 'could', 'will', 'would', 'should',
  'did', 'does', 'need to', 'have to',
]);

const PREPOSITIONS = new Set(['to', 'for', 'with', 'in', 'on', 'about', 'at', 'from', 'of', 'by', 'into']);
const ARTICLES_POSSESSIVES = new Set(['the', 'a', 'an', 'my', 'your', 'our', 'his', 'her', 'their']);
const WH_WORDS = new Set(['when', 'what', 'where', 'who', 'why', 'how']);
const INTERROGATIVE_OPENERS = new Set([...WH_WORDS, 'which', 'whose']);
const INCOMPLETE_CLAUSE_TAIL = new Set([
  ...ARTICLES_POSSESSIVES,
  ...PREPOSITIONS,
  ...AUX_WORDS,
  ...WH_WORDS,
  'and', 'but', 'or', 'if', 'because',
  'going', 'supposed', 'trying', 'want', 'need', 'feel',
  'tell', 'ask', 'check', 'give', 'bring', 'hand', 'show',
  'adjust', 'get', 'see',
]);

const DO_MODAL_OR_HAVE_AUX = new Set([
  'will', 'can', 'could', 'would', 'should', 'must', 'may', 'might',
  'do', 'did', 'does', 'have', 'has', 'had',
]);

const DEMONSTRATIVES = new Set(['this', 'that', 'these', 'those']);

export function tracePredictionRule(tokens, options = {}) {
  const cleanTokens = (Array.isArray(tokens) ? tokens : [])
    .map(t => String(t || '').trim())
    .filter(Boolean);
  const words = cleanTokens.join(' ').split(/\s+/).filter(Boolean);
  const contextLabel = getPredictionContextLabel(cleanTokens, options);
  const preds = getPredictions(cleanTokens, options);
  const sources = {};
  for (const p of preds) {
    sources[p.source] = (sources[p.source] || 0) + 1;
  }
  const normalizedCtx = normalizeKey(contextLabel);
  const hasExplicitRule = Boolean(normalizedCtx && Array.isArray(PREDICTION_RULES[normalizedCtx]));
  const primaryLayer = preds.length > 0 ? preds[0].source : 'empty';
  return {
    contextLabel,
    matchedKey: hasExplicitRule ? normalizedCtx : null,
    primaryLayer,
    sourceCounts: sources,
    optionCount: preds.length,
  };
}

function getAllBoardStarters() {
  const out = [];
  const seen = new Set();
  for (const boardId of ENGLISH_AUDIT_BOARDS) {
    const board = CATEGORY_BOARDS[boardId];
    if (!board || !Array.isArray(board.items)) continue;
    for (const item of board.items) {
      const key = normalizeKey(item.text);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        board: boardId,
        boardLabel: board.label,
        text: item.text,
        role: item.role || 'starter',
        instantSpeak: Boolean(item.instantSpeak),
      });
    }
  }
  return out;
}

export function generateAuditChains(options = {}) {
  const maxDepth = Number.isInteger(options.maxDepth) ? options.maxDepth : 5;
  const starters = getAllBoardStarters();

  const states = new Map();
  const chains = [];
  const chainKeys = new Set();

  const recordState = (tokens, meta) => {
    const stateKey = tokens.map(normalizeKey).join('|');
    if (states.has(stateKey)) {
      const existing = states.get(stateKey);
      if (!existing.categories.includes(meta.category)) {
        existing.categories.push(meta.category);
      }
      if (!existing.boards.includes(meta.board)) {
        existing.boards.push(meta.board);
      }
      return existing;
    }
    const preds = getPredictions(tokens, options);
    const ruleTrace = tracePredictionRule(tokens, options);
    const entry = {
      tokens: [...tokens],
      formatted: formatSentence(tokens, options),
      depth: tokens.length,
      boards: [meta.board],
      categories: [meta.category],
      contextLabel: ruleTrace.contextLabel,
      ruleTrace,
      predictions: preds.map(p => ({ text: p.text, source: p.source, role: p.role })),
    };
    states.set(stateKey, entry);
    return entry;
  };

  const recordChain = (tokens, meta) => {
    const key = `${meta.category}:${tokens.map(normalizeKey).join('|')}`;
    if (chainKeys.has(key)) return;
    chainKeys.add(key);
    chains.push({
      id: `chain_${chains.length + 1}`,
      category: meta.category,
      board: meta.board,
      tokens: [...tokens],
      formatted: formatSentence(tokens, options),
      wordCount: tokens.join(' ').trim().split(/\s+/).filter(Boolean).length,
      contextLabel: getPredictionContextLabel(tokens, options),
    });
  };

  const walkFromSeed = (seedTokens, meta, targetDepth, firstBranch = 3, nextBranch = 2) => {
    const walk = (tokens, depth) => {
      const state = recordState(tokens, meta);
      const wordCount = tokens.join(' ').trim().split(/\s+/).filter(Boolean).length;
      if (depth >= targetDepth || wordCount >= 5) {
        recordChain(tokens, meta);
        return;
      }
      const branch = depth === seedTokens.length ? firstBranch : nextBranch;
      const candidates = state.predictions.filter(p => p.source !== 'fallback').slice(0, branch);
      if (candidates.length === 0) {
        recordChain(tokens, meta);
        return;
      }
      for (const cand of candidates) {
        walk([...tokens, cand.text], depth + 1);
      }
    };
    walk(seedTokens, seedTokens.length);
  };

  // 1. All starters from all 14 v1.2 boards walked to depth 4-5
  for (const s of starters) {
    const targetDepth = s.instantSpeak ? 4 : maxDepth;
    walkFromSeed([s.text], { board: s.board, category: 'board_starter' }, targetDepth, 3, 2);
  }

  // 2. All declarative Subject + aux/copula/modal/have/do pairs
  for (const seed of DECLARATIVE_SUBJECT_AUX_PAIRS) {
    walkFromSeed(seed, { board: 'statements', category: 'declarative_subj_aux' }, Math.max(seed.length + 2, 4), 2, 1);
  }

  // 3. All interrogative WH + aux + subject triples
  for (const seed of INTERROGATIVE_WH_TRIPLETS) {
    walkFromSeed(seed, { board: 'questions', category: 'interrogative_wh' }, Math.max(seed.length + 2, 4), 2, 1);
  }

  // 4. All object-pronoun chains
  for (const seed of OBJECT_PRONOUN_CHAINS) {
    walkFromSeed(seed, { board: 'statements', category: 'object_pronoun' }, Math.max(seed.length + 1, 4), 2, 1);
  }

  // 5. All target adult 4-to-5 word chains
  for (const target of TARGET_ADULT_CHAINS) {
    recordChain(target.steps, { board: target.board, category: 'target_adult' });
    for (let i = 1; i <= target.steps.length; i++) {
      recordState(target.steps.slice(0, i), { board: target.board, category: 'target_adult' });
    }
  }

  // 6. Semantic-Grammar Matrix generalization for unseen noun:sport / noun:food words
  for (const spec of MATRIX_GENERALIZATION_CHAINS) {
    const vocab = [spec.entry];
    const meta = { board: spec.board, category: 'matrix_generalization' };
    recordChain(spec.steps, meta);
    for (let i = 1; i <= spec.steps.length; i++) {
      const tokens = spec.steps.slice(0, i);
      const stateKey = `matrix:${spec.id}:${tokens.map(normalizeKey).join('|')}`;
      if (states.has(stateKey)) continue;
      const matrixOptions = { ...options, vocab };
      const preds = getPredictions(tokens, matrixOptions);
      const ruleTrace = tracePredictionRule(tokens, matrixOptions);
      states.set(stateKey, {
        tokens: [...tokens],
        formatted: formatSentence(tokens, options),
        depth: tokens.length,
        boards: [spec.board],
        categories: ['matrix_generalization'],
        contextLabel: ruleTrace.contextLabel,
        ruleTrace,
        predictions: preds.map(p => ({ text: p.text, source: p.source, role: p.role })),
      });
    }
  }

  const allStates = [...states.values()];
  return {
    generatedAt: new Date().toISOString(),
    boards: ENGLISH_AUDIT_BOARDS.map(id => ({
      id,
      label: CATEGORY_BOARDS[id].label,
      starterCount: CATEGORY_BOARDS[id].items.length,
    })),
    stats: {
      uniqueStarters: starters.length,
      totalChains: chains.length,
      totalStates: allStates.length,
      byCategory: chains.reduce((acc, c) => {
        acc[c.category] = (acc[c.category] || 0) + 1;
        return acc;
      }, {}),
    },
    chains,
    states: allStates,
  };
}

const PHRASAL_COMPLETE_BIGRAMS = new Set([
  'come by', 'stop by', 'drop by', 'pass by', 'go by',
]);

function isPrematureQuestion(tokens, formatted) {
  if (!formatted || !formatted.endsWith('?')) return null;
  const words = tokens.join(' ').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const lastWord = words[words.length - 1];
  const prevWord = words.length >= 2 ? words[words.length - 2] : '';

  if (AUX_WORDS.has(lastWord)) return `ends in auxiliary "${lastWord}"`;
  if (ARTICLES_POSSESSIVES.has(lastWord)) return `ends in article/possessive "${lastWord}"`;
  if (PREPOSITIONS.has(lastWord) && !PHRASAL_COMPLETE_BIGRAMS.has(`${prevWord} ${lastWord}`)) {
    return `ends in preposition "${lastWord}"`;
  }
  if (WH_WORDS.has(lastWord)) return `ends in WH word "${lastWord}"`;

  if (
    WH_WORDS.has(words[0]) &&
    DO_MODAL_OR_HAVE_AUX.has(prevWord) &&
    DECL_SUBJECT_WORDS.has(lastWord) &&
    !DEMONSTRATIVES.has(lastWord)
  ) {
    return `incomplete WH+aux+subject "${words.slice(-3).join(' ')}"`;
  }
  return null;
}

export function auditChainAnomalies(auditResult, options = {}) {
  const anomalies = [];
  const seenAnomalyKey = new Set();

  const pushAnomaly = (item) => {
    const key = `${item.type}:${item.chain}:${item.offendingTile || ''}`;
    if (seenAnomalyKey.has(key)) return;
    seenAnomalyKey.add(key);
    anomalies.push(item);
  };

  for (const state of auditResult.states) {
    const { tokens, formatted, depth, predictions, contextLabel, ruleTrace, boards, categories } = state;
    const chainLabel = tokens.join(' -> ');
    const words = tokens.join(' ').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const lastWord = words[words.length - 1] || '';
    const prevWord = words.length >= 2 ? words[words.length - 2] : '';

    // 8. < 6 valid next options
    if (predictions.length < 6) {
      pushAnomaly({
        type: 'TOO_FEW_OPTIONS',
        chain: chainLabel,
        tokens,
        offendingTile: null,
        contextLabel,
        ruleTrace,
        boards,
        categories,
        message: `Expected >= 6 valid next options, got ${predictions.length}`,
      });
    }

    // 4. Premature generic NATURAL_ENDINGS blockage on incomplete clauses at depth 1-4
    const nonFallbackCount = predictions.filter(p => p.source !== 'fallback').length;
    const firstFallbackIdx = predictions.findIndex(p => p.source === 'fallback');
    if (
      depth <= 4 &&
      INCOMPLETE_CLAUSE_TAIL.has(lastWord) &&
      (nonFallbackCount === 0 || (firstFallbackIdx !== -1 && firstFallbackIdx < 12))
    ) {
      pushAnomaly({
        type: 'PREMATURE_NATURAL_ENDINGS_BLOCKAGE',
        chain: chainLabel,
        tokens,
        offendingTile: firstFallbackIdx >= 0 ? predictions[firstFallbackIdx].text : null,
        contextLabel,
        ruleTrace,
        boards,
        categories,
        message: `Incomplete clause ending in "${lastWord}" hit NATURAL_ENDINGS at slot ${firstFallbackIdx} (${nonFallbackCount} non-fallback options)`,
      });
    }

    // 5. Premature '?' on incomplete clauses
    const prematureReason = isPrematureQuestion(tokens, formatted);
    if (prematureReason) {
      pushAnomaly({
        type: 'PREMATURE_QUESTION_MARK',
        chain: chainLabel,
        tokens,
        offendingTile: '?',
        contextLabel,
        ruleTrace,
        boards,
        categories,
        message: `Premature "?" on "${formatted}" (${prematureReason})`,
      });
    }

    // Check adjacent duplicates inside the already-built token sequence
    for (let i = 1; i < words.length; i++) {
      if (words[i] === words[i - 1]) {
        pushAnomaly({
          type: 'ADJACENT_DUPLICATE_WORD',
          chain: chainLabel,
          tokens,
          offendingTile: words[i],
          contextLabel,
          ruleTrace,
          boards,
          categories,
          message: `Adjacent duplicate word "${words[i - 1]} ${words[i]}" inside chain`,
        });
      }
    }

    const seenTileNorms = new Set();
    const firstWord = words[0] || '';
    const isWhNounAuxQuestion =
      (firstWord === 'which' || firstWord === 'what' || firstWord === 'whose')
      && words.length >= 3
      && AUX_WORDS.has(lastWord);
    const isDeclSubjAux = AUX_WORDS.has(lastWord) && DECL_SUBJECT_WORDS.has(prevWord) && !isWhNounAuxQuestion;
    const isObjPronoun = OBJECT_PRONOUN_WORDS.has(lastWord) && OBJECT_PRONOUN_PREV.has(prevWord);

    for (const pred of predictions) {
      const label = String(pred.text || '').trim();
      // 7. Empty labels
      if (!label) {
        pushAnomaly({
          type: 'EMPTY_LABEL',
          chain: chainLabel,
          tokens,
          offendingTile: pred.text,
          contextLabel,
          ruleTrace,
          boards,
          categories,
          message: 'Offered prediction has empty label',
        });
        continue;
      }

      const norm = normalizeKey(label);
      // 6. Duplicate tiles
      if (seenTileNorms.has(norm)) {
        pushAnomaly({
          type: 'DUPLICATE_TILE',
          chain: chainLabel,
          tokens,
          offendingTile: label,
          contextLabel,
          ruleTrace,
          boards,
          categories,
          message: `Duplicate tile "${label}" offered`,
        });
      }
      seenTileNorms.add(norm);

      // 2. Adjacent duplicate words between chain tail and candidate tile
      const firstCandWord = norm.split(/\s+/)[0] || '';
      if (lastWord && firstCandWord === lastWord) {
        pushAnomaly({
          type: 'ADJACENT_DUPLICATE_WORD',
          chain: chainLabel,
          tokens,
          offendingTile: label,
          contextLabel,
          ruleTrace,
          boards,
          categories,
          message: `Adjacent duplicate word "${lastWord} ${firstCandWord}" via tile "${label}"`,
        });
      }

      // 1. Subject/question-inversion stutter after declarative Subject + aux
      if (isDeclSubjAux) {
        const isItHaveValid = (lastWord === 'have' || lastWord === 'has' || lastWord === 'had') && norm === 'it';
        const isLeak =
          INVERTED_QUESTION_LEAK_TILES.has(norm) ||
          (!isItHaveValid && norm === 'it' && (lastWord === 'are' || lastWord === 'is' || lastWord === 'am' || lastWord === 'was' || lastWord === 'were'));
        if (isLeak) {
          pushAnomaly({
            type: 'SUBJECT_QUESTION_INVERSION_STUTTER',
            chain: chainLabel,
            tokens,
            offendingTile: label,
            contextLabel,
            ruleTrace,
            boards,
            categories,
            message: `Declarative "${prevWord} ${lastWord}" leaked inverted/stutter tile "${label}"`,
          });
        }
      }

      // 3. Object-pronoun falling back to subject-starter verb
      if (isObjPronoun && BARE_SUBJECT_STARTER_VERBS.has(norm)) {
        pushAnomaly({
          type: 'OBJECT_PRONOUN_SUBJECT_FALLBACK',
          chain: chainLabel,
          tokens,
          offendingTile: label,
          contextLabel,
          ruleTrace,
          boards,
          categories,
          message: `Object pronoun "${prevWord} ${lastWord}" leaked subject-starter verb "${label}"`,
        });
      }
    }
  }

  // 9. Verify every target adult 4-to-5 word chain is clickable step-by-step
  for (const target of TARGET_ADULT_CHAINS) {
    const built = [target.steps[0]];
    for (let i = 1; i < target.steps.length; i++) {
      const nextStep = target.steps[i];
      const preds = getPredictions(built, options);
      const found = preds.find(p => normalizeKey(p.text) === normalizeKey(nextStep));
      if (!found) {
        pushAnomaly({
          type: 'BROKEN_TARGET_CHAIN',
          chain: target.steps.join(' -> '),
          tokens: [...built],
          offendingTile: nextStep,
          contextLabel: getPredictionContextLabel(built, options),
          ruleTrace: tracePredictionRule(built, options),
          boards: [target.board],
          categories: ['target_adult'],
          message: `Target chain missing tile "${nextStep}" after "${built.join(' ')}"`,
        });
        break;
      }
      built.push(nextStep);
    }
    const formatted = formatSentence(target.steps, options);
    if (formatted !== target.expected) {
      pushAnomaly({
        type: 'BROKEN_TARGET_CHAIN',
        chain: target.steps.join(' -> '),
        tokens: [...target.steps],
        offendingTile: formatted,
        contextLabel: getPredictionContextLabel(target.steps, options),
        ruleTrace: tracePredictionRule(target.steps, options),
        boards: [target.board],
        categories: ['target_adult'],
        message: `Expected formatted "${target.expected}", got "${formatted}"`,
      });
    }
  }

  // 10. Answer-starter flows must be present and never fallback-only
  for (const flow of ANSWER_STARTER_FLOWS) {
    const built = [flow.steps[0]];
    for (let i = 1; i < flow.steps.length; i++) {
      const nextStep = flow.steps[i];
      const preds = getPredictions(built, options);
      const found = preds.find(p => normalizeKey(p.text) === normalizeKey(nextStep));
      if (!found) {
        pushAnomaly({
          type: 'BROKEN_ANSWER_STARTER',
          chain: flow.steps.join(' -> '),
          tokens: [...built],
          offendingTile: nextStep,
          contextLabel: getPredictionContextLabel(built, options),
          ruleTrace: tracePredictionRule(built, options),
          boards: [flow.board],
          categories: ['answer_starter'],
          message: `Answer-starter flow missing tile "${nextStep}" after "${built.join(' ')}"`,
        });
        break;
      }
      if (found.source === 'fallback') {
        pushAnomaly({
          type: 'FALLBACK_ONLY_BREAK',
          chain: flow.steps.join(' -> '),
          tokens: [...built],
          offendingTile: nextStep,
          contextLabel: getPredictionContextLabel(built, options),
          ruleTrace: tracePredictionRule(built, options),
          boards: [flow.board],
          categories: ['answer_starter'],
          message: `Answer-starter step "${nextStep}" after "${built.join(' ')}" is fallback-only`,
        });
        break;
      }
      built.push(found.text);
    }
    const formatted = formatSentence(flow.steps, options);
    if (formatted !== flow.expected) {
      pushAnomaly({
        type: 'BROKEN_ANSWER_STARTER',
        chain: flow.steps.join(' -> '),
        tokens: [...flow.steps],
        offendingTile: formatted,
        contextLabel: getPredictionContextLabel(flow.steps, options),
        ruleTrace: tracePredictionRule(flow.steps, options),
        boards: [flow.board],
        categories: ['answer_starter'],
        message: `Expected formatted "${flow.expected}", got "${formatted}"`,
      });
    }
  }

  // 11. Unseen noun:sport / noun:food words inherit 4-5 token chains from the class, not a per-word rule
  for (const spec of MATRIX_GENERALIZATION_CHAINS) {
    const wordKey = normalizeKey(spec.entry.text);
    if (Array.isArray(PREDICTION_RULES[wordKey])) {
      pushAnomaly({
        type: 'MATRIX_HAND_CODED_RULE',
        chain: spec.steps.join(' -> '),
        tokens: spec.steps,
        offendingTile: spec.entry.text,
        contextLabel: spec.semanticClass,
        ruleTrace: null,
        boards: [spec.board],
        categories: ['matrix_generalization'],
        message: `Custom ${spec.semanticClass} noun "${spec.entry.text}" has a hand-coded PREDICTION_RULES entry`,
      });
    }
    if (spec.steps.length < 4 || spec.steps.length > 5) {
      pushAnomaly({
        type: 'MATRIX_DEPTH_GAP',
        chain: spec.steps.join(' -> '),
        tokens: spec.steps,
        offendingTile: String(spec.steps.length),
        contextLabel: spec.semanticClass,
        ruleTrace: null,
        boards: [spec.board],
        categories: ['matrix_generalization'],
        message: `Expected a 4-5 token chain for ${spec.semanticClass}, got ${spec.steps.length} tokens`,
      });
    }
    const vocab = [spec.entry];
    const built = [spec.steps[0]];
    for (let i = 1; i < spec.steps.length; i++) {
      const nextStep = spec.steps[i];
      const preds = getPredictions(built, { ...options, vocab });
      const found = preds.find(p => normalizeKey(p.text) === normalizeKey(nextStep));
      if (!found) {
        pushAnomaly({
          type: 'MATRIX_CHAIN_BROKEN',
          chain: spec.steps.join(' -> '),
          tokens: [...built],
          offendingTile: nextStep,
          contextLabel: spec.semanticClass,
          ruleTrace: tracePredictionRule(built, { ...options, vocab }),
          boards: [spec.board],
          categories: ['matrix_generalization'],
          message: `Custom ${spec.semanticClass} noun "${spec.entry.text}" did not offer "${nextStep}" after "${built.join(' ')}"`,
        });
        break;
      }
      if (i === 1 && found.source !== 'matrix_grammar') {
        pushAnomaly({
          type: 'MATRIX_NOT_GENERALIZED',
          chain: spec.steps.join(' -> '),
          tokens: [...built],
          offendingTile: nextStep,
          contextLabel: spec.semanticClass,
          ruleTrace: tracePredictionRule(built, { ...options, vocab }),
          boards: [spec.board],
          categories: ['matrix_generalization'],
          message: `Expected matrix_grammar lead after unseen ${spec.semanticClass} noun, got ${found.source} for "${nextStep}"`,
        });
      }
      if (found.source === 'fallback') {
        pushAnomaly({
          type: 'FALLBACK_ONLY_BREAK',
          chain: spec.steps.join(' -> '),
          tokens: [...built],
          offendingTile: nextStep,
          contextLabel: spec.semanticClass,
          ruleTrace: tracePredictionRule(built, { ...options, vocab }),
          boards: [spec.board],
          categories: ['matrix_generalization'],
          message: `Matrix chain step "${nextStep}" after "${built.join(' ')}" is fallback-only`,
        });
        break;
      }
      built.push(found.text);
    }
  }

  return anomalies;
}

// ── Step C: Real Headless Chromium Visual Chain Harness (Zero External Deps) ──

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
        close: () => new Promise(res => server.close(() => res())),
      });
    });
  });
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
    const onExit = (code, signal) => {
      clearTimeout(timer);
      reject(new Error(`Chromium exited early (code=${code}, signal=${signal}). stderr:\n${buffer}`));
    };
    proc.stderr.on('data', onData);
    proc.once('exit', onExit);
    proc.once('spawn', () => {
      // keep exit listener until match resolves
    });
    const origResolve = resolve;
    resolve = (val) => {
      proc.off('exit', onExit);
      origResolve(val);
    };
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
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'momma-voice-audit-'));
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
      const pageTarget = targets.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) {
        targetWsUrl = pageTarget.webSocketDebuggerUrl;
        break;
      }
      await new Promise(r => setTimeout(r, 100));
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

async function captureScreenshot(cdp, filePath) {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
}

async function waitForAppReady(cdp, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ready = await evalJson(cdp, `Boolean(document.querySelector('#tile-grid .word-tile') && document.querySelector('#category-tabs .tab-btn'))`);
    if (ready) return;
    await new Promise(r => setTimeout(r, 60));
  }
  throw new Error('Timed out waiting for Momma Voice UI to render tiles');
}

async function setLanguageSelect(cdp, langCode) {
  const switched = await evalJson(cdp, `(() => {
    const sel = document.getElementById('language-select');
    if (!sel) return false;
    const code = ${JSON.stringify(langCode)};
    const hasOpt = [...sel.options].some(o => o.value === code);
    if (!hasOpt) return false;
    if (sel.value !== code) {
      sel.value = code;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return sel.value === code;
  })()`);
  if (!switched) throw new Error(`Could not switch #language-select to "${langCode}"`);
  await evalJson(cdp, `new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
}

async function setSpeakLanguageSelect(cdp, speakLangCode) {
  const switched = await evalJson(cdp, `(() => {
    const sel = document.getElementById('speak-language-select');
    if (!sel) return false;
    const code = ${JSON.stringify(speakLangCode)};
    const hasOpt = [...sel.options].some(o => o.value === code);
    if (!hasOpt) return false;
    if (sel.value !== code) {
      sel.value = code;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return sel.value === code;
  })()`);
  if (!switched) throw new Error(`Could not switch #speak-language-select to "${speakLangCode}"`);
  await evalJson(cdp, `new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
}

async function clickBoardTab(cdp, boardId, langCode = 'en') {
  if (TOPIC_BOARD_IDS.includes(boardId)) {
    const opened = await openTopic(cdp, boardId);
    if (!opened) throw new Error(`Topic board "${boardId}" could not be opened for lang "${langCode}"`);
    return;
  }
  const localizedBoards = getLocalizedBoards(langCode);
  const boardLabel = localizedBoards[boardId]?.label || getUiStrings(langCode)?.tabs?.[boardId];
  if (!boardLabel) throw new Error(`Unknown board id "${boardId}" for language "${langCode}"`);
  const clicked = await evalJson(cdp, `(() => {
    const target = ${JSON.stringify(boardLabel.toLowerCase())};
    const tabs = [...document.querySelectorAll('#category-tabs .tab-btn')];
    const btn = tabs.find(b => b.textContent.trim().toLowerCase() === target);
    if (!btn) return false;
    btn.scrollIntoView({ block: 'nearest', inline: 'center' });
    btn.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`Tab button not found for board "${boardId}" (${boardLabel}) in lang "${langCode}"`);
}

let lastAuditTileClickAt = 0;
const TAP_GUARD_MS = 320;

async function waitForTapGuard(cdp) {
  const waitMs = TAP_GUARD_MS - (Date.now() - lastAuditTileClickAt);
  if (waitMs > 0) {
    await evalJson(cdp, `new Promise(r => setTimeout(r, ${waitMs}))`);
  }
}

async function clickTileWithPaging(cdp, label) {
  const normTarget = normalizeKey(label);
  const tryClickOnCurrentPage = async () => {
    await waitForTapGuard(cdp);
    const hit = await evalJson(cdp, `(() => {
      const target = ${JSON.stringify(normTarget)};
      const tiles = [...document.querySelectorAll('#tile-grid .word-tile')];
      const btn = tiles.find(el => (el.querySelector('.word-tile-label')?.textContent || '').trim().toLowerCase().replace(/\\s+/g, ' ') === target);
      if (!btn) return null;
      const rect = btn.getBoundingClientRect();
      btn.click();
      return { text: (btn.querySelector('.word-tile-label')?.textContent || '').trim(), width: rect.width, height: rect.height };
    })()`);
    if (hit) lastAuditTileClickAt = Date.now();
    return hit;
  };

  let hit = await tryClickOnCurrentPage();
  if (hit) return { ...hit, via: 'page1' };

  // Paginate forward through remaining pages of the current tab
  for (let p = 0; p < 6; p++) {
    const advanced = await evalJson(cdp, `(() => {
      const bar = document.getElementById('pagination-bar');
      const next = document.getElementById('btn-next-page');
      if (!bar || bar.hidden || !next || next.disabled) return false;
      next.click();
      return true;
    })()`);
    if (!advanced) break;
    hit = await tryClickOnCurrentPage();
    if (hit) return { ...hit, via: `page${p + 2}` };
  }
  return null;
}

async function clickTileAcrossApp(cdp, label, preferredBoardId, stepIndex, langCode = 'en') {
  if (stepIndex === 0) {
    await clickBoardTab(cdp, preferredBoardId, langCode);
    const hit = await clickTileWithPaging(cdp, label);
    if (hit) return { ...hit, via: `${preferredBoardId}:${hit.via}` };

    const boards = getLocalizedBoards(langCode);
    for (const boardId of ENGLISH_AUDIT_BOARDS) {
      if (boardId === preferredBoardId) continue;
      const board = boards[boardId];
      if (!board?.items?.some(it => normalizeKey(it.text) === normalizeKey(label))) continue;
      await clickBoardTab(cdp, boardId, langCode);
      const boardHit = await clickTileWithPaging(cdp, label);
      if (boardHit) return { ...boardHit, via: `tab:${boardId}:${boardHit.via}` };
    }
    return null;
  }

  // For predictive follow-up taps (stepIndex > 0), strictly stay inside Next Words
  // so missing predictions fail loudly instead of silently switching to a starter board.
  const hit = await clickTileWithPaging(cdp, label);
  if (hit) return { ...hit, via: `next:${hit.via}` };
  return null;
}

async function inspectCurrentDomState(cdp) {
  return evalJson(cdp, `(() => {
    const shell = document.querySelector('.app-shell');
    const grid = document.getElementById('tile-grid');
    const pagination = document.getElementById('pagination-bar');
    const modeBadge = document.getElementById('mode-badge');
    const sentenceContent = document.getElementById('sentence-content');
    const sentenceTranslation = document.getElementById('sentence-translation');
    const sentenceTranslationText = document.getElementById('sentence-translation-text');
    const sentenceUntranslatedNote = document.getElementById('sentence-untranslated-note');
    const activeTabBtn = document.querySelector('#category-tabs .tab-btn.is-active');
    const pageIndicator = document.getElementById('page-indicator');

    const innerW = window.innerWidth;
    const innerH = window.innerHeight;
    const overflowX = Math.max(
      0,
      document.documentElement.scrollWidth - innerW,
      shell ? shell.scrollWidth - shell.clientWidth : 0
    );

    const gridRect = grid ? grid.getBoundingClientRect() : null;
    const tiles = [
      ...document.querySelectorAll('#tile-grid .word-tile'),
      ...document.querySelectorAll('#tile-grid .topic-card'),
    ];
    let clippedBottom = 0;
    const clippedDetails = [];

    const overflowYOf = (el) => (el ? getComputedStyle(el).overflowY : '');
    const canRevealBelow = (el, overflowPx) => {
      if (overflowPx <= 1.5) return true;
      const er = el.getBoundingClientRect();
      let node = el.parentElement;
      while (node && node !== document.documentElement) {
        const oy = overflowYOf(node);
        const nr = node.getBoundingClientRect();
        if ((oy === 'auto' || oy === 'scroll') && node.scrollHeight > node.clientHeight + 1.5 && nr.top < innerH) {
          const room = node.scrollHeight - node.scrollTop - node.clientHeight;
          const portBottom = Math.min(nr.bottom, innerH);
          if (er.bottom - portBottom <= room + 1.5) return true;
        }
        if ((oy === 'hidden' || oy === 'clip') && er.bottom - nr.bottom > 1.5 && er.top < nr.bottom - 1) {
          return false;
        }
        node = node.parentElement;
      }
      return false;
    };

    if (shell && shell.scrollHeight - innerH > 1.5 && !canRevealBelow(shell, shell.scrollHeight - innerH)) {
      clippedBottom += 1;
      clippedDetails.push({ target: '.app-shell', delta: Number((shell.scrollHeight - innerH).toFixed(2)) });
    }
    if (pagination && !pagination.hidden) {
      const pRect = pagination.getBoundingClientRect();
      const pageOverflow = pRect.bottom - innerH;
      if (pageOverflow > 1.5 && !canRevealBelow(pagination, pageOverflow)) {
        clippedBottom += 1;
        clippedDetails.push({ target: '#pagination-bar', delta: Number(pageOverflow.toFixed(2)) });
      }
    }

    const midWordBreaks = [];
    const offeredTiles = [];
    let topicInnerClipped = 0;
    let emptyLabels = 0;
    const seenNorms = new Map();
    const duplicateTiles = [];

    for (const tile of tiles) {
      const rect = tile.getBoundingClientRect();
      const labelEl = tile.querySelector('.word-tile-label, .topic-card-title');
      const text = (labelEl?.textContent || tile.getAttribute('aria-label') || '').trim();
      const role = tile.dataset.role || tile.dataset.topic || 'next';
      offeredTiles.push({ text, role });

      if (!text) {
        emptyLabels += 1;
      } else {
        const norm = text.toLowerCase().replace(/\\s+/g, ' ');
        seenNorms.set(norm, (seenNorms.get(norm) || 0) + 1);
      }

      const belowGrid = gridRect ? rect.bottom - gridRect.bottom : 0;
      const belowViewport = rect.bottom - innerH;
      const worstBelow = Math.max(belowGrid, belowViewport);
      if (worstBelow > 1.5 && !canRevealBelow(tile, worstBelow)) {
        clippedBottom += 1;
        clippedDetails.push({ target: text || 'tile', delta: Number(worstBelow.toFixed(2)) });
      }
      if (tile.classList.contains('topic-card')) {
        const innerX = tile.scrollWidth - tile.clientWidth;
        const innerY = tile.scrollHeight - tile.clientHeight;
        if (innerX > 2 || innerY > 2) {
          topicInnerClipped += 1;
          clippedDetails.push({
            target: (text || 'topic-card') + ':inner',
            delta: Number(Math.max(innerX, innerY).toFixed(2)),
          });
        }
      }

      if (labelEl && labelEl.firstChild && labelEl.firstChild.nodeType === Node.TEXT_NODE) {
        const node = labelEl.firstChild;
        const full = node.nodeValue || '';
        const wordRegex = /\\S+/g;
        let m;
        while ((m = wordRegex.exec(full)) !== null) {
          const range = document.createRange();
          range.setStart(node, m.index);
          range.setEnd(node, m.index + m[0].length);
          const rects = [...range.getClientRects()].filter(r => r.width > 0.5 && r.height > 0.5);
          const lines = new Set(rects.map(r => Math.round(r.top / 4)));
          if (lines.size > 1) {
            midWordBreaks.push({ tileText: text, word: m[0], lineCount: lines.size });
          }
        }
      }
    }

    for (const [norm, count] of seenNorms.entries()) {
      if (count > 1) duplicateTiles.push(norm);
    }

    const badgeStyle = modeBadge ? getComputedStyle(modeBadge) : null;
    const fsBtn = document.getElementById('btn-fullscreen');
    const toast = document.getElementById('toast');
    return {
      viewport: { width: innerW, height: innerH },
      theme: document.body.classList.contains('theme-night') ? 'night' : 'classic',
      docDir: document.documentElement.dir || '',
      docLang: document.documentElement.lang || '',
      boardView: grid?.dataset.view || '',
      fullscreenHidden: Boolean(fsBtn?.hidden),
      fullscreenPressed: fsBtn?.getAttribute('aria-pressed') || '',
      fullscreenActive: Boolean(fsBtn?.classList.contains('is-active')),
      fullscreenMode: fsBtn?.getAttribute('data-mode') || '',
      fullscreenIsTip: Boolean(fsBtn?.classList.contains('is-tip')),
      fullscreenAriaLabel: fsBtn?.getAttribute('aria-label') || '',
      fullscreenTitle: fsBtn?.title || '',
      fullscreenLabel: (document.getElementById('lbl-fullscreen')?.textContent || '').trim(),
      toastHidden: Boolean(!toast || toast.hidden),
      toastText: (toast?.textContent || '').trim(),
      tabIds: [...document.querySelectorAll('#category-tabs .tab-btn')].map(b => b.dataset.tabId || ''),
      sentence: (sentenceContent?.textContent || '').trim(),
      sentenceDir: sentenceContent?.getAttribute('dir') || '',
      sentenceLang: sentenceContent?.getAttribute('lang') || '',
      translationHidden: Boolean(!sentenceTranslation || sentenceTranslation.hidden),
      translationText: (sentenceTranslationText?.textContent || '').trim(),
      translationDir: sentenceTranslationText?.getAttribute('dir') || '',
      translationUntranslated: Boolean(sentenceUntranslatedNote && !sentenceUntranslatedNote.hidden),
      modeBadge: (modeBadge?.textContent || '').trim(),
      modeBadgeVisible: Boolean(badgeStyle && badgeStyle.display !== 'none' && badgeStyle.visibility !== 'hidden'),
      activeTab: (activeTabBtn?.textContent || '').trim(),
      pageInfo: pagination && !pagination.hidden ? (pageIndicator?.textContent || '').trim() : 'Page 1 / 1',
      overflowX: Number(overflowX.toFixed(2)),
      clippedBottom,
      topicInnerClipped,
      clippedDetails,
      midWordBreaks,
      emptyLabels,
      duplicateTiles,
      offeredTiles,
    };
  })()`);
}

function checkDomTileLinguisticLeaks(tokens, offeredTiles) {
  const leaks = [];
  const words = tokens.join(' ').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const lastWord = words[words.length - 1] || '';
  const prevWord = words.length >= 2 ? words[words.length - 2] : '';
  const isInterrogative = INTERROGATIVE_OPENERS.has(words[0]);
  const isDeclSubjAux = !isInterrogative && AUX_WORDS.has(lastWord) && DECL_SUBJECT_WORDS.has(prevWord);
  const isObjPronoun = OBJECT_PRONOUN_WORDS.has(lastWord) && OBJECT_PRONOUN_PREV.has(prevWord);

  for (const tile of offeredTiles) {
    const norm = normalizeKey(tile.text);
    const firstWord = norm.split(/\s+/)[0] || '';
    if (lastWord && firstWord === lastWord) {
      leaks.push(`Adjacent duplicate "${lastWord} ${firstWord}" via tile "${tile.text}"`);
    }
    if (isDeclSubjAux) {
      const isItHaveValid = (lastWord === 'have' || lastWord === 'has' || lastWord === 'had') && norm === 'it';
      if (
        INVERTED_QUESTION_LEAK_TILES.has(norm) ||
        (!isItHaveValid && norm === 'it' && (lastWord === 'are' || lastWord === 'is' || lastWord === 'am' || lastWord === 'was' || lastWord === 'were'))
      ) {
        leaks.push(`Declarative "${prevWord} ${lastWord}" leaked stutter/question tile "${tile.text}"`);
      }
    }
    if (isObjPronoun && BARE_SUBJECT_STARTER_VERBS.has(norm)) {
      leaks.push(`Object pronoun "${prevWord} ${lastWord}" leaked subject-starter verb "${tile.text}"`);
    }
  }
  return leaks;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function generateVisualReportHtml(report) {
  const diagnosticItems = [];
  for (const chain of report.chains) {
    for (const vp of report.viewports) {
      const run = chain.runs[vp.name];
      if (!run) continue;
      for (const step of run.steps) {
        if (step.isDiagnostic && step.screenshot) {
          diagnosticItems.push({
            chainId: chain.id,
            chainLabel: chain.label,
            category: chain.category,
            viewport: vp.name,
            viewportLabel: vp.label,
            step,
          });
        }
      }
    }
  }

  // Group diagnostics by chainId + stepNumber
  const diagGroups = new Map();
  for (const item of diagnosticItems) {
    const key = `${item.chainId}:step${item.step.stepNumber}`;
    if (!diagGroups.has(key)) {
      diagGroups.set(key, {
        title: item.step.tokens.join(' → '),
        chainLabel: item.chainLabel,
        badge: item.step.modeBadge,
        sentence: item.step.sentence,
        offered: item.step.offeredTiles.slice(0, 12).map(t => t.text),
        shots: {},
        passed: true,
      });
    }
    const g = diagGroups.get(key);
    g.shots[item.viewport] = item.step.screenshot;
    if (!item.step.passed) g.passed = false;
  }

  const s = report.summary;
  const featureFailures = report.features?.failed || 0;
  const overallOk = s.failedRuns === 0 && report.deterministic.anomalyCount === 0 && s.consoleErrors === 0 && s.pageErrors === 0 && featureFailures === 0;

  const diagCardsHtml = [...diagGroups.values()].map(g => `
    <article class="card ${g.passed ? 'is-pass' : 'is-fail'}" data-filter="diagnostic ${g.passed ? 'pass' : 'fail'}">
      <div class="card-head">
        <div>
          <span class="pill ${g.passed ? 'pill-pass' : 'pill-fail'}">${g.passed ? 'PASS' : 'FAIL'}</span>
          <span class="pill pill-ctx">${escapeHtml(g.badge)}</span>
          <h3>${escapeHtml(g.title)}</h3>
        </div>
        <div class="meta">Sentence: <strong>${escapeHtml(g.sentence)}</strong></div>
      </div>
      <div class="shots-grid">
        ${['desktop', 'mobile'].map(vp => g.shots[vp] ? `
          <figure class="shot shot-${vp}">
            <figcaption>${vp === 'desktop' ? 'Desktop 1104×840' : 'Mobile 390×690'}</figcaption>
            <img src="./${escapeHtml(g.shots[vp])}" alt="${escapeHtml(g.title)} (${vp})" loading="lazy" data-zoom="./${escapeHtml(g.shots[vp])}" />
          </figure>
        ` : '').join('')}
      </div>
      <div class="tiles-row">${g.offered.map(t => `<span class="tile-chip">${escapeHtml(t)}</span>`).join('')}</div>
    </article>
  `).join('\n');

  const chainCardsHtml = report.chains.map(chain => {
    const desk = chain.runs.desktop;
    const mob = chain.runs.mobile;
    const passed = Boolean(desk?.passed && mob?.passed);
    const deskFinal = desk?.steps?.[desk.steps.length - 1];
    const mobFinal = mob?.steps?.[mob.steps.length - 1];
    const searchKey = `${chain.label} ${chain.category} ${chain.board} ${deskFinal?.sentence || ''} ${deskFinal?.modeBadge || ''}`.toLowerCase();
    return `
      <article class="card ${passed ? 'is-pass' : 'is-fail'}" data-filter="${escapeHtml(chain.category)} ${passed ? 'pass' : 'fail'}" data-search="${escapeHtml(searchKey)}">
        <div class="card-head">
          <div>
            <span class="pill ${passed ? 'pill-pass' : 'pill-fail'}">${passed ? 'PASS' : 'FAIL'}</span>
            <span class="pill pill-board">${escapeHtml(chain.board)}</span>
            <span class="pill pill-cat">${escapeHtml(chain.category)}</span>
            <h3>${escapeHtml(chain.label)}</h3>
          </div>
          <div class="meta">
            Final: <strong>${escapeHtml(deskFinal?.sentence || '')}</strong> ·
            Badge: <code>${escapeHtml(deskFinal?.modeBadge || '')}</code>
          </div>
        </div>
        <div class="shots-grid">
          ${[['desktop', deskFinal, 'Desktop 1104×840'], ['mobile', mobFinal, 'Mobile 390×690']].map(([vp, st, lbl]) => st?.screenshot ? `
            <figure class="shot shot-${vp}">
              <figcaption>
                ${lbl} · overflowX: ${st.overflowX} · clipped: ${st.clippedBottom} · midWord: ${st.midWordBreaks.length}
              </figcaption>
              <img src="./${escapeHtml(st.screenshot)}" alt="${escapeHtml(chain.label)} (${vp})" loading="lazy" data-zoom="./${escapeHtml(st.screenshot)}" />
            </figure>
          ` : `<div class="shot-missing">${lbl}: no screenshot</div>`).join('')}
        </div>
        <details class="step-details">
          <summary>Step-by-step trace (${desk?.steps?.length || 0} desktop / ${mob?.steps?.length || 0} mobile taps)</summary>
          <div class="trace-table-wrap">
            <table class="trace-table">
              <thead><tr><th>Viewport</th><th>#</th><th>Click</th><th>Via</th><th>Sentence</th><th>Badge</th><th>Overflow / Clip / MidWord</th><th>Issues</th></tr></thead>
              <tbody>
                ${['desktop', 'mobile'].flatMap(vp => (chain.runs[vp]?.steps || []).map(st => `
                  <tr class="${st.passed ? '' : 'row-fail'}">
                    <td>${vp}</td>
                    <td>${st.stepNumber}</td>
                    <td>${escapeHtml(st.clickedLabel)}</td>
                    <td><code>${escapeHtml(st.clickVia)}</code></td>
                    <td>${escapeHtml(st.sentence)}</td>
                    <td><code>${escapeHtml(st.modeBadge)}</code></td>
                    <td>${st.overflowX} / ${st.clippedBottom} / ${st.midWordBreaks.length}</td>
                    <td>${st.errors.length ? escapeHtml(st.errors.join('; ')) : 'OK'}</td>
                  </tr>
                `)).join('')}
              </tbody>
            </table>
          </div>
        </details>
      </article>
    `;
  }).join('\n');

  const errorsSectionHtml = (report.consoleErrors.length || report.pageErrors.length) ? `
    <section class="panel panel-error">
      <h2>Console &amp; Page Errors</h2>
      <ul>
        ${report.consoleErrors.map(e => `<li><strong>[console]</strong> ${escapeHtml(e)}</li>`).join('')}
        ${report.pageErrors.map(e => `<li><strong>[pageerror]</strong> ${escapeHtml(e)}</li>`).join('')}
      </ul>
    </section>
  ` : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Momma Voice — Visual Chain Audit Report</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #161417;
      --surface: #211e22;
      --surface-2: #2b272d;
      --border: #3f3943;
      --text: #f5efe6;
      --muted: #bcb2a5;
      --pass: #6fd390;
      --pass-bg: #163322;
      --fail: #ff8c7a;
      --fail-bg: #3b1915;
      --accent: #9ec5ea;
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: var(--bg); color: var(--text); line-height: 1.45; }
    .wrap { max-width: 1400px; margin: 0 auto; padding: 24px 20px 64px; }
    header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 1px solid var(--border); padding-bottom: 18px; margin-bottom: 22px; }
    h1 { margin: 0 0 6px; font-size: 26px; }
    h2 { margin: 28px 0 12px; font-size: 20px; border-bottom: 1px solid var(--border); padding-bottom: 6px; }
    h3 { margin: 8px 0 0; font-size: 17px; }
    .sub { color: var(--muted); font-size: 14px; }
    .status-banner { padding: 10px 16px; border-radius: 12px; font-weight: 800; font-size: 16px; }
    .status-banner.pass { background: var(--pass-bg); color: var(--pass); border: 1px solid var(--pass); }
    .status-banner.fail { background: var(--fail-bg); color: var(--fail); border: 1px solid var(--fail); }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-bottom: 22px; }
    .stat { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; }
    .stat-label { font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
    .stat-val { font-size: 24px; font-weight: 800; margin-top: 2px; }
    .stat-val.ok { color: var(--pass); }
    .stat-val.bad { color: var(--fail); }
    .controls { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 14px 0 18px; }
    .filter-btn { background: var(--surface-2); color: var(--text); border: 1px solid var(--border); padding: 7px 13px; border-radius: 999px; cursor: pointer; font-weight: 600; font-size: 13px; }
    .filter-btn.is-active { background: var(--accent); color: #13202c; border-color: var(--accent); }
    .search-input { flex: 1; min-width: 220px; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 999px; padding: 8px 14px; font-size: 14px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 16px; margin-bottom: 16px; }
    .card.is-fail { border-color: var(--fail); }
    .card-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 12px; }
    .meta { color: var(--muted); font-size: 13px; }
    .pill { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 700; margin-right: 6px; }
    .pill-pass { background: var(--pass-bg); color: var(--pass); border: 1px solid var(--pass); }
    .pill-fail { background: var(--fail-bg); color: var(--fail); border: 1px solid var(--fail); }
    .pill-board, .pill-cat, .pill-ctx { background: var(--surface-2); color: var(--accent); border: 1px solid var(--border); }
    .shots-grid { display: grid; grid-template-columns: minmax(0, 1.8fr) minmax(0, 0.8fr); gap: 12px; align-items: start; }
    @media (max-width: 820px) { .shots-grid { grid-template-columns: 1fr; } }
    .shot { margin: 0; background: #100e11; border: 1px solid var(--border); border-radius: 10px; overflow: hidden; }
    .shot figcaption { padding: 6px 10px; font-size: 12px; color: var(--muted); border-bottom: 1px solid var(--border); }
    .shot img { display: block; width: 100%; height: auto; cursor: zoom-in; }
    .tiles-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .tile-chip { background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px; padding: 3px 9px; font-size: 12px; }
    .step-details { margin-top: 12px; }
    .step-details summary { cursor: pointer; color: var(--accent); font-size: 13px; font-weight: 600; }
    .trace-table-wrap { overflow-x: auto; margin-top: 8px; }
    .trace-table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .trace-table th, .trace-table td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--border); }
    .trace-table th { color: var(--muted); }
    .row-fail td { background: var(--fail-bg); }
    .panel-error { background: var(--fail-bg); border: 1px solid var(--fail); border-radius: 12px; padding: 12px 16px; margin-bottom: 20px; }
    code { background: var(--surface-2); padding: 1px 5px; border-radius: 5px; font-size: 12px; }
    .lightbox { position: fixed; inset: 0; background: rgba(0,0,0,0.88); display: flex; align-items: center; justify-content: center; padding: 20px; z-index: 999; cursor: zoom-out; }
    .lightbox[hidden] { display: none; }
    .lightbox img { max-width: 96vw; max-height: 94vh; border-radius: 10px; border: 1px solid var(--border); }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>Momma Voice — Visual Chain Audit Report</h1>
        <div class="sub">
          Generated ${escapeHtml(report.generatedAt)} · Browser: <code>${escapeHtml(report.browserPath)}</code> ·
          Viewports: ${report.viewports.map(v => `${v.width}×${v.height}`).join(' &amp; ')}
          ${(report.themes || []).length ? ` · Themes: ${(report.themes || []).map(t => escapeHtml(t.label || t.id)).join(' &amp; ')}` : ''}
        </div>
      </div>
      <div class="status-banner ${overallOk ? 'pass' : 'fail'}">
        ${overallOk ? 'ALL CHECKS PASSED' : 'ISSUES DETECTED'}
      </div>
    </header>

    <section class="stats">
      <div class="stat"><div class="stat-label">Deterministic Chains</div><div class="stat-val">${report.deterministic.totalChains}</div></div>
      <div class="stat"><div class="stat-label">Linguistic Anomalies</div><div class="stat-val ${report.deterministic.anomalyCount === 0 ? 'ok' : 'bad'}">${report.deterministic.anomalyCount}</div></div>
      <div class="stat"><div class="stat-label">Visual Chain Runs</div><div class="stat-val ${s.failedRuns === 0 ? 'ok' : 'bad'}">${s.passedRuns} / ${s.totalRuns}</div></div>
      <div class="stat"><div class="stat-label">Total Tile Taps</div><div class="stat-val">${s.totalSteps}</div></div>
      <div class="stat"><div class="stat-label">Overflow / Clip / MidWord</div><div class="stat-val ${(s.overflowFailures + s.clipFailures + s.midWordBreakFailures) === 0 ? 'ok' : 'bad'}">${s.overflowFailures} / ${s.clipFailures} / ${s.midWordBreakFailures}</div></div>
      <div class="stat"><div class="stat-label">Languages Audited</div><div class="stat-val ok">${s.multilingualLanguages || 1}</div></div>
      <div class="stat"><div class="stat-label">Console / Page Errors</div><div class="stat-val ${(s.consoleErrors + s.pageErrors) === 0 ? 'ok' : 'bad'}">${s.consoleErrors} / ${s.pageErrors}</div></div>
      <div class="stat"><div class="stat-label">v1.2 Theme Checks</div><div class="stat-val ${featureFailures === 0 ? 'ok' : 'bad'}">${(report.features?.checks.length || 0) - featureFailures} / ${report.features?.checks.length || 0}</div></div>
    </section>

    ${errorsSectionHtml}

    <h2>v1.2 Themes, Topics, Fullscreen &amp; Script Rendering</h2>
    <p class="sub">Classic and Night at 390×690, 690×390, and 1104×840 (plus Fold 768×820 transitions). Failed checks are listed; a quiet list means every feature check passed.</p>
    <ul>
      ${(report.features?.checks || []).filter(check => !check.passed).map(check => `<li><strong>${escapeHtml(check.id)}</strong> — ${escapeHtml((check.errors || []).join(' | '))}</li>`).join('') || '<li>All v1.2 feature checks passed.</li>'}
    </ul>
    ${report.features?.androidDeviceVerification ? `<div class="panel-error" style="background:rgba(245,190,65,0.12);border-color:#d4a017;"><strong>Android real-device check:</strong> ${escapeHtml(report.features.androidDeviceVerification.verified ? 'VERIFIED' : 'NOT RUN — ' + report.features.androidDeviceVerification.reason)}</div>` : ''}

    <h2>Key Regression Diagnostics (Mid-Chain Rule Checks)</h2>
    <p class="sub">Intermediate states audited live in Chromium for statement/question separation, object-pronoun guards, and accurate <code>After "..."</code> context badges.</p>
    <div id="diagnostics-list">${diagCardsHtml}</div>

    <h2>All Visual Chains (${report.chains.length} chains × ${report.viewports.length} viewports)</h2>
    <div class="controls">
      <button type="button" class="filter-btn is-active" data-set-filter="all">All</button>
      <button type="button" class="filter-btn" data-set-filter="target_adult">Target Adult</button>
      <button type="button" class="filter-btn" data-set-filter="declarative_subj_aux">Declarative Subj+Aux</button>
      <button type="button" class="filter-btn" data-set-filter="object_pronoun">Object Pronoun</button>
      <button type="button" class="filter-btn" data-set-filter="answer_starter">Answer Starters</button>
      <button type="button" class="filter-btn" data-set-filter="multilingual_family">12-Lang Family</button>
      <button type="button" class="filter-btn" data-set-filter="multilingual_clinical">12-Lang Clinical</button>
      <button type="button" class="filter-btn" data-set-filter="fail">Failed Only</button>
      <input type="search" id="chain-search" class="search-input" placeholder="Filter chains by word, board, or badge…" />
    </div>
    <div id="chains-list">${chainCardsHtml}</div>
  </div>

  <div class="lightbox" id="lightbox" hidden><img id="lightbox-img" alt="Zoomed screenshot" /></div>
  <script>
    const buttons = document.querySelectorAll('.filter-btn');
    const cards = [...document.querySelectorAll('#chains-list .card')];
    const search = document.getElementById('chain-search');
    let activeFilter = 'all';
    function applyFilter() {
      const q = (search.value || '').trim().toLowerCase();
      for (const card of cards) {
        const flags = (card.dataset.filter || '').split(/\\s+/);
        const matchesFilter = activeFilter === 'all' || flags.includes(activeFilter);
        const matchesSearch = !q || (card.dataset.search || '').includes(q);
        card.hidden = !(matchesFilter && matchesSearch);
      }
    }
    buttons.forEach(btn => btn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      activeFilter = btn.dataset.setFilter;
      applyFilter();
    }));
    search.addEventListener('input', applyFilter);

    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    document.addEventListener('click', (e) => {
      const zoom = e.target.closest('img[data-zoom]');
      if (zoom) {
        lightboxImg.src = zoom.dataset.zoom;
        lightbox.hidden = false;
      } else if (!lightbox.hidden) {
        lightbox.hidden = true;
        lightboxImg.src = '';
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !lightbox.hidden) {
        lightbox.hidden = true;
        lightboxImg.src = '';
      }
    });
  </script>
</body>
</html>
`;
}

const IPHONE_FULLSCREEN_TIP = getUiStrings('en').fullscreenIosFallback;
const IPHONE_USER_AGENT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1';
const INSTALL_TIP_DEVICES = [
  { device: 'iPhone', shot: 'ios', userAgent: IPHONE_USER_AGENT, tip: IPHONE_FULLSCREEN_TIP },
  { device: 'iPad', shot: 'ipad', userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1', tip: IPHONE_FULLSCREEN_TIP },
  { device: 'Android', shot: 'android', userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Mobile Safari/537.36', tip: getUiStrings('en').fullscreenAndroidFallback },
];

function layoutIssues(dom, label) {
  const issues = [];
  if (!dom) return [`${label}: DOM inspect failed`];
  if (dom.overflowX > 0) issues.push(`${label}: overflowX=${dom.overflowX}`);
  if (dom.clippedBottom > 0) issues.push(`${label}: clippedBottom=${dom.clippedBottom} ${JSON.stringify(dom.clippedDetails)}`);
  if (dom.topicInnerClipped > 0) issues.push(`${label}: topicInnerClipped=${dom.topicInnerClipped} ${JSON.stringify(dom.clippedDetails)}`);
  if (dom.midWordBreaks?.length) issues.push(`${label}: midWordBreaks=${JSON.stringify(dom.midWordBreaks)}`);
  if (dom.emptyLabels > 0) issues.push(`${label}: emptyLabels=${dom.emptyLabels}`);
  return issues;
}

async function settleLayout(cdp) {
  await evalJson(cdp, `new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
}

async function hideToast(cdp) {
  await evalJson(cdp, `(() => { const t = document.getElementById('toast'); if (t) t.hidden = true; return true; })()`);
}

async function clearSentence(cdp) {
  await evalJson(cdp, `(() => { const btn = document.getElementById('btn-clear'); if (btn && !btn.disabled) btn.click(); return true; })()`);
}

async function applyViewport(cdp, vp) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: vp.width,
    height: vp.height,
    deviceScaleFactor: vp.deviceScaleFactor,
    mobile: vp.mobile,
  });
}

async function setAuditTheme(cdp, theme) {
  const current = await evalJson(cdp, `document.body.classList.contains('theme-night') ? 'night' : 'classic'`);
  if (current !== theme) {
    await evalJson(cdp, `document.getElementById('btn-theme').click()`);
    await settleLayout(cdp);
  }
  const after = await evalJson(cdp, `document.body.classList.contains('theme-night') ? 'night' : 'classic'`);
  if (after !== theme) throw new Error(`Theme stayed "${after}" instead of "${theme}"`);
}

async function clickTabById(cdp, tabId) {
  const clicked = await evalJson(cdp, `(() => {
    const btn = document.querySelector(${JSON.stringify(`#category-tabs .tab-btn[data-tab-id="${tabId}"]`)});
    if (!btn) return false;
    btn.scrollIntoView({ block: 'nearest', inline: 'center' });
    btn.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`Tab ${tabId} not found`);
  await settleLayout(cdp);
}

async function resetPaging(cdp) {
  await evalJson(cdp, `(() => {
    const prev = document.getElementById('btn-prev-page');
    let guard = 0;
    while (prev && !prev.disabled && guard < 8) {
      prev.click();
      guard += 1;
    }
    return true;
  })()`);
}

async function collectPagedTileLabels(cdp) {
  await resetPaging(cdp);
  const labels = [];
  for (let page = 0; page < 8; page++) {
    const visible = await evalJson(cdp, `(() => [...document.querySelectorAll('#tile-grid .word-tile .word-tile-label, #tile-grid .topic-card .topic-card-title')].map(el => el.textContent.trim()))()`);
    labels.push(...(visible || []));
    const advanced = await evalJson(cdp, `(() => {
      const bar = document.getElementById('pagination-bar');
      const next = document.getElementById('btn-next-page');
      if (!bar || bar.hidden || !next || next.disabled) return false;
      next.click();
      return true;
    })()`);
    if (!advanced) break;
    await settleLayout(cdp);
  }
  return labels;
}

async function openTopic(cdp, topicId) {
  await clickTabById(cdp, 'topics');
  await hideToast(cdp);
  const opened = await evalJson(cdp, `(() => {
    const btn = document.querySelector(${JSON.stringify(`#tile-grid .topic-card[data-topic="${topicId}"]`)});
    if (!btn) return false;
    btn.click();
    return true;
  })()`);
  await settleLayout(cdp);
  return Boolean(opened);
}

async function prepareAuditControls(cdp) {
  const ready = await evalJson(cdp, `(() => {
    const btnSettings = document.getElementById('btn-settings');
    const fullLevel = document.getElementById('support-level-full');
    const toggle = document.getElementById('toggle-speak-tap');
    const closeBtn = document.querySelector('#modal-settings [data-close-modal="modal-settings"]');
    if (btnSettings) btnSettings.click();
    if (fullLevel && !fullLevel.checked) fullLevel.click();
    if (toggle && toggle.checked) toggle.click();
    if (closeBtn) closeBtn.click();
    const toast = document.getElementById('toast');
    if (toast) toast.hidden = true;
    return Boolean(document.getElementById('language-select')?.options.length);
  })()`);
  if (!ready) throw new Error('Language select was not populated');
}

async function reloadReady(cdp, vp) {
  if (vp) await applyViewport(cdp, vp);
  const loadDone = new Promise((resolve) => {
    const handler = () => {
      cdp.off('Page.loadEventFired', handler);
      resolve();
    };
    cdp.on('Page.loadEventFired', handler);
  });
  await cdp.send('Page.reload', { ignoreCache: true });
  await loadDone;
  if (vp) await applyViewport(cdp, vp);
  await waitForAppReady(cdp);
  await prepareAuditControls(cdp);
  await hideToast(cdp);
}

async function closeSettings(cdp) {
  await evalJson(cdp, `(() => {
    const closeBtn = document.querySelector('#modal-settings [data-close-modal="modal-settings"]');
    const modal = document.getElementById('modal-settings');
    if (modal && !modal.hidden && closeBtn) closeBtn.click();
    return true;
  })()`);
  await settleLayout(cdp);
  await hideToast(cdp);
}

async function inspectScrollFitMetrics(cdp) {
  return evalJson(cdp, `(() => {
    const grid = document.getElementById('tile-grid');
    if (!grid) return null;
    const cs = getComputedStyle(grid);
    const gridRect = grid.getBoundingClientRect();
    const padTop = parseFloat(cs.paddingTop) || 0;
    const padBottom = parseFloat(cs.paddingBottom) || 0;
    const contentBoxBottom = gridRect.top + grid.clientTop + grid.clientHeight - padBottom;
    const wordTiles = [...grid.querySelectorAll('.word-tile')];
    const letterBtns = [...grid.querySelectorAll('.grid-letter-btn')];
    // Type-a-letter replaces word tiles with 26 A–Z keys. Measure those, not an empty word-tile list.
    const letterAlphabet = grid.classList.contains('is-letter-alphabet')
      || (letterBtns.length > 0 && wordTiles.length === 0);
    const tiles = letterAlphabet ? letterBtns : wordTiles;
    const heights = tiles.map(t => t.offsetHeight);
    const widths = tiles.map(t => t.offsetWidth);
    const minTileHeight = heights.length ? Math.min(...heights) : 0;
    const maxTileHeight = heights.length ? Math.max(...heights) : 0;
    const minTileWidth = widths.length ? Math.min(...widths) : 0;
    const maxTileWidth = widths.length ? Math.max(...widths) : 0;
    const lastTileBottom = tiles.length ? Math.max(...tiles.map(t => t.getBoundingClientRect().bottom)) : 0;
    const bottomGap = tiles.length ? Number((contentBoxBottom - lastTileBottom).toFixed(2)) : 0;
    const letterRowCount = letterBtns.length
      ? new Set(letterBtns.map(btn => Math.round(btn.getBoundingClientRect().top))).size
      : 0;
    const scrollBefore = grid.scrollTop;
    const maxScroll = Math.max(0, grid.scrollHeight - grid.clientHeight);
    let scrolledTo = scrollBefore;
    if (maxScroll > 0) {
      grid.scrollTop = Math.min(200, maxScroll);
      scrolledTo = grid.scrollTop;
      grid.scrollTop = 0;
    }
    const searchBar = document.getElementById('search-bar');
    const previewBar = document.getElementById('word-preview-bar');
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      docScrollWidth: document.documentElement.scrollWidth,
      isScrollingClass: grid.classList.contains('is-scrolling'),
      dataScrollFit: grid.getAttribute('data-scroll-fit'),
      cssScrollRows: grid.style.getPropertyValue('--scroll-rows') || '',
      cssScrollRowHeight: grid.style.getPropertyValue('--scroll-row-height') || '',
      computedGridAutoRows: cs.gridAutoRows,
      computedGridTemplateRows: cs.gridTemplateRows,
      computedAlignContent: cs.alignContent,
      gridClientHeight: grid.clientHeight,
      gridScrollHeight: grid.scrollHeight,
      padTop,
      padBottom,
      tileCount: tiles.length,
      wordTileCount: wordTiles.length,
      letterAlphabet,
      letterCount: letterBtns.length,
      letterRowCount,
      minTileHeight,
      maxTileHeight,
      minTileWidth,
      maxTileWidth,
      bottomGap,
      maxScroll,
      scrolledTo,
      searchBarVisible: Boolean(searchBar && !searchBar.hidden && searchBar.offsetHeight > 0),
      previewBarVisible: Boolean(previewBar && !previewBar.hidden && previewBar.offsetHeight > 0),
      theme: document.body.classList.contains('theme-night') ? 'night' : 'classic',
      bodyClasses: [...document.body.classList],
      supportLevel: document.body.dataset.supportLevel || '',
      activeTab: document.querySelector('#category-tabs .tab-btn.is-active')?.dataset.tabId || '',
    };
  })()`);
}

async function setSearchQueryViaUi(cdp, query) {
  await evalJson(cdp, `(() => {
    const bar = document.getElementById('search-bar');
    const input = document.getElementById('inline-letter-input');
    if (input && (!bar || bar.hidden)) input.click();
    if (input) {
      input.value = ${JSON.stringify(query)};
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return true;
  })()`);
  await settleLayout(cdp);
}

async function closeSearchViaUi(cdp) {
  await evalJson(cdp, `(() => {
    const bar = document.getElementById('search-bar');
    if (bar && !bar.hidden) document.getElementById('btn-search-close')?.click();
    return true;
  })()`);
  await settleLayout(cdp);
}

async function setGridColsPrefViaUi(cdp, value) {
  await evalJson(cdp, `(() => {
    const btnSettings = document.getElementById('btn-settings');
    const sel = document.getElementById('grid-cols-select');
    const closeBtn = document.querySelector('#modal-settings [data-close-modal="modal-settings"]');
    if (btnSettings) btnSettings.click();
    if (sel) {
      sel.value = ${JSON.stringify(String(value))};
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (closeBtn) closeBtn.click();
    return true;
  })()`);
  await settleLayout(cdp);
}

async function setSupportLevelViaUi(cdp, level) {
  await evalJson(cdp, `(() => {
    const btnSettings = document.getElementById('btn-settings');
    const radio = document.getElementById(${JSON.stringify(`support-level-${level}`)});
    const closeBtn = document.querySelector('#modal-settings [data-close-modal="modal-settings"]');
    if (btnSettings) btnSettings.click();
    if (radio && !radio.checked) radio.click();
    if (closeBtn) closeBtn.click();
    return true;
  })()`);
  await settleLayout(cdp);
}

function checkFitOrScroll(metrics, label, { requireStretch = false, requireScroll = false, expectedCount = null } = {}) {
  const errors = [];
  if (!metrics) return [`${label}: Missing #tile-grid`];
  if (metrics.docScrollWidth > metrics.innerWidth) {
    errors.push(`${label} overflow: scrollWidth=${metrics.docScrollWidth} > innerWidth=${metrics.innerWidth}`);
  }
  if (expectedCount !== null && metrics.tileCount !== expectedCount) {
    errors.push(`${label} expected ${expectedCount} tiles, got ${metrics.tileCount}`);
  }
  if (requireStretch) {
    if (metrics.dataScrollFit !== 'stretch') {
      errors.push(`${label} expected data-scroll-fit="stretch", got ${JSON.stringify(metrics.dataScrollFit)} (rows=${metrics.cssScrollRows}, rowH=${metrics.cssScrollRowHeight}, gridH=${metrics.gridClientHeight}, tiles=${metrics.tileCount})`);
    }
    if (metrics.bottomGap > SCROLL_FIT_MAX_BOTTOM_GAP_PX) {
      errors.push(`${label} bottomGap=${metrics.bottomGap}px exceeds ${SCROLL_FIT_MAX_BOTTOM_GAP_PX}px`);
    }
    if (metrics.minTileHeight < SCROLL_FIT_MIN_ROW_HEIGHT_PX) {
      errors.push(`${label} minTileHeight=${metrics.minTileHeight}px < ${SCROLL_FIT_MIN_ROW_HEIGHT_PX}px`);
    }
  } else if (requireScroll) {
    if (metrics.dataScrollFit !== 'scroll') {
      errors.push(`${label} expected data-scroll-fit="scroll", got ${JSON.stringify(metrics.dataScrollFit)}`);
    }
    if (metrics.minTileHeight < SCROLL_FIT_MIN_ROW_HEIGHT_PX) {
      errors.push(`${label} minTileHeight=${metrics.minTileHeight}px < ${SCROLL_FIT_MIN_ROW_HEIGHT_PX}px (cssRowH=${metrics.cssScrollRowHeight}, autoRows=${metrics.computedGridAutoRows})`);
    }
    if (!(metrics.gridScrollHeight > metrics.gridClientHeight)) {
      errors.push(`${label} expected scrollHeight (${metrics.gridScrollHeight}) > clientHeight (${metrics.gridClientHeight})`);
    }
    if (!(metrics.scrolledTo > 0)) {
      errors.push(`${label} setting scrollTop did not scroll (maxScroll=${metrics.maxScroll}, scrolledTo=${metrics.scrolledTo})`);
    }
    if (metrics.bottomGap > SCROLL_FIT_MAX_BOTTOM_GAP_PX) {
      errors.push(`${label} dead bottom gap in scrolling grid: bottomGap=${metrics.bottomGap}px > ${SCROLL_FIT_MAX_BOTTOM_GAP_PX}px`);
    }
  } else {
    // Auto boards (e.g. 24-tile Home / Next Words): stretch when all rows fit comfortably, scroll with >=110px rows and zero dead bottom gap when > visibleFitRows
    if (metrics.dataScrollFit === 'stretch') {
      if (metrics.bottomGap > SCROLL_FIT_MAX_BOTTOM_GAP_PX) {
        errors.push(`${label} stretch bottomGap=${metrics.bottomGap}px exceeds ${SCROLL_FIT_MAX_BOTTOM_GAP_PX}px`);
      }
      if (metrics.minTileHeight < SCROLL_FIT_MIN_ROW_HEIGHT_PX) {
        errors.push(`${label} stretch minTileHeight=${metrics.minTileHeight}px < ${SCROLL_FIT_MIN_ROW_HEIGHT_PX}px`);
      }
    } else if (metrics.dataScrollFit === 'scroll') {
      if (metrics.minTileHeight < SCROLL_FIT_MIN_ROW_HEIGHT_PX) {
        errors.push(`${label} scroll minTileHeight=${metrics.minTileHeight}px < ${SCROLL_FIT_MIN_ROW_HEIGHT_PX}px`);
      }
      if (!(metrics.gridScrollHeight > metrics.gridClientHeight)) {
        errors.push(`${label} scroll expected scrollHeight (${metrics.gridScrollHeight}) > clientHeight (${metrics.gridClientHeight})`);
      }
      if (!(metrics.scrolledTo > 0)) {
        errors.push(`${label} scroll setting scrollTop did not scroll (maxScroll=${metrics.maxScroll})`);
      }
      if (metrics.bottomGap > SCROLL_FIT_MAX_BOTTOM_GAP_PX) {
        errors.push(`${label} dead bottom gap in scrolling grid: bottomGap=${metrics.bottomGap}px > ${SCROLL_FIT_MAX_BOTTOM_GAP_PX}px`);
      }
    } else {
      errors.push(`${label} unexpected data-scroll-fit=${JSON.stringify(metrics.dataScrollFit)}`);
    }
  }
  return errors;
}

// Type-a-letter scroll fit: 26 wrapping ~112×108 keys, not a 72-tile word page
// and not the 110px word-tile floor. Phones must scroll the letter grid vertically.
export function scrollFitLetterErrors(metrics, label, { requireVerticalScroll = false, expectNoScrollFit = false } = {}) {
  const errors = [];
  if (!metrics) return [`${label}: Missing #tile-grid`];
  if (metrics.docScrollWidth > metrics.innerWidth + 1) {
    errors.push(`${label} overflow: scrollWidth=${metrics.docScrollWidth} > innerWidth=${metrics.innerWidth}`);
  }
  if (!metrics.letterAlphabet) {
    errors.push(`${label}: expected A–Z .grid-letter-btn keys in #tile-grid, got ${metrics.tileCount} measured tiles (${metrics.wordTileCount ?? 0} .word-tile)`);
  }
  const count = Number(metrics.letterCount ?? metrics.tileCount ?? 0);
  if (count !== 26) {
    errors.push(`${label}: expected 26 .grid-letter-btn keys, got ${count}`);
  }
  if ((metrics.wordTileCount || 0) !== 0) {
    errors.push(`${label}: #tile-grid still has ${metrics.wordTileCount} .word-tile elements`);
  }
  const minW = INLINE_FILTER_LETTER_WIDTH_PX - 1.5;
  const maxW = INLINE_FILTER_LETTER_WIDTH_PX + 2;
  const minH = INLINE_FILTER_LETTER_HEIGHT_PX - 1.5;
  const maxH = INLINE_FILTER_LETTER_HEIGHT_PX + 2;
  const widthLo = metrics.minTileWidth || 0;
  const widthHi = metrics.maxTileWidth || 0;
  const heightLo = metrics.minTileHeight || 0;
  const heightHi = metrics.maxTileHeight || 0;
  if (widthLo < minW || widthHi > maxW || heightLo < minH || heightHi > maxH) {
    errors.push(`${label}: letter buttons not ~${INLINE_FILTER_LETTER_WIDTH_PX}×${INLINE_FILTER_LETTER_HEIGHT_PX} (w=${widthLo}-${widthHi}, h=${heightLo}-${heightHi})`);
  }
  if ((metrics.letterRowCount || 0) < 2) {
    errors.push(`${label}: letter buttons did not wrap (rows=${metrics.letterRowCount})`);
  }
  if (expectNoScrollFit && metrics.dataScrollFit !== null) {
    errors.push(`${label}: expected no data-scroll-fit, got ${JSON.stringify(metrics.dataScrollFit)}`);
  }
  if (requireVerticalScroll) {
    if (!(metrics.gridScrollHeight > metrics.gridClientHeight)) {
      errors.push(`${label}: expected letter grid to scroll vertically (scrollHeight=${metrics.gridScrollHeight}, clientHeight=${metrics.gridClientHeight})`);
    }
    if (!(metrics.scrolledTo > 0)) {
      errors.push(`${label}: setting scrollTop did not scroll the letter grid (maxScroll=${metrics.maxScroll}, scrolledTo=${metrics.scrolledTo})`);
    }
  }
  return errors;
}

export async function runScrollFitAudit({ cdp, viewports = SCROLL_FIT_VIEWPORTS, captureScreenshots = true } = {}) {
  const checks = [];
  const push = (entry) => checks.push(entry);

  for (const vp of viewports) {
    await applyViewport(cdp, vp);
    await reloadReady(cdp, vp);
    console.log(`scroll_fit audit: ${vp.label}`);

    for (const theme of VISUAL_THEMES) {
      await setAuditTheme(cdp, theme.id);
      await setLanguageSelect(cdp, 'en');
      await closeSearchViaUi(cdp);
      await clearSentence(cdp);
      await hideToast(cdp);

      if (vp.width > 720) {
        // (a) Home (starters)
        await clickTabById(cdp, 'starters');
        await settleLayout(cdp);
        const homeMetrics = await inspectScrollFitMetrics(cdp);
        const homeErrors = checkFitOrScroll(homeMetrics, 'Home');
        if (captureScreenshots) {
          await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `scroll_fit__${theme.id}__${vp.name}__home.png`));
        }
        push({ id: `scroll_fit:home:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'scroll_fit', passed: homeErrors.length === 0, errors: homeErrors, metrics: homeMetrics });

        // (a) Urgent (12 tiles, 3 rows) & Momma (15 tiles, 5 cols = 3 rows) — must stretch with <= 8px bottom gap
        for (const [stretchBoard, expectedCount] of [['urgent', 12], ['momma', 15]]) {
          await clickTabById(cdp, stretchBoard);
          await settleLayout(cdp);
          const m = await inspectScrollFitMetrics(cdp);
          const errs = checkFitOrScroll(m, stretchBoard, { requireStretch: true, expectedCount });
          if (captureScreenshots && stretchBoard === 'urgent') {
            await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `scroll_fit__${theme.id}__${vp.name}__urgent.png`));
          }
          push({ id: `scroll_fit:${stretchBoard}:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'scroll_fit', passed: errs.length === 0, errors: errs, metrics: m });
        }

        // (a) 1440x900 5-col Home (24 tiles in 5 rows) — must stretch with <= 8px bottom gap
        if (vp.width === 1440 && vp.height === 900) {
          await clickTabById(cdp, 'starters');
          await setGridColsPrefViaUi(cdp, 5);
          const fiveColMetrics = await inspectScrollFitMetrics(cdp);
          const fiveColErrors = checkFitOrScroll(fiveColMetrics, 'Home(5col)', { requireStretch: true, expectedCount: 24 });
          if (captureScreenshots) {
            await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `scroll_fit__${theme.id}__${vp.name}__home-5col.png`));
          }
          push({ id: `scroll_fit:home-5col:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'scroll_fit', passed: fiveColErrors.length === 0, errors: fiveColErrors, metrics: fiveColMetrics });
          await setGridColsPrefViaUi(cdp, 'auto');
        }

        // (a) Next Words (after tapping first non-urgent starter tile to avoid instantSpeak toast)
        await clickTabById(cdp, 'starters');
        await settleLayout(cdp);
        await evalJson(cdp, `(() => {
          const tile = document.querySelector('#tile-grid .word-tile:not([data-role="urgent"])');
          if (tile) tile.click();
          return Boolean(tile);
        })()`);
        await settleLayout(cdp);
        const nextMetrics = await inspectScrollFitMetrics(cdp);
        const nextErrors = checkFitOrScroll(nextMetrics, 'Next Words');
        if (captureScreenshots) {
          await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `scroll_fit__${theme.id}__${vp.name}__next.png`));
        }
        push({ id: `scroll_fit:next:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'scroll_fit', passed: nextErrors.length === 0, errors: nextErrors, metrics: nextMetrics });

        await clearSentence(cdp);

        // (b) 36-tile Statements and Questions boards
        for (const boardId of ['statements', 'questions']) {
          await clickTabById(cdp, boardId);
          await settleLayout(cdp);
          const boardMetrics = await inspectScrollFitMetrics(cdp);
          const boardErrors = checkFitOrScroll(boardMetrics, boardId, { requireScroll: true, expectedCount: 36 });
          if (captureScreenshots) {
            await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `scroll_fit__${theme.id}__${vp.name}__${boardId}.png`));
          }
          push({ id: `scroll_fit:${boardId}:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'scroll_fit', passed: boardErrors.length === 0, errors: boardErrors, metrics: boardMetrics });
        }

        // Type-a-letter shows 26 ~112×108 A–Z keys in the grid, not a 72-tile word page.
        await clickTabById(cdp, 'starters');
        await setSearchQueryViaUi(cdp, 'a');
        await settleLayout(cdp);
        const searchMetrics = await inspectScrollFitMetrics(cdp);
        const searchDom = await inspectInlineFilterDom(cdp);
        const searchErrors = [
          ...scrollFitLetterErrors(searchMetrics, 'Search("a")'),
          ...letterAlphabetErrors(searchDom, 'Search("a")'),
        ];
        if (captureScreenshots) {
          await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `scroll_fit__${theme.id}__${vp.name}__search.png`));
        }
        push({ id: `scroll_fit:search:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'scroll_fit', passed: searchErrors.length === 0, errors: searchErrors, metrics: searchMetrics });
        await closeSearchViaUi(cdp);
      } else {
        // (c) Phone 390x690: no data-scroll-fit, rows keep minmax(74px, auto), Search and Word Preview still render
        await clickTabById(cdp, 'starters');
        await settleLayout(cdp);
        const phoneMetrics = await inspectScrollFitMetrics(cdp);
        const phoneErrors = [];
        if (!phoneMetrics) phoneErrors.push('Missing #tile-grid');
        else {
          if (phoneMetrics.docScrollWidth > phoneMetrics.innerWidth) {
            phoneErrors.push(`Horizontal overflow: scrollWidth=${phoneMetrics.docScrollWidth} > innerWidth=${phoneMetrics.innerWidth}`);
          }
          if (phoneMetrics.dataScrollFit !== null) {
            phoneErrors.push(`Phone expected no data-scroll-fit attribute, got ${JSON.stringify(phoneMetrics.dataScrollFit)}`);
          }
          if (phoneMetrics.computedGridAutoRows !== 'minmax(74px, auto)') {
            phoneErrors.push(`Phone expected computed gridAutoRows="minmax(74px, auto)", got ${JSON.stringify(phoneMetrics.computedGridAutoRows)}`);
          }
        }
        if (captureScreenshots) {
          await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `scroll_fit__${theme.id}__${vp.name}__home.png`));
        }
        push({ id: `scroll_fit:phone-home:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'scroll_fit', passed: phoneErrors.length === 0, errors: phoneErrors, metrics: phoneMetrics });

        // Phone Search renders
        await setSearchQueryViaUi(cdp, 'a');
        await settleLayout(cdp);
        const phoneSearch = await inspectScrollFitMetrics(cdp);
        const phoneSearchLetters = await inspectInlineFilterDom(cdp);
        const phoneSearchErrors = [
          ...scrollFitLetterErrors(phoneSearch, 'Phone Search("a")', { requireVerticalScroll: true, expectNoScrollFit: true }),
          ...letterAlphabetErrors(phoneSearchLetters, 'Phone Search("a")', { requireVerticalScroll: true }),
        ];
        if (captureScreenshots) {
          await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `scroll_fit__${theme.id}__${vp.name}__search.png`));
        }
        push({ id: `scroll_fit:phone-search:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'scroll_fit', passed: phoneSearchErrors.length === 0, errors: phoneSearchErrors, metrics: phoneSearch });
        await closeSearchViaUi(cdp);

        // Phone Word Preview renders (tap non-urgent tile since urgent tiles bypass preview for safety)
        await evalJson(cdp, `(() => {
          const btn = document.getElementById('btn-preview-mode');
          if (btn && btn.getAttribute('aria-pressed') !== 'true') btn.click();
          const tile = document.querySelector('#tile-grid .word-tile:not([data-role="urgent"])');
          if (tile) tile.click();
          return true;
        })()`);
        await settleLayout(cdp);
        const phonePreview = await inspectScrollFitMetrics(cdp);
        const phonePreviewErrors = [];
        if (!phonePreview?.previewBarVisible) phonePreviewErrors.push('Phone #word-preview-bar did not render visibly');
        if (phonePreview && phonePreview.docScrollWidth > phonePreview.innerWidth) {
          phonePreviewErrors.push(`Phone Word Preview overflow: scrollWidth=${phonePreview.docScrollWidth} > innerWidth=${phonePreview.innerWidth}`);
        }
        if (phonePreview && phonePreview.dataScrollFit !== null) {
          phonePreviewErrors.push(`Phone Word Preview expected no data-scroll-fit, got ${JSON.stringify(phonePreview.dataScrollFit)}`);
        }
        if (captureScreenshots) {
          await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `scroll_fit__${theme.id}__${vp.name}__preview.png`));
        }
        // Reset preview mode
        await evalJson(cdp, `(() => {
          const clearBtn = document.getElementById('btn-preview-clear');
          if (clearBtn) clearBtn.click();
          const btn = document.getElementById('btn-preview-mode');
          if (btn && btn.getAttribute('aria-pressed') === 'true') btn.click();
          return true;
        })()`);
        await settleLayout(cdp);
        push({ id: `scroll_fit:phone-preview:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'scroll_fit', passed: phonePreviewErrors.length === 0, errors: phonePreviewErrors, metrics: phonePreview });
      }
    }
  }

  // (e) Interactions check on 1366x768: inline letter filter, Word Preview, Essential support level, and fullscreen/resize cycle
  const interactionErrors = [];
  const vp1366 = viewports.find(v => v.width === 1366 && v.height === 768) || { name: 'laptop-1366', width: 1366, height: 768, deviceScaleFactor: 1, mobile: false };
  const vp1440 = viewports.find(v => v.width === 1440 && v.height === 900) || { name: 'laptop-1440', width: 1440, height: 900, deviceScaleFactor: 1, mobile: false };
  const vp390 = viewports.find(v => v.width === 390 && v.height === 690) || { name: 'phone-390', width: 390, height: 690, deviceScaleFactor: 2, mobile: true };

  await applyViewport(cdp, vp1366);
  await reloadReady(cdp, vp1366);
  await setAuditTheme(cdp, 'classic');
  await setLanguageSelect(cdp, 'en');
  await closeSearchViaUi(cdp);
  await clearSentence(cdp);
  await clickTabById(cdp, 'urgent');
  await settleLayout(cdp);
  const interactionMetrics = {};

  // Inline letter filter opens 26 A–Z keys, not a 72-tile word page; clear + Done restores Urgent.
  await evalJson(cdp, `(() => {
    const inp = document.getElementById('inline-letter-input');
    if (inp) { inp.value = 'a'; inp.dispatchEvent(new Event('input', { bubbles: true })); }
    return true;
  })()`);
  await settleLayout(cdp);
  interactionMetrics.inlineFilter = await inspectScrollFitMetrics(cdp);
  interactionMetrics.inlineFilterDom = await inspectInlineFilterDom(cdp);
  interactionErrors.push(...scrollFitLetterErrors(interactionMetrics.inlineFilter, 'InlineFilter("a")'));
  interactionErrors.push(...letterAlphabetErrors(interactionMetrics.inlineFilterDom, 'InlineFilter("a")'));
  await evalJson(cdp, `(() => {
    const clr = document.getElementById('btn-inline-filter-clear');
    if (clr && !clr.hidden) clr.click();
    // ✕ empties the letters; ✕ Done closes the A–Z picker.
    document.getElementById('btn-search-close')?.click();
    return true;
  })()`);
  await settleLayout(cdp);
  interactionMetrics.afterInlineClear = await inspectScrollFitMetrics(cdp);
  interactionErrors.push(...checkFitOrScroll(interactionMetrics.afterInlineClear, 'AfterInlineClear(Urgent)', { requireStretch: true, expectedCount: 12 }));

  // Word Preview open on Home -> recomputes cleanly with >=110px rows; close -> restored
  await clickTabById(cdp, 'starters');
  await settleLayout(cdp);
  await evalJson(cdp, `(() => {
    const btn = document.getElementById('btn-preview-mode');
    if (btn && btn.getAttribute('aria-pressed') !== 'true') btn.click();
    const tile = document.querySelector('#tile-grid .word-tile:not([data-role="urgent"])');
    if (tile) tile.click();
    return true;
  })()`);
  await settleLayout(cdp);
  interactionMetrics.wordPreview = await inspectScrollFitMetrics(cdp);
  if (!interactionMetrics.wordPreview?.previewBarVisible) interactionErrors.push('Desktop #word-preview-bar did not open');
  interactionErrors.push(...checkFitOrScroll(interactionMetrics.wordPreview, 'WordPreview(Home)', { requireScroll: true }));
  await evalJson(cdp, `(() => {
    const clr = document.getElementById('btn-preview-clear');
    if (clr) clr.click();
    const btn = document.getElementById('btn-preview-mode');
    if (btn && btn.getAttribute('aria-pressed') === 'true') btn.click();
    return true;
  })()`);
  await settleLayout(cdp);

  // Essential support level on Urgent (12 tiles, 2 cols = 6 rows -> scroll with >=110px rows)
  await setSupportLevelViaUi(cdp, 'essential');
  await clickTabById(cdp, 'starters');
  await settleLayout(cdp);
  interactionMetrics.essentialHome = await inspectScrollFitMetrics(cdp);
  interactionErrors.push(...checkFitOrScroll(interactionMetrics.essentialHome, 'Essential(Home)'));
  await setSupportLevelViaUi(cdp, 'full');
  await clickTabById(cdp, 'starters');
  await settleLayout(cdp);

  push({ id: 'scroll_fit:interactions:classic:laptop-1366', theme: 'classic', viewport: 'laptop-1366', kind: 'scroll_fit', passed: interactionErrors.length === 0, errors: interactionErrors, metrics: interactionMetrics });

  // (e) Fullscreen toggle & resize cycle 1366x768 -> 1440x900 -> 390x690 -> 1366x768
  const cycleErrors = [];
  await clickTabById(cdp, 'starters');
  await settleLayout(cdp);

  const cycleMetrics = {};
  cycleMetrics.start1366 = await inspectScrollFitMetrics(cdp);
  if (!cycleMetrics.start1366?.dataScrollFit) {
    cycleErrors.push('Resize cycle start 1366x768 missing data-scroll-fit');
  }

  // Toggle fullscreen (enter / exit if allowed by headless Chromium, plus synthetic fullscreenchange)
  await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
  await evalJson(cdp, `new Promise(r => setTimeout(r, 200))`);
  await settleLayout(cdp);
  const afterFsEnter = await inspectScrollFitMetrics(cdp);
  cycleMetrics.afterFsEnter = afterFsEnter;
  const fsActive = await evalJson(cdp, `Boolean(document.fullscreenElement || document.webkitFullscreenElement)`);
  if (fsActive) {
    await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
    await evalJson(cdp, `new Promise(r => setTimeout(r, 200))`);
    await settleLayout(cdp);
  }
  await evalJson(cdp, `document.dispatchEvent(new Event('fullscreenchange'))`);
  await settleLayout(cdp);
  cycleMetrics.afterFsExit = await inspectScrollFitMetrics(cdp);
  if (cycleMetrics.afterFsExit?.docScrollWidth > cycleMetrics.afterFsExit?.innerWidth) {
    cycleErrors.push(`After fullscreen toggle overflow: ${cycleMetrics.afterFsExit.docScrollWidth} > ${cycleMetrics.afterFsExit.innerWidth}`);
  }

  const waitResize = () => evalJson(cdp, `new Promise(r => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 160))`);

  await applyViewport(cdp, vp1440);
  await waitResize();
  cycleMetrics.at1440 = await inspectScrollFitMetrics(cdp);
  if (!cycleMetrics.at1440?.dataScrollFit) {
    cycleErrors.push(`Resize to 1440x900 missing data-scroll-fit`);
  }
  if (cycleMetrics.at1440?.docScrollWidth > cycleMetrics.at1440?.innerWidth) {
    cycleErrors.push(`Resize to 1440x900 overflow: ${cycleMetrics.at1440.docScrollWidth} > ${cycleMetrics.at1440.innerWidth}`);
  }

  await applyViewport(cdp, vp390);
  await waitResize();
  cycleMetrics.at390 = await inspectScrollFitMetrics(cdp);
  if (cycleMetrics.at390?.dataScrollFit !== null) {
    cycleErrors.push(`Resize to 390x690 left stale data-scroll-fit=${JSON.stringify(cycleMetrics.at390?.dataScrollFit)}`);
  }
  if (cycleMetrics.at390?.cssScrollRows !== '') {
    cycleErrors.push(`Resize to 390x690 left stale --scroll-rows=${JSON.stringify(cycleMetrics.at390?.cssScrollRows)}`);
  }
  if (cycleMetrics.at390?.cssScrollRowHeight !== '') {
    cycleErrors.push(`Resize to 390x690 left stale --scroll-row-height=${JSON.stringify(cycleMetrics.at390?.cssScrollRowHeight)}`);
  }

  await applyViewport(cdp, vp1366);
  await waitResize();
  cycleMetrics.back1366 = await inspectScrollFitMetrics(cdp);
  if (!cycleMetrics.back1366?.dataScrollFit) {
    cycleErrors.push('Resize back to 1366x768 did not restore data-scroll-fit');
  }
  if (cycleMetrics.back1366?.dataScrollFit !== cycleMetrics.start1366?.dataScrollFit) {
    cycleErrors.push(`Resize back to 1366x768 fit mismatch: start=${cycleMetrics.start1366?.dataScrollFit}, back=${cycleMetrics.back1366?.dataScrollFit}`);
  }
  if (cycleMetrics.back1366?.cssScrollRowHeight !== cycleMetrics.start1366?.cssScrollRowHeight) {
    cycleErrors.push(`Resize back to 1366x768 stale --scroll-row-height: start=${cycleMetrics.start1366?.cssScrollRowHeight}, back=${cycleMetrics.back1366?.cssScrollRowHeight}`);
  }
  if (cycleMetrics.back1366?.cssScrollRows !== cycleMetrics.start1366?.cssScrollRows) {
    cycleErrors.push(`Resize back to 1366x768 stale --scroll-rows: start=${cycleMetrics.start1366?.cssScrollRows}, back=${cycleMetrics.back1366?.cssScrollRows}`);
  }
  if (cycleMetrics.back1366?.docScrollWidth > cycleMetrics.back1366?.innerWidth) {
    cycleErrors.push(`Resize back to 1366x768 overflow: ${cycleMetrics.back1366.docScrollWidth} > ${cycleMetrics.back1366.innerWidth}`);
  }

  push({ id: 'scroll_fit:fullscreen-resize-cycle:classic:cycle', theme: 'classic', viewport: 'cycle', kind: 'scroll_fit', passed: cycleErrors.length === 0, errors: cycleErrors, metrics: cycleMetrics });

  return checks;
}

async function setSimulatedSafeAreaInsets(cdp, insets) {
  await evalJson(cdp, `(() => {
    const root = document.documentElement;
    if (!${insets ? 'true' : 'false'}) {
      root.style.removeProperty('--safe-top');
      root.style.removeProperty('--safe-right');
      root.style.removeProperty('--safe-bottom');
      root.style.removeProperty('--safe-left');
      return true;
    }
    const vals = ${JSON.stringify(insets || {})};
    root.style.setProperty('--safe-top', (vals.top || 0) + 'px');
    root.style.setProperty('--safe-right', (vals.right || 0) + 'px');
    root.style.setProperty('--safe-bottom', (vals.bottom || 0) + 'px');
    root.style.setProperty('--safe-left', (vals.left || 0) + 'px');
    return true;
  })()`);
  await settleLayout(cdp);
}

async function setSimulatedStandalone(cdp, enabled) {
  await evalJson(cdp, `(() => {
    const enable = ${enabled ? 'true' : 'false'};
    if (enable) {
      if (!window.__irisOrigMatchMedia) {
        window.__irisOrigMatchMedia = window.matchMedia.bind(window);
      }
      window.matchMedia = (q) => {
        if (String(q).includes('display-mode: standalone')) {
          return {
            matches: true,
            media: q,
            onchange: null,
            addListener() {},
            removeListener() {},
            addEventListener() {},
            removeEventListener() {},
            dispatchEvent() { return false; },
          };
        }
        return window.__irisOrigMatchMedia(q);
      };
      if (!Object.getOwnPropertyDescriptor(window, '__irisOrigStandaloneDesc')) {
        const desc = Object.getOwnPropertyDescriptor(navigator, 'standalone') || null;
        window.__irisOrigStandaloneDesc = desc;
      }
      try {
        Object.defineProperty(navigator, 'standalone', { configurable: true, get: () => true });
      } catch {}
    } else {
      if (window.__irisOrigMatchMedia) {
        window.matchMedia = window.__irisOrigMatchMedia;
        delete window.__irisOrigMatchMedia;
      }
      if ('__irisOrigStandaloneDesc' in window) {
        try {
          if (window.__irisOrigStandaloneDesc) {
            Object.defineProperty(navigator, 'standalone', window.__irisOrigStandaloneDesc);
          } else {
            delete navigator.standalone;
          }
        } catch {}
        delete window.__irisOrigStandaloneDesc;
      }
    }
    document.dispatchEvent(new Event('fullscreenchange'));
    return true;
  })()`);
  await settleLayout(cdp);
}

async function inspectSafeAreaDom(cdp) {
  return evalJson(cdp, `(() => {
    const round = (n) => Number(n.toFixed(2));
    const innerW = window.innerWidth;
    const innerH = window.innerHeight;
    const docScrollW = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    const docScrollH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    const shell = document.querySelector('.app-shell');
    const grid = document.getElementById('tile-grid');
    const pagBar = document.getElementById('pagination-bar');
    const toast = document.getElementById('toast');
    const fsBtn = document.getElementById('btn-fullscreen');
    const shellCs = shell ? getComputedStyle(shell) : null;
    const gridCs = grid ? getComputedStyle(grid) : null;
    const pagCs = pagBar ? getComputedStyle(pagBar) : null;

    const rectObj = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: round(r.left), top: round(r.top), right: round(r.right), bottom: round(r.bottom), width: round(r.width), height: round(r.height) };
    };
    const isShown = (el) => {
      if (!el) return false;
      let node = el;
      while (node && node.nodeType === 1) {
        if (node.hidden) return false;
        const cs = getComputedStyle(node);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        node = node.parentElement;
      }
      const r = el.getBoundingClientRect();
      return r.width > 0.5 && r.height > 0.5;
    };
    const hitCheck = (el) => {
      if (!el || !isShown(el)) return { visible: false, rect: null, unobscured: false, hit: 'hidden' };
      const r = el.getBoundingClientRect();
      const cx = Math.min(innerW - 1, Math.max(0, r.left + r.width / 2));
      const cy = Math.min(innerH - 1, Math.max(0, r.top + r.height / 2));
      const hit = document.elementFromPoint(cx, cy);
      const unobscured = Boolean(hit && (hit === el || el.contains(hit)));
      return {
        visible: true,
        disabled: Boolean(el.disabled),
        rect: rectObj(el),
        inViewport: r.left >= -1 && r.right <= innerW + 1 && r.top >= -1 && r.bottom <= innerH + 1,
        unobscured,
        hit: hit ? (hit.id || hit.className || hit.tagName) : 'null',
      };
    };

    const tiles = [...document.querySelectorAll('#tile-grid .word-tile')];
    const lastTile = tiles.length ? tiles[tiles.length - 1] : null;
    const pagVisible = isShown(pagBar);
    const toastVisible = isShown(toast);
    return {
      innerWidth: innerW,
      innerHeight: innerH,
      docScrollWidth: docScrollW,
      docScrollHeight: docScrollH,
      docScrollTop: round(window.scrollY || document.documentElement.scrollTop || 0),
      shellPadTop: shellCs ? round(parseFloat(shellCs.paddingTop) || 0) : 0,
      shellPadRight: shellCs ? round(parseFloat(shellCs.paddingRight) || 0) : 0,
      shellPadBottom: shellCs ? round(parseFloat(shellCs.paddingBottom) || 0) : 0,
      shellPadLeft: shellCs ? round(parseFloat(shellCs.paddingLeft) || 0) : 0,
      gridPadBottom: gridCs ? round(parseFloat(gridCs.paddingBottom) || 0) : 0,
      gridClientHeight: grid ? round(grid.clientHeight) : 0,
      gridScrollHeight: grid ? round(grid.scrollHeight) : 0,
      gridScrollTop: grid ? round(grid.scrollTop) : 0,
      tileCount: tiles.length,
      lastTile: lastTile ? {
        ...hitCheck(lastTile),
        label: (lastTile.querySelector('.word-tile-label')?.textContent || '').trim(),
      } : null,
      pagination: {
        visible: pagVisible,
        padBottom: pagCs ? round(parseFloat(pagCs.paddingBottom) || 0) : 0,
        rect: pagVisible ? rectObj(pagBar) : null,
        indicatorText: (document.getElementById('page-indicator')?.textContent || '').trim(),
        prev: hitCheck(document.getElementById('btn-prev-page')),
        next: hitCheck(document.getElementById('btn-next-page')),
      },
      sentence: {
        display: hitCheck(document.getElementById('sentence-display')),
        speak: hitCheck(document.getElementById('btn-speak')),
        undo: hitCheck(document.getElementById('btn-undo')),
        clear: hitCheck(document.getElementById('btn-clear')),
        text: (document.getElementById('sentence-content')?.textContent || '').trim(),
      },
      toast: {
        visible: toastVisible,
        rect: toastVisible ? rectObj(toast) : null,
        text: toastVisible ? (toast.textContent || '').trim() : '',
      },
      fullscreenBtn: {
        exists: Boolean(fsBtn),
        hidden: Boolean(fsBtn?.hidden),
        visible: isShown(fsBtn),
        mode: fsBtn?.getAttribute('data-mode') || '',
        rect: isShown(fsBtn) ? rectObj(fsBtn) : null,
      },
    };
  })()`);
}

function assertSafeAreaCommon(st, label, { expectedMinBottom, expectedBottom = null, requireNoDoublePad = true, requireSentenceInViewport = true } = {}) {
  const errs = [];
  if (!st) return [`${label}: DOM state unavailable`];
  if (st.docScrollWidth > st.innerWidth + 1) {
    errs.push(`${label}: horizontal overflow (${st.docScrollWidth} > ${st.innerWidth})`);
  }
  if (expectedBottom !== null) {
    if (Math.abs(st.shellPadBottom - expectedBottom) > 1) {
      errs.push(`${label}: .app-shell paddingBottom=${st.shellPadBottom}px expected=${expectedBottom}px`);
    }
  } else if (st.shellPadBottom < expectedMinBottom - 0.5) {
    errs.push(`${label}: .app-shell paddingBottom=${st.shellPadBottom}px < min ${expectedMinBottom}px`);
  }
  if (requireNoDoublePad) {
    if (st.gridPadBottom > 16) {
      errs.push(`${label}: #tile-grid paddingBottom=${st.gridPadBottom}px suggests double safe-area padding`);
    }
    if (st.pagination.padBottom > 4) {
      errs.push(`${label}: #pagination-bar paddingBottom=${st.pagination.padBottom}px suggests double safe-area padding`);
    }
  }
  if (requireSentenceInViewport) {
    for (const key of ['speak', 'undo', 'clear']) {
      const ctrl = st.sentence[key];
      if (!ctrl?.visible) {
        errs.push(`${label}: sentence control #btn-${key} not visible`);
        continue;
      }
      if (ctrl.rect.height < 44) {
        errs.push(`${label}: #btn-${key} height=${ctrl.rect.height}px < 44px`);
      }
      if (!ctrl.inViewport) {
        errs.push(`${label}: #btn-${key} outside viewport ${JSON.stringify(ctrl.rect)}`);
      }
      if (!ctrl.unobscured) {
        errs.push(`${label}: #btn-${key} obscured by ${ctrl.hit}`);
      }
    }
  }
  return errs;
}

export async function runSafeAreaAudit({
  cdp,
  viewports = SAFE_AREA_VIEWPORTS,
  captureScreenshots = true,
} = {}) {
  const checks = [];
  const push = (entry) => checks.push(entry);
  const waitResize = () => evalJson(cdp, `new Promise(r => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 160))`);
  const scrollToEnd = async () => {
    await evalJson(cdp, `(() => {
      const grid = document.getElementById('tile-grid');
      if (grid) grid.scrollTop = grid.scrollHeight;
      window.scrollTo(0, document.documentElement.scrollHeight);
      return true;
    })()`);
    await settleLayout(cdp);
  };
  const scrollDocToTop = async () => {
    await evalJson(cdp, `(() => { window.scrollTo(0, 0); return true; })()`);
    await settleLayout(cdp);
  };

  for (const vp of viewports) {
    await applyViewport(cdp, vp);
    await reloadReady(cdp, vp);
    await setAuditTheme(cdp, 'classic');
    await setLanguageSelect(cdp, 'en');
    await setSupportLevelViaUi(cdp, 'full');
    await closeSearchViaUi(cdp);
    await hideToast(cdp);
    console.log(`safe_area audit: ${vp.label}`);

    const insetCases = [
      { id: 'zero', insets: { top: 0, right: 0, bottom: 0, left: 0 }, expectedBottom: vp.minZeroBottomPx, tag: 'zero' },
      { id: `inset${vp.nonzeroInsets.bottom}`, insets: vp.nonzeroInsets, expectedBottom: vp.nonzeroInsets.bottom, tag: `inset${vp.nonzeroInsets.bottom}` },
    ];

    for (const ic of insetCases) {
      const errors = [];
      const metrics = {};
      await setSimulatedSafeAreaInsets(cdp, ic.insets);
      await setSimulatedStandalone(cdp, false);

      // 1) Scrolling mode: verify sentence controls at top, then scroll to final tile
      await scrollDocToTop();
      await setNavigationModeViaUi(cdp, 'scrolling');
      await seedInProgressSentence(cdp);
      await clickTabById(cdp, 'statements');
      await settleLayout(cdp);
      const scrollTopState = await inspectSafeAreaDom(cdp);
      errors.push(...assertSafeAreaCommon(scrollTopState, `${vp.name}/${ic.id}/scroll-top`, { expectedMinBottom: vp.minZeroBottomPx, expectedBottom: ic.expectedBottom }));
      await scrollToEnd();
      const scrollEnd = await inspectSafeAreaDom(cdp);
      metrics.scrollEnd = {
        shellPadBottom: scrollEnd.shellPadBottom,
        gridPadBottom: scrollEnd.gridPadBottom,
        tileCount: scrollEnd.tileCount,
        lastTile: scrollEnd.lastTile,
        docScrollHeight: scrollEnd.docScrollHeight,
        innerHeight: scrollEnd.innerHeight,
        docScrollTop: scrollEnd.docScrollTop,
      };
      // In short landscape, html/body unlocks vertical scroll so scrolling to the final tile
      // naturally scrolls the top bar/sentence bar above the viewport; portrait keeps them pinned.
      errors.push(...assertSafeAreaCommon(scrollEnd, `${vp.name}/${ic.id}/scroll-end`, {
        expectedMinBottom: vp.minZeroBottomPx,
        expectedBottom: ic.expectedBottom,
        requireSentenceInViewport: vp.height > 520,
      }));
      if (!scrollEnd.lastTile?.visible) {
        errors.push(`${vp.name}/${ic.id}/scroll-end: final tile not visible`);
      } else {
        const maxAllowedBottom = scrollEnd.innerHeight - ic.expectedBottom + 1.5;
        if (scrollEnd.lastTile.rect.bottom > maxAllowedBottom) {
          errors.push(`${vp.name}/${ic.id}/scroll-end: final tile "${scrollEnd.lastTile.label}" bottom=${scrollEnd.lastTile.rect.bottom} > safe limit ${maxAllowedBottom}`);
        }
        if (scrollEnd.lastTile.rect.height < 44) {
          errors.push(`${vp.name}/${ic.id}/scroll-end: final tile height=${scrollEnd.lastTile.rect.height} < 44`);
        }
        if (!scrollEnd.lastTile.unobscured) {
          errors.push(`${vp.name}/${ic.id}/scroll-end: final tile obscured by ${scrollEnd.lastTile.hit}`);
        }
      }
      if (captureScreenshots && ic.id !== 'zero') {
        await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `safe_area__${vp.name}__${ic.tag}-scroll-end.png`));
      }

      // 2) Paging mode: navigate to page 2, verify bottom controls & hit targets above safe bottom
      await scrollDocToTop();
      await setNavigationModeViaUi(cdp, 'paging');
      await clickTabById(cdp, 'statements');
      await settleLayout(cdp);
      const pagedOk = await evalJson(cdp, `(() => {
        const next = document.getElementById('btn-next-page');
        if (!next || next.disabled) return false;
        next.click();
        return true;
      })()`);
      await settleLayout(cdp);
      if (vp.height <= 520) await scrollToEnd();
      const paging = await inspectSafeAreaDom(cdp);
      metrics.paging = {
        shellPadBottom: paging.shellPadBottom,
        pagination: paging.pagination,
        docScrollHeight: paging.docScrollHeight,
        innerHeight: paging.innerHeight,
      };
      errors.push(...assertSafeAreaCommon(paging, `${vp.name}/${ic.id}/paging`, { expectedMinBottom: vp.minZeroBottomPx, expectedBottom: ic.expectedBottom }));
      if (!pagedOk || !paging.pagination.visible) {
        errors.push(`${vp.name}/${ic.id}/paging: pagination bar not visible or could not advance`);
      } else {
        const maxAllowedBottom = paging.innerHeight - ic.expectedBottom + 1.5;
        if (paging.pagination.rect.bottom > maxAllowedBottom) {
          errors.push(`${vp.name}/${ic.id}/paging: #pagination-bar bottom=${paging.pagination.rect.bottom} > safe limit ${maxAllowedBottom}`);
        }
        for (const btnKey of ['prev', 'next']) {
          const b = paging.pagination[btnKey];
          if (!b?.visible) errors.push(`${vp.name}/${ic.id}/paging: #btn-${btnKey}-page not visible`);
          else {
            if (b.rect.height < 44) errors.push(`${vp.name}/${ic.id}/paging: #btn-${btnKey}-page height=${b.rect.height} < 44`);
            if (!b.inViewport) errors.push(`${vp.name}/${ic.id}/paging: #btn-${btnKey}-page outside viewport ${JSON.stringify(b.rect)}`);
            if (!b.unobscured) errors.push(`${vp.name}/${ic.id}/paging: #btn-${btnKey}-page obscured by ${b.hit}`);
          }
        }
      }
      if (captureScreenshots) {
        await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `safe_area__${vp.name}__${ic.tag}-paging.png`));
      }

      // 3) Toast clearance above safe bottom & pagination bar (nonzero inset)
      if (ic.id !== 'zero') {
        await evalJson(cdp, `(() => {
          const t = document.getElementById('toast');
          if (t) { t.textContent = ${JSON.stringify(IPHONE_FULLSCREEN_TIP)}; t.hidden = false; }
          return true;
        })()`);
        await settleLayout(cdp);
        const toasted = await inspectSafeAreaDom(cdp);
        metrics.toast = toasted.toast;
        if (!toasted.toast.visible) {
          errors.push(`${vp.name}/${ic.id}/toast: #toast did not become visible`);
        } else {
          const maxAllowedBottom = toasted.innerHeight - ic.expectedBottom + 1.5;
          if (toasted.toast.rect.bottom > maxAllowedBottom) {
            errors.push(`${vp.name}/${ic.id}/toast: #toast bottom=${toasted.toast.rect.bottom} overlaps safe area limit ${maxAllowedBottom}`);
          }
          if (toasted.pagination.visible && toasted.toast.rect.bottom > toasted.pagination.rect.top + 1) {
            errors.push(`${vp.name}/${ic.id}/toast: #toast bottom=${toasted.toast.rect.bottom} overlaps #pagination-bar top=${toasted.pagination.rect.top}`);
          }
        }
        if (captureScreenshots && vp.name === 'phone-390') {
          await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `safe_area__${vp.name}__${ic.tag}-toast.png`));
        }
        await hideToast(cdp);
      }

      // 4) Browser chrome height change + fullscreen enter/exit (nonzero inset)
      if (ic.id !== 'zero') {
        await scrollDocToTop();
        const pageBeforeChrome = paging.pagination.indicatorText;
        await applyViewport(cdp, { ...vp, height: vp.chromeHiddenHeight });
        await waitResize();
        if (vp.height <= 520) await scrollToEnd();
        const chromeHidden = await inspectSafeAreaDom(cdp);
        metrics.chromeHidden = {
          innerHeight: chromeHidden.innerHeight,
          paginationRect: chromeHidden.pagination.rect,
          indicatorText: chromeHidden.pagination.indicatorText,
        };
        errors.push(...assertSafeAreaCommon(chromeHidden, `${vp.name}/${ic.id}/chrome-hidden`, { expectedMinBottom: vp.minZeroBottomPx, expectedBottom: ic.expectedBottom }));
        if (chromeHidden.pagination.indicatorText !== pageBeforeChrome) {
          errors.push(`${vp.name}/${ic.id}/chrome-hidden: pagination changed (${pageBeforeChrome} -> ${chromeHidden.pagination.indicatorText})`);
        }
        if (chromeHidden.pagination.visible && chromeHidden.pagination.rect.bottom > chromeHidden.innerHeight - ic.expectedBottom + 1.5) {
          errors.push(`${vp.name}/${ic.id}/chrome-hidden: #pagination-bar overlapped safe area`);
        }

        await applyViewport(cdp, vp);
        await waitResize();
        await scrollDocToTop();

        // Fullscreen entry/exit check
        await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
        await waitForFullscreenSettled(cdp, true);
        if (vp.height <= 520) await scrollToEnd();
        const fsEntered = await inspectSafeAreaDom(cdp);
        metrics.fsEntered = {
          shellPadBottom: fsEntered.shellPadBottom,
          paginationRect: fsEntered.pagination.rect,
          indicatorText: fsEntered.pagination.indicatorText,
        };
        errors.push(...assertSafeAreaCommon(fsEntered, `${vp.name}/${ic.id}/fs-enter`, { expectedMinBottom: vp.minZeroBottomPx, expectedBottom: ic.expectedBottom }));
        if (fsEntered.pagination.visible && fsEntered.pagination.rect.bottom > fsEntered.innerHeight - ic.expectedBottom + 1.5) {
          errors.push(`${vp.name}/${ic.id}/fs-enter: #pagination-bar overlapped safe area`);
        }

        const isFsNow = await evalJson(cdp, `Boolean(document.fullscreenElement || document.webkitFullscreenElement)`);
        if (isFsNow) {
          await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
          await waitForFullscreenSettled(cdp, false);
        }
        if (vp.height <= 520) await scrollToEnd();
        const fsExited = await inspectSafeAreaDom(cdp);
        errors.push(...assertSafeAreaCommon(fsExited, `${vp.name}/${ic.id}/fs-exit`, { expectedMinBottom: vp.minZeroBottomPx, expectedBottom: ic.expectedBottom }));

        // 5) Standalone mode with nonzero inset: fullscreen/install tip suppressed, bottom controls protected
        await setSimulatedStandalone(cdp, true);
        if (vp.height <= 520) await scrollToEnd();
        const standalone = await inspectSafeAreaDom(cdp);
        metrics.standalone = {
          fullscreenHidden: standalone.fullscreenBtn.hidden,
          fullscreenVisible: standalone.fullscreenBtn.visible,
          shellPadBottom: standalone.shellPadBottom,
          paginationRect: standalone.pagination.rect,
        };
        if (!standalone.fullscreenBtn.hidden || standalone.fullscreenBtn.visible) {
          errors.push(`${vp.name}/${ic.id}/standalone: #btn-fullscreen should be hidden in standalone mode`);
        }
        errors.push(...assertSafeAreaCommon(standalone, `${vp.name}/${ic.id}/standalone`, { expectedMinBottom: vp.minZeroBottomPx, expectedBottom: ic.expectedBottom }));
        if (standalone.pagination.visible && standalone.pagination.rect.bottom > standalone.innerHeight - ic.expectedBottom + 1.5) {
          errors.push(`${vp.name}/${ic.id}/standalone: #pagination-bar overlapped safe area`);
        }
        if (captureScreenshots) {
          await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `safe_area__${vp.name}__standalone-${ic.tag}.png`));
        }
        await setSimulatedStandalone(cdp, false);
      }

      push({
        id: `safe_area:${vp.name}:${ic.id}`,
        theme: 'classic',
        viewport: vp.name,
        kind: 'safe_area',
        passed: errors.length === 0,
        errors,
        metrics,
      });
    }

    await setSimulatedSafeAreaInsets(cdp, null);
    await setSimulatedStandalone(cdp, false);
    await setNavigationModeViaUi(cdp, 'scrolling');
    await scrollDocToTop();
  }

  return checks;
}

export function optionMatchesQuery(label, query) {
  const text = String(label || '').trim();
  const q = String(query || '').trim().toLowerCase();
  const use = text.match(/^Use "(.*)"$/);
  if (use) return use[1].toLowerCase() === q;
  const key = text.toLowerCase().replace(/\s+/g, ' ');
  if (!q) return false;
  // searchVocabulary() returns prefix, word-prefix, and (for 2+ letters) contains matches.
  return key.startsWith(q)
    || key.split(' ').some(word => word.startsWith(q))
    || (q.length >= 2 && key.includes(q));
}

export function committedOptionText(option) {
  if (!option) return '';
  if (option.insertText) return String(option.insertText);
  const use = String(option.text || '').match(/^Use "(.*)"$/);
  return use ? use[1] : String(option.text || '');
}

export function letterAlphabetErrors(dom, label, { requireVerticalScroll = false, allowPreview = false } = {}) {
  const errors = [];
  if (!dom) return [`${label}: missing inline-filter DOM`];
  if (dom.letterCount !== 26) {
    errors.push(`${label}: expected 26 .grid-letter-btn keys, got ${dom.letterCount}`);
  }
  const letters = Array.isArray(dom.letters) ? dom.letters.join('') : '';
  const order = Array.isArray(dom.letterOrder) ? dom.letterOrder.join('') : '';
  if (letters !== INLINE_FILTER_ALPHABET || order !== INLINE_FILTER_ALPHABET) {
    errors.push(`${label}: expected A–Z in order, got labels=${JSON.stringify(letters)} data=${JSON.stringify(order)}`);
  }
  if ((dom.tileCount || 0) !== 0) {
    errors.push(`${label}: #tile-grid still has ${dom.tileCount} .word-tile elements`);
  }
  if (!dom.letterAlphabet || dom.view !== 'letters') {
    errors.push(`${label}: expected letter alphabet view, got class=${dom.letterAlphabet} view=${JSON.stringify(dom.view)}`);
  }
  const minW = INLINE_FILTER_LETTER_WIDTH_PX - 1.5;
  const maxW = INLINE_FILTER_LETTER_WIDTH_PX + 2;
  const minH = INLINE_FILTER_LETTER_HEIGHT_PX - 1.5;
  const maxH = INLINE_FILTER_LETTER_HEIGHT_PX + 2;
  if ((dom.minLetterWidth || 0) < minW || (dom.maxLetterWidth || 0) > maxW
      || (dom.minLetterHeight || 0) < minH || (dom.maxLetterHeight || 0) > maxH) {
    errors.push(`${label}: letter buttons not ~${INLINE_FILTER_LETTER_WIDTH_PX}×${INLINE_FILTER_LETTER_HEIGHT_PX} (w=${dom.minLetterWidth}-${dom.maxLetterWidth}, h=${dom.minLetterHeight}-${dom.maxLetterHeight})`);
  }
  if ((dom.letterRowCount || 0) < 2) {
    errors.push(`${label}: letter buttons did not wrap (rows=${dom.letterRowCount})`);
  }
  if (!String(dom.letterGridTemplateColumns || '').includes(`${INLINE_FILTER_LETTER_WIDTH_PX}px`)) {
    errors.push(`${label}: letter grid columns are not ${INLINE_FILTER_LETTER_WIDTH_PX}px (${dom.letterGridTemplateColumns})`);
  }
  const overflowY = String(dom.letterOverflowY || '');
  if (overflowY !== 'auto' && overflowY !== 'scroll') {
    errors.push(`${label}: letter grid is not vertically scrollable (overflow-y=${JSON.stringify(dom.letterOverflowY)})`);
  }
  if (requireVerticalScroll && !((dom.letterScrollHeight || 0) > (dom.letterClientHeight || 0) + 1 && (dom.letterScrolledTo || 0) > 0)) {
    errors.push(`${label}: letter grid did not scroll vertically (scrollHeight=${dom.letterScrollHeight}, clientHeight=${dom.letterClientHeight}, scrolledTo=${dom.letterScrolledTo})`);
  }
  if (dom.groupsPresent || dom.letterStripPresent || (dom.legacyLetterBtnCount || 0) > 0 || dom.groupsVisible) {
    errors.push(`${label}: removed letter-strip UI still present (groups=${dom.groupsPresent}, strip=${dom.letterStripPresent}, legacy=${dom.legacyLetterBtnCount})`);
  }
  if (dom.paginationShown) {
    errors.push(`${label}: word-result pagination visible while the alphabet is up (hidden=${dom.paginationHidden}, display=${dom.paginationDisplay})`);
  }
  if (!dom.searching || !dom.filtering) {
    errors.push(`${label}: type-a-letter mode is not active (searching=${dom.searching}, filtering=${dom.filtering})`);
  }
  if (!dom.searchBarVisible) errors.push(`${label}: #search-bar not visible`);
  if (!dom.wordStripPresent) errors.push(`${label}: #search-word-options missing`);
  if ((dom.wordStripChildCount || 0) !== (dom.wordOptionCount || 0)) {
    errors.push(`${label}: #search-word-options has non-word children (${dom.wordStripChildCount} children, ${dom.wordOptionCount} .search-word-option)`);
  }
  if (!/word/i.test(dom.wordStripLabel || '')) {
    errors.push(`${label}: word strip aria-label should name words, got ${JSON.stringify(dom.wordStripLabel)}`);
  }
  if (dom.backVisible) {
    errors.push(`${label}: legacy #btn-search-back must not be present (Universal Top Undo owns backspace)`);
  }
  if (!dom.doneVisible || !dom.lettersPrevVisible || !dom.lettersNextVisible) {
    errors.push(`${label}: side-strip controls missing (done=${dom.doneVisible}, prev=${dom.lettersPrevVisible}, next=${dom.lettersNextVisible})`);
  }
  if (!dom.keyboardPresent) errors.push(`${label}: #btn-native-keyboard missing`);
  if ((dom.innerWidth || 0) <= 720 && !dom.keyboardVisible) {
    errors.push(`${label}: device-keyboard toggle hidden on a phone-width viewport`);
  }
  if (dom.docScrollWidth > dom.innerWidth + 1) {
    errors.push(`${label}: horizontal overflow scrollWidth=${dom.docScrollWidth} > innerWidth=${dom.innerWidth}`);
  }
  if (!allowPreview && dom.previewVisible) errors.push(`${label}: #word-preview-bar opened while the alphabet is up`);
  return errors;
}

export function starterOptionErrors(dom, label) {
  const errors = [];
  const labels = Array.isArray(dom?.wordOptionLabels) ? dom.wordOptionLabels : [];
  if (labels.length < 8) {
    errors.push(`${label}: expected starter word options, got ${labels.length} (${JSON.stringify(labels.slice(0, 8))})`);
  }
  const missing = INLINE_FILTER_STARTERS.filter(word => !labels.includes(word));
  if (missing.length) errors.push(`${label}: starter suggestions missing ${JSON.stringify(missing)}`);
  if (labels.some(text => /^Use "/.test(text))) errors.push(`${label}: Use "<typed>" shown before any letter`);
  if (labels.length >= 26 && labels.every(text => /^[A-Za-z]$/.test(text))) {
    errors.push(`${label}: side strip is still A–Z letters`);
  }
  return errors;
}

export function matchOptionErrors(dom, query, label) {
  const errors = [];
  const labels = Array.isArray(dom?.wordOptionLabels) ? dom.wordOptionLabels : [];
  if (labels.length < 1) {
    errors.push(`${label}: no word options for ${JSON.stringify(query)}`);
    return errors;
  }
  const bad = labels.filter(text => !optionMatchesQuery(text, query));
  if (bad.length) {
    errors.push(`${label}: word options do not match ${JSON.stringify(query)}: ${JSON.stringify(bad.slice(0, 6))}`);
  }
  const wide = (dom.innerWidth || 0) > 900;
  const needsScroll = labels.length >= (wide ? 24 : 8);
  if (needsScroll && !((dom.wordStripScrollWidth || 0) > (dom.wordStripClientWidth || 0) + 1)) {
    errors.push(`${label}: word strip does not scroll (scrollWidth=${dom.wordStripScrollWidth}, clientWidth=${dom.wordStripClientWidth}, options=${labels.length})`);
  }
  return errors;
}

function pushWordAddedErrors(errors, dom, committed, label) {
  const key = normalizeKey(committed || '');
  const sentenceKey = normalizeKey(dom?.sentence || '');
  if (!committed) {
    errors.push(`${label}: no word option to add`);
  } else if (!key || !sentenceKey.includes(key)) {
    errors.push(`${label}: "${committed}" was not appended (got ${JSON.stringify(dom?.sentence)})`);
  }
  if (dom?.sentenceIsButton !== true) errors.push(`${label}: #sentence-display is not a button`);
  if (dom?.inlineValue) errors.push(`${label}: filter not cleared (${JSON.stringify(dom?.inlineValue)})`);
  if (dom?.filtering || dom?.searching) {
    errors.push(`${label}: filter stayed active (filtering=${dom?.filtering}, searching=${dom?.searching})`);
  }
  if (dom?.clearVisible) errors.push(`${label}: clear button stayed visible`);
  if (dom?.searchBarVisible || dom?.searchBarHidden === false) errors.push(`${label}: #search-bar stayed open`);
  if (dom?.previewVisible) errors.push(`${label}: preview opened on 1-tap add`);
  if (dom?.view !== 'next' || dom?.activeTab !== 'next') {
    errors.push(`${label}: did not return to Next Words (view=${JSON.stringify(dom?.view)}, tab=${JSON.stringify(dom?.activeTab)})`);
  }
  if (!String(dom?.badge || '').startsWith('After "')) {
    errors.push(`${label}: expected After badge, got ${JSON.stringify(dom?.badge)}`);
  }
  if ((dom?.tileCount || 0) < 1 || (dom?.letterCount || 0) > 0) {
    errors.push(`${label}: word grid not restored (tiles=${dom?.tileCount}, letters=${dom?.letterCount})`);
  }
}

function pushFilterClosedErrors(errors, dom, label, sentenceBefore = null) {
  if (dom?.inlineValue) errors.push(`${label}: filter not cleared (${JSON.stringify(dom.inlineValue)})`);
  if (dom?.filtering || dom?.searching) errors.push(`${label}: type-a-letter stayed open`);
  if (dom?.searchBarVisible || dom?.searchBarHidden === false) errors.push(`${label}: #search-bar stayed open`);
  if ((dom?.letterCount || 0) > 0) errors.push(`${label}: alphabet still showing`);
  if ((dom?.tileCount || 0) < 1) errors.push(`${label}: word grid not restored`);
  if (sentenceBefore !== null && normalizeKey(dom?.sentence || '') !== normalizeKey(sentenceBefore)) {
    errors.push(`${label}: sentence changed (${JSON.stringify(sentenceBefore)} -> ${JSON.stringify(dom?.sentence)})`);
  }
}

async function pressInlineFilterKey(cdp, key) {
  return evalJson(cdp, `(() => {
    const inp = document.getElementById('inline-letter-input');
    if (!inp) return false;
    inp.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true }));
    return true;
  })()`);
}

async function readFirstWordOption(cdp) {
  return evalJson(cdp, `(() => {
    const btn = document.querySelector('#search-word-options .search-word-option');
    if (!btn) return null;
    return { text: (btn.textContent || '').trim(), insertText: btn.dataset.insertText || '' };
  })()`);
}

async function tapWordOption(cdp, patternSource = null) {
  await evalJson(cdp, `new Promise(r => setTimeout(r, 340))`);
  return evalJson(cdp, `(() => {
    const buttons = [...document.querySelectorAll('#search-word-options .search-word-option')];
    const pattern = ${patternSource == null ? 'null' : JSON.stringify(patternSource)};
    const re = pattern ? new RegExp(pattern) : null;
    const btn = re ? buttons.find(el => re.test((el.textContent || '').trim())) : buttons[0];
    if (!btn) return null;
    const text = (btn.textContent || '').trim();
    const insertText = btn.dataset.insertText || '';
    btn.click();
    return { text, insertText };
  })()`);
}

async function inspectInlineFilterDom(cdp) {
  return evalJson(cdp, `(() => {
    const shown = (el) => {
      if (!el) return false;
      let node = el;
      while (node && node.nodeType === 1) {
        if (node.hidden) return false;
        const cs = getComputedStyle(node);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        node = node.parentElement;
      }
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };
    const grid = document.getElementById('tile-grid');
    const tiles = [...document.querySelectorAll('#tile-grid .word-tile')];
    const labels = tiles.map(t => (t.querySelector('.word-tile-label')?.textContent || '').trim());
    const rects = tiles.map(t => t.getBoundingClientRect());
    const heights = rects.map(r => r.height);
    const widths = rects.map(r => r.width);
    const inline = document.getElementById('inline-letter-input');
    const clearBtn = document.getElementById('btn-inline-filter-clear');
    const preview = document.getElementById('word-preview-bar');
    const searchBar = document.getElementById('search-bar');
    const groups = document.getElementById('search-letter-groups');
    const letterStrip = document.getElementById('search-letters');
    const letterBtns = [...document.querySelectorAll('#tile-grid .grid-letter-btn')];
    const letterLabels = letterBtns.map(b => (b.querySelector('.grid-letter-label')?.textContent || '').trim());
    const letterRects = letterBtns.map(b => b.getBoundingClientRect());
    const letterWidths = letterRects.map(r => r.width);
    const letterHeights = letterRects.map(r => r.height);
    const letterRowCount = new Set(letterRects.map(r => Math.round(r.top))).size;
    const gridCs = grid ? getComputedStyle(grid) : null;
    let letterScrolledTo = 0;
    if (grid) {
      const maxScroll = Math.max(0, grid.scrollHeight - grid.clientHeight);
      if (maxScroll > 0) {
        const prevTop = grid.scrollTop;
        grid.scrollTop = Math.min(80, maxScroll);
        letterScrolledTo = grid.scrollTop;
        grid.scrollTop = prevTop;
      }
    }
    const pagination = document.getElementById('pagination-bar');
    const wordStrip = document.getElementById('search-word-options');
    const wordOptions = [...document.querySelectorAll('#search-word-options .search-word-option')];
    const letterInputs = [...document.querySelectorAll('.app-shell input')].filter(shown);
    const sentenceBtn = document.getElementById('sentence-display');
    const sentence = (document.getElementById('sentence-content')?.textContent || '').trim();
    const sentenceContent = document.getElementById('sentence-content');
    const sentenceContentStyle = sentenceContent ? getComputedStyle(sentenceContent) : null;
    const sentenceContentRect = sentenceContent ? sentenceContent.getBoundingClientRect() : null;
    const inlineRect = inline ? inline.getBoundingClientRect() : null;
    const inlineWrap = document.querySelector('.inline-filter-wrap');
    const inlineWrapRect = inlineWrap ? inlineWrap.getBoundingClientRect() : null;
    return {
      inlineValue: inline ? inline.value : null,
      inlineShown: shown(inline),
      inlineHeight: inlineRect ? Number(inlineRect.height.toFixed(2)) : 0,
      inlineWidth: inlineRect ? Number(inlineRect.width.toFixed(2)) : 0,
      inlineWrapWidth: inlineWrapRect ? Number(inlineWrapRect.width.toFixed(2)) : 0,
      filtering: document.body.classList.contains('is-filtering'),
      searching: document.body.classList.contains('is-searching'),
      badge: (document.getElementById('mode-badge')?.textContent || '').trim(),
      tileCount: tiles.length,
      labels,
      selectedTileCount: tiles.filter(t => t.classList.contains('is-selected')).length,
      minTileHeight: heights.length ? Number(Math.min(...heights).toFixed(2)) : 0,
      minTileWidth: widths.length ? Number(Math.min(...widths).toFixed(2)) : 0,
      view: grid?.dataset.view || '',
      activeTab: document.querySelector('#category-tabs .tab-btn.is-active')?.dataset.tabId || '',
      sentence,
      sentenceIsButton: sentenceBtn?.tagName === 'BUTTON',
      sentenceDisplayWidth: sentenceBtn ? Number(sentenceBtn.getBoundingClientRect().width.toFixed(2)) : 0,
      sentenceDisplayHeight: sentenceBtn ? Number(sentenceBtn.getBoundingClientRect().height.toFixed(2)) : 0,
      sentenceScrollWidth: sentenceBtn ? sentenceBtn.scrollWidth : 0,
      sentenceClientWidth: sentenceBtn ? sentenceBtn.clientWidth : 0,
      sentenceScrollHeight: sentenceBtn ? sentenceBtn.scrollHeight : 0,
      sentenceClientHeight: sentenceBtn ? sentenceBtn.clientHeight : 0,
      sentenceContentHeight: sentenceContentRect ? Number(sentenceContentRect.height.toFixed(2)) : 0,
      sentenceLineHeight: sentenceContentStyle ? Number.parseFloat(sentenceContentStyle.lineHeight) || 0 : 0,
      previewVisible: shown(preview),
      previewAddVisible: shown(document.getElementById('btn-preview-add')),
      hasWordPreview: document.body.classList.contains('has-word-preview'),
      searchBarVisible: shown(searchBar),
      searchBarHidden: Boolean(!searchBar || searchBar.hidden),
      groupsVisible: shown(groups),
      groupsPresent: Boolean(groups),
      letterStripPresent: Boolean(letterStrip),
      legacyLetterBtnCount: document.querySelectorAll('.search-letter-btn, .letter-group-btn').length,
      letterCount: letterBtns.length,
      letters: letterLabels,
      letterOrder: letterBtns.map(b => b.dataset.letter || ''),
      minLetterWidth: letterWidths.length ? Number(Math.min(...letterWidths).toFixed(2)) : 0,
      maxLetterWidth: letterWidths.length ? Number(Math.max(...letterWidths).toFixed(2)) : 0,
      minLetterHeight: letterHeights.length ? Number(Math.min(...letterHeights).toFixed(2)) : 0,
      maxLetterHeight: letterHeights.length ? Number(Math.max(...letterHeights).toFixed(2)) : 0,
      letterRowCount,
      letterOverflowY: gridCs ? gridCs.overflowY : '',
      letterGridTemplateColumns: gridCs ? gridCs.gridTemplateColumns : '',
      letterScrollHeight: grid ? grid.scrollHeight : 0,
      letterClientHeight: grid ? grid.clientHeight : 0,
      letterScrolledTo,
      letterAlphabet: Boolean(grid && grid.classList.contains('is-letter-alphabet')),
      paginationShown: shown(pagination),
      paginationHidden: Boolean(!pagination || pagination.hidden),
      paginationDisplay: pagination ? getComputedStyle(pagination).display : '',
      wordOptionCount: wordOptions.length,
      selectedWordOptions: wordOptions.filter(b => b.matches('.is-selected[aria-pressed="true"]')).map(b => b.textContent.trim()),
      wordOptionLabels: wordOptions.map(b => (b.textContent || '').trim()),
      wordOptionInserts: wordOptions.map(b => b.dataset.insertText || ''),
      wordStripChildCount: wordStrip ? wordStrip.children.length : 0,
      wordStripLabel: wordStrip ? (wordStrip.getAttribute('aria-label') || '') : '',
      wordStripScrollWidth: wordStrip ? wordStrip.scrollWidth : 0,
      wordStripClientWidth: wordStrip ? wordStrip.clientWidth : 0,
      wordStripPresent: Boolean(wordStrip),
      backVisible: shown(document.getElementById('btn-search-back')),
      doneVisible: shown(document.getElementById('btn-search-close')),
      lettersPrevVisible: shown(document.getElementById('btn-letters-prev')),
      lettersNextVisible: shown(document.getElementById('btn-letters-next')),
      keyboardPresent: Boolean(document.getElementById('btn-native-keyboard')),
      keyboardVisible: shown(document.getElementById('btn-native-keyboard')),
      keyboardPressed: document.getElementById('btn-native-keyboard')?.getAttribute('aria-pressed') || '',
      previewAddText: (document.getElementById('btn-preview-add')?.textContent || '').trim(),
      letterInputCount: letterInputs.length,
      clearVisible: shown(clearBtn),
      clearHidden: Boolean(!clearBtn || clearBtn.hidden),
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      docScrollWidth: document.documentElement.scrollWidth,
    };
  })()`);
}

export async function runInlineLetterFilterAudit({
  cdp,
  viewports = INLINE_FILTER_VIEWPORTS,
  captureScreenshots = true,
} = {}) {
  const checks = [];
  const needed = [
    [390, 690],
    [768, 820],
    [1366, 768],
  ];
  for (const [width, height] of needed) {
    if (!viewports.some(vp => vp.width === width && vp.height === height)) {
      throw new Error(`Inline filter audit missing ${width}×${height} viewport`);
    }
  }

  for (const vp of viewports) {
    const errors = [];
    console.log(`inline_filter audit: ${vp.label}`);
    await evalJson(cdp, `(() => { localStorage.clear(); return true; })()`);
    await applyViewport(cdp, vp);
    await reloadReady(cdp, vp);
    await setAuditTheme(cdp, 'classic');
    await setLanguageSelect(cdp, 'en');
    await closeSearchViaUi(cdp);
    await clearSentence(cdp);
    await hideToast(cdp);
    await evalJson(cdp, `(() => {
      const btn = document.getElementById('btn-preview-mode');
      if (btn && btn.getAttribute('aria-pressed') === 'true') btn.click();
      return true;
    })()`);
    await clickTabById(cdp, 'starters');
    await settleLayout(cdp);

    const phoneScroll = vp.width <= 430;
    await evalJson(cdp, `(() => { document.getElementById('inline-letter-input')?.click(); return true; })()`);
    await settleLayout(cdp);
    const opened = await inspectInlineFilterDom(cdp);
    if (opened?.inlineValue) {
      errors.push(`Opened picker expected an empty filter, got ${JSON.stringify(opened.inlineValue)}`);
    }
    if (!opened?.inlineShown || (opened?.inlineHeight || 0) < 44) {
      errors.push(`#inline-letter-input not a large bedside target (shown=${opened?.inlineShown}, height=${opened?.inlineHeight})`);
    }
    if (opened?.badge !== 'Find Word or Name') {
      errors.push(`Expected Find Word or Name badge, got ${JSON.stringify(opened?.badge)}`);
    }
    if (opened?.clearVisible) errors.push('#btn-inline-filter-clear visible before any letter');
    if (opened?.letterInputCount !== 1) {
      errors.push(`Expected exactly 1 letter box when the picker opens, got ${opened?.letterInputCount}`);
    }
    errors.push(...letterAlphabetErrors(opened, 'Open', { requireVerticalScroll: phoneScroll }));
    errors.push(...starterOptionErrors(opened, 'Open'));
    if (captureScreenshots) {
      await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `inline_filter__${vp.name}__opened.png`));
    }

    const typed = await setInlineFilterValue(cdp, 'ea');
    await settleLayout(cdp);
    const typedEa = await inspectInlineFilterDom(cdp);
    if (!typed?.ok) errors.push('Could not focus #inline-letter-input');
    if (typedEa?.inlineValue !== 'ea') {
      errors.push(`#inline-letter-input expected "ea", got ${JSON.stringify(typedEa?.inlineValue)}`);
    }
    if (!typedEa?.clearVisible) errors.push('#btn-inline-filter-clear stayed hidden after typing ea');
    errors.push(...letterAlphabetErrors(typedEa, 'Typed ea', { requireVerticalScroll: phoneScroll }));
    errors.push(...matchOptionErrors(typedEa, 'ea', 'Typed ea'));

    await evalJson(cdp, `(() => { document.getElementById('btn-undo')?.click(); return true; })()`);
    await settleLayout(cdp);
    const backed = await inspectInlineFilterDom(cdp);
    if (backed?.inlineValue !== 'e') {
      errors.push(`Backspace expected "e", got ${JSON.stringify(backed?.inlineValue)}`);
    }
    errors.push(...letterAlphabetErrors(backed, 'Backspace', { requireVerticalScroll: phoneScroll }));
    errors.push(...matchOptionErrors(backed, 'e', 'Backspace'));

    await evalJson(cdp, `(() => { document.getElementById('btn-inline-filter-clear')?.click(); return true; })()`);
    await settleLayout(cdp);
    const cleared = await inspectInlineFilterDom(cdp);
    if (cleared?.inlineValue) errors.push(`Clear left ${JSON.stringify(cleared.inlineValue)} in the filter`);
    if (!cleared?.searchBarVisible) errors.push('Clear closed the picker instead of emptying the filter');
    if (cleared?.clearVisible) errors.push('#btn-inline-filter-clear stayed visible after clear');
    errors.push(...letterAlphabetErrors(cleared, 'Clear', { requireVerticalScroll: phoneScroll }));
    errors.push(...starterOptionErrors(cleared, 'Clear'));

    const retyped = await setInlineFilterValue(cdp, 'e');
    await settleLayout(cdp);
    const filtered = await inspectInlineFilterDom(cdp);
    if (!retyped?.ok || filtered?.inlineValue !== 'e') {
      errors.push(`#inline-letter-input expected "e" before the word tap, got ${JSON.stringify(filtered?.inlineValue)}`);
    }
    if (filtered?.badge !== 'Find: "e"') {
      errors.push(`Expected Find badge, got ${JSON.stringify(filtered?.badge)}`);
    }
    if (filtered?.letterInputCount !== 1) {
      errors.push(`Expected exactly 1 letter box while typing, got ${filtered?.letterInputCount}`);
    }
    errors.push(...letterAlphabetErrors(filtered, 'Typed e', { requireVerticalScroll: phoneScroll }));
    errors.push(...matchOptionErrors(filtered, 'e', 'Typed e'));
    const labels = Array.isArray(filtered?.wordOptionLabels) ? filtered.wordOptionLabels : [];
    if (captureScreenshots) {
      await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `inline_filter__${vp.name}__typed-e.png`));
    }

    const tappedOption = await tapWordOption(cdp);
    const tapped = committedOptionText(tappedOption);
    await settleLayout(cdp);
    const after = await inspectInlineFilterDom(cdp);
    pushWordAddedErrors(errors, after, tapped, 'Word option');
    const afterLabels = Array.isArray(after?.labels) ? after.labels : [];

    if (captureScreenshots) {
      await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `inline_filter__${vp.name}__added.png`));
    }

    // Long answer-starter sentence: the idle compact inline filter must leave the sentence readable.
    await clearSentence(cdp);
    const longSentenceSteps = ['What', 'are', 'our', 'options'];
    const longSentenceBuildError = [];
    for (let si = 0; si < longSentenceSteps.length; si++) {
      const stepLabel = longSentenceSteps[si];
      const hit = await clickTileAcrossApp(cdp, stepLabel, 'questions', si, 'en');
      if (!hit) {
        longSentenceBuildError.push(`Missing tile "${stepLabel}" on long-sentence step ${si + 1}`);
        break;
      }
      await settleLayout(cdp);
    }
    await evalJson(cdp, `(() => {
      const inp = document.getElementById('inline-letter-input');
      if (inp) inp.blur();
      return true;
    })()`);
    await settleLayout(cdp);
    const longDom = await inspectInlineFilterDom(cdp);
    const expectedLongSentence = formatLocalizedSentence(longSentenceSteps, 'en');
    const longErrors = [...longSentenceBuildError];
    if (longDom?.sentence !== expectedLongSentence) {
      longErrors.push(`Long sentence expected "${expectedLongSentence}", got ${JSON.stringify(longDom?.sentence)}`);
    }
    if (longDom?.sentenceIsButton !== true) longErrors.push('#sentence-display is not a button for the long sentence');
    if (longDom?.inlineValue !== '') longErrors.push(`Inline filter not empty in idle state: ${JSON.stringify(longDom?.inlineValue)}`);
    if (longDom?.filtering) longErrors.push('body.is-filtering stayed on in idle long-sentence state');
    if ((longDom?.inlineHeight || 0) < 44) {
      longErrors.push(`Idle #inline-letter-input is not >= 44px tall: ${longDom?.inlineHeight}px`);
    }
    if ((longDom?.inlineWidth || 0) < 44) {
      longErrors.push(`Idle #inline-letter-input is not >= 44px wide: ${longDom?.inlineWidth}px`);
    }
    if ((longDom?.inlineWrapWidth || 0) < 44) {
      longErrors.push(`Idle .inline-filter-wrap is not >= 44px wide: ${longDom?.inlineWrapWidth}px`);
    }
    const sentenceHorizontalOk = (longDom?.sentenceScrollWidth || 0) <= (longDom?.sentenceClientWidth || 0) + 1;
    const sentenceVerticalOk = (longDom?.sentenceScrollHeight || 0) <= (longDom?.sentenceClientHeight || 0) + 1;
    if (!sentenceHorizontalOk || !sentenceVerticalOk) {
      longErrors.push(
        `#sentence-display clipped the long sentence (scrollWidth=${longDom?.sentenceScrollWidth}, clientWidth=${longDom?.sentenceClientWidth}, scrollHeight=${longDom?.sentenceScrollHeight}, clientHeight=${longDom?.sentenceClientHeight}, contentHeight=${longDom?.sentenceContentHeight}, lineHeight=${longDom?.sentenceLineHeight})`
      );
    }
    if (longDom && longDom.docScrollWidth > longDom.innerWidth + 1) {
      longErrors.push(`Horizontal overflow in long-sentence state: scrollWidth=${longDom.docScrollWidth} > innerWidth=${longDom.innerWidth}`);
    }
    if (captureScreenshots) {
      await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `inline_filter__${vp.name}__long-sentence.png`));
    }
    errors.push(...longErrors);

    // Grid A–Z: tapping E appends e. Matches stay in the side strip, not the word grid.
    const azErrors = [];
    await evalJson(cdp, `(() => { document.getElementById('inline-letter-input')?.click(); return true; })()`);
    await settleLayout(cdp);
    const azLetter = await evalJson(cdp, `(() => {
      const letterBtn = document.querySelector('#tile-grid .grid-letter-btn[data-letter="E"]');
      if (!letterBtn) return { ok: false, reason: 'missing E letter button' };
      letterBtn.click();
      return { ok: true };
    })()`);
    await settleLayout(cdp);
    const azDom = await inspectInlineFilterDom(cdp);
    const azLabels = Array.isArray(azDom?.wordOptionLabels) ? azDom.wordOptionLabels : [];
    const azNormalized = azLabels.map(l => String(l).toLowerCase());
    const inlineNormalized = labels.map(l => String(l).toLowerCase());
    if (!azLetter?.ok) {
      azErrors.push(`Could not tap the grid E letter button: ${azLetter?.reason || 'unknown'}`);
    }
    if (azDom?.inlineValue !== 'e') {
      azErrors.push(`#inline-letter-input expected e after tapping grid E, got ${JSON.stringify(azDom?.inlineValue)}`);
    }
    azErrors.push(...letterAlphabetErrors(azDom, 'Grid E', { requireVerticalScroll: phoneScroll }));
    azErrors.push(...matchOptionErrors(azDom, 'e', 'Grid E'));
    if (azNormalized.length && inlineNormalized.length && (azNormalized.length !== inlineNormalized.length || azNormalized.some((l, i) => l !== inlineNormalized[i]))) {
      azErrors.push(`Grid E matches do not match typed e results (grid=${JSON.stringify(azNormalized.slice(0, 8))}, typed=${JSON.stringify(inlineNormalized.slice(0, 8))})`);
    }
    if (azDom?.letterInputCount !== 1) {
      azErrors.push(`Expected exactly 1 letter box in the A–Z grid, got ${azDom?.letterInputCount}`);
    }
    if (captureScreenshots) {
      await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `inline_filter__${vp.name}__az-chooser.png`));
    }

    const azTapOption = await tapWordOption(cdp);
    const azTap = committedOptionText(azTapOption);
    await settleLayout(cdp);
    const afterAz = await inspectInlineFilterDom(cdp);
    pushWordAddedErrors(azErrors, afterAz, azTap, 'Grid E word option');
    errors.push(...azErrors);

    // Preview ON: tapping a tile opens #word-preview-bar; ✓ Add appends the word.
    const previewErrors = [];
    const previewToggle = await evalJson(cdp, `(() => {
      const btn = document.getElementById('btn-preview-mode');
      if (!btn) return { ok: false, reason: 'missing' };
      if (btn.getAttribute('aria-pressed') !== 'true') btn.click();
      return { ok: true, pressed: btn.getAttribute('aria-pressed') };
    })()`);
    await settleLayout(cdp);
    if (!previewToggle?.ok || previewToggle?.pressed !== 'true') {
      previewErrors.push(`Could not turn Preview on (ok=${previewToggle?.ok}, pressed=${previewToggle?.pressed})`);
    }
    await setInlineFilterValue(cdp, 'e');
    await settleLayout(cdp);
    const previewTyped = await inspectInlineFilterDom(cdp);
    if (String(previewTyped?.inlineValue || '').toLowerCase() !== 'e') {
      previewErrors.push(`#inline-letter-input expected e in the Preview leg, got ${JSON.stringify(previewTyped?.inlineValue)}`);
    }
    previewErrors.push(...letterAlphabetErrors(previewTyped, 'Preview typed', { requireVerticalScroll: phoneScroll }));
    previewErrors.push(...matchOptionErrors(previewTyped, 'e', 'Preview typed'));
    const sentenceBeforePreviewTap = previewTyped?.sentence || '';
    const previewTapOption = await tapWordOption(cdp);
    const previewTap = committedOptionText(previewTapOption);
    await settleLayout(cdp);
    const previewOpen = await inspectInlineFilterDom(cdp);
    if (!previewTap) {
      previewErrors.push('No side-strip word option available in the Preview leg');
    }
    if (!previewOpen?.previewVisible || !previewOpen?.hasWordPreview) {
      previewErrors.push(`#word-preview-bar did not open on a Preview-mode word-option tap (visible=${previewOpen?.previewVisible}, body=${previewOpen?.hasWordPreview})`);
    }
    if (previewOpen?.selectedWordOptions?.length !== 1 || previewOpen.selectedWordOptions[0] !== previewTap) {
      previewErrors.push(`Expected only "${previewTap}" to be highlighted in the word strip`);
    }
    if (previewTap && previewOpen?.previewAddText && !normalizeKey(previewOpen.previewAddText).includes(normalizeKey(previewTap))) {
      previewErrors.push(`Preview Add button does not name "${previewTap}" (got ${JSON.stringify(previewOpen?.previewAddText)})`);
    }
    previewErrors.push(...letterAlphabetErrors(previewOpen, 'Preview open', { requireVerticalScroll: phoneScroll, allowPreview: true }));
    if (normalizeKey(previewOpen?.sentence || '') !== normalizeKey(sentenceBeforePreviewTap)) {
      previewErrors.push(`Preview-mode tap appended the word before confirmation (${JSON.stringify(sentenceBeforePreviewTap)} -> ${JSON.stringify(previewOpen?.sentence)})`);
    }
    if (String(previewOpen?.inlineValue || '').toLowerCase() !== 'e') {
      previewErrors.push(`Inline filter cleared before Preview confirmation: ${JSON.stringify(previewOpen?.inlineValue)}`);
    }
    if (captureScreenshots) {
      await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `inline_filter__${vp.name}__preview-on.png`));
    }
    await evalJson(cdp, `new Promise(r => setTimeout(r, 320))`);
    await evalJson(cdp, `(() => {
      const addBtn = document.getElementById('btn-preview-add');
      if (addBtn) addBtn.click();
      return true;
    })()`);
    await settleLayout(cdp);
    const afterPreviewAdd = await inspectInlineFilterDom(cdp);
    pushWordAddedErrors(previewErrors, afterPreviewAdd, previewTap, 'Preview Add');
    errors.push(...previewErrors);

    await evalJson(cdp, `(() => {
      const btn = document.getElementById('btn-preview-mode');
      if (btn && btn.getAttribute('aria-pressed') === 'true') btn.click();
      return true;
    })()`);
    await settleLayout(cdp);

    const enterErrors = [];
    await evalJson(cdp, `(() => { document.getElementById('inline-letter-input')?.click(); return true; })()`);
    await settleLayout(cdp);
    await setInlineFilterValue(cdp, 'e');
    await settleLayout(cdp);
    const enterTop = await readFirstWordOption(cdp);
    const enterText = committedOptionText(enterTop);
    await evalJson(cdp, `new Promise(r => setTimeout(r, 340))`);
    const enterPressed = await pressInlineFilterKey(cdp, 'Enter');
    await settleLayout(cdp);
    const afterEnter = await inspectInlineFilterDom(cdp);
    if (!enterPressed) enterErrors.push('Could not press Enter in #inline-letter-input');
    pushWordAddedErrors(enterErrors, afterEnter, enterText, 'Enter');
    errors.push(...enterErrors);

    const useErrors = [];
    await evalJson(cdp, `(() => { document.getElementById('inline-letter-input')?.click(); return true; })()`);
    await settleLayout(cdp);
    await setInlineFilterValue(cdp, 'zzqx');
    await settleLayout(cdp);
    const useDom = await inspectInlineFilterDom(cdp);
    useErrors.push(...letterAlphabetErrors(useDom, 'Use typed', { requireVerticalScroll: phoneScroll }));
    if (!Array.isArray(useDom?.wordOptionLabels) || !useDom.wordOptionLabels.includes('Use "zzqx"')) {
      useErrors.push(`Expected Use "zzqx" in the side strip, got ${JSON.stringify((useDom?.wordOptionLabels || []).slice(0, 8))}`);
    }
    if (captureScreenshots) {
      await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `inline_filter__${vp.name}__use-typed.png`));
    }
    const useTap = await tapWordOption(cdp, '^Use "zzqx"$');
    await settleLayout(cdp);
    const afterUse = await inspectInlineFilterDom(cdp);
    pushWordAddedErrors(useErrors, afterUse, committedOptionText(useTap) || 'zzqx', 'Use typed');
    errors.push(...useErrors);

    const exitErrors = [];
    await evalJson(cdp, `(() => { document.getElementById('inline-letter-input')?.click(); return true; })()`);
    await settleLayout(cdp);
    await setInlineFilterValue(cdp, 'e');
    await settleLayout(cdp);
    const beforeDone = await inspectInlineFilterDom(cdp);
    await evalJson(cdp, `(() => { document.getElementById('btn-search-close')?.click(); return true; })()`);
    await settleLayout(cdp);
    const afterDone = await inspectInlineFilterDom(cdp);
    pushFilterClosedErrors(exitErrors, afterDone, 'Done', beforeDone?.sentence || '');

    await evalJson(cdp, `(() => { document.getElementById('inline-letter-input')?.click(); return true; })()`);
    await settleLayout(cdp);
    await setInlineFilterValue(cdp, 'e');
    await settleLayout(cdp);
    const beforeEsc = await inspectInlineFilterDom(cdp);
    await pressInlineFilterKey(cdp, 'Escape');
    await settleLayout(cdp);
    const afterEsc = await inspectInlineFilterDom(cdp);
    pushFilterClosedErrors(exitErrors, afterEsc, 'Escape', beforeEsc?.sentence || '');

    await evalJson(cdp, `(() => { document.getElementById('inline-letter-input')?.click(); return true; })()`);
    await settleLayout(cdp);
    const beforeTab = await inspectInlineFilterDom(cdp);
    await clickTabById(cdp, 'starters');
    const afterTab = await inspectInlineFilterDom(cdp);
    pushFilterClosedErrors(exitErrors, afterTab, 'Board tab', beforeTab?.sentence || '');
    if (afterTab?.activeTab !== 'starters' || afterTab?.view === 'letters') {
      exitErrors.push(`Board tab did not restore starters (tab=${JSON.stringify(afterTab?.activeTab)}, view=${JSON.stringify(afterTab?.view)})`);
    }
    errors.push(...exitErrors);

    const pagingErrors = [];
    await setNavigationModeViaUi(cdp, 'paging');
    await evalJson(cdp, `(() => { document.getElementById('inline-letter-input')?.click(); return true; })()`);
    await settleLayout(cdp);
    const pagingDom = await inspectInlineFilterDom(cdp);
    pagingErrors.push(...letterAlphabetErrors(pagingDom, 'Paging', { requireVerticalScroll: phoneScroll }));
    pagingErrors.push(...starterOptionErrors(pagingDom, 'Paging'));
    if (captureScreenshots) {
      await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `inline_filter__${vp.name}__paging.png`));
    }
    await evalJson(cdp, `(() => { document.getElementById('btn-search-close')?.click(); return true; })()`);
    await setNavigationModeViaUi(cdp, 'scrolling');
    errors.push(...pagingErrors);

    checks.push({
      id: `inline_filter:${vp.name}`,
      theme: 'classic',
      viewport: vp.name,
      kind: 'inline_filter',
      passed: errors.length === 0,
      errors,
      metrics: {
        tapped,
        opened: opened ? {
          letterCount: opened.letterCount,
          letterSize: `${opened.minLetterWidth}x${opened.minLetterHeight}`,
          letterRows: opened.letterRowCount,
          wordOptionCount: opened.wordOptionCount,
          sample: (opened.wordOptionLabels || []).slice(0, 8),
          paginationShown: opened.paginationShown,
          groupsPresent: opened.groupsPresent,
          letterStripPresent: opened.letterStripPresent,
        } : null,
        filtered: filtered ? {
          letterCount: filtered.letterCount,
          letterSize: `${filtered.minLetterWidth}x${filtered.minLetterHeight}`,
          letterRows: filtered.letterRowCount,
          letterScrollHeight: filtered.letterScrollHeight,
          letterClientHeight: filtered.letterClientHeight,
          badge: filtered.badge,
          wordOptionCount: filtered.wordOptionCount,
          sample: labels.slice(0, 8),
          previewVisible: filtered.previewVisible,
          searchBarVisible: filtered.searchBarVisible,
          paginationShown: filtered.paginationShown,
          groupsPresent: filtered.groupsPresent,
          letterStripPresent: filtered.letterStripPresent,
          letterInputCount: filtered.letterInputCount,
          inlineHeight: filtered.inlineHeight,
        } : null,
        after: after ? {
          sentence: after.sentence,
          inlineValue: after.inlineValue,
          badge: after.badge,
          view: after.view,
          activeTab: after.activeTab,
          tileCount: after.tileCount,
          sample: afterLabels.slice(0, 8),
          searchBarVisible: after.searchBarVisible,
          previewVisible: after.previewVisible,
        } : null,
        longSentence: longDom ? {
          sentence: longDom.sentence,
          sentenceIsButton: longDom.sentenceIsButton,
          displayWidth: longDom.sentenceDisplayWidth,
          displayHeight: longDom.sentenceDisplayHeight,
          scrollWidth: longDom.sentenceScrollWidth,
          clientWidth: longDom.sentenceClientWidth,
          scrollHeight: longDom.sentenceScrollHeight,
          clientHeight: longDom.sentenceClientHeight,
          contentHeight: longDom.sentenceContentHeight,
          lineHeight: longDom.sentenceLineHeight,
          inlineValue: longDom.inlineValue,
          inlineHeight: longDom.inlineHeight,
          inlineWidth: longDom.inlineWidth,
          inlineWrapWidth: longDom.inlineWrapWidth,
          filtering: longDom.filtering,
          docScrollWidth: longDom.docScrollWidth,
          innerWidth: longDom.innerWidth,
        } : null,
        azChooser: azDom ? {
          inlineValue: azDom.inlineValue,
          searching: azDom.searching,
          searchBarVisible: azDom.searchBarVisible,
          letterCount: azDom.letterCount,
          letterSize: `${azDom.minLetterWidth}x${azDom.minLetterHeight}`,
          groupsPresent: azDom.groupsPresent,
          letterStripPresent: azDom.letterStripPresent,
          paginationShown: azDom.paginationShown,
          letterInputCount: azDom.letterInputCount,
          wordOptionCount: azDom.wordOptionCount,
          sample: azLabels.slice(0, 8),
          previewVisible: azDom.previewVisible,
        } : null,
        afterAz: afterAz ? {
          sentence: afterAz.sentence,
          inlineValue: afterAz.inlineValue,
          badge: afterAz.badge,
          view: afterAz.view,
          activeTab: afterAz.activeTab,
          searching: afterAz.searching,
          searchBarVisible: afterAz.searchBarVisible,
          previewVisible: afterAz.previewVisible,
        } : null,
        previewOn: previewOpen ? {
          inlineValue: previewOpen.inlineValue,
          sentence: previewOpen.sentence,
          previewVisible: previewOpen.previewVisible,
          hasWordPreview: previewOpen.hasWordPreview,
          selectedWordOptions: previewOpen.selectedWordOptions,
        } : null,
        afterPreviewAdd: afterPreviewAdd ? {
          sentence: afterPreviewAdd.sentence,
          inlineValue: afterPreviewAdd.inlineValue,
          view: afterPreviewAdd.view,
          activeTab: afterPreviewAdd.activeTab,
          previewVisible: afterPreviewAdd.previewVisible,
          filtering: afterPreviewAdd.filtering,
        } : null,
      },
    });
  }

  return checks;
}

async function installSpeechSpy(cdp, initialText = 'I want') {
  return evalJson(cdp, `(() => {
    const spy = window.__irisSpeechSpy || {
      speakCalls: 0,
      cancelCalls: 0,
      lastText: '',
      active: false,
    };
    spy.speakCalls = 0;
    spy.cancelCalls = 0;
    spy.lastText = ${JSON.stringify(initialText)};
    spy.active = true;
    window.__irisSpeechSpy = spy;
    const synth = window.speechSynthesis;
    if (synth && !synth.__irisWrapped) {
      const origSpeak = typeof synth.speak === 'function' ? synth.speak.bind(synth) : () => {};
      const origCancel = typeof synth.cancel === 'function' ? synth.cancel.bind(synth) : () => {};
      try {
        synth.speak = (utterance) => {
          window.__irisSpeechSpy.speakCalls += 1;
          window.__irisSpeechSpy.lastText = String(utterance?.text || '');
          window.__irisSpeechSpy.active = true;
          try { return origSpeak(utterance); } catch { return undefined; }
        };
      } catch {}
      try {
        synth.cancel = () => {
          window.__irisSpeechSpy.cancelCalls += 1;
          window.__irisSpeechSpy.active = false;
          try { return origCancel(); } catch { return undefined; }
        };
      } catch {}
      try {
        Object.defineProperty(synth, 'speaking', {
          configurable: true,
          get() { return Boolean(window.__irisSpeechSpy?.active); },
        });
      } catch {}
      try { synth.__irisWrapped = true; } catch {}
    }
    return { installed: Boolean(synth), speakCalls: spy.speakCalls, cancelCalls: spy.cancelCalls, active: spy.active };
  })()`);
}

async function readSpeechSpy(cdp) {
  return evalJson(cdp, `(() => {
    const spy = window.__irisSpeechSpy || null;
    return spy ? { speakCalls: spy.speakCalls, cancelCalls: spy.cancelCalls, lastText: spy.lastText, active: Boolean(spy.active) } : null;
  })()`);
}

async function setNavigationModeViaUi(cdp, mode) {
  await evalJson(cdp, `(() => {
    const btnSettings = document.getElementById('btn-settings');
    const closeBtn = document.querySelector('#modal-settings [data-close-modal="modal-settings"]');
    const sel = document.getElementById('nav-mode-select');
    if (btnSettings) btnSettings.click();
    if (sel) {
      sel.value = ${JSON.stringify(mode)};
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (closeBtn) closeBtn.click();
    return Boolean(sel);
  })()`);
  await settleLayout(cdp);
}

async function inspectFullscreenAuditDom(cdp) {
  return evalJson(cdp, `(() => {
    const innerW = window.innerWidth;
    const innerH = window.innerHeight;
    const docScrollWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement || null;
    const btn = document.getElementById('btn-fullscreen');
    const header = document.querySelector('.top-bar');
    const topActions = document.querySelector('.top-actions');
    const sentenceBar = document.querySelector('.sentence-bar');
    const sentenceContent = document.getElementById('sentence-content');
    const inlineInput = document.getElementById('inline-letter-input');
    const grid = document.getElementById('tile-grid');
    const pagBar = document.getElementById('pagination-bar');
    const pagIndicator = document.getElementById('page-indicator');
    const btnPrev = document.getElementById('btn-prev-page');
    const btnNext = document.getElementById('btn-next-page');
    const toast = document.getElementById('toast');

    const round = (n) => Number(n.toFixed(2));
    const rectObj = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: round(r.left), top: round(r.top), right: round(r.right), bottom: round(r.bottom), width: round(r.width), height: round(r.height) };
    };
    const shown = (el) => {
      if (!el) return false;
      let node = el;
      while (node && node.nodeType === 1) {
        if (node.hidden) return false;
        const cs = getComputedStyle(node);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        node = node.parentElement;
      }
      const r = el.getBoundingClientRect();
      return r.width > 0.5 && r.height > 0.5;
    };
    const overlaps = (a, b, tol = 1.5) => {
      if (!a || !b) return false;
      return a.left < b.right - tol && a.right > b.left + tol && a.top < b.bottom - tol && a.bottom > b.top + tol;
    };

    const btnRect = rectObj(btn);
    const headerRect = rectObj(header);
    const actionsRect = rectObj(topActions);
    const sentenceBarRect = rectObj(sentenceBar);
    const inlineRect = shown(inlineInput) ? rectObj(inlineInput) : null;
    const gridRect = rectObj(grid);

    let unobscured = false;
    let hitSummary = '';
    if (btn && shown(btn) && btnRect) {
      const cx = Math.min(innerW - 1, Math.max(0, btnRect.left + btnRect.width / 2));
      const cy = Math.min(innerH - 1, Math.max(0, btnRect.top + btnRect.height / 2));
      const pts = [
        [cx, cy],
        [Math.min(innerW - 1, Math.max(0, btnRect.left + 6)), Math.min(innerH - 1, Math.max(0, btnRect.top + 6))],
        [Math.min(innerW - 1, Math.max(0, btnRect.right - 6)), Math.min(innerH - 1, Math.max(0, btnRect.top + 6))],
        [Math.min(innerW - 1, Math.max(0, btnRect.left + 6)), Math.min(innerH - 1, Math.max(0, btnRect.bottom - 6))],
        [Math.min(innerW - 1, Math.max(0, btnRect.right - 6)), Math.min(innerH - 1, Math.max(0, btnRect.bottom - 6))],
      ];
      const badHits = [];
      for (const [px, py] of pts) {
        const hit = document.elementFromPoint(px, py);
        if (!hit || (hit !== btn && !btn.contains(hit))) {
          badHits.push(hit ? (hit.id || hit.tagName) : 'null');
        }
      }
      unobscured = badHits.length === 0;
      hitSummary = badHits.join(',');
    }

    const siblingButtons = topActions ? [...topActions.querySelectorAll('.icon-btn')].filter(el => el !== btn && shown(el)) : [];
    const overlappingSiblings = siblingButtons
      .filter(el => overlaps(btnRect, rectObj(el)))
      .map(el => el.id || el.tagName);

    const checkControl = (id) => {
      const el = document.getElementById(id);
      const visible = shown(el);
      const r = visible ? rectObj(el) : null;
      return {
        id,
        exists: Boolean(el),
        visible,
        disabled: Boolean(el?.disabled),
        rect: r,
        inViewport: Boolean(r && r.left >= -1 && r.right <= innerW + 1 && r.top >= -1 && r.bottom <= innerH + 1),
      };
    };

    const tiles = [...document.querySelectorAll('#tile-grid .word-tile')];
    const tileHeights = tiles.map(t => t.getBoundingClientRect().height);
    const tileWidths = tiles.map(t => t.getBoundingClientRect().width);
    const horizontalClipped = [];
    const midWordBreaks = [];
    let topicInnerClipped = 0;
    for (const tile of tiles) {
      const r = tile.getBoundingClientRect();
      const labelEl = tile.querySelector('.word-tile-label');
      const text = (labelEl?.textContent || '').trim();
      if (gridRect && (r.left < gridRect.left - 1.5 || r.right > gridRect.right + 1.5 || r.right > innerW + 1.5)) {
        horizontalClipped.push(text || 'tile');
      }
      if (labelEl && labelEl.scrollWidth > labelEl.clientWidth + 2) {
        horizontalClipped.push((text || 'tile') + ':label');
      }
      if (labelEl && labelEl.firstChild && labelEl.firstChild.nodeType === Node.TEXT_NODE) {
        const node = labelEl.firstChild;
        const full = node.nodeValue || '';
        const wordRegex = /\\S+/g;
        let m;
        while ((m = wordRegex.exec(full)) !== null) {
          const range = document.createRange();
          range.setStart(node, m.index);
          range.setEnd(node, m.index + m[0].length);
          const rects = [...range.getClientRects()].filter(rr => rr.width > 0.5 && rr.height > 0.5);
          const lines = new Set(rects.map(rr => Math.round(rr.top / 4)));
          if (lines.size > 1) midWordBreaks.push(text + ':' + m[0]);
        }
      }
    }
    for (const card of document.querySelectorAll('#tile-grid .topic-card')) {
      if (card.scrollWidth - card.clientWidth > 2 || card.scrollHeight - card.clientHeight > 2) topicInnerClipped += 1;
    }

    const activeTabBtn = document.querySelector('#category-tabs .tab-btn.is-active');
    const spy = window.__irisSpeechSpy || null;

    return {
      innerWidth: innerW,
      innerHeight: innerH,
      docScrollWidth,
      overflowX: round(Math.max(0, docScrollWidth - innerW)),
      supportLevel: document.body.dataset.supportLevel || '',
      translating: document.body.classList.contains('is-translating'),
      docLang: document.documentElement.lang || '',
      docDir: document.documentElement.dir || '',
      fullscreenElementPresent: Boolean(fsEl),
      fullscreenElementTag: fsEl ? fsEl.tagName : null,
      fullscreenBtn: {
        exists: Boolean(btn),
        hidden: Boolean(btn?.hidden),
        visible: shown(btn),
        isActive: Boolean(btn?.classList.contains('is-active')),
        ariaPressed: btn?.getAttribute('aria-pressed') ?? '',
        ariaLabel: btn?.getAttribute('aria-label') ?? '',
        title: btn?.title ?? '',
        labelText: (document.getElementById('lbl-fullscreen')?.textContent || '').trim(),
        svgPolylinePoints: btn ? [...btn.querySelectorAll('polyline')].map(p => p.getAttribute('points') || '').join('|') : '',
        rect: btnRect,
        insideHeader: Boolean(btnRect && headerRect && btnRect.left >= headerRect.left - 1.5 && btnRect.right <= headerRect.right + 1.5 && btnRect.top >= headerRect.top - 1.5 && btnRect.bottom <= headerRect.bottom + 1.5),
        insideTopActions: Boolean(btnRect && actionsRect && btnRect.left >= actionsRect.left - 1.5 && btnRect.right <= actionsRect.right + 1.5 && btnRect.top >= actionsRect.top - 1.5 && btnRect.bottom <= actionsRect.bottom + 1.5),
        unobscured,
        hitSummary,
        inSafeTop: Boolean(btnRect && btnRect.top >= -1 && btnRect.bottom <= innerH - 60),
        aboveSentenceBar: Boolean(btnRect && (!sentenceBarRect || btnRect.bottom <= sentenceBarRect.top + 1.5)),
        aboveGrid: Boolean(btnRect && (!gridRect || btnRect.bottom <= gridRect.top + 1.5)),
        overlappingSiblings,
        overlapsInlineFilter: overlaps(btnRect, inlineRect),
      },
      controls: {
        speak: checkControl('btn-speak'),
        undo: checkControl('btn-undo'),
        clear: checkControl('btn-clear'),
        settings: checkControl('btn-settings'),
        fullscreen: checkControl('btn-fullscreen'),
        inlineFilter: checkControl('inline-letter-input'),
      },
      sentence: (sentenceContent?.textContent || '').trim(),
      inlineValue: inlineInput ? inlineInput.value : '',
      inlineVisible: shown(inlineInput),
      filtering: document.body.classList.contains('is-filtering'),
      toastHidden: Boolean(!toast || toast.hidden),
      toastText: (toast?.textContent || '').trim(),
      speech: spy ? { speakCalls: spy.speakCalls, cancelCalls: spy.cancelCalls, active: Boolean(spy.active), lastText: spy.lastText } : null,
      grid: {
        view: grid?.dataset.view || '',
        dataScrollFit: grid?.getAttribute('data-scroll-fit'),
        cssScrollRows: grid?.style.getPropertyValue('--scroll-rows') || '',
        cssScrollRowHeight: grid?.style.getPropertyValue('--scroll-row-height') || '',
        clientHeight: grid ? round(grid.clientHeight) : 0,
        scrollHeight: grid ? round(grid.scrollHeight) : 0,
        tileCount: tiles.length,
        minTileWidth: tileWidths.length ? round(Math.min(...tileWidths)) : 0,
        minTileHeight: tileHeights.length ? round(Math.min(...tileHeights)) : 0,
        firstTileLabel: tiles[0] ? (tiles[0].querySelector('.word-tile-label')?.textContent || '').trim() : '',
        horizontalClipped,
        midWordBreaks,
        topicInnerClipped,
      },
      pagination: {
        barVisible: Boolean(pagBar && !pagBar.hidden),
        pageInfo: pagBar && !pagBar.hidden ? (pagIndicator?.textContent || '').trim() : 'Page 1 / 1',
        hasPrev: Boolean(btnPrev && !btnPrev.disabled),
        hasNext: Boolean(btnNext && !btnNext.disabled),
        activeTab: activeTabBtn?.dataset.tabId || '',
      },
    };
  })()`);
}

function assertFullscreenUiAgreement(state, uiStrings, label, { expectFullscreen = null } = {}) {
  const errs = [];
  if (!state) return [`${label}: DOM state unavailable`];
  if (expectFullscreen !== null && state.fullscreenElementPresent !== expectFullscreen) {
    errs.push(`${label}: fullscreenElementPresent=${state.fullscreenElementPresent} expected=${expectFullscreen}`);
  }
  const btn = state.fullscreenBtn;
  if (!btn?.exists) return [`${label}: #btn-fullscreen missing`];
  if (btn.hidden || !btn.visible) {
    errs.push(`${label}: #btn-fullscreen unexpectedly hidden (hidden=${btn.hidden}, visible=${btn.visible})`);
    return errs;
  }
  const isFs = Boolean(state.fullscreenElementPresent);
  if (btn.isActive !== isFs) {
    errs.push(`${label}: .is-active=${btn.isActive} does not match fullscreenElement=${isFs}`);
  }
  if ((btn.ariaPressed === 'true') !== isFs) {
    errs.push(`${label}: aria-pressed=${JSON.stringify(btn.ariaPressed)} does not match fullscreenElement=${isFs}`);
  }
  const expectedText = isFs ? uiStrings.fullscreenExit : uiStrings.fullscreenEnter;
  if (btn.ariaLabel !== expectedText) {
    errs.push(`${label}: aria-label=${JSON.stringify(btn.ariaLabel)} !== ${JSON.stringify(expectedText)}`);
  }
  if (btn.labelText !== expectedText) {
    errs.push(`${label}: #lbl-fullscreen=${JSON.stringify(btn.labelText)} !== ${JSON.stringify(expectedText)}`);
  }
  if (btn.title !== expectedText) {
    errs.push(`${label}: title=${JSON.stringify(btn.title)} !== ${JSON.stringify(expectedText)}`);
  }
  const expectedPoly = isFs ? FULLSCREEN_COMPRESS_POLYLINE : FULLSCREEN_EXPAND_POLYLINE;
  if (btn.svgPolylinePoints !== expectedPoly) {
    errs.push(`${label}: icon polyline=${JSON.stringify(btn.svgPolylinePoints)} !== ${JSON.stringify(expectedPoly)}`);
  }
  return errs;
}

function assertFullscreenGeometry(state, label, { requireInlineFilter = null, checkNeighborButtons = true } = {}) {
  const errs = [];
  if (!state) return [`${label}: DOM state unavailable`];
  if (state.overflowX > 1) {
    errs.push(`${label}: horizontal overflow ${state.overflowX}px (scrollWidth=${state.docScrollWidth} > innerWidth=${state.innerWidth})`);
  }
  const btn = state.fullscreenBtn;
  if (btn?.visible && btn.rect) {
    if (btn.rect.width < FULLSCREEN_MIN_TARGET_PX || btn.rect.height < FULLSCREEN_MIN_TARGET_PX) {
      errs.push(`${label}: #btn-fullscreen target ${btn.rect.width}×${btn.rect.height}px < ${FULLSCREEN_MIN_TARGET_PX}×${FULLSCREEN_MIN_TARGET_PX}px`);
    }
    if (btn.rect.left < -1 || btn.rect.right > state.innerWidth + 1 || btn.rect.top < -1 || btn.rect.bottom > state.innerHeight + 1) {
      errs.push(`${label}: #btn-fullscreen rect out of viewport ${JSON.stringify(btn.rect)} (vp ${state.innerWidth}×${state.innerHeight})`);
    }
    if (!btn.insideHeader) {
      errs.push(`${label}: #btn-fullscreen not inside .top-bar`);
    }
    if (!btn.insideTopActions) {
      errs.push(`${label}: #btn-fullscreen not inside .top-actions`);
    }
    if (!btn.unobscured) {
      errs.push(`${label}: #btn-fullscreen obscured (badHits=${btn.hitSummary})`);
    }
    if (!btn.inSafeTop) {
      errs.push(`${label}: #btn-fullscreen too close to bottom gesture area (bottom=${btn.rect.bottom}, innerH=${state.innerHeight})`);
    }
    if (!btn.aboveSentenceBar) {
      errs.push(`${label}: #btn-fullscreen overlaps/below .sentence-bar`);
    }
    if (!btn.aboveGrid) {
      errs.push(`${label}: #btn-fullscreen overlaps/below #tile-grid`);
    }
    if (btn.overlappingSiblings?.length) {
      errs.push(`${label}: #btn-fullscreen overlaps sibling header buttons: ${btn.overlappingSiblings.join(', ')}`);
    }
    if (btn.overlapsInlineFilter) {
      errs.push(`${label}: #btn-fullscreen overlaps #inline-letter-input`);
    }
  }
  if (checkNeighborButtons) {
    for (const key of ['speak', 'undo', 'clear', 'settings']) {
      const ctrl = state.controls?.[key];
      if (!ctrl?.visible) {
        errs.push(`${label}: neighboring control #${ctrl?.id || key} not visible`);
      } else if (!ctrl.inViewport) {
        errs.push(`${label}: neighboring control #${ctrl.id} outside viewport ${JSON.stringify(ctrl.rect)}`);
      }
    }
  }
  if (requireInlineFilter === true && !state.controls?.inlineFilter?.visible) {
    errs.push(`${label}: #inline-letter-input should be visible`);
  } else if (requireInlineFilter === false && state.controls?.inlineFilter?.visible) {
    errs.push(`${label}: #inline-letter-input should be hidden in ${state.supportLevel}`);
  }
  if (state.grid) {
    if (state.grid.clientHeight < 100) {
      errs.push(`${label}: usable #tile-grid height too small (${state.grid.clientHeight}px < 100px)`);
    }
    if (state.grid.tileCount > 0 && state.grid.minTileHeight < 44) {
      errs.push(`${label}: tile height too small (${state.grid.minTileHeight}px < 44px)`);
    }
    if (state.grid.horizontalClipped?.length) {
      errs.push(`${label}: horizontally clipped tiles/labels: ${JSON.stringify(state.grid.horizontalClipped.slice(0, 6))}`);
    }
    if (state.grid.midWordBreaks?.length) {
      errs.push(`${label}: mid-word tile breaks: ${JSON.stringify(state.grid.midWordBreaks.slice(0, 6))}`);
    }
    if (state.grid.topicInnerClipped > 0) {
      errs.push(`${label}: topicInnerClipped=${state.grid.topicInnerClipped}`);
    }
  }
  return errs;
}

async function seedInProgressSentence(cdp) {
  await clearSentence(cdp);
  await clickTabById(cdp, 'starters');
  await settleLayout(cdp);
  const first = await clickTileWithPaging(cdp, 'I');
  if (first) {
    await settleLayout(cdp);
    await clickTileWithPaging(cdp, 'want');
    await settleLayout(cdp);
  }
  const state = await evalJson(cdp, `(document.getElementById('sentence-content')?.textContent || '').trim()`);
  return state;
}

async function setInlineFilterValue(cdp, value) {
  const result = await evalJson(cdp, `(() => {
    const inp = document.getElementById('inline-letter-input');
    if (!inp) return { ok: false, reason: 'missing' };
    inp.focus();
    inp.value = ${JSON.stringify(value)};
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    return { ok: true, value: inp.value, focused: document.activeElement === inp };
  })()`);
  await settleLayout(cdp);
  return result;
}

async function waitForFullscreenSettled(cdp, expected, timeoutMs = 600) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const present = await evalJson(cdp, `Boolean(document.fullscreenElement || document.webkitFullscreenElement)`);
    if (present === expected) {
      await settleLayout(cdp);
      return true;
    }
    await new Promise(r => setTimeout(r, 30));
  }
  await settleLayout(cdp);
  return false;
}

export async function runFullscreenLifecycleAudit({
  cdp,
  viewports = FULLSCREEN_AUDIT_VIEWPORTS,
  captureScreenshots = true,
} = {}) {
  const checks = [];
  const push = (entry) => checks.push(entry);
  const enUi = getUiStrings('en');
  const waitResize = () => evalJson(cdp, `new Promise(r => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 180))`);
  let realChromeFullscreenSupported = true;

  // (A) Essential, Standard, Full × (390×690, 690×390, 1104×840) with in-progress sentence + inline filter + speech spy
  for (const vp of viewports) {
    await applyViewport(cdp, vp);
    await reloadReady(cdp, vp);
    console.log(`fullscreen lifecycle audit: ${vp.label}`);

    for (const level of FULLSCREEN_SUPPORT_LEVELS) {
      const errors = [];
      const metrics = {};
      await setAuditTheme(cdp, 'classic');
      await setLanguageSelect(cdp, 'en');
      await setSpeakLanguageSelect(cdp, 'same');
      await closeSearchViaUi(cdp);
      await setNavigationModeViaUi(cdp, 'scrolling');
      await setSupportLevelViaUi(cdp, level);
      await hideToast(cdp);

      const sentenceBefore = await seedInProgressSentence(cdp);
      if (!sentenceBefore || sentenceBefore === 'Tap any button below…') {
        errors.push(`Could not seed in-progress sentence at ${level}/${vp.name}`);
      }
      const expectInline = level !== 'essential';
      if (expectInline) {
        await setInlineFilterValue(cdp, 'e');
      }
      await installSpeechSpy(cdp, sentenceBefore);
      await settleLayout(cdp);

      const before = await inspectFullscreenAuditDom(cdp);
      metrics.before = {
        btnRect: before.fullscreenBtn.rect,
        unobscured: before.fullscreenBtn.unobscured,
        insideHeader: before.fullscreenBtn.insideHeader,
        gridClientHeight: before.grid.clientHeight,
        minTileHeight: before.grid.minTileHeight,
        tileCount: before.grid.tileCount,
        dataScrollFit: before.grid.dataScrollFit,
        sentence: before.sentence,
        inlineValue: before.inlineValue,
      };
      errors.push(...assertFullscreenUiAgreement(before, enUi, `${level}/${vp.name} before`, { expectFullscreen: false }));
      errors.push(...assertFullscreenGeometry(before, `${level}/${vp.name} before`, { requireInlineFilter: expectInline }));
      if (captureScreenshots) {
        await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `fullscreen_audit__${level}__${vp.name}__before.png`));
      }

      // Enter real Chrome fullscreen
      await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
      const enteredOk = await waitForFullscreenSettled(cdp, true);
      if (!enteredOk) realChromeFullscreenSupported = false;
      const entered = await inspectFullscreenAuditDom(cdp);
      metrics.entered = {
        fullscreenElementPresent: entered.fullscreenElementPresent,
        btnRect: entered.fullscreenBtn.rect,
        unobscured: entered.fullscreenBtn.unobscured,
        insideHeader: entered.fullscreenBtn.insideHeader,
        ariaPressed: entered.fullscreenBtn.ariaPressed,
        ariaLabel: entered.fullscreenBtn.ariaLabel,
        labelText: entered.fullscreenBtn.labelText,
        svgPolylinePoints: entered.fullscreenBtn.svgPolylinePoints,
        gridClientHeight: entered.grid.clientHeight,
        minTileHeight: entered.grid.minTileHeight,
        tileCount: entered.grid.tileCount,
        dataScrollFit: entered.grid.dataScrollFit,
        sentence: entered.sentence,
        inlineValue: entered.inlineValue,
        speechCancelCalls: entered.speech?.cancelCalls ?? null,
      };
      errors.push(...assertFullscreenUiAgreement(entered, enUi, `${level}/${vp.name} entered`, { expectFullscreen: true }));
      errors.push(...assertFullscreenGeometry(entered, `${level}/${vp.name} entered`, { requireInlineFilter: expectInline }));
      if (entered.sentence !== before.sentence) {
        errors.push(`${level}/${vp.name} sentence changed on enter: ${JSON.stringify(before.sentence)} -> ${JSON.stringify(entered.sentence)}`);
      }
      if (entered.inlineValue !== before.inlineValue) {
        errors.push(`${level}/${vp.name} inline filter changed on enter: ${JSON.stringify(before.inlineValue)} -> ${JSON.stringify(entered.inlineValue)}`);
      }
      if ((entered.speech?.cancelCalls || 0) > 0) {
        errors.push(`${level}/${vp.name} speechSynthesis.cancel() called ${entered.speech.cancelCalls} time(s) on enter`);
      }
      if (captureScreenshots) {
        await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `fullscreen_audit__${level}__${vp.name}__entered.png`));
      }

      // Exit real Chrome fullscreen via header button
      if (entered.fullscreenElementPresent) {
        await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
        await waitForFullscreenSettled(cdp, false);
      }
      const after = await inspectFullscreenAuditDom(cdp);
      metrics.after = {
        fullscreenElementPresent: after.fullscreenElementPresent,
        btnRect: after.fullscreenBtn.rect,
        unobscured: after.fullscreenBtn.unobscured,
        ariaPressed: after.fullscreenBtn.ariaPressed,
        ariaLabel: after.fullscreenBtn.ariaLabel,
        labelText: after.fullscreenBtn.labelText,
        svgPolylinePoints: after.fullscreenBtn.svgPolylinePoints,
        gridClientHeight: after.grid.clientHeight,
        dataScrollFit: after.grid.dataScrollFit,
        sentence: after.sentence,
        inlineValue: after.inlineValue,
        speechCancelCalls: after.speech?.cancelCalls ?? null,
      };
      errors.push(...assertFullscreenUiAgreement(after, enUi, `${level}/${vp.name} after`, { expectFullscreen: false }));
      errors.push(...assertFullscreenGeometry(after, `${level}/${vp.name} after`, { requireInlineFilter: expectInline }));
      if (after.sentence !== before.sentence) {
        errors.push(`${level}/${vp.name} sentence changed on exit: ${JSON.stringify(before.sentence)} -> ${JSON.stringify(after.sentence)}`);
      }
      if (after.inlineValue !== before.inlineValue) {
        errors.push(`${level}/${vp.name} inline filter changed on exit: ${JSON.stringify(before.inlineValue)} -> ${JSON.stringify(after.inlineValue)}`);
      }
      if ((after.speech?.cancelCalls || 0) > 0) {
        errors.push(`${level}/${vp.name} speechSynthesis.cancel() called ${after.speech.cancelCalls} time(s) on exit`);
      }
      if (captureScreenshots && (level === 'full' || vp.name === 'landscape-690')) {
        await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `fullscreen_audit__${level}__${vp.name}__after.png`));
      }

      // Verify translating mode keeps #btn-fullscreen >=44x44 and unobscured at Full level
      if (level === 'full') {
        await setSpeakLanguageSelect(cdp, 'es');
        await settleLayout(cdp);
        const trans = await inspectFullscreenAuditDom(cdp);
        metrics.translating = { btnRect: trans.fullscreenBtn.rect, unobscured: trans.fullscreenBtn.unobscured, overflowX: trans.overflowX };
        errors.push(...assertFullscreenUiAgreement(trans, enUi, `translating/${vp.name}`, { expectFullscreen: false }));
        errors.push(...assertFullscreenGeometry(trans, `translating/${vp.name}`, { requireInlineFilter: true }));
        await setSpeakLanguageSelect(cdp, 'same');
      }

      push({
        id: `fullscreen_matrix:${level}:${vp.name}`,
        theme: 'classic',
        viewport: vp.name,
        kind: 'fullscreen',
        passed: errors.length === 0,
        errors,
        metrics,
      });
    }
  }

  // (B) External exit (document.exitFullscreen + real Escape key), rejected requests, localized labels (es & ar)
  {
    const vp1104 = viewports.find(v => v.width === 1104 && v.height === 840) || { name: 'desktop-1104', width: 1104, height: 840, deviceScaleFactor: 1, mobile: false };
    await applyViewport(cdp, vp1104);
    await reloadReady(cdp, vp1104);
    await setSupportLevelViaUi(cdp, 'full');
    await setLanguageSelect(cdp, 'en');
    await hideToast(cdp);
    const errors = [];
    const sentenceBefore = await seedInProgressSentence(cdp);
    await setInlineFilterValue(cdp, 'a');
    await installSpeechSpy(cdp, sentenceBefore);

    // B1: external document.exitFullscreen()
    await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
    await waitForFullscreenSettled(cdp, true);
    const extEntered = await inspectFullscreenAuditDom(cdp);
    errors.push(...assertFullscreenUiAgreement(extEntered, enUi, 'external-exit entered', { expectFullscreen: true }));
    await evalJson(cdp, `document.exitFullscreen?.()`);
    await waitForFullscreenSettled(cdp, false);
    const extExited = await inspectFullscreenAuditDom(cdp);
    errors.push(...assertFullscreenUiAgreement(extExited, enUi, 'external-exit after', { expectFullscreen: false }));
    if (extExited.sentence !== sentenceBefore) errors.push(`External exit altered sentence: ${JSON.stringify(extExited.sentence)}`);
    if (extExited.inlineValue !== 'a') errors.push(`External exit altered inline filter: ${JSON.stringify(extExited.inlineValue)}`);
    if ((extExited.speech?.cancelCalls || 0) > 0) errors.push(`External exit cancelled speech (${extExited.speech.cancelCalls})`);

    // B2: Escape key dismissal (best-effort in headless Chromium; some headless builds route Escape to page, not browser UI)
    await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
    await waitForFullscreenSettled(cdp, true);
    await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
    const escExitedOk = await waitForFullscreenSettled(cdp, false, 450);
    if (escExitedOk) {
      const escExited = await inspectFullscreenAuditDom(cdp);
      errors.push(...assertFullscreenUiAgreement(escExited, enUi, 'escape-exit after', { expectFullscreen: false }));
      if (escExited.sentence !== sentenceBefore) errors.push(`Escape exit altered sentence: ${JSON.stringify(escExited.sentence)}`);
      if ((escExited.speech?.cancelCalls || 0) > 0) errors.push(`Escape exit cancelled speech (${escExited.speech.cancelCalls})`);
    } else {
      // Headless Chromium did not forward synthetic CDP Escape to the browser fullscreen exit accelerator;
      // cleanly exit via document.exitFullscreen() and verify webkitfullscreenchange external-exit handling below.
      await evalJson(cdp, `document.exitFullscreen?.()`);
      await waitForFullscreenSettled(cdp, false);
      const fallbackExited = await inspectFullscreenAuditDom(cdp);
      errors.push(...assertFullscreenUiAgreement(fallbackExited, enUi, 'escape-fallback exit', { expectFullscreen: false }));
    }

    // B2b: external webkitfullscreenchange exit sync (simulates Safari/WebKit external dismissal)
    await evalJson(cdp, `(() => {
      const fakeEl = document.documentElement;
      Object.defineProperty(document, 'webkitFullscreenElement', { configurable: true, get: () => fakeEl });
      document.dispatchEvent(new Event('webkitfullscreenchange'));
      return true;
    })()`);
    await settleLayout(cdp);
    const wkEntered = await inspectFullscreenAuditDom(cdp);
    errors.push(...assertFullscreenUiAgreement(wkEntered, enUi, 'webkit-external enter', { expectFullscreen: true }));
    await evalJson(cdp, `(() => {
      Object.defineProperty(document, 'webkitFullscreenElement', { configurable: true, get: () => null });
      document.dispatchEvent(new Event('webkitfullscreenchange'));
      return true;
    })()`);
    await settleLayout(cdp);
    const wkExited = await inspectFullscreenAuditDom(cdp);
    errors.push(...assertFullscreenUiAgreement(wkExited, enUi, 'webkit-external exit', { expectFullscreen: false }));
    await evalJson(cdp, `(() => { delete document.webkitFullscreenElement; return true; })()`);

    // B3: rejected requestFullscreen (NotAllowedError)
    await evalJson(cdp, `(() => {
      const root = document.documentElement;
      window.__origRequestFullscreen = root.requestFullscreen;
      root.requestFullscreen = () => Promise.reject(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }));
      return true;
    })()`);
    await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
    await evalJson(cdp, `new Promise(r => setTimeout(r, 80))`);
    const rejected = await inspectFullscreenAuditDom(cdp);
    errors.push(...assertFullscreenUiAgreement(rejected, enUi, 'rejected-request', { expectFullscreen: false }));
    if (rejected.sentence !== sentenceBefore) errors.push(`Rejected fullscreen altered sentence: ${JSON.stringify(rejected.sentence)}`);
    if (rejected.inlineValue !== 'a') errors.push(`Rejected fullscreen altered inline filter: ${JSON.stringify(rejected.inlineValue)}`);
    if ((rejected.speech?.cancelCalls || 0) > 0) errors.push(`Rejected fullscreen cancelled speech (${rejected.speech.cancelCalls})`);
    await evalJson(cdp, `(() => {
      const root = document.documentElement;
      if (window.__origRequestFullscreen) root.requestFullscreen = window.__origRequestFullscreen;
      return true;
    })()`);

    // B4: localized Enter/Exit labels & RTL layout (es + ar)
    for (const lang of ['es', 'ar']) {
      await setLanguageSelect(cdp, lang);
      await hideToast(cdp);
      await settleLayout(cdp);
      const ui = getUiStrings(lang);
      const locBefore = await inspectFullscreenAuditDom(cdp);
      errors.push(...assertFullscreenUiAgreement(locBefore, ui, `localized:${lang} before`, { expectFullscreen: false }));
      errors.push(...assertFullscreenGeometry(locBefore, `localized:${lang} before`));
      await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
      await waitForFullscreenSettled(cdp, true);
      const locEntered = await inspectFullscreenAuditDom(cdp);
      errors.push(...assertFullscreenUiAgreement(locEntered, ui, `localized:${lang} entered`, { expectFullscreen: true }));
      errors.push(...assertFullscreenGeometry(locEntered, `localized:${lang} entered`));
      await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
      await waitForFullscreenSettled(cdp, false);
      const locAfter = await inspectFullscreenAuditDom(cdp);
      errors.push(...assertFullscreenUiAgreement(locAfter, ui, `localized:${lang} after`, { expectFullscreen: false }));
    }
    await setLanguageSelect(cdp, 'en');

    push({
      id: 'fullscreen_lifecycle:external_escape_reject_l10n:desktop-1104',
      theme: 'classic',
      viewport: 'desktop-1104',
      kind: 'fullscreen',
      passed: errors.length === 0,
      errors,
      metrics: {
        realChromeFullscreenSupported,
        externalExitSynced: !extExited.fullscreenElementPresent,
        escapeExitSynced: escExitedOk,
        rejectedStayedUnpressed: !rejected.fullscreenElementPresent && rejected.fullscreenBtn.ariaPressed === 'false',
        sentencePreserved: sentenceBefore,
        speechCancelCalls: (await readSpeechSpy(cdp))?.cancelCalls ?? null,
      },
    });
  }

  // (C) Rotation & folded/unfolded viewport transitions while in REAL fullscreen
  {
    const vp390 = viewports.find(v => v.width === 390 && v.height === 690) || { name: 'phone-390', width: 390, height: 690, deviceScaleFactor: 2, mobile: true };
    const vp690 = viewports.find(v => v.width === 690 && v.height === 390) || { name: 'landscape-690', width: 690, height: 390, deviceScaleFactor: 2, mobile: true };
    const vp1104 = viewports.find(v => v.width === 1104 && v.height === 840) || { name: 'desktop-1104', width: 1104, height: 840, deviceScaleFactor: 1, mobile: false };
    await applyViewport(cdp, vp390);
    await reloadReady(cdp, vp390);
    await setSupportLevelViaUi(cdp, 'full');
    await setLanguageSelect(cdp, 'en');
    await hideToast(cdp);

    const errors = [];
    const metrics = {};
    const sentenceBefore = await seedInProgressSentence(cdp);
    await setInlineFilterValue(cdp, 'e');
    await installSpeechSpy(cdp, sentenceBefore);

    await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
    await waitForFullscreenSettled(cdp, true);

    const sequence = [
      { name: 'phone-390-fs', vp: vp390, expectScrollFit: false, capture: false },
      { name: 'rotate-690x390-fs', vp: vp690, expectScrollFit: false, capture: true },
      { name: 'unfold-768x820-fs', vp: FULLSCREEN_FOLD_VIEWPORT, expectScrollFit: true, capture: true },
      { name: 'desktop-1104x840-fs', vp: vp1104, expectScrollFit: true, capture: false },
      { name: 'fold-back-390x690-fs', vp: vp390, expectScrollFit: false, capture: false },
    ];
    for (const step of sequence) {
      await applyViewport(cdp, step.vp);
      await waitResize();
      const st = await inspectFullscreenAuditDom(cdp);
      metrics[step.name] = {
        vp: `${st.innerWidth}×${st.innerHeight}`,
        fullscreenElementPresent: st.fullscreenElementPresent,
        btnRect: st.fullscreenBtn.rect,
        unobscured: st.fullscreenBtn.unobscured,
        dataScrollFit: st.grid.dataScrollFit,
        cssScrollRows: st.grid.cssScrollRows,
        cssScrollRowHeight: st.grid.cssScrollRowHeight,
        gridClientHeight: st.grid.clientHeight,
        sentence: st.sentence,
        inlineValue: st.inlineValue,
        speechCancelCalls: st.speech?.cancelCalls ?? null,
      };
      errors.push(...assertFullscreenUiAgreement(st, enUi, step.name, { expectFullscreen: true }));
      errors.push(...assertFullscreenGeometry(st, step.name, { requireInlineFilter: true }));
      if (st.sentence !== sentenceBefore) {
        errors.push(`${step.name}: sentence lost/changed (${JSON.stringify(sentenceBefore)} -> ${JSON.stringify(st.sentence)})`);
      }
      if (st.inlineValue !== 'e') {
        errors.push(`${step.name}: inline filter lost/changed (${JSON.stringify(st.inlineValue)})`);
      }
      if ((st.speech?.cancelCalls || 0) > 0) {
        errors.push(`${step.name}: speechSynthesis.cancel() called ${st.speech.cancelCalls} time(s)`);
      }
      if (step.expectScrollFit && !st.grid.dataScrollFit) {
        errors.push(`${step.name}: expected data-scroll-fit on ${step.vp.width}×${step.vp.height}`);
      }
      if (!step.expectScrollFit && (st.grid.dataScrollFit !== null || st.grid.cssScrollRows !== '' || st.grid.cssScrollRowHeight !== '')) {
        errors.push(`${step.name}: stale scroll-fit attrs on ${step.vp.width}×${step.vp.height} (fit=${st.grid.dataScrollFit}, rows=${st.grid.cssScrollRows}, rowH=${st.grid.cssScrollRowHeight})`);
      }
      if (captureScreenshots && step.capture) {
        await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `fullscreen_audit__transition__${step.name}.png`));
      }
    }

    // Exit fullscreen cleanly
    await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
    await waitForFullscreenSettled(cdp, false);
    const afterTransition = await inspectFullscreenAuditDom(cdp);
    errors.push(...assertFullscreenUiAgreement(afterTransition, enUi, 'post-transition-exit', { expectFullscreen: false }));
    if (afterTransition.sentence !== sentenceBefore) errors.push(`Post-transition exit altered sentence`);

    push({
      id: 'fullscreen_transitions:rotation_and_fold:classic:cycle',
      theme: 'classic',
      viewport: 'cycle',
      kind: 'fullscreen',
      passed: errors.length === 0,
      errors,
      metrics,
    });
  }

  // (D) Pagination behavior continuity across fullscreen enter, Android-style height-only resize, and exit
  {
    const vp390 = viewports.find(v => v.width === 390 && v.height === 690) || { name: 'phone-390', width: 390, height: 690, deviceScaleFactor: 2, mobile: true };
    const vp390Tall = { name: 'phone-390-tall', label: 'Phone FS bar hidden (390×746)', width: 390, height: 746, deviceScaleFactor: 2, mobile: true };
    await applyViewport(cdp, vp390);
    await reloadReady(cdp, vp390);
    await setSupportLevelViaUi(cdp, 'full');
    await setLanguageSelect(cdp, 'en');
    await hideToast(cdp);
    await setNavigationModeViaUi(cdp, 'paging');
    await clickTabById(cdp, 'statements');
    await settleLayout(cdp);
    await installSpeechSpy(cdp, '');

    const errors = [];
    const metrics = {};
    const movedToPage2 = await evalJson(cdp, `(() => {
      const next = document.getElementById('btn-next-page');
      if (!next || next.disabled) return false;
      next.click();
      return true;
    })()`);
    await settleLayout(cdp);
    const page2Before = await inspectFullscreenAuditDom(cdp);
    metrics.before = { pagination: page2Before.pagination, firstTile: page2Before.grid.firstTileLabel, tileCount: page2Before.grid.tileCount };
    if (!movedToPage2 || !page2Before.pagination.barVisible || !/2/.test(page2Before.pagination.pageInfo)) {
      errors.push(`Could not reach page 2 before fullscreen test: ${JSON.stringify(page2Before.pagination)}`);
    }

    await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
    await waitForFullscreenSettled(cdp, true);
    const page2Entered = await inspectFullscreenAuditDom(cdp);
    metrics.entered = { pagination: page2Entered.pagination, firstTile: page2Entered.grid.firstTileLabel, tileCount: page2Entered.grid.tileCount };
    errors.push(...assertFullscreenUiAgreement(page2Entered, enUi, 'paging entered', { expectFullscreen: true }));
    if (page2Entered.pagination.pageInfo !== page2Before.pagination.pageInfo || page2Entered.grid.firstTileLabel !== page2Before.grid.firstTileLabel) {
      errors.push(`Pagination changed on fullscreen enter: ${JSON.stringify(page2Before.pagination)} (${page2Before.grid.firstTileLabel}) -> ${JSON.stringify(page2Entered.pagination)} (${page2Entered.grid.firstTileLabel})`);
    }

    // Height-only resize simulating mobile browser hiding URL/nav bar in fullscreen
    await applyViewport(cdp, vp390Tall);
    await waitResize();
    const page2Tall = await inspectFullscreenAuditDom(cdp);
    metrics.heightOnlyResize = { pagination: page2Tall.pagination, firstTile: page2Tall.grid.firstTileLabel, tileCount: page2Tall.grid.tileCount };
    if (page2Tall.pagination.pageInfo !== page2Before.pagination.pageInfo || page2Tall.grid.firstTileLabel !== page2Before.grid.firstTileLabel) {
      errors.push(`Pagination reset on height-only fullscreen resize: ${JSON.stringify(page2Before.pagination)} (${page2Before.grid.firstTileLabel}) -> ${JSON.stringify(page2Tall.pagination)} (${page2Tall.grid.firstTileLabel})`);
    }

    await applyViewport(cdp, vp390);
    await waitResize();
    await evalJson(cdp, `document.getElementById('btn-fullscreen')?.click()`, { userGesture: true });
    await waitForFullscreenSettled(cdp, false);
    const page2After = await inspectFullscreenAuditDom(cdp);
    metrics.after = { pagination: page2After.pagination, firstTile: page2After.grid.firstTileLabel, tileCount: page2After.grid.tileCount };
    errors.push(...assertFullscreenUiAgreement(page2After, enUi, 'paging after', { expectFullscreen: false }));
    if (page2After.pagination.pageInfo !== page2Before.pagination.pageInfo || page2After.grid.firstTileLabel !== page2Before.grid.firstTileLabel) {
      errors.push(`Pagination changed on fullscreen exit: ${JSON.stringify(page2Before.pagination)} (${page2Before.grid.firstTileLabel}) -> ${JSON.stringify(page2After.pagination)} (${page2After.grid.firstTileLabel})`);
    }
    if ((page2After.speech?.cancelCalls || 0) > 0) {
      errors.push(`Speech cancelled during paging fullscreen cycle (${page2After.speech.cancelCalls})`);
    }

    await setNavigationModeViaUi(cdp, 'scrolling');
    push({
      id: 'fullscreen_pagination:continuity:classic:phone-390',
      theme: 'classic',
      viewport: 'phone-390',
      kind: 'fullscreen',
      passed: errors.length === 0,
      errors,
      metrics,
    });
  }

  return { checks, realChromeFullscreenSupported, androidDeviceVerification: ANDROID_DEVICE_VERIFICATION_NOTE };
}

export async function runV12FeatureAudit({ cdp, viewports = VISUAL_VIEWPORTS, scrollFitViewports = SCROLL_FIT_VIEWPORTS } = {}) {
  const checks = [];
  const push = (entry) => checks.push(entry);
  const scriptChains = SCRIPT_RENDER_LANGS.map(code => (
    MULTILINGUAL_VISUAL_AUDIT_CHAINS.find(chain => chain.lang === code && chain.kind === 'family')
  )).filter(Boolean);

  for (const vp of viewports) {
    await applyViewport(cdp, vp);
    await reloadReady(cdp, vp);
    const desktopUserAgent = await evalJson(cdp, `navigator.userAgent`);
    console.log(`v1.2 feature audit: ${vp.label}`);

    for (const theme of VISUAL_THEMES) {
      await setAuditTheme(cdp, theme.id);
      await setLanguageSelect(cdp, 'en');
      await hideToast(cdp);
      await clearSentence(cdp);

      for (const chain of V12_ANSWER_STARTER_CHAINS) {
        const errors = [];
        await clearSentence(cdp);
        const built = [];
        for (let si = 0; si < chain.steps.length; si++) {
          const stepLabel = chain.steps[si];
          const hit = await clickTileAcrossApp(cdp, stepLabel, chain.board, si, 'en');
          if (!hit) {
            errors.push(`Missing tile "${stepLabel}" on step ${si + 1}`);
            break;
          }
          built.push(hit.text);
          await settleLayout(cdp);
          const dom = await inspectCurrentDomState(cdp);
          const expectedSentence = formatLocalizedSentence(built, 'en');
          const expectedBadge = `${getUiStrings('en').afterPrefix} "${getPredictionContextLabel(built, { lang: 'en' })}"`;
          if (dom.theme !== theme.id) errors.push(`Expected ${theme.id} theme, got ${dom.theme}`);
          if (dom.sentence !== expectedSentence) errors.push(`Sentence expected "${expectedSentence}", got "${dom.sentence}"`);
          if (dom.modeBadge !== expectedBadge) errors.push(`Badge expected ${JSON.stringify(expectedBadge)}, got ${JSON.stringify(dom.modeBadge)}`);
          if (vp.name === 'desktop' && !dom.modeBadgeVisible) errors.push('Context badge hidden on desktop');
          errors.push(...layoutIssues(dom, `${chain.id} step ${si + 1}`));
          if (si === chain.steps.length - 1 || errors.length > 0) {
            await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `v12__${theme.id}__${vp.name}__${chain.id}.png`));
          }
          if (errors.length > 0) break;
        }
        push({ id: `${chain.id}:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'answer_starter', passed: errors.length === 0, errors });
      }

      await clickTabById(cdp, 'topics');
      await hideToast(cdp);
      const hubDom = await inspectCurrentDomState(cdp);
      const hubErrors = layoutIssues(hubDom, 'topics-hub');
      if (hubDom.boardView !== 'topics-hub') hubErrors.push(`Topics hub view was "${hubDom.boardView}"`);
      if (hubDom.theme !== theme.id) hubErrors.push(`Hub theme ${hubDom.theme} !== ${theme.id}`);
      const hubLabels = await collectPagedTileLabels(cdp);
      const expectedHub = TOPIC_BOARD_IDS.map(id => getLocalizedBoards('en')[id].label);
      if (hubLabels.length !== expectedHub.length || expectedHub.some(label => !hubLabels.includes(label))) {
        hubErrors.push(`Hub labels ${JSON.stringify(hubLabels)} !== ${JSON.stringify(expectedHub)}`);
      }
      await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `v12__${theme.id}__${vp.name}__topics-hub.png`));
      push({ id: `topics-hub:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'topics', passed: hubErrors.length === 0, errors: hubErrors });

      for (const topicId of TOPIC_BOARD_IDS) {
        const board = getLocalizedBoards('en')[topicId];
        const errors = [];
        await clearSentence(cdp);
        const opened = await openTopic(cdp, topicId);
        if (!opened) errors.push(`Could not open topic ${topicId}`);
        const dom = await inspectCurrentDomState(cdp);
        errors.push(...layoutIssues(dom, topicId));
        if (dom.boardView !== `topic:${topicId}`) errors.push(`view ${dom.boardView}`);
        if (dom.theme !== theme.id) errors.push(`theme ${dom.theme}`);
        const labels = await collectPagedTileLabels(cdp);
        const expected = board.items.map(item => item.text);
        const unique = new Set(labels);
        if (unique.size !== 24 || expected.some(text => !unique.has(text))) {
          errors.push(`Expected 24 tiles, got ${unique.size}: ${JSON.stringify([...unique])}`);
        }
        await resetPaging(cdp);
        const first = board.items[0];
        const tapped = opened ? await clickTileWithPaging(cdp, first.text) : null;
        await settleLayout(cdp);
        if (!tapped) errors.push(`Could not tap "${first.text}" into Next Words`);
        else {
          const nextDom = await inspectCurrentDomState(cdp);
          errors.push(...layoutIssues(nextDom, `${topicId} next`));
          if (!nextDom.tabIds.includes('next')) errors.push('Next Words tab missing after topic tile tap');
          if ((nextDom.offeredTiles || []).length < 4) errors.push(`Next Words offered ${nextDom.offeredTiles?.length || 0}`);
          if (nextDom.sentence !== first.text) errors.push(`Sentence "${nextDom.sentence}" !== "${first.text}"`);
        }
        await clearSentence(cdp);
        if (errors.length > 0 || topicId === 'sports') {
          await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `v12__${theme.id}__${vp.name}__topic-${topicId}.png`));
        }
        push({ id: `topic:${topicId}:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'topic_board', passed: errors.length === 0, errors });
      }

      const pinErrors = [];
      await evalJson(cdp, `document.getElementById('btn-settings').click()`);
      await settleLayout(cdp);
      const pinProbe = await evalJson(cdp, `(() => {
        const boxes = [...document.querySelectorAll('#pinned-topics-list input[data-topic-id]')];
        return { count: boxes.length, ids: boxes.map(b => b.dataset.topicId) };
      })()`);
      if (!pinProbe || pinProbe.count !== TOPIC_BOARD_IDS.length) {
        pinErrors.push(`Expected ${TOPIC_BOARD_IDS.length} pin toggles, got ${JSON.stringify(pinProbe)}`);
      } else if (TOPIC_BOARD_IDS.some(id => !pinProbe.ids.includes(id))) {
        pinErrors.push(`Pin ids ${JSON.stringify(pinProbe.ids)}`);
      }
      const pinned = await evalJson(cdp, `(() => {
        const box = document.getElementById('pin-topic-sports');
        if (!box) return false;
        if (!box.checked) box.click();
        return box.checked;
      })()`);
      await closeSettings(cdp);
      if (!pinned) pinErrors.push('Could not pin sports');
      let dom = await inspectCurrentDomState(cdp);
      pinErrors.push(...layoutIssues(dom, 'pinned-tab'));
      if (!dom.tabIds.includes('sports')) pinErrors.push(`Pinned tab missing before reload: ${JSON.stringify(dom.tabIds)}`);
      await reloadReady(cdp, vp);
      // Read the reloaded theme before any re-apply. setAuditTheme here would
      // make "Theme lost on reload" pass even when persistence failed.
      dom = await inspectCurrentDomState(cdp);
      pinErrors.push(...layoutIssues(dom, 'pinned-after-reload'));
      if (dom.theme !== theme.id) pinErrors.push(`Theme lost on reload: ${dom.theme}`);
      if (dom.theme !== theme.id) await setAuditTheme(cdp, theme.id);
      if (!dom.tabIds.includes('sports')) pinErrors.push('Pinned sports tab did not survive reload');
      const stored = await evalJson(cdp, `(() => {
        try { return JSON.parse(localStorage.getItem('momma-voice-state-v2') || '{}').pinnedTopics || []; }
        catch { return []; }
      })()`);
      if (!Array.isArray(stored) || !stored.includes('sports')) pinErrors.push(`localStorage pinnedTopics ${JSON.stringify(stored)}`);
      await evalJson(cdp, `document.getElementById('btn-settings').click()`);
      await evalJson(cdp, `(() => {
        const box = document.getElementById('pin-topic-sports');
        if (box && box.checked) box.click();
        return true;
      })()`);
      await closeSettings(cdp);
      dom = await inspectCurrentDomState(cdp);
      if (dom.tabIds.includes('sports')) pinErrors.push('Sports tab remained after unpin');
      await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `v12__${theme.id}__${vp.name}__pin.png`));
      push({ id: `pin:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'pin', passed: pinErrors.length === 0, errors: pinErrors });

      const fsErrors = [];
      await hideToast(cdp);
      const before = await evalJson(cdp, `(() => {
        const btn = document.getElementById('btn-fullscreen');
        if (!btn) return null;
        return {
          hidden: Boolean(btn.hidden),
          pressed: btn.getAttribute('aria-pressed'),
          active: btn.classList.contains('is-active'),
        };
      })()`);
      if (!before) fsErrors.push('Fullscreen button missing');
      else if (before.hidden || before.pressed !== 'false' || before.active) {
        fsErrors.push(`Fullscreen initial state ${JSON.stringify(before)}`);
      }
      if (before && !before.hidden) {
        await evalJson(cdp, `document.getElementById('btn-fullscreen').click()`, { userGesture: true });
        await evalJson(cdp, `new Promise(r => setTimeout(r, 250))`);
        const entered = await evalJson(cdp, `(() => {
          const btn = document.getElementById('btn-fullscreen');
          return {
            pressed: btn?.getAttribute('aria-pressed') || '',
            active: btn?.classList.contains('is-active') || false,
            fs: Boolean(document.fullscreenElement || document.webkitFullscreenElement),
          };
        })()`);
        if (entered.fs) {
          if (entered.pressed !== 'true' || !entered.active) {
            fsErrors.push(`fullscreenchange did not sync enter state ${JSON.stringify(entered)}`);
          }
          await evalJson(cdp, `document.getElementById('btn-fullscreen').click()`, { userGesture: true });
          await evalJson(cdp, `new Promise(r => setTimeout(r, 250))`);
          const exited = await evalJson(cdp, `(() => {
            const btn = document.getElementById('btn-fullscreen');
            return {
              pressed: btn?.getAttribute('aria-pressed') || '',
              active: btn?.classList.contains('is-active') || false,
              fs: Boolean(document.fullscreenElement || document.webkitFullscreenElement),
            };
          })()`);
          if (exited.fs || exited.pressed !== 'false' || exited.active) {
            fsErrors.push(`fullscreenchange did not sync exit state ${JSON.stringify(exited)}`);
          }
        } else if (entered.pressed !== 'false' || entered.active) {
          fsErrors.push(`Rejected fullscreen left the button active ${JSON.stringify(entered)}`);
        }
        await evalJson(cdp, `(() => {
          const root = document.documentElement;
          root.requestFullscreen = undefined;
          root.webkitRequestFullscreen = undefined;
          document.dispatchEvent(new Event('fullscreenchange'));
          return true;
        })()`);
        await settleLayout(cdp);
        const missing = await inspectCurrentDomState(cdp);
        if (!missing.fullscreenHidden) {
          fsErrors.push('Missing requestFullscreen did not hide the button on a non-iPhone browser');
        }
        fsErrors.push(...layoutIssues(missing, 'fullscreen-unsupported'));
        await evalJson(cdp, `(() => {
          const root = document.documentElement;
          root.requestFullscreen = () => Promise.reject(new Error('fullscreen denied'));
          document.dispatchEvent(new Event('fullscreenchange'));
          return true;
        })()`);
        await hideToast(cdp);
        const desktopUa = await evalJson(cdp, `navigator.userAgent`);
        await cdp.send('Emulation.setUserAgentOverride', { userAgent: desktopUa || 'Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0' });
        await evalJson(cdp, `document.getElementById('btn-fullscreen').click()`, { userGesture: true });
        await evalJson(cdp, `new Promise(r => setTimeout(r, 40))`);
        const rejected = await inspectCurrentDomState(cdp);
        if (rejected.fullscreenPressed === 'true' || rejected.fullscreenActive) {
          fsErrors.push(`Rejected requestFullscreen stuck active: ${rejected.fullscreenPressed}`);
        }
        fsErrors.push(...layoutIssues(rejected, 'fullscreen-reject'));
        await hideToast(cdp);
        await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `v12__${theme.id}__${vp.name}__fullscreen.png`));
      }
      push({ id: `fullscreen:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'fullscreen', passed: fsErrors.length === 0, errors: fsErrors });

      for (const { device, shot, userAgent, tip } of INSTALL_TIP_DEVICES) {
        await cdp.send('Emulation.setUserAgentOverride', { userAgent });
        await reloadReady(cdp, vp);
        await setAuditTheme(cdp, theme.id);
        const tipErrors = [];
        const uaNow = await evalJson(cdp, `navigator.userAgent`);
        if (uaNow !== userAgent) tipErrors.push(`UA override did not apply: ${uaNow}`);
        await evalJson(cdp, `(() => {
          const root = document.documentElement;
          root.requestFullscreen = undefined;
          root.webkitRequestFullscreen = undefined;
          document.dispatchEvent(new Event('fullscreenchange'));
          return true;
        })()`);
        await settleLayout(cdp);
        const tipDom = await inspectCurrentDomState(cdp);
        tipErrors.push(...layoutIssues(tipDom, `${shot}-fullscreen`));
        if (tipDom.fullscreenHidden) tipErrors.push(`${device} fullscreen button was hidden`);
        if (tipDom.fullscreenTitle !== tip) {
          tipErrors.push(`${device} title "${tipDom.fullscreenTitle}" !== "${tip}"`);
        }
        if (tipDom.fullscreenAriaLabel !== tip || tipDom.fullscreenLabel !== tip) {
          tipErrors.push(`${device} aria-label/label "${tipDom.fullscreenAriaLabel}" / "${tipDom.fullscreenLabel}" !== "${tip}"`);
        }
        if (tipDom.fullscreenMode !== 'tip' || !tipDom.fullscreenIsTip || tipDom.fullscreenPressed || tipDom.fullscreenActive) {
          tipErrors.push(`${device} button lacks tip semantics: mode=${tipDom.fullscreenMode} isTip=${tipDom.fullscreenIsTip} pressed="${tipDom.fullscreenPressed}" active=${tipDom.fullscreenActive}`);
        }
        await hideToast(cdp);
        await evalJson(cdp, `document.getElementById('btn-fullscreen').click()`, { userGesture: true });
        await evalJson(cdp, `new Promise(r => setTimeout(r, 40))`);
        const tipped = await inspectCurrentDomState(cdp);
        if (tipped.toastHidden || tipped.toastText !== tip) {
          tipErrors.push(`${device} tip toast "${tipped.toastText}" hidden=${tipped.toastHidden}`);
        }
        tipErrors.push(...layoutIssues(tipped, `${shot}-toast`));
        await hideToast(cdp);
        await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `v12__${theme.id}__${vp.name}__fullscreen-${shot}.png`));
        push({ id: `fullscreen-${shot}:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'fullscreen', passed: tipErrors.length === 0, errors: tipErrors });
      }
      await cdp.send('Emulation.setUserAgentOverride', { userAgent: desktopUserAgent });
      await reloadReady(cdp, vp);
      await setAuditTheme(cdp, theme.id);

      for (const lang of SCRIPT_RENDER_LANGS) {
        const errors = [];
        await setLanguageSelect(cdp, lang);
        await hideToast(cdp);
        await settleLayout(cdp);
        const meta = getLanguageMeta(lang);
        const ui = getUiStrings(lang);
        const home = await inspectCurrentDomState(cdp);
        errors.push(...layoutIssues(home, `${lang} home`));
        if (home.docDir !== (meta.dir || 'ltr')) errors.push(`${lang} dir ${home.docDir} !== ${meta.dir}`);
        if (home.theme !== theme.id) errors.push(`${lang} theme ${home.theme}`);
        const homeText = (home.offeredTiles || []).map(tile => tile.text).join(' ');
        if (!homeText.trim()) errors.push(`${lang} home rendered no tiles`);
        await clickTabById(cdp, 'topics');
        const hub = await inspectCurrentDomState(cdp);
        errors.push(...layoutIssues(hub, `${lang} topics hub`));
        const labels = await collectPagedTileLabels(cdp);
        const englishLabels = new Set(TOPIC_BOARD_IDS.map(id => getLocalizedBoards('en')[id].label));
        if (labels.length !== TOPIC_BOARD_IDS.length) errors.push(`${lang} hub count ${labels.length}`);
        for (const label of labels) {
          if (englishLabels.has(label)) errors.push(`${lang} topics hub leaked English label "${label}"`);
        }
        if (!labels.includes(ui.tabs.sports)) errors.push(`${lang} missing localized sports label ${ui.tabs.sports}`);
        const opened = await openTopic(cdp, 'sports');
        if (!opened) errors.push(`${lang} could not open sports`);
        const sportsDom = await inspectCurrentDomState(cdp);
        errors.push(...layoutIssues(sportsDom, `${lang} sports`));
        const sportsLabels = await collectPagedTileLabels(cdp);
        if (new Set(sportsLabels).size !== 24) errors.push(`${lang} sports tile count ${new Set(sportsLabels).size}`);
        const chain = scriptChains.find(item => item.lang === lang);
        if (chain) {
          await clearSentence(cdp);
          await clickTabById(cdp, chain.board);
          const built = [];
          for (let si = 0; si < chain.steps.length; si++) {
            const hit = await clickTileAcrossApp(cdp, chain.steps[si], chain.board, si, lang);
            if (!hit) {
              errors.push(`[${lang}] missing "${chain.steps[si]}"`);
              break;
            }
            built.push(hit.text);
            await settleLayout(cdp);
            const stepped = await inspectCurrentDomState(cdp);
            errors.push(...layoutIssues(stepped, `${lang} ${chain.id} step ${si + 1}`));
            if (stepped.docDir !== (chain.expectDir || meta.dir || 'ltr')) {
              errors.push(`[${lang}] dir ${stepped.docDir}`);
            }
            if (chain.expectNoSpaces && stepped.sentence.includes(' ')) {
              errors.push(`[${lang}] unexpected space in "${stepped.sentence}"`);
            }
          }
        }
        if (errors.length > 0 || lang === 'ar' || lang === 'zh') {
          await captureScreenshot(cdp, path.join(SCREENSHOTS_DIR, `v12__${theme.id}__${vp.name}__${lang}.png`));
        }
        push({ id: `script:${lang}:${theme.id}:${vp.name}`, theme: theme.id, viewport: vp.name, kind: 'script', passed: errors.length === 0, errors });
      }

      await setLanguageSelect(cdp, 'en');
      await hideToast(cdp);
    }
  }

  const scrollFitChecks = await runScrollFitAudit({ cdp, viewports: scrollFitViewports });
  checks.push(...scrollFitChecks);

  const inlineFilterChecks = await runInlineLetterFilterAudit({ cdp });
  checks.push(...inlineFilterChecks);

  const fullscreenAudit = await runFullscreenLifecycleAudit({ cdp });
  checks.push(...fullscreenAudit.checks);

  const safeAreaChecks = await runSafeAreaAudit({ cdp });
  checks.push(...safeAreaChecks);

  return {
    checks,
    failed: checks.filter(check => !check.passed).length,
    themes: VISUAL_THEMES.map(theme => theme.id),
    realChromeFullscreenSupported: fullscreenAudit.realChromeFullscreenSupported,
    androidDeviceVerification: fullscreenAudit.androidDeviceVerification,
  };
}

export async function runVisualAudit({
  auditResult,
  anomalies,
  chains = VISUAL_AUDIT_CHAINS,
  multilingualChains = MULTILINGUAL_VISUAL_AUDIT_CHAINS,
  viewports = VISUAL_VIEWPORTS,
  writeReport = true,
  skipChainWalk = false,
} = {}) {
  const chromePath = findChromiumBinary();
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  // Clear stale screenshots from previous runs so gallery stays clean
  for (const existing of fs.readdirSync(SCREENSHOTS_DIR)) {
    if (existing.endsWith('.png')) {
      try { fs.unlinkSync(path.join(SCREENSHOTS_DIR, existing)); } catch {}
    }
  }

  const server = await startStaticServer(ROOT_DIR);
  const browser = await launchChromium(chromePath);
  const { cdp } = browser;

  const consoleErrors = [];
  const pageErrors = [];

  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');

    cdp.on('Runtime.exceptionThrown', (params) => {
      const detail = params?.exceptionDetails;
      pageErrors.push(detail?.exception?.description || detail?.text || 'Unhandled page exception');
    });
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params?.type === 'error') {
        const msg = (params.args || []).map(a => a.value ?? a.description ?? '').join(' ');
        consoleErrors.push(msg || 'console.error');
      }
    });
    cdp.on('Log.entryAdded', (params) => {
      const entry = params?.entry;
      if (entry?.level === 'error') {
        consoleErrors.push(`${entry.source}: ${entry.text}`);
      }
    });

    const allChains = [
      ...chains.map(c => ({ ...c, lang: c.lang || 'en' })),
      ...multilingualChains,
    ];
    const chainRecords = allChains.map(c => ({
      id: c.id,
      lang: c.lang,
      label: c.label,
      category: c.category,
      board: c.board,
      steps: c.steps,
      runs: {},
    }));

    let totalRuns = 0;
    let passedRuns = 0;
    let failedRuns = 0;
    let totalSteps = 0;
    let overflowFailures = 0;
    let clipFailures = 0;
    let midWordBreakFailures = 0;
    let assertionFailures = 0;
    const multilingualLanguagesWalked = new Set();

    if (!skipChainWalk) for (const vp of viewports) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: vp.deviceScaleFactor,
        mobile: vp.mobile,
      });

      const loadDone = new Promise((resolve) => {
        const handler = () => {
          cdp.off('Page.loadEventFired', handler);
          resolve();
        };
        cdp.on('Page.loadEventFired', handler);
      });
      await cdp.send('Page.navigate', { url: server.url });
      await loadDone;
      await waitForAppReady(cdp);

      // Clean state once per viewport, then turn off speak-on-tap inside headless Chromium
      // so the missing-OS-TTS toast does not obscure bottom-row tiles in screenshots.
      await evalJson(cdp, `(() => { localStorage.clear(); return true; })()`);
      const reloadDone = new Promise((resolve) => {
        const handler = () => {
          cdp.off('Page.loadEventFired', handler);
          resolve();
        };
        cdp.on('Page.loadEventFired', handler);
      });
      await cdp.send('Page.reload', { ignoreCache: true });
      await reloadDone;
      await waitForAppReady(cdp);
      await evalJson(cdp, `(() => {
        const btnSettings = document.getElementById('btn-settings');
        const fullLevel = document.getElementById('support-level-full');
        const toggle = document.getElementById('toggle-speak-tap');
        const closeBtn = document.querySelector('#modal-settings [data-close-modal="modal-settings"]');
        if (btnSettings && ((fullLevel && !fullLevel.checked) || (toggle && toggle.checked))) {
          btnSettings.click();
          if (fullLevel && !fullLevel.checked) fullLevel.click();
          if (toggle && toggle.checked) toggle.click();
          if (closeBtn) closeBtn.click();
        }
        return true;
      })()`);

      let currentLang = 'en';
      for (let ci = 0; ci < allChains.length; ci++) {
        const chain = allChains[ci];
        const chainLang = chain.lang || 'en';
        const isMultilingual = ci >= chains.length;
        if (isMultilingual) multilingualLanguagesWalked.add(chainLang);
        const langMeta = getLanguageMeta(chainLang);
        const langUi = getUiStrings(chainLang);
        const localizedBoards = getLocalizedBoards(chainLang);
        const expectedDir = chain.expectDir || langMeta.dir || 'ltr';
        totalRuns += 1;

        if (currentLang !== chainLang) {
          await setLanguageSelect(cdp, chainLang);
          currentLang = chainLang;
        }
        if (chain.translateTo) {
          await setSpeakLanguageSelect(cdp, chain.translateTo);
        }

        // Reset sentence via Clear button (clean real UI flow)
        await evalJson(cdp, `(() => {
          const btn = document.getElementById('btn-clear');
          if (btn && !btn.disabled) btn.click();
          return true;
        })()`);

        const stepResults = [];
        let runPassed = true;
        const builtTokens = [];

        for (let si = 0; si < chain.steps.length; si++) {
          const stepLabel = chain.steps[si];
          const stepNumber = si + 1;
          const isFinal = si === chain.steps.length - 1;
          const isDiagnostic = Array.isArray(chain.captureSteps) && chain.captureSteps.includes(stepNumber);
          const stepErrors = [];

          // If step 0 is an instantSpeak tile with speakText, app records speakText as token
          const boardItem = si === 0
            ? localizedBoards[chain.board]?.items?.find(it => normalizeKey(it.text) === normalizeKey(stepLabel))
            : null;
          const clickHit = await clickTileAcrossApp(cdp, stepLabel, chain.board, si, chainLang);
          totalSteps += 1;
          if (!clickHit) {
            stepErrors.push(`[${chainLang}] Tile "${stepLabel}" not found in ${si === 0 ? 'starter boards' : 'Next Words'} on step ${stepNumber}`);
            runPassed = false;
            assertionFailures += 1;
            stepResults.push({
              stepNumber,
              clickedLabel: stepLabel,
              clickVia: 'MISSING',
              tokens: [...builtTokens],
              sentence: '',
              modeBadge: '',
              modeBadgeVisible: false,
              overflowX: 0,
              clippedBottom: 0,
              midWordBreaks: [],
              offeredTiles: [],
              isFinal,
              isDiagnostic,
              screenshot: null,
              passed: false,
              errors: stepErrors,
            });
            break;
          }

          const tokenText = boardItem?.instantSpeak && boardItem?.speakText ? boardItem.speakText : clickHit.text;
          builtTokens.push(tokenText);
          // Let layout settle before measuring and capturing
          await evalJson(cdp, `new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
          const dom = await inspectCurrentDomState(cdp);

          const expectedSentence = formatLocalizedSentence(builtTokens, chainLang);
          const expectedContext = getPredictionContextLabel(builtTokens, { lang: chainLang });
          const expectedBadge = `${langUi.afterPrefix} "${expectedContext}"`;

          if (dom.docDir !== expectedDir) {
            stepErrors.push(`[${chainLang}] Document dir mismatch: expected "${expectedDir}", got "${dom.docDir}"`);
            assertionFailures += 1;
          }
          if (dom.sentenceDir !== expectedDir) {
            stepErrors.push(`[${chainLang}] Sentence dir mismatch: expected "${expectedDir}", got "${dom.sentenceDir}"`);
            assertionFailures += 1;
          }
          if (dom.sentence !== expectedSentence) {
            stepErrors.push(`[${chainLang}] Sentence mismatch: expected "${expectedSentence}", got "${dom.sentence}"`);
            assertionFailures += 1;
          }
          if (chain.expectNoSpaces && dom.sentence.includes(' ')) {
            stepErrors.push(`[${chainLang}] noSpaces violation: unexpected space in "${dom.sentence}"`);
            assertionFailures += 1;
          }
          if (dom.modeBadge !== expectedBadge) {
            stepErrors.push(`[${chainLang}] Context badge mismatch: expected ${JSON.stringify(expectedBadge)}, got ${JSON.stringify(dom.modeBadge)}`);
            assertionFailures += 1;
          }
          if (vp.name === 'desktop' && !dom.modeBadgeVisible) {
            stepErrors.push(`[${chainLang}] Context badge #mode-badge is unexpectedly hidden on desktop`);
            assertionFailures += 1;
          }
          if (dom.overflowX > 0) {
            stepErrors.push(`[${chainLang}] Horizontal overflow detected: overflowX=${dom.overflowX}px`);
            overflowFailures += 1;
          }
          if (dom.clippedBottom > 0) {
            stepErrors.push(`[${chainLang}] Bottom clipping detected (${dom.clippedBottom}): ${JSON.stringify(dom.clippedDetails)}`);
            clipFailures += 1;
          }
          if (dom.midWordBreaks.length > 0) {
            stepErrors.push(`[${chainLang}] Mid-word wrap inside tile label: ${JSON.stringify(dom.midWordBreaks)}`);
            midWordBreakFailures += 1;
          }
          if (dom.emptyLabels > 0) {
            stepErrors.push(`[${chainLang}] Empty tile labels rendered: ${dom.emptyLabels}`);
            assertionFailures += 1;
          }
          if (dom.duplicateTiles.length > 0) {
            stepErrors.push(`[${chainLang}] Duplicate visible tiles rendered: ${JSON.stringify(dom.duplicateTiles)}`);
            assertionFailures += 1;
          }

          const requiredNext = chain.expectNextAtStep?.[stepNumber];
          if (Array.isArray(requiredNext) && requiredNext.length > 0) {
            const visibleNorms = new Set(dom.offeredTiles.slice(0, 12).map(t => normalizeKey(t.text)));
            for (const req of requiredNext) {
              if (!visibleNorms.has(normalizeKey(req))) {
                stepErrors.push(`[${chainLang}] Expected tile "${req}" on Page 1 of Next Words after ${JSON.stringify(builtTokens)}, got ${JSON.stringify(dom.offeredTiles.slice(0, 12).map(t => t.text))}`);
                assertionFailures += 1;
              }
            }
          }

          if (chain.checkGermanAgreement || chainLang === 'de') {
            const deIssues = checkGermanSentenceAgreement(dom.sentence);
            if (deIssues.length > 0) {
              stepErrors.push(...deIssues);
              assertionFailures += deIssues.length;
            }
          }

          if (chainLang === 'en') {
            const leaks = checkDomTileLinguisticLeaks(builtTokens, dom.offeredTiles);
            if (leaks.length > 0) {
              stepErrors.push(...leaks);
              assertionFailures += leaks.length;
            }
          }

          if (isFinal && chain.translateTo) {
            if (dom.translationHidden) {
              stepErrors.push(`[${chainLang}→${chain.translateTo}] Translation bar #sentence-translation is hidden`);
              assertionFailures += 1;
            }
            if (chain.expectedTranslation && dom.translationText !== chain.expectedTranslation) {
              stepErrors.push(`[${chainLang}→${chain.translateTo}] Translation mismatch: expected "${chain.expectedTranslation}", got "${dom.translationText}"`);
              assertionFailures += 1;
            }
            if (dom.translationUntranslated) {
              stepErrors.push(`[${chainLang}→${chain.translateTo}] Untranslated warning shown for "${dom.translationText}"`);
              assertionFailures += 1;
            }
            for (const forbidden of (chain.forbidInTranslation || [])) {
              if (dom.translationText.includes(forbidden)) {
                stepErrors.push(`[${chainLang}→${chain.translateTo}] Forbidden token "${forbidden}" found in translation "${dom.translationText}"`);
                assertionFailures += 1;
              }
            }
          }

          let screenshotRel = null;
          if (isFinal || isDiagnostic || stepErrors.length > 0) {
            const suffix = isFinal ? 'final' : `step${stepNumber}`;
            const fileName = `${vp.name}__${chain.id}__${suffix}.png`;
            const absPath = path.join(SCREENSHOTS_DIR, fileName);
            await captureScreenshot(cdp, absPath);
            screenshotRel = `screenshots/${fileName}`;
          }

          const stepPassed = stepErrors.length === 0;
          if (!stepPassed) runPassed = false;

          stepResults.push({
            stepNumber,
            clickedLabel: stepLabel,
            clickVia: clickHit.via,
            tokens: [...builtTokens],
            sentence: dom.sentence,
            modeBadge: dom.modeBadge,
            modeBadgeVisible: dom.modeBadgeVisible,
            activeTab: dom.activeTab,
            pageInfo: dom.pageInfo,
            overflowX: dom.overflowX,
            clippedBottom: dom.clippedBottom,
            midWordBreaks: dom.midWordBreaks,
            offeredTiles: dom.offeredTiles,
            isFinal,
            isDiagnostic,
            screenshot: screenshotRel,
            passed: stepPassed,
            errors: stepErrors,
          });
        }

        if (chain.translateTo) {
          await setSpeakLanguageSelect(cdp, 'same');
        }

        if (runPassed) passedRuns += 1;
        else failedRuns += 1;

        chainRecords[ci].runs[vp.name] = {
          passed: runPassed,
          steps: stepResults,
        };
      }
    }

    if (skipChainWalk) {
      await applyViewport(cdp, viewports[0]);
      const loadDone = new Promise((resolve) => {
        const handler = () => {
          cdp.off('Page.loadEventFired', handler);
          resolve();
        };
        cdp.on('Page.loadEventFired', handler);
      });
      await cdp.send('Page.navigate', { url: server.url });
      await loadDone;
      await waitForAppReady(cdp);
    }
    console.log(`v1.2 feature audit: ${VISUAL_THEMES.length} themes × ${viewports.length} viewports`);
    const features = await runV12FeatureAudit({ cdp, viewports });

    const report = {
      generatedAt: new Date().toISOString(),
      mode: 'visual',
      browserPath: chromePath,
      serverUrl: server.url,
      viewports,
      themes: VISUAL_THEMES,
      features,
      deterministic: {
        uniqueStarters: auditResult.stats.uniqueStarters,
        totalChains: auditResult.stats.totalChains,
        totalStates: auditResult.stats.totalStates,
        byCategory: auditResult.stats.byCategory,
        multilingualLanguages: auditResult.multilingual?.languagesChecked || 0,
        multilingualChains: auditResult.multilingual?.totalChains || 0,
        anomalyCount: anomalies.length,
        anomalies,
      },
      summary: {
        totalRuns,
        passedRuns,
        failedRuns,
        totalSteps,
        multilingualLanguages: multilingualLanguagesWalked.size,
        multilingualChains: multilingualChains.length,
        overflowFailures,
        clipFailures,
        midWordBreakFailures,
        assertionFailures,
        consoleErrors: consoleErrors.length,
        pageErrors: pageErrors.length,
        featureChecks: features.checks.length,
        featureFailures: features.failed,
        themesChecked: features.themes.length,
      },
      consoleErrors,
      pageErrors,
      chains: chainRecords,
    };

    if (writeReport) {
      fs.mkdirSync(REPORT_DIR, { recursive: true });
      fs.writeFileSync(REPORT_JSON_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8');
      fs.writeFileSync(REPORT_HTML_PATH, generateVisualReportHtml(report), 'utf8');
    }

    return report;
  } finally {
    await browser.shutdown();
    await server.close();
  }
}

export function runAudit({ writeReport = true } = {}) {
  const auditResult = generateAuditChains();
  const englishAnomalies = auditChainAnomalies(auditResult);
  const multilingual = auditMultilingualChains();
  const anomalies = [...englishAnomalies, ...multilingual.anomalies];
  auditResult.multilingual = {
    languagesChecked: multilingual.languagesChecked,
    coveredLanguages: multilingual.coveredLanguages,
    totalChains: multilingual.totalChains,
    anomalyCount: multilingual.anomalies.length,
  };

  if (writeReport) {
    fs.mkdirSync(REPORT_DIR, { recursive: true });
    const payload = {
      ...auditResult,
      anomalyCount: anomalies.length,
      anomalies,
    };
    fs.writeFileSync(CHAINS_JSON_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  }

  return { auditResult, anomalies, chainsJsonPath: CHAINS_JSON_PATH };
}

function formatAnomalyReport(anomalies) {
  const lines = [`FAIL: ${anomalies.length} linguistic/structural anomaly(ies) detected:`];
  for (const a of anomalies.slice(0, 50)) {
    lines.push(
      `  [${a.type}] chain="${a.chain}" | tile=${JSON.stringify(a.offendingTile)} | ctx=${JSON.stringify(a.contextLabel)} | trace=${JSON.stringify(a.ruleTrace)} | ${a.message}`,
    );
  }
  if (anomalies.length > 50) {
    lines.push(`  ... and ${anomalies.length - 50} more anomaly(ies)`);
  }
  return lines.join('\n');
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const noBrowser = args.has('--no-browser');
  const { auditResult, anomalies, chainsJsonPath } = runAudit({ writeReport: true });

  console.log(
    `Generated ${auditResult.stats.totalChains} chains (${auditResult.stats.totalStates} unique states) from ${auditResult.stats.uniqueStarters} starters across ${auditResult.boards.length} English boards + ${auditResult.multilingual.totalChains} multilingual chains across ${auditResult.multilingual.languagesChecked} languages.`,
  );
  console.log(`Wrote ${path.relative(ROOT_DIR, chainsJsonPath)}`);
  console.log(`Category breakdown: ${JSON.stringify(auditResult.stats.byCategory)}`);

  if (anomalies.length > 0) {
    console.error(formatAnomalyReport(anomalies));
    process.exit(1);
  }

  console.log(`PASS: 0 anomalies across all ${auditResult.boards.length} v1.2 boards, declarative pairs, interrogative triples, object-pronoun chains, target adult chains, matrix generalization chains, answer-starter flows, and ${auditResult.multilingual.languagesChecked}-language family/clinical/answer-starter/topic chains.`);
  if (args.has('--inline-filter-only')) {
    const chromePath = findChromiumBinary();
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    const server = await startStaticServer(ROOT_DIR);
    const browser = await launchChromium(chromePath);
    try {
      await browser.cdp.send('Page.enable');
      await browser.cdp.send('Runtime.enable');
      const loadDone = new Promise((resolve) => {
        const handler = () => {
          browser.cdp.off('Page.loadEventFired', handler);
          resolve();
        };
        browser.cdp.on('Page.loadEventFired', handler);
      });
      await browser.cdp.send('Page.navigate', { url: server.url });
      await loadDone;
      await waitForAppReady(browser.cdp);
      const checks = await runInlineLetterFilterAudit({ cdp: browser.cdp });
      const failed = checks.filter(check => !check.passed);
      for (const check of checks) {
        console.log(`${check.passed ? 'PASS' : 'FAIL'} ${check.id}${check.errors.length ? `: ${check.errors.join(' | ')}` : ''}`);
      }
      if (failed.length > 0) {
        throw new Error(`${failed.length} inline-filter chain anomaly(ies)`);
      }
      console.log(`PASS: inline letter-filter chain, 0 anomalies across ${checks.length} viewports (390×690, 768×820, 1366×768).`);
    } finally {
      await browser.shutdown();
      await server.close();
    }
    return;
  }
  if (args.has('--scroll-fit-only')) {
    const chromePath = findChromiumBinary();
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    const server = await startStaticServer(ROOT_DIR);
    const browser = await launchChromium(chromePath);
    try {
      await browser.cdp.send('Page.enable');
      await browser.cdp.send('Runtime.enable');
      const loadDone = new Promise((resolve) => {
        const handler = () => {
          browser.cdp.off('Page.loadEventFired', handler);
          resolve();
        };
        browser.cdp.on('Page.loadEventFired', handler);
      });
      await browser.cdp.send('Page.navigate', { url: server.url });
      await loadDone;
      await waitForAppReady(browser.cdp);
      const checks = await runScrollFitAudit({ cdp: browser.cdp });
      const failed = checks.filter(check => !check.passed);
      for (const check of checks) {
        console.log(`${check.passed ? 'PASS' : 'FAIL'} ${check.id}${check.errors.length ? `: ${check.errors.join(' | ')}` : ''}`);
      }
      if (failed.length > 0) {
        throw new Error(`${failed.length} scroll-fit audit anomaly(ies)`);
      }
      console.log(`PASS: scroll-fit audit, 0 anomalies across ${checks.length} checks.`);
    } finally {
      await browser.shutdown();
      await server.close();
    }
    return;
  }
  if (args.has('--fullscreen-only')) {
    const chromePath = findChromiumBinary();
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    const server = await startStaticServer(ROOT_DIR);
    const browser = await launchChromium(chromePath);
    try {
      await browser.cdp.send('Page.enable');
      await browser.cdp.send('Runtime.enable');
      const loadDone = new Promise((resolve) => {
        const handler = () => {
          browser.cdp.off('Page.loadEventFired', handler);
          resolve();
        };
        browser.cdp.on('Page.loadEventFired', handler);
      });
      await browser.cdp.send('Page.navigate', { url: server.url });
      await loadDone;
      await waitForAppReady(browser.cdp);
      const result = await runFullscreenLifecycleAudit({ cdp: browser.cdp });
      const failed = result.checks.filter(check => !check.passed);
      for (const check of result.checks) {
        console.log(`${check.passed ? 'PASS' : 'FAIL'} ${check.id}${check.errors.length ? `: ${check.errors.join(' | ')}` : ''}`);
      }
      console.log(`Real Chrome fullscreen supported: ${result.realChromeFullscreenSupported}`);
      console.log(`Android real-device check: ${result.androidDeviceVerification.verified ? 'VERIFIED' : 'NOT RUN'} — ${result.androidDeviceVerification.reason}`);
      if (failed.length > 0) {
        throw new Error(`${failed.length} fullscreen lifecycle audit anomaly(ies)`);
      }
      console.log(`PASS: fullscreen lifecycle audit, 0 anomalies across ${result.checks.length} checks.`);
    } finally {
      await browser.shutdown();
      await server.close();
    }
    return;
  }
  if (args.has('--safe-area-only')) {
    const chromePath = findChromiumBinary();
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    const server = await startStaticServer(ROOT_DIR);
    const browser = await launchChromium(chromePath);
    try {
      await browser.cdp.send('Page.enable');
      await browser.cdp.send('Runtime.enable');
      const loadDone = new Promise((resolve) => {
        const handler = () => {
          browser.cdp.off('Page.loadEventFired', handler);
          resolve();
        };
        browser.cdp.on('Page.loadEventFired', handler);
      });
      await browser.cdp.send('Page.navigate', { url: server.url });
      await loadDone;
      await waitForAppReady(browser.cdp);
      const checks = await runSafeAreaAudit({ cdp: browser.cdp });
      const failed = checks.filter(check => !check.passed);
      for (const check of checks) {
        console.log(`${check.passed ? 'PASS' : 'FAIL'} ${check.id}${check.errors.length ? `: ${check.errors.join(' | ')}` : ''}`);
      }
      if (failed.length > 0) {
        throw new Error(`${failed.length} safe-area audit anomaly(ies)`);
      }
      console.log(`PASS: safe-area audit, 0 anomalies across ${checks.length} checks (390×690 & 690×390).`);
    } finally {
      await browser.shutdown();
      await server.close();
    }
    return;
  }
  if (noBrowser) return;

  const v12Only = args.has('--v12-only');
  console.log(`Running headless Chromium visual audit (${VISUAL_AUDIT_CHAINS.length} English + ${MULTILINGUAL_VISUAL_AUDIT_CHAINS.length} multilingual chains across ${SUPPORTED_LANGUAGES.length} languages × ${VISUAL_VIEWPORTS.length} viewports × ${VISUAL_THEMES.length} themes)...`);
  const report = await runVisualAudit({ auditResult, anomalies, writeReport: true, skipChainWalk: v12Only });
  const s = report.summary;
  console.log(`Browser: ${report.browserPath}`);
  console.log(`Wrote ${path.relative(ROOT_DIR, REPORT_JSON_PATH)}`);
  console.log(`Wrote ${path.relative(ROOT_DIR, REPORT_HTML_PATH)}`);
  console.log(
    `Visual summary: ${s.passedRuns}/${s.totalRuns} runs passed (${s.totalSteps} tile taps, ${s.multilingualLanguages} languages) | overflow=${s.overflowFailures} clipped=${s.clipFailures} midWord=${s.midWordBreakFailures} assertions=${s.assertionFailures} consoleErrors=${s.consoleErrors} pageErrors=${s.pageErrors} featureFailures=${s.featureFailures || 0}`,
  );

  if (s.failedRuns > 0 || s.consoleErrors > 0 || s.pageErrors > 0 || (s.featureFailures || 0) > 0) {
    for (const err of report.consoleErrors) console.error(`[console.error] ${err}`);
    for (const err of report.pageErrors) console.error(`[pageerror] ${err}`);
    for (const chain of report.chains) {
      for (const vp of report.viewports) {
        const run = chain.runs[vp.name];
        if (!run || run.passed) continue;
        for (const st of run.steps) {
          if (st.errors.length > 0) {
            console.error(`  FAIL [${vp.name}] ${chain.id} step ${st.stepNumber} (${st.clickedLabel}): ${st.errors.join(' | ')}`);
          }
        }
      }
    }
    for (const check of report.features?.checks || []) {
      if (!check.passed) console.error(`  FAIL [${check.theme}/${check.viewport}] ${check.id}: ${(check.errors || []).join(' | ')}`);
    }
    process.exit(1);
  }
  console.log('PASS: All visual browser checks passed across Classic and Night, desktop (1104×840) and mobile (390×690), with 0 anomalies.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error('FATAL:', err?.stack || err);
    process.exit(1);
  });
}
