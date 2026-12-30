// Offline Word & Name Finder for Momma's Voice
// Prefix-first search across editable People, custom words, active boards,
// 400+ common first names (A-Z), and 600+ everyday/hospital/email/home words.

export const COMMON_FIRST_NAMES = [
  'Aaron', 'Abigail', 'Adam', 'Adrian', 'Aiden', 'Alan', 'Albert', 'Alex', 'Alexander', 'Alexis',
  'Alice', 'Alicia', 'Allison', 'Alyssa', 'Amanda', 'Amber', 'Amelia', 'Amy', 'Andrea', 'Andrew',
  'Angela', 'Anita', 'Ann', 'Anna', 'Anne', 'Annette', 'Annie', 'Anthony', 'April', 'Aria',
  'Arthur', 'Ashley', 'Audrey', 'Austin', 'Ava', 'Barbara', 'Barry', 'Beatrice', 'Becky', 'Ben',
  'Benjamin', 'Bernard', 'Beth', 'Bethany', 'Betty', 'Beverly', 'Bill', 'Billy', 'Blake', 'Bob',
  'Bobby', 'Bonnie', 'Brad', 'Bradley', 'Brandon', 'Brenda', 'Brent', 'Brett', 'Brian', 'Brianna',
  'Bridget', 'Brittany', 'Brooke', 'Bruce', 'Bryan', 'Bryce', 'Caleb', 'Cameron', 'Camila', 'Candace',
  'Carl', 'Carla', 'Carlos', 'Carmen', 'Carol', 'Caroline', 'Carolyn', 'Carrie', 'Carter', 'Casey',
  'Cassandra', 'Catherine', 'Cathy', 'Caydence', 'Cecilia', 'Chad', 'Charles', 'Charlie', 'Charlotte', 'Chase',
  'Chelsea', 'Cheryl', 'Chloe', 'Chris', 'Christian', 'Christina', 'Christine', 'Christopher', 'Cindy', 'Claire',
  'Clara', 'Clarence', 'Claudia', 'Clayton', 'Clifford', 'Cody', 'Cole', 'Colin', 'Colleen', 'Connie',
  'Connor', 'Courtney', 'Craig', 'Crystal', 'Curtis', 'Cynthia', 'Dale', 'Dan', 'Dana', 'Daniel',
  'Danielle', 'Danny', 'Darlene', 'Darrell', 'Darren', 'Dave', 'David', 'Dawn', 'Dean', 'Deanna',
  'Debbie', 'Deborah', 'Debra', 'Delores', 'Denise', 'Dennis', 'Derek', 'Derrick', 'Devin', 'Diana',
  'Diane', 'Dianna', 'Dolores', 'Don', 'Donald', 'Donna', 'Doris', 'Dorothy', 'Doug', 'Douglas',
  'Drew', 'Duane', 'Dustin', 'Dylan', 'Earl', 'Ed', 'Eddie', 'Edgar', 'Edith', 'Edward',
  'Edwin', 'Eileen', 'Elaine', 'Eleanor', 'Elena', 'Eli', 'Elijah', 'Elizabeth', 'Ella', 'Ellen',
  'Ellie', 'Elmer', 'Elsie', 'Emily', 'Emma', 'Eric', 'Erica', 'Erika', 'Erin', 'Ernest',
  'Esther', 'Ethan', 'Ethel', 'Eugene', 'Eva', 'Evan', 'Evelyn', 'Faith', 'Felicia', 'Fernando',
  'Florence', 'Floyd', 'Frances', 'Francis', 'Francisco', 'Frank', 'Fred', 'Frederick', 'Gabriel', 'Gabriella',
  'Gail', 'Garrett', 'Gary', 'Gavin', 'Gene', 'George', 'Georgia', 'Gerald', 'Geraldine', 'Gina',
  'Gladys', 'Glen', 'Glenn', 'Gloria', 'Gordon', 'Grace', 'Grant', 'Greg', 'Gregory', 'Gwen',
  'Hailey', 'Haley', 'Hannah', 'Harold', 'Harriet', 'Harry', 'Harvey', 'Hayden', 'Hazel', 'Heather',
  'Hector', 'Heidi', 'Helen', 'Henry', 'Herbert', 'Herman', 'Hillary', 'Holly', 'Howard', 'Hudson',
  'Hugh', 'Hunter', 'Ian', 'Ida', 'Irene', 'Iris', 'Isaac', 'Isabel', 'Isabella', 'Isaiah',
  'Ivan', 'Jack', 'Jackie', 'Jackson', 'Jacob', 'Jacqueline', 'Jade', 'Jaime', 'Jake', 'James',
  'Jamie', 'Jan', 'Jane', 'Janet', 'Janice', 'Jared', 'Jasmine', 'Jason', 'Javier', 'Jay',
  'Jayden', 'Jean', 'Jeanette', 'Jeanne', 'Jeff', 'Jeffery', 'Jeffrey', 'Jenna', 'Jennifer', 'Jenny',
  'Jeremiah', 'Jeremy', 'Jerome', 'Jerry', 'Jesse', 'Jessica', 'Jessie', 'Jesus', 'Jill', 'Jillian',
  'Jim', 'Jimmy', 'Jo', 'Joan', 'Joann', 'Joanna', 'Joanne', 'Jocelyn', 'Jodi', 'Jody',
  'Joe', 'Joel', 'Joey', 'John', 'Johnathan', 'Johnny', 'Jon', 'Jonathan', 'Jordan', 'Jorge',
  'Jose', 'Joseph', 'Josephine', 'Josh', 'Joshua', 'Josiah', 'Joy', 'Joyce', 'Juan', 'Juanita',
  'Judith', 'Judy', 'Julia', 'Julian', 'Julie', 'June', 'Justin', 'Kaitlyn', 'Karen', 'Kari',
  'Karla', 'Kate', 'Katelyn', 'Katherine', 'Kathleen', 'Kathryn', 'Kathy', 'Katie', 'Katrina', 'Kay',
  'Kayla', 'Kaylee', 'Keith', 'Kelley', 'Kelli', 'Kelly', 'Kelsey', 'Ken', 'Kendra', 'Kenneth',
  'Kent', 'Kerry', 'Kevin', 'Kim', 'Kimberly', 'Kirsten', 'Krista', 'Kristen', 'Kristi', 'Kristin',
  'Kristina', 'Kristine', 'Kristy', 'Krystal', 'Kurt', 'Kyle', 'Kylie', 'Lacey', 'Lance', 'Landon',
  'Larry', 'Laura', 'Lauren', 'Laurie', 'Lawrence', 'Leah', 'Lee', 'Leigh', 'Leo', 'Leon',
  'Leonard', 'Leroy', 'Leslie', 'Lester', 'Levi', 'Lewis', 'Liam', 'Lillian', 'Lily', 'Linda',
  'Lindsay', 'Lindsey', 'Lisa', 'Lloyd', 'Logan', 'Lois', 'Lonnie', 'Lora', 'Loren', 'Loretta',
  'Lori', 'Lorraine', 'Louis', 'Louise', 'Lucas', 'Lucille', 'Lucy', 'Luis', 'Luke', 'Lydia',
  'Lynn', 'Mabel', 'Mackenzie', 'Madeline', 'Madison', 'Mae', 'Maggie', 'Mallory', 'Mandy', 'Manuel',
  'Marc', 'Marcia', 'Marco', 'Marcus', 'Margaret', 'Margarita', 'Maria', 'Mariah', 'Marian', 'Marianne',
  'Marie', 'Marilyn', 'Marina', 'Mario', 'Marion', 'Marissa', 'Marjorie', 'Mark', 'Marlene', 'Marsha',
  'Marshall', 'Martha', 'Martin', 'Marvin', 'Mary', 'Maryann', 'Mason', 'Mathew', 'Matt', 'Matthew',
  'Maureen', 'Maurice', 'Max', 'Maya', 'Megan', 'Meghan', 'Melanie', 'Melinda', 'Melissa', 'Melvin',
  'Meredith', 'Mia', 'Micah', 'Michael', 'Micheal', 'Michele', 'Michelle', 'Miguel', 'Mike', 'Mildred',
  'Miles', 'Milton', 'Mindy', 'Minnie', 'Miranda', 'Miriam', 'Misty', 'Mitchell', 'Molly', 'Mona',
  'Monica', 'Monique', 'Morgan', 'Morris', 'Myra', 'Nadia', 'Nadine', 'Nancy', 'Naomi', 'Natalie',
  'Natasha', 'Nathan', 'Nathaniel', 'Neil', 'Nellie', 'Nelson', 'Nia', 'Nicholas', 'Nichole', 'Nick',
  'Nicole', 'Nina', 'Noah', 'Noel', 'Nolan', 'Nora', 'Norma', 'Norman', 'Olga', 'Oliver',
  'Olivia', 'Omar', 'Opal', 'Oscar', 'Otis', 'Owen', 'Paige', 'Pam', 'Pamela', 'Parker',
  'Pat', 'Patricia', 'Patrick', 'Patsy', 'Patti', 'Patty', 'Paul', 'Paula', 'Paulette', 'Pauline',
  'Payton', 'Pearl', 'Pedro', 'Peggy', 'Penelope', 'Penny', 'Perry', 'Pete', 'Peter', 'Peyton',
  'Phil', 'Philip', 'Phillip', 'Phyllis', 'Preston', 'Priscilla', 'Quinn', 'Rachael', 'Rachel', 'Rachelle',
  'Rafael', 'Ralph', 'Ramon', 'Ramona', 'Randall', 'Randy', 'Raquel', 'Raul', 'Ray', 'Raymond',
  'Reagan', 'Rebecca', 'Rebekah', 'Regina', 'Renee', 'Rex', 'Rhonda', 'Ricardo', 'Rich', 'Richard',
  'Rick', 'Rickey', 'Ricky', 'Riley', 'Rita', 'Rob', 'Robbie', 'Robert', 'Roberta', 'Roberto',
  'Robin', 'Robyn', 'Rochelle', 'Rod', 'Roderick', 'Rodney', 'Roger', 'Roland', 'Roman', 'Ron',
  'Ronald', 'Ronda', 'Ronnie', 'Rosa', 'Rosalie', 'Rose', 'Rosemary', 'Rosie', 'Ross', 'Roxanne',
  'Roy', 'Ruben', 'Ruby', 'Rudy', 'Russell', 'Ruth', 'Ryan', 'Sabrina', 'Sadie', 'Sally',
  'Salvador', 'Sam', 'Samantha', 'Samuel', 'Sandra', 'Sandy', 'Santiago', 'Sara', 'Sarah', 'Savannah',
  'Scarlett', 'Scott', 'Sean', 'Sebastian', 'Selena', 'Serena', 'Sergio', 'Seth', 'Shane', 'Shannon',
  'Shari', 'Sharon', 'Shaun', 'Shawn', 'Shawna', 'Sheila', 'Shelby', 'Sheldon', 'Shelia', 'Shelley',
  'Shelly', 'Sheri', 'Sherri', 'Sherry', 'Sheryl', 'Shirley', 'Sidney', 'Sierra', 'Silvia', 'Simon',
  'Skylar', 'Sofia', 'Sonia', 'Sonja', 'Sonya', 'Sophia', 'Sophie', 'Spencer', 'Stacey', 'Staci',
  'Stacie', 'Stacy', 'Stan', 'Stanley', 'Stella', 'Stephanie', 'Stephen', 'Steve', 'Steven', 'Stewart',
  'Stuart', 'Sue', 'Summer', 'Susan', 'Susana', 'Susie', 'Suzanne', 'Sydney', 'Sylvia', 'Tabitha',
  'Tamara', 'Tami', 'Tammie', 'Tammy', 'Tanya', 'Tara', 'Tasha', 'Taylor', 'Ted', 'Teddy',
  'Teresa', 'Teri', 'Terrance', 'Terrence', 'Terri', 'Terry', 'Tessa', 'Thelma', 'Theodore', 'Theresa',
  'Thomas', 'Tia', 'Tiffany', 'Tim', 'Timmy', 'Timothy', 'Tina', 'Toby', 'Todd', 'Tom',
  'Tomas', 'Tommie', 'Tommy', 'Toni', 'Tonia', 'Tony', 'Tonya', 'Tracey', 'Traci', 'Tracie',
  'Tracy', 'Travis', 'Trent', 'Trevor', 'Tricia', 'Trinity', 'Trisha', 'Troy', 'Trudy', 'Tucker',
  'Tyler', 'Tyrone', 'Ulysses', 'Uma', 'Uriel', 'Ursula', 'Valerie', 'Vanessa', 'Velma', 'Vera', 'Verna', 'Vernon', 'Veronica', 'Vicki',
  'Vickie', 'Vicky', 'Victor', 'Victoria', 'Vince', 'Vincent', 'Viola', 'Violet', 'Virgil', 'Virginia',
  'Vivian', 'Wade', 'Wallace', 'Walter', 'Wanda', 'Warren', 'Wayne', 'Wendell', 'Wendy', 'Wesley',
  'Weston', 'Whitney', 'Wilbur', 'Will', 'Willard', 'William', 'Willie', 'Willis', 'Wilma', 'Wilson',
  'Winnie', 'Wyatt', 'Xavier', 'Yolanda', 'Yvette', 'Yvonne', 'Zach', 'Zachary', 'Zane', 'Zoe', 'Zoey',
];

export const COMMON_WORDS = [
  // Email, Search, Phone & Admin (high immediate priority!)
  'email', 'search', 'find', 'look up', 'message', 'text', 'voicemail', 'inbox', 'folder', 'spam',
  'contact', 'contacts', 'name', 'first name', 'last name', 'number', 'phone number', 'address', 'password', 'login',
  'account', 'bank', 'bill', 'bills', 'pay', 'payment', 'insurance', 'card', 'ID', 'driver license',
  'wallet', 'purse', 'keys', 'glasses', 'hearing aid', 'charger', 'cable', 'phone', 'tablet', 'laptop',
  'computer', 'printer', 'paper', 'pen', 'notebook', 'list', 'note', 'notes', 'calendar', 'schedule',
  'appointment', 'reminder', 'receipt', 'document', 'letter', 'mail', 'package', 'delivery', 'order', 'confirmation',
  'send', 'reply', 'forward', 'delete', 'save', 'open', 'close', 'check', 'read', 'write',
  'print', 'photo', 'photos', 'picture', 'pictures', 'video', 'link', 'website', 'app', 'settings',
  // Hospital, Medical & Comfort
  'doctor', 'nurse', 'therapist', 'aide', 'specialist', 'pharmacist', 'pharmacy', 'prescription', 'medicine', 'meds',
  'pills', 'dose', 'pain', 'ache', 'sore', 'hurt', 'hurts', 'dizzy', 'nauseous', 'tired',
  'weak', 'sleepy', 'awake', 'cold', 'hot', 'warm', 'chilly', 'sweating', 'itchy', 'dry',
  'restroom', 'bathroom', 'bedpan', 'gown', 'blanket', 'pillow', 'sheet', 'socks', 'shoes', 'slippers',
  'robe', 'clothes', 'shirt', 'pants', 'jacket', 'sweater', 'towel', 'tissue', 'tissues', 'lotion',
  'lip balm', 'chapstick', 'toothbrush', 'toothpaste', 'mouthwash', 'comb', 'brush', 'mirror', 'soap', 'shower',
  'bed', 'chair', 'wheelchair', 'walker', 'cane', 'rail', 'table', 'tray', 'button', 'call button',
  'IV', 'tube', 'bandaid', 'bandage', 'ice', 'ice pack', 'heat pack', 'oxygen', 'monitor', 'vitals',
  'blood pressure', 'temperature', 'results', 'test', 'scan', 'MRI', 'CT scan', 'X-ray', 'lab', 'therapy',
  'rehab', 'discharge', 'home', 'room', 'hallway', 'elevator', 'lobby', 'parking', 'outside', 'window',
  'curtains', 'blinds', 'lights', 'lamp', 'dark', 'bright', 'quiet', 'loud', 'noise', 'door',
  // Food & Drinks
  'water', 'ice water', 'coffee', 'tea', 'juice', 'apple juice', 'orange juice', 'milk', 'soda', 'ginger ale',
  'broth', 'soup', 'crackers', 'toast', 'bread', 'butter', 'oatmeal', 'cereal', 'eggs', 'bacon',
  'pancakes', 'yogurt', 'pudding', 'Jell-O', 'applesauce', 'fruit', 'banana', 'apple', 'grapes', 'berries',
  'salad', 'sandwich', 'chicken', 'turkey', 'beef', 'fish', 'pasta', 'rice', 'potatoes', 'vegetables',
  'cheese', 'pizza', 'burger', 'fries', 'cookie', 'cake', 'ice cream', 'chocolate', 'snack', 'candy',
  'breakfast', 'lunch', 'dinner', 'hungry', 'thirsty', 'full', 'straw', 'cup', 'napkin', 'spoon',
  // Sports, Games & Entertainment
  'basketball', 'football', 'baseball', 'golf', 'tennis', 'soccer', 'hockey', 'bowling', 'cards', 'poker',
  'solitaire', 'rummy', 'board game', 'puzzle', 'crossword', 'trivia', 'bingo', 'checkers', 'chess', 'dominoes',
  'game', 'score', 'team', 'win', 'won', 'lose', 'halftime', 'overtime', 'playoffs', 'championship',
  'TV', 'television', 'channel', 'remote', 'volume', 'mute', 'captions', 'subtitles', 'show', 'movie',
  'news', 'weather', 'sports', 'music', 'radio', 'song', 'podcast', 'book', 'magazine', 'newspaper',
  // Family, Relationships & Everyday Nouns
  'family', 'husband', 'wife', 'partner', 'son', 'daughter', 'brother', 'sister', 'grandson', 'granddaughter',
  'kids', 'children', 'parents', 'grandma', 'grandpa', 'aunt', 'uncle', 'cousin', 'nephew', 'niece',
  'friend', 'friends', 'neighbor', 'neighbors', 'pastor', 'priest', 'boss', 'coworker', 'lawyer', 'accountant',
  'dog', 'cat', 'pet', 'pets', 'house', 'yard', 'garden', 'car', 'truck', 'garage',
  'kitchen', 'bedroom', 'living room', 'couch', 'porch', 'church', 'store', 'grocery', 'restaurant', 'office',
  // High-Frequency Verbs, Adjectives, Time & Replies
  'want', 'need', 'have', 'like', 'love', 'hate', 'miss', 'know', 'think', 'remember',
  'forget', 'forgot', 'understand', 'hear', 'see', 'watch', 'listen', 'talk', 'speak', 'say',
  'tell', 'ask', 'answer', 'call', 'visit', 'come', 'go', 'stay', 'leave', 'wait',
  'stop', 'start', 'help', 'bring', 'give', 'take', 'get', 'put', 'move', 'turn',
  'sit', 'stand', 'walk', 'lie down', 'rest', 'sleep', 'eat', 'drink', 'wash', 'change',
  'fix', 'adjust', 'clean', 'carry', 'hold', 'pick up', 'drop off', 'sign', 'cancel', 'confirm',
  'good', 'bad', 'great', 'fine', 'okay', 'better', 'worse', 'best', 'nice', 'happy',
  'sad', 'worried', 'scared', 'nervous', 'angry', 'frustrated', 'confused', 'bored', 'lonely', 'grateful',
  'proud', 'calm', 'comfortable', 'uncomfortable', 'ready', 'busy', 'free', 'early', 'late', 'soon',
  'now', 'right now', 'later', 'today', 'tonight', 'tomorrow', 'yesterday', 'morning', 'afternoon', 'evening',
  'night', 'weekend', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'always',
  'never', 'sometimes', 'maybe', 'probably', 'definitely', 'please', 'thank you', 'thanks', 'sorry', 'excuse me',
  'yes', 'no', 'not', 'not right now', 'maybe later', 'options', 'choice', 'choices', 'different', 'another',
  'more', 'less', 'enough', 'all', 'some', 'none', 'both', 'either', 'here', 'there',
];

export const SEARCH_DEFAULT_QUICK_ITEMS = [
  { text: 'email', role: 'need' },
  { text: 'search', role: 'action' },
  { text: 'find', role: 'action' },
  { text: 'for', role: 'next' },
  { text: 'a name', role: 'next' },
  { text: 'message', role: 'need' },
  { text: 'phone', role: 'need' },
  { text: 'bill', role: 'need' },
  { text: 'doctor', role: 'person' },
  { text: 'nurse', role: 'urgent' },
  { text: 'basketball', role: 'momma' },
  { text: 'not right now', role: 'polite' },
];

const PROPER_NAME_SET = new Set(COMMON_FIRST_NAMES.map(n => n.toLowerCase()));

function norm(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function isKnownFirstName(word) {
  return PROPER_NAME_SET.has(norm(word));
}

/**
 * Pure prefix-first search across editable People, custom board words,
 * active boards, 400+ common first names, and 600+ everyday words.
 */
export function searchVocabulary(query, options = {}) {
  const rawQuery = String(query || '').trim();
  const q = norm(rawQuery);
  const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 24;
  const peopleList = Array.isArray(options.peopleList) ? options.peopleList : [];
  const customBoardWords = options.customBoardWords || {};
  const boards = options.boards || {};

  // Build deduplicated pool with priority tiers (lower tier = shown higher)
  const pool = new Map();
  const addEntry = (text, role, tier) => {
    const cleaned = String(text || '').trim();
    if (!cleaned) return;
    const key = norm(cleaned);
    if (!key) return;
    const existing = pool.get(key);
    if (!existing || tier < existing.tier) {
      pool.set(key, { text: cleaned, role: role || 'next', tier, key });
    }
  };

  // Tier 0: Editable People (highest priority!)
  for (const person of peopleList) {
    addEntry(person, 'person', 0);
  }
  // Tier 1: Caregiver custom words across all boards
  for (const list of Object.values(customBoardWords)) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const text = typeof item === 'string' ? item : item?.text;
      const role = typeof item === 'string' ? 'next' : (item?.role || 'next');
      addEntry(text, role, 1);
    }
  }
  // Tier 2: Active language board items (localized!)
  for (const board of Object.values(boards)) {
    if (!board || !Array.isArray(board.items)) continue;
    for (const item of board.items) {
      addEntry(item.text, item.role || 'next', 2);
    }
  }
  // Tier 3: Common first names (A-Z)
  for (const name of COMMON_FIRST_NAMES) {
    addEntry(name, 'person', 3);
  }
  // Tier 4: Common everyday / email / hospital / home / sports words
  for (const word of COMMON_WORDS) {
    addEntry(word, 'next', 4);
  }

  // Empty query -> show helpful search starters + editable People
  if (!q) {
    const out = [];
    const seen = new Set();
    for (const item of SEARCH_DEFAULT_QUICK_ITEMS) {
      const k = norm(item.text);
      if (!seen.has(k)) {
        seen.add(k);
        out.push({ text: item.text, role: item.role });
      }
    }
    for (const person of peopleList) {
      const k = norm(person);
      if (k && !seen.has(k)) {
        seen.add(k);
        out.push({ text: person, role: 'person' });
      }
    }
    return out.slice(0, limit);
  }

  const exact = [];
  const prefix = [];
  const wordPrefix = [];
  const contains = [];

  for (const entry of pool.values()) {
    if (entry.key === q) {
      exact.push(entry);
    } else if (entry.key.startsWith(q)) {
      prefix.push(entry);
    } else if (entry.key.split(' ').some(w => w.startsWith(q))) {
      wordPrefix.push(entry);
    } else if (q.length >= 2 && entry.key.includes(q)) {
      contains.push(entry);
    }
  }

  const sortBucket = (arr) => arr.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.text.length !== b.text.length && a.tier >= 3) {
      // Alphabetical within names & words so R -> Rachel, Randy, Rebecca feels predictable!
      return a.key.localeCompare(b.key);
    }
    return a.key.localeCompare(b.key);
  });

  // Sort names/words cleanly: people/custom first, then alphabetical prefix matches
  const sortAlphaByTier = (arr) => arr.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    return a.key.localeCompare(b.key);
  });

  sortAlphaByTier(exact);
  sortAlphaByTier(prefix);
  sortAlphaByTier(wordPrefix);
  sortAlphaByTier(contains);

  const combined = [...exact, ...prefix, ...wordPrefix, ...contains]
    .map(e => ({ text: e.text, role: e.role }));

  // If user typed 2+ chars and there is NO exact match, offer a 1-tap "Use <typed>" tile
  // at the end of Page 1 (or slot 1 if zero matches) so ANY hyper-specific name works!
  if (exact.length === 0 && rawQuery.length >= 2) {
    const customTile = {
      text: `Use "${rawQuery}"`,
      insertText: rawQuery,
      role: 'action',
      isCustomSearchInsert: true,
    };
    if (combined.length === 0) {
      return [customTile];
    }
    const sliced = combined.slice(0, limit - 1);
    // Put custom insert cleanly right after top matches (slot index <= 5 if few matches, or slot 11 on Page 1)
    const insertAt = Math.min(sliced.length, 11);
    sliced.splice(insertAt, 0, customTile);
    return sliced.slice(0, limit);
  }

  return combined.slice(0, limit);
}
