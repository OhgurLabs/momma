import { SUPPORTED_LANGUAGES, LANGUAGE_PACKS, getLanguageMeta } from './langs.js';
export { SUPPORTED_LANGUAGES, LANGUAGE_PACKS, getLanguageMeta };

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
  { text: 'Restroom', speakText: 'I need to use the restroom', instantSpeak: true, role: 'urgent' },
  { text: 'Get nurse', speakText: 'Please get the nurse', instantSpeak: true, role: 'urgent' },
  { text: 'Pain', speakText: 'I am in pain', instantSpeak: true, role: 'urgent' },
  { text: 'Water', speakText: 'I need water', instantSpeak: true, role: 'urgent' },
  { text: 'I', role: 'starter' },
  { text: 'You', role: 'starter' },
  { text: 'When', role: 'question' },
  { text: 'What', role: 'question' },
  { text: 'The', role: 'starter' },
  { text: 'Can', role: 'question' },
  { text: 'Call', role: 'action' },
  { text: 'Check on', role: 'action' },
  // Page 2 (12 tiles)
  { text: 'Please', role: 'polite' },
  { text: 'My', role: 'starter' },
  { text: 'It', role: 'starter' },
  { text: 'This', role: 'starter' },
  { text: 'That', role: 'starter' },
  { text: 'He', role: 'starter' },
  { text: 'She', role: 'starter' },
  { text: 'They', role: 'starter' },
  { text: 'Want', role: 'action' },
  { text: 'Need', role: 'action' },
  { text: 'Where', role: 'question' },
  { text: 'Who', role: 'question' },
];

// Statements tab: 24 large sentence-building starters across 2 pages
export const STATEMENTS_BOARD = [
  { text: 'I', role: 'starter' },
  { text: "I'm", role: 'starter' },
  { text: 'I need', role: 'starter' },
  { text: 'I want', role: 'starter' },
  { text: 'I have', role: 'starter' },
  { text: 'I feel', role: 'starter' },
  { text: 'You', role: 'starter' },
  { text: 'We', role: 'starter' },
  { text: 'The', role: 'starter' },
  { text: 'My', role: 'starter' },
  { text: 'Please', role: 'polite' },
  { text: 'It', role: 'starter' },
  { text: 'This', role: 'starter' },
  { text: 'That', role: 'starter' },
  { text: 'He', role: 'starter' },
  { text: 'She', role: 'starter' },
  { text: 'They', role: 'starter' },
  { text: "Don't", role: 'action' },
  { text: 'Call', role: 'action' },
  { text: 'Check on', role: 'action' },
  { text: 'Tell', role: 'action' },
  { text: 'Ask', role: 'action' },
  { text: "Let's", role: 'action' },
  { text: 'Thank you', role: 'polite' },
];

// Questions tab: 24 large question starters across 2 pages (auto-formatted with '?' for TTS intonation)
export const QUESTIONS_BOARD = [
  { text: 'When', role: 'question' },
  { text: 'What', role: 'question' },
  { text: 'Where', role: 'question' },
  { text: 'Who', role: 'question' },
  { text: 'Why', role: 'question' },
  { text: 'How', role: 'question' },
  { text: 'Can', role: 'question' },
  { text: 'Can you', role: 'question' },
  { text: 'Can I', role: 'question' },
  { text: 'Could', role: 'question' },
  { text: 'Will', role: 'question' },
  { text: 'Is', role: 'question' },
  { text: 'Are', role: 'question' },
  { text: 'Do', role: 'question' },
  { text: 'Did', role: 'question' },
  { text: 'Does', role: 'question' },
  { text: 'Have you', role: 'question' },
  { text: 'Did the doctor', role: 'question' },
  { text: 'What time', role: 'question' },
  { text: 'When is', role: 'question' },
  { text: 'Where is', role: 'question' },
  { text: 'How long', role: 'question' },
  { text: 'How much', role: 'question' },
  { text: 'Would you', role: 'question' },
];

export const URGENT_BOARD = [
  { text: 'Restroom', speakText: 'I need to use the restroom', instantSpeak: true, role: 'urgent' },
  { text: 'Get nurse', speakText: 'Please get the nurse', instantSpeak: true, role: 'urgent' },
  { text: 'I am in pain', instantSpeak: true, role: 'urgent' },
  { text: 'I need water', instantSpeak: true, role: 'need' },
  { text: 'I need medicine', instantSpeak: true, role: 'urgent' },
  { text: 'Help me please', instantSpeak: true, role: 'urgent' },
  { text: 'Too cold', speakText: 'I am too cold', instantSpeak: true, role: 'need' },
  { text: 'Too hot', speakText: 'I am too hot', instantSpeak: true, role: 'need' },
  { text: 'Sit me up', instantSpeak: true, role: 'action' },
  { text: 'Lie me down', instantSpeak: true, role: 'action' },
  { text: 'Fix pillow', speakText: 'Please adjust my pillow', instantSpeak: true, role: 'need' },
  { text: 'Call doctor', speakText: 'Please call the doctor', instantSpeak: true, role: 'urgent' },
];

export const MOMMA_BOARD = [
  { text: 'Want', role: 'action' },
  { text: 'Go', role: 'action' },
  { text: 'Call', role: 'action' },
  { text: 'I', role: 'starter' },
  { text: 'You', role: 'starter' },
  { text: 'Basketball', role: 'topic' },
  { text: 'Girl', role: 'person' },
  { text: 'Friend', role: 'person' },
  { text: 'Pay', role: 'action' },
  { text: 'Check on', role: 'action' },
  { text: 'TV', role: 'topic' },
  { text: 'Watch', role: 'action' },
  { text: 'Listen', role: 'action' },
  { text: 'Pain', speakText: 'I am in pain', instantSpeak: true, role: 'urgent' },
  { text: 'What up doc', instantSpeak: true, role: 'phrase' },
];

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
      { text: 'Nurse', role: 'urgent' },
      { text: 'Doctor', role: 'person' },
    ],
  },
  momma: { label: 'Momma', items: MOMMA_BOARD },
  tv: {
    label: 'TV & Fun',
    items: [
      { text: 'Basketball', role: 'topic' },
      { text: 'TV', role: 'topic' },
      { text: 'Watch', role: 'action' },
      { text: 'The game', role: 'topic' },
      { text: 'Listen', role: 'action' },
      { text: 'Music', role: 'topic' },
      { text: 'Volume up', instantSpeak: true, role: 'action' },
      { text: 'Volume down', instantSpeak: true, role: 'action' },
      { text: 'Turn on TV', instantSpeak: true, role: 'action' },
      { text: 'Turn off TV', instantSpeak: true, role: 'action' },
      { text: 'Change channel', instantSpeak: true, role: 'action' },
      { text: 'Quiet please', instantSpeak: true, role: 'polite' },
    ],
  },
  replies: {
    label: 'Replies',
    items: [
      { text: 'Yes', instantSpeak: true, role: 'polite' },
      { text: 'No', instantSpeak: true, role: 'urgent' },
      { text: 'Wait', speakText: 'Wait a second please', instantSpeak: true, role: 'phrase' },
      { text: 'Thank you', instantSpeak: true, role: 'polite' },
      { text: 'Please', role: 'polite' },
      { text: 'I love you', instantSpeak: true, role: 'phrase' },
      { text: "I'm okay", instantSpeak: true, role: 'polite' },
      { text: "I'm frustrated", instantSpeak: true, role: 'urgent' },
      { text: 'Say again', speakText: 'Please say that again', instantSpeak: true, role: 'phrase' },
      { text: 'I understand', instantSpeak: true, role: 'polite' },
      { text: 'Not now', speakText: 'Not right now', instantSpeak: true, role: 'phrase' },
      { text: 'What up doc', instantSpeak: true, role: 'phrase' },
    ],
  },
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
  ],
  'to call': [
    'Dad', 'Cindy', 'Brett', 'Michael',
    'Mason', 'Ellie', 'Logan', 'Caydence',
    'Friend', 'Mom', 'the nurse', 'the doctor',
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
  ],
  'ask': [
    'Dad', 'Cindy', 'Brett', 'Michael',
    'Mason', 'Ellie', 'Logan', 'Caydence',
    'Friend', 'the doctor', 'the nurse', 'about',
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
    'is the doctor', 'is the nurse', 'is therapy', 'is lunch',
    'is dinner', 'is medicine', 'can I go home', 'are you coming',
  ],
  'when is': [
    'the doctor coming', 'the nurse coming', 'therapy', 'lunch',
    'dinner', 'my medicine', 'the game', 'basketball on',
    'visiting hours', 'the test', 'discharge', 'Dad coming',
  ],
  'when can': [
    'I', 'we', 'you', 'I go home',
    'I eat', 'I drink', 'I get up', 'I watch TV',
    'they come', 'we talk', 'you call', 'you check on',
  ],
  'what': [
    'is', 'are', 'time', 'did',
    'happened', 'is next', 'did doctor say', 'is on TV',
    'up doc', 'medicine is that', 'is for dinner', 'day is it',
  ],
  'what is': [
    'the time', 'that', 'next', 'on TV',
    'the score', 'for lunch', 'for dinner', 'happening',
    'wrong', 'the plan', 'my medicine', 'the date',
  ],
  'where': [
    'is', 'are', 'is my phone', 'are my glasses',
    'is the nurse', 'is the remote', 'is restroom', 'are you going',
    'is Dad', 'is Cindy', 'is Michael', 'is everyone',
  ],
  'where is': [
    'my phone', 'the nurse', 'the doctor', 'the remote',
    'the restroom', 'my glasses', 'Dad', 'Cindy',
    'Brett', 'Michael', 'everyone', 'my water',
  ],
  'can': [
    'you', 'I', 'we', 'you get nurse',
    'you help me', 'you call', 'you check on', 'you turn on',
    'you turn off', 'you bring me', 'I have', 'I go',
  ],
  'can you': [
    'get the nurse', 'help me', 'call', 'check on',
    'turn on', 'turn off', 'bring me', 'adjust',
    'hand me', 'repeat that', 'pay', 'stay',
  ],
  'can i': [
    'use restroom', 'have water', 'have', 'watch',
    'call', 'go', 'sit up', 'lie down',
    'eat', 'rest', 'take medicine', 'turn off light',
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
  'we': [
    'need to', 'should', 'can', 'are',
    'have to', 'will', 'want to', 'call',
    'check on', 'pay', 'watch', 'go',
  ],
  'please': [
    'get the nurse', 'restroom', 'help me', 'bring water',
    'turn on TV', 'put on basketball', 'adjust bed', 'wait',
    'call', 'check on', 'my phone', 'speak slower',
  ],
  'turn on': ['TV', 'basketball', 'the game', 'the light', 'music', 'the fan', 'the AC', 'the heat', 'captions', 'my phone', 'please', 'now'],
  'turn off': ['TV', 'the light', 'the noise', 'the fan', 'the AC', 'the alarm', 'it', 'please', 'now', 'thank you', 'completely', 'for now'],
  'bring me': ['water', 'ice', 'a blanket', 'a pillow', 'my phone', 'my glasses', 'tissues', 'food', 'the remote', 'coffee', 'please', 'now'],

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
    'is', 'hurts', 'is good', 'is fine',
    'is enough', 'one', 'helps', 'is too loud',
    'is too bright', 'is too cold', 'is too hot', 'sounds good',
    'was', 'is right', 'is wrong', 'please',
  ],
  'he': [
    'is', 'was', 'said', 'called',
    'is coming', 'left', 'knows', 'has',
    'can', 'will', 'needs to', 'helped me',
    'is here', 'is late', 'did', 'told me',
  ],
  'she': [
    'is', 'was', 'said', 'called',
    'is coming', 'left', 'knows', 'has',
    'can', 'will', 'needs to', 'helped me',
    'is here', 'is late', 'did', 'told me',
  ],
  'they': [
    'are', 'were', 'said', 'called',
    'are coming', 'left', 'know', 'have',
    'can', 'will', 'need to', 'helped me',
    'are here', 'are late', 'did', 'told me',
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

  // === Expanded Question starter follow-ups ===
  'who': [
    'is', 'is coming', 'called', 'was that',
    'is that', 'is winning', 'is playing', 'is the nurse',
    'is the doctor', 'told you', 'has it', 'can help',
    'are you', 'are they', 'won', 'is here',
  ],
  'why': [
    'is', 'are', 'did', 'does',
    'not', 'is it so cold', 'is it so hot', 'is it hurting',
    'are we waiting', 'did they leave', 'can\'t I', 'do I have to',
    'is the alarm on', 'is that beeping', 'now', 'so long',
  ],
  'how': [
    'are you', 'is', 'am I doing', 'long',
    'much', 'many', 'do I', 'does it work',
    'did it go', 'soon', 'is Dad', 'is Cindy',
    'is Brett', 'is Michael', 'is the weather', 'late',
  ],
  'could': [
    'you', 'I', 'we', 'you help me',
    'you get the nurse', 'you bring water', 'you call', 'you check on',
    'I have', 'I go', 'you adjust', 'you turn on',
    'you turn off', 'you wait', 'you repeat that', 'we talk',
  ],
  'will': [
    'you', 'I', 'they', 'the doctor',
    'the nurse', 'it hurt', 'it take long', 'we go home',
    'you stay', 'you call', 'you check on', 'I feel better',
    'there be', 'they come', 'he come', 'she come',
  ],
  'is': [
    'it', 'that', 'he', 'she',
    'the doctor here', 'the nurse coming', 'it time', 'anyone here',
    'everything okay', 'the game on', 'Dad coming', 'Cindy coming',
    'dinner ready', 'my phone here', 'that okay', 'it ready',
  ],
  'are': [
    'you', 'they', 'we', 'you okay',
    'you coming', 'you staying', 'you leaving', 'they coming',
    'they okay', 'we ready', 'we leaving', 'my glasses here',
    'there visitors', 'you hungry', 'you tired', 'you sure',
  ],
  'do': [
    'you', 'I', 'we', 'they',
    'you know', 'you have', 'you want', 'I need',
    'I have to', 'we need', 'we have', 'you hear that',
    'you see it', 'you think so', 'you mind', 'they know',
  ],
  'did': [
    'you', 'the doctor', 'the nurse', 'they',
    'he', 'she', 'Dad', 'Cindy',
    'you call', 'you check on', 'you pay', 'you eat',
    'it work', 'they call', 'anyone call', 'the game start',
  ],
  'does': [
    'it', 'he', 'she', 'that',
    'the doctor', 'the nurse', 'it hurt', 'it help',
    'it work', 'it matter', 'he know', 'she know',
    'anyone know', 'this go here', 'the game start', 'that mean yes',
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
    'leave notes', 'give a plan', 'look at my chart', 'schedule a test',
  ],
  'what time': [
    'is it', 'is dinner', 'is lunch', 'is breakfast',
    'is the game', 'is therapy', 'is my medicine', 'is the doctor coming',
    'is the nurse coming', 'are they coming', 'is discharge', 'do you leave',
  ],
  'how long': [
    'until the nurse', 'until the doctor', 'will it take', 'am I staying',
    'until medicine', 'until dinner', 'until lunch', 'until therapy',
    'until I go home', 'are you staying', 'have I waited', 'is the game',
  ],
  'how much': [
    'longer', 'medicine', 'does it cost', 'water',
    'time is left', 'pain', 'is left', 'did it cost',
    'more', 'is the bill', 'time', 'do I owe',
  ],
  'would you': [
    'help me', 'get the nurse', 'bring water', 'call',
    'check on', 'turn on TV', 'turn off the light', 'adjust my pillow',
    'stay with me', 'repeat that', 'hand me my phone', 'hand me my glasses',
    'close the door', 'open the door', 'speak slower', 'wait a minute',
  ],
};

for (const personName of DEFAULT_PEOPLE) {
  const pk = personName.toLowerCase();
  if (!PREDICTION_RULES[pk]) {
    PREDICTION_RULES[pk] = [...DEFAULT_PERSON_FOLLOW_UPS];
  }
}

const NATURAL_ENDINGS = [
  'please', 'now', 'right now', 'later',
  'today', 'tonight', 'with you', 'and',
  'but', 'thank you', 'soon', 'again',
  'tomorrow', 'this morning', 'this afternoon', 'yes',
  'no', 'maybe', 'help me', 'wait',
  'or', 'too', 'for me', 'with me',
  'here', 'there', 'in a minute', 'okay',
];

const QUESTION_STARTERS = new Set([
  'when', 'what', 'where', 'who', 'why', 'how', 'can', 'could', 'will', 'would', 'is', 'are', 'do', 'did', 'does',
]);

const QUESTION_STARTER_PHRASES = new Set([
  'have you',
]);

const KEEP_UPPER_WORDS = new Set(['i', "i'm", "i'll", "i've", "i'd", 'tv', 'ac', 'youtube', 'iv']);
const PROPER_NOUNS = new Map(DEFAULT_PEOPLE.filter(n => n !== 'Friend').map(n => [n.toLowerCase(), n]));
const DEFAULT_PEOPLE_KEYS = new Set(DEFAULT_PEOPLE.map(n => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ')));
const EN_PERSON_TRIGGERS = new Set([
  'call', 'to call', 'check on', 'to check on', 'tell', 'ask', 'text', 'see',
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
  const suffixKeys = [];
  for (let n = Math.min(5, words.length); n >= 1; n--) {
    suffixKeys.push(normalizeKey(words.slice(-n).join(' ')));
  }
  const lastTileKey = normalizeKey(cleanTokens[cleanTokens.length - 1]);
  if (!suffixKeys.includes(lastTileKey)) suffixKeys.unshift(lastTileKey);

  const isPersonTrigger = matchesPersonTrigger(lastTileKey, suffixKeys, EN_PERSON_TRIGGERS);
  const isActivePerson = activePeopleSet.has(lastTileKey);

  const seen = new Set();
  const results = [];
  const pushItem = (text, roleOverride = null, source = 'rule') => {
    const cleaned = String(text || '').trim();
    if (!cleaned) return;
    const norm = normalizeKey(cleaned);
    if (seen.has(norm) || norm === lastTileKey) return;
    if (isPersonTrigger && source !== 'custom' && source !== 'people' && removedDefaultPeople.has(norm)) {
      return;
    }
    seen.add(norm);
    results.push({ text: cleaned, role: roleOverride || classifyRole(cleaned, activePeopleSet), source });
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

  for (const key of suffixKeys) {
    const list = PREDICTION_RULES[key];
    if (Array.isArray(list)) {
      for (const item of list) pushItem(item, null, 'rule');
    }
  }

  if (isActivePerson && !PREDICTION_RULES[lastTileKey]) {
    for (const item of DEFAULT_PERSON_FOLLOW_UPS) pushItem(item, null, 'rule');
  }

  for (const ending of NATURAL_ENDINGS) {
    if (results.length >= limit) break;
    pushItem(ending, null, 'fallback');
  }

  return results.slice(0, limit);
}

export function formatSentence(tokens, options = {}) {
  const clean = (Array.isArray(tokens) ? tokens : [])
    .map(t => String(t || '').trim())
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
    if (normalizeKey(sentence) !== 'what up doc') {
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
  save: 'Save',
  cancel: 'Cancel',
  emptyPeopleHint: 'No people saved yet. Add a name above.',
};

export function getUiStrings(langCode = 'en') {
  if (!langCode || langCode === 'en' || !LANGUAGE_PACKS[langCode]) return EN_UI;
  return {
    ...EN_UI,
    ...LANGUAGE_PACKS[langCode].ui,
    tabs: { ...EN_UI.tabs, ...(LANGUAGE_PACKS[langCode].ui?.tabs || {}) },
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
    { text: nurseLabel, role: 'urgent' },
    { text: doctorLabel, role: 'person' },
  ];

  const baseBoards = {
    starters:   { label: ui.tabs.starters,   items: pack ? pack.starters : CATEGORY_BOARDS.starters.items },
    statements: { label: ui.tabs.statements, items: pack?.statements     || CATEGORY_BOARDS.statements.items },
    questions:  { label: ui.tabs.questions,  items: pack?.questions      || CATEGORY_BOARDS.questions.items },
    urgent:     { label: ui.tabs.urgent,     items: pack ? pack.urgent   : CATEGORY_BOARDS.urgent.items },
    people:     { label: ui.tabs.people,     items: peopleItems },
    momma:      { label: ui.tabs.momma,      items: CATEGORY_BOARDS.momma.items },
    tv:         { label: ui.tabs.tv,         items: pack ? pack.tv       : CATEGORY_BOARDS.tv.items },
    replies:    { label: ui.tabs.replies,    items: pack ? pack.replies  : CATEGORY_BOARDS.replies.items },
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

  const words = cleanTokens.join(' ').split(/\s+/).filter(Boolean);
  const suffixKeys = [];
  for (let n = Math.min(5, words.length); n >= 1; n--) {
    suffixKeys.push(normalizeKey(words.slice(-n).join(' ')));
  }
  const lastTileKey = normalizeKey(cleanTokens[cleanTokens.length - 1]);
  if (!suffixKeys.includes(lastTileKey)) suffixKeys.unshift(lastTileKey);

  const packTriggers = new Set(
    Array.isArray(pack.personTriggers) ? pack.personTriggers.map(normalizeKey) : []
  );
  const isPersonTrigger = matchesPersonTrigger(lastTileKey, suffixKeys, packTriggers);
  const isActivePerson = activePeopleSet.has(lastTileKey);

  const seen = new Set();
  const results = [];
  const pushItem = (text, roleOverride = null, source = 'rule') => {
    const cleaned = String(text || '').trim();
    if (!cleaned) return;
    const norm = normalizeKey(cleaned);
    if (seen.has(norm) || norm === lastTileKey) return;
    if (isPersonTrigger && source !== 'custom' && source !== 'people' && removedDefaultPeople.has(norm)) {
      return;
    }
    seen.add(norm);
    results.push({ text: cleaned, role: roleOverride || classifyRole(cleaned, activePeopleSet), source });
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
    const list = pack.rules?.[key];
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
  const clean = (Array.isArray(tokens) ? tokens : []).map(t => String(t || '').trim()).filter(Boolean);
  if (clean.length === 0) return '';
  if (meta.noSpaces) {
    return clean.join('');
  }
  const { singleWord, multiWord } = buildProperNounEntries(options, false);
  const rawWords = clean.join(' ').split(/\s+/).filter(Boolean);
  const formattedWords = rawWords.map((w, idx) => {
    const lower = w.toLowerCase();
    if (singleWord.has(lower)) {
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
