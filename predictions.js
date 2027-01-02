import {
  SUPPORTED_LANGUAGES,
  LANGUAGE_PACKS,
  CONCEPT_PHRASES,
  PAIN_LOCATION_CONCEPTS,
  COMMON_CONCEPTS,
  FRAGMENT_CONCEPTS,
  REQUIRED_CONCEPT_IDS,
  getLanguageMeta,
} from './langs.js';
import {
  MATRIX_POS_TAGS,
  MATRIX_SEMANTIC_CLASSES,
  MATRIX_LAYER_WEIGHTS,
  MATRIX_PHRASE_LAYERS,
  MATRIX_VOCAB,
  MATRIX_SLOT_TRANSITIONS,
  registerMatrixWord,
  registerMatrixWords,
  unregisterMatrixWord,
  resetMatrixCustomVocab,
  lookupMatrixWord,
  hasCustomMatrixVocabToken,
  getMatrixPhraseMatches,
  getMatrixGrammarMatches,
  getMatrixPredictions,
  getMatrixContextLabel,
  computeLearnedBoost,
} from './matrix.js';
export {
  SUPPORTED_LANGUAGES,
  LANGUAGE_PACKS,
  CONCEPT_PHRASES,
  PAIN_LOCATION_CONCEPTS,
  COMMON_CONCEPTS,
  FRAGMENT_CONCEPTS,
  REQUIRED_CONCEPT_IDS,
  getLanguageMeta,
  MATRIX_POS_TAGS,
  MATRIX_SEMANTIC_CLASSES,
  MATRIX_LAYER_WEIGHTS,
  MATRIX_PHRASE_LAYERS,
  MATRIX_VOCAB,
  MATRIX_SLOT_TRANSITIONS,
  registerMatrixWord,
  registerMatrixWords,
  unregisterMatrixWord,
  resetMatrixCustomVocab,
  lookupMatrixWord,
  getMatrixPhraseMatches,
  getMatrixGrammarMatches,
  getMatrixPredictions,
  getMatrixContextLabel,
  computeLearnedBoost,
};

// Momma Voice — Button-Driven Predictive AAC Engine (Large-Target Dexterity Edition)
// Pure ES module (works identically in browser and Node tests, 100% offline).

export const DEFAULT_PEOPLE = [
  'Dad', 'Mom', 'Cindy', 'Brett', 'Michael',
  'Mason', 'Ellie', 'Logan', 'Caydence', 'Friend',
];

export const DEFAULT_PERSON_FOLLOW_UPS = [
  'is coming', 'called', 'please call', 'check on',
  'tell them hi', 'I love you', 'where are they', 'when coming',
  'is here', 'and', 'now', 'later',
];

// Home screen: 24 extra-large buttons across 2 pages (Page 1: 4 urgent 1-tap needs + 8 core starters; Page 2: 12 more high-frequency starters)
export const DEFAULT_STARTERS = [
  // Page 1 (12 tiles)
  { text: 'Restroom', speakText: 'I need to use the restroom', instantSpeak: true, role: 'urgent', conceptId: 'urgent.restroom' },
  { text: 'Get nurse', speakText: 'Please get the nurse', instantSpeak: true, role: 'urgent', conceptId: 'urgent.nurse' },
  { text: 'Pain', speakText: 'I am in pain', instantSpeak: true, role: 'urgent', conceptId: 'urgent.pain' },
  { text: 'Water', speakText: 'I need water', instantSpeak: true, role: 'urgent', conceptId: 'urgent.water' },
  { text: 'I', role: 'starter', conceptId: 'core.i' },
  { text: 'You', role: 'starter', conceptId: 'core.you' },
  { text: 'When', role: 'question', conceptId: 'q.when' },
  { text: 'What', role: 'question', conceptId: 'q.what' },
  { text: 'The', role: 'starter', conceptId: 'core.the' },
  { text: 'Can', role: 'question', conceptId: 'q.can' },
  { text: 'Call', role: 'action', conceptId: 'core.call' },
  { text: 'Check on', role: 'action', conceptId: 'core.check_on' },
  // Page 2 (12 tiles)
  { text: 'How', role: 'question', conceptId: 'q.how' },
  { text: 'Are', role: 'question', conceptId: 'q.are' },
  { text: 'Is', role: 'question', conceptId: 'q.is' },
  { text: 'Where', role: 'question', conceptId: 'q.where' },
  { text: 'Who', role: 'question', conceptId: 'q.who' },
  { text: 'We', role: 'starter', conceptId: 'core.we' },
  { text: 'Do', role: 'question', conceptId: 'q.do' },
  { text: 'Please', role: 'polite', conceptId: 'reply.please' },
  { text: 'My', role: 'starter', conceptId: 'core.my' },
  { text: 'He', role: 'starter', conceptId: 'core.he' },
  { text: 'She', role: 'starter', conceptId: 'core.she' },
  { text: 'They', role: 'starter', conceptId: 'core.they' },
];

// Statements tab: 36 large sentence-building starters across 3 exact 12-tile pages
export const STATEMENTS_BOARD = [
  // Page 1 (12 tiles: core subjects & personal openers)
  { text: 'I', role: 'starter', conceptId: 'core.i' },
  { text: "I'm", role: 'starter', conceptId: 'core.im' },
  { text: 'I need', role: 'starter', conceptId: 'core.i_need' },
  { text: 'I want', role: 'starter', conceptId: 'core.i_want' },
  { text: 'I have', role: 'starter', conceptId: 'core.i_have' },
  { text: 'I feel', role: 'starter', conceptId: 'core.i_feel' },
  { text: 'You', role: 'starter', conceptId: 'core.you' },
  { text: 'We', role: 'starter', conceptId: 'core.we' },
  { text: 'The', role: 'starter', conceptId: 'core.the' },
  { text: 'My', role: 'starter', conceptId: 'core.my' },
  { text: 'Please', role: 'polite', conceptId: 'reply.please' },
  { text: 'Thank you', role: 'polite', conceptId: 'reply.thank_you' },
  // Page 2 (12 tiles: demonstratives, locations, pronouns, core verbs)
  { text: 'It', role: 'starter', conceptId: 'core.it' },
  { text: 'This', role: 'starter', conceptId: 'core.this' },
  { text: 'That', role: 'starter', conceptId: 'core.that' },
  { text: 'There', role: 'starter', conceptId: 'core.there' },
  { text: 'Here', role: 'starter', conceptId: 'core.here' },
  { text: 'He', role: 'starter', conceptId: 'core.he' },
  { text: 'She', role: 'starter', conceptId: 'core.she' },
  { text: 'They', role: 'starter', conceptId: 'core.they' },
  { text: 'Want', role: 'action', conceptId: 'core.want' },
  { text: 'Need', role: 'action', conceptId: 'core.need' },
  { text: "Don't", role: 'action', conceptId: 'core.dont' },
  { text: 'Sorry', role: 'polite', conceptId: 'reply.sorry' },
  // Page 3 (12 tiles: everyday action & request starters)
  { text: "Let's", role: 'action', conceptId: 'core.lets' },
  { text: 'Tell', role: 'action', conceptId: 'core.tell' },
  { text: 'Ask', role: 'action', conceptId: 'core.ask' },
  { text: 'Give', role: 'action', conceptId: 'core.give' },
  { text: 'Bring', role: 'action', conceptId: 'core.bring' },
  { text: 'Help', role: 'action', conceptId: 'core.help' },
  { text: 'Call', role: 'action', conceptId: 'core.call' },
  { text: 'Check on', role: 'action', conceptId: 'core.check_on' },
  { text: 'Go', role: 'action', conceptId: 'core.go' },
  { text: 'Your', role: 'starter', conceptId: 'core.your' },
  { text: 'Our', role: 'starter', conceptId: 'core.our' },
  { text: 'Pay', role: 'action', conceptId: 'core.pay' },
];

// Questions tab: 36 large question starters across 3 exact 12-tile pages (auto-formatted with '?' for TTS intonation)
export const QUESTIONS_BOARD = [
  // Page 1 (12 tiles: core WH + primary aux/modal openers)
  { text: 'When', role: 'question', conceptId: 'q.when' },
  { text: 'What', role: 'question', conceptId: 'q.what' },
  { text: 'Where', role: 'question', conceptId: 'q.where' },
  { text: 'Who', role: 'question', conceptId: 'q.who' },
  { text: 'Why', role: 'question', conceptId: 'q.why' },
  { text: 'How', role: 'question', conceptId: 'q.how' },
  { text: 'Is', role: 'question', conceptId: 'q.is' },
  { text: 'Are', role: 'question', conceptId: 'q.are' },
  { text: 'Can', role: 'question', conceptId: 'q.can' },
  { text: 'Do', role: 'question', conceptId: 'q.do' },
  { text: 'Did', role: 'question', conceptId: 'q.did' },
  { text: 'Will', role: 'question', conceptId: 'q.will' },
  // Page 2 (12 tiles: modal, past/aux, possessive & choice WH)
  { text: 'Could', role: 'question', conceptId: 'q.could' },
  { text: 'Would', role: 'question', conceptId: 'q.would' },
  { text: 'Have', role: 'question', conceptId: 'q.have' },
  { text: 'Should', role: 'question', conceptId: 'q.should' },
  { text: 'May', role: 'question', conceptId: 'q.may' },
  { text: 'Does', role: 'question', conceptId: 'q.does' },
  { text: 'Was', role: 'question', conceptId: 'q.was' },
  { text: 'Were', role: 'question', conceptId: 'q.were' },
  { text: 'Whose', role: 'question', conceptId: 'q.whose' },
  { text: 'Which', role: 'question', conceptId: 'q.which' },
  { text: 'Can you', role: 'question', conceptId: 'q.can_you' },
  { text: 'Can I', role: 'question', conceptId: 'q.can_i' },
  // Page 3 (12 tiles: common multi-word hospital & family question starters)
  { text: 'Have you', role: 'question', conceptId: 'q.have_you' },
  { text: 'Did the doctor', role: 'question', conceptId: 'q.did_doctor' },
  { text: 'What time', role: 'question', conceptId: 'q.what_time' },
  { text: 'When is', role: 'question', conceptId: 'q.when_is' },
  { text: 'Where is', role: 'question', conceptId: 'q.where_is' },
  { text: 'How long', role: 'question', conceptId: 'q.how_long' },
  { text: 'How much', role: 'question', conceptId: 'q.how_much' },
  { text: 'Would you', role: 'question', conceptId: 'q.would_you' },
  { text: 'How is', role: 'question', conceptId: 'q.how_is' },
  { text: 'How are', role: 'question', conceptId: 'q.how_are' },
  { text: 'Do you', role: 'question', conceptId: 'q.do_you' },
  { text: 'Is your', role: 'question', conceptId: 'q.is_your' },
];

export const URGENT_BOARD = [
  { text: 'Restroom', speakText: 'I need to use the restroom', instantSpeak: true, role: 'urgent', conceptId: 'urgent.restroom' },
  { text: 'Get nurse', speakText: 'Please get the nurse', instantSpeak: true, role: 'urgent', conceptId: 'urgent.nurse' },
  { text: 'I am in pain', instantSpeak: true, role: 'urgent', conceptId: 'urgent.pain' },
  { text: 'I need water', instantSpeak: true, role: 'need', conceptId: 'urgent.water' },
  { text: 'I need medicine', instantSpeak: true, role: 'urgent', conceptId: 'urgent.medicine' },
  { text: 'Help me please', instantSpeak: true, role: 'urgent', conceptId: 'urgent.help' },
  { text: 'Too cold', speakText: 'I am too cold', instantSpeak: true, role: 'need', conceptId: 'urgent.cold' },
  { text: 'Too hot', speakText: 'I am too hot', instantSpeak: true, role: 'need', conceptId: 'urgent.hot' },
  { text: 'Sit me up', instantSpeak: true, role: 'action', conceptId: 'urgent.sit_up' },
  { text: 'Lie me down', instantSpeak: true, role: 'action', conceptId: 'urgent.lie_down' },
  { text: 'Fix pillow', speakText: 'Please adjust my pillow', instantSpeak: true, role: 'need', conceptId: 'urgent.pillow' },
  { text: 'Call doctor', speakText: 'Please call the doctor', instantSpeak: true, role: 'urgent', conceptId: 'urgent.doctor' },
];

export const MOMMA_BOARD = [
  { text: 'Want', role: 'action', conceptId: 'core.want' },
  { text: 'Go', role: 'action', conceptId: 'core.go' },
  { text: 'Call', role: 'action', conceptId: 'core.call' },
  { text: 'I', role: 'starter', conceptId: 'core.i' },
  { text: 'You', role: 'starter', conceptId: 'core.you' },
  { text: 'Basketball', role: 'topic', conceptId: 'tv.basketball' },
  { text: 'Girl', role: 'person', conceptId: 'people.girl' },
  { text: 'Friend', role: 'person', conceptId: 'people.friend' },
  { text: 'Pay', role: 'action', conceptId: 'core.pay' },
  { text: 'Check on', role: 'action', conceptId: 'core.check_on' },
  { text: 'TV', role: 'topic', conceptId: 'tv.tv' },
  { text: 'Watch', role: 'action', conceptId: 'tv.watch' },
  { text: 'Listen', role: 'action', conceptId: 'tv.listen' },
  { text: 'Pain', speakText: 'I am in pain', instantSpeak: true, role: 'urgent', conceptId: 'urgent.pain' },
  { text: 'What up doc', instantSpeak: true, role: 'phrase', conceptId: 'reply.what_up_doc' },
];

export const REPLIES_BOARD = [
  // Page 1 (12 tiles: quick conversational answers)
  { text: 'Yes', instantSpeak: true, role: 'polite', conceptId: 'reply.yes' },
  { text: 'No', instantSpeak: true, role: 'urgent', conceptId: 'reply.no' },
  { text: 'Yes, please', instantSpeak: true, role: 'polite', conceptId: 'reply.yes_please' },
  { text: 'No, thank you', instantSpeak: true, role: 'polite', conceptId: 'reply.no_thank_you' },
  { text: 'Not right now', instantSpeak: true, role: 'phrase', conceptId: 'reply.not_now' },
  { text: 'Maybe later', instantSpeak: true, role: 'phrase', conceptId: 'reply.maybe_later' },
  { text: 'Sounds good', instantSpeak: true, role: 'polite', conceptId: 'reply.sounds_good' },
  { text: "I don't know", instantSpeak: true, role: 'phrase', conceptId: 'reply.dont_know' },
  { text: 'Let me think', instantSpeak: true, role: 'phrase', conceptId: 'reply.let_me_think' },
  { text: 'Something else', instantSpeak: true, role: 'phrase', conceptId: 'reply.something_else' },
  { text: 'Either one', instantSpeak: true, role: 'polite', conceptId: 'reply.either_one' },
  { text: 'Both', instantSpeak: true, role: 'polite', conceptId: 'reply.both' },
  // Page 2 (12 tiles: conversational starters & classic replies)
  { text: 'Wait a minute', instantSpeak: true, role: 'phrase', conceptId: 'reply.wait' },
  { text: 'Not', role: 'starter', conceptId: 'reply.not' },
  { text: 'Maybe', role: 'starter', conceptId: 'reply.maybe' },
  { text: 'That sounds', role: 'starter', conceptId: 'reply.that_sounds' },
  { text: 'Thank you', instantSpeak: true, role: 'polite', conceptId: 'reply.thank_you' },
  { text: 'Please', role: 'polite', conceptId: 'reply.please' },
  { text: 'I love you', instantSpeak: true, role: 'phrase', conceptId: 'reply.love_you' },
  { text: "I'm okay", instantSpeak: true, role: 'polite', conceptId: 'reply.okay' },
  { text: "I'm frustrated", instantSpeak: true, role: 'urgent', conceptId: 'reply.frustrated' },
  { text: 'Say again', speakText: 'Please say that again', instantSpeak: true, role: 'phrase', conceptId: 'reply.say_again' },
  { text: 'I understand', instantSpeak: true, role: 'polite', conceptId: 'reply.understand' },
  { text: 'What up doc', instantSpeak: true, role: 'phrase', conceptId: 'reply.what_up_doc' },
];

// Unlockable English topic hubs. Kept off the Home tab list; later localization
// merges these boards into getLocalizedBoards without adding them to Home.
function topicBoard(entries) {
  return entries.map(([text, conceptId]) => ({ text, role: 'topic', conceptId }));
}

export const SPORTS_BOARD = topicBoard([
  ['Basketball', 'tv.basketball'],
  ['Football', 'topic.sports.football'],
  ['Baseball', 'topic.sports.baseball'],
  ['Golf', 'topic.sports.golf'],
  ['Tennis', 'topic.sports.tennis'],
  ['Cards', 'topic.sports.cards'],
  ['Board game', 'topic.sports.board_game'],
  ['Puzzle', 'topic.sports.puzzle'],
  ['Trivia', 'topic.sports.trivia'],
  ['Crossword', 'topic.sports.crossword'],
  ['Play a game', 'topic.sports.play_a_game'],
  ['Watch the game', 'topic.sports.watch_the_game'],
  ['Who won', 'topic.sports.who_won'],
  ["What's the score", 'topic.sports.whats_the_score'],
  ['Team', 'topic.sports.team'],
  ['Halftime', 'topic.sports.halftime'],
  ['Overtime', 'topic.sports.overtime'],
  ['Next game', 'topic.sports.next_game'],
  ['Win', 'topic.sports.win'],
  ['Lose', 'topic.sports.lose'],
  ['Cheer', 'topic.sports.cheer'],
  ['Friends', 'topic.sports.friends'],
  ['Couch', 'topic.sports.couch'],
  ['Snacks', 'topic.sports.snacks'],
]);

export const FOOD_BOARD = topicBoard([
  ['Water', 'topic.food.water'],
  ['Ice', 'topic.food.ice'],
  ['Coffee', 'topic.food.coffee'],
  ['Tea', 'topic.food.tea'],
  ['Juice', 'topic.food.juice'],
  ['Soda', 'topic.food.soda'],
  ['Soup', 'topic.food.soup'],
  ['Toast', 'topic.food.toast'],
  ['Fruit', 'topic.food.fruit'],
  ['Yogurt', 'topic.food.yogurt'],
  ['Pudding', 'topic.food.pudding'],
  ['Crackers', 'topic.food.crackers'],
  ['Chicken', 'topic.food.chicken'],
  ['Pasta', 'topic.food.pasta'],
  ['Salad', 'topic.food.salad'],
  ['Sandwich', 'topic.food.sandwich'],
  ['Breakfast', 'topic.food.breakfast'],
  ['Lunch', 'topic.food.lunch'],
  ['Dinner', 'topic.food.dinner'],
  ['Snack', 'topic.food.snack'],
  ['Hungry', 'topic.food.hungry'],
  ['Thirsty', 'topic.food.thirsty'],
  ['Full', 'topic.food.full'],
  ['No thanks', 'topic.food.no_thanks'],
]);

export const COMFORT_BOARD = topicBoard([
  ['Head', 'topic.comfort.head'],
  ['Neck', 'topic.comfort.neck'],
  ['Back', 'topic.comfort.back'],
  ['Arm', 'topic.comfort.arm'],
  ['Hand', 'topic.comfort.hand'],
  ['Leg', 'topic.comfort.leg'],
  ['Foot', 'topic.comfort.foot'],
  ['Chest', 'topic.comfort.chest'],
  ['Stomach', 'topic.comfort.stomach'],
  ['Throat', 'topic.comfort.throat'],
  ['Eyes', 'topic.comfort.eyes'],
  ['Glasses', 'topic.comfort.glasses'],
  ['Hearing aid', 'topic.comfort.hearing_aid'],
  ['Blanket', 'topic.comfort.blanket'],
  ['Pillow', 'topic.comfort.pillow'],
  ['Socks', 'topic.comfort.socks'],
  ['Gown', 'topic.comfort.gown'],
  ['Lip balm', 'topic.comfort.lip_balm'],
  ['Tissue', 'topic.comfort.tissue'],
  ['Cold', 'topic.comfort.cold'],
  ['Hot', 'topic.comfort.hot'],
  ['Itchy', 'topic.comfort.itchy'],
  ['Dizzy', 'topic.comfort.dizzy'],
  ['Tired', 'topic.comfort.tired'],
]);

export const ENTERTAINMENT_BOARD = topicBoard([
  ['TV', 'tv.tv'],
  ['Music', 'tv.music'],
  ['Radio', 'topic.entertainment.radio'],
  ['Movie', 'topic.entertainment.movie'],
  ['News', 'topic.entertainment.news'],
  ['Show', 'topic.entertainment.show'],
  ['Book', 'topic.entertainment.book'],
  ['Phone', 'topic.entertainment.phone'],
  ['Charger', 'topic.entertainment.charger'],
  ['Volume up', 'tv.volume_up'],
  ['Volume down', 'tv.volume_down'],
  ['Change channel', 'tv.change_channel'],
  ['Turn on', 'topic.entertainment.turn_on'],
  ['Turn off', 'topic.entertainment.turn_off'],
  ['Lights', 'topic.entertainment.lights'],
  ['Window', 'topic.entertainment.window'],
  ['Curtains', 'topic.entertainment.curtains'],
  ['Door', 'topic.entertainment.door'],
  ['Quiet', 'topic.entertainment.quiet'],
  ['Too loud', 'topic.entertainment.too_loud'],
  ['Bright', 'topic.entertainment.bright'],
  ['Dark', 'topic.entertainment.dark'],
  ['Sit up', 'topic.entertainment.sit_up'],
  ['Lie down', 'topic.entertainment.lie_down'],
]);

export const FEELINGS_BOARD = topicBoard([
  ['Happy', 'topic.feelings.happy'],
  ['Sad', 'topic.feelings.sad'],
  ['Worried', 'topic.feelings.worried'],
  ['Scared', 'topic.feelings.scared'],
  ['Frustrated', 'topic.feelings.frustrated'],
  ['Grateful', 'topic.feelings.grateful'],
  ['Proud', 'topic.feelings.proud'],
  ['Bored', 'topic.feelings.bored'],
  ['Lonely', 'topic.feelings.lonely'],
  ['Confused', 'topic.feelings.confused'],
  ['Calm', 'topic.feelings.calm'],
  ['Overwhelmed', 'topic.feelings.overwhelmed'],
  ['Love you', 'topic.feelings.love_you'],
  ['Miss you', 'topic.feelings.miss_you'],
  ['Thank you', 'reply.thank_you'],
  ['Sorry', 'reply.sorry'],
  ['Good morning', 'topic.feelings.good_morning'],
  ['Good night', 'topic.feelings.good_night'],
  ["Glad you're here", 'topic.feelings.glad_youre_here'],
  ['Visit', 'topic.feelings.visit'],
  ['Hug', 'topic.feelings.hug'],
  ['Smile', 'topic.feelings.smile'],
  ['Laugh', 'topic.feelings.laugh'],
  ['Pray', 'topic.feelings.pray'],
]);

export const PLACES_BOARD = topicBoard([
  ['Home', 'topic.places.home'],
  ['Room', 'topic.places.room'],
  ['Hallway', 'topic.places.hallway'],
  ['Outside', 'topic.places.outside'],
  ['Chair', 'topic.places.chair'],
  ['Bed', 'topic.places.bed'],
  ['Hospital', 'topic.places.hospital'],
  ['Therapy', 'topic.places.therapy'],
  ['Today', 'topic.places.today'],
  ['Tonight', 'topic.places.tonight'],
  ['Tomorrow', 'topic.places.tomorrow'],
  ['Later', 'topic.places.later'],
  ['Soon', 'topic.places.soon'],
  ['Now', 'topic.places.now'],
  ['Morning', 'topic.places.morning'],
  ['Afternoon', 'topic.places.afternoon'],
  ['Evening', 'topic.places.evening'],
  ['Night', 'topic.places.night'],
  ['Weekend', 'topic.places.weekend'],
  ['Yesterday', 'topic.places.yesterday'],
  ['Next week', 'topic.places.next_week'],
  ['Wait', 'topic.places.wait'],
  ['Early', 'topic.places.early'],
  ['Late', 'topic.places.late'],
]);

export const CATEGORY_BOARDS = {
  starters: { label: 'Home', items: DEFAULT_STARTERS },
  statements: { label: 'Statements', items: STATEMENTS_BOARD },
  questions: { label: 'Questions', items: QUESTIONS_BOARD },
  urgent: { label: 'Urgent', items: URGENT_BOARD },
  people: {
    label: 'People',
    items: [
      { text: 'Dad', role: 'person' },
      { text: 'Mom', role: 'person' },
      { text: 'Cindy', role: 'person' },
      { text: 'Brett', role: 'person' },
      { text: 'Michael', role: 'person' },
      { text: 'Mason', role: 'person' },
      { text: 'Ellie', role: 'person' },
      { text: 'Logan', role: 'person' },
      { text: 'Caydence', role: 'person' },
      { text: 'Friend', role: 'person' },
      { text: 'Nurse', role: 'urgent', conceptId: 'people.nurse' },
      { text: 'Doctor', role: 'person', conceptId: 'people.doctor' },
    ],
  },
  momma: { label: 'Momma', items: MOMMA_BOARD },
  tv: {
    label: 'TV & Fun',
    items: [
      { text: 'Basketball', role: 'topic', conceptId: 'tv.basketball' },
      { text: 'TV', role: 'topic', conceptId: 'tv.tv' },
      { text: 'Watch', role: 'action', conceptId: 'tv.watch' },
      { text: 'The game', role: 'topic', conceptId: 'tv.game' },
      { text: 'Listen', role: 'action', conceptId: 'tv.listen' },
      { text: 'Music', role: 'topic', conceptId: 'tv.music' },
      { text: 'Volume up', instantSpeak: true, role: 'action', conceptId: 'tv.volume_up' },
      { text: 'Volume down', instantSpeak: true, role: 'action', conceptId: 'tv.volume_down' },
      { text: 'Turn on TV', instantSpeak: true, role: 'action', conceptId: 'tv.turn_on' },
      { text: 'Turn off TV', instantSpeak: true, role: 'action', conceptId: 'tv.turn_off' },
      { text: 'Change channel', instantSpeak: true, role: 'action', conceptId: 'tv.change_channel' },
      { text: 'Quiet please', instantSpeak: true, role: 'polite', conceptId: 'tv.quiet' },
    ],
  },
  replies: {
    label: 'Replies',
    items: REPLIES_BOARD,
  },
  sports: { label: 'Sports & Games', items: SPORTS_BOARD },
  food: { label: 'Food & Drinks', items: FOOD_BOARD },
  comfort: { label: 'Comfort & Body', items: COMFORT_BOARD },
  entertainment: { label: 'TV, Music & Room', items: ENTERTAINMENT_BOARD },
  feelings: { label: 'Feelings & Social', items: FEELINGS_BOARD },
  places: { label: 'Time & Places', items: PLACES_BOARD },
};

// Multi-step contextual expansion rules (normalized lowercase keys).
// Engine matches longest phrase first (4 -> 3 -> 2 -> 1 words).
export const PREDICTION_RULES = {
  // === Urgent quick-need follow-ups ===
  'restroom': [
    'right now', 'please', 'help me up', 'get the nurse', 'urgently',
    'I can wait', 'thank you', 'now', 'bedpan', 'close the door',
    'need wipes', 'done',
  ],
  'i need to use the restroom': [
    'right now', 'please', 'help me up', 'get the nurse', 'urgently',
    'thank you', 'close the door', 'need help', 'now', 'soon',
    'bedpan', 'done',
  ],
  'get nurse': [
    'right now', 'please', 'I am in pain', 'restroom', 'medicine',
    'help me', 'my IV', 'the alarm', 'water', 'blanket',
    'call button', 'thank you',
  ],
  'please get the nurse': [
    'right now', 'I am in pain', 'restroom', 'medicine', 'help me',
    'my IV', 'water', 'blanket', 'the alarm', 'thank you',
    'sit me up', 'now',
  ],
  'water': [
    'with ice', 'please', 'right now', 'cold', 'warm',
    'with a straw', 'more', 'thank you', 'coffee', 'tea',
    'juice', 'ice chips',
  ],
  'i need water': [
    'with ice', 'please', 'right now', 'with a straw', 'cold',
    'ice chips', 'more', 'thank you', 'now', 'coffee',
    'juice', 'warm',
  ],
  'pain': [
    'in my head', 'in my arm', 'in my leg', 'in my back',
    'in my chest', 'in my stomach', 'is bad', 'is mild',
    'need medicine', 'get the nurse', 'right now', 'is better',
  ],
  'i am in pain': [
    'in my head', 'in my arm', 'in my leg', 'in my back',
    'in my chest', 'in my stomach', 'is bad', 'need medicine',
    'get the nurse', 'right now', 'is mild', 'is better',
  ],

  // === Core starter: I ===
  'i': [
    'need', 'want', 'have', 'feel',
    'am', 'would like', "don't want", "can't",
    'love', 'miss', 'think', 'already',
    'love him', 'love her', 'love them', 'am okay',
    'miss him', 'miss her', 'miss them', 'would',
  ],
  'i need': [
    'the restroom', 'the nurse', 'to', 'water',
    'medicine', 'help', 'a blanket', 'my glasses',
    'my phone', 'rest', 'to sit up', 'you to',
  ],
  'i want': [
    'to', 'water', 'food', 'TV',
    'basketball', 'music', 'ice', 'rest',
    'to watch', 'to call', 'to go', 'to check on',
  ],
  'i have': [
    'pain', 'a question', 'to go', 'to tell you',
    'a headache', 'been waiting', 'already', 'not',
    'my phone', 'medicine', 'to check on', 'to call',
  ],
  'i feel': [
    'okay', 'better', 'tired', 'pain',
    'cold', 'hot', 'hungry', 'thirsty',
    'frustrated', 'dizzy', 'nauseous', 'sore',
  ],
  'i am': [
    'okay', 'tired', 'cold', 'hot',
    'hungry', 'thirsty', 'in pain', 'ready',
    'frustrated', 'waiting', 'awake', 'done',
  ],
  'i would like': [
    'to', 'water', 'ice', 'a blanket',
    'the TV on', 'basketball', 'music', 'some quiet',
    'to sit up', 'to rest', 'to call', 'help',
  ],
  "i don't want": [
    'that', 'to', 'food', 'medicine',
    'visitors', 'TV', 'the light on', 'to sleep',
    'to go', 'it', 'right now', 'noise',
  ],
  "i can't": [
    'reach it', 'see', 'hear', 'sleep',
    'get comfortable', 'swallow', 'move my', 'find my',
    'breathe well', 'sit up', 'remember', 'wait',
  ],
  'i love': ['you', 'Dad', 'Cindy', 'Brett', 'Michael', 'Mason', 'Ellie', 'Logan', 'Caydence', 'my family', 'basketball', 'this'],
  'i miss': ['you', 'home', 'everyone', 'Dad', 'Cindy', 'Brett', 'Michael', 'my bed', 'family', 'being home', 'Mason', 'Ellie'],
  'i think': ['so', 'not', 'it is', 'we should', 'you should', 'I need', 'they said', 'the doctor said', 'yes', 'no', 'maybe', 'about'],
  'i already': ['did', 'took it', 'ate', 'called', 'paid it', 'told them', 'know', 'tried', 'asked', 'had some', 'went', 'said'],

  // === "to" expansions ===
  'i want to': [
    'watch', 'call', 'go', 'listen',
    'check on', 'pay', 'use restroom', 'eat',
    'drink', 'rest', 'sit up', 'talk',
    'tell', 'search', 'check my email', 'find',
  ],
  'i need to': [
    'use restroom', 'go', 'sit up', 'lie down',
    'rest', 'talk', 'call', 'check on',
    'pay', 'take medicine', 'drink water', 'see nurse',
  ],
  'i would like to': [
    'watch', 'call', 'go', 'listen',
    'check on', 'eat', 'drink', 'rest',
    'sit up', 'talk', 'sleep', 'go home',
  ],
  'i need you to': [
    'get the nurse', 'call', 'check on', 'pay',
    'help me', 'turn on', 'turn off', 'bring me',
    'stay', 'listen', 'adjust', 'hand me',
  ],
  'to': [
    'watch', 'call', 'go', 'listen',
    'check on', 'pay', 'rest', 'eat',
    'drink', 'sit up', 'lie down', 'talk',
  ],

  // === Momma's favorite action words ===
  'want': [
    'to', 'water', 'food', 'TV',
    'basketball', 'music', 'ice', 'rest',
    'to watch', 'to call', 'to go', 'to check on',
  ],
  'watch': [
    'basketball', 'TV', 'the game', 'the news',
    'a movie', 'something else', 'with you', 'now',
    'later', 'tonight', 'please', 'change channel',
  ],
  'to watch': [
    'basketball', 'TV', 'the game', 'the news',
    'a movie', 'something else', 'with you', 'now',
    'later', 'tonight', 'please', 'sports',
  ],
  'listen': [
    'to music', 'to the game', 'to the TV', 'to me',
    'to you', 'to the radio', 'please', 'now',
    'later', 'volume up', 'volume down', 'quietly',
  ],
  'to listen': [
    'to music', 'to the game', 'to the TV', 'to the radio',
    'to you', 'please', 'now', 'later',
    'quietly', 'volume up', 'volume down', 'now please',
  ],
  'go': [
    'to restroom', 'home', 'to sleep', 'back to bed',
    'outside', 'now', 'later', 'with you',
    'slowly', 'to therapy', 'please', 'check on',
  ],
  'to go': [
    'to restroom', 'home', 'to sleep', 'back to bed',
    'outside', 'now', 'later', 'with you',
    'slowly', 'to therapy', 'please', 'today',
  ],
  'call': [
    'Dad', 'Cindy', 'Brett', 'Michael',
    'Mason', 'Ellie', 'Logan', 'Caydence',
    'Friend', 'Mom', 'the nurse', 'the doctor',
    'you', 'him', 'her', 'them', 'me',
  ],
  'to call': [
    'Dad', 'Cindy', 'Brett', 'Michael',
    'Mason', 'Ellie', 'Logan', 'Caydence',
    'Friend', 'Mom', 'the nurse', 'the doctor',
    'you', 'him', 'her', 'them', 'me',
  ],
  'check on': [
    'Dad', 'Cindy', 'Brett', 'Michael',
    'Mason', 'Ellie', 'Logan', 'Caydence',
    'Friend', 'Mom', 'the house', 'the bills',
  ],
  'to check on': [
    'Dad', 'Cindy', 'Brett', 'Michael',
    'Mason', 'Ellie', 'Logan', 'Caydence',
    'Friend', 'Mom', 'the house', 'the bills',
  ],
  'tell': [
    'Dad', 'Cindy', 'Brett', 'Michael',
    'Mason', 'Ellie', 'Logan', 'Caydence',
    'Friend', 'Mom', 'the nurse', 'the doctor',
    'you', 'him', 'her', 'them', 'us', 'me', 'everyone',
  ],
  'ask': [
    'Dad', 'Cindy', 'Brett', 'Michael',
    'Mason', 'Ellie', 'Logan', 'Caydence',
    'Friend', 'the doctor', 'the nurse', 'about',
    'you', 'him', 'her', 'them', 'us', 'me', 'everyone',
  ],
  'pay': [
    'the bill', 'the bills', 'it', 'online',
    'on time', 'the phone bill', 'the house', 'the electric',
    'the water bill', 'now', 'later', 'please',
  ],
  'to pay': [
    'the bill', 'the bills', 'it', 'online',
    'on time', 'the phone bill', 'the house', 'the electric',
    'the water bill', 'now', 'later', 'please',
  ],
  'basketball': [
    'game', 'is on', 'tonight', 'now',
    'please', 'turn it on', 'who is playing', 'who won',
    'what channel', 'score', 'on TV', 'with you',
    "what's the score",
  ],
  'tv': [
    'on', 'off', 'volume up', 'volume down',
    'change channel', 'basketball', 'the game', 'the news',
    'a movie', 'please', 'too loud', 'remote',
  ],
  'girl': ['call her', 'check on her', 'is she okay', 'when is she coming', 'tell her hi', 'I love her', 'please', 'now', 'later', 'today', 'tonight', 'thank you'],
  'friend': ['call them', 'check on them', 'is coming', 'called', 'tell them hi', 'please', 'now', 'later', 'today', 'tonight', 'thank you', 'ask'],
  'what up doc': ['how am I doing', 'what is the plan', 'when can I go home', 'any news', 'I am in pain', 'thank you', 'good', 'okay', 'please', 'wait', 'yes', 'no'],

  // === Question starters ===
  'when': [
    'is', 'can', 'will', 'are',
    'do', 'did', 'does', 'is the doctor',
    'is the nurse', 'is therapy', 'is lunch', 'is dinner',
    'is medicine', 'can I go home', 'are you coming', 'the doctor comes',
  ],
  'when will': [
    'I', 'you', 'we', 'the',
    'he', 'she', 'they', 'the doctor',
    'the nurse', 'it', 'therapy', 'Dad',
    'Mom', 'dinner', 'lunch', 'my medicine',
  ],
  'when will i': [
    'go home', 'eat', 'drink', 'know',
    'get', 'see', 'feel better', 'start therapy',
    'get up', 'talk to', 'be ready', 'take medicine',
    'get out of here', 'hear back', 'see the doctor', 'sleep',
  ],
  'when will you': [
    'be back', 'come back', 'call', 'check on',
    'get here', 'leave', 'know', 'help me',
    'bring it', 'talk to', 'see the doctor', 'pay',
    'be ready', 'come over', 'get home', 'visit',
  ],
  'when will we': [
    'go home', 'know', 'eat', 'leave',
    'get there', 'talk to', 'see the doctor', 'get ready',
    'start', 'watch the game', 'call', 'hear back',
    'be done', 'have news', 'go', 'check on',
  ],
  'when will the': [
    'doctor', 'nurse', 'medicine', 'game',
    'test', 'results', 'food', 'therapy',
    'pain stop', 'doctor come', 'nurse come', 'bill',
    'bus', 'dinner', 'lunch', 'shift change',
  ],
  'when will he': [
    'be back', 'come', 'call', 'get here',
    'leave', 'know', 'talk to', 'be ready',
    'check on', 'feel better', 'visit', 'wake up',
    'eat', 'get home', 'help me', 'see me',
  ],
  'when will she': [
    'be back', 'come', 'call', 'get here',
    'leave', 'know', 'talk to', 'be ready',
    'check on', 'feel better', 'visit', 'wake up',
    'eat', 'get home', 'help me', 'see me',
  ],
  'when will they': [
    'be back', 'come', 'call', 'get here',
    'leave', 'know', 'bring it', 'be ready',
    'check on', 'start', 'finish', 'visit',
    'tell us', 'give results', 'fix it', 'get home',
  ],
  'when is': [
    'the doctor coming', 'the nurse coming', 'therapy', 'lunch',
    'dinner', 'my medicine', 'the game', 'basketball on',
    'visiting hours', 'the test', 'discharge', 'Dad coming',
  ],
  'when are': [
    'you', 'we', 'they', 'you coming',
    'you leaving', 'we leaving', 'we going home', 'they coming',
    'the results ready', 'visiting hours', 'you back', 'you calling',
    'my meds due', 'we eating', 'we starting', 'the guests coming',
  ],
  'when can': [
    'I', 'we', 'you', 'I go home',
    'I eat', 'I drink', 'I get up', 'I watch TV',
    'they come', 'we talk', 'you call', 'you check on',
  ],
  'when do': [
    'I', 'we', 'you', 'they',
    'I eat', 'I take medicine', 'I go home', 'I start therapy',
    'you leave', 'you come back', 'we leave', 'they visit',
    'the nurses switch', 'the doctors round', 'we know', 'I get up',
  ],
  'when did': [
    'you', 'he', 'she', 'they',
    'the doctor', 'the nurse', 'it start', 'I take it',
    'they call', 'Dad call', 'that happen', 'you get here',
    'you eat', 'the game start', 'you talk to', 'it stop',
  ],
  'when does': [
    'the', 'it', 'he', 'she',
    'the doctor come', 'the nurse come', 'the game start', 'therapy start',
    'dinner come', 'lunch come', 'visiting start', 'it wear off',
    'it stop', 'he leave', 'she leave', 'my medicine start',
  ],
  'what': [
    'is', 'are', 'time', 'did',
    'will', 'can', 'do', 'does',
    'happened', 'is next', 'did doctor say', 'is on TV',
    'up doc', 'medicine is that', 'is for dinner', 'day is it',
  ],
  'what will': [
    'the', 'we', 'I', 'they',
    'you', 'it', 'he', 'she',
    'happen next', 'the doctor do', 'the nurse do', 'it cost',
    'it feel like', 'we do', 'they say', 'we eat',
  ],
  'what can': [
    'I', 'we', 'you', 'they',
    'I eat', 'I drink', 'I do', 'we do',
    'you do', 'the doctor do', 'help', 'I take',
    'I watch', 'we watch', 'you bring me', 'I have',
  ],
  'what is': [
    'the time', 'that', 'next', 'on TV',
    'the score', 'for lunch', 'for dinner', 'happening',
    'wrong', 'the plan', 'my medicine', 'the date',
  ],
  'what are': [
    'our options', 'the choices', 'we doing', 'we watching',
    'we eating', 'the plans', 'the scores', 'our',
    'you', 'we', 'they', 'the',
    'you doing', 'they doing', 'the results', 'the options',
    'my vitals', 'those pills', 'we waiting for', 'you watching',
    'they saying', 'our plans', 'our choices', 'they eating',
  ],
  'what do': [
    'you', 'I', 'we', 'they',
    'I need', 'I do', 'you think', 'you want',
    'you mean', 'we do', 'we need', 'they say',
    'they want', 'I take', 'you hear', 'we eat',
  ],
  'what did': [
    'the', 'you', 'he', 'she',
    'they', 'I', 'the doctor say', 'the nurse say',
    'you say', 'they say', 'he say', 'she say',
    'it show', 'that mean', 'you buy', 'Dad say',
  ],
  'what did the': [
    'doctor say', 'nurse say', 'test show', 'results say',
    'doctor do', 'nurse do', 'scan show', 'X-ray show',
    'lab show', 'doctor order', 'report say', 'pharmacist say',
    'therapist say', 'game score', 'bill say', 'call say',
  ],
  'what does': [
    'the', 'it', 'that', 'he',
    'she', 'it mean', 'that mean', 'it do',
    'the doctor say', 'the nurse say', 'it cost', 'this help',
    'he want', 'she want', 'it say', 'it taste like',
  ],
  'where': [
    'is', 'are', 'can', 'did',
    'do', 'will', 'is my phone', 'are my glasses',
    'is the nurse', 'is the remote', 'is restroom', 'are you going',
    'is Dad', 'is Cindy', 'is Michael', 'is everyone',
  ],
  'where is': [
    'my phone', 'the nurse', 'the doctor', 'the remote',
    'the restroom', 'my glasses', 'Dad', 'Cindy',
    'Brett', 'Michael', 'everyone', 'my water',
  ],
  'where are': [
    'my glasses', 'you going', 'you', 'they',
    'we going', 'we', 'my shoes', 'my clothes',
    'my keys', 'my slippers', 'the kids', 'my things',
    'the nurse', 'Dad and Mom', 'everyone', 'my teeth',
  ],
  'where can': [
    'I', 'we', 'you', 'they',
    'I sit', 'I go', 'I put this', 'we eat',
    'we park', 'I wash up', 'you find it', 'I find',
    'I get water', 'we talk', 'they stay', 'I charge it',
  ],
  'where did': [
    'you', 'he', 'she', 'they',
    'it', 'the', 'I', 'my phone go',
    'my glasses go', 'the nurse go', 'the doctor go', 'everyone go',
    'Dad go', 'you put it', 'they go', 'the remote go',
  ],
  'where did you': [
    'go', 'put it', 'put my phone', 'put my glasses',
    'find it', 'get that', 'see it', 'park',
    'leave it', 'hear that', 'buy it', 'eat',
    'come from', 'call from', 'put the remote', 'put my shoes',
  ],
  'where do': [
    'I', 'we', 'you', 'they',
    'I go', 'I sign', 'we go', 'we wait',
    'you live', 'you want it', 'they live', 'I put this',
    'we sit', 'we meet', 'I keep it', 'they work',
  ],
  'where will': [
    'I', 'we', 'you', 'he',
    'she', 'they', 'the', 'I stay',
    'we go', 'I sleep', 'you be', 'they sit',
    'it be', 'therapy be', 'the test be', 'we eat',
  ],
  'can': [
    'you', 'I', 'we', 'they',
    'you get nurse', 'you help me', 'you call', 'you check on',
    'you turn on', 'you turn off', 'you bring me', 'I have',
  ],
  'can you': [
    'get the nurse', 'help me', 'help', 'call', 'check on',
    'turn on', 'turn off', 'bring me', 'adjust',
    'hand me', 'repeat that', 'pay', 'stay',
    'please', 'fix my pillow', 'close the door', 'open the door',
    'have', 'search', 'check my email', 'find',
  ],
  'can you please': [
    'help me', 'get the nurse', 'bring water', 'call',
    'check on', 'turn on TV', 'turn off the light', 'fix my pillow',
    'hand me my phone', 'hand me my glasses', 'sit me up', 'close the door',
    'open the door', 'repeat that', 'speak slower', 'wait a minute',
  ],
  'can i': [
    'use restroom', 'have water', 'have', 'watch',
    'call', 'go', 'sit up', 'lie down',
    'eat', 'rest', 'take medicine', 'turn off light',
  ],
  'can we': [
    'go', 'go home', 'watch', 'talk',
    'eat', 'call', 'check on', 'turn on TV',
    'listen', 'rest', 'wait', 'ask the doctor',
    'ask the nurse', 'sit up', 'leave soon', 'try again',
  ],
  'can they': [
    'come', 'visit', 'help', 'call',
    'wait', 'check on', 'fix it', 'bring it',
    'turn it down', 'stay', 'come back', 'tell us',
    'give me medicine', 'move my bed', 'open it', 'close it',
  ],
  'the': [
    'nurse', 'doctor', 'restroom', 'game',
    'TV', 'food', 'light', 'blanket',
    'bed', 'medicine', 'bill', 'phone',
  ],
  'you': [
    'can', 'need to', 'should', 'are',
    'did', 'please', 'call', 'check on',
    'pay', 'look', 'wait', 'thank you',
  ],
  'you need to': [
    'rest', 'eat', 'drink water', 'call',
    'check on', 'pay', 'talk to', 'wait',
    'sit down', 'go home', 'ask the nurse', 'ask the doctor',
    'listen', 'help me', 'see this', 'come back',
  ],
  'we': [
    'need to', 'should', 'can', 'are',
    'have to', 'will', 'want to', 'call',
    'check on', 'pay', 'watch', 'go',
  ],
  'we need to': [
    'go', 'go home', 'call', 'check on',
    'pay', 'talk', 'ask', 'ask the nurse',
    'ask the doctor', 'eat', 'rest', 'wait',
    'watch the game', 'leave', 'get help', 'order food',
  ],
  'please': [
    'get the nurse', 'restroom', 'help me', 'bring water',
    'turn on TV', 'put on basketball', 'adjust bed', 'wait',
    'call', 'check on', 'tell', 'ask',
    'my phone', 'speak slower',
    'search', 'check my email', 'find',
  ],
  'turn on': ['TV', 'basketball', 'the game', 'the light', 'music', 'the fan', 'the AC', 'the heat', 'captions', 'my phone', 'please', 'now'],
  'turn off': ['TV', 'the light', 'the noise', 'the fan', 'the AC', 'the alarm', 'it', 'please', 'now', 'thank you', 'completely', 'for now'],
  'bring me': ['water', 'ice', 'a blanket', 'a pillow', 'my phone', 'my glasses', 'tissues', 'food', 'the remote', 'coffee', 'please', 'now'],
  'adjust': [
    'my pillow', 'the bed', 'the blanket', 'the TV',
    'the volume', 'the light', 'the AC', 'the heat',
    'my chair', 'the fan', 'it', 'that',
  ],
  'get': [
    'water', 'medicine', 'the nurse', 'the doctor',
    'my phone', 'my glasses', 'a blanket', 'a pillow',
    'some rest', 'better', 'home', 'up',
    'food', 'ice',
  ],
  'see': [
    'the doctor', 'the nurse', 'Dad', 'Mom',
    'my family', 'you', 'him', 'her',
    'them', 'the results', 'it', 'that',
    'better', 'clearly',
  ],

  // === Expanded Statement & Starter follow-ups ===
  "i'm": [
    'okay', 'tired', 'cold', 'hot',
    'hungry', 'thirsty', 'in pain', 'ready',
    'frustrated', 'waiting', 'awake', 'done',
    'sorry', 'fine', 'dizzy', 'comfortable',
  ],
  'need': [
    'the restroom', 'the nurse', 'water', 'medicine',
    'help', 'a blanket', 'my glasses', 'my phone',
    'rest', 'to sit up', 'to lie down', 'to call',
  ],
  'my': [
    'phone', 'glasses', 'pillow', 'blanket',
    'water', 'medicine', 'head', 'back',
    'leg', 'arm', 'stomach', 'chest',
    'family', 'IV', 'bed', 'remote',
  ],
  'it': [
    'is', 'hurts', 'feels good', 'feels bad',
    'is cold', 'is hot', 'is too loud', 'is bright',
    'is broken', 'is fine', 'was', 'stopped',
    'needs', 'works', 'is ready', 'is time',
  ],
  'this': [
    'is', 'hurts', 'is good', 'is bad',
    'one', 'blanket', 'pillow', 'medicine',
    'food', 'drink', 'chair', 'bed',
    'light', 'noise', 'is too cold', 'is too hot',
  ],
  'that': [
    'is', 'hurts', 'sounds', 'sounds good',
    'is good', 'is fine', 'is enough', 'one',
    'helps', 'is too loud', 'is too bright', 'is too cold',
    'is too hot', 'was', 'is right', 'is wrong',
    'sounds nice', 'sounds great', 'sounds fun', 'please',
  ],
  'it is': [
    'good', 'bad', 'cold', 'hot',
    'too loud', 'too bright', 'broken', 'fine',
    'ready', 'time', 'hurting', 'better',
    'late', 'early', 'done', 'okay',
  ],
  'he': [
    'is', 'was', 'said', 'called',
    'is coming', 'left', 'knows', 'has',
    'can', 'will', 'needs to', 'helped me',
    'is here', 'is late', 'did', 'told me',
  ],
  'he is': [
    'coming', 'here', 'late', 'okay',
    'fine', 'busy', 'on the way', 'sleeping',
    'outside', 'at home', 'at work', 'tired',
    'waiting', 'calling', 'sick', 'better',
  ],
  'she': [
    'is', 'was', 'said', 'called',
    'is coming', 'left', 'knows', 'has',
    'can', 'will', 'needs to', 'helped me',
    'is here', 'is late', 'did', 'told me',
  ],
  'she is': [
    'coming', 'here', 'late', 'okay',
    'fine', 'busy', 'on the way', 'sleeping',
    'outside', 'at home', 'at work', 'tired',
    'waiting', 'calling', 'sick', 'better',
  ],
  'they': [
    'are', 'were', 'said', 'called',
    'are coming', 'left', 'know', 'have',
    'can', 'will', 'need to', 'helped me',
    'are here', 'are late', 'did', 'told me',
  ],
  'they are': [
    'coming', 'here', 'late', 'okay',
    'fine', 'busy', 'on the way', 'waiting',
    'leaving', 'at home', 'eating', 'ready',
    'helping', 'calling', 'outside', 'done',
  ],
  "don't": [
    'know', 'want', 'worry', 'leave',
    'forget', 'touch that', 'turn it off', 'turn it on',
    'rush', 'stop', 'call yet', 'go',
    'need that', 'feel good', 'like that', 'wait',
  ],
  "let's": [
    'go', 'watch', 'call', 'check on',
    'eat', 'rest', 'talk', 'wait',
    'try', 'sit up', 'turn on TV', 'listen',
    'do it', 'ask the nurse', 'ask the doctor', 'go home',
  ],
  'thank you': [
    'so much', 'for helping', 'for coming', 'for calling',
    'for checking', 'for waiting', 'for the water', 'for listening',
    'I appreciate it', 'very much', 'nurse', 'doctor',
  ],
  'there': [
    'is', 'are', 'was', 'were',
    'is a problem', 'is pain', 'is water', 'is time',
    'are visitors', 'are messages', 'is someone', 'you go',
    'please', 'right now', 'by the door', 'on the table',
  ],
  'here': [
    'you go', 'is', 'are', 'it is',
    'I am', 'we are', 'with me', 'right now',
    'on the bed', 'by my bed', 'please', 'in a minute',
    'for a while', 'today', 'tomorrow', 'is fine',
  ],
  'give': [
    'me', 'him', 'her', 'them',
    'us', 'you', 'it', 'me water',
    'me a minute', 'me a blanket', 'me my phone', 'me my glasses',
    'me medicine', 'me some ice', 'me a hand', 'it to me',
    'the nurse', 'the doctor', 'us time',
  ],
  'bring': [
    'me', 'it', 'water', 'ice',
    'a blanket', 'my phone', 'my glasses', 'the remote',
    'a pillow', 'food', 'medicine', 'coffee',
    'him', 'her', 'them', 'us',
    'the nurse', 'juice', 'my shoes', 'it here',
  ],
  'sorry': [
    'about that', 'for bothering you', 'for waiting', 'to ask',
    'I forgot', 'I missed it', 'I am tired', 'I am frustrated',
    'please wait', 'say again', 'thank you', 'never mind',
  ],
  'your': [
    'family', 'kids', 'dad', 'mom',
    'day', 'week', 'job', 'house',
    'back', 'head', 'leg', 'phone',
    'help', 'time', 'turn', 'name',
  ],
  'our': [
    'family', 'kids', 'home', 'house',
    'plan', 'doctor', 'nurse', 'medicine',
    'time', 'turn', 'bills', 'room',
    'day', 'dinner', 'lunch', 'visit',
  ],

  // === Expanded Question starter follow-ups ===
  'who': [
    'is', 'are', 'can', 'will',
    'did', 'is coming', 'called', 'was that',
    'is that', 'is winning', 'is playing', 'is the nurse',
    'is the doctor', 'told you', 'has it', 'can help',
  ],
  'who is': [
    'that', 'calling', 'coming', 'here',
    'the nurse', 'the doctor', 'winning', 'playing',
    'in charge', 'driving', 'staying', 'talking',
    'at the door', 'watching', 'paying', 'on shift',
  ],
  'who are': [
    'you', 'they', 'we waiting for', 'you calling',
    'those people', 'the visitors', 'the doctors', 'the nurses',
    'we meeting', 'you talking to', 'we seeing', 'they calling',
  ],
  'who can': [
    'help me', 'call', 'get the nurse', 'drive me',
    'stay with me', 'fix this', 'bring water', 'check on',
    'pay the bill', 'turn on TV', 'talk to', 'tell me',
  ],
  'who will': [
    'help me', 'be here', 'come', 'call',
    'stay', 'drive me', 'check on', 'the doctor be',
    'take care of it', 'pay', 'bring it', 'watch with me',
  ],
  'who did': [
    'you call', 'that', 'you see', 'you talk to',
    'it', 'they call', 'the doctor call', 'come by',
    'help you', 'say that', 'bring that', 'pay it',
  ],
  'why': [
    'is', 'are', 'did', 'does',
    'do', "can't", 'not', 'is it so cold',
    'is it so hot', 'is it hurting', 'are we waiting', 'did they leave',
    'do I have to', 'is the alarm on', 'is that beeping', 'so long',
  ],
  'why is': [
    'it so cold', 'it so hot', 'it hurting', 'that beeping',
    'the alarm on', 'the light on', 'the TV off', 'he late',
    'she late', 'the nurse late', 'the doctor late', 'it taking so long',
    'my leg hurting', 'my head hurting', 'it so loud', 'it dark',
  ],
  'why are': [
    'we waiting', 'you leaving', 'they here', 'they late',
    'you crying', 'you rushing', 'we staying', 'my hands cold',
    'they leaving', 'you upset', 'we going', 'they waiting',
  ],
  "why can't": [
    'I', 'we', 'you', 'they',
    'I go home', 'I eat', 'I drink', 'I get up',
    'I see', 'I walk', 'I sleep', 'I take it',
    'we leave', 'they come', 'you stay', 'it stop',
  ],
  'why did': [
    'you', 'he', 'she', 'they',
    'the', 'it stop', 'they leave', 'that happen',
    'the doctor say that', 'the nurse leave', 'you call', 'it beep',
    'he leave', 'she leave', 'I get sick', 'they cancel',
  ],
  'why do': [
    'I', 'we', 'you', 'they',
    'I have to', 'I feel bad', 'I hurt', 'we wait',
    'you ask', 'they say that', 'I need this', 'we stay',
    'I feel cold', 'I feel hot', 'you think', 'I get dizzy',
  ],
  'how': [
    'are you', 'is', 'are', 'did',
    'long', 'can', 'do', 'will',
    'much', 'many', 'am I doing', 'does it work',
    'did it go', 'soon', 'is Dad', 'is Cindy',
    'is the weather', 'are your kids', 'is your day', 'is your family',
  ],
  'how is': [
    'your', 'my', 'the', 'it',
    'he', 'she', 'that', 'the weather',
    'the game', 'everyone', 'my leg', 'my heart',
    'everything', 'there', 'therapy', 'your day',
    'your family', 'your dad', 'your mom', 'dinner',
    'the food', 'my back', 'my head', 'traffic',
  ],
  'how are': [
    'you', 'your', 'they', 'we',
    'the kids', 'my', 'our', 'the',
    'you feeling', 'you doing', 'things going', 'the results',
    'we doing', 'they doing', 'Mom and Dad', 'my vitals',
  ],
  'how can': [
    'I', 'we', 'you', 'they',
    'I help', 'we fix this', 'I get comfortable', 'I sleep',
    'I get home', 'you help', 'we check', 'I call',
    'I feel better', 'we know', 'I reach', 'I tell',
  ],
  'how do': [
    'I', 'you', 'we', 'they',
    'I turn it on', 'I turn it off', 'I call', 'I use this',
    'you know', 'you feel', 'we get there', 'we fix it',
    'I feel', 'they know', 'you do it', 'I pay',
  ],
  'how will': [
    'I', 'we', 'you', 'he',
    'she', 'they', 'it', 'I get home',
    'we know', 'we get there', 'they fix it', 'it feel',
    'the doctor know', 'I eat', 'I sleep', 'I walk',
  ],
  'could': [
    'you', 'I', 'we', 'you help me',
    'you get the nurse', 'you bring water', 'you call', 'you check on',
    'I have', 'I go', 'you adjust', 'you turn on',
    'you turn off', 'you wait', 'you repeat that', 'we talk',
  ],
  'could i': [
    'have', 'get', 'go', 'use restroom',
    'have water', 'have ice', 'have a blanket', 'eat',
    'drink', 'call', 'watch', 'sit up',
    'lie down', 'rest', 'talk to', 'ask',
  ],
  'could you': [
    'help me', 'get the nurse', 'bring water', 'call',
    'check on', 'turn on TV', 'turn off the light', 'adjust my pillow',
    'hand me my phone', 'hand me my glasses', 'sit me up', 'wait',
    'repeat that', 'close the door', 'open the door', 'speak slower',
  ],
  'will': [
    'you', 'I', 'the', 'we',
    'he', 'she', 'they', 'it',
    'the doctor', 'the nurse', 'it hurt', 'it take long',
    'we go home', 'you stay', 'you call', 'I feel better',
  ],
  'will i': [
    'go home', 'eat', 'drink', 'feel better',
    'be okay', 'need medicine', 'need surgery', 'need therapy',
    'get up', 'walk', 'sleep', 'know soon',
    'see the doctor', 'hurt', 'stay tonight', 'leave today',
  ],
  'will you': [
    'stay', 'help me', 'call', 'check on',
    'come back', 'bring me', 'get the nurse', 'pay',
    'turn on TV', 'wait', 'talk to', 'be here',
    'sit with me', 'listen', 'tell them', 'visit',
  ],
  'will the': [
    'doctor', 'nurse', 'medicine', 'game',
    'test', 'results', 'food', 'therapy',
    'pain stop', 'doctor come', 'nurse come', 'insurance pay',
    'bill', 'swelling go down', 'fever break', 'machine stop',
  ],
  'will we': [
    'go home', 'leave soon', 'eat', 'know soon',
    'watch the game', 'call', 'see the doctor', 'get news',
    'be okay', 'stay tonight', 'go', 'finish soon',
    'talk', 'check on', 'be ready', 'hear back',
  ],
  'will he': [
    'come', 'call', 'be here', 'be okay',
    'stay', 'help', 'know', 'check on',
    'come back', 'talk to me', 'drive', 'bring it',
    'eat', 'visit', 'leave', 'wait',
  ],
  'will she': [
    'come', 'call', 'be here', 'be okay',
    'stay', 'help', 'know', 'check on',
    'come back', 'talk to me', 'drive', 'bring it',
    'eat', 'visit', 'leave', 'wait',
  ],
  'will they': [
    'come', 'call', 'be here', 'be okay',
    'stay', 'help', 'know', 'check on',
    'come back', 'tell us', 'fix it', 'bring it',
    'visit', 'leave', 'wait', 'give results',
  ],
  'is': [
    'it', 'your', 'my', 'the',
    'he', 'she', 'there', 'that',
    'the doctor here', 'the nurse coming', 'it time', 'anyone here',
    'everything okay', 'the game on', 'dinner ready', 'my phone here',
    'that okay', 'it ready', 'everyone okay', 'breakfast ready',
    'the test back', 'the bill due', 'the food good', 'therapy today',
  ],
  'is the': [
    'doctor', 'nurse', 'game', 'food',
    'dinner', 'lunch', 'medicine', 'restroom',
    'TV', 'test', 'door', 'light',
    'bill', 'therapy', 'phone', 'remote',
  ],
  'is it': [
    'okay', 'time', 'ready', 'done',
    'bad', 'serious', 'cold', 'hot',
    'late', 'early', 'raining', 'broken',
    'working', 'my turn', 'time to go', 'safe',
  ],
  'is he': [
    'here', 'coming', 'okay', 'calling',
    'leaving', 'ready', 'busy', 'home',
    'awake', 'sleeping', 'sick', 'better',
    'waiting', 'outside', 'the doctor', 'late',
  ],
  'is she': [
    'here', 'coming', 'okay', 'calling',
    'leaving', 'ready', 'busy', 'home',
    'awake', 'sleeping', 'sick', 'better',
    'waiting', 'outside', 'the nurse', 'late',
  ],
  'are': [
    'you', 'we', 'they', 'my',
    'your', 'our', 'the', 'there',
    'you okay', 'you coming', 'you staying', 'you leaving',
    'they coming', 'they okay', 'we ready', 'we leaving',
    'my glasses here', 'there visitors', 'you hungry', 'you tired',
    'you sure', 'the results back', 'we done', 'they here',
  ],
  'search': [
    'my email', 'for', 'a name', 'messages',
    'texts', 'my phone', 'contacts', 'photos',
    'online', 'the list', 'inbox', 'my notes',
    'please', 'now', 'for the bill', 'for the doctor',
  ],
  'search my': [
    'email', 'messages', 'texts', 'phone',
    'contacts', 'photos', 'notes', 'inbox',
    'calendar', 'purse', 'bag', 'list',
  ],
  'search my email': [
    'for', 'from', 'about', 'please',
    'for a name', 'now', 'on my phone', 'for the bill',
    'for the doctor', 'for results', 'for the receipt', 'today',
  ],
  'search my email for': [
    'a name', 'the bill', 'the doctor', 'the results',
    'the receipt', 'the number', 'the address', 'the password',
    'Dad', 'Brett', 'Cindy', 'Michael',
  ],
  'search for': [
    'a name', 'an email', 'the number', 'the address',
    'my glasses', 'the bill', 'the doctor', 'the message',
    'Dad', 'Brett', 'Cindy', 'Michael',
  ],
  'check my email': [
    'for', 'from', 'about', 'please',
    'for a name', 'now', 'on my phone', 'for the bill',
    'for the doctor', 'for results', 'today', 'later',
  ],
  'check my email for': [
    'a name', 'the bill', 'the doctor', 'the results',
    'the receipt', 'the number', 'the address', 'the password',
    'Dad', 'Brett', 'Cindy', 'Michael',
  ],
  'email': [
    'for', 'from', 'about', 'please',
    'for a name', 'to', 'on my phone', 'now',
    'the doctor', 'Dad', 'Brett', 'Cindy',
  ],
  'email for': [
    'a name', 'the bill', 'the doctor', 'the results',
    'the receipt', 'the number', 'the address', 'Dad',
    'Brett', 'Cindy', 'Michael', 'Mom',
  ],
  'for a name': [
    'please', 'in my email', 'on my phone', 'in messages',
    'in contacts', 'now', 'from', 'for me',
    'right now', 'thank you', 'Brett', 'Dad',
  ],
  'find': [
    'a name', 'an email', 'my glasses', 'my phone',
    'the number', 'the nurse', 'the doctor', 'the bill',
    'the remote', 'my shoes', 'it', 'that',
  ],
  'make': [
    'sure', 'me', 'a call', 'coffee',
    'tea', 'breakfast', 'lunch', 'dinner',
    'an appointment', 'it', 'sense', 'time',
    'some', 'that', 'one', 'please',
  ],
  'makes': [
    'me', 'sense', 'it', 'me happy',
    'me smile', 'me feel', 'a difference', 'me tired',
    'me nervous', 'everything better', 'sure', 'time',
  ],
  'making': [
    'sure', 'coffee', 'tea', 'breakfast',
    'lunch', 'dinner', 'a call', 'plans',
    'sense', 'progress', 'it', 'me',
  ],
  'made': [
    'sure', 'me', 'it', 'coffee',
    'tea', 'dinner', 'a call', 'an appointment',
    'sense', 'plans', 'that', 'me happy',
  ],
  'you make': [
    'me', 'me happy', 'me smile', 'me proud',
    'sense', 'it', 'sure', 'coffee',
    'tea', 'dinner', 'everything better', 'great',
  ],
  'make me': [
    'happy', 'smile', 'proud', 'laugh',
    'feel better', 'coffee', 'tea', 'some food',
    'an appointment', 'comfortable', 'so happy', 'worry',
  ],
  'look up': [
    'a name', 'an email', 'the number', 'the address',
    'the score', 'the game', 'the weather', 'the doctor',
    'that', 'it', 'please', 'on my phone',
  ],
  'are you': [
    'doing', 'feeling', 'okay', 'coming',
    'staying', 'leaving', 'ready', 'tired',
    'hungry', 'sure', 'sleeping', 'holding up',
    'calling', 'listening', 'going home', 'busy',
    'cold', 'hot', 'mad', 'happy',
    'comfortable', 'waiting', 'helping', 'done',
  ],
  'are we': [
    'ready', 'leaving', 'going home', 'eating',
    'done', 'waiting', 'staying', 'okay',
    'watching', 'calling', 'late', 'early',
    'going', 'there yet', 'starting', 'having visitors',
  ],
  'are they': [
    'coming', 'here', 'okay', 'leaving',
    'ready', 'waiting', 'calling', 'done',
    'late', 'home', 'staying', 'winning',
    'busy', 'helping', 'bringing food', 'on the way',
  ],
  'do': [
    'you', 'we', 'they', 'I',
    'the', 'you know', 'you have', 'you want',
    'I need', 'I have to', 'we need', 'we have',
    'you hear that', 'you see it', 'you think so', 'they know',
  ],
  'do you': [
    'know', 'have', 'want', 'need',
    'see', 'hear', 'talk to', 'call',
    'check on', 'sleep', 'think', 'mind',
    'remember', 'understand', 'like it', 'feel okay',
  ],
  'do i': [
    'know', 'have', 'want', 'need',
    'see', 'hear', 'talk to', 'call',
    'check on', 'sleep', 'have to', 'go home',
    'take this', 'stay tonight', 'wait', 'pay',
  ],
  'did': [
    'you', 'we', 'they', 'I',
    'the', 'the doctor', 'the nurse', 'he',
    'she', 'Dad', 'Mom', 'Cindy',
    'you call', 'you check on', 'you pay', 'it work',
  ],
  'did you': [
    'know', 'have', 'want', 'need',
    'see', 'hear', 'talk to', 'call',
    'check on', 'sleep', 'pay', 'eat',
    'tell them', 'find it', 'get it', 'ask',
  ],
  'did the': [
    'doctor', 'nurse', 'test', 'game',
    'food', 'medicine', 'results', 'call',
    'bill', 'therapy', 'scan', 'lab',
    'machine', 'alarm', 'phone', 'visit',
  ],
  'does': [
    'it', 'he', 'she', 'that',
    'the doctor', 'the nurse', 'it hurt', 'it help',
    'it work', 'it matter', 'he know', 'she know',
    'anyone know', 'this go here', 'the game start', 'that mean yes',
  ],
  'would': [
    'you', 'I', 'we', 'they',
    'he', 'she', 'it', 'that',
    'you like', 'you mind', 'you please', 'you help me',
    'the doctor', 'the nurse', 'Dad', 'Mom',
  ],
  'have': [
    'you', 'we', 'they', 'I',
    'the results', 'the nurse', 'the doctor', 'my things',
    'you seen', 'you called', 'you eaten', 'a good day',
    'some water', 'a seat', 'fun', 'patience',
  ],
  'should': [
    'I', 'we', 'you', 'they',
    'he', 'she', 'the doctor', 'the nurse',
    'I call', 'I wait', 'I eat', 'I sleep',
    'we go', 'we call', 'we ask', 'we wait',
  ],
  'may': [
    'I', 'we', 'you', 'they',
    'I have', 'I go', 'I ask', 'I use',
    'I sit up', 'I lie down', 'I watch', 'I call',
    'I rest', 'I drink', 'I eat', 'the nurse',
  ],
  'was': [
    'it', 'he', 'she', 'that',
    'the doctor', 'the nurse', 'Dad', 'Mom',
    'there', 'someone', 'anyone', 'dinner',
    'the game', 'the test', 'I', 'my phone',
  ],
  'were': [
    'you', 'we', 'they', 'the',
    'my glasses', 'my shoes', 'my things', 'the results',
    'the kids', 'visitors', 'the nurses', 'the doctors',
    'you here', 'they here', 'you waiting', 'we late',
  ],
  'whose': [
    'phone', 'glasses', 'bag', 'coat',
    'shoes', 'blanket', 'pillow', 'cup',
    'food', 'medicine', 'room', 'bed',
    'turn', 'idea', 'voice', 'car',
  ],
  'which': [
    'one', 'game', 'show', 'movie',
    'team', 'channel', 'food', 'time',
    'doctor', 'nurse', 'medicine', 'pill',
    'room', 'day', 'side', 'leg',
    'arm', 'way', 'test', 'bill',
    'drink', 'song', 'chair', 'bed',
  ],
  'have you': [
    'seen the nurse', 'seen the doctor', 'called', 'checked on',
    'eaten', 'had water', 'heard from them', 'talked to Dad',
    'talked to Cindy', 'seen my phone', 'seen my glasses', 'paid the bill',
    'been waiting long', 'told them', 'asked yet', 'slept',
  ],
  'did the doctor': [
    'say anything', 'come by', 'call', 'order medicine',
    'check the results', 'say when I leave', 'talk to you', 'change anything',
    'know', 'have', 'want', 'need',
    'see', 'hear', 'talk to', 'check on',
    'sleep', 'leave notes', 'give a plan', 'look at my chart',
  ],
  'what time': [
    'is it', 'is dinner', 'is lunch', 'is breakfast',
    'is the game', 'is therapy', 'is my medicine', 'is the doctor coming',
    'is the nurse coming', 'are they coming', 'is discharge', 'do you leave',
  ],
  'how long': [
    'until the nurse', 'will', 'until', 'until the doctor',
    'will it take', 'am I staying', 'until medicine', 'until dinner',
    'until lunch', 'until therapy', 'until I go home', 'are you staying',
    'have I waited', 'is the game', 'before', 'does it take',
  ],
  'how much': [
    'longer', 'medicine', 'does it cost', 'water',
    'time is left', 'pain', 'is left', 'did it cost',
    'more', 'is the bill', 'time', 'do I owe',
  ],
  'how much more': [
    'time', 'medicine', 'water', 'pain',
    'wait', 'longer', 'therapy', 'money',
    'sleep', 'is left', 'do I need', 'please',
  ],
  'would you': [
    'help me', 'get the nurse', 'bring water', 'call',
    'check on', 'turn on TV', 'turn off the light', 'adjust my pillow',
    'stay with me', 'repeat that', 'hand me my phone', 'hand me my glasses',
    'close the door', 'open the door', 'speak slower', 'wait a minute',
  ],

  // === Additional board starters & multi-step gap fills ===
  'nurse': [
    'please', 'right now', 'is coming', 'called',
    'can you', 'help me', 'I am in pain', 'restroom',
    'medicine', 'water', 'when coming', 'thank you',
  ],
  'the nurse': [
    'is coming', 'please', 'right now', 'called',
    'is here', 'is late', 'left', 'said',
    'helped me', 'brought medicine', 'when coming', 'thank you',
  ],
  'doctor': [
    'please', 'is coming', 'called', 'said',
    'when coming', 'what did he say', 'any news', 'can I go home',
    'I am in pain', 'medicine', 'ask', 'thank you',
  ],
  'the doctor': [
    'is coming', 'called', 'said', 'is here',
    'is late', 'left', 'when coming', 'what did he say',
    'any news', 'can I go home', 'checked my chart', 'thank you',
  ],
  'the game': [
    'is on', 'basketball', 'tonight', 'now',
    'what channel', 'who is winning', 'score', 'turn it on',
    'watch', 'with you', 'please', 'later',
  ],
  'music': [
    'please', 'turn it on', 'turn it off', 'volume up',
    'volume down', 'listen', 'now', 'later',
    'too loud', 'quiet', 'with you', 'sounds good',
  ],
  'i need medicine': [
    'right now', 'please', 'for pain', 'get the nurse',
    'soon', 'now', 'my headache', 'my back',
    'my leg', 'my stomach', 'with water', 'thank you',
  ],
  'too cold': [
    'please', 'blanket', 'turn up heat', 'turn off AC',
    'turn off fan', 'close the door', 'get the nurse', 'now',
    'right now', 'in here', 'my feet', 'thank you',
  ],
  'too hot': [
    'please', 'turn on fan', 'turn on AC', 'turn down heat',
    'take blanket off', 'cold water', 'ice chips', 'now',
    'right now', 'in here', 'get the nurse', 'thank you',
  ],
  'sit me up': [
    'please', 'slowly', 'higher', 'a little',
    'right now', 'get the nurse', 'to eat', 'to drink',
    'to watch TV', 'fix my pillow', 'now', 'thank you',
  ],
  'lie me down': [
    'please', 'slowly', 'flat', 'a little',
    'right now', 'get the nurse', 'to sleep', 'to rest',
    'fix my pillow', 'blanket', 'now', 'thank you',
  ],
  'fix pillow': [
    'please', 'higher', 'lower', 'behind my head',
    'behind my back', 'under my leg', 'softer', 'get the nurse',
    'right now', 'now', 'better', 'thank you',
  ],
  'call doctor': [
    'please', 'right now', 'about pain', 'about medicine',
    'about going home', 'get the nurse', 'urgent', 'now',
    'today', 'tell him', 'tell her', 'thank you',
  ],
  'volume up': [
    'please', 'a little more', 'TV', 'music',
    'basketball', 'the game', 'now', 'right now',
    'can not hear', 'good', 'stop', 'thank you',
  ],
  'volume down': [
    'please', 'a little more', 'TV', 'music',
    'too loud', 'quiet please', 'now', 'right now',
    'mute it', 'good', 'stop', 'thank you',
  ],
  'change channel': [
    'please', 'basketball', 'the game', 'the news',
    'a movie', 'next channel', 'go back', 'turn it off',
    'volume up', 'volume down', 'now', 'thank you',
  ],
  'when is the doctor': [
    'coming', 'here', 'back', 'calling',
    'rounding', 'free', 'leaving', 'checking on me',
    'coming by', 'telling us', 'ready', 'done',
  ],
  'when is the nurse': [
    'coming', 'here', 'back', 'bringing medicine',
    'changing shift', 'free', 'checking on me', 'coming by',
    'calling', 'ready', 'leaving', 'done',
  ],
  'what is the': [
    'time', 'plan', 'score', 'date',
    'problem', 'news', 'channel', 'number',
    'address', 'password', 'test', 'medicine',
    'doctor saying', 'nurse saying', 'wait time', 'bill',
  ],
  'what is on': [
    'TV', 'the menu', 'the schedule', 'my chart',
    'the list', 'the screen', 'the channel', 'the radio',
    'tonight', 'now', 'later', 'today',
  ],
  'is on': [
    'TV', 'now', 'tonight', 'what channel',
    'turn it on', 'please', 'right now', 'later',
    'yet', 'too loud', 'mute it', 'watch',
  ],
  'the game on': [
    'TV', 'now', 'tonight', 'what channel',
    'yet', 'please', 'right now', 'turn it on',
    'later', 'who is playing', 'who is winning', 'score',
  ],
  'basketball on': [
    'TV', 'now', 'tonight', 'what channel',
    'yet', 'please', 'right now', 'turn it on',
    'later', 'who is playing', 'who is winning', 'score',
  ],
  'the alarm on': [
    'please', 'turn it off', 'get the nurse', 'stop it',
    'right now', 'now', 'too loud', 'why',
    'help me', 'my IV', 'the bed', 'thank you',
  ],
  'turn it on': [
    'please', 'now', 'right now', 'TV',
    'basketball', 'the game', 'music', 'the light',
    'volume up', 'later', 'tonight', 'thank you',
  ],
  'tv on': [
    'please', 'now', 'right now', 'basketball',
    'the game', 'the news', 'a movie', 'volume up',
    'volume down', 'change channel', 'too loud', 'thank you',
  ],
  'checked on': [
    'Dad', 'Cindy', 'Brett', 'Michael',
    'Mason', 'Ellie', 'Logan', 'Caydence',
    'Friend', 'Mom', 'the house', 'the bills',
  ],
  'have you checked on': [
    'Dad', 'Cindy', 'Brett', 'Michael',
    'Mason', 'Ellie', 'Logan', 'Caydence',
    'Friend', 'Mom', 'the house', 'the bills',
  ],
  'you should': [
    'call', 'check on', 'rest', 'sit down',
    'eat', 'drink water', 'go home', 'ask the nurse',
    'ask the doctor', 'wait', 'sleep', 'watch',
  ],
  'we should': [
    'go', 'go home', 'call', 'check on',
    'ask the nurse', 'ask the doctor', 'eat', 'rest',
    'watch the game', 'wait', 'leave', 'pay',
  ],
  'it was': [
    'good', 'bad', 'cold', 'hot',
    'nice', 'scary', 'okay', 'too loud',
    'painful', 'better', 'fast', 'long',
  ],
  'that was': [
    'good', 'nice', 'funny', 'scary',
    'loud', 'fast', 'helpful', 'bad',
    'cold', 'hot', 'better', 'thank you',
  ],
  'he was': [
    'here', 'late', 'nice', 'tired',
    'sick', 'sleeping', 'calling', 'leaving',
    'just here', 'at home', 'at work', 'busy',
  ],
  'she was': [
    'here', 'late', 'nice', 'tired',
    'sick', 'sleeping', 'calling', 'leaving',
    'just here', 'at home', 'at work', 'busy',
  ],
  'they were': [
    'here', 'late', 'nice', 'tired',
    'waiting', 'leaving', 'calling', 'helping',
    'just here', 'at home', 'busy', 'okay',
  ],
  'he has': [
    'it', 'to go', 'to call', 'a question',
    'been here', 'news', 'my phone', 'left',
    'called', 'the bill', 'the car', 'time',
  ],
  'she has': [
    'it', 'to go', 'to call', 'a question',
    'been here', 'news', 'my phone', 'left',
    'called', 'the bill', 'the car', 'time',
  ],
  'they have': [
    'it', 'to go', 'to call', 'news',
    'food', 'my things', 'called', 'left',
    'the results', 'time', 'been here', 'medicine',
  ],
  'we have': [
    'to go', 'to call', 'to wait', 'time',
    'food', 'water', 'news', 'a question',
    'to leave', 'to pay', 'medicine', 'company',
  ],
  'you have': [
    'my phone', 'my glasses', 'time', 'news',
    'to go', 'to call', 'to rest', 'been great',
    'to eat', 'water', 'to wait', 'a minute',
  ],
  'do you have': [
    'my phone', 'my glasses', 'water', 'time',
    'news', 'a minute', 'medicine', 'a blanket',
    'a pillow', 'the remote', 'ice', 'food',
  ],
  'do we have': [
    'water', 'food', 'time', 'news',
    'medicine', 'to go', 'to wait', 'to leave',
    'visitors', 'the bill', 'therapy today', 'a ride',
  ],
  'can i have': [
    'water', 'ice', 'a blanket', 'a pillow',
    'my phone', 'my glasses', 'medicine', 'food',
    'the remote', 'juice', 'coffee', 'tissues',
  ],
  'could i have': [
    'water', 'ice', 'a blanket', 'a pillow',
    'my phone', 'my glasses', 'medicine', 'food',
    'the remote', 'juice', 'coffee', 'tissues',
  ],
  'call her': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'check on her', 'tell her hi',
    'ask her', 'I love her', 'and ask', 'thank you',
  ],
  'check on her': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'is she okay', 'call her',
    'tell her hi', 'I love her', 'and tell me', 'thank you',
  ],
  'i love her': [
    'so much', 'too', 'tell her hi', 'call her',
    'check on her', 'miss her', 'please', 'now',
    'today', 'tonight', 'always', 'thank you',
  ],
  'tell her': [
    'hi', 'I love her', 'to call me', 'I am in pain',
    'thank you', 'to come by', 'please', 'now',
    'today', 'tonight', 'I miss her', 'to bring water',
  ],
  'tell him': [
    'hi', 'I love him', 'to call me', 'I am in pain',
    'thank you', 'to come by', 'please', 'now',
    'today', 'tonight', 'I miss him', 'to bring water',
  ],
  'ask about': [
    'medicine', 'therapy', 'my results', 'discharge',
    'the bill', 'going home', 'pain', 'the test',
    'the plan', 'food', 'water', 'visiting hours',
  ],
  'and': [
    'Dad', 'Mom', 'Cindy', 'the nurse',
    'the doctor', 'water', 'medicine', 'TV',
    'I', 'you', 'we', 'please',
  ],
  'not': [
    'right now', 'yet', 'really', 'today',
    'sure', 'hungry', 'tired', 'ready',
    'that one', 'feeling well', 'anymore', 'right',
    'okay', 'tonight', 'now', 'that',
    'feeling good', 'fair', 'comfortable', 'thirsty',
    'cold', 'hot', 'sleepy', 'sure yet',
  ],
  'when can i': [
    'go home', 'eat', 'drink', 'get up',
    'use restroom', 'have water', 'take medicine', 'watch TV',
    'sleep', 'see the doctor', 'call', 'leave',
  ],
  'when do i': [
    'eat', 'take medicine', 'go home', 'start therapy',
    'get up', 'leave', 'sleep', 'see the doctor',
    'have tests', 'call', 'drink', 'get ready',
  ],
  'when did you': [
    'get here', 'eat', 'call', 'check on',
    'talk to', 'leave', 'sleep', 'hear that',
    'see the doctor', 'see the nurse', 'pay', 'come back',
  ],
  'when does the': [
    'doctor come', 'nurse come', 'game start', 'therapy start',
    'dinner come', 'lunch come', 'test start', 'medicine start',
    'shift change', 'visiting start', 'pain stop', 'bus come',
  ],
  'can he': [
    'come', 'help', 'call', 'stay',
    'drive me', 'go home', 'check on', 'bring it',
    'eat', 'visit', 'talk to me', 'wait',
  ],
  'can she': [
    'come', 'help', 'call', 'stay',
    'drive me', 'go home', 'check on', 'bring it',
    'eat', 'visit', 'talk to me', 'wait',
  ],
  'can it': [
    'wait', 'be fixed', 'stop', 'work',
    'turn off', 'turn on', 'go down', 'go up',
    'be moved', 'be better', 'cool down', 'warm up',
  ],
  'will it': [
    'hurt', 'take long', 'stop', 'work',
    'get better', 'be okay', 'cost much', 'help',
    'be soon', 'rain', 'go away', 'be ready',
  ],
  'could we': [
    'go', 'go home', 'call', 'check on',
    'ask the nurse', 'ask the doctor', 'watch', 'listen',
    'eat', 'rest', 'wait', 'talk',
  ],
  'could he': [
    'come', 'help', 'call', 'stay',
    'drive me', 'check on', 'bring it', 'talk to me',
    'wait', 'fix it', 'visit', 'go home',
  ],
  'could she': [
    'come', 'help', 'call', 'stay',
    'drive me', 'check on', 'bring it', 'talk to me',
    'wait', 'fix it', 'visit', 'go home',
  ],
  'could they': [
    'come', 'help', 'call', 'stay',
    'check on', 'bring it', 'visit', 'fix it',
    'wait', 'turn it down', 'move my bed', 'tell us',
  ],
  'do we': [
    'know', 'have', 'want', 'need',
    'see', 'hear', 'talk to', 'call',
    'check on', 'sleep', 'have to', 'go',
    'leave', 'wait', 'eat', 'pay',
  ],
  'do they': [
    'know', 'have', 'want', 'need',
    'see', 'hear', 'talk to', 'call',
    'check on', 'sleep', 'come', 'visit',
    'work', 'leave', 'stay', 'understand',
  ],
  'did we': [
    'know', 'have', 'want', 'need',
    'see', 'hear', 'talk to', 'call',
    'check on', 'sleep', 'pay', 'miss it',
    'get news', 'ask', 'eat', 'leave',
  ],
  'did they': [
    'know', 'have', 'want', 'need',
    'see', 'hear', 'talk to', 'call',
    'check on', 'sleep', 'come', 'leave',
    'say anything', 'pay', 'bring it', 'help',
  ],
  'did he': [
    'call', 'come', 'leave', 'say anything',
    'check on', 'pay', 'bring it', 'eat',
    'ask', 'see it', 'sleep', 'talk to you',
  ],
  'did she': [
    'call', 'come', 'leave', 'say anything',
    'check on', 'pay', 'bring it', 'eat',
    'ask', 'see it', 'sleep', 'talk to you',
  ],
  'did i': [
    'know', 'have', 'want', 'need',
    'see', 'hear', 'talk to', 'call',
    'check on', 'sleep', 'take medicine', 'miss it',
    'eat', 'do okay', 'pay', 'forget',
  ],
  'does it': [
    'hurt', 'help', 'work', 'matter',
    'cost much', 'take long', 'stop', 'feel better',
    'look okay', 'make sense', 'go here', 'need water',
  ],
  'does he': [
    'know', 'want', 'need', 'have it',
    'work', 'come', 'call', 'remember',
    'understand', 'feel okay', 'like it', 'help',
  ],
  'does she': [
    'know', 'want', 'need', 'have it',
    'work', 'come', 'call', 'remember',
    'understand', 'feel okay', 'like it', 'help',
  ],

  // === Modal / do-auxiliary + noun-phrase subject combinations ===
  'when will the doctor': [
    'come', 'come back', 'be here', 'be back', 'call',
    'check on me', 'talk to me', 'round', 'come by',
    'tell us', 'give results', 'let me go home', 'finish',
  ],
  'will the doctor': [
    'come', 'be here', 'be back', 'call',
    'check on me', 'talk to me', 'order medicine', 'let me go home',
    'change anything', 'tell us', 'give results', 'come by',
  ],
  'what will the doctor': [
    'do', 'say', 'order', 'check',
    'give me', 'recommend', 'tell us', 'change',
    'do next', 'ask', 'need', 'find',
  ],
  'can the doctor': [
    'come', 'help', 'call', 'check on me',
    'talk to me', 'give me medicine', 'let me go home', 'fix this',
    'explain', 'come by', 'see me', 'stop the pain',
  ],
  'when does the doctor': [
    'come', 'be here', 'round', 'start',
    'finish', 'call', 'leave', 'check on me',
    'come back', 'work', 'talk to us', 'see me',
  ],
  'what did the doctor': [
    'say', 'do', 'order', 'tell you',
    'change', 'find', 'check', 'give me',
    'recommend', 'ask', 'leave', 'mean',
  ],
  'when did the doctor': [
    'come', 'come by', 'call', 'leave',
    'say that', 'order it', 'check on me', 'talk to you',
    'finish', 'start', 'see me', 'get here',
  ],
  'what does the doctor': [
    'say', 'think', 'want', 'mean',
    'recommend', 'order', 'plan', 'need',
    'do', 'know', 'expect', 'see',
  ],
  'when will the nurse': [
    'come', 'be here', 'be back', 'bring medicine',
    'check on me', 'help me', 'call', 'talk to me',
    'change shift', 'come by', 'finish', 'take my vitals',
  ],
  'will the nurse': [
    'come', 'be here', 'be back', 'bring medicine',
    'check on me', 'help me', 'call', 'talk to me',
    'fix this', 'turn it off', 'bring water', 'come by',
  ],
  'what will the nurse': [
    'do', 'bring', 'say', 'check',
    'give me', 'help with', 'need', 'tell us',
    'ask', 'change', 'do next', 'bring me',
  ],
  'can the nurse': [
    'come', 'help', 'help me', 'bring medicine',
    'bring water', 'check on me', 'fix my pillow', 'sit me up',
    'turn off the alarm', 'call the doctor', 'stop the beeping', 'talk to me',
  ],
  'when does the nurse': [
    'come', 'be here', 'bring medicine', 'change shift',
    'check on me', 'finish', 'start', 'come back',
    'call', 'leave', 'help me', 'take my vitals',
  ],
  'what did the nurse': [
    'say', 'do', 'bring', 'tell you',
    'give me', 'check', 'change', 'find',
    'mean', 'ask', 'leave', 'call about',
  ],
  'when did the nurse': [
    'come', 'come by', 'bring medicine', 'check on me',
    'leave', 'call', 'change shift', 'talk to you',
    'finish', 'start', 'say that', 'get here',
  ],
  'did the nurse': [
    'come by', 'bring medicine', 'call', 'say anything',
    'check on me', 'talk to you', 'take my vitals', 'change shift',
    'know', 'have', 'want', 'need',
    'see', 'hear', 'talk to', 'check on',
    'sleep', 'leave notes', 'fix it', 'bring water',
  ],
  'what does the nurse': [
    'say', 'think', 'want', 'mean',
    'recommend', 'need', 'do', 'know',
    'bring', 'check', 'plan', 'see',
  ],
  'when will the medicine': [
    'work', 'wear off', 'kick in', 'help',
    'arrive', 'get here', 'be ready', 'start',
    'stop', 'come', 'run out', 'be due',
  ],
  'when will medicine': [
    'work', 'wear off', 'kick in', 'help',
    'arrive', 'get here', 'be ready', 'start',
    'stop', 'come', 'run out', 'be due',
  ],
  'when will my medicine': [
    'work', 'wear off', 'kick in', 'help',
    'arrive', 'get here', 'be ready', 'start',
    'stop', 'come', 'run out', 'be due',
  ],
  'what does the medicine': [
    'do', 'help', 'treat', 'mean',
    'cost', 'taste like', 'cause', 'fix',
    'stop', 'work for', 'need', 'look like',
  ],
  'when will the game': [
    'start', 'be on', 'end', 'finish',
    'come on', 'air', 'begin', 'resume',
    'be over', 'play', 'tip off', 'start back',
  ],
  'when will therapy': [
    'start', 'come', 'be here', 'begin',
    'end', 'finish', 'be over', 'work',
    'help', 'get here', 'call', 'happen',
  ],
  'when will the therapy': [
    'start', 'come', 'be here', 'begin',
    'end', 'finish', 'be over', 'work',
    'help', 'get here', 'call', 'happen',
  ],
  'when will dinner': [
    'come', 'get here', 'be ready', 'arrive',
    'start', 'be served', 'be here', 'be up',
    'come up', 'be over', 'finish', 'show up',
  ],
  'when will lunch': [
    'come', 'get here', 'be ready', 'arrive',
    'start', 'be served', 'be here', 'be up',
    'come up', 'be over', 'finish', 'show up',
  ],
  'when will breakfast': [
    'come', 'get here', 'be ready', 'arrive',
    'start', 'be served', 'be here', 'be up',
    'come up', 'be over', 'finish', 'show up',
  ],
  'when will the food': [
    'come', 'get here', 'be ready', 'arrive',
    'be served', 'be here', 'warm up', 'cool down',
    'come up', 'be over', 'finish', 'show up',
  ],
  'when will the test': [
    'start', 'be done', 'be over', 'happen',
    'come back', 'be ready', 'begin', 'end',
    'finish', 'take place', 'hurt', 'get here',
  ],
  'when will the results': [
    'come back', 'be ready', 'get here', 'arrive',
    'be in', 'be done', 'show up', 'come in',
    'tell us', 'be back', 'finish', 'be out',
  ],
  'when will the pain': [
    'stop', 'go away', 'get better', 'ease up',
    'let up', 'calm down', 'fade', 'end',
    'slow down', 'feel better', 'be gone', 'come back',
  ],
  'when will dad': [
    'come', 'be here', 'be back', 'get here',
    'call', 'arrive', 'visit', 'leave',
    'know', 'talk to me', 'come by', 'wake up',
  ],
  'when will mom': [
    'come', 'be here', 'be back', 'get here',
    'call', 'arrive', 'visit', 'leave',
    'know', 'talk to me', 'come by', 'wake up',
  ],
  'will dad': [
    'come', 'be here', 'be back', 'get here',
    'call', 'visit', 'stay', 'help',
    'bring it', 'drive me', 'know', 'talk to me',
  ],
  'will mom': [
    'come', 'be here', 'be back', 'get here',
    'call', 'visit', 'stay', 'help',
    'bring it', 'drive me', 'know', 'talk to me',
  ],
  'can dad': [
    'come', 'help', 'call', 'visit',
    'stay', 'drive me', 'bring it', 'check on',
    'talk to me', 'get here', 'wait', 'pay',
  ],
  'can mom': [
    'come', 'help', 'call', 'visit',
    'stay', 'drive me', 'bring it', 'check on',
    'talk to me', 'get here', 'wait', 'pay',
  ],
  'when is the game': [
    'on', 'starting', 'over', 'tonight',
    'today', 'tomorrow', 'playing', 'on TV',
    'now', 'starting back', 'done', 'late',
  ],
  'when is therapy': [
    'starting', 'coming', 'here', 'over',
    'today', 'tomorrow', 'done', 'now',
    'later', 'scheduled', 'ready', 'back',
  ],
  'when is dinner': [
    'ready', 'coming', 'here', 'served',
    'on the way', 'up', 'tonight', 'now',
    'later', 'done', 'late', 'back',
  ],
  'when is lunch': [
    'ready', 'coming', 'here', 'served',
    'on the way', 'up', 'today', 'now',
    'later', 'done', 'late', 'back',
  ],

  // === Declarative Subject + Copula (never inverted question starters) ===
  'you are': [
    'going to', 'the best', 'okay', 'right',
    'so kind', 'helpful', 'tired', 'here',
    'ready', 'welcome', 'amazing', 'funny',
    'late', 'early', 'busy', 'sweet',
  ],
  'we are': [
    'waiting', 'going to', 'ready', 'here',
    'okay', 'leaving', 'late', 'home',
    'watching', 'eating', 'done', 'all set',
    'going home', 'calling', 'trying', 'tired',
  ],
  'that is': [
    'good', 'fine', 'great', 'right',
    'okay', 'better', 'too loud', 'too bright',
    'too cold', 'too hot', 'enough', 'wrong',
    'funny', 'helpful', 'true', 'nice',
  ],
  'this is': [
    'good', 'fine', 'great', 'better',
    'okay', 'too loud', 'too bright', 'too cold',
    'too hot', 'hurting', 'comfortable', 'working',
    'hard', 'nice', 'wrong', 'ready',
  ],
  'this was': [
    'good', 'nice', 'great', 'helpful',
    'better', 'funny', 'hard', 'painful',
    'scary', 'cold', 'hot', 'okay',
    'too loud', 'fast', 'long', 'fine',
  ],
  'i was': [
    'sleeping', 'waiting', 'thinking', 'calling',
    'tired', 'cold', 'hot', 'in pain',
    'hungry', 'thirsty', 'dizzy', 'just resting',
    'watching TV', 'asking', 'worried', 'okay',
  ],
  'you were': [
    'right', 'here', 'gone', 'sleeping',
    'late', 'busy', 'calling', 'helping',
    'so kind', 'great', 'tired', 'at home',
    'at work', 'waiting', 'outside', 'okay',
  ],
  'we were': [
    'waiting', 'watching', 'talking', 'eating',
    'leaving', 'ready', 'here', 'at home',
    'calling', 'late', 'early', 'done',
    'hoping', 'trying', 'tired', 'okay',
  ],
  'there is': [
    'a problem', 'pain', 'something wrong', 'someone here',
    'a game on', 'no rush', 'time', 'water',
    'food', 'a call', 'a bill', 'good news',
    'nothing', 'plenty', 'a nurse', 'a doctor',
  ],
  'there are': [
    'visitors', 'people here', 'messages', 'bills',
    'doctors', 'nurses', 'results', 'questions',
    'no problems', 'games on', 'two', 'a few',
    'lots', 'things to do', 'options', 'updates',
  ],
  'there was': [
    'a call', 'a message', 'a problem', 'no answer',
    'a knock', 'a noise', 'pain', 'a game',
    'someone here', 'a doctor', 'a nurse', 'good news',
  ],
  'there were': [
    'visitors', 'no messages', 'messages', 'doctors',
    'nurses', 'results', 'calls', 'people here',
    'questions', 'no problems', 'bills', 'updates',
  ],
  'dad is': [
    'coming', 'here', 'at home', 'at work',
    'okay', 'fine', 'calling', 'late',
    'tired', 'busy', 'on the way', 'sleeping',
    'outside', 'waiting', 'better', 'sick',
  ],
  'mom is': [
    'coming', 'here', 'at home', 'at work',
    'okay', 'fine', 'calling', 'late',
    'tired', 'busy', 'on the way', 'sleeping',
    'outside', 'waiting', 'better', 'sick',
  ],
  'the doctor is': [
    'coming', 'here', 'back', 'late',
    'busy', 'on the way', 'rounding', 'calling',
    'checking on me', 'in the room', 'nice', 'good',
    'done', 'ready', 'leaving', 'available',
  ],
  'the nurse is': [
    'coming', 'here', 'back', 'late',
    'busy', 'on the way', 'bringing medicine', 'calling',
    'checking on me', 'nice', 'good', 'helpful',
    'done', 'ready', 'leaving', 'changing shift',
  ],
  'the game is': [
    'on', 'starting', 'over', 'tonight',
    'on TV', 'good', 'close', 'late',
    'tied', 'done', 'tomorrow', 'today',
  ],
  'the medicine is': [
    'working', 'helping', 'ready', 'coming',
    'due', 'here', 'wearing off', 'strong',
    'too much', 'fine', 'done', 'on the way',
  ],
  'the food is': [
    'here', 'ready', 'good', 'cold',
    'hot', 'coming', 'late', 'okay',
    'bad', 'done', 'on the way', 'delicious',
  ],
  'the test is': [
    'done', 'over', 'ready', 'starting',
    'coming up', 'today', 'tomorrow', 'scheduled',
    'fine', 'good', 'back', 'late',
  ],
  'the results are': [
    'back', 'ready', 'good', 'in',
    'fine', 'coming', 'normal', 'clear',
    'done', 'here', 'delayed', 'better',
  ],
  'the bill is': [
    'paid', 'due', 'here', 'high',
    'overdue', 'fine', 'ready', 'coming',
    'on the table', 'online', 'in the mail', 'done',
  ],

  // === Declarative Subject + Modal ===
  'i can': [
    'wait', 'try', 'go', 'do it',
    'hear you', 'see it', 'feel it', 'eat',
    'drink', 'sleep', 'sit up', 'call',
    'help', 'watch', 'talk', 'rest',
  ],
  'you can': [
    'go', 'rest', 'eat', 'sit down',
    'call', 'check on', 'leave', 'wait',
    'help me', 'stay', 'watch', 'do it',
    'come back', 'go home', 'turn it off', 'pay',
  ],
  'we can': [
    'go', 'wait', 'watch', 'call',
    'check on', 'eat', 'rest', 'talk',
    'do it', 'stay', 'leave', 'try',
    'go home', 'listen', 'ask', 'pay',
  ],
  'they can': [
    'come', 'wait', 'help', 'call',
    'stay', 'visit', 'bring it', 'fix it',
    'check on', 'go', 'do it', 'leave',
    'come back', 'tell us', 'ask', 'pay',
  ],
  'he can': [
    'come', 'help', 'call', 'stay',
    'drive me', 'wait', 'bring it', 'fix it',
    'check on', 'go', 'visit', 'do it',
  ],
  'she can': [
    'come', 'help', 'call', 'stay',
    'drive me', 'wait', 'bring it', 'fix it',
    'check on', 'go', 'visit', 'do it',
  ],
  'it can': [
    'wait', 'help', 'work', 'be fixed',
    'stay', 'stop', 'turn off', 'turn on',
    'go down', 'go up', 'cool down', 'warm up',
  ],
  'that can': [
    'wait', 'help', 'work', 'be fixed',
    'stay', 'go', 'be done', 'be later',
    'be paid', 'be moved', 'stop', 'change',
  ],
  'i could': [
    'use water', 'use rest', 'eat', 'sleep',
    'try', 'wait', 'go', 'call',
    'help', 'sit up', 'watch TV', 'do that',
  ],
  'you could': [
    'help me', 'call', 'check on', 'get the nurse',
    'bring water', 'rest', 'sit down', 'go home',
    'try', 'wait', 'stay', 'ask',
  ],
  'we could': [
    'go', 'watch', 'call', 'check on',
    'eat', 'rest', 'wait', 'talk',
    'try', 'stay', 'ask', 'order food',
  ],
  'they could': [
    'come', 'help', 'call', 'visit',
    'wait', 'stay', 'bring it', 'fix it',
    'check on', 'go', 'try', 'tell us',
  ],
  'he could': [
    'come', 'help', 'call', 'visit',
    'wait', 'stay', 'bring it', 'drive me',
    'check on', 'try', 'fix it', 'tell us',
  ],
  'she could': [
    'come', 'help', 'call', 'visit',
    'wait', 'stay', 'bring it', 'drive me',
    'check on', 'try', 'fix it', 'tell us',
  ],
  'it could': [
    'be better', 'be worse', 'work', 'help',
    'wait', 'stop', 'change', 'take time',
    'be fixed', 'be soon', 'happen', 'be ready',
  ],
  'i will': [
    'try', 'wait', 'call', 'be okay',
    'rest', 'eat', 'drink', 'sleep',
    'be ready', 'do it', 'tell you', 'ask',
    'check on', 'pay', 'watch', 'go',
  ],
  'you will': [
    'be okay', 'be fine', 'see', 'know soon',
    'like it', 'feel better', 'get there', 'be back',
    'be ready', 'call', 'help', 'find it',
  ],
  'we will': [
    'go', 'go home', 'see', 'know soon',
    'be okay', 'wait', 'call', 'check on',
    'eat', 'watch', 'talk', 'do it',
    'be ready', 'be fine', 'leave soon', 'pay',
  ],
  'they will': [
    'come', 'call', 'be here', 'be back',
    'help', 'tell us', 'check on', 'fix it',
    'bring it', 'know soon', 'visit', 'stay',
    'be okay', 'wait', 'be ready', 'finish',
  ],
  'he will': [
    'come', 'call', 'be here', 'be back',
    'help', 'tell us', 'check on', 'drive me',
    'bring it', 'know soon', 'visit', 'stay',
  ],
  'she will': [
    'come', 'call', 'be here', 'be back',
    'help', 'tell us', 'check on', 'drive me',
    'bring it', 'know soon', 'visit', 'stay',
  ],
  'it will': [
    'be okay', 'be fine', 'get better', 'stop',
    'work', 'help', 'pass', 'be soon',
    'take time', 'be ready', 'be done', 'cool down',
  ],
  'that will': [
    'help', 'work', 'be fine', 'be great',
    'be good', 'be okay', 'be enough', 'be better',
    'take time', 'wait', 'do it', 'fix it',
  ],
  'this will': [
    'help', 'work', 'be fine', 'be great',
    'be good', 'be okay', 'take time', 'be better',
    'be fast', 'be easy', 'be done', 'stop it',
  ],
  'i would': [
    'like to', 'rather', 'prefer', 'love to',
    'not right now', 'like', 'try', 'wait',
    'go', 'call', 'eat', 'drink',
    'rest', 'appreciate it', 'say yes', 'say no',
  ],
  'you would': [
    'like it', 'know', 'understand', 'help',
    'be great', 'be right', 'see', 'love it',
    'remember', 'agree', 'call', 'tell me',
  ],
  'we would': [
    'like to', 'love to', 'appreciate it', 'try',
    'go', 'wait', 'call', 'stay',
    'watch', 'eat', 'help', 'need to',
  ],
  'they would': [
    'like to', 'love to', 'help', 'come',
    'call', 'understand', 'know', 'visit',
    'wait', 'stay', 'bring it', 'agree',
  ],
  'he would': [
    'like to', 'love to', 'help', 'come',
    'call', 'understand', 'know', 'visit',
    'wait', 'stay', 'bring it', 'agree',
  ],
  'she would': [
    'like to', 'love to', 'help', 'come',
    'call', 'understand', 'know', 'visit',
    'wait', 'stay', 'bring it', 'agree',
  ],
  'it would': [
    'be nice', 'be great', 'be good', 'help',
    'be better', 'be easier', 'work', 'be fine',
    'mean a lot', 'be okay', 'be fast', 'be best',
  ],
  'that would': [
    'be great', 'be nice', 'be good', 'help',
    'be better', 'be easier', 'work', 'be fine',
    'be wonderful', 'mean a lot', 'be okay', 'be best',
  ],
  'i should': [
    'rest', 'sleep', 'eat', 'drink water',
    'call', 'check on', 'ask', 'wait',
    'go', 'sit up', 'lie down', 'pay',
    'tell them', 'get up', 'take medicine', 'try',
  ],
  'they should': [
    'call', 'come', 'check on', 'be here',
    'help', 'tell us', 'know', 'wait',
    'fix it', 'bring it', 'leave', 'pay',
  ],
  'he should': [
    'call', 'come', 'check on', 'be here',
    'help', 'tell us', 'know', 'wait',
    'rest', 'eat', 'go home', 'pay',
  ],
  'she should': [
    'call', 'come', 'check on', 'be here',
    'help', 'tell us', 'know', 'wait',
    'rest', 'eat', 'go home', 'pay',
  ],
  'it should': [
    'be fine', 'be okay', 'work', 'help',
    'stop', 'be ready', 'be here', 'be better',
    'be soon', 'be done', 'be easy', 'be good',
  ],
  'that should': [
    'help', 'work', 'be fine', 'be enough',
    'be good', 'be okay', 'fix it', 'do it',
    'be ready', 'be better', 'be easy', 'stop it',
  ],

  // === Declarative Subject + have/has/had ===
  'it has': [
    'to wait', 'been long', 'stopped', 'worked',
    'helped', 'been good', 'been hard', 'changed',
    'been better', 'been cold', 'been hot', 'a problem',
  ],
  'that has': [
    'to stop', 'to wait', 'been hard', 'helped',
    'worked', 'been good', 'been long', 'changed',
    'been paid', 'been done', 'to change', 'been better',
  ],
  'this has': [
    'to stop', 'to wait', 'been hard', 'helped',
    'worked', 'been good', 'been long', 'changed',
    'been painful', 'to change', 'been better', 'been great',
  ],
  'i had': [
    'water', 'food', 'medicine', 'pain',
    'a question', 'a dream', 'a call', 'a good day',
    'enough', 'it', 'a headache', 'trouble sleeping',
  ],
  'you had': [
    'to go', 'to wait', 'my phone', 'my glasses',
    'food', 'water', 'time', 'a long day',
    'a call', 'news', 'to leave', 'it',
  ],
  'we had': [
    'to go', 'to wait', 'food', 'water',
    'fun', 'a good time', 'visitors', 'news',
    'a call', 'trouble', 'to leave', 'to pay',
  ],
  'they had': [
    'to go', 'to leave', 'news', 'food',
    'to wait', 'a call', 'my things', 'the results',
    'trouble', 'to check', 'time', 'it',
  ],
  'he had': [
    'to go', 'to leave', 'news', 'to call',
    'to work', 'a question', 'my phone', 'it',
    'to wait', 'food', 'time', 'to check',
  ],
  'she had': [
    'to go', 'to leave', 'news', 'to call',
    'to work', 'a question', 'my phone', 'it',
    'to wait', 'food', 'time', 'to check',
  ],
  'it had': [
    'stopped', 'worked', 'to be done', 'helped',
    'changed', 'been good', 'been long', 'a problem',
  ],

  // === Declarative Subject + do/does/did ===
  'i do': [
    'not know', 'not want', 'not feel good', 'understand',
    'want to', 'need to', 'my best', 'it',
    'that', 'agree', 'remember', 'better',
  ],
  'you do': [
    'great', 'so much', 'well', 'not have to',
    'not need to', 'it', 'that', 'understand',
    'a good job', 'know', 'better', 'too much',
  ],
  'we do': [
    'not know', 'not have to', 'well', 'it',
    'that', 'our best', 'need to', 'want to',
    'better', 'together', 'great', 'agree',
  ],
  'they do': [
    'not know', 'well', 'it', 'that',
    'a good job', 'great', 'their best', 'too much',
    'better', 'not have to', 'understand', 'agree',
  ],
  'he does': [
    'not know', 'well', 'it', 'that',
    'a good job', 'his best', 'great', 'too much',
    'better', 'not want to', 'understand', 'know',
  ],
  'she does': [
    'not know', 'well', 'it', 'that',
    'a good job', 'her best', 'great', 'too much',
    'better', 'not want to', 'understand', 'know',
  ],
  'it does': [
    'not work', 'not hurt', 'not help', 'not matter',
    'hurt', 'help', 'work', 'better',
    'well', 'great', 'too much', 'fine',
  ],
  'that does': [
    'not work', 'not help', 'not matter', 'not hurt',
    'help', 'work', 'better', 'well',
    'great', 'good', 'fine', 'sound good',
  ],
  'this does': [
    'not work', 'not help', 'not fit', 'not hurt',
    'help', 'work', 'better', 'well',
    'great', 'good', 'fine', 'sound good',
  ],
  'i did': [
    'it', 'not know', 'my best', 'not do that',
    'not hear', 'not see', 'okay', 'well',
    'better', 'already', 'that', 'not sleep well',
  ],
  'you did': [
    'great', 'a good job', 'well', 'so much',
    'it', 'that', 'better', 'not tell me',
    'good', 'fine', 'okay', 'enough',
  ],
  'we did': [
    'it', 'great', 'well', 'our best',
    'a good job', 'that', 'better', 'okay',
    'good', 'not know', 'fine', 'enough',
  ],
  'they did': [
    'it', 'great', 'well', 'a good job',
    'not call', 'not come', 'that', 'better',
    'good', 'not tell us', 'fine', 'okay',
  ],
  'he did': [
    'it', 'great', 'well', 'a good job',
    'not call', 'not come', 'that', 'better',
    'good', 'not say', 'fine', 'okay',
  ],
  'she did': [
    'it', 'great', 'well', 'a good job',
    'not call', 'not come', 'that', 'better',
    'good', 'not say', 'fine', 'okay',
  ],
  'it did': [
    'not work', 'not help', 'not hurt', 'not stop',
    'well', 'great', 'better', 'work',
    'help', 'hurt', 'stop', 'fine',
  ],
  'that did': [
    'not work', 'not help', 'not hurt', 'help',
    'work', 'better', 'well', 'great',
    'good', 'fine', 'stop it', 'sound good',
  ],

  // === Common mid-chain bridge rules for smooth 4-5 word flows ===
  'going to': [
    'be okay', 'be', 'be fine', 'be good', 'be great',
    'be better', 'work', 'help', 'call',
    'check on', 'go home', 'rest', 'sleep',
    'eat', 'wait', 'watch', 'be back',
  ],
  'going': [
    'to', 'home', 'now', 'soon',
    'well', 'okay', 'great', 'good',
    'today', 'tonight', 'tomorrow', 'later',
  ],
  'you going': [
    'now', 'today', 'tonight', 'tomorrow',
    'home', 'soon', 'to be', 'to leave',
    'to stay', 'to eat', 'later', 'back',
  ],
  'how is that going': [
    'today', 'so far', 'for you', 'now',
    'right now', 'okay', 'well', 'good',
    'better', 'any news', 'yet', 'please',
  ],
  'where is that going': [
    'now', 'next', 'today', 'tonight',
    'to be', 'from here', 'when done', 'later',
    'soon', 'home', 'back', 'please',
  ],
  'the best': [
    'thank you', 'I love you', 'ever', 'always',
    'at this', 'nurse', 'doctor', 'family',
    'friend', 'so much', 'right now', 'today',
  ],
  'waiting': [
    'for the doctor', 'for the nurse', 'for', 'for you',
    'for results', 'for dinner', 'for medicine', 'here',
    'long', 'patiently', 'now', 'still',
  ],
  'coming': [
    'back', 'soon', 'here', 'now',
    'today', 'tonight', 'tomorrow', 'later',
    'in a minute', 'over', 'home', 'right now',
  ],
  'coming back': [
    'soon', 'today', 'tonight', 'tomorrow',
    'later', 'in a minute', 'right now', 'now',
    'with help', 'with water', 'with medicine', 'please',
  ],
  'go home': [
    'from here', 'soon', 'today', 'tonight',
    'tomorrow', 'now', 'please', 'later',
    'with you', 'this week', 'when ready', 'right now',
  ],
  'to be': [
    'okay', 'fine', 'good', 'better',
    'honest', 'careful', 'ready', 'home',
    'here', 'back', 'done', 'comfortable',
  ],
  'be': [
    'okay', 'fine', 'good', 'better',
    'ready', 'careful', 'back', 'here',
    'home', 'done', 'comfortable', 'patient',
  ],
  'sit up': [
    'please', 'slowly', 'higher', 'a little',
    'right now', 'now', 'to eat', 'to drink',
    'to watch TV', 'in bed', 'with help', 'thank you',
  ],

  // === Object-Position Pronoun Follow-ups (never match 1-word subject rules) ===
  'tell you': [
    'something', 'I love you', 'thank you', 'that',
    'about', 'what happened', 'later', 'right now',
    'now', 'the news', 'to call', 'how I feel',
  ],
  'call you': [
    'later', 'tonight', 'tomorrow', 'back',
    'soon', 'now', 'right now', 'when ready',
    'please', 'today', 'in a minute', 'after',
  ],
  'help you': [
    'please', 'with that', 'now', 'right now',
    'later', 'today', 'tonight', 'get it',
    'find it', 'understand', 'call', 'thank you',
  ],
  'see you': [
    'soon', 'later', 'tonight', 'tomorrow',
    'today', 'again', 'right now', 'there',
    'in a minute', 'this week', 'next time', 'now',
  ],
  'ask you': [
    'something', 'a question', 'about', 'for help',
    'later', 'right now', 'now', 'please',
    'to call', 'to check on', 'to wait', 'today',
  ],
  'love you': [
    'so much', 'too', 'always', 'forever',
    'more', 'thank you', 'goodnight', 'today',
    'tonight', 'now', 'very much', 'please',
  ],
  'miss you': [
    'so much', 'too', 'already', 'always',
    'every day', 'today', 'tonight', 'now',
    'come visit', 'call me', 'please', 'thank you',
  ],
  'with you': [
    'now', 'right now', 'later', 'today',
    'tonight', 'tomorrow', 'always', 'please',
    'all day', 'soon', 'here', 'thank you',
  ],
  'for you': [
    'now', 'right now', 'later', 'today',
    'tonight', 'tomorrow', 'always', 'please',
    'thank you', 'so much', 'here', 'soon',
  ],
  'to you': [
    'now', 'right now', 'later', 'today',
    'tonight', 'soon', 'tomorrow', 'about',
    'please', 'thank you', 'when I can', 'again',
  ],
  'need you': [
    'here', 'now', 'right now', 'to help',
    'to stay', 'to call', 'with me', 'please',
    'today', 'tonight', 'soon', 'to listen',
  ],
  'want you': [
    'here', 'to stay', 'to know', 'to call',
    'with me', 'now', 'right now', 'please',
    'today', 'tonight', 'to help', 'to check on',
  ],
  'help me': [
    'sit up', 'lie down', 'please', 'right now',
    'now', 'up', 'with this', 'get water',
    'get the nurse', 'find my phone', 'fix my pillow', 'call',
    'get', 'find', 'with', 'go',
  ],
  'can you help me': [
    'sit up', 'lie down', 'please', 'right now',
    'up', 'get water', 'fix my pillow', 'find my phone',
    'get the nurse', 'with this', 'now', 'call',
  ],
  'tell me': [
    'what happened', 'when', 'now', 'right now',
    'later', 'the truth', 'more', 'please',
    'again', 'about', 'what he said', 'what she said',
  ],
  'call me': [
    'later', 'tonight', 'tomorrow', 'back',
    'soon', 'now', 'right now', 'please',
    'today', 'when you can', 'if needed', 'again',
  ],
  'see me': [
    'soon', 'later', 'today', 'tonight',
    'tomorrow', 'now', 'right now', 'please',
    'again', 'in a minute', 'when you can', 'here',
  ],
  'ask me': [
    'later', 'now', 'right now', 'about',
    'again', 'tomorrow', 'today', 'please',
    'anything', 'when ready', 'tonight', 'thank you',
  ],
  'with me': [
    'now', 'right now', 'please', 'today',
    'tonight', 'tomorrow', 'later', 'here',
    'a minute', 'always', 'soon', 'thank you',
  ],
  'for me': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'tomorrow', 'thank you',
    'so much', 'again', 'if you can', 'soon',
  ],
  'to me': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'about', 'slowly',
    'clearly', 'again', 'soon', 'thank you',
  ],
  'help him': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'with that', 'call him',
    'check on him', 'find it', 'get water', 'thank you',
  ],
  'help her': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'with that', 'call her',
    'check on her', 'find it', 'get water', 'thank you',
  ],
  'help them': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'with that', 'call them',
    'check on them', 'find it', 'get ready', 'thank you',
  ],
  'help us': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'with this', 'get the nurse',
    'figure it out', 'get home', 'find it', 'thank you',
  ],
  'tell them': [
    'hi', 'I love them', 'thank you', 'to call me',
    'now', 'right now', 'later', 'today',
    'tonight', 'please', 'I miss them', 'the news',
  ],
  'tell us': [
    'now', 'right now', 'later', 'today',
    'tonight', 'the truth', 'more', 'please',
    'what happened', 'when', 'about', 'soon',
  ],
  'tell everyone': [
    'hi', 'I love them', 'thank you', 'now',
    'right now', 'later', 'today', 'tonight',
    'please', 'the news', 'to call me', 'I am okay',
  ],
  'ask him': [
    'about', 'to call me', 'please', 'now',
    'right now', 'later', 'today', 'tonight',
    'when', 'if he can', 'for help', 'thank you',
  ],
  'ask her': [
    'about', 'to call me', 'please', 'now',
    'right now', 'later', 'today', 'tonight',
    'when', 'if she can', 'for help', 'thank you',
  ],
  'ask them': [
    'about', 'to call me', 'please', 'now',
    'right now', 'later', 'today', 'tonight',
    'when', 'if they can', 'for help', 'thank you',
  ],
  'ask us': [
    'later', 'now', 'right now', 'about',
    'again', 'tomorrow', 'today', 'please',
    'anything', 'when ready', 'tonight', 'thank you',
  ],
  'ask everyone': [
    'about', 'please', 'now', 'right now',
    'later', 'today', 'tonight', 'for help',
    'to call me', 'when ready', 'if they can', 'thank you',
  ],
  'call him': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'back', 'check on him',
    'tell him hi', 'ask him', 'soon', 'thank you',
  ],
  'call them': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'back', 'check on them',
    'tell them hi', 'ask them', 'soon', 'thank you',
  ],
  'call us': [
    'later', 'tonight', 'tomorrow', 'back',
    'soon', 'now', 'right now', 'please',
    'today', 'when you can', 'if needed', 'again',
  ],
  'see him': [
    'soon', 'later', 'today', 'tonight',
    'tomorrow', 'now', 'right now', 'please',
    'again', 'when I can', 'here', 'thank you',
  ],
  'see her': [
    'soon', 'later', 'today', 'tonight',
    'tomorrow', 'now', 'right now', 'please',
    'again', 'when I can', 'here', 'thank you',
  ],
  'see them': [
    'soon', 'later', 'today', 'tonight',
    'tomorrow', 'now', 'right now', 'please',
    'again', 'when I can', 'here', 'thank you',
  ],
  'see us': [
    'soon', 'later', 'today', 'tonight',
    'tomorrow', 'now', 'right now', 'please',
    'again', 'when you can', 'here', 'thank you',
  ],
  'thank him': [
    'for me', 'please', 'so much', 'later',
    'today', 'tonight', 'now', 'for helping',
    'for calling', 'for coming', 'again', 'always',
  ],
  'thank her': [
    'for me', 'please', 'so much', 'later',
    'today', 'tonight', 'now', 'for helping',
    'for calling', 'for coming', 'again', 'always',
  ],
  'thank them': [
    'for me', 'please', 'so much', 'later',
    'today', 'tonight', 'now', 'for helping',
    'for calling', 'for coming', 'again', 'always',
  ],
  'with him': [
    'now', 'right now', 'later', 'today',
    'tonight', 'tomorrow', 'please', 'soon',
    'here', 'all day', 'always', 'thank you',
  ],
  'with her': [
    'now', 'right now', 'later', 'today',
    'tonight', 'tomorrow', 'please', 'soon',
    'here', 'all day', 'always', 'thank you',
  ],
  'with them': [
    'now', 'right now', 'later', 'today',
    'tonight', 'tomorrow', 'please', 'soon',
    'here', 'all day', 'always', 'thank you',
  ],
  'with us': [
    'now', 'right now', 'later', 'today',
    'tonight', 'tomorrow', 'please', 'soon',
    'here', 'all day', 'always', 'thank you',
  ],
  'for him': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'tomorrow', 'soon',
    'here', 'thank you', 'so much', 'always',
  ],
  'for her': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'tomorrow', 'soon',
    'here', 'thank you', 'so much', 'always',
  ],
  'for them': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'tomorrow', 'soon',
    'here', 'thank you', 'so much', 'always',
  ],
  'for us': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'tomorrow', 'soon',
    'here', 'thank you', 'so much', 'always',
  ],
  'to him': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'tomorrow', 'soon',
    'about', 'again', 'when I can', 'thank you',
  ],
  'to her': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'tomorrow', 'soon',
    'about', 'again', 'when I can', 'thank you',
  ],
  'to them': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'tomorrow', 'soon',
    'about', 'again', 'when I can', 'thank you',
  ],
  'to us': [
    'please', 'now', 'right now', 'later',
    'today', 'tonight', 'tomorrow', 'soon',
    'about', 'again', 'when you can', 'thank you',
  ],

  // === WH + be + pronoun/demonstrative disambiguation ===
  'what are you': [
    'doing', 'watching', 'saying', 'eating',
    'reading', 'looking for', 'waiting for', 'talking about',
    'thinking', 'making', 'bringing', 'planning',
  ],
  'what are we': [
    'doing', 'watching', 'eating', 'waiting for',
    'having', 'talking about', 'getting', 'going to do',
    'supposed to do', 'listening to', 'planning', 'playing',
  ],
  'what are they': [
    'doing', 'saying', 'watching', 'waiting for',
    'bringing', 'giving me', 'planning', 'looking for',
    'checking', 'fixing', 'testing', 'asking',
  ],
  'where are you': [
    'going', 'now', 'staying', 'calling from',
    'right now', 'headed', 'sitting', 'waiting',
    'at', 'coming from', 'today', 'tonight',
  ],
  'where are we': [
    'going', 'now', 'staying', 'headed',
    'sitting', 'waiting', 'at', 'eating',
    'watching', 'meeting', 'right now', 'today',
  ],
  'where are they': [
    'going', 'now', 'right now', 'staying',
    'coming from', 'waiting', 'at', 'calling from',
    'headed', 'today', 'tonight', 'putting it',
  ],
  'why are you': [
    'leaving', 'waiting', 'calling', 'asking',
    'here', 'sad', 'mad', 'worried',
    'late', 'quiet', 'laughing', 'crying',
  ],
  'how are you': [
    'doing', 'feeling', 'today', 'tonight',
    'holding up', 'now', 'right now', 'this morning',
    'sleeping', 'managing', 'getting home', 'getting along',
  ],
  'what is that': [
    'noise', 'sound', 'for', 'called',
    'on TV', 'medicine', 'test', 'smell',
    'alarm', 'light', 'number', 'beeping',
  ],
  'what is this': [
    'for', 'called', 'medicine', 'pill',
    'test', 'noise', 'sound', 'alarm',
    'on TV', 'number', 'pain', 'smell',
  ],
  'what is it': [
    'for', 'called', 'about', 'like',
    'time for', 'doing', 'saying', 'showing',
    'supposed to do', 'now', 'please', 'today',
  ],
  'who is that': [
    'calling', 'here', 'coming', 'talking',
    'at the door', 'on the phone', 'on TV', 'with you',
    'nurse', 'doctor', 'visitor', 'please',
  ],
  'who is this': [
    'calling', 'for', 'from', 'talking',
    'on the phone', 'at the door', 'here', 'with you',
    'nurse', 'doctor', 'please', 'now',
  ],
  'where is that': [
    'coming from', 'going', 'at', 'now',
    'nurse', 'doctor', 'blanket', 'remote',
    'phone', 'noise', 'beeping', 'please',
  ],
  'where is it': [
    'at', 'now', 'coming from', 'going',
    'located', 'kept', 'today', 'right now',
    'please', 'again', 'tonight', 'tomorrow',
  ],
  'how is that': [
    'going', 'working', 'looking', 'sounding',
    'feeling', 'helping', 'possible', 'done',
    'today', 'now', 'right now', 'please',
  ],
  'how is it': [
    'going', 'working', 'looking', 'sounding',
    'feeling', 'helping', 'tasting', 'weather outside',
    'today', 'now', 'right now', 'please',
  ],
  'why is that': [
    'beeping', 'happening', 'taking so long', 'off',
    'on', 'loud', 'bright', 'cold',
    'hot', 'hurting', 'locked', 'late',
  ],
  'when is that': [
    'happening', 'starting', 'ending', 'ready',
    'due', 'on', 'coming', 'over',
    'scheduled', 'today', 'tonight', 'tomorrow',
  ],
  'what time is it': [
    'right now', 'now', 'already', 'please',
    'thank you', 'for medicine', 'for dinner', 'for lunch',
    'for therapy', 'there', 'in the morning', 'yet',
  ],

  // === Additional mid-chain verb, noun & clause continuations ===
  'help': [
    'me', 'him', 'her', 'them',
    'us', 'you', 'please', 'right now',
    'sit up', 'get up', 'the nurse', 'with this',
  ],
  'love': [
    'you', 'him', 'her', 'them',
    'Dad', 'Mom', 'my family', 'that',
    'it', 'this', 'basketball', 'music',
  ],
  'miss': [
    'you', 'him', 'her', 'them',
    'Dad', 'Mom', 'home', 'my family',
    'my bed', 'everyone', 'that', 'you all',
  ],
  'love him': [
    'so much', 'always', 'too', 'tell him',
    'forever', 'today', 'tonight', 'please',
    'thank you', 'very much', 'more', 'already',
  ],
  'love her': [
    'so much', 'always', 'too', 'tell her',
    'forever', 'today', 'tonight', 'please',
    'thank you', 'very much', 'more', 'already',
  ],
  'love them': [
    'so much', 'always', 'too', 'tell them',
    'forever', 'today', 'tonight', 'please',
    'thank you', 'very much', 'more', 'all',
  ],
  'miss him': [
    'so much', 'too', 'already', 'every day',
    'today', 'tonight', 'always', 'tell him',
    'please', 'very much', 'now', 'call him',
  ],
  'miss her': [
    'so much', 'too', 'already', 'every day',
    'today', 'tonight', 'always', 'tell her',
    'please', 'very much', 'now', 'call her',
  ],
  'miss them': [
    'so much', 'too', 'already', 'every day',
    'today', 'tonight', 'always', 'tell them',
    'please', 'very much', 'now', 'all',
  ],
  'watch tv': [
    'basketball', 'the game', 'the news', 'a movie',
    'together', 'please', 'now', 'later',
    'tonight', 'volume up', 'volume down', 'change channel',
  ],
  'called': [
    'me', 'earlier', 'today', 'back',
    'just now', 'last night', 'Mom', 'Dad',
    'the nurse', 'the doctor', 'about', 'to check on',
  ],
  'the doctor called': [
    'me', 'earlier', 'today', 'back',
    'just now', 'last night', 'with news', 'about results',
    'about medicine', 'to check on', 'Mom', 'Dad',
  ],
  'said': [
    'yes', 'no', 'okay', 'maybe',
    'to wait', 'to call', 'later', 'soon',
    'thank you', 'hello', 'I can go home', 'she is coming',
  ],
  "don't know": [
    'yet', 'when', 'why', 'what happened',
    'where', 'who', 'how', 'right now',
    'sorry', 'ask the nurse', 'ask the doctor', 'maybe',
  ],
  "don't worry": [
    'about it', 'about me', 'I am okay', 'it is fine',
    'please', 'we got this', 'tomorrow', 'later',
    'thank you', 'I love you', 'it will be okay', 'now',
  ],
  'my phone': [
    'is dead', 'is missing', 'is ringing', 'please',
    'bring it', 'charge it', 'where is it', 'on the table',
    'needs charging', 'is loud', 'is quiet', 'thank you',
  ],
  'my glasses': [
    'are missing', 'please', 'bring them', 'where are they',
    'on the table', 'need cleaning', 'are broken', 'in my bag',
    'right here', 'thank you', 'now', 'help me',
  ],
  'my pillow': [
    'please', 'fix it', 'is flat', 'is hot',
    'is uncomfortable', 'fell down', 'needs adjusting', 'bring another',
    'higher', 'lower', 'thank you', 'right now',
  ],
  'higher': [
    'please', 'a little', 'a little more', 'all the way',
    'slowly', 'now', 'right now', 'thank you',
    'good', 'not too much', 'that is better', 'okay',
  ],
  'a question': [
    'about', 'for the doctor', 'for the nurse', 'for you',
    'about medicine', 'about going home', 'about pain', 'please',
    'when you can', 'now', 'right now', 'thank you',
  ],
  'come by': [
    'today', 'tonight', 'tomorrow', 'later',
    'soon', 'this morning', 'this afternoon', 'yet',
    'already', 'again', 'please', 'to check on',
  ],
  'say anything': [
    'about', 'yet', 'today', 'to you',
    'about going home', 'about results', 'about pain', 'about medicine',
    'else', 'new', 'good', 'bad',
  ],
};

for (const personName of DEFAULT_PEOPLE) {
  const pk = personName.toLowerCase();
  if (!PREDICTION_RULES[pk]) {
    PREDICTION_RULES[pk] = [...DEFAULT_PERSON_FOLLOW_UPS];
  }
  if (!PREDICTION_RULES[`tell ${pk}`]) {
    PREDICTION_RULES[`tell ${pk}`] = [
      'I', 'hi', 'thank you', 'I love them',
      'please call', 'to call me', 'to come', 'tonight',
      'today', 'I miss them', 'I am okay', 'the news',
    ];
  }
  if (!PREDICTION_RULES[`call ${pk}`]) {
    PREDICTION_RULES[`call ${pk}`] = [
      'tonight', 'today', 'please', 'right now',
      'now', 'later', 'soon', 'tomorrow',
      'back', 'for me', 'when you can', 'thank you',
    ];
  }
  if (!PREDICTION_RULES[`check on ${pk}`]) {
    PREDICTION_RULES[`check on ${pk}`] = [
      'tonight', 'today', 'please', 'right now',
      'now', 'later', 'soon', 'tomorrow',
      'for me', 'and call me', 'when you can', 'thank you',
    ];
  }
  if (!PREDICTION_RULES[`ask ${pk}`]) {
    PREDICTION_RULES[`ask ${pk}`] = [
      'about', 'to call me', 'tonight', 'today',
      'please', 'right now', 'now', 'later',
      'when you can', 'for help', 'to come', 'thank you',
    ];
  }
}

// === Deep possessive, family, and auxiliary question chains (3-5 words) ===
const HOW_IS_CORE_LEADS = ['your', 'my', 'the', 'it', 'he', 'she', 'that'];
const IS_CORE_LEADS = ['it', 'your', 'my', 'the', 'he', 'she', 'there'];
const HOW_IS_PERSON_FOLLOW_UPS = [
  'doing', 'feeling', 'today', 'tonight',
  'okay', 'holding up', 'better', 'good',
  'sleeping', 'at home', 'at work', 'getting along',
];
const IS_PERSON_FOLLOW_UPS = [
  'coming', 'here', 'okay', 'ready',
  'on the way', 'home', 'awake', 'sleeping',
  'better', 'late', 'busy', 'tired',
];
const POSSESSIVE_DETERMINERS = new Set(['my', 'your', 'our', 'his', 'her', 'their']);

function addRuleIfMissing(key, list) {
  if (!PREDICTION_RULES[key]) {
    PREDICTION_RULES[key] = list;
  }
}

// 'Are' possessive/family/existential & 'Are you' deep chains
addRuleIfMissing('are my', [
  'glasses', 'shoes', 'things', 'clothes',
  'pills', 'results', 'kids', 'family',
  'meds', 'vitals', 'papers', 'keys',
  'bags', 'hands', 'feet', 'numbers',
]);
for (const noun of ['glasses', 'shoes', 'things', 'clothes', 'pills', 'meds', 'papers', 'keys', 'bags']) {
  addRuleIfMissing(`are my ${noun}`, [
    'here', 'ready', 'okay', 'at home',
    'coming', 'in my bag', 'on the table', 'missing',
    'clean', 'done', 'back', 'safe',
  ]);
}
for (const noun of ['results', 'vitals', 'numbers']) {
  addRuleIfMissing(`are my ${noun}`, [
    'ready', 'here', 'okay', 'back',
    'good', 'coming', 'at home', 'normal',
    'fine', 'done', 'in yet', 'better',
  ]);
}
for (const noun of ['kids', 'family']) {
  addRuleIfMissing(`are my ${noun}`, [
    'okay', 'here', 'coming', 'at home',
    'ready', 'safe', 'on the way', 'doing okay',
    'calling', 'waiting', 'outside', 'awake',
  ]);
}
for (const noun of ['hands', 'feet']) {
  addRuleIfMissing(`are my ${noun}`, [
    'cold', 'warm', 'swollen', 'okay',
    'here', 'better', 'numb', 'red',
    'hurting', 'dry', 'clean', 'ready',
  ]);
}
addRuleIfMissing('are my glasses here', [
  'yet', 'today', 'now', 'please',
  'by my bed', 'on the table', 'in my bag', 'with you',
  'somewhere', 'or missing', 'right now', 'still',
]);

addRuleIfMissing('are your', [
  'kids', 'parents', 'hands', 'family',
  'feet', 'things', 'keys', 'bags',
  'shoes', 'glasses', 'clothes', 'friends',
  'plans', 'vitals', 'meds', 'days',
]);
for (const noun of ['kids', 'parents', 'family', 'friends']) {
  addRuleIfMissing(`are your ${noun}`, [
    'okay', 'here', 'coming', 'at home',
    'safe', 'doing okay', 'on the way', 'well',
    'calling', 'waiting', 'ready', 'happy',
  ]);
}
for (const noun of ['hands', 'feet']) {
  addRuleIfMissing(`are your ${noun}`, [
    'cold', 'warm', 'okay', 'here',
    'coming', 'clean', 'dry', 'tired',
    'hurting', 'better', 'swollen', 'ready',
  ]);
}
for (const noun of ['things', 'keys', 'bags', 'shoes', 'glasses', 'clothes', 'meds']) {
  addRuleIfMissing(`are your ${noun}`, [
    'here', 'ready', 'okay', 'at home',
    'coming', 'packed', 'safe', 'in the car',
    'clean', 'missing', 'done', 'good',
  ]);
}

addRuleIfMissing('are our', [
  'kids', 'things', 'bags', 'plans',
  'results', 'pills', 'meds', 'friends',
  'guests', 'visitors', 'chairs', 'beds',
  'rooms', 'bills', 'papers', 'keys',
]);
addRuleIfMissing('are the', [
  'results', 'doctors', 'nurses', 'kids',
  'visitors', 'pills', 'meds', 'glasses',
  'shoes', 'things', 'clothes', 'bills',
  'lights', 'sheets', 'doors', 'meals',
]);
addRuleIfMissing('are there', [
  'visitors', 'messages', 'questions', 'results',
  'updates', 'pills', 'blankets', 'pillows',
  'doctors', 'nurses', 'calls', 'chairs',
  'towels', 'problems', 'options', 'tests',
]);
addRuleIfMissing('are you doing', [
  'okay', 'better', 'well', 'good',
  'today', 'tonight', 'alright', 'fine',
  'tomorrow', 'this morning', 'right now', 'anything',
]);
addRuleIfMissing('are you feeling', [
  'okay', 'better', 'good', 'tired',
  'sick', 'well', 'alright', 'fine',
  'cold', 'hot', 'hungry', 'today',
]);
addRuleIfMissing('are you coming', [
  'back', 'today', 'tonight', 'tomorrow',
  'soon', 'now', 'here', 'home',
  'over', 'this morning', 'this afternoon', 'later',
]);
addRuleIfMissing('are you coming back', [
  'tomorrow', 'tonight', 'today', 'soon',
  'later', 'this evening', 'this afternoon', 'in a minute',
  'before dinner', 'after work', 'please', 'right away',
]);
addRuleIfMissing('are you staying', [
  'tonight', 'today', 'here', 'with me',
  'all night', 'longer', 'over', 'for dinner',
  'until tomorrow', 'tomorrow', 'late', 'awhile',
]);
addRuleIfMissing('are you leaving', [
  'now', 'soon', 'today', 'tonight',
  'tomorrow', 'already', 'early', 'for work',
  'for home', 'before dinner', 'in a minute', 'right now',
]);
addRuleIfMissing('are you ready', [
  'to go', 'now', 'for dinner', 'for lunch',
  'yet', 'to leave', 'to eat', 'to sleep',
  'to watch', 'to call', 'today', 'tonight',
]);
addRuleIfMissing('are you okay', [
  'today', 'tonight', 'now', 'right now',
  'there', 'honey', 'with that', 'to stay',
  'to drive', 'to wait', 'sleeping', 'eating',
]);
addRuleIfMissing('are you tired', [
  'today', 'tonight', 'now', 'already',
  'honey', 'from work', 'from driving', 'from waiting',
  'right now', 'too', 'yet', 'this morning',
]);
addRuleIfMissing('are you hungry', [
  'now', 'yet', 'today', 'tonight',
  'right now', 'for dinner', 'for lunch', 'for breakfast',
  'too', 'at all', 'a little', 'already',
]);
addRuleIfMissing('are you holding up', [
  'okay', 'today', 'tonight', 'now',
  'this week', 'lately', 'so far', 'well',
  'there', 'at home', 'better', 'alright',
]);
addRuleIfMissing('are you sleeping', [
  'okay', 'well', 'at night', 'tonight',
  'today', 'lately', 'better', 'now',
  'at home', 'right now', 'there', 'still',
]);

// 'How is' deep possessive/family/body/day chains
addRuleIfMissing('how is your', [
  'dad', 'mom', 'wife', 'husband',
  'family', 'day', 'week', 'back',
  'head', 'leg', 'job', 'brother',
  'sister', 'son', 'daughter', 'house',
]);
for (const noun of ['dad', 'mom', 'wife', 'husband', 'family', 'brother', 'sister', 'son', 'daughter']) {
  addRuleIfMissing(`how is your ${noun}`, [
    'doing', 'feeling', 'going', 'today',
    'okay', 'holding up', 'better', 'good',
    'sleeping', 'tonight', 'this week', 'at home',
  ]);
  addRuleIfMissing(`how is your ${noun} doing`, [
    'today', 'tonight', 'now', 'lately',
    'this week', 'this morning', 'so far', 'at home',
    'these days', 'still', 'right now', 'after surgery',
  ]);
}
for (const noun of ['day', 'week', 'job', 'house']) {
  addRuleIfMissing(`how is your ${noun}`, [
    'going', 'doing', 'feeling', 'today',
    'okay', 'good', 'busy', 'better',
    'tonight', 'so far', 'this week', 'hard',
  ]);
  addRuleIfMissing(`how is your ${noun} going`, [
    'today', 'tonight', 'so far', 'this week',
    'now', 'lately', 'okay', 'well',
    'at work', 'at home', 'right now', 'still',
  ]);
}
for (const noun of ['back', 'head', 'leg']) {
  addRuleIfMissing(`how is your ${noun}`, [
    'feeling', 'doing', 'going', 'today',
    'better', 'okay', 'hurting', 'healing',
    'sore', 'tonight', 'stiff', 'good',
  ]);
  addRuleIfMissing(`how is your ${noun} feeling`, [
    'today', 'tonight', 'now', 'this morning',
    'lately', 'this week', 'better', 'okay',
    'right now', 'still', 'so far', 'after therapy',
  ]);
}
addRuleIfMissing('how is my', [
  'leg', 'back', 'head', 'heart',
  'stomach', 'arm', 'chest', 'dad',
  'mom', 'family', 'medicine', 'blood pressure',
  'fever', 'pain', 'test', 'chart',
]);
for (const noun of ['dad', 'mom', 'family']) {
  addRuleIfMissing(`how is my ${noun}`, [
    'doing', 'feeling', 'today', 'tonight',
    'okay', 'holding up', 'better', 'good',
    'sleeping', 'at home', 'this week', 'now',
  ]);
}
for (const noun of ['leg', 'back', 'head', 'heart', 'stomach', 'arm', 'chest', 'pain']) {
  addRuleIfMissing(`how is my ${noun}`, [
    'feeling', 'doing', 'today', 'better',
    'okay', 'hurting', 'tonight', 'now',
    'still', 'worse', 'healing', 'right now',
  ]);
}
addRuleIfMissing('how is my medicine', [
  'working', 'helping', 'doing', 'today',
  'ready', 'okay', 'coming', 'tonight',
  'now', 'better', 'so far', 'almost done',
]);
addRuleIfMissing('how is my blood pressure', [
  'today', 'now', 'doing', 'looking',
  'okay', 'good', 'high', 'low',
  'better', 'tonight', 'this morning', 'right now',
]);
addRuleIfMissing('how is my fever', [
  'today', 'now', 'doing', 'better',
  'down', 'gone', 'okay', 'tonight',
  'breaking', 'this morning', 'right now', 'still high',
]);
addRuleIfMissing('how is my test', [
  'looking', 'going', 'today', 'back',
  'okay', 'good', 'ready', 'done',
  'now', 'tonight', 'so far', 'coming along',
]);
addRuleIfMissing('how is my chart', [
  'looking', 'today', 'okay', 'good',
  'updated', 'ready', 'better', 'now',
  'tonight', 'so far', 'this morning', 'right now',
]);
addRuleIfMissing('how is the', [
  'weather', 'game', 'food', 'doctor',
  'nurse', 'traffic', 'baby', 'dog',
  'house', 'line', 'coffee', 'soup',
  'test', 'pain', 'swelling', 'therapy',
]);
addRuleIfMissing('how is the weather', [
  'today', 'outside', 'tonight', 'now',
  'tomorrow', 'looking', 'good', 'bad',
  'cold', 'hot', 'rainy', 'nice',
]);
addRuleIfMissing('how is the game', [
  'going', 'looking', 'today', 'tonight',
  'now', 'so far', 'close', 'good',
  'over', 'almost over', 'still close', 'going today',
]);
addRuleIfMissing('how is the food', [
  'today', 'tasting', 'here', 'good',
  'okay', 'hot', 'cold', 'tonight',
  'now', 'so far', 'looking', 'ready',
]);
for (const noun of ['doctor', 'nurse']) {
  addRuleIfMissing(`how is the ${noun}`, [
    'doing', 'today', 'feeling', 'okay',
    'now', 'tonight', 'here', 'busy',
    'good', 'better', 'this week', 'lately',
  ]);
}
addRuleIfMissing('how is the traffic', [
  'today', 'now', 'outside', 'looking',
  'bad', 'good', 'heavy', 'light',
  'tonight', 'this morning', 'so far', 'on the way',
]);
addRuleIfMissing('how is the baby', [
  'doing', 'sleeping', 'today', 'feeling',
  'eating', 'okay', 'tonight', 'growing',
  'good', 'now', 'this week', 'at home',
]);
addRuleIfMissing('how is the dog', [
  'doing', 'today', 'eating', 'feeling',
  'okay', 'tonight', 'at home', 'good',
  'now', 'this week', 'sleeping', 'missing me',
]);
addRuleIfMissing('how is the house', [
  'looking', 'doing', 'holding up', 'today',
  'okay', 'clean', 'warm', 'cold',
  'good', 'tonight', 'now', 'this week',
]);
addRuleIfMissing('how is the line', [
  'today', 'now', 'moving', 'long',
  'short', 'bad', 'okay', 'good',
  'looking', 'tonight', 'so far', 'outside',
]);
addRuleIfMissing('how is the coffee', [
  'tasting', 'today', 'hot', 'cold',
  'good', 'okay', 'strong', 'ready',
  'now', 'tonight', 'this morning', 'fresh',
]);
addRuleIfMissing('how is the soup', [
  'tasting', 'today', 'hot', 'cold',
  'good', 'okay', 'warm', 'ready',
  'now', 'tonight', 'fresh', 'nice',
]);
addRuleIfMissing('how is the test', [
  'going', 'looking', 'today', 'back',
  'okay', 'good', 'ready', 'done',
  'now', 'tonight', 'so far', 'this morning',
]);
addRuleIfMissing('how is the pain', [
  'today', 'now', 'feeling', 'better',
  'worse', 'tonight', 'right now', 'still bad',
  'in my head', 'in my back', 'in my leg', 'so far',
]);
addRuleIfMissing('how is the swelling', [
  'today', 'now', 'looking', 'better',
  'worse', 'down', 'okay', 'tonight',
  'right now', 'this morning', 'so far', 'still there',
]);
addRuleIfMissing('how is the therapy', [
  'going', 'today', 'helping', 'feeling',
  'hard', 'okay', 'good', 'tonight',
  'now', 'so far', 'this week', 'better',
]);
addRuleIfMissing('how is he', [...HOW_IS_PERSON_FOLLOW_UPS]);
addRuleIfMissing('how is she', [...HOW_IS_PERSON_FOLLOW_UPS]);

// 'How are' deep chains
addRuleIfMissing('how are you doing', [
  'today', 'tonight', 'now', 'this morning',
  'this week', 'right now', 'lately', 'so far',
  'after yesterday', 'at home', 'at work', 'still',
]);
addRuleIfMissing('how are you feeling', [
  'today', 'tonight', 'now', 'this morning',
  'this week', 'right now', 'lately', 'better',
  'okay', 'tired', 'still', 'so far',
]);
addRuleIfMissing('how are you holding up', [
  'today', 'tonight', 'now', 'this week',
  'lately', 'so far', 'there', 'at home',
  'with everything', 'right now', 'okay', 'honey',
]);
addRuleIfMissing('how are you sleeping', [
  'lately', 'at night', 'tonight', 'today',
  'these days', 'now', 'this week', 'okay',
  'better', 'well', 'there', 'at home',
]);
addRuleIfMissing('how are your', [
  'kids', 'parents', 'family', 'hands',
  'feet', 'friends', 'plans', 'days',
  'nights', 'knees', 'eyes', 'ears',
  'things', 'dogs', 'brothers', 'sisters',
]);
for (const noun of ['kids', 'parents', 'family', 'friends', 'brothers', 'sisters']) {
  addRuleIfMissing(`how are your ${noun}`, [
    'doing', 'today', 'feeling', 'okay',
    'tonight', 'holding up', 'sleeping', 'getting along',
    'at home', 'this week', 'lately', 'doing today',
  ]);
  addRuleIfMissing(`how are your ${noun} doing`, [
    'today', 'tonight', 'lately', 'this week',
    'now', 'at home', 'so far', 'these days',
    'this morning', 'still', 'at school', 'at work',
  ]);
}
addRuleIfMissing('how are my', [
  'vitals', 'results', 'numbers', 'labs',
  'kids', 'hands', 'feet', 'legs',
  'tests', 'scans', 'meds', 'lungs',
]);
addRuleIfMissing('how are our', [
  'kids', 'plans', 'results', 'bills',
  'numbers', 'friends', 'dogs', 'neighbors',
  'seats', 'bags', 'things', 'meals',
]);
addRuleIfMissing('how are the', [
  'kids', 'results', 'vitals', 'labs',
  'doctors', 'nurses', 'dogs', 'roads',
  'bills', 'tests', 'grandkids', 'numbers',
]);

// 'How did' and 'How long' deep chains
addRuleIfMissing('how did', [
  'you', 'it', 'the', 'he',
  'she', 'they', 'Dad', 'Mom',
  'we', 'that', 'therapy', 'surgery',
  'you sleep', 'it go', 'they do', 'you feel',
]);
addRuleIfMissing('how did you', [
  'sleep', 'go', 'do', 'feel',
  'get here', 'know', 'hear', 'find it',
  'manage', 'get home', 'like it', 'handle it',
]);
addRuleIfMissing('how did it', [
  'go', 'do', 'feel', 'turn out',
  'work', 'look', 'taste', 'sound',
  'happen', 'help', 'end', 'go today',
]);
addRuleIfMissing('how did the', [
  'test', 'game', 'doctor', 'nurse',
  'visit', 'appointment', 'trip', 'meeting',
  'surgery', 'scan', 'call', 'sleep',
]);
for (const noun of ['test', 'game', 'doctor', 'nurse', 'visit', 'appointment', 'trip', 'meeting', 'surgery', 'scan', 'call', 'sleep']) {
  addRuleIfMissing(`how did the ${noun}`, [
    'go', 'do', 'feel', 'look',
    'turn out', 'work', 'sound', 'help',
    'end', 'today', 'last night', 'yesterday',
  ]);
}
addRuleIfMissing('how did you sleep', [
  'last night', 'tonight', 'today', 'okay',
  'well', 'at all', 'there', 'at home',
  'in that bed', 'this morning', 'lately', 'better',
]);
addRuleIfMissing('how did it go', [
  'today', 'tonight', 'yesterday', 'there',
  'at work', 'at home', 'with the doctor', 'with Dad',
  'with Mom', 'so far', 'this morning', 'okay',
]);
addRuleIfMissing('how long will', [
  'I', 'this', 'the', 'it',
  'we', 'you', 'he', 'she',
  'they', 'the doctor', 'the nurse', 'therapy',
  'medicine', 'dinner', 'that', 'pain',
]);
addRuleIfMissing('how long until', [
  'I', 'this', 'the', 'we',
  'you', 'dinner', 'lunch', 'breakfast',
  'medicine', 'therapy', 'the doctor', 'the nurse',
  'discharge', 'bedtime', 'visiting hours', 'tomorrow',
]);
addRuleIfMissing('how long will i', [
  'stay', 'be here', 'wait', 'need this',
  'have pain', 'sleep', 'wear this', 'take this',
  'be in bed', 'have to wait', 'feel this way', 'go home',
]);
addRuleIfMissing('how long will this', [
  'take', 'last', 'hurt', 'stay on',
  'be here', 'go on', 'help', 'work',
  'keep beeping', 'stay cold', 'stay swollen', 'take to heal',
]);
addRuleIfMissing('how long will the', [
  'doctor', 'nurse', 'test', 'therapy',
  'medicine', 'pain', 'wait', 'scan',
  'game', 'swelling', 'fever', 'surgery',
]);
addRuleIfMissing('how long until i', [
  'go home', 'eat', 'drink', 'sleep',
  'leave', 'get up', 'walk', 'feel better',
  'get medicine', 'see the doctor', 'see Dad', 'see Mom',
]);
addRuleIfMissing('how long until this', [
  'stops', 'works', 'wears off', 'heals',
  'ends', 'starts', 'is over', 'is done',
  'is ready', 'gets better', 'comes off', 'goes away',
]);
addRuleIfMissing('how long until the', [
  'doctor', 'nurse', 'medicine', 'food',
  'dinner', 'lunch', 'test', 'results',
  'therapy', 'game', 'bus', 'ride',
]);

// 'Is your / my / there / it / he / she' deep chains
addRuleIfMissing('is your', [
  'family', 'dad', 'mom', 'wife',
  'husband', 'day', 'back', 'head',
  'leg', 'phone', 'brother', 'sister',
  'son', 'daughter', 'car', 'house',
]);
for (const noun of ['family', 'dad', 'mom', 'wife', 'husband', 'brother', 'sister', 'son', 'daughter']) {
  addRuleIfMissing(`is your ${noun}`, [
    'okay', 'here', 'coming', 'at home',
    'doing okay', 'safe', 'well', 'better',
    'feeling better', 'awake', 'sleeping', 'on the way',
  ]);
}
addRuleIfMissing('is your family okay', [
  'today', 'tonight', 'now', 'at home',
  'after that', 'still', 'this week', 'lately',
  'all right', 'safe', 'there', 'thank goodness',
]);
for (const noun of ['day', 'back', 'head', 'leg', 'phone', 'car', 'house']) {
  addRuleIfMissing(`is your ${noun}`, [
    'okay', 'good', 'better', 'hurting',
    'going well', 'here', 'ready', 'working',
    'fine', 'busy', 'safe', 'done',
  ]);
}
addRuleIfMissing('is my', [
  'phone', 'family', 'medicine', 'doctor',
  'nurse', 'dinner', 'lunch', 'dad',
  'mom', 'bed', 'room', 'water',
  'bag', 'blanket', 'pillow', 'test',
]);
addRuleIfMissing('is my phone', [
  'here', 'charging', 'okay', 'dead',
  'missing', 'on the table', 'in my bag', 'ringing',
  'loud', 'quiet', 'safe', 'with you',
]);
addRuleIfMissing('is my family', [
  'here', 'coming', 'okay', 'on the way',
  'at home', 'outside', 'waiting', 'calling',
  'safe', 'late', 'awake', 'sleeping',
]);
addRuleIfMissing('is my medicine', [
  'ready', 'here', 'coming', 'time',
  'okay', 'due', 'working', 'safe',
  'on the way', 'covered', 'late', 'next',
]);
for (const noun of ['doctor', 'nurse', 'dad', 'mom']) {
  addRuleIfMissing(`is my ${noun}`, [
    'here', 'coming', 'okay', 'on the way',
    'back', 'calling', 'available', 'at home',
    'ready', 'late', 'busy', 'outside',
  ]);
}
for (const noun of ['dinner', 'lunch', 'bed', 'room', 'water', 'bag', 'blanket', 'pillow', 'test']) {
  addRuleIfMissing(`is my ${noun}`, [
    'here', 'ready', 'okay', 'coming',
    'done', 'back', 'cold', 'hot',
    'clean', 'missing', 'on the way', 'safe',
  ]);
}
addRuleIfMissing('is there', [
  'any news', 'a doctor', 'a nurse', 'water',
  'food', 'pain', 'a problem', 'time',
  'ice', 'a call', 'a message', 'a blanket',
  'a pillow', 'anyone here', 'someone here', 'coffee',
]);
addRuleIfMissing('is there any news', [
  'yet', 'today', 'about me', 'from the doctor',
  'from Dad', 'from Mom', 'about going home', 'about results',
  'about dinner', 'tonight', 'now', 'please',
]);
for (const noun of ['a doctor', 'a nurse']) {
  addRuleIfMissing(`is there ${noun}`, [
    'here', 'coming', 'available', 'on shift',
    'nearby', 'coming back', 'today', 'tonight',
    'now', 'yet', 'free', 'outside',
  ]);
}
addRuleIfMissing('is it okay', [
  'if I', 'to eat', 'to drink', 'to sit up',
  'to call', 'now', 'tonight', 'today',
  'tomorrow', 'for me', 'yet', 'please',
]);
addRuleIfMissing('is it time', [
  'yet', 'for medicine', 'for dinner', 'for lunch',
  'for breakfast', 'for therapy', 'to go', 'to sleep',
  'to leave', 'now', 'for my pills', 'to call',
]);
addRuleIfMissing('is he coming', [
  'today', 'tonight', 'tomorrow', 'back',
  'soon', 'now', 'here', 'home',
  'over', 'this morning', 'this afternoon', 'later',
]);
addRuleIfMissing('is she coming', [
  'today', 'tonight', 'tomorrow', 'back',
  'soon', 'now', 'here', 'home',
  'over', 'this morning', 'this afternoon', 'later',
]);

// === Deep Do / Did, We, Let's, Tell, Ask, Give, Bring, Help chains (3-5 words) ===

// 'Do the' / 'Do the <plural noun>'
addRuleIfMissing('do the', [
  'doctors', 'nurses', 'kids', 'results',
  'meds', 'pills', 'tests', 'visitors',
  'lights', 'sheets', 'meals', 'bills',
  'doctors know', 'nurses know', 'kids know', 'results look okay',
]);
for (const noun of ['doctors', 'nurses', 'kids', 'visitors']) {
  addRuleIfMissing(`do the ${noun}`, [
    'know', 'have', 'want', 'need',
    'see', 'hear', 'talk to', 'call',
    'check on', 'sleep', 'come', 'help',
  ]);
}
for (const noun of ['results', 'tests', 'meds', 'pills', 'bills', 'lights', 'sheets', 'meals']) {
  addRuleIfMissing(`do the ${noun}`, [
    'look okay', 'help', 'work', 'need',
    'come', 'hurt', 'matter', 'change',
    'start', 'stop', 'cost much', 'take long',
  ]);
}
for (const noun of ['test', 'game', 'food', 'medicine', 'results', 'bill', 'therapy', 'scan', 'lab', 'machine', 'alarm', 'phone', 'visit']) {
  addRuleIfMissing(`did the ${noun}`, [
    'work', 'help', 'go well', 'come back',
    'start', 'stop', 'end', 'hurt',
    'change', 'show anything', 'get here', 'cost much',
  ]);
}

// 'Do/Did' + subject + 'know' (including 'Do -> you -> know -> when -> the doctor')
addRuleIfMissing('know', [
  'when', 'where', 'what', 'who',
  'why', 'how', 'if', 'about',
  'that', 'yet', 'the time', 'what happened',
]);
for (const prefix of ['do you know', 'do we know', 'do they know', 'do i know', 'did you know', 'did we know', 'did they know', 'did i know']) {
  addRuleIfMissing(prefix, [
    'when', 'where', 'what', 'who',
    'why', 'how', 'if', 'the time',
    'about', 'what happened', 'when the doctor', 'when the nurse',
    'my phone', 'when dinner', 'when therapy', 'yet',
  ]);
}
addRuleIfMissing('do you know when', [
  'the doctor', 'the nurse', 'the', 'therapy',
  'dinner', 'lunch', 'my medicine', 'we',
  'they', 'I', 'it', 'Dad',
  'Mom', 'the test', 'the game', 'visiting hours',
]);
addRuleIfMissing('do you know when the', [
  'doctor', 'nurse', 'medicine', 'test',
  'results', 'food', 'dinner', 'lunch',
  'therapy', 'game', 'ride', 'bill',
]);
addRuleIfMissing('do you know when the doctor', [
  'is coming', 'will be here', 'is back', 'gets here',
  'called', 'will call', 'leaves', 'rounds',
  'checks on me', 'is here', 'comes by', 'will come',
]);
addRuleIfMissing('know when the doctor', [
  'is coming', 'will be here', 'is back', 'gets here',
  'called', 'will call', 'leaves', 'rounds',
  'checks on me', 'is here', 'comes by', 'will come',
]);
addRuleIfMissing('do you know when the nurse', [
  'is coming', 'will be here', 'is back', 'gets here',
  'called', 'changes shift', 'brings medicine', 'is here',
  'comes by', 'leaves', 'checks on me', 'will come',
]);
addRuleIfMissing('know when the nurse', [
  'is coming', 'will be here', 'is back', 'gets here',
  'called', 'changes shift', 'brings medicine', 'is here',
  'comes by', 'leaves', 'checks on me', 'will come',
]);
for (const noun of ['therapy', 'dinner', 'lunch', 'medicine', 'my medicine', 'the test', 'the game', 'the results']) {
  addRuleIfMissing(`do you know when ${noun}`, [
    'is', 'starts', 'comes', 'will be here',
    'is ready', 'is coming', 'ends', 'gets here',
    'is due', 'works', 'is over', 'begins',
  ]);
}
for (const subj of ['we', 'they', 'i']) {
  addRuleIfMissing(`do you know when ${subj}`, [
    'go home', 'leave', 'eat', 'start',
    'get there', 'finish', 'can go', 'will know',
    'come back', 'arrive', 'get ready', 'call',
  ]);
}
for (const person of ['dad', 'mom']) {
  addRuleIfMissing(`do you know when ${person}`, [
    'is coming', 'will be here', 'called', 'gets here',
    'leaves', 'is back', 'comes by', 'will call',
    'arrives', 'visits', 'wakes up', 'is home',
  ]);
}
addRuleIfMissing('do you know where', [
  'my phone', 'my glasses', 'the nurse', 'the doctor',
  'the remote', 'my shoes', 'my things', 'Dad',
  'Mom', 'everyone', 'we', 'they',
]);
addRuleIfMissing('do you know where my phone', [
  'is', 'went', 'is charging', 'is at',
  'was left', 'is kept', 'got put', 'is right now',
  'fell', 'is sitting', 'could be', 'went to',
]);
addRuleIfMissing('know where my phone', [
  'is', 'went', 'is charging', 'is at',
  'was left', 'is kept', 'got put', 'is right now',
  'fell', 'is sitting', 'could be', 'went to',
]);
addRuleIfMissing('do you know where my glasses', [
  'are', 'went', 'are at', 'were left',
  'are kept', 'got put', 'are right now', 'fell',
  'are sitting', 'could be', 'went to', 'ended up',
]);
addRuleIfMissing('know where my glasses', [
  'are', 'went', 'are at', 'were left',
  'are kept', 'got put', 'are right now', 'fell',
  'are sitting', 'could be', 'went to', 'ended up',
]);
addRuleIfMissing('do you know what', [
  'time', 'happened', 'they said', 'the doctor said',
  'the nurse said', 'it is', 'that is', 'this is',
  'is next', 'is for dinner', 'is on TV', 'to do',
]);
addRuleIfMissing('do you know who', [
  'called', 'that is', 'is coming', 'is here',
  'the doctor is', 'the nurse is', 'won', 'is playing',
  'left that', 'brought that', 'told you', 'to ask',
]);
addRuleIfMissing('do you know why', [
  'it stopped', 'it hurts', 'it is cold', 'it is hot',
  'they left', 'we are waiting', 'the alarm is on', 'he left',
  'she left', 'it is beeping', 'they called', 'it changed',
]);
addRuleIfMissing('do you know how', [
  'to', 'long', 'much', 'it works',
  'Dad is', 'Mom is', 'she is', 'he is',
  'they are', 'to call', 'to turn it on', 'to turn it off',
]);
addRuleIfMissing('do you know if', [
  'the doctor', 'the nurse', 'Dad', 'Mom',
  'they', 'we', 'he', 'she',
  'it is ready', 'dinner is ready', 'the game is on', 'I can go home',
]);

// 'Do/Did' + subject + 'hear' / 'sleep' / 'want' / 'need' / 'see' / 'talk to'
addRuleIfMissing('hear', [
  'that', 'me', 'the alarm', 'the phone',
  'anything', 'from Dad', 'from Mom', 'from them',
  'the doctor', 'the nurse', 'music', 'the TV',
]);
for (const prefix of ['do you hear', 'do we hear', 'do they hear', 'do i hear']) {
  addRuleIfMissing(prefix, [
    'that', 'me', 'the alarm', 'the phone',
    'anyone', 'anything', 'that noise', 'that beeping',
    'the TV', 'music', 'the nurse', 'it',
  ]);
}
for (const prefix of ['did you hear', 'did we hear', 'did they hear', 'did i hear']) {
  addRuleIfMissing(prefix, [
    'that', 'from Dad', 'from Mom', 'from them',
    'from the doctor', 'from the nurse', 'the news', 'the phone',
    'anything', 'what happened', 'me', 'it',
  ]);
}
addRuleIfMissing('sleep', [
  'well', 'okay', 'last night', 'tonight',
  'now', 'better', 'at night', 'at all',
  'a little', 'longer', 'here', 'today',
]);
addRuleIfMissing('sleep well', [
  'last night', 'tonight', 'today', 'at all',
  'there', 'at home', 'in bed', 'this morning',
  'lately', 'finally', 'okay', 'yet',
]);
for (const prefix of ['do you sleep', 'do we sleep', 'do they sleep', 'do i sleep']) {
  addRuleIfMissing(prefix, [
    'well', 'okay', 'at night', 'tonight',
    'here', 'at home', 'better', 'late',
    'enough', 'at all', 'good', 'today',
  ]);
}
for (const prefix of ['did you sleep', 'did we sleep', 'did they sleep', 'did i sleep']) {
  addRuleIfMissing(prefix, [
    'well', 'okay', 'last night', 'at all',
    'better', 'enough', 'here', 'at home',
    'longer', 'good', 'tonight', 'this morning',
  ]);
}
for (const prefix of ['do you want', 'do we want', 'do they want', 'did you want', 'did we want', 'did they want']) {
  addRuleIfMissing(prefix, [
    'to', 'water', 'food', 'coffee',
    'tea', 'help', 'anything', 'to eat',
    'to drink', 'to rest', 'to stay', 'to go home',
    'to watch', 'to call', 'to talk', 'it',
  ]);
}
for (const prefix of ['do i want', 'did i want']) {
  addRuleIfMissing(prefix, [
    'to', 'water', 'food', 'coffee',
    'tea', 'help', 'anything', 'to eat',
    'to drink', 'to rest', 'to watch', 'to sleep',
  ]);
}
for (const prefix of ['do you need', 'do we need', 'do they need', 'did you need', 'did we need', 'did they need']) {
  addRuleIfMissing(prefix, [
    'help', 'water', 'food', 'anything',
    'a blanket', 'a break', 'to rest', 'to go',
    'to call', 'to sit down', 'to eat', 'to drink',
    'time', 'the nurse', 'medicine', 'it',
  ]);
}
for (const prefix of ['do i need', 'did i need']) {
  addRuleIfMissing(prefix, [
    'help', 'water', 'medicine', 'to go',
    'to rest', 'to eat', 'to wait', 'to call',
    'therapy', 'a blanket', 'to stay', 'anything',
  ]);
}
for (const prefix of ['do you see', 'do we see', 'do they see', 'do i see']) {
  addRuleIfMissing(prefix, [
    'it', 'that', 'my phone', 'my glasses',
    'the nurse', 'the doctor', 'Dad', 'Mom',
    'the remote', 'the game', 'them', 'anything',
  ]);
}
for (const prefix of ['did you see', 'did we see', 'did they see', 'did i see']) {
  addRuleIfMissing(prefix, [
    'the doctor', 'the nurse', 'my phone', 'my glasses',
    'Dad', 'Mom', 'the game', 'it',
    'that', 'them', 'anyone', 'anything',
  ]);
}
addRuleIfMissing('talk to', [
  ...DEFAULT_PEOPLE, 'the doctor', 'the nurse',
  'him', 'her', 'them', 'me', 'us', 'everyone',
]);
for (const obj of ['the doctor', 'the nurse']) {
  addRuleIfMissing(`talk to ${obj}`, [
    'about', 'today', 'tonight', 'now',
    'please', 'about pain', 'about medicine', 'about going home',
    'for me', 'when you can', 'soon', 'later',
  ]);
}
for (const pron of ['him', 'her', 'them', 'me', 'us', 'you', 'everyone']) {
  addRuleIfMissing(`talk to ${pron}`, [
    'about', 'later', 'today', 'tonight',
    'now', 'right now', 'please', 'for me',
    'soon', 'tomorrow', 'when you can', 'again',
  ]);
}
for (const personName of DEFAULT_PEOPLE) {
  const pk = personName.toLowerCase();
  addRuleIfMissing(`talk to ${pk}`, [
    'about', 'today', 'tonight', 'now',
    'please', 'for me', 'soon', 'later',
    'tomorrow', 'when you can', 'right now', 'again',
  ]);
}
addRuleIfMissing('talk to dad', [
  'about', 'today', 'tonight', 'now',
  'please', 'for me', 'soon', 'later',
  'tomorrow', 'when you can', 'right now', 'again',
]);

// 'We' / 'want to' / 'need to' / 'have to' deep chains
addRuleIfMissing('we have to', [
  'go', 'go home', 'wait', 'leave',
  'call', 'check on', 'pay', 'eat',
  'rest', 'talk', 'ask the nurse', 'ask the doctor',
]);
addRuleIfMissing('we want to', [
  'go', 'go home', 'watch', 'listen',
  'call', 'check on', 'eat', 'rest',
  'talk', 'stay', 'know', 'leave',
]);
addRuleIfMissing('we are waiting', [
  'for the doctor', 'for the nurse', 'for results', 'for dinner',
  'for medicine', 'for Dad', 'for Mom', 'for you',
  'here', 'right now', 'patiently', 'still',
]);
addRuleIfMissing('waiting for the doctor', [
  'now', 'right now', 'here', 'to come',
  'to call', 'to check on me', 'still', 'patiently',
  'today', 'tonight', 'in the room', 'please',
]);
addRuleIfMissing('waiting for the nurse', [
  'now', 'right now', 'here', 'to come',
  'to bring medicine', 'to check on me', 'still', 'patiently',
  'today', 'tonight', 'in the room', 'please',
]);
addRuleIfMissing('we are going to', [
  'go home', 'watch', 'eat', 'rest',
  'call', 'check on', 'wait', 'leave',
  'be okay', 'be fine', 'ask the doctor', 'ask the nurse',
]);
addRuleIfMissing('we are going', [
  'home', 'soon', 'now', 'today',
  'tonight', 'tomorrow', 'later', 'to eat',
  'to rest', 'to call', 'to watch', 'to wait',
]);
addRuleIfMissing('we are ready', [
  'to go', 'to leave', 'now', 'to eat',
  'for dinner', 'for lunch', 'to watch', 'to call',
  'to talk', 'to rest', 'to go home', 'today',
]);
addRuleIfMissing('we need to go', [
  'home', 'now', 'soon', 'today',
  'tonight', 'tomorrow', 'later', 'slowly',
  'eat', 'rest', 'back to bed', 'to restroom',
]);
addRuleIfMissing('we need to ask', [
  'the doctor', 'the nurse', 'Dad', 'Mom',
  'about pain', 'about medicine', 'about going home', 'about results',
  'when', 'for help', 'now', 'today',
]);
addRuleIfMissing('have to', [
  'go', 'wait', 'leave', 'call',
  'check on', 'pay', 'eat', 'rest',
  'stay', 'take medicine', 'go home', 'talk',
]);
addRuleIfMissing('want to', [
  'go', 'watch', 'call', 'check on',
  'eat', 'drink', 'rest', 'listen',
  'talk', 'sit up', 'sleep', 'go home',
]);
addRuleIfMissing('need to', [
  'go', 'rest', 'eat', 'drink',
  'call', 'check on', 'sit up', 'lie down',
  'talk', 'pay', 'sleep', 'use restroom',
]);

// "Let's" deep chains
addRuleIfMissing("let's go", [
  'home', 'now', 'soon', 'slowly',
  'back to bed', 'to restroom', 'outside', 'later',
  'today', 'tonight', 'eat', 'rest',
]);
addRuleIfMissing("let's watch", [
  'basketball', 'TV', 'the game', 'the news',
  'a movie', 'something else', 'now', 'later',
  'tonight', 'together', 'sports', 'please',
]);
addRuleIfMissing("let's eat", [
  'now', 'soon', 'dinner', 'lunch',
  'breakfast', 'something', 'later', 'together',
  'here', 'in a minute', 'slowly', 'please',
]);
addRuleIfMissing("let's rest", [
  'now', 'for a while', 'a little', 'here',
  'tonight', 'today', 'quietly', 'together',
  'in bed', 'until dinner', 'please', 'soon',
]);
addRuleIfMissing("let's talk", [
  'now', 'later', 'about it', 'about pain',
  'about going home', 'tonight', 'today', 'soon',
  'to the doctor', 'to the nurse', 'quietly', 'please',
]);
addRuleIfMissing("let's wait", [
  'here', 'a minute', 'for the doctor', 'for the nurse',
  'for Dad', 'for Mom', 'for dinner', 'for results',
  'until tomorrow', 'until tonight', 'now', 'please',
]);
addRuleIfMissing("let's try", [
  'again', 'now', 'later', 'slowly',
  'to sit up', 'to eat', 'to drink', 'to rest',
  'to call', 'to watch', 'to sleep', 'it',
]);
addRuleIfMissing("let's do it", [
  'now', 'later', 'today', 'tonight',
  'tomorrow', 'soon', 'slowly', 'together',
  'right now', 'again', 'after dinner', 'please',
]);
addRuleIfMissing("let's listen", [
  'to music', 'to the game', 'to the radio', 'to the doctor',
  'to the nurse', 'now', 'later', 'quietly',
  'together', 'tonight', 'please', 'for a while',
]);
addRuleIfMissing("let's ask the nurse", [
  'now', 'about pain', 'about medicine', 'for water',
  'for help', 'for a blanket', 'to call the doctor', 'about dinner',
  'when', 'today', 'tonight', 'please',
]);
addRuleIfMissing("let's ask the doctor", [
  'now', 'about pain', 'about medicine', 'about going home',
  'about results', 'about therapy', 'when I leave', 'for help',
  'today', 'tonight', 'please', 'soon',
]);

// 'Tell', 'Ask', 'Call', 'Check on' object-position continuations (avoid declarative noun leaks)
for (const verb of ['tell', 'ask', 'call']) {
  addRuleIfMissing(`${verb} the doctor`, [
    verb === 'ask' ? 'about' : 'I am in pain',
    'to call me', 'thank you', 'now',
    'right now', 'today', 'tonight', 'please',
    'about pain', 'about medicine', 'about going home', 'about results',
    'for help', 'soon', 'later', 'when you can',
  ]);
  addRuleIfMissing(`${verb} the nurse`, [
    verb === 'ask' ? 'about' : 'I am in pain',
    'to come by', 'thank you', 'now',
    'right now', 'today', 'tonight', 'please',
    'about pain', 'about medicine', 'for water', 'for help',
    'soon', 'later', 'when you can', 'to check on me',
  ]);
}
addRuleIfMissing('tell dad i', [
  'love him', 'miss him', 'am okay', 'need him',
  'am better', 'am in pain', 'will call', 'thank him',
  'said hi', 'want to talk', 'am waiting', 'am resting',
]);
addRuleIfMissing('tell mom i', [
  'love her', 'miss her', 'am okay', 'need her',
  'am better', 'am in pain', 'will call', 'thank her',
  'said hi', 'want to talk', 'am waiting', 'am resting',
]);
for (const noun of ['the doctor', 'the nurse', 'Dad', 'Mom']) {
  addRuleIfMissing(`ask ${noun.toLowerCase()} about`, [
    'medicine', 'pain', 'going home', 'therapy',
    'my results', 'the test', 'the bill', 'food',
    'water', 'discharge', 'the plan', 'sleep',
  ]);
}
addRuleIfMissing('ask about going home', [
  'today', 'tomorrow', 'soon', 'this week',
  'now', 'please', 'tonight', 'with the doctor',
  'with the nurse', 'when ready', 'if possible', 'yet',
]);
addRuleIfMissing('check on the house', [
  'today', 'tonight', 'tomorrow', 'please',
  'for me', 'now', 'later', 'soon',
  'and call me', 'right now', 'when you can', 'thank you',
]);
addRuleIfMissing('check on the bills', [
  'today', 'tonight', 'tomorrow', 'please',
  'for me', 'now', 'later', 'soon',
  'and call me', 'online', 'when you can', 'thank you',
]);

// 'Give', 'Bring', 'Help' natural 4-5 word continuations (avoid generic POST_OBJECT_PRONOUN & declarative noun leaks)
addRuleIfMissing('give me', [
  'water', 'a minute', 'a blanket', 'my phone',
  'my glasses', 'medicine', 'some ice', 'a hand',
  'a pillow', 'time', 'that', 'it',
]);
addRuleIfMissing('give me a minute', [
  'please', 'to rest', 'to think', 'to breathe',
  'to eat', 'to get ready', 'now', 'here',
  'quietly', 'okay', 'thank you', 'alone',
]);
for (const pron of ['him', 'her', 'them', 'us', 'you']) {
  addRuleIfMissing(`give ${pron}`, [
    'time', 'water', 'a minute', 'a break',
    'it', 'that', 'the phone', 'a call',
    'my phone', 'a blanket', 'food', 'some help',
  ]);
}
addRuleIfMissing('give it', [
  'to me', 'to him', 'to her', 'to them',
  'to the nurse', 'to the doctor', 'now', 'right now',
  'later', 'a minute', 'time', 'please',
]);
addRuleIfMissing('give it to me', [
  'please', 'now', 'right now', 'later',
  'slowly', 'carefully', 'when ready', 'here',
  'in a minute', 'today', 'tonight', 'thank you',
]);
for (const obj of ['the nurse', 'the doctor']) {
  addRuleIfMissing(`give ${obj}`, [
    'my phone', 'this paper', 'the chart', 'a minute',
    'a call', 'my glasses', 'that', 'it',
    'please', 'now', 'today', 'thank you',
  ]);
}
for (const pron of ['him', 'her', 'them', 'us', 'you']) {
  addRuleIfMissing(`bring ${pron}`, [
    'water', 'food', 'a blanket', 'a pillow',
    'medicine', 'ice', 'coffee', 'my phone',
    'it', 'that', 'help', 'a chair',
  ]);
}
addRuleIfMissing('bring it', [
  'here', 'to me', 'now', 'right now',
  'later', 'please', 'soon', 'inside',
  'over here', 'back', 'today', 'tonight',
]);
for (const obj of ['the nurse', 'the doctor']) {
  addRuleIfMissing(`bring ${obj}`, [
    'please', 'now', 'right now', 'here',
    'in here', 'soon', 'later', 'water',
    'today', 'tonight', 'when ready', 'thank you',
  ]);
}
for (const obj of ['water', 'ice', 'a blanket', 'a pillow', 'my phone', 'my glasses', 'the remote', 'food', 'medicine', 'coffee', 'juice', 'tissues']) {
  addRuleIfMissing(`bring me ${obj}`, [
    'please', 'now', 'right now', 'soon',
    'later', 'here', 'when you can', 'in a minute',
    'today', 'tonight', 'to my bed', 'thank you',
  ]);
}
addRuleIfMissing('help me', [
  'sit up', 'lie down', 'up', 'with this',
  'get water', 'get the nurse', 'find my phone', 'fix my pillow',
  'call', 'go to restroom', 'please', 'right now',
]);
for (const obj of ['the nurse', 'the doctor']) {
  addRuleIfMissing(`help ${obj}`, [
    'please', 'now', 'right now', 'with this',
    'here', 'in here', 'soon', 'later',
    'today', 'tonight', 'move the bed', 'thank you',
  ]);
}
addRuleIfMissing('help me sit up', [
  'please', 'slowly', 'higher', 'a little',
  'now', 'right now', 'to eat', 'to drink',
  'to watch TV', 'in bed', 'with pillows', 'thank you',
]);
addRuleIfMissing('help me lie down', [
  'please', 'slowly', 'flat', 'a little',
  'now', 'right now', 'to sleep', 'to rest',
  'fix my pillow', 'blanket', 'in bed', 'thank you',
]);
addRuleIfMissing('help me get', [
  'up', 'water', 'medicine', 'my phone',
  'my glasses', 'a blanket', 'comfortable', 'dressed',
  'back in bed', 'to restroom', 'some rest', 'home',
]);
addRuleIfMissing('help me find', [
  'my phone', 'my glasses', 'the remote', 'my shoes',
  'my clothes', 'my keys', 'my bag', 'my things',
  'my pills', 'the nurse', 'a blanket', 'my cup',
]);
addRuleIfMissing('help me with', [
  'this', 'my pillow', 'the blanket', 'the bed',
  'the remote', 'my phone', 'my glasses', 'eating',
  'drinking', 'sitting up', 'standing up', 'the TV',
]);
addRuleIfMissing('help me go', [
  'to restroom', 'home', 'back to bed', 'to sleep',
  'outside', 'slowly', 'now', 'right now',
  'to therapy', 'there', 'please', 'later',
]);
addRuleIfMissing('help me call', [
  ...DEFAULT_PEOPLE, 'the nurse', 'the doctor',
]);
for (const obj of ['give', 'bring', 'help']) {
  for (const personName of DEFAULT_PEOPLE) {
    const pk = personName.toLowerCase();
    addRuleIfMissing(`${obj} ${pk}`, obj === 'help'
      ? ['please', 'now', 'right now', 'with this', 'up', 'later', 'today', 'tonight', 'call them', 'check on them', 'soon', 'thank you']
      : ['water', 'a minute', 'it', 'that', 'my phone', 'a blanket', 'food', 'medicine', 'a call', 'please', 'now', 'thank you']);
  }
}

// === Conversational Answer Starters & Natural Question-Response Chains ===
addRuleIfMissing('right', [
  'now', 'here', 'there', 'away',
  'side', 'leg', 'arm', 'hand',
  'back', 'shoulder', 'foot', 'one',
]);
addRuleIfMissing('not right', [
  'now', 'away', 'yet', 'here',
  'there', 'today', 'tonight', 'then',
  'at all', 'side', 'like that', 'feeling well',
]);
addRuleIfMissing('right now', [
  'maybe', 'later', 'please', 'thank you',
  'I am tired', 'I need rest', 'I want to wait', 'sorry',
  'ask me later', 'not sure', 'okay', 'tomorrow',
]);
addRuleIfMissing('not right now', [
  'maybe', 'later', 'maybe later', 'tomorrow',
  'tonight', 'after I rest', 'after lunch', 'in a little while',
  'I am tired', 'thank you', 'sorry', 'please',
]);
addRuleIfMissing('not now', [
  'maybe', 'later', 'maybe later', 'tomorrow',
  'tonight', 'after I rest', 'after lunch', 'in a little while',
  'I am tired', 'thank you', 'sorry', 'please',
]);
addRuleIfMissing('not yet', [
  'maybe later', 'in a little while', 'after I rest', 'after lunch',
  'later', 'tomorrow', 'tonight', 'thank you',
  'please', 'soon', 'still waiting', 'ask me later',
]);
addRuleIfMissing('not really', [
  'maybe later', 'not right now', 'thank you', 'sorry',
  'I am tired', 'maybe tomorrow', 'today', 'anymore',
  'feeling well', 'hungry', 'sure', 'ready',
]);
addRuleIfMissing('not today', [
  'maybe tomorrow', 'maybe later', 'later', 'tomorrow',
  'thank you', 'sorry', 'not right now', 'I am tired',
  'after I rest', 'next time', 'please', 'okay',
]);
addRuleIfMissing('not sure', [
  'yet', 'maybe later', 'let me think', 'right now',
  'ask Dad', 'about that', 'when', 'which one',
  'thank you', 'sorry', 'what to do', 'maybe',
]);
addRuleIfMissing('not hungry', [
  'right now', 'yet', 'maybe later', 'after I rest',
  'just water', 'thank you', 'today', 'tonight',
  'maybe dinner', 'a little later', 'sorry', 'anymore',
]);
addRuleIfMissing('not tired', [
  'yet', 'right now', 'still awake', 'want to watch TV',
  'today', 'tonight', 'maybe later', 'thank you',
  'feel okay', 'let us talk', 'anymore', 'ready',
]);
addRuleIfMissing('not ready', [
  'yet', 'right now', 'in a little while', 'maybe later',
  'give me a minute', 'wait a minute', 'after I rest', 'please',
  'thank you', 'sorry', 'today', 'tonight',
]);
addRuleIfMissing('not that one', [
  'the other one', 'something else', 'maybe later', 'please',
  'thank you', 'try again', 'this one', 'change it',
  'right now', 'sorry', 'instead', 'I prefer',
]);
addRuleIfMissing('not feeling well', [
  'right now', 'today', 'tonight', 'get the nurse',
  'need medicine', 'need rest', 'in pain', 'dizzy',
  'nauseous', 'tired', 'sorry', 'please',
]);
addRuleIfMissing('not anymore', [
  'thank you', 'feeling better', 'I am okay', 'it stopped',
  'right now', 'today', 'maybe later', 'please',
  'sorry', 'that helped', 'earlier', 'good now',
]);

addRuleIfMissing('maybe', [
  'later', 'tomorrow', 'tonight', 'in a little while',
  'after I rest', 'after lunch', 'we can', 'ask Dad',
  'after dinner', 'after therapy', 'not right now', 'tomorrow morning',
  'next time', 'soon', 'we should', 'ask Mom',
  'yes', 'no', 'if I feel better', 'in an hour',
  'this afternoon', 'this evening', 'I think so', 'not sure',
]);
addRuleIfMissing('maybe later', [
  'thank you', 'please', 'after I rest', 'after lunch',
  'after dinner', 'tonight', 'tomorrow', 'in a little while',
  'if I feel better', 'we can', 'ask Dad', 'sorry',
  'not right now', 'I am tired', 'when I am ready', 'okay',
]);
addRuleIfMissing('maybe tomorrow', [
  'thank you', 'please', 'morning', 'afternoon',
  'we can', 'ask Dad', 'after I rest', 'if I feel better',
  'not today', 'sorry', 'okay', 'sounds good',
]);
addRuleIfMissing('maybe tonight', [
  'thank you', 'please', 'after dinner', 'after I rest',
  'we can', 'ask Dad', 'if I feel better', 'watch the game',
  'watch TV', 'sorry', 'okay', 'sounds good',
]);
addRuleIfMissing('maybe we can', [
  'go', 'watch', 'try', 'call',
  'talk', 'eat', 'rest', 'wait',
  'do it', 'ask Dad', 'go home', 'watch the game',
  'later', 'tomorrow', 'tonight', 'please',
]);
addRuleIfMissing('in a little while', [
  'please', 'thank you', 'after I rest', 'we can',
  'maybe', 'I will', 'ask Dad', 'when I am ready',
  'call', 'check on', 'okay', 'sorry',
]);
addRuleIfMissing('after i rest', [
  'a little', 'please', 'we can', 'maybe',
  'later', 'I will', 'ask Dad', 'call',
  'eat', 'watch TV', 'thank you', 'for a bit',
]);
addRuleIfMissing('after lunch', [
  'please', 'we can', 'maybe', 'later',
  'I will', 'ask Dad', 'watch TV', 'take a nap',
  'call', 'therapy', 'thank you', 'today',
]);
addRuleIfMissing('ask dad', [
  'please', 'now', 'later', 'today',
  'tonight', 'about it', 'to call', 'to check on',
  'if we can', 'what he thinks', 'tomorrow', 'thank you',
]);

addRuleIfMissing('what are our', [
  'options', 'choices', 'plans', 'scores',
  'next steps', 'meds', 'appointments', 'visitors',
  'times', 'results', 'rules', 'meals',
]);
addRuleIfMissing('what are our options', [
  'right now', 'for today', 'for tonight', 'for tomorrow',
  'for dinner', 'for lunch', 'for medicine', 'going home',
  'please', 'tell me', 'now', 'next',
]);
addRuleIfMissing('our options', [
  'right now', 'for today', 'for tonight', 'for tomorrow',
  'for dinner', 'for lunch', 'going home', 'please',
  'tell me', 'next', 'now', 'later',
]);
addRuleIfMissing('the choices', [
  'right now', 'for today', 'for tonight', 'for tomorrow',
  'for dinner', 'for lunch', 'on TV', 'please',
  'tell me', 'next', 'now', 'later',
]);
addRuleIfMissing('what are the choices', [
  'right now', 'for today', 'for tonight', 'for tomorrow',
  'for dinner', 'for lunch', 'on TV', 'please',
  'tell me', 'next', 'now', 'later',
]);
addRuleIfMissing('what are the plans', [
  'for today', 'for tonight', 'for tomorrow', 'for the weekend',
  'after lunch', 'after dinner', 'right now', 'going home',
  'please', 'tell me', 'next', 'later',
]);
addRuleIfMissing('what are the scores', [
  'right now', 'for the game', 'basketball', 'tonight',
  'today', 'who is winning', 'please', 'tell me',
  'on TV', 'now', 'next', 'later',
]);
addRuleIfMissing('what are we doing', [
  'today', 'tonight', 'tomorrow', 'next',
  'right now', 'after lunch', 'after dinner', 'later',
  'please', 'tell me', 'now', 'this afternoon',
]);
addRuleIfMissing('what are we watching', [
  'tonight', 'today', 'right now', 'next',
  'basketball', 'the game', 'a movie', 'on TV',
  'channel', 'please', 'now', 'later',
]);
addRuleIfMissing('what are we eating', [
  'today', 'tonight', 'for lunch', 'for dinner',
  'for breakfast', 'right now', 'next', 'soon',
  'later', 'please', 'tell me', 'now',
]);

addRuleIfMissing('which one', [
  'is better', 'do you want', 'do you mean', 'is yours',
  'is mine', 'should we watch', 'should I pick', 'is on TV',
  'is next', 'works best', 'is closer', 'please',
]);
addRuleIfMissing('which game', [
  'should', 'should we play', 'is on TV', 'do you want to watch',
  'starts first', 'is next', 'tonight', 'today',
  'are we watching', 'is winning', 'channel', 'please',
  'now', 'later',
]);
addRuleIfMissing('which game should', [
  'we', 'I', 'they', 'we play',
  'we watch', 'we pick', 'start', 'be on',
  'come next', 'please', 'today', 'tonight',
]);
addRuleIfMissing('which game should we', [
  'play', 'watch', 'pick', 'try',
  'start', 'stream', 'choose', 'record',
  'do', 'tonight', 'today', 'later',
]);
addRuleIfMissing('which show', [
  'is on TV', 'do you want', 'are we watching', 'is next',
  'tonight', 'today', 'please', 'now',
  'later', 'on TV', 'channel', 'is better',
]);
addRuleIfMissing('which movie', [
  'is on TV', 'do you want', 'are we watching', 'is next',
  'tonight', 'today', 'please', 'now',
  'later', 'is good', 'is better', 'on TV',
]);
addRuleIfMissing('which team', [
  'is winning', 'is playing', 'is ahead', 'do you like',
  'is ours', 'scored', 'won', 'is better',
  'tonight', 'today', 'please', 'now',
]);
addRuleIfMissing('which channel', [
  'has the game', 'is basketball on', 'do you want', 'is on TV',
  'now', 'tonight', 'today', 'is playing',
  'please', 'next', 'better', 'sports',
]);
addRuleIfMissing('which food', [
  'do you want', 'is for lunch', 'is for dinner', 'looks good',
  'tastes best', 'is ready', 'is softer', 'is warm',
  'please', 'today', 'tonight', 'now',
]);
addRuleIfMissing('which time', [
  'works best', 'is better', 'do you want', 'is right',
  'is next', 'today', 'tomorrow', 'tonight',
  'morning', 'afternoon', 'evening', 'please',
]);

addRuleIfMissing('that sounds', [
  'good', 'great', 'nice', 'fun',
  'okay', 'too loud', 'too tiring', 'fine',
  'wonderful', 'better', 'too much', 'like a plan',
  'right', 'interesting', 'strange', 'awful',
]);
addRuleIfMissing('sounds', [
  'good', 'great', 'nice', 'fun',
  'okay', 'too loud', 'too tiring', 'fine',
  'wonderful', 'better', 'too much', 'like a plan',
  'right', 'interesting', 'strange', 'awful',
]);
addRuleIfMissing('sounds good', [
  'thank you', 'to me', 'please', 'maybe later',
  "let's do it", 'tonight', 'tomorrow', 'after lunch',
  'after I rest', 'when ready', 'okay', 'yes',
]);
addRuleIfMissing('that sounds good', [
  'thank you', 'to me', 'please', 'maybe later',
  'tonight', 'tomorrow', 'after lunch', 'after I rest',
  'when I am ready', 'we can do that', 'okay', 'yes',
]);
addRuleIfMissing('that sounds great', [
  'thank you', 'to me', 'please', 'tonight',
  'tomorrow', 'after lunch', 'after I rest', 'when ready',
  'maybe later', 'we can do that', 'okay', 'yes',
]);
addRuleIfMissing('that sounds nice', [
  'thank you', 'to me', 'please', 'tonight',
  'tomorrow', 'after lunch', 'after I rest', 'when ready',
  'maybe later', 'okay', 'yes', 'I would like that',
]);
addRuleIfMissing('that sounds fun', [
  'thank you', 'to me', 'please', 'tonight',
  'tomorrow', 'after lunch', 'after I rest', 'when ready',
  'maybe later', 'okay', 'yes', 'count me in',
]);
addRuleIfMissing('that sounds okay', [
  'thank you', 'to me', 'please', 'tonight',
  'tomorrow', 'after lunch', 'after I rest', 'when ready',
  'maybe later', 'we can try', 'for now', 'yes',
]);
addRuleIfMissing('that sounds too loud', [
  'turn it down', 'please', 'volume down', 'turn it off',
  'quiet please', 'for me', 'right now', 'a little',
  'sorry', 'thank you', 'my head hurts', 'too much',
]);
addRuleIfMissing('that sounds too tiring', [
  'right now', 'maybe later', 'not right now', 'tomorrow',
  'after I rest', 'I am tired', 'I need rest', 'sorry',
  'thank you', 'please', "let's wait", 'not today',
]);

addRuleIfMissing("i'd", [
  'like to', 'rather', 'prefer', 'love to',
  'not right now', 'like', 'try', 'wait',
  'go', 'call', 'eat', 'drink',
  'rest', 'appreciate it', 'rather not', 'prefer not',
]);
addRuleIfMissing("i'd like", [
  'to', 'not right now', 'water', 'ice',
  'a blanket', 'the TV on', 'basketball', 'music',
  'some quiet', 'to sit up', 'to rest', 'to call',
  'help', 'to watch', 'to eat', 'to drink',
]);
addRuleIfMissing("i'd like to", [
  'watch', 'call', 'go', 'listen',
  'check on', 'eat', 'drink', 'rest',
  'sit up', 'talk', 'sleep', 'go home',
]);
addRuleIfMissing('i would rather', [
  'wait', 'rest', 'stay here', 'watch TV',
  'not', 'go home', 'sit up', 'lie down',
  'eat later', 'have water', 'talk later', 'keep it quiet',
  'ask Dad', 'sleep', 'be quiet', 'try later',
]);
addRuleIfMissing("i'd rather", [
  'wait', 'rest', 'stay here', 'watch TV',
  'not', 'go home', 'sit up', 'lie down',
  'eat later', 'have water', 'talk later', 'keep it quiet',
  'ask Dad', 'sleep', 'be quiet', 'try later',
]);
addRuleIfMissing('i would prefer', [
  'that one', 'to wait', 'to rest', 'water',
  'quiet', 'later', 'not right now', 'the other one',
  'to watch TV', 'to stay here', 'to sit up', 'to lie down',
  'something else', 'this one', 'tomorrow', 'after lunch',
]);
addRuleIfMissing("i'd prefer", [
  'that one', 'to wait', 'to rest', 'water',
  'quiet', 'later', 'not right now', 'the other one',
  'to watch TV', 'to stay here', 'to sit up', 'to lie down',
  'something else', 'this one', 'tomorrow', 'after lunch',
]);
addRuleIfMissing('i would love to', [
  'watch', 'go', 'call', 'listen',
  'eat', 'drink', 'rest', 'talk',
  'visit', 'see them', 'do that', 'try',
  'go home', 'stay', 'hear more', 'later',
]);
addRuleIfMissing("i'd love to", [
  'watch', 'go', 'call', 'listen',
  'eat', 'drink', 'rest', 'talk',
  'visit', 'see them', 'do that', 'try',
  'go home', 'stay', 'hear more', 'later',
]);
addRuleIfMissing('like to', [
  'watch', 'go', 'call', 'listen',
  'eat', 'drink', 'rest', 'sit up',
  'lie down', 'talk', 'sleep', 'check on',
  'try', 'stay', 'go home', 'wait',
]);
addRuleIfMissing('rather', [
  'wait', 'rest', 'stay here', 'watch TV',
  'not', 'go home', 'sit up', 'lie down',
  'eat later', 'have water', 'talk later', 'keep it quiet',
  'ask Dad', 'sleep', 'be alone', 'try later',
]);
addRuleIfMissing('prefer', [
  'that one', 'to wait', 'to rest', 'water',
  'quiet', 'later', 'not right now', 'the other one',
  'to watch TV', 'to stay here', 'to sit up', 'to lie down',
  'something else', 'this one', 'tomorrow', 'after lunch',
]);
addRuleIfMissing('love to', [
  'watch', 'go', 'call', 'listen',
  'eat', 'drink', 'rest', 'talk',
  'visit', 'see them', 'do that', 'try',
  'go home', 'stay', 'hear more', 'later',
]);

// === Quick Replies Board Follow-ups (every REPLIES_BOARD tile has non-fallback top-12 continuations) ===
addRuleIfMissing('yes', [
  'please', 'thank you', 'right now', 'sounds good',
  'I would like that', 'maybe later', 'that one', 'a little',
  'tonight', 'tomorrow', 'after lunch', 'I am ready',
]);
addRuleIfMissing('no', [
  'thank you', 'not right now', 'maybe later', 'not today',
  'sorry', 'I am tired', 'I am fine', 'not hungry',
  'not ready', 'something else', 'wait a minute', 'not yet',
]);
addRuleIfMissing('yes, please', [
  'thank you', 'right now', 'a little bit', 'with ice',
  'when ready', 'after lunch', 'tonight', 'tomorrow',
  'that sounds good', 'that one', 'for me', 'now',
]);
addRuleIfMissing('no, thank you', [
  'not right now', 'maybe later', 'I am okay', 'I am fine',
  'not today', 'not hungry', 'I am tired', 'after I rest',
  'tomorrow', 'tonight', 'sorry', 'something else',
]);
addRuleIfMissing('let me think', [
  'for a minute', 'about it', 'a moment', 'please',
  'wait a minute', 'maybe later', 'ask me later', 'not sure yet',
  'thank you', 'sorry', 'after I rest', 'okay',
]);
addRuleIfMissing('something else', [
  'please', 'instead', 'what are our options', 'maybe later',
  'not that one', 'on TV', 'to eat', 'to drink',
  'to watch', 'thank you', 'different', 'show me',
]);
addRuleIfMissing('either one', [
  'is fine', 'is good', 'works for me', 'thank you',
  'please', 'you pick', 'sounds good', 'okay',
  'tonight', 'today', 'right now', 'maybe later',
]);
addRuleIfMissing('both', [
  'please', 'thank you', 'sound good', 'if possible',
  'right now', 'today', 'tonight', 'a little of both',
  'that works', 'okay', 'after lunch', 'tomorrow',
]);
addRuleIfMissing('wait a minute', [
  'please', 'thank you', 'let me think', 'not ready',
  'I need a second', 'slow down', 'hold on', 'sorry',
  'after I rest', 'right now', 'one more second', 'okay',
]);
addRuleIfMissing("i'm okay", [
  'thank you', 'just tired', 'feeling better', 'right now',
  'for now', 'don\'t worry', 'maybe later', 'just resting',
  'I am fine', 'need water', 'today', 'all good',
]);
addRuleIfMissing("i'm frustrated", [
  'right now', 'sorry', 'wait a minute', 'please listen',
  'slow down', 'not feeling well', 'need a break', 'help me',
  'I am tired', 'say again', 'need rest', 'let me think',
]);
addRuleIfMissing('say again', [
  'please', 'slower', 'louder', 'I did not hear',
  'wait a minute', 'one more time', 'thank you', 'sorry',
  'I understand now', 'what did you say', 'hold on', 'okay',
]);
addRuleIfMissing('i understand', [
  'thank you', 'okay', 'sounds good', 'yes',
  'right now', 'that makes sense', 'please', 'maybe later',
  'let me think', 'now', 'good', 'all right',
]);

// Topic-tile next words. Any topic word appends and jumps here instead of
// falling straight through to NATURAL_ENDINGS. Existing longer rules stay first.
const TOPIC_INCOMPLETE_TAIL = new Set([
  'the', 'a', 'an', 'my', 'your', 'our', 'his', 'her', 'their',
  'to', 'for', 'with', 'in', 'on', 'about', 'at', 'from', 'of', 'by', 'into',
  'are', 'is', 'am', 'was', 'were', 'can', 'could', 'will', 'would', 'should', 'must', 'may', 'might',
  'do', 'does', 'did', 'have', 'has', 'had',
  'when', 'what', 'where', 'who', 'why', 'how',
  'and', 'but', 'or', 'if', 'because',
  'going', 'supposed', 'trying', 'want', 'need', 'feel',
  'tell', 'ask', 'check', 'give', 'bring', 'hand', 'show', 'adjust', 'get', 'see',
]);
const TOPIC_RULE_FILLERS = [
  'please', 'thank you', 'with you', 'not now', 'later',
  'tonight', 'today', 'tomorrow', 'soon', 'again', 'a little', 'right now',
];
const TOPIC_LEADS = {
  football: ['game', 'tonight', 'on TV', 'who won', "what's the score", 'team', 'next game', 'halftime'],
  baseball: ['game', 'tonight', 'on TV', 'who won', "what's the score", 'team', 'next game', 'today'],
  golf: ['today', 'the game', 'on TV', 'who won', 'next game', 'tonight', 'team', 'again'],
  tennis: ['game', 'today', 'on TV', 'who won', "what's the score", 'next game', 'tonight', 'again'],
  cards: ['again', 'with you', 'tonight', 'who won', 'next game', 'one more', 'at the table', 'play'],
  'board game': ['again', 'with you', 'tonight', 'who won', 'next one', 'one more', 'at the table', 'play'],
  puzzle: ['help me', 'another one', 'with you', 'this one', 'done', 'again', 'next one', 'tonight'],
  trivia: ['again', 'who won', 'with you', 'tonight', 'next question', 'one more', 'the answer', 'play'],
  crossword: ['help me', 'this one', 'another clue', 'with you', 'the answer', 'next one', 'done', 'tonight'],
  'play a game': ['cards', 'basketball', 'tonight', 'with you', 'who won', 'board game', 'puzzle', 'next game'],
  'watch the game': ['basketball', 'on TV', 'tonight', 'who won', "what's the score", 'team', 'football', 'volume up'],
  'who won': ['the game', 'basketball', 'tonight', 'last night', 'on TV', "what's the score", 'our team', 'yesterday'],
  "what's the score": ['right now', 'tonight', 'basketball', 'on TV', 'who won', 'the game', 'at halftime', 'football'],
  team: ['won', 'lost', 'tonight', 'next game', 'on TV', 'basketball', 'who won', "what's the score"],
  halftime: ['now', "what's the score", 'who won', 'on TV', 'snacks', 'the game', 'almost over', 'tonight'],
  overtime: ['now', 'who won', "what's the score", 'on TV', 'the game', 'tonight', 'exciting', 'go team'],
  'next game': ['tonight', 'tomorrow', 'on TV', 'basketball', 'today', 'who won', 'what time', 'football'],
  win: ['tonight', 'the game', 'we won', 'who won', 'again', 'on TV', 'next game', 'today'],
  lose: ['tonight', 'the game', 'it is okay', 'next game', 'who won', 'on TV', 'again', 'today'],
  cheer: ['louder', 'for our team', 'tonight', 'go team', 'on TV', 'the game', 'again', 'now'],
  friends: ['coming over', 'tonight', 'call them', 'the game', 'snacks', 'today', 'visit', 'now'],
  couch: ['the game', 'on TV', 'tonight', 'snacks', 'comfortable', 'blanket', 'sit here', 'now'],
  snacks: ['during the game', 'on the couch', 'more', 'tonight', 'crackers', 'popcorn', 'not now', 'now'],
  ice: ['in my water', 'cold', 'more', 'for my coffee', 'ice chips', 'not now', 'a little', 'now'],
  coffee: ['please', 'hot', 'iced', 'with cream', 'not now', 'with sugar', 'decaf', 'black'],
  tea: ['please', 'hot', 'iced', 'with honey', 'not now', 'decaf', 'with lemon', 'now'],
  juice: ['cold', 'more', 'apple', 'orange', 'not now', 'with ice', 'a little', 'now'],
  soda: ['cold', 'not now', 'more', 'with ice', 'diet', 'a little', 'no thanks', 'now'],
  soup: ['hot', 'more', 'not now', 'crackers', 'a little', 'warm', 'no thanks', 'now'],
  toast: ['with butter', 'more', 'breakfast', 'not now', 'dry', 'a little', 'no thanks', 'now'],
  fruit: ['more', 'a little', 'not now', 'fresh', 'for a snack', 'no thanks', 'today', 'now'],
  yogurt: ['more', 'cold', 'not now', 'a little', 'for a snack', 'no thanks', 'breakfast', 'now'],
  pudding: ['more', 'chocolate', 'not now', 'a little', 'for a snack', 'no thanks', 'cold', 'now'],
  crackers: ['more', 'with soup', 'not now', 'a few', 'for a snack', 'no thanks', 'dry', 'now'],
  chicken: ['more', 'for dinner', 'not now', 'hot', 'a little', 'no thanks', 'tonight', 'now'],
  pasta: ['more', 'for dinner', 'not now', 'hot', 'a little', 'no thanks', 'tonight', 'now'],
  salad: ['more', 'for lunch', 'not now', 'a little', 'no thanks', 'fresh', 'tonight', 'now'],
  sandwich: ['more', 'for lunch', 'not now', 'hot', 'a little', 'no thanks', 'today', 'now'],
  breakfast: ['this morning', 'later', 'not now', 'coffee', 'toast', 'no thanks', 'soon', 'now'],
  lunch: ['later', 'today', 'not now', 'soon', 'no thanks', 'what time', 'sandwich', 'now'],
  dinner: ['later', 'tonight', 'not now', 'soon', 'no thanks', 'what time', 'chicken', 'now'],
  snack: ['later', 'not now', 'crackers', 'fruit', 'a little', 'no thanks', 'yogurt', 'now'],
  hungry: ['food', 'a snack', 'dinner', 'lunch', 'breakfast', 'not now', 'a little', 'now'],
  thirsty: ['water', 'coffee', 'juice', 'not now', 'ice', 'tea', 'a little', 'now'],
  full: ['no thanks', 'not now', 'done', 'no more', 'that is enough', 'okay', 'tonight', 'today'],
  'no thanks': ['later', 'not now', 'I am full', 'maybe later', 'water', 'okay', 'done', 'tonight'],
  head: ['hurts', 'a little', 'pillow', 'medicine', 'dizzy', 'tired', 'better', 'now'],
  neck: ['hurts', 'pillow', 'a little', 'stiff', 'blanket', 'tired', 'better', 'now'],
  back: ['hurts', 'pillow', 'a little', 'blanket', 'sit up', 'lie down', 'better', 'now'],
  arm: ['hurts', 'a little', 'left one', 'right one', 'sore', 'better', 'blanket', 'now'],
  hand: ['hurts', 'a little', 'cold', 'sore', 'help me', 'better', 'blanket', 'now'],
  leg: ['hurts', 'pillow', 'a little', 'sore', 'better', 'socks', 'blanket', 'now'],
  foot: ['hurts', 'socks', 'a little', 'cold', 'sore', 'better', 'blanket', 'now'],
  chest: ['hurts', 'get the nurse', 'a little', 'sit up', 'better', 'hot', 'cold', 'now'],
  stomach: ['hurts', 'a little', 'hungry', 'nauseous', 'medicine', 'better', 'full', 'now'],
  throat: ['hurts', 'water', 'a little', 'hot tea', 'sore', 'ice', 'better', 'now'],
  eyes: ['hurt', 'glasses', 'tired', 'dry', 'a little', 'better', 'close them', 'now'],
  glasses: ['bring them', 'where are they', 'need them', 'on the table', 'help me', 'clean them', 'missing', 'now'],
  'hearing aid': ['louder', 'where is it', 'new battery', 'help me', 'missing', 'in my ear', 'turn it up', 'now'],
  blanket: ['another one', 'warmer', 'tuck me', 'more', 'cold', 'take it off', 'socks', 'now'],
  pillow: ['another one', 'fix it', 'higher', 'behind my head', 'flatter', 'more', 'help me', 'now'],
  socks: ['warmer', 'another pair', 'my feet are cold', 'help me', 'cold', 'missing', 'on my feet', 'now'],
  gown: ['another one', 'warmer', 'change it', 'help me', 'tie it', 'clean one', 'cold', 'now'],
  'lip balm': ['more', 'my lips are dry', 'help me', 'a little', 'again', 'dry', 'chapstick', 'now'],
  tissue: ['more', 'a box', 'help me', 'my nose', 'another one', 'a few', 'here', 'now'],
  cold: ['blanket', 'warmer', 'socks', 'too cold', 'hot drink', 'help me', 'cover me', 'now'],
  hot: ['cooler', 'water', 'fan', 'too hot', 'ice', 'help me', 'blanket off', 'now'],
  itchy: ['lotion', 'a little', 'my arm', 'my back', 'help me', 'medicine', 'stop it', 'now'],
  dizzy: ['sit down', 'lie down', 'a little', 'help me', 'get the nurse', 'slowly', 'water', 'now'],
  tired: ['rest', 'lie down', 'sleep', 'a little', 'a nap', 'blanket', 'sit here', 'now'],
  radio: ['turn it up', 'volume down', 'tonight', 'news', 'music', 'quieter', 'a little', 'now'],
  movie: ['tonight', 'on TV', 'with you', 'volume up', 'what movie', 'start it', 'comedy', 'now'],
  news: ['on TV', 'tonight', 'volume up', 'what channel', 'the weather', 'turn it up', 'now', 'later'],
  show: ['on TV', 'tonight', 'what show', 'volume up', 'next one', 'change channel', 'now', 'later'],
  book: ['read to me', 'tonight', 'with you', 'my book', 'another one', 'glasses', 'a story', 'now'],
  phone: ['my phone', 'charger', 'where is it', 'bring it', 'text them', 'volume up', 'help me', 'now'],
  charger: ['my phone', 'where is it', 'plug it in', 'bring it', 'the cord', 'help me', 'need it', 'now'],
  'turn on': ['the TV', 'the lights', 'music', 'please', 'now', 'basketball', 'the fan', 'thank you'],
  'turn off': ['the TV', 'the lights', 'the noise', 'please', 'now', 'thank you', 'quieter', 'for now'],
  lights: ['turn them up', 'too bright', 'dimmer', 'night', 'dark', 'brighter', 'help me', 'now'],
  window: ['open it', 'close it', 'too bright', 'cold', 'curtains', 'a little', 'help me', 'now'],
  curtains: ['open them', 'close them', 'too bright', 'dark', 'a little', 'help me', 'night', 'now'],
  door: ['open it', 'close it', 'shut it', 'a little', 'help me', 'locked', 'quiet', 'now'],
  quiet: ['too loud', 'volume down', 'the TV', 'softer', 'help me', 'lights', 'now', 'later'],
  'too loud': ['volume down', 'quieter', 'the TV', 'turn it down', 'help me', 'sorry', 'now', 'later'],
  bright: ['too bright', 'lights', 'curtains', 'dimmer', 'close them', 'dark', 'help me', 'now'],
  dark: ['lights', 'too dark', 'a little light', 'help me', 'night', 'brighter', 'now', 'later'],
  'lie down': ['please', 'slowly', 'flat', 'a little', 'pillow', 'blanket', 'rest', 'now'],
  happy: ['today', 'so much', 'with you', 'smile', 'glad', 'very', 'tonight', 'now'],
  sad: ['today', 'a little', 'hug', 'with you', 'sorry', 'talk', 'it is okay', 'now'],
  worried: ['a little', 'about what', 'talk', 'it is okay', 'with you', 'the doctor', 'today', 'hug'],
  scared: ['a little', 'hug', 'with you', 'it is okay', 'stay', 'the nurse', 'today', 'talk'],
  frustrated: ['a little', 'sorry', 'it is okay', 'talk', 'with you', 'today', 'help me', 'now'],
  grateful: ['thank you', 'so much', 'today', 'for you', 'with you', 'very', 'glad', 'tonight'],
  proud: ['of you', 'today', 'so much', 'very', 'with you', 'smile', 'tonight', 'now'],
  bored: ['a little', 'TV', 'a game', 'talk', 'with you', 'music', 'book', 'tonight'],
  lonely: ['a little', 'visit', 'call someone', 'with you', 'hug', 'talk', 'today', 'stay'],
  confused: ['a little', 'say again', 'explain', 'about what', 'help me', 'the doctor', 'today', 'slowly'],
  calm: ['now', 'better', 'a little', 'with you', 'music', 'quiet', 'today', 'okay'],
  overwhelmed: ['a little', 'quiet', 'break', 'with you', 'too much', 'help me', 'today', 'calm'],
  'good morning': ['to you', 'coffee', 'breakfast', 'today', 'glad you are here', 'sunshine', 'smile', 'now'],
  'good night': ['sleep well', 'love you', 'lights', 'quiet', 'sweet dreams', 'blanket', 'hug', 'now'],
  "glad you're here": ['thank you', 'so much', 'stay', 'with you', 'today', 'love you', 'visit', 'smile'],
  visit: ['today', 'tonight', 'later', 'tomorrow', 'stay', 'longer', 'soon', 'come back'],
  hug: ['another one', 'with you', 'tight', 'love you', 'today', 'a little', 'me too', 'now'],
  smile: ['for me', 'with you', 'today', 'I see you', 'again', 'love you', 'glad', 'now'],
  laugh: ['with you', 'again', 'that is funny', 'today', 'more', 'love you', 'smile', 'now'],
  pray: ['with you', 'tonight', 'together', 'a little', 'quietly', 'today', 'again', 'amen'],
  home: ['go home', 'miss it', 'soon', 'today', 'tonight', 'when', 'with you', 'tomorrow'],
  room: ['my room', 'quiet', 'lights', 'this one', 'cold', 'door', 'tonight', 'now'],
  hallway: ['the hallway', 'lights', 'help me', 'walk', 'wheelchair', 'slowly', 'outside', 'now'],
  outside: ['a little', 'fresh air', 'with you', 'soon', 'walk', 'not now', 'today', 'now'],
  chair: ['this one', 'sit', 'by the window', 'help me', 'comfortable', 'another one', 'here', 'now'],
  bed: ['my bed', 'lie down', 'blanket', 'pillow', 'sit up', 'comfortable', 'tonight', 'now'],
  hospital: ['here', 'go home', 'the doctor', 'the nurse', 'today', 'when', 'soon', 'tired'],
  therapy: ['today', 'later', 'when', 'tomorrow', 'soon', 'how long', 'tired', 'done'],
  today: ['this morning', 'tonight', 'what time', 'after lunch', 'tomorrow', 'with you', 'soon', 'now'],
  tonight: ['the game', 'on TV', 'basketball', 'who won', "what's the score", 'later', 'tomorrow', 'now'],
  tomorrow: ['morning', 'what time', 'the game', 'therapy', 'visit', 'soon', 'tonight', 'later'],
  later: ['tonight', 'today', 'tomorrow', 'soon', 'not now', 'after a while', 'what time', 'okay'],
  soon: ['today', 'tonight', 'very soon', 'in a minute', 'not now', 'what time', 'later', 'now'],
  now: ['right now', 'please', 'not later', 'today', 'thank you', 'a little', 'soon', 'okay'],
  morning: ['this morning', 'coffee', 'breakfast', 'today', 'early', 'good morning', 'soon', 'now'],
  afternoon: ['this afternoon', 'lunch', 'today', 'later', 'soon', 'visit', 'nap', 'now'],
  evening: ['tonight', 'dinner', 'this evening', 'later', 'soon', 'the game', 'quiet', 'now'],
  night: ['tonight', 'good night', 'sleep', 'lights', 'quiet', 'late', 'blanket', 'now'],
  weekend: ['this weekend', 'saturday', 'sunday', 'visit', 'the game', 'later', 'home', 'tomorrow'],
  yesterday: ['last night', 'the game', 'who won', 'morning', 'it was good', 'again', 'today', 'later'],
  'next week': ['monday', 'soon', 'therapy', 'visit', 'the game', 'later', 'what day', 'tomorrow'],
  wait: ['a minute', 'a little', 'please', 'right now', 'not long', 'here', 'okay', 'soon'],
  early: ['this morning', 'too early', 'today', 'a little', 'tomorrow', 'soon', 'now', 'okay'],
  late: ['tonight', 'too late', 'a little', 'today', 'sorry', 'soon', 'now', 'okay'],
};

function topicRuleList(key, leads) {
  const last = key.split(' ').pop();
  const seen = new Set([key]);
  const out = [];
  const push = (phrase) => {
    const cleaned = String(phrase || '').trim();
    const norm = normalizeKey(cleaned);
    if (!norm || seen.has(norm)) return;
    const words = norm.split(' ');
    if (words[0] === last) return;
    if (TOPIC_INCOMPLETE_TAIL.has(words[words.length - 1])) return;
    seen.add(norm);
    out.push(cleaned);
  };
  for (const phrase of leads || []) push(phrase);
  for (const phrase of TOPIC_RULE_FILLERS) push(phrase);
  return out.slice(0, 12);
}

function ensureRuleIncludes(key, phrases) {
  if (!Array.isArray(PREDICTION_RULES[key])) PREDICTION_RULES[key] = [];
  const list = PREDICTION_RULES[key];
  const seen = new Set(list.map(normalizeKey));
  for (const phrase of phrases) {
    const norm = normalizeKey(phrase);
    if (!norm || seen.has(norm)) continue;
    list.push(phrase);
    seen.add(norm);
  }
}

for (const board of [SPORTS_BOARD, FOOD_BOARD, COMFORT_BOARD, ENTERTAINMENT_BOARD, FEELINGS_BOARD, PLACES_BOARD]) {
  for (const item of board) {
    const key = normalizeKey(item.text);
    if (Array.isArray(PREDICTION_RULES[key]) && PREDICTION_RULES[key].length > 0) continue;
    PREDICTION_RULES[key] = topicRuleList(key, TOPIC_LEADS[key]);
  }
}
ensureRuleIncludes('basketball', ['game', 'tonight', 'on TV', 'who won', "what's the score"]);
ensureRuleIncludes('coffee', ['please', 'hot', 'iced', 'with cream', 'not now']);

const NATURAL_ENDINGS = [
  'please', 'now', 'right now', 'later',
  'today', 'tonight', 'with you', 'and',
  'but', 'thank you', 'soon', 'again',
  'tomorrow', 'this morning', 'this afternoon', 'yes',
  'no', 'maybe', 'help me', 'wait',
  'or', 'too', 'for me', 'with me',
  'here', 'there', 'in a minute', 'okay',
];

const GRAMMAR_DO_MODAL_AUXILIARIES = new Set([
  'will', 'can', 'could', 'would', 'should', 'must', 'may', 'might',
  'do', 'did', 'does',
  "can't", "won't", "don't", "didn't", "doesn't", "wouldn't", "couldn't", "shouldn't",
]);

const GRAMMAR_BE_AUXILIARIES = new Set([
  'is', 'are', 'was', 'were', 'am',
  "isn't", "aren't", "wasn't", "weren't",
]);

const GRAMMAR_HAVE_AUXILIARIES = new Set([
  'have', 'has', 'had', "haven't", "hasn't",
]);

const GRAMMAR_AUXILIARIES = new Set([
  ...GRAMMAR_DO_MODAL_AUXILIARIES,
  ...GRAMMAR_BE_AUXILIARIES,
  ...GRAMMAR_HAVE_AUXILIARIES,
]);

const GRAMMAR_SUBJECT_PRONOUNS = new Set(['i', 'you', 'we', 'he', 'she', 'they', 'it']);

const GRAMMAR_ARTICLES_POSSESSIVES = new Set([
  'the', 'a', 'an', 'my', 'your', 'our', 'his', 'her', 'their',
]);

const GRAMMAR_PREPOSITIONS = new Set([
  'to', 'for', 'with', 'in', 'on', 'about', 'at', 'from',
]);

const GRAMMAR_SUBJECTS = [
  'I', 'you', 'we', 'the', 'he', 'she', 'they', 'it',
  'the doctor', 'the nurse', 'therapy', 'Dad', 'Mom', 'Cindy',
  'Brett', 'Michael', 'dinner', 'lunch', 'my medicine', 'everyone',
  'someone', 'anyone', 'this', 'that',
];

const GRAMMAR_SUBJECTS_3SG = [
  'it', 'he', 'she', 'the', 'that', 'this', 'the doctor', 'the nurse',
  'therapy', 'Dad', 'Mom', 'Cindy', 'Brett', 'Michael', 'dinner', 'lunch',
  'my medicine', 'everyone', 'someone', 'anyone', 'the game', 'the bill', 'the test', 'the food',
];

const GRAMMAR_SUBJECTS_PL = [
  'you', 'we', 'they', 'the', 'the kids', 'the doctors', 'the nurses', 'the results',
  'my glasses', 'my shoes', 'my things', 'visitors', 'Dad and Mom', 'everyone',
  'my vitals', 'my meds', 'those', 'these', 'the plans', 'the options',
  'we ready', 'you okay', 'they coming', 'they ready',
];

const GRAMMAR_SUBJECTS_1SG = [
  'I', 'I okay', 'I ready', 'I going home', 'I staying', 'I next',
  'I supposed to', 'I doing okay', 'I allowed to', 'I finished', 'I waiting', 'I leaving',
  'I late', 'I early', 'I done', 'I sleeping', 'I hungry', 'I thirsty',
  'I cold', 'I hot', 'I safe', 'I fine', 'I right', 'I in trouble',
];

const GRAMMAR_ACTION_VERBS = [
  'go home', 'eat', 'drink', 'know', 'get', 'see',
  'have', 'feel better', 'talk', 'start', 'come back', 'be ready',
  'call', 'check on', 'help', 'rest', 'sleep', 'sit up',
  'lie down', 'watch', 'listen', 'wait', 'leave', 'pay',
];

const GRAMMAR_NP_ACTION_VERBS = [
  'come', 'be here', 'be back', 'start', 'call', 'be ready',
  'help', 'work', 'arrive', 'stop', 'wear off', 'check on me',
  'talk to me', 'finish', 'end', 'get better', 'happen', 'change',
  'leave', 'get here', 'be done', 'show up', 'come by', 'tell us',
];

const GRAMMAR_WH_WORDS = new Set(['when', 'what', 'where', 'who', 'why', 'how']);
const GRAMMAR_COPULA_COMPLETE_WH = new Set(['what', 'where', 'who', 'how']);

const GRAMMAR_SUBJECT_NOUNS = new Set([
  'doctor', 'nurse', 'therapist', 'pharmacist', 'staff', 'team',
  'therapy', 'dinner', 'lunch', 'breakfast', 'food', 'meal', 'snack', 'coffee', 'juice', 'water', 'ice',
  'medicine', 'meds', 'medication', 'pill', 'pills', 'iv',
  'game', 'basketball', 'movie', 'music', 'news', 'tv', 'radio',
  'test', 'tests', 'results', 'scan', 'xray', 'x-ray', 'lab', 'labs', 'report', 'chart',
  'bill', 'bills', 'insurance', 'ride', 'bus', 'car', 'house', 'home',
  'pain', 'fever', 'swelling', 'headache', 'nausea', 'bleeding', 'cough', 'dizziness',
  'discharge', 'surgery', 'procedure', 'appointment', 'visitors', 'guests', 'family', 'kids',
  'machine', 'alarm', 'monitor', 'lights', 'fan', 'ac', 'door', 'phone', 'remote', 'glasses', 'blanket', 'pillow', 'bed', 'chair', 'restroom',
  'shift', 'weather', 'rain', 'package', 'mail',
  'everyone', 'everybody', 'someone', 'somebody', 'anyone', 'anybody', 'nobody',
  'everything', 'something', 'anything', 'nothing',
  'this', 'that', 'these', 'those',
  'girl', 'friend', 'dad', 'mom',
]);

const GRAMMAR_HAVE_PARTICIPLES = [
  'seen', 'called', 'checked on', 'eaten', 'had water', 'taken medicine',
  'heard', 'talked to', 'been waiting', 'asked', 'told them', 'paid',
  'slept', 'found it', 'finished', 'tried', 'gone', 'read',
  'seen the nurse', 'seen the doctor', 'spoken to', 'left', 'ready', 'done',
];

const GRAMMAR_BE_PREDICATES = [
  'coming', 'here', 'okay', 'ready', 'better', 'tired',
  'hungry', 'thirsty', 'waiting', 'calling', 'leaving', 'late',
  'busy', 'fine', 'good', 'sick', 'home', 'sleeping',
  'awake', 'outside', 'at home', 'at work', 'done', 'safe',
];

const GRAMMAR_OBJECT_PRONOUN_TRIGGERS = new Set([
  'call', 'check', 'tell', 'ask', 'love', 'miss', 'see', 'help', 'thank', 'text',
  'told', 'called', 'helped', 'saw', 'with', 'for', 'to', 'about', 'on', 'from',
]);

const GRAMMAR_NOUNS = [
  'doctor', 'nurse', 'restroom', 'medicine', 'game', 'TV',
  'phone', 'glasses', 'blanket', 'pillow', 'bed', 'food',
  'water', 'bill', 'house', 'remote', 'therapy', 'test',
  'results', 'dinner', 'lunch', 'head', 'back', 'leg',
];

const GRAMMAR_INFINITIVE_VERBS = [
  'go home', 'go', 'eat', 'drink', 'rest', 'sleep',
  'sit up', 'lie down', 'call', 'check on', 'watch', 'listen',
  'talk', 'pay', 'use restroom', 'get up', 'take medicine', 'help',
  'stay', 'wait', 'leave', 'ask', 'tell', 'see the doctor',
];

const GRAMMAR_PREPOSITION_OBJECTS = [
  'me', 'you', 'the nurse', 'the doctor', 'Dad', 'Mom',
  'water', 'medicine', 'food', 'dinner', 'lunch', 'the restroom',
  'TV', 'the game', 'my phone', 'my glasses', 'my bed', 'home',
  'the house', 'the bill', 'therapy', 'a blanket', 'my head', 'my back',
];

const GRAMMAR_INVERTED_AUX_WORDS = new Set([
  'are', 'is', 'am', 'was', 'were',
  'can', 'could', 'will', 'would', 'should',
  'do', 'does', 'did',
  'have', 'has', 'had',
]);

const GRAMMAR_WH_MODIFIERS = new Set([
  'time', 'long', 'much', 'many', 'often', 'soon', 'far',
  'day', 'channel', 'color', 'kind', 'size', 'one',
]);

const GRAMMAR_DEMONSTRATIVES = new Set(['this', 'that', 'these', 'those']);

const GRAMMAR_DECLARATIVE_SUBJECT_STARTER_RULES = new Set([
  'i', 'you', 'we', 'they', 'he', 'she', 'it', 'this', 'that',
]);

const GRAMMAR_OBJECT_PRONOUN_WORDS = new Set(['you', 'me', 'him', 'her', 'them', 'us']);

const GRAMMAR_OBJECT_PRONOUN_PREV = new Set([
  'tell', 'call', 'help', 'see', 'ask', 'thank', 'love', 'miss',
  'with', 'for', 'to', 'about', 'check', 'text', 'told', 'called',
  'helped', 'saw', 'on', 'from', 'at', 'by', 'give', 'show',
  'bring', 'hand', 'watch', 'listen', 'join', 'visit', 'meet', 'pay',
  'hear', 'get', 'keep', 'find', 'leave', 'need', 'want',
]);

const GRAMMAR_TEMPORAL_SUBJECTS = new Set([
  'tomorrow', 'today', 'tonight', 'yesterday', 'morning', 'afternoon', 'evening',
]);

const GRAMMAR_DECL_BE_PREDICATES = [
  'okay', 'here', 'ready', 'going to', 'coming', 'good',
  'fine', 'better', 'late', 'busy', 'tired', 'home',
  'waiting', 'calling', 'leaving', 'on the way', 'nice', 'helpful',
  'sleeping', 'awake', 'outside', 'at home', 'done', 'safe',
];

const GRAMMAR_DECL_BE_PAST_PREDICATES = [
  'here', 'okay', 'fine', 'good', 'better', 'tired',
  'late', 'busy', 'sleeping', 'waiting', 'calling', 'leaving',
  'at home', 'at work', 'outside', 'sick', 'nice', 'helpful',
  'in pain', 'cold', 'hot', 'right', 'done', 'safe',
];

const GRAMMAR_DECL_EXISTENTIAL_BE = [
  'a problem', 'something', 'someone here', 'pain', 'water', 'food',
  'a call', 'a message', 'no rush', 'time', 'good news', 'nothing',
  'visitors', 'a nurse', 'a doctor', 'results', 'questions', 'a bill',
  'a game on', 'no answer', 'help', 'medicine', 'options', 'updates',
];

const GRAMMAR_DECL_MODAL_VERBS = [
  'be', 'be okay', 'be here', 'be back', 'be ready', 'be better',
  'go', 'go home', 'come', 'come back', 'call', 'check on',
  'help', 'wait', 'stay', 'leave', 'eat', 'drink',
  'rest', 'sleep', 'talk', 'know', 'try', 'work',
];

const GRAMMAR_DECL_HAVE_COMPLEMENTS = [
  'to go', 'to call', 'to wait', 'time', 'it', 'news',
  'a question', 'food', 'water', 'medicine', 'been waiting', 'been here',
  'called', 'left', 'my phone', 'my glasses', 'pain', 'enough',
  'to rest', 'to leave', 'to pay', 'trouble', 'the results', 'company',
];

const GRAMMAR_DECL_DO_COMPLEMENTS = [
  'not', 'it', 'that', 'well', 'better', 'great',
  'not know', 'not want', 'not work', 'not help', 'not hurt', 'not matter',
  'a good job', 'so much', 'okay', 'fine',
  'good', 'enough', 'already', 'too much', 'understand', 'agree',
  'everything', 'anything',
];

const GRAMMAR_POST_OBJECT_PRONOUN = [
  'now', 'right now', 'later', 'today', 'tonight', 'tomorrow',
  'soon', 'please', 'thank you', 'so much', 'about', 'again',
  'here', 'always', 'with this', 'when ready', 'when you can', 'back',
  'something', 'a question', 'for help', 'the news', 'to call', 'hi',
];

const GRAMMAR_3SG_AUXILIARIES = new Set([
  'is', 'was', 'has', 'does', "isn't", "wasn't", "hasn't", "doesn't",
]);

const GRAMMAR_PL_AUXILIARIES = new Set([
  'are', 'were', "aren't", "weren't",
]);

function getAuxType(word) {
  if (GRAMMAR_DO_MODAL_AUXILIARIES.has(word)) return 'do_modal';
  if (GRAMMAR_HAVE_AUXILIARIES.has(word)) return 'have';
  if (GRAMMAR_BE_AUXILIARIES.has(word)) return 'be';
  return null;
}

function isInterrogativeAuxAt(words, auxIdx, auxType, { allowCopulaCompleteWh = false } = {}) {
  if (!Array.isArray(words) || auxIdx < 0 || auxIdx >= words.length) return false;
  const auxWord = words[auxIdx].toLowerCase();
  const prev = auxIdx > 0 ? words[auxIdx - 1].toLowerCase() : '';
  const first = words[0].toLowerCase();
  if (auxWord.includes("n't") && auxIdx > 0 && !GRAMMAR_WH_WORDS.has(prev)) {
    return false;
  }
  const inQuestionPos =
    auxIdx === 0 ||
    (auxIdx === 1 && prev === 'please') ||
    (auxIdx === 1 && GRAMMAR_WH_WORDS.has(prev)) ||
    (auxIdx === 2 && GRAMMAR_WH_WORDS.has(first) && GRAMMAR_WH_MODIFIERS.has(prev));
  if (!inQuestionPos) return false;
  if (!allowCopulaCompleteWh && auxType === 'be' && (GRAMMAR_COPULA_COMPLETE_WH.has(prev) || GRAMMAR_COPULA_COMPLETE_WH.has(first))) {
    return false;
  }
  return true;
}

function detectDeclarativeSubjectAuxContext(words, activePeopleSet = null) {
  if (!Array.isArray(words) || words.length < 2) return null;
  const lastIdx = words.length - 1;
  const lastWord = words[lastIdx].toLowerCase();
  const auxType = getAuxType(lastWord);
  if (!auxType) return null;
  if (isInterrogativeAuxAt(words, lastIdx, auxType, { allowCopulaCompleteWh: true })) {
    return null;
  }

  const prevWord = words[lastIdx - 1].toLowerCase();
  const isPastBe = lastWord === 'was' || lastWord === 'were' || lastWord === "wasn't" || lastWord === "weren't";

  // Existential "there is/are/was/were"
  if (prevWord === 'there' && auxType === 'be') {
    return { type: auxType, isPastBe, isExistential: true, wordCount: 2 };
  }

  // Case A: Subject pronoun, demonstrative, or temporal subject + aux
  if (
    GRAMMAR_SUBJECT_PRONOUNS.has(prevWord) ||
    GRAMMAR_DEMONSTRATIVES.has(prevWord) ||
    GRAMMAR_TEMPORAL_SUBJECTS.has(prevWord)
  ) {
    return { type: auxType, isPastBe, isExistential: false, wordCount: 2 };
  }

  // Case B: <article/possessive> <noun> + aux (e.g., "The doctor is", "My glasses are")
  if (words.length >= 3) {
    const prev2Word = words[lastIdx - 2].toLowerCase();
    if (GRAMMAR_ARTICLES_POSSESSIVES.has(prev2Word)) {
      const isNonNoun =
        GRAMMAR_ARTICLES_POSSESSIVES.has(prevWord) ||
        GRAMMAR_PREPOSITIONS.has(prevWord) ||
        GRAMMAR_AUXILIARIES.has(prevWord) ||
        GRAMMAR_WH_WORDS.has(prevWord) ||
        prevWord === 'and' ||
        prevWord === 'or' ||
        prevWord === 'not' ||
        prevWord === 'please';
      if (!isNonNoun) {
        return { type: auxType, isPastBe, isExistential: false, wordCount: 3 };
      }
    }
    // Case C: <2-word person name> + aux (e.g., "Aunt Bea is")
    if (activePeopleSet) {
      const twoWordPerson = normalizeKey(`${prev2Word} ${prevWord}`);
      if (activePeopleSet.has(twoWordPerson)) {
        return { type: auxType, isPastBe, isExistential: false, wordCount: 3 };
      }
    }
  }

  // Case D: <single-word person name> or <subject noun> + aux (e.g., "Dad is", "Therapy is")
  const isKnownPerson = Boolean(activePeopleSet && activePeopleSet.has(prevWord));
  if (isKnownPerson || GRAMMAR_SUBJECT_NOUNS.has(prevWord)) {
    return { type: auxType, isPastBe, isExistential: false, wordCount: 2 };
  }

  return null;
}

function detectObjectPronounContext(words) {
  if (!Array.isArray(words) || words.length < 2) return null;
  const lastWord = words[words.length - 1].toLowerCase();
  const prevWord = words[words.length - 2].toLowerCase();
  if (!GRAMMAR_OBJECT_PRONOUN_WORDS.has(lastWord)) return null;
  if (!GRAMMAR_OBJECT_PRONOUN_PREV.has(prevWord)) return null;
  return { prevWord, pronoun: lastWord, wordCount: 2 };
}

function detectAuxSubjectContext(words, activePeopleSet = null) {
  if (!Array.isArray(words) || words.length < 2) return null;
  const lastWord = words[words.length - 1].toLowerCase();
  const prevWord = words[words.length - 2].toLowerCase();

  // Case 1: <aux> <subject pronoun> (e.g. "When will I", "Can he", "Did you")
  const prevAuxType = getAuxType(prevWord);
  if (prevAuxType && GRAMMAR_SUBJECT_PRONOUNS.has(lastWord)) {
    return {
      type: prevAuxType,
      minRuleWords: 2,
      isNounPhrase: false,
      wordCount: words.length >= 3 && isInterrogativeAuxAt(words, words.length - 2, prevAuxType, { allowCopulaCompleteWh: true }) && GRAMMAR_WH_WORDS.has(words[words.length - 3].toLowerCase()) ? 3 : 2,
    };
  }

  // Case 2: <aux> <article/possessive> <noun> (e.g. "When will the doctor", "What did the nurse")
  if (words.length >= 3 && GRAMMAR_ARTICLES_POSSESSIVES.has(prevWord)) {
    const prev2Word = words[words.length - 3].toLowerCase();
    const prev2AuxType = getAuxType(prev2Word);
    const isNonNounTail =
      GRAMMAR_ARTICLES_POSSESSIVES.has(lastWord) ||
      GRAMMAR_PREPOSITIONS.has(lastWord) ||
      GRAMMAR_AUXILIARIES.has(lastWord) ||
      lastWord === 'and' ||
      lastWord === 'or' ||
      lastWord === 'not' ||
      lastWord === 'please';
    if (prev2AuxType && !isNonNounTail && isInterrogativeAuxAt(words, words.length - 3, prev2AuxType)) {
      return { type: prev2AuxType, minRuleWords: 3, isNounPhrase: true, wordCount: 3 };
    }
  }

  // Case 3: <aux> <2-word person name> (e.g. "When will Aunt Bea")
  if (words.length >= 3 && activePeopleSet) {
    const prev2Word = words[words.length - 3].toLowerCase();
    const prev2AuxType = getAuxType(prev2Word);
    const lastTwoKey = normalizeKey(`${prevWord} ${lastWord}`);
    if (prev2AuxType && activePeopleSet.has(lastTwoKey) && isInterrogativeAuxAt(words, words.length - 3, prev2AuxType)) {
      return { type: prev2AuxType, minRuleWords: 3, isNounPhrase: true, wordCount: 3 };
    }
  }

  // Case 4: <aux> <single noun / person> (e.g. "When will Dad", "When will therapy", "When will dinner")
  if (
    prevAuxType &&
    !GRAMMAR_ARTICLES_POSSESSIVES.has(lastWord) &&
    !GRAMMAR_PREPOSITIONS.has(lastWord) &&
    isInterrogativeAuxAt(words, words.length - 2, prevAuxType)
  ) {
    const isKnownPerson = Boolean(activePeopleSet && activePeopleSet.has(lastWord));
    if (isKnownPerson || GRAMMAR_SUBJECT_NOUNS.has(lastWord)) {
      return { type: prevAuxType, minRuleWords: 2, isNounPhrase: true, wordCount: 2 };
    }
  }

  return null;
}

function getGrammarFallback(words, activePeopleSet = null) {
  if (!Array.isArray(words) || words.length === 0) return null;
  const lastIdx = words.length - 1;
  const lastWord = words[lastIdx].toLowerCase();
  const prevWord = words.length >= 2 ? words[lastIdx - 1].toLowerCase() : '';

  const auxSubject = detectAuxSubjectContext(words, activePeopleSet);
  if (auxSubject) {
    if (auxSubject.type === 'do_modal') {
      return auxSubject.isNounPhrase ? GRAMMAR_NP_ACTION_VERBS : GRAMMAR_ACTION_VERBS;
    }
    if (auxSubject.type === 'have') {
      return GRAMMAR_HAVE_PARTICIPLES;
    }
    if (auxSubject.type === 'be') {
      return GRAMMAR_BE_PREDICATES;
    }
  }

  const declSubjAux = detectDeclarativeSubjectAuxContext(words, activePeopleSet);
  if (declSubjAux) {
    if (declSubjAux.type === 'be') {
      if (declSubjAux.isExistential) return GRAMMAR_DECL_EXISTENTIAL_BE;
      return declSubjAux.isPastBe ? GRAMMAR_DECL_BE_PAST_PREDICATES : GRAMMAR_DECL_BE_PREDICATES;
    }
    if (declSubjAux.type === 'do_modal') {
      if (lastWord === 'do' || lastWord === 'does' || lastWord === 'did' || lastWord === "don't" || lastWord === "doesn't" || lastWord === "didn't") {
        return GRAMMAR_DECL_DO_COMPLEMENTS;
      }
      return GRAMMAR_DECL_MODAL_VERBS;
    }
    if (declSubjAux.type === 'have') {
      return GRAMMAR_DECL_HAVE_COMPLEMENTS;
    }
  }

  const objPronoun = detectObjectPronounContext(words);
  if (objPronoun) {
    return GRAMMAR_POST_OBJECT_PRONOUN;
  }

  const lastAuxType = getAuxType(lastWord);
  if (lastAuxType) {
    const isInterrogative = isInterrogativeAuxAt(words, lastIdx, lastAuxType, { allowCopulaCompleteWh: true });
    if (isInterrogative) {
      if (lastWord === 'am') {
        return GRAMMAR_SUBJECTS_1SG;
      }
      if (GRAMMAR_3SG_AUXILIARIES.has(lastWord)) {
        return GRAMMAR_SUBJECTS_3SG;
      }
      if (GRAMMAR_PL_AUXILIARIES.has(lastWord)) {
        return GRAMMAR_SUBJECTS_PL;
      }
      return GRAMMAR_SUBJECTS;
    }
    // Non-interrogative aux after an unrecognized subject word: default to declarative complements
    if (lastAuxType === 'be') {
      const isPastBe = lastWord === 'was' || lastWord === 'were' || lastWord === "wasn't" || lastWord === "weren't";
      return isPastBe ? GRAMMAR_DECL_BE_PAST_PREDICATES : GRAMMAR_DECL_BE_PREDICATES;
    }
    if (lastAuxType === 'have') {
      return GRAMMAR_DECL_HAVE_COMPLEMENTS;
    }
    if (lastWord === 'do' || lastWord === 'does' || lastWord === 'did' || lastWord === "don't" || lastWord === "doesn't" || lastWord === "didn't") {
      return GRAMMAR_DECL_DO_COMPLEMENTS;
    }
    return GRAMMAR_DECL_MODAL_VERBS;
  }

  if (lastWord === 'her' && prevWord && GRAMMAR_OBJECT_PRONOUN_TRIGGERS.has(prevWord)) {
    return null;
  }
  if (GRAMMAR_ARTICLES_POSSESSIVES.has(lastWord)) {
    return GRAMMAR_NOUNS;
  }
  if (lastWord === 'to') {
    return GRAMMAR_INFINITIVE_VERBS;
  }
  if (GRAMMAR_PREPOSITIONS.has(lastWord)) {
    return GRAMMAR_PREPOSITION_OBJECTS;
  }
  return null;
}

function isIncompleteQuestion(rawWords, activePeopleSet = null) {
  if (!Array.isArray(rawWords) || rawWords.length === 0) return false;
  const lastWord = rawWords[rawWords.length - 1].toLowerCase();
  if (GRAMMAR_AUXILIARIES.has(lastWord)) return true;
  if (GRAMMAR_ARTICLES_POSSESSIVES.has(lastWord)) return true;
  if (GRAMMAR_PREPOSITIONS.has(lastWord)) return true;
  if (GRAMMAR_WH_WORDS.has(lastWord)) return true;
  if (lastWord === 'to' || lastWord === 'until') return true;
  const checkWords = lastWord === 'please' && rawWords.length >= 3 ? rawWords.slice(0, -1) : rawWords;
  const checkLast = checkWords[checkWords.length - 1].toLowerCase();
  if (checkWords.length >= 4) {
    const whWord = checkWords[checkWords.length - 3].toLowerCase();
    const detWord = checkWords[checkWords.length - 2].toLowerCase();
    if (
      GRAMMAR_WH_WORDS.has(whWord) &&
      GRAMMAR_ARTICLES_POSSESSIVES.has(detWord) &&
      !GRAMMAR_AUXILIARIES.has(checkLast) &&
      !GRAMMAR_PREPOSITIONS.has(checkLast)
    ) {
      return true;
    }
  }
  if (checkWords.length >= 3) {
    const prevCheck = checkWords[checkWords.length - 2].toLowerCase();
    if (
      GRAMMAR_WH_WORDS.has(prevCheck) &&
      !GRAMMAR_DEMONSTRATIVES.has(checkLast) &&
      (
        GRAMMAR_SUBJECT_PRONOUNS.has(checkLast) ||
        GRAMMAR_SUBJECT_NOUNS.has(checkLast) ||
        Boolean(activePeopleSet && activePeopleSet.has(checkLast))
      )
    ) {
      return true;
    }
  }
  const auxSubject = detectAuxSubjectContext(checkWords, activePeopleSet);
  if (auxSubject && (auxSubject.type === 'do_modal' || auxSubject.type === 'have')) {
    if (checkWords.length === 2 && GRAMMAR_DEMONSTRATIVES.has(checkLast)) {
      return false;
    }
    return true;
  }
  if (
    auxSubject &&
    auxSubject.type === 'be' &&
    auxSubject.isNounPhrase &&
    checkWords.length >= 3 &&
    ['is', 'are', 'was', 'were'].includes(checkWords[0].toLowerCase())
  ) {
    return true;
  }
  return false;
}

const QUESTION_STARTERS = new Set([
  'when', 'what', 'where', 'who', 'why', 'how',
  'can', 'could', 'will', 'would', 'should', 'may',
  'is', 'are', 'was', 'were',
  'do', 'did', 'does',
  'whose', 'which',
]);

const QUESTION_STARTER_PHRASES = new Set([
  'have you', 'have we', 'have they', 'have i',
]);

const KEEP_UPPER_WORDS = new Set(['i', "i'm", "i'll", "i've", "i'd", 'tv', 'ac', 'youtube', 'iv']);
const PROPER_NOUNS = new Map(DEFAULT_PEOPLE.filter(n => n !== 'Friend').map(n => [n.toLowerCase(), n]));
const DEFAULT_PEOPLE_KEYS = new Set(DEFAULT_PEOPLE.map(n => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ')));
const EN_PERSON_TRIGGERS = new Set([
  'call', 'to call', 'check on', 'to check on', 'checked on', 'tell', 'ask', 'text', 'see', 'talk to',
]);

export function normalizeKey(str) {
  return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizePeopleArray(list) {
  const out = [];
  const seen = new Set();
  if (!Array.isArray(list)) return out;
  for (const raw of list) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) continue;
    const norm = normalizeKey(trimmed);
    if (seen.has(norm)) continue;
    seen.add(norm);
    out.push(trimmed);
  }
  return out;
}

export function resolvePeopleList({ peopleList, customPeople } = {}) {
  if (Array.isArray(peopleList)) {
    return normalizePeopleArray(peopleList);
  }
  return normalizePeopleArray([
    ...(Array.isArray(customPeople) ? customPeople : []),
    ...DEFAULT_PEOPLE,
  ]);
}

function findPersonIndex(list, target) {
  if (typeof target === 'number') {
    return Number.isInteger(target) && target >= 0 && target < list.length ? target : -1;
  }
  const norm = normalizeKey(target);
  if (!norm) return -1;
  return list.findIndex(p => normalizeKey(p) === norm);
}

export function addPerson(peopleList, name) {
  const base = normalizePeopleArray(Array.isArray(peopleList) ? peopleList : DEFAULT_PEOPLE);
  const trimmed = String(name || '').trim();
  if (!trimmed) return base;
  const norm = normalizeKey(trimmed);
  if (base.some(p => normalizeKey(p) === norm)) return base;
  return [trimmed, ...base];
}

export function renamePerson(peopleList, target, newName) {
  const base = normalizePeopleArray(Array.isArray(peopleList) ? peopleList : DEFAULT_PEOPLE);
  const idx = findPersonIndex(base, target);
  const trimmed = String(newName || '').trim();
  if (idx === -1 || !trimmed) return base;
  const norm = normalizeKey(trimmed);
  if (base.some((p, i) => i !== idx && normalizeKey(p) === norm)) return base;
  const next = [...base];
  next[idx] = trimmed;
  return next;
}

export function movePerson(peopleList, target, direction) {
  const base = normalizePeopleArray(Array.isArray(peopleList) ? peopleList : DEFAULT_PEOPLE);
  const idx = findPersonIndex(base, target);
  if (idx === -1) return base;
  let delta = 0;
  if (direction === 'up' || direction === -1) delta = -1;
  else if (direction === 'down' || direction === 1) delta = 1;
  if (delta === 0) return base;
  const newIdx = idx + delta;
  if (newIdx < 0 || newIdx >= base.length) return base;
  const next = [...base];
  const [item] = next.splice(idx, 1);
  next.splice(newIdx, 0, item);
  return next;
}

export function removePerson(peopleList, target) {
  const base = normalizePeopleArray(Array.isArray(peopleList) ? peopleList : DEFAULT_PEOPLE);
  const idx = findPersonIndex(base, target);
  if (idx === -1) return base;
  return base.filter((_, i) => i !== idx);
}

export function resetPeopleList() {
  return [...DEFAULT_PEOPLE];
}

function matchesPersonTrigger(lastTileKey, suffixKeys, triggerSet) {
  if (triggerSet.has(lastTileKey)) return true;
  for (const key of suffixKeys) {
    if (triggerSet.has(key)) return true;
  }
  return false;
}

function buildProperNounEntries({ peopleList, customPeople } = {}, includeDefaultBase = true) {
  const singleWord = includeDefaultBase ? new Map(PROPER_NOUNS) : new Map();
  const multiWord = [];
  if (Array.isArray(peopleList) || Array.isArray(customPeople)) {
    const resolved = resolvePeopleList({ peopleList, customPeople });
    for (const raw of resolved) {
      const trimmed = String(raw || '').trim();
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      if (lower === 'friend' && trimmed === 'Friend') continue;
      const parts = trimmed.split(/\s+/).filter(Boolean);
      if (parts.length === 1) {
        singleWord.set(lower, trimmed);
      } else if (parts.length > 1) {
        multiWord.push({ parts, lowerParts: parts.map(p => p.toLowerCase()) });
      }
    }
  }
  multiWord.sort((a, b) => b.parts.length - a.parts.length);
  return { singleWord, multiWord };
}

function applyMultiWordProperNouns(rawWords, formattedWords, multiWord) {
  for (const { parts, lowerParts } of multiWord) {
    for (let i = 0; i <= rawWords.length - parts.length; i++) {
      let match = true;
      for (let j = 0; j < parts.length; j++) {
        if (rawWords[i + j].toLowerCase() !== lowerParts[j]) {
          match = false;
          break;
        }
      }
      if (match) {
        for (let j = 0; j < parts.length; j++) {
          formattedWords[i + j] = parts[j];
        }
      }
    }
  }
}

function classifyRole(text, activePeopleSet = null) {
  const k = normalizeKey(text);
  if (['restroom', 'the restroom', 'use restroom', 'to restroom', 'get nurse', 'get the nurse', 'the nurse', 'pain', 'in pain', 'i am in pain', 'medicine', 'need medicine', 'help me', 'urgently', 'is bad', 'call doctor'].includes(k)) {
    return 'urgent';
  }
  if (['please', 'thank you', 'yes', 'okay', 'good', 'better', "i'm okay", 'done'].includes(k)) {
    return 'polite';
  }
  if ((activePeopleSet && activePeopleSet.has(k)) || ['dad', 'mom', 'cindy', 'brett', 'michael', 'mason', 'ellie', 'logan', 'caydence', 'friend', 'girl', 'the doctor', 'doctor', 'family', 'her', 'him', 'them'].includes(k)) {
    return 'person';
  }
  if (['basketball', 'tv', 'the game', 'music', 'movie', 'the news'].includes(k)) {
    return 'topic';
  }
  if (['need', 'want', 'have', 'feel', 'am', 'go', 'call', 'watch', 'listen', 'pay', 'check on', 'to', 'help'].includes(k)) {
    return 'action';
  }
  return 'next';
}

export function paginateItems(items, page = 1, pageSize = 12) {
  const list = Array.isArray(items) ? items : [];
  const size = Number.isFinite(pageSize) && pageSize >= 1 ? Math.floor(pageSize) : 12;
  const totalItems = list.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / size));
  const rawPage = Number.isFinite(page) ? Math.floor(page) : 1;
  const safePage = Math.min(Math.max(1, rawPage), totalPages);
  const startIndex = (safePage - 1) * size;
  return {
    items: list.slice(startIndex, startIndex + size),
    page: safePage,
    pageSize: size,
    totalPages,
    totalItems,
    hasPrev: safePage > 1,
    hasNext: safePage < totalPages,
  };
}

function formatMatchedContext(words, wordCount) {
  const safeCount = Math.min(Math.max(1, wordCount), words.length);
  return words.slice(words.length - safeCount).join(' ');
}

function shouldSkipPredictionRuleKey(key, words, { auxSubject, declSubjAux, objPronoun }) {
  const wordCount = key.split(/\s+/).length;
  const minRuleWords = auxSubject ? auxSubject.minRuleWords : 0;
  if (minRuleWords > 0 && wordCount < minRuleWords) return true;

  if (wordCount === 1) {
    const auxType = getAuxType(key);
    if (
      (GRAMMAR_INVERTED_AUX_WORDS.has(key) || auxType !== null) &&
      (declSubjAux || !isInterrogativeAuxAt(words, words.length - 1, auxType, { allowCopulaCompleteWh: true }))
    ) {
      return true;
    }
    if (
      objPronoun &&
      (GRAMMAR_OBJECT_PRONOUN_WORDS.has(key) || GRAMMAR_DECLARATIVE_SUBJECT_STARTER_RULES.has(key))
    ) {
      return true;
    }
    if (words.length >= 2) {
      const prev = words[words.length - 2].toLowerCase();
      const prev2 = words.length >= 3 ? words[words.length - 3].toLowerCase() : '';
      if (key === 'tv' && prev === 'watch') {
        return true;
      }
      if (
        DEFAULT_PEOPLE_KEYS.has(key) &&
        (
          prev === 'tell' ||
          prev === 'call' ||
          prev === 'ask' ||
          prev === 'give' ||
          prev === 'bring' ||
          prev === 'help' ||
          (prev2 === 'check' && prev === 'on') ||
          (prev2 === 'talk' && prev === 'to') ||
          (prev === 'is' && (prev2 === 'how' || words.length === 2)) ||
          (GRAMMAR_ARTICLES_POSSESSIVES.has(prev) && words.length >= 3 && (prev2 === 'is' || prev2 === 'are' || prev2 === 'was' || prev2 === 'were'))
        )
      ) {
        return true;
      }
    }
  }

  if (
    words.length > wordCount &&
    /^(?:is|are|was|were)\s+/.test(key)
  ) {
    const prevBefore = words[words.length - wordCount - 1]?.toLowerCase() || '';
    if (prevBefore === 'how') {
      return true;
    }
  }

  if (
    (key === 'the doctor' || key === 'the nurse' || key === 'the game' || key === 'doctor' || key === 'nurse' || key === 'game') &&
    words.length > wordCount
  ) {
    let beforeIdx = words.length - wordCount - 1;
    if ((key === 'doctor' || key === 'nurse' || key === 'game') && beforeIdx >= 0 && words[beforeIdx].toLowerCase() === 'the') {
      beforeIdx -= 1;
    }
    const prevBefore = beforeIdx >= 0 ? (words[beforeIdx]?.toLowerCase() || '') : '';
    const prev2Before = beforeIdx >= 1 ? (words[beforeIdx - 1]?.toLowerCase() || '') : '';
    if (
      prevBefore === 'tell' ||
      prevBefore === 'ask' ||
      prevBefore === 'call' ||
      prevBefore === 'give' ||
      prevBefore === 'bring' ||
      prevBefore === 'help' ||
      (prev2Before === 'talk' && prevBefore === 'to') ||
      (prev2Before === 'check' && prevBefore === 'on') ||
      (prev2Before === 'waiting' && prevBefore === 'for') ||
      (prev2Before === 'how' && (prevBefore === 'is' || prevBefore === 'are' || prevBefore === 'was' || prevBefore === 'were'))
    ) {
      return true;
    }
  }

  return false;
}

function resolvePredictionContextLabel(cleanTokens, words, suffixKeys, options, {
  customRules,
  isPersonTrigger,
  isActivePerson,
  lastTileKey,
  auxSubject,
  declSubjAux,
  objPronoun,
}) {
  // 1. Custom rule match (longest suffix first)
  for (const key of suffixKeys) {
    if (Array.isArray(customRules[key]) && customRules[key].length > 0) {
      const wc = key.split(/\s+/).length;
      return formatMatchedContext(words, wc);
    }
  }

  // 2. Person trigger match
  if (isPersonTrigger) {
    const triggerKey = suffixKeys.find(k => EN_PERSON_TRIGGERS.has(k));
    if (triggerKey) {
      return formatMatchedContext(words, triggerKey.split(/\s+/).length);
    }
    return cleanTokens[cleanTokens.length - 1];
  }

  // 3. Explicit PREDICTION_RULES match (respecting aux & object-pronoun guards)
  for (const key of suffixKeys) {
    if (shouldSkipPredictionRuleKey(key, words, { auxSubject, declSubjAux, objPronoun })) continue;
    const list = PREDICTION_RULES[key];
    if (Array.isArray(list) && list.length > 0) {
      const wc = key.split(/\s+/).length;
      if (wc === 1) {
        const lastIdx = words.length - 1;
        const lastAuxType = getAuxType(key);
        if (lastAuxType && isInterrogativeAuxAt(words, lastIdx, lastAuxType, { allowCopulaCompleteWh: true })) {
          if (lastIdx === 1 && GRAMMAR_WH_WORDS.has(words[0].toLowerCase())) {
            return formatMatchedContext(words, 2);
          }
          if (lastIdx === 2 && GRAMMAR_WH_WORDS.has(words[0].toLowerCase()) && GRAMMAR_WH_MODIFIERS.has(words[1].toLowerCase())) {
            return formatMatchedContext(words, 3);
          }
        }
      }
      return formatMatchedContext(words, wc);
    }
  }

  // 4. Active person fallback
  if (!auxSubject && !declSubjAux && isActivePerson) {
    return cleanTokens[cleanTokens.length - 1];
  }

  // 4b. Custom tagged matrix vocabulary context (e.g. "pickleball", "pickleball is")
  const hasCustomVocab = hasCustomMatrixVocabToken(cleanTokens, options);
  if (hasCustomVocab) {
    const customMatrixCtx = getMatrixContextLabel(cleanTokens, options);
    if (customMatrixCtx) return customMatrixCtx;
  }

  // 4c. Layer 1 exact phrase & idiom match (when no grammar guard is active)
  if (!auxSubject && !declSubjAux && !objPronoun) {
    const phraseHits = getMatrixPhraseMatches(cleanTokens);
    if (phraseHits.length > 0 && phraseHits[0].matchedContext) {
      return phraseHits[0].matchedContext;
    }
  }

  // 5. Grammar context match
  if (auxSubject) {
    return formatMatchedContext(words, auxSubject.wordCount || 2);
  }
  if (declSubjAux) {
    return formatMatchedContext(words, declSubjAux.wordCount || 2);
  }
  if (objPronoun) {
    return formatMatchedContext(words, objPronoun.wordCount || 2);
  }

  // 6. Interrogative WH + aux fallback (e.g. "When might")
  const lastIdx = words.length - 1;
  const lastAuxType = getAuxType(words[lastIdx].toLowerCase());
  if (lastAuxType && isInterrogativeAuxAt(words, lastIdx, lastAuxType, { allowCopulaCompleteWh: true })) {
    if (lastIdx === 1 && GRAMMAR_WH_WORDS.has(words[0].toLowerCase())) {
      return formatMatchedContext(words, 2);
    }
    if (lastIdx === 2 && GRAMMAR_WH_WORDS.has(words[0].toLowerCase()) && GRAMMAR_WH_MODIFIERS.has(words[1].toLowerCase())) {
      return formatMatchedContext(words, 3);
    }
  }

  // 7. Semantic-Grammar matrix fallback context
  const matrixCtx = getMatrixContextLabel(cleanTokens, options);
  if (matrixCtx) return matrixCtx;

  return cleanTokens[cleanTokens.length - 1];
}

export function getPredictionContextLabel(tokens, options = {}) {
  const cleanTokens = (Array.isArray(tokens) ? tokens : [])
    .map(t => String(t || '').trim())
    .filter(Boolean);
  if (cleanTokens.length === 0) return '';

  const langCode = options.lang || 'en';
  if (langCode && langCode !== 'en' && LANGUAGE_PACKS[langCode]) {
    return cleanTokens[cleanTokens.length - 1];
  }

  const customRules = options.customRules || {};
  const customPeople = Array.isArray(options.customPeople) ? options.customPeople : [];
  const activePeople = resolvePeopleList({
    peopleList: options.peopleList,
    customPeople,
  });
  const activePeopleSet = new Set(activePeople.map(normalizeKey));

  const words = cleanTokens.join(' ').split(/\s+/).filter(Boolean);
  const suffixKeys = [];
  for (let n = Math.min(5, words.length); n >= 1; n--) {
    suffixKeys.push(normalizeKey(words.slice(-n).join(' ')));
  }
  const lastTileKey = normalizeKey(cleanTokens[cleanTokens.length - 1]);
  if (!suffixKeys.includes(lastTileKey)) suffixKeys.unshift(lastTileKey);

  const isPersonTrigger = matchesPersonTrigger(lastTileKey, suffixKeys, EN_PERSON_TRIGGERS);
  const isActivePerson = activePeopleSet.has(lastTileKey);
  const auxSubject = detectAuxSubjectContext(words, activePeopleSet);
  const declSubjAux = detectDeclarativeSubjectAuxContext(words, activePeopleSet);
  const objPronoun = detectObjectPronounContext(words);

  return resolvePredictionContextLabel(cleanTokens, words, suffixKeys, options, {
    customRules,
    isPersonTrigger,
    isActivePerson,
    lastTileKey,
    auxSubject,
    declSubjAux,
    objPronoun,
  });
}

export function getPredictions(tokens, options = {}) {
  const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 24;
  const customRules = options.customRules || {};
  const learnedTransitions = options.learnedTransitions || {};
  const customPeople = Array.isArray(options.customPeople) ? options.customPeople : [];
  const hasExplicitPeopleList = Array.isArray(options.peopleList);
  const activePeople = resolvePeopleList({
    peopleList: options.peopleList,
    customPeople,
  });
  const activePeopleSet = new Set(activePeople.map(normalizeKey));
  const removedDefaultPeople = hasExplicitPeopleList
    ? new Set([...DEFAULT_PEOPLE_KEYS].filter(k => !activePeopleSet.has(k)))
    : new Set();

  const cleanTokens = (Array.isArray(tokens) ? tokens : [])
    .map(t => String(t || '').trim())
    .filter(Boolean);

  if (cleanTokens.length === 0) {
    return DEFAULT_STARTERS.slice(0, limit);
  }

  const words = cleanTokens.join(' ').split(/\s+/).filter(Boolean);
  const lastWord = words.length > 0 ? normalizeKey(words[words.length - 1]) : '';
  const suffixKeys = [];
  for (let n = Math.min(5, words.length); n >= 1; n--) {
    suffixKeys.push(normalizeKey(words.slice(-n).join(' ')));
  }
  const lastTileKey = normalizeKey(cleanTokens[cleanTokens.length - 1]);
  if (!suffixKeys.includes(lastTileKey)) suffixKeys.unshift(lastTileKey);

  const isPersonTrigger = matchesPersonTrigger(lastTileKey, suffixKeys, EN_PERSON_TRIGGERS);
  const lowerWords = words.map(w => w.toLowerCase());
  const isHowIsTrigger =
    lowerWords.length >= 2 &&
    lowerWords[lowerWords.length - 2] === 'how' &&
    lowerWords[lowerWords.length - 1] === 'is';
  const isClauseStartIsTrigger =
    lastTileKey === 'is' &&
    (lowerWords.length === 1 || (lowerWords.length === 2 && lowerWords[0] === 'please'));
  const isFilterRemovedPeople = isPersonTrigger || isHowIsTrigger || isClauseStartIsTrigger;
  const isActivePerson = activePeopleSet.has(lastTileKey);
  const isHowIsSubjectPerson = (() => {
    if (lowerWords.length >= 3 && lowerWords[0] === 'how' && lowerWords[1] === 'is') {
      const rest = normalizeKey(lowerWords.slice(2).join(' '));
      if (activePeopleSet.has(rest)) return true;
      if (lowerWords.length >= 4 && GRAMMAR_ARTICLES_POSSESSIVES.has(lowerWords[2])) {
        const possessed = normalizeKey(lowerWords.slice(3).join(' '));
        if (activePeopleSet.has(possessed)) return true;
      }
    }
    return false;
  })();
  const isClauseStartIsSubjectPerson = (() => {
    if (lowerWords.length >= 2 && lowerWords[0] === 'is') {
      const rest = normalizeKey(lowerWords.slice(1).join(' '));
      if (activePeopleSet.has(rest)) return true;
      if (lowerWords.length >= 3 && GRAMMAR_ARTICLES_POSSESSIVES.has(lowerWords[1])) {
        const possessed = normalizeKey(lowerWords.slice(2).join(' '));
        if (activePeopleSet.has(possessed)) return true;
      }
    }
    return false;
  })();
  const isPainTrigger = isPainContextKey(lastTileKey, 'en');

  const seen = new Set();
  const results = [];
  const pushItem = (text, roleOverride = null, source = 'rule') => {
    const cleaned = String(text || '').trim();
    if (!cleaned) return;
    const norm = normalizeKey(cleaned);
    if (seen.has(norm) || norm === lastTileKey) return;
    // Prevent adjacent duplicate words (e.g., "to to", "the the", "you you")
    const firstCandWord = norm.split(/\s+/)[0] || '';
    if (source !== 'custom' && lastWord && firstCandWord === lastWord) return;
    if (isFilterRemovedPeople && source !== 'custom' && source !== 'people' && removedDefaultPeople.has(norm)) {
      return;
    }
    seen.add(norm);
    const entry = { text: cleaned, role: roleOverride || classifyRole(cleaned, activePeopleSet), source };
    if (source !== 'custom' && source !== 'people') {
      if (activePeopleSet.has(norm)) {
        entry.isPerson = true;
      } else {
        let cid = lookupConceptIdForText(cleaned, 'en', { preferPain: isPainTrigger });
        // core.have carries 1st-person singular declarative forms (e.g., es "tengo", de "habe"),
        // so only attach it to standalone declarative "I -> have".
        if (cid === 'core.have' && !(cleanTokens.length === 1 && lastTileKey === 'i')) {
          cid = null;
        }
        if (cid) entry.conceptId = cid;
      }
    } else if (source === 'people' && activePeopleSet.has(norm)) {
      entry.isPerson = true;
    }
    results.push(entry);
  };

  for (const key of suffixKeys) {
    const customList = customRules[key];
    if (Array.isArray(customList)) {
      for (const item of customList) pushItem(item, 'custom', 'custom');
    }
  }

  if (isPersonTrigger) {
    if (hasExplicitPeopleList) {
      for (const name of activePeople) pushItem(name, 'person', 'people');
    } else if (customPeople.length > 0) {
      for (const name of customPeople) pushItem(name, 'person', 'custom');
    }
  }

  for (const key of suffixKeys.slice(0, 2)) {
    const bucket = learnedTransitions[key];
    if (bucket && typeof bucket === 'object') {
      const sorted = Object.entries(bucket)
        .filter(([, count]) => Number(count) > 0)
        .sort((a, b) => b[1] - a[1]);
      for (const [nextPhrase] of sorted.slice(0, 4)) {
        pushItem(nextPhrase, null, 'learned');
      }
    }
  }

  if (isHowIsTrigger || isClauseStartIsTrigger) {
    const coreLeads = isHowIsTrigger ? HOW_IS_CORE_LEADS : IS_CORE_LEADS;
    for (const lead of coreLeads) pushItem(lead, null, 'rule');
    const personSource = hasExplicitPeopleList ? 'people' : 'rule';
    for (const name of activePeople) pushItem(name, 'person', personSource);
  }

  const auxSubject = detectAuxSubjectContext(words, activePeopleSet);
  const declSubjAux = detectDeclarativeSubjectAuxContext(words, activePeopleSet);
  const objPronoun = detectObjectPronounContext(words);

  for (const key of suffixKeys) {
    if (shouldSkipPredictionRuleKey(key, words, { auxSubject, declSubjAux, objPronoun })) continue;
    const list = PREDICTION_RULES[key];
    if (Array.isArray(list)) {
      for (const item of list) pushItem(item, null, 'rule');
    }
  }

  if (isHowIsSubjectPerson) {
    for (const item of HOW_IS_PERSON_FOLLOW_UPS) pushItem(item, null, 'rule');
  } else if (isClauseStartIsSubjectPerson) {
    for (const item of IS_PERSON_FOLLOW_UPS) pushItem(item, null, 'rule');
  } else if (!auxSubject && !declSubjAux && isActivePerson && !PREDICTION_RULES[lastTileKey]) {
    for (const item of DEFAULT_PERSON_FOLLOW_UPS) pushItem(item, null, 'rule');
  }

  const hasCustomVocab = hasCustomMatrixVocabToken(cleanTokens, options);
  const matrixCandidates = getMatrixPredictions(cleanTokens, {
    limit: limit * 2,
    learnedTransitions,
    vocab: options.vocab,
    customVocab: options.customVocab,
  });
  const isInterrogativeNounTail =
    Boolean(auxSubject) ||
    (lowerWords.length >= 3 && GRAMMAR_WH_WORDS.has(lowerWords[0]) && getAuxType(lowerWords[1]) !== null) ||
    (lowerWords.length >= 2 && getAuxType(lowerWords[0]) !== null && lowerWords[1] !== 'to');
  const canUseMatrixItem = (item) => {
    if (!item || item.layer === 3) return false; // direct learnedTransitions already emitted above
    const ctxKey = normalizeKey(item.matchedContext || '');
    if (ctxKey && shouldSkipPredictionRuleKey(ctxKey, words, { auxSubject, declSubjAux, objPronoun })) {
      return false;
    }
    if (
      item.layer === 2 &&
      item.slot &&
      (
        (isInterrogativeNounTail && /^noun(?::[^>]*)?$/.test(item.slot)) ||
        (item.slot.startsWith('noun:person') && (isHowIsSubjectPerson || isClauseStartIsSubjectPerson))
      )
    ) {
      return false;
    }
    return true;
  };

  // For newly tagged custom vocabulary words, let Semantic-Grammar Layer 2 lead
  // before generic grammar fallback while preserving PREDICTION_RULES & guards.
  if (hasCustomVocab) {
    for (const item of matrixCandidates) {
      if (results.length >= limit) break;
      if (!canUseMatrixItem(item)) continue;
      pushItem(item.text, null, item.source);
    }
  } else if (!auxSubject && !declSubjAux && !objPronoun) {
    // Layer 1 exact high-frequency phrases & idioms fill before generic fallback
    // when no interrogative/declarative/object-pronoun guard is active.
    for (const item of matrixCandidates) {
      if (results.length >= limit) break;
      if (item.layer !== 1 || !canUseMatrixItem(item)) continue;
      pushItem(item.text, null, item.source);
    }
  }

  const grammarFallback = getGrammarFallback(words, activePeopleSet);
  if (grammarFallback) {
    for (const item of grammarFallback) {
      if (results.length >= limit) break;
      pushItem(item, null, 'grammar');
    }
  }

  // Remaining Semantic-Grammar Transition Matrix candidates (Layers 1–2) fill
  // before generic NATURAL_ENDINGS fallback, respecting all grammar guards.
  for (const item of matrixCandidates) {
    if (results.length >= limit) break;
    if (!canUseMatrixItem(item)) continue;
    pushItem(item.text, null, item.source);
  }

  for (const ending of NATURAL_ENDINGS) {
    if (results.length >= limit) break;
    pushItem(ending, null, 'fallback');
  }

  return results.slice(0, limit);
}

export function formatSentence(tokens, options = {}) {
  const clean = (Array.isArray(tokens) ? tokens : [])
    .map(t => String(t || '').trim().replace(/…+$/g, '').trim())
    .filter(Boolean);
  if (clean.length === 0) return '';

  const { singleWord, multiWord } = buildProperNounEntries(options, true);
  const rawWords = clean.join(' ').split(/\s+/);
  const formattedWords = rawWords.map((w, idx) => {
    const lower = w.toLowerCase();
    if (KEEP_UPPER_WORDS.has(lower)) {
      if (lower === 'tv') return 'TV';
      if (lower === 'ac') return 'AC';
      if (lower === 'iv') return 'IV';
      if (lower === 'youtube') return 'YouTube';
      return 'I' + w.slice(1);
    }
    if (singleWord.has(lower)) {
      const prevLower = idx > 0 ? rawWords[idx - 1].toLowerCase() : '';
      if ((lower === 'dad' || lower === 'mom') && POSSESSIVE_DETERMINERS.has(prevLower)) {
        return lower;
      }
      return singleWord.get(lower);
    }
    if (idx === 0) {
      return w.charAt(0).toUpperCase() + w.slice(1);
    }
    return w;
  });

  if (multiWord.length > 0) {
    applyMultiWordProperNouns(rawWords, formattedWords, multiWord);
  }

  let sentence = formattedWords.join(' ').replace(/\s+([?.!,])/g, '$1').trim();
  const firstWord = rawWords[0].toLowerCase();
  const firstTwoWords = rawWords.length >= 2 ? `${firstWord} ${rawWords[1].toLowerCase()}` : '';
  const isQuestion = QUESTION_STARTERS.has(firstWord) || QUESTION_STARTER_PHRASES.has(firstTwoWords);
  if (!/[?.!]$/.test(sentence) && rawWords.length >= 2 && isQuestion) {
    const hasCustomPeople = Array.isArray(options.peopleList) || Array.isArray(options.customPeople);
    const activePeopleSet = hasCustomPeople
      ? new Set(resolvePeopleList(options).map(normalizeKey))
      : DEFAULT_PEOPLE_KEYS;
    if (normalizeKey(sentence) !== 'what up doc' && !isIncompleteQuestion(rawWords, activePeopleSet)) {
      sentence += '?';
    }
  }
  return sentence;
}

export function recordLearnedSentence(learnedTransitions, tokens) {
  const next = { ...(learnedTransitions || {}) };
  const clean = (Array.isArray(tokens) ? tokens : [])
    .map(t => String(t || '').trim())
    .filter(Boolean);
  for (let i = 0; i < clean.length - 1; i++) {
    const key = normalizeKey(clean[i]);
    const target = clean[i + 1];
    const bucket = { ...(next[key] || {}) };
    bucket[target] = (Number(bucket[target]) || 0) + 1;
    next[key] = bucket;
  }
  return next;
}

export const DEFAULT_TAB_IDS = ['starters', 'statements', 'questions', 'urgent', 'people', 'momma', 'tv', 'replies'];
export const TOPIC_BOARD_IDS = ['sports', 'food', 'comfort', 'entertainment', 'feelings', 'places'];

export const EN_UI = {
  placeholder: 'Tap any button below…',
  speak: 'Speak', undo: 'Undo', clear: 'Clear',
  recent: 'Recent', type: 'Type', night: 'Night', edit: 'Edit',
  nextWords: 'Next Words', afterPrefix: 'After',
  prevPage: 'Previous',
  nextPage: 'More Choices',
  pageLabel: 'Page {page} / {total}',
  testPhrase: 'Hello Momma, this voice is ready.',
  tabs: {
    starters: 'Home',
    statements: 'Statements',
    questions: 'Questions',
    urgent: 'Urgent',
    people: 'People',
    momma: 'Momma',
    tv: 'TV & Fun',
    replies: 'Replies',
    topics: 'Topics',
    sports: 'Sports & Games',
    food: 'Food & Drinks',
    comfort: 'Comfort & Body',
    entertainment: 'TV, Music & Room',
    feelings: 'Feelings & Social',
    places: 'Time & Places',
  },
  quickEditPeople: 'Quick Edit People',
  addPerson: 'Add',
  addPersonPlaceholder: 'Add person name…',
  renamePerson: 'Rename',
  moveUp: 'Move up',
  moveDown: 'Move down',
  removePerson: 'Remove',
  resetPeople: 'Reset to Defaults',
  resetPeopleConfirm: 'Confirm Reset',
  resetSettings: 'Reset to Defaults',
  resetSettingsPrompt: 'Reset all settings to defaults? Your saved words, people, and history will be kept.',
  resetSettingsConfirm: 'Confirm Reset',
  resetSettingsCancel: 'Cancel',
  resetSettingsDone: 'Settings reset to defaults',
  save: 'Save',
  cancel: 'Cancel',
  close: 'Close',
  emptyPeopleHint: 'No people saved yet. Add a name above.',
  topicsHub: 'Topics',
  topicsHubHint: 'Checked topics appear directly on the main tab bar. Unchecked topics stay cleanly inside Topics.',
  pinToTabbar: 'Pin Favorite Topics to Tab Bar (This Device)',
  unpinFromTabbar: 'Unpin from tab bar',
  pinnedToTabbar: 'Pinned',
  pinnedCount: '{count} pinned',
  fullscreenEnter: 'Enter full screen',
  fullscreenExit: 'Exit full screen',
  fullscreenIosFallback: 'For full screen: tap your browser\'s Share button → Add to Home Screen',
  fullscreenAndroidFallback: 'For full screen: open your browser menu → Add to Home screen',
  pain: {
    buttonLabel: 'Pain level',
    buttonAria: 'Pain level (0–10)',
    title: 'Pain Level (0–10)',
    instructions: 'Tap a face or a number from 0 to 10 to show your pain level.',
    noSelection: 'No pain level selected yet.',
    facesGroupLabel: 'Pain faces',
    numbersGroupLabel: 'Pain scale 0 to 10',
    sentenceTemplate: 'My pain is {n} out of 10.',
    spokenTemplate: 'My pain is {n} out of 10. {severity}',
    ariaTemplate: 'Pain {n} of 10, {severity}',
    faceAriaTemplate: '{caption}, pain {n} of 10, {severity}',
    repeat: 'Repeat',
    change: 'Change',
    close: 'Close',
    disclaimer: 'Self-report communication aid only. Not clinically validated and does not diagnose.',
    severityLabels: {
      none: 'No pain',
      mild: 'Mild pain',
      moderate: 'Moderate pain',
      severe: 'Severe pain',
    },
    faceCaptions: {
      face0: 'No pain',
      face1: 'A little pain',
      face2: 'Some pain',
      face3: 'More pain',
      face4: 'A lot of pain',
      face5: 'Worst pain',
    },
  },
};

function mergePainUi(basePain, overridePain) {
  const baseSeverity = basePain.severityLabels || {};
  const baseCaptions = basePain.faceCaptions || {};
  if (!overridePain || typeof overridePain !== 'object') {
    return {
      ...basePain,
      severityLabels: { ...baseSeverity },
      faceCaptions: { ...baseCaptions },
    };
  }
  const merged = { ...basePain };
  for (const [key, val] of Object.entries(overridePain)) {
    if (key === 'severityLabels' || key === 'faceCaptions') continue;
    if (typeof val === 'string' && val.trim()) {
      merged[key] = val;
    }
  }
  const mergedSeverity = { ...baseSeverity };
  if (overridePain.severityLabels && typeof overridePain.severityLabels === 'object') {
    for (const [k, v] of Object.entries(overridePain.severityLabels)) {
      if (typeof v === 'string' && v.trim()) mergedSeverity[k] = v;
    }
  }
  const mergedCaptions = { ...baseCaptions };
  if (overridePain.faceCaptions && typeof overridePain.faceCaptions === 'object') {
    for (const [k, v] of Object.entries(overridePain.faceCaptions)) {
      if (typeof v === 'string' && v.trim()) mergedCaptions[k] = v;
    }
  }
  merged.severityLabels = mergedSeverity;
  merged.faceCaptions = mergedCaptions;
  return merged;
}

export function getUiStrings(langCode = 'en') {
  if (!langCode || langCode === 'en' || !LANGUAGE_PACKS[langCode]) return EN_UI;
  const packUi = LANGUAGE_PACKS[langCode].ui;
  return {
    ...EN_UI,
    ...packUi,
    tabs: { ...EN_UI.tabs, ...(packUi?.tabs || {}) },
    pain: mergePainUi(EN_UI.pain, packUi?.pain),
  };
}

/**
 * Return localized category boards merged with per-device custom words & custom people.
 */
export function getLocalizedBoards(langCode = 'en', { customBoardWords = {}, customPeople = [], peopleList } = {}) {
  const ui = getUiStrings(langCode);
  const pack = langCode !== 'en' ? LANGUAGE_PACKS[langCode] : null;
  const resolvedPeople = resolvePeopleList({ peopleList, customPeople });
  const nurseLabel = pack?.peopleLabels?.nurse || 'Nurse';
  const doctorLabel = pack?.peopleLabels?.doctor || 'Doctor';
  const peopleItems = [
    ...resolvedPeople.map(name => ({ text: name, role: 'person' })),
    { text: nurseLabel, role: 'urgent', conceptId: 'people.nurse' },
    { text: doctorLabel, role: 'person', conceptId: 'people.doctor' },
  ];

  const baseBoards = {
    starters:      { label: ui.tabs.starters,      items: pack ? pack.starters : CATEGORY_BOARDS.starters.items },
    statements:    { label: ui.tabs.statements,    items: pack?.statements     || CATEGORY_BOARDS.statements.items },
    questions:     { label: ui.tabs.questions,     items: pack?.questions      || CATEGORY_BOARDS.questions.items },
    urgent:        { label: ui.tabs.urgent,        items: pack ? pack.urgent   : CATEGORY_BOARDS.urgent.items },
    people:        { label: ui.tabs.people,        items: peopleItems },
    momma:         { label: ui.tabs.momma,         items: pack?.momma || CATEGORY_BOARDS.momma.items },
    tv:            { label: ui.tabs.tv,            items: pack ? pack.tv       : CATEGORY_BOARDS.tv.items },
    replies:       { label: ui.tabs.replies,       items: pack ? pack.replies  : CATEGORY_BOARDS.replies.items },
    sports:        { label: ui.tabs.sports,        items: pack?.sports        || CATEGORY_BOARDS.sports.items },
    food:          { label: ui.tabs.food,          items: pack?.food          || CATEGORY_BOARDS.food.items },
    comfort:       { label: ui.tabs.comfort,       items: pack?.comfort       || CATEGORY_BOARDS.comfort.items },
    entertainment: { label: ui.tabs.entertainment, items: pack?.entertainment || CATEGORY_BOARDS.entertainment.items },
    feelings:      { label: ui.tabs.feelings,      items: pack?.feelings      || CATEGORY_BOARDS.feelings.items },
    places:        { label: ui.tabs.places,        items: pack?.places        || CATEGORY_BOARDS.places.items },
  };

  const merged = {};
  for (const [boardId, board] of Object.entries(baseBoards)) {
    const out = [];
    const seen = new Set();
    const pushUnique = (item) => {
      if (!item || !item.text) return;
      const k = normalizeKey(item.text);
      if (seen.has(k)) return;
      seen.add(k);
      out.push(item);
    };

    // Custom words added by user for this board appear first (per-device localStorage only)
    const boardCustoms = Array.isArray(customBoardWords?.[boardId]) ? customBoardWords[boardId] : [];
    for (const cw of boardCustoms) {
      pushUnique({
        text: String(cw.text || '').trim(),
        speakText: cw.speakText ? String(cw.speakText).trim() : undefined,
        instantSpeak: Boolean(cw.instantSpeak),
        role: cw.role || 'custom',
        isCustom: true,
      });
    }

    for (const item of board.items) pushUnique(item);
    merged[boardId] = { label: board.label, items: out };
  }
  return merged;
}

/**
 * Language-aware predictions wrapper: uses English PREDICTION_RULES for 'en',
 * and localized pack rules + endings for all other supported languages.
 */
export function getLocalizedPredictions(tokens, options = {}) {
  const langCode = options.lang || 'en';
  if (!langCode || langCode === 'en' || !LANGUAGE_PACKS[langCode]) {
    const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 24;
    const cleanTokens = (Array.isArray(tokens) ? tokens : []).map(t => String(t || '').trim()).filter(Boolean);
    if (cleanTokens.length === 0) {
      const boards = getLocalizedBoards('en', options);
      return boards.starters.items.slice(0, limit);
    }
    return getPredictions(tokens, options);
  }

  const pack = LANGUAGE_PACKS[langCode];
  const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 24;
  const customRules = options.customRules || {};
  const learnedTransitions = options.learnedTransitions || {};
  const customPeople = Array.isArray(options.customPeople) ? options.customPeople : [];
  const hasExplicitPeopleList = Array.isArray(options.peopleList);
  const activePeople = resolvePeopleList({
    peopleList: options.peopleList,
    customPeople,
  });
  const activePeopleSet = new Set(activePeople.map(normalizeKey));
  const removedDefaultPeople = hasExplicitPeopleList
    ? new Set([...DEFAULT_PEOPLE_KEYS].filter(k => !activePeopleSet.has(k)))
    : new Set();

  const cleanTokens = (Array.isArray(tokens) ? tokens : []).map(t => String(t || '').trim()).filter(Boolean);
  if (cleanTokens.length === 0) {
    const boards = getLocalizedBoards(langCode, options);
    return boards.starters.items.slice(0, limit);
  }

  const meta = getLanguageMeta(langCode);
  const noSpaces = Boolean(meta.noSpaces);
  const words = cleanTokens.join(' ').split(/\s+/).filter(Boolean);
  const lastWord = words.length > 0 ? normalizeKey(words[words.length - 1]) : '';
  const suffixSource = noSpaces ? cleanTokens : words;
  const suffixJoiner = noSpaces ? '' : ' ';
  const suffixKeys = [];
  for (let n = Math.min(5, suffixSource.length); n >= 1; n--) {
    const key = normalizeKey(suffixSource.slice(-n).join(suffixJoiner));
    if (key && !suffixKeys.includes(key)) suffixKeys.push(key);
  }
  const lastTileKey = normalizeKey(cleanTokens[cleanTokens.length - 1]);
  if (!suffixKeys.includes(lastTileKey)) suffixKeys.unshift(lastTileKey);

  const packTriggers = new Set(
    Array.isArray(pack.personTriggers) ? pack.personTriggers.map(normalizeKey) : []
  );
  const isPersonTrigger = matchesPersonTrigger(lastTileKey, suffixKeys, packTriggers);
  const isActivePerson = activePeopleSet.has(lastTileKey);
  const isPainTrigger = isPainContextKey(lastTileKey, langCode);
  const firstPersonSubjectKey = normalizeKey(getConceptTranslation('core.i', langCode)?.text);
  const isDeclarativeFirstPersonSubject =
    cleanTokens.length === 1 && Boolean(firstPersonSubjectKey) && lastTileKey === firstPersonSubjectKey;

  const seen = new Set();
  const results = [];
  const pushItem = (text, roleOverride = null, source = 'rule') => {
    const cleaned = String(text || '').trim();
    if (!cleaned) return;
    const norm = normalizeKey(cleaned);
    if (seen.has(norm) || norm === lastTileKey) return;
    // Prevent adjacent duplicate words (matching getPredictions), except pain-context
    // rule entries such as Hmong "Kuv mob" -> "mob heev" (pain.bad).
    const firstCandWord = norm.split(/\s+/)[0] || '';
    if (source !== 'custom' && !(isPainTrigger && source === 'rule') && lastWord && firstCandWord === lastWord) return;
    if (isPersonTrigger && source !== 'custom' && source !== 'people' && removedDefaultPeople.has(norm)) {
      return;
    }
    seen.add(norm);
    const entry = { text: cleaned, role: roleOverride || classifyRole(cleaned, activePeopleSet), source };
    if (source !== 'custom' && source !== 'people') {
      if (activePeopleSet.has(norm)) {
        entry.isPerson = true;
      } else {
        let cid = lookupConceptIdForText(cleaned, langCode, { preferPain: isPainTrigger });
        // core.have carries 1st-person singular declarative forms (e.g., es "tengo", de "habe", pt "tenho", fr "ai"),
        // so only attach it directly after that language's standalone declarative 1st-person subject (core.i).
        if (cid === 'core.have' && !isDeclarativeFirstPersonSubject) {
          cid = null;
        }
        if (cid) entry.conceptId = cid;
      }
    } else if (source === 'people' && activePeopleSet.has(norm)) {
      entry.isPerson = true;
    }
    results.push(entry);
  };

  for (const key of suffixKeys) {
    if (Array.isArray(customRules[key])) {
      for (const item of customRules[key]) pushItem(item, 'custom', 'custom');
    }
  }
  if (isPersonTrigger) {
    if (hasExplicitPeopleList) {
      for (const name of activePeople) pushItem(name, 'person', 'people');
    } else if (customPeople.length > 0) {
      for (const name of customPeople) pushItem(name, 'person', 'custom');
    }
  }
  for (const key of suffixKeys.slice(0, 2)) {
    const bucket = learnedTransitions[key];
    if (bucket && typeof bucket === 'object') {
      const sorted = Object.entries(bucket).filter(([, c]) => Number(c) > 0).sort((a, b) => b[1] - a[1]);
      for (const [nextPhrase] of sorted.slice(0, 4)) pushItem(nextPhrase, null, 'learned');
    }
  }
  for (const key of suffixKeys) {
    const list = pack.rules?.[key] || (!key.endsWith('…') ? pack.rules?.[`${key}…`] : null);
    if (Array.isArray(list)) {
      for (const item of list) pushItem(item, null, 'rule');
    }
  }
  if (isActivePerson && !pack.rules?.[lastTileKey]) {
    for (const item of (pack.personFollowUps || DEFAULT_PERSON_FOLLOW_UPS)) {
      pushItem(item, null, 'rule');
    }
  }
  for (const ending of (pack.endings || [])) {
    if (results.length >= limit) break;
    pushItem(ending, null, 'fallback');
  }
  return results.slice(0, limit);
}

export function formatLocalizedSentence(tokens, langCode = 'en', options = {}) {
  const meta = getLanguageMeta(langCode);
  if (!langCode || langCode === 'en') return formatSentence(tokens, options);
  const clean = (Array.isArray(tokens) ? tokens : [])
    .map(t => String(t || '').trim().replace(/…+$/g, '').trim())
    .filter(Boolean);
  if (clean.length === 0) return '';
  if (meta.noSpaces) {
    return clean.join('');
  }
  const { singleWord, multiWord } = buildProperNounEntries(options, false);
  const rawWords = clean.join(' ').split(/\s+/).filter(Boolean);
  const formattedWords = rawWords.map((w, idx) => {
    const lower = w.toLowerCase();
    if (singleWord.has(lower)) {
      const prevLower = idx > 0 ? rawWords[idx - 1].toLowerCase() : '';
      if ((lower === 'dad' || lower === 'mom') && POSSESSIVE_DETERMINERS.has(prevLower)) {
        return lower;
      }
      return singleWord.get(lower);
    }
    if (idx === 0) {
      return w.charAt(0).toUpperCase() + w.slice(1);
    }
    return w;
  });
  if (multiWord.length > 0) {
    applyMultiWordProperNouns(rawWords, formattedWords, multiWord);
  }
  return formattedWords.join(' ').replace(/\s+([?.!,؟])/g, '$1').trim();
}

// === Offline Canonical Two-Way Translation Engine (10 x 10 = 90 pairs, zero cloud) ===
const FORWARD_BOARD_ORDER = ['urgent', 'tv', 'replies', 'statements', 'questions', 'starters', 'people', ...TOPIC_BOARD_IDS];
const REVERSE_BOARD_ORDER = ['people', 'tv', 'replies', 'statements', 'questions', 'starters', 'urgent', ...TOPIC_BOARD_IDS];

function getRawBoardItemsForLang(langCode, boardId) {
  if (langCode === 'en') {
    if (boardId === 'people') return CATEGORY_BOARDS.people.items;
    return CATEGORY_BOARDS[boardId]?.items || [];
  }
  const pack = LANGUAGE_PACKS[langCode];
  if (!pack) return [];
  if (boardId === 'people') {
    return [
      { text: pack.peopleLabels?.nurse || 'Nurse', role: 'urgent', conceptId: 'people.nurse' },
      { text: pack.peopleLabels?.doctor || 'Doctor', role: 'person', conceptId: 'people.doctor' },
    ];
  }
  return Array.isArray(pack[boardId]) ? pack[boardId] : [];
}

const STANDALONE_ONLY_CONCEPT_IDS = new Set([
  'reply.wait',
  'reply.say_again',
  'reply.not_now',
  'reply.okay',
  'reply.frustrated',
  'reply.understand',
  'reply.what_up_doc',
  'reply.yes_please',
  'reply.no_thank_you',
  'reply.maybe_later',
  'reply.sounds_good',
  'reply.dont_know',
  'reply.let_me_think',
  'reply.something_else',
  'reply.either_one',
  'reply.both',
  'tv.quiet',
]);

// Interrogative auxiliary/modal/copula concepts from the Questions board.
// Separated from default declarative reverse lookups so tokens like "have", "would",
// "should", "may", "was", "were", "is", "are", and "will" are never misclassified as
// question-form translations (e.g., q.have -> Spanish "Han") in Two-Way Translation.
const INTERROGATIVE_AUX_CONCEPT_IDS = new Set([
  'q.have',
  'q.would',
  'q.should',
  'q.may',
  'q.was',
  'q.were',
  'q.is',
  'q.are',
  'q.will',
  'q.can',
  'q.could',
  'q.do',
  'q.does',
  'q.did',
  'q.can_i',
  'q.can_we',
  'q.can_you',
  'q.would_you',
  'q.have_you',
]);

function buildWholePhraseConceptIds() {
  const excluded = new Set(STANDALONE_ONLY_CONCEPT_IDS);
  for (const { code } of SUPPORTED_LANGUAGES) {
    for (const boardId of FORWARD_BOARD_ORDER) {
      for (const item of getRawBoardItemsForLang(code, boardId)) {
        const cid = item?.conceptId;
        if (!cid) continue;
        if (cid.startsWith('urgent.')) {
          excluded.add(cid);
          continue;
        }
        if (cid !== 'core.the' && cid !== 'reply.not' && item.speakText && normalizeKey(item.speakText) !== normalizeKey(item.text)) {
          excluded.add(cid);
        }
      }
    }
  }
  return excluded;
}

function buildConceptTranslations() {
  const table = {};
  for (const { code } of SUPPORTED_LANGUAGES) {
    const map = {};
    for (const [cid, translations] of Object.entries(CONCEPT_PHRASES)) {
      const phrase = String(translations[code] || '').trim();
      if (phrase) map[cid] = { text: phrase, speakText: phrase };
    }
    for (const boardId of FORWARD_BOARD_ORDER) {
      for (const item of getRawBoardItemsForLang(code, boardId)) {
        if (!item?.conceptId || map[item.conceptId]) continue;
        const text = String(item.text || '').trim();
        const speakText = String(item.speakText || item.text || '').trim();
        if (!text && !speakText) continue;
        map[item.conceptId] = { text: text || speakText, speakText: speakText || text };
      }
    }
    for (const [cid, translations] of Object.entries(PAIN_LOCATION_CONCEPTS)) {
      const phrase = String(translations[code] || '').trim();
      if (phrase && !map[cid]) {
        map[cid] = { text: phrase, speakText: phrase };
      }
    }
    for (const [cid, translations] of Object.entries(COMMON_CONCEPTS)) {
      const phrase = String(translations[code] || '').trim();
      if (phrase && !map[cid]) {
        map[cid] = { text: phrase, speakText: phrase };
      }
    }
    for (const [cid, translations] of Object.entries(FRAGMENT_CONCEPTS)) {
      const phrase = String(translations[code] || '').trim();
      if (phrase && !map[cid]) {
        map[cid] = { text: phrase, speakText: phrase };
      }
    }
    table[code] = map;
  }
  return table;
}

function buildConceptReverseLookups() {
  const wholePhraseIds = buildWholePhraseConceptIds();
  const tables = {};
  for (const { code } of SUPPORTED_LANGUAGES) {
    const boardMap = new Map();
    const interrogativeMap = new Map();
    const fragmentMap = new Map();
    const painMap = new Map();
    const painTriggers = new Set();

    for (const boardId of REVERSE_BOARD_ORDER) {
      for (const item of getRawBoardItemsForLang(code, boardId)) {
        if (!item?.conceptId) continue;
        const textKey = normalizeKey(item.text);
        const speakKey = normalizeKey(item.speakText);
        if (item.conceptId === 'urgent.pain') {
          if (textKey) painTriggers.add(textKey);
          if (speakKey) painTriggers.add(speakKey);
        }
        // Never tag prediction fragments with standalone urgent or full-sentence speakText concepts.
        if (wholePhraseIds.has(item.conceptId)) continue;
        // Keep interrogative auxiliary concepts (q.have, q.is, q.are, etc.) out of the default
        // declarative reverse lookup map so they never hijack mid-sentence/declarative tokens.
        if (INTERROGATIVE_AUX_CONCEPT_IDS.has(item.conceptId)) {
          if (textKey && !interrogativeMap.has(textKey)) interrogativeMap.set(textKey, item.conceptId);
          if (speakKey && !interrogativeMap.has(speakKey)) interrogativeMap.set(speakKey, item.conceptId);
          continue;
        }
        if (textKey && !boardMap.has(textKey)) boardMap.set(textKey, item.conceptId);
        if (speakKey && !boardMap.has(speakKey)) boardMap.set(speakKey, item.conceptId);
      }
    }
    for (const [cid, translations] of Object.entries(FRAGMENT_CONCEPTS)) {
      const phraseKey = normalizeKey(translations[code]);
      if (phraseKey && !fragmentMap.has(phraseKey)) {
        fragmentMap.set(phraseKey, cid);
      }
    }
    for (const [cid, translations] of Object.entries(PAIN_LOCATION_CONCEPTS)) {
      const phraseKey = normalizeKey(translations[code]);
      if (phraseKey && !painMap.has(phraseKey)) {
        painMap.set(phraseKey, cid);
      }
    }
    for (const [cid, translations] of Object.entries(COMMON_CONCEPTS)) {
      const phraseKey = normalizeKey(translations[code]);
      if (phraseKey && !boardMap.has(phraseKey)) {
        boardMap.set(phraseKey, cid);
      }
    }
    tables[code] = { boardMap, interrogativeMap, fragmentMap, painMap, painTriggers };
  }
  return tables;
}

export const CONCEPT_TRANSLATIONS = buildConceptTranslations();
const CONCEPT_REVERSE_LOOKUPS = buildConceptReverseLookups();

function isPainContextKey(normalizedKey, langCode = 'en') {
  const meta = getLanguageMeta(langCode);
  return Boolean(CONCEPT_REVERSE_LOOKUPS[meta.code]?.painTriggers.has(normalizedKey));
}

export function lookupConceptIdForText(text, langCode = 'en', { preferPain = false, allowInterrogative = false } = {}) {
  const norm = normalizeKey(text);
  if (!norm) return null;
  const meta = getLanguageMeta(langCode);
  const lookup = CONCEPT_REVERSE_LOOKUPS[meta.code];
  if (!lookup) return null;
  if (preferPain) {
    return (
      lookup.painMap.get(norm)
      || lookup.fragmentMap.get(norm)
      || lookup.boardMap.get(norm)
      || (allowInterrogative ? lookup.interrogativeMap.get(norm) : null)
      || null
    );
  }
  return (
    lookup.fragmentMap.get(norm)
    || lookup.boardMap.get(norm)
    || (allowInterrogative ? lookup.interrogativeMap.get(norm) : null)
    || lookup.painMap.get(norm)
    || null
  );
}

export function getConceptTranslation(conceptId, targetLangCode = 'en') {
  if (!conceptId || typeof conceptId !== 'string') return null;
  const meta = getLanguageMeta(targetLangCode);
  return CONCEPT_TRANSLATIONS[meta.code]?.[conceptId] || null;
}

/**
 * Translate an array of token objects offline using verified canonical conceptIds.
 * Clinical safety guardrail:
 * - Never fake-translate custom/free-typed words or tokens lacking a verified conceptId.
 * - Person names (isPerson: true) pass through verbatim without setting hasUntranslated.
 * - Custom/free-typed non-person text (isCustom: true, missing conceptId, or conceptId
 *   absent in targetLangCode) passes through verbatim and sets hasUntranslated: true.
 */
export function translateTokens(tokenObjects, targetLangCode = 'en', options = {}) {
  const meta = getLanguageMeta(targetLangCode);
  const safeTarget = meta.code;
  const list = Array.isArray(tokenObjects) ? tokenObjects : [];
  if (list.length === 0) {
    return { translatedSentence: '', hasUntranslated: false, targetLangCode: safeTarget };
  }

  const translatedParts = [];
  let hasUntranslated = false;

  for (const token of list) {
    if (typeof token === 'string') {
      const raw = token.trim();
      if (!raw) continue;
      translatedParts.push(raw);
      hasUntranslated = true;
      continue;
    }
    if (!token || typeof token !== 'object') continue;
    const rawText = String(token.text || '').trim();
    const rawSpeak = String(token.speakText || token.text || '').trim();
    if (!rawText && !rawSpeak) continue;

    if (token.isCustom === true) {
      translatedParts.push(rawSpeak || rawText);
      hasUntranslated = true;
      continue;
    }
    if (token.isPerson === true) {
      translatedParts.push(rawText || rawSpeak);
      continue;
    }
    const conceptId = typeof token.conceptId === 'string' ? token.conceptId.trim() : '';
    const entry = conceptId ? getConceptTranslation(conceptId, safeTarget) : null;
    if (entry) {
      translatedParts.push(entry.speakText || entry.text);
    } else {
      translatedParts.push(rawSpeak || rawText);
      hasUntranslated = true;
    }
  }

  if (translatedParts.length === 0) {
    return { translatedSentence: '', hasUntranslated: false, targetLangCode: safeTarget };
  }

  const translatedSentence = formatLocalizedSentence(translatedParts, safeTarget, options);
  return { translatedSentence, hasUntranslated, targetLangCode: safeTarget };
}
