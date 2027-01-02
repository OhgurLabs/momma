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
  // Expanded Core Everyday Spoken English Dictionary (v1.1.5)
  'a', 'able', 'about', 'above', 'accept', 'accepted', 'accepting', 'across', 'act', 'action', 'active', 'actually',
  'add', 'added', 'adding', 'address', 'adjust', 'adjusted', 'adjusting', 'admit', 'adult', 'advice', 'afford', 'afraid',
  'after', 'afternoon', 'again', 'against', 'age', 'ago', 'agree', 'agreed', 'agreeing', 'ahead', 'aid', 'air',
  'airplane', 'airport', 'alarm', 'album', 'alive', 'all', 'allow', 'allowed', 'allowing', 'almost', 'alone', 'along',
  'already', 'also', 'although', 'always', 'am', 'amazing', 'amount', 'an', 'and', 'anger', 'angry', 'animal',
  'animals', 'ankle', 'announce', 'annoying', 'another', 'answer', 'answered', 'answering', 'anxious', 'any', 'anybody', 'anyone',
  'anything', 'anyway', 'anywhere', 'apart', 'apartment', 'apologize', 'app', 'appear', 'appeared', 'apple', 'apples', 'appointment',
  'appreciate', 'approach', 'april', 'area', 'argue', 'arm', 'arms', 'army', 'around', 'arrange', 'arrive', 'arrived',
  'arriving', 'art', 'article', 'artist', 'as', 'ask', 'asked', 'asking', 'asleep', 'assist', 'assume', 'assure',
  'at', 'ate', 'attach', 'attached', 'attachment', 'attack', 'attempt', 'attend', 'attention', 'attitude', 'august', 'aunt',
  'author', 'auto', 'available', 'average', 'avoid', 'awake', 'aware', 'away', 'awful', 'awhile', 'baby', 'back',
  'background', 'backpack', 'bacon', 'bad', 'badge', 'badly', 'bag', 'bags', 'bake', 'baked', 'baking', 'balance',
  'bald', 'ball', 'balloon', 'banana', 'bananas', 'band', 'bandage', 'bank', 'bar', 'barbecue', 'barely', 'barn',
  'base', 'baseball', 'basic', 'basically', 'basket', 'basketball', 'bath', 'bathrobe', 'bathroom', 'battery', 'battle', 'be',
  'beach', 'bean', 'beans', 'bear', 'beard', 'beat', 'beautiful', 'became', 'because', 'become', 'becomes', 'becoming',
  'bed', 'bedroom', 'bee', 'beef', 'been', 'beer', 'before', 'began', 'begin', 'beginning', 'begins', 'behind',
  'being', 'believe', 'believed', 'believes', 'bell', 'belly', 'belong', 'below', 'belt', 'bench', 'bend', 'beneath',
  'benefit', 'berry', 'beside', 'best', 'bet', 'better', 'between', 'beyond', 'bible', 'bicycle', 'big', 'bigger',
  'biggest', 'bike', 'bill', 'bills', 'bird', 'birds', 'birth', 'birthday', 'biscuit', 'bit', 'bite', 'bitter',
  'black', 'blanket', 'bleed', 'bleeding', 'bless', 'blessed', 'blind', 'blink', 'block', 'blood', 'blouse', 'blow',
  'blue', 'board', 'boat', 'body', 'boil', 'bold', 'bone', 'bones', 'bonus', 'book', 'books', 'boot',
  'boots', 'border', 'bore', 'bored', 'boring', 'born', 'borrow', 'boss', 'both', 'bother', 'bottle', 'bottom',
  'bought', 'bounce', 'bound', 'bowl', 'box', 'boxes', 'boy', 'boyfriend', 'boys', 'brain', 'brake', 'branch',
  'brand', 'brave', 'bread', 'break', 'breakfast', 'breaking', 'breaks', 'breath', 'breathe', 'breathing', 'breeze', 'brick',
  'bridge', 'brief', 'bright', 'bring', 'bringing', 'brings', 'broad', 'broke', 'broken', 'brother', 'brothers', 'brought',
  'brown', 'bruise', 'brush', 'brushed', 'brushing', 'bubble', 'bucket', 'budget', 'bug', 'build', 'building', 'builds',
  'built', 'bulb', 'bulk', 'bull', 'bump', 'bunch', 'bundle', 'burger', 'burn', 'burned', 'burning', 'burst',
  'bury', 'bus', 'bush', 'business', 'busy', 'but', 'butter', 'button', 'buy', 'buyer', 'buying', 'buys',
  'by', 'bye', 'cab', 'cabin', 'cable', 'cafe', 'cage', 'cake', 'calendar', 'call', 'called', 'calling',
  'calls', 'calm', 'came', 'camera', 'camp', 'campaign', 'can', 'cancel', 'canceled', 'cancer', 'candle', 'candy',
  'cane', 'cannot', 'cap', 'capable', 'capacity', 'cape', 'capital', 'captain', 'caption', 'captions', 'car', 'card',
  'cards', 'care', 'career', 'careful', 'carefully', 'caregiver', 'carpet', 'carrot', 'carry', 'carrying', 'cart', 'cartoon',
  'case', 'cash', 'cast', 'castle', 'cat', 'catch', 'catching', 'category', 'catholic', 'cats', 'cause', 'caution',
  'ceiling', 'celebrate', 'celebration', 'cell', 'cellar', 'center', 'central', 'cereal', 'certain', 'certainly', 'chain', 'chair',
  'chalk', 'challenge', 'champion', 'chance', 'change', 'changed', 'changing', 'channel', 'chapter', 'character', 'charge', 'charged',
  'charger', 'charity', 'chart', 'chase', 'chat', 'cheap', 'cheat', 'check', 'checked', 'checking', 'cheek', 'cheer',
  'cheerful', 'cheese', 'chef', 'chemical', 'chest', 'chew', 'chicken', 'chief', 'child', 'childhood', 'children', 'chili',
  'chill', 'chilly', 'chin', 'chip', 'chips', 'chocolate', 'choice', 'choices', 'choke', 'choose', 'choosing', 'chose',
  'chosen', 'church', 'cider', 'cigar', 'circle', 'city', 'claim', 'clap', 'class', 'classic', 'clean', 'cleaned',
  'cleaning', 'clear', 'clearly', 'clerk', 'clever', 'click', 'client', 'cliff', 'climate', 'climb', 'clinic', 'clip',
  'clock', 'close', 'closed', 'closer', 'closest', 'closet', 'cloth', 'clothes', 'clothing', 'cloud', 'cloudy', 'club',
  'clue', 'coach', 'coal', 'coast', 'coat', 'coffee', 'coin', 'cold', 'collar', 'collect', 'college', 'color',
  'colors', 'comb', 'combine', 'come', 'comedy', 'comes', 'comfort', 'comfortable', 'coming', 'command', 'comment', 'common',
  'communicate', 'communication', 'community', 'company', 'compare', 'complain', 'complaint', 'complete', 'completely', 'computer', 'concern', 'concert',
  'conclude', 'condition', 'confirm', 'confused', 'confusion', 'connect', 'connection', 'consider', 'considered', 'contact', 'contain', 'continue', 'control',
  'convenient', 'conversation', 'cook', 'cooked', 'cookie', 'cookies', 'cooking', 'cool', 'copy', 'cord', 'core', 'corn',
  'corner', 'correct', 'cost', 'cottage', 'cotton', 'couch', 'cough', 'coughing', 'could', 'count', 'counter', 'country',
  'couple', 'courage', 'course', 'court', 'cousin', 'cover', 'covered', 'cow', 'coworker', 'cozy', 'crab', 'crack',
  'cracker', 'craft', 'crash', 'crawl', 'crazy', 'cream', 'create', 'created', 'credit', 'creek', 'crew', 'crib',
  'cricket', 'crime', 'crisp', 'critical', 'crop', 'cross', 'crowd', 'crowded', 'crown', 'cruel', 'cruise', 'crumb',
  'crunch', 'crush', 'cry', 'crying', 'crystal', 'cube', 'cucumber', 'cup', 'cupboard', 'cups', 'cure', 'curious',
  'curl', 'curly', 'current', 'currently', 'curry', 'curtain', 'curve', 'cushion', 'custom', 'customer', 'cut', 'cute',
  'cuts', 'cutting', 'cycle', 'dad', 'daddy', 'daily', 'dairy', 'daisy', 'damage', 'damp', 'dance', 'dancer',
  'dancing', 'danger', 'dangerous', 'dare', 'dark', 'darkness', 'darling', 'dash', 'data', 'date', 'daughter', 'dawn',
  'day', 'days', 'dead', 'deaf', 'deal', 'dear', 'death', 'debate', 'debt', 'december', 'decent', 'decide',
  'decided', 'decision', 'deck', 'declare', 'decorate', 'decrease', 'deep', 'deeply', 'deer', 'defeat', 'defend', 'defense',
  'definitely', 'degree', 'delay', 'delete', 'delicate', 'delicious', 'delight', 'deliver', 'delivery', 'demand', 'dentist', 'deny',
  'department', 'depend', 'deposit', 'depress', 'depressed', 'depth', 'describe', 'desert', 'deserve', 'design', 'desk', 'desperate',
  'dessert', 'destination', 'destroy', 'detail', 'detect', 'determine', 'develop', 'device', 'devil', 'diabetes', 'diagnosis', 'dial',
  'diamond', 'diaper', 'diary', 'dice', 'did', 'didn\'t', 'die', 'diet', 'differ', 'difference', 'different', 'difficult',
  'difficulty', 'dig', 'digital', 'dignity', 'dim', 'dime', 'dine', 'dining', 'dinner', 'dip', 'direct', 'direction',
  'directly', 'director', 'dirt', 'dirty', 'disability', 'disagree', 'disappear', 'disappoint', 'disaster', 'disc', 'discipline', 'discount',
  'discover', 'discuss', 'discussion', 'disease', 'dish', 'dishes', 'disk', 'dismiss', 'display', 'distance', 'distant', 'distinct',
  'distract', 'distress', 'distribute', 'district', 'disturb', 'dive', 'divide', 'divorce', 'dizzy', 'do', 'doctor', 'doctors',
  'document', 'dog', 'dogs', 'doll', 'dollar', 'dollars', 'dolphin', 'domain', 'domestic', 'done', 'donkey', 'donut',
  'door', 'doorbell', 'dosage', 'dose', 'dot', 'double', 'doubt', 'dough', 'down', 'download', 'downstairs', 'downtown',
  'dozen', 'draft', 'drag', 'drain', 'drama', 'dramatic', 'drank', 'draw', 'drawer', 'drawing', 'drawn', 'dread',
  'dream', 'dress', 'dressed', 'dressing', 'drew', 'dried', 'drift', 'drill', 'drink', 'drinking', 'drinks', 'drip',
  'drive', 'driver', 'driving', 'drop', 'dropped', 'dropping', 'drove', 'drown', 'drug', 'drugs', 'drum', 'drunk',
  'dry', 'dryer', 'duck', 'due', 'dull', 'dumb', 'dump', 'dune', 'during', 'dust', 'dusty', 'duty',
  'dvd', 'dying', 'each', 'eager', 'ear', 'earlier', 'early', 'earn', 'earth', 'ease', 'easily', 'east',
  'easter', 'easy', 'eat', 'eaten', 'eating', 'echo', 'edge', 'edit', 'edition', 'editor', 'educate', 'education',
  'effect', 'effective', 'effort', 'egg', 'eggs', 'eight', 'eighteen', 'eighth', 'eighty', 'either', 'elbow', 'elder',
  'elderly', 'elect', 'election', 'electric', 'electricity', 'electronic', 'elegant', 'element', 'elephant', 'elevator', 'eleven', 'else',
  'email', 'emailed', 'emailing', 'emails', 'embarrass', 'emergency', 'emotion', 'emotional', 'emphasis', 'employ', 'employee', 'employer',
  'empty', 'enable', 'encourage', 'end', 'ended', 'ending', 'endless', 'endure', 'enemy', 'energy', 'enforce', 'engage',
  'engine', 'engineer', 'english', 'enjoy', 'enjoyed', 'enjoying', 'enormous', 'enough', 'enter', 'entertain', 'entire', 'entrance',
  'entry', 'envelope', 'environment', 'equal', 'equipment', 'era', 'erase', 'error', 'escape', 'especially', 'essay', 'essential',
  'establish', 'estate', 'estimate', 'etc', 'even', 'evening', 'event', 'eventually', 'ever', 'every', 'everybody', 'everyday',
  'everyone', 'everything', 'everywhere', 'evidence', 'evil', 'exact', 'exactly', 'exam', 'examine', 'example', 'exceed', 'excellent',
  'except', 'exchange', 'excite', 'excited', 'exciting', 'excuse', 'exercise', 'exhaust', 'exhausted', 'exhibit', 'exist', 'exit',
  'expand', 'expect', 'expected', 'expense', 'expensive', 'experience', 'experiment', 'expert', 'explain', 'explained', 'explaining', 'explode',
  'explore', 'express', 'extend', 'extra', 'extreme', 'eye', 'eyebrow', 'eyes', 'fabric', 'face', 'fact', 'factor',
  'factory', 'fade', 'fail', 'failed', 'failing', 'failure', 'faint', 'fair', 'fairly', 'faith', 'fake', 'fall',
  'fallen', 'falling', 'falls', 'false', 'fame', 'familiar', 'family', 'famous', 'fan', 'fancy', 'fantastic', 'far',
  'fare', 'farm', 'farmer', 'farther', 'fashion', 'fast', 'faster', 'fastest', 'fat', 'fatal', 'father', 'fatigue',
  'fault', 'favor', 'favorite', 'fax', 'fear', 'feast', 'feather', 'feature', 'february', 'fed', 'federal', 'feed',
  'feedback', 'feel', 'feeling', 'feelings', 'feels', 'feet', 'fell', 'fellow', 'female', 'fence', 'ferry', 'festival',
  'fetch', 'fever', 'few', 'fiber', 'fiction', 'field', 'fifteen', 'fifth', 'fifty', 'fight', 'figure', 'file',
  'fill', 'filled', 'film', 'filter', 'final', 'finally', 'finance', 'financial', 'find', 'finding', 'finds', 'fine',
  'finger', 'fingers', 'finish', 'finished', 'fire', 'fireplace', 'firm', 'first', 'fish', 'fishing', 'fist', 'fit',
  'fitness', 'five', 'fix', 'fixed', 'fixing', 'flag', 'flame', 'flash', 'flat', 'flavor', 'flaw', 'flee',
  'flesh', 'flexible', 'flight', 'flip', 'float', 'flock', 'flood', 'floor', 'flour', 'flow', 'flower', 'flowers',
  'flu', 'fluid', 'flush', 'flute', 'fly', 'flying', 'foam', 'focus', 'fog', 'foggy', 'fold', 'folder',
  'folks', 'follow', 'followed', 'following', 'fond', 'food', 'fool', 'foot', 'football', 'footprint', 'for', 'forbid',
  'force', 'forecast', 'forehead', 'foreign', 'forest', 'forever', 'forget', 'forgetting', 'forgot', 'forgotten', 'fork', 'form',
  'formal', 'format', 'former', 'formula', 'fort', 'forth', 'fortune', 'forty', 'forward', 'fossil', 'foster', 'fought',
  'found', 'foundation', 'fountain', 'four', 'fourteen', 'fourth', 'fox', 'fraction', 'fragile', 'frame', 'frank', 'free',
  'freedom', 'freeze', 'freezer', 'french', 'frequent', 'frequently', 'fresh', 'friday', 'fridge', 'friend', 'friendly', 'friends',
  'friendship', 'fright', 'frighten', 'frog', 'from', 'front', 'frost', 'frown', 'froze', 'frozen', 'fruit', 'fry',
  'fuel', 'full', 'fully', 'fun', 'function', 'fund', 'funeral', 'funny', 'fur', 'furnace', 'furniture', 'further',
  'fury', 'fuse', 'future', 'fuzzy', 'gain', 'galaxy', 'gallery', 'gallon', 'game', 'games', 'gang', 'gap',
  'garage', 'garbage', 'garden', 'garlic', 'gas', 'gasp', 'gate', 'gather', 'gave', 'gaze', 'gear', 'geese',
  'gel', 'gem', 'general', 'generally', 'generate', 'generous', 'gentle', 'gently', 'genuine', 'get', 'gets', 'getting',
  'ghost', 'giant', 'gift', 'giggle', 'ginger', 'giraffe', 'girl', 'girlfriend', 'girls', 'give', 'given', 'gives',
  'giving', 'glad', 'glance', 'glass', 'glasses', 'glide', 'glimpse', 'glitter', 'globe', 'gloom', 'gloomy', 'glory',
  'glove', 'gloves', 'glow', 'glue', 'go', 'goal', 'goat', 'god', 'goes', 'going', 'gold', 'golden',
  'golf', 'gone', 'good', 'goodbye', 'goodness', 'goods', 'goose', 'gorgeous', 'gospel', 'gossip', 'got', 'gotten',
  'govern', 'government', 'gown', 'grab', 'grabbed', 'grabbing', 'grace', 'grade', 'gradual', 'graduate', 'grain', 'gram',
  'grand', 'grandchild', 'grandchildren', 'granddaughter', 'grandfather', 'grandma', 'grandmother', 'grandpa', 'grandson', 'grape', 'grapefruit', 'grapes',
  'grasp', 'grass', 'grateful', 'grave', 'gravel', 'gravy', 'gray', 'great', 'greater', 'greatest', 'greatly', 'greed',
  'greedy', 'green', 'greet', 'greeting', 'grew', 'grey', 'grid', 'grief', 'grill', 'grim', 'grin', 'grind',
  'grip', 'groan', 'grocery', 'groom', 'groove', 'gross', 'ground', 'group', 'grow', 'growing', 'grown', 'grows',
  'growth', 'guard', 'guess', 'guest', 'guide', 'guilt', 'guilty', 'guitar', 'gulf', 'gum', 'gun', 'guy',
  'gym', 'habit', 'had', 'hadn\'t', 'hair', 'haircut', 'half', 'hall', 'hallway', 'ham', 'hammer', 'hand',
  'handbag', 'handful', 'handle', 'handmade', 'hands', 'handsome', 'hang', 'hanging', 'happen', 'happened', 'happening', 'happily',
  'happiness', 'happy', 'harbor', 'hard', 'harder', 'hardest', 'hardly', 'harm', 'harmful', 'harmony', 'harvest', 'has',
  'hasn\'t', 'hat', 'hatch', 'hate', 'hated', 'hating', 'have', 'haven\'t', 'having', 'hay', 'he', 'head',
  'headache', 'heal', 'healed', 'healing', 'health', 'healthy', 'heap', 'hear', 'heard', 'hearing', 'heart', 'heat',
  'heater', 'heaven', 'heavy', 'heel', 'height', 'held', 'hello', 'helmet', 'help', 'helped', 'helper', 'helpful',
  'helping', 'helpless', 'hem', 'hen', 'hence', 'her', 'herb', 'herd', 'here', 'hero', 'hers', 'herself',
  'hesitate', 'hey', 'hi', 'hidden', 'hide', 'hiding', 'high', 'higher', 'highest', 'highlight', 'highway', 'hike',
  'hill', 'him', 'himself', 'hint', 'hip', 'hire', 'his', 'history', 'hit', 'hitch', 'hive', 'hobby',
  'hockey', 'hold', 'holder', 'holding', 'holds', 'hole', 'holiday', 'hollow', 'holy', 'home', 'homeless', 'homemade',
  'homework', 'honest', 'honestly', 'honey', 'honor', 'hood', 'hook', 'hop', 'hope', 'hoped', 'hopeful', 'hoping',
  'horizon', 'horn', 'horrible', 'horror', 'horse', 'hospital', 'host', 'hot', 'hotel', 'hour', 'hours', 'house',
  'household', 'hover', 'how', 'however', 'hug', 'huge', 'hugged', 'hugging', 'human', 'humble', 'humor', 'hundred',
  'hung', 'hunger', 'hungry', 'hunt', 'hunter', 'hurry', 'hurt', 'hurting', 'hurts', 'husband', 'hush', 'hut',
  'i', 'ice', 'icicle', 'icy', 'idea', 'ideal', 'identify', 'identity', 'idle', 'if', 'ignore', 'ill',
  'illness', 'image', 'imagine', 'immediate', 'immediately', 'immune', 'impact', 'impatient', 'important', 'impossible', 'impress', 'improve',
  'improvement', 'in', 'inch', 'inches', 'include', 'including', 'income', 'increase', 'indeed', 'independent', 'index', 'indicate',
  'indoor', 'industry', 'infant', 'infection', 'infer', 'infinite', 'influence', 'info', 'inform', 'information', 'ingredient', 'inhale',
  'initial', 'inject', 'injection', 'injure', 'injury', 'ink', 'inn', 'inner', 'innocent', 'input', 'inquire', 'insect',
  'insert', 'inside', 'insist', 'inspect', 'inspire', 'install', 'instance', 'instant', 'instead', 'instinct', 'instruct', 'instruction',
  'instrument', 'insult', 'insurance', 'intact', 'intend', 'intense', 'intent', 'interest', 'interested', 'interesting', 'interfere', 'interior',
  'internal', 'internet', 'interrupt', 'interval', 'interview', 'into', 'introduce', 'invade', 'invent', 'invest', 'investigate', 'invite',
  'involve', 'inward', 'iris', 'iron', 'ironic', 'island', 'isolate', 'issue', 'it', 'item', 'items', 'its',
  'itself', 'ivory', 'jacket', 'jade', 'jail', 'jam', 'january', 'jar', 'jaw', 'jazz', 'jealous', 'jeans',
  'jelly', 'jerk', 'jersey', 'jet', 'jewel', 'jewelry', 'job', 'jog', 'join', 'joined', 'joining', 'joint',
  'joke', 'jolly', 'journal', 'journey', 'joy', 'joyful', 'judge', 'judgment', 'juice', 'juicy', 'july', 'jump',
  'jumped', 'jumping', 'june', 'jungle', 'junior', 'junk', 'jury', 'just', 'justice', 'justify', 'keen', 'keep',
  'keeper', 'keeping', 'keeps', 'ketchup', 'kettle', 'key', 'keyboard', 'keys', 'kick', 'kid', 'kidney', 'kids',
  'kill', 'kind', 'kindly', 'kindness', 'king', 'kingdom', 'kiss', 'kissed', 'kissing', 'kit', 'kitchen', 'kite',
  'kitten', 'knee', 'kneel', 'knees', 'knew', 'knife', 'knit', 'knock', 'knot', 'know', 'knowing', 'known',
  'knows', 'knuckle', 'label', 'labor', 'lace', 'lack', 'ladder', 'lady', 'laid', 'lake', 'lamb', 'lame',
  'lamp', 'land', 'landing', 'landlord', 'lane', 'language', 'lantern', 'lap', 'laptop', 'large', 'largely', 'larger',
  'largest', 'laser', 'last', 'late', 'lately', 'later', 'latest', 'laugh', 'laughed', 'laughing', 'laughter', 'launch',
  'laundry', 'lavender', 'law', 'lawn', 'lawsuit', 'lawyer', 'lay', 'layer', 'lazy', 'lead', 'leader', 'leading',
  'leaf', 'league', 'leak', 'lean', 'leap', 'learn', 'learned', 'learning', 'least', 'leather', 'leave', 'leaving',
  'lecture', 'led', 'ledge', 'left', 'leg', 'legal', 'legend', 'lemon', 'lemonade', 'lend', 'length', 'lens',
  'less', 'lesson', 'let', 'letter', 'letters', 'letting', 'lettuce', 'level', 'lever', 'liberty', 'library', 'license',
  'lick', 'lid', 'lie', 'lied', 'life', 'lift', 'lifted', 'lifting', 'light', 'lighter', 'lightning', 'like',
  'liked', 'likely', 'likes', 'liking', 'limb', 'limit', 'limp', 'line', 'linen', 'liner', 'link', 'lion',
  'lip', 'lips', 'liquid', 'list', 'listen', 'listened', 'listening', 'lit', 'liter', 'literature', 'little', 'live',
  'lived', 'lively', 'liver', 'lives', 'living', 'load', 'loaf', 'loan', 'lobby', 'local', 'locate', 'location',
  'lock', 'locked', 'locker', 'lodge', 'log', 'logic', 'lonely', 'long', 'longer', 'look', 'looked', 'looking',
  'looks', 'loop', 'loose', 'loosen', 'lord', 'lose', 'losing', 'loss', 'lost', 'lot', 'lotion', 'lots',
  'loud', 'louder', 'loudly', 'lounge', 'love', 'loved', 'lovely', 'lover', 'loves', 'loving', 'low', 'lower',
  'lowest', 'loyal', 'luck', 'lucky', 'luggage', 'lukewarm', 'lump', 'lunch', 'lung', 'lungs', 'luxury', 'lying',
  'machine', 'mad', 'madam', 'made', 'magazine', 'magic', 'magnet', 'maid', 'mail', 'mailbox', 'main', 'mainly',
  'maintain', 'major', 'majority', 'make', 'maker', 'makes', 'makeup', 'making', 'male', 'mall', 'mama', 'man',
  'manage', 'manager', 'mango', 'manner', 'manual', 'many', 'map', 'maple', 'marble', 'march', 'margin', 'mark',
  'market', 'marriage', 'married', 'marry', 'mask', 'mass', 'massage', 'massive', 'master', 'mat', 'match', 'mate',
  'material', 'math', 'matter', 'mattress', 'mature', 'may', 'maybe', 'mayor', 'me', 'meal', 'mean', 'meaning',
  'means', 'meant', 'meantime', 'meanwhile', 'measure', 'meat', 'mechanic', 'medal', 'media', 'medical', 'medication', 'medicine',
  'medium', 'meet', 'meeting', 'melon', 'melt', 'member', 'memory', 'men', 'mend', 'mental', 'mention', 'menu',
  'mercy', 'mere', 'merely', 'merge', 'merit', 'merry', 'mesh', 'mess', 'message', 'messages', 'metal', 'meter',
  'method', 'microwave', 'mid', 'middle', 'midnight', 'might', 'mild', 'mile', 'milk', 'mill', 'million', 'mind',
  'mine', 'mineral', 'minimum', 'minor', 'minority', 'minus', 'minute', 'minutes', 'miracle', 'mirror', 'miss', 'missed',
  'missing', 'mission', 'mistake', 'mix', 'mixed', 'mixture', 'moan', 'mobile', 'mode', 'model', 'moderate', 'modern',
  'modest', 'modify', 'moist', 'moisture', 'mold', 'molecule', 'mom', 'moment', 'momma', 'mommy', 'monday', 'money',
  'monitor', 'monkey', 'month', 'monthly', 'months', 'mood', 'moon', 'mop', 'moral', 'more', 'morning', 'mortal',
  'moss', 'most', 'mostly', 'motel', 'mother', 'motion', 'motor', 'motorcycle', 'mount', 'mountain', 'mouse', 'mouth',
  'move', 'moved', 'movement', 'moving', 'mow', 'much', 'mud', 'muddy', 'muffin', 'mug', 'multiple', 'multiply',
  'mum', 'mumble', 'muscle', 'museum', 'mushroom', 'music', 'musical', 'musician', 'must', 'mustard', 'mute', 'mutter',
  'my', 'myself', 'mystery', 'myth', 'nail', 'naive', 'naked', 'name', 'named', 'names', 'nap', 'napkin',
  'narrow', 'nasty', 'nation', 'national', 'native', 'natural', 'naturally', 'nature', 'navy', 'near', 'nearby', 'nearly',
  'neat', 'necessary', 'neck', 'necklace', 'need', 'needed', 'needing', 'needle', 'needs', 'negative', 'neglect', 'neighbor',
  'neighborhood', 'neighbors', 'neither', 'nephew', 'nerve', 'nervous', 'nest', 'net', 'network', 'neutral', 'never', 'nevertheless',
  'new', 'news', 'newspaper', 'next', 'nice', 'nicely', 'nickel', 'niece', 'night', 'nightmare', 'nine', 'nineteen',
  'ninety', 'ninth', 'no', 'noble', 'nobody', 'nod', 'noise', 'noisy', 'none', 'noodle', 'noodles', 'noon',
  'nor', 'normal', 'normally', 'north', 'northern', 'nose', 'not', 'note', 'notebook', 'notes', 'nothing', 'notice',
  'notify', 'notion', 'noun', 'novel', 'november', 'now', 'nowhere', 'nuclear', 'nude', 'numb', 'number', 'numbers',
  'nurse', 'nursery', 'nut', 'nutrition', 'nuts', 'oak', 'oar', 'oatmeal', 'oats', 'obey', 'object', 'observe',
  'obtain', 'obvious', 'obviously', 'occasion', 'occasional', 'occupy', 'occur', 'ocean', 'october', 'odd', 'odor', 'of',
  'off', 'offend', 'offer', 'offered', 'office', 'officer', 'official', 'often', 'oh', 'oil', 'ointment', 'ok',
  'okay', 'old', 'older', 'oldest', 'olive', 'omega', 'on', 'once', 'one', 'onion', 'onions', 'online',
  'only', 'onto', 'open', 'opened', 'opening', 'opera', 'operate', 'operation', 'operator', 'opinion', 'opponent', 'opportunity',
  'oppose', 'opposite', 'option', 'options', 'or', 'oral', 'orange', 'orchard', 'order', 'ordered', 'ordering', 'ordinary',
  'organ', 'organic', 'organize', 'orient', 'origin', 'original', 'ornament', 'orphan', 'other', 'others', 'otherwise', 'ought',
  'our', 'ours', 'ourselves', 'out', 'outcome', 'outdoor', 'outer', 'outfit', 'outing', 'outlet', 'outline', 'output',
  'outside', 'oval', 'oven', 'over', 'overall', 'overcome', 'overflow', 'overhead', 'overlook', 'overnight', 'overseas', 'owe',
  'owl', 'own', 'owner', 'ox', 'oxygen', 'oyster', 'pace', 'pack', 'package', 'packed', 'packet', 'pad',
  'paddle', 'page', 'paid', 'pain', 'painful', 'paint', 'painter', 'painting', 'pair', 'pajamas', 'palace', 'pale',
  'palm', 'pan', 'pancake', 'panel', 'panic', 'pantry', 'pants', 'paper', 'parade', 'parcel', 'pardon', 'parent',
  'parents', 'park', 'parking', 'parrot', 'part', 'partial', 'participate', 'particular', 'partner', 'party', 'pass', 'passage',
  'passed', 'passenger', 'passing', 'passion', 'passport', 'past', 'pasta', 'paste', 'pastor', 'pat', 'patch', 'path',
  'patience', 'patient', 'patio', 'patrol', 'pattern', 'pause', 'pave', 'paw', 'pay', 'paying', 'payment', 'pea',
  'peace', 'peaceful', 'peach', 'peak', 'peanut', 'pear', 'pearl', 'peas', 'pedal', 'peek', 'peel', 'peer',
  'peg', 'pen', 'penalty', 'pencil', 'pending', 'penguin', 'penny', 'people', 'pepper', 'per', 'percent', 'perfect',
  'perfectly', 'perform', 'performance', 'perfume', 'perhaps', 'period', 'permanent', 'permission', 'permit', 'person', 'personal', 'personality',
  'persuade', 'pest', 'pet', 'petal', 'pets', 'pharmacy', 'phase', 'phone', 'photo', 'photograph', 'photos', 'phrase',
  'physical', 'physician', 'piano', 'pick', 'picked', 'picking', 'pickle', 'picnic', 'picture', 'pie', 'piece', 'pier',
  'pig', 'pigeon', 'pile', 'pill', 'pillow', 'pills', 'pilot', 'pin', 'pinch', 'pine', 'pineapple', 'pink',
  'pint', 'pioneer', 'pipe', 'pistol', 'pit', 'pitch', 'pitcher', 'pity', 'pizza', 'place', 'placed', 'plain',
  'plan', 'plane', 'planet', 'plank', 'plant', 'plastic', 'plate', 'platform', 'play', 'played', 'player', 'playing',
  'plays', 'pleasant', 'please', 'pleased', 'pleasure', 'plenty', 'plot', 'plow', 'plug', 'plum', 'plumber', 'plump',
  'plunge', 'plus', 'plush', 'pocket', 'pod', 'podcast', 'poem', 'poet', 'poetry', 'point', 'pointed', 'poison',
  'poke', 'polar', 'pole', 'police', 'policy', 'polish', 'polite', 'politely', 'political', 'politics', 'poll', 'pollen',
  'pollute', 'pollution', 'polo', 'pond', 'pony', 'pool', 'poor', 'pop', 'popcorn', 'popular', 'population', 'porch',
  'pork', 'port', 'portable', 'porter', 'portion', 'portrait', 'pose', 'position', 'positive', 'possess', 'possible', 'possibly',
  'post', 'poster', 'pot', 'potato', 'potatoes', 'potential', 'pottery', 'pouch', 'poultry', 'pound', 'pour', 'powder',
  'power', 'powerful', 'practical', 'practice', 'praise', 'pray', 'prayer', 'preach', 'precious', 'precise', 'predict', 'prefer',
  'pregnant', 'prejudice', 'premier', 'prepare', 'prescription', 'presence', 'present', 'preserve', 'president', 'press', 'pressure', 'pretend',
  'pretty', 'prevent', 'previous', 'price', 'pride', 'priest', 'primary', 'prime', 'prince', 'princess', 'principal', 'principle',
  'print', 'printed', 'printer', 'prior', 'priority', 'prison', 'privacy', 'private', 'prize', 'pro', 'probable', 'probably',
  'problem', 'procedure', 'proceed', 'process', 'produce', 'product', 'profession', 'professional', 'professor', 'profile', 'profit', 'program',
  'progress', 'project', 'promise', 'promote', 'prompt', 'proof', 'proper', 'properly', 'property', 'proportion', 'propose', 'protect',
  'protection', 'protein', 'protest', 'proud', 'prove', 'provide', 'provider', 'province', 'provision', 'prune', 'public', 'publish',
  'pudding', 'puddle', 'puff', 'pull', 'pulled', 'pulling', 'pulse', 'pump', 'pumpkin', 'punch', 'punctual', 'punish',
  'pupil', 'puppet', 'puppy', 'purchase', 'pure', 'purple', 'purpose', 'purse', 'push', 'pushed', 'pushing', 'put',
  'puts', 'putting', 'puzzle', 'qualify', 'quality', 'quantity', 'quarrel', 'quarter', 'queen', 'queer', 'question', 'questions',
  'quick', 'quickly', 'quiet', 'quietly', 'quilt', 'quit', 'quite', 'quiz', 'quote', 'rabbit', 'race', 'rack',
  'radar', 'radio', 'radish', 'radius', 'rag', 'rage', 'raid', 'rail', 'rain', 'rainbow', 'rainy', 'raise',
  'raised', 'raisin', 'rake', 'rally', 'ramble', 'ramp', 'ran', 'ranch', 'random', 'range', 'rank', 'rapid',
  'rapidly', 'rare', 'rarely', 'rash', 'rat', 'rate', 'rather', 'ratio', 'raw', 'ray', 'razor', 'reach',
  'reached', 'react', 'reaction', 'read', 'reader', 'reading', 'ready', 'real', 'reality', 'realize', 'really', 'rear',
  'reason', 'reasonable', 'rebel', 'rebuild', 'recall', 'receipt', 'receive', 'recent', 'recently', 'recipe', 'recognize', 'recommend',
  'record', 'recover', 'recovery', 'red', 'reduce', 'reed', 'reef', 'refer', 'reference', 'refine', 'reflect', 'reform',
  'refresh', 'refrigerator', 'refuse', 'regard', 'region', 'register', 'regret', 'regular', 'regularly', 'rehab', 'rehearse', 'reign',
  'reject', 'relate', 'relation', 'relative', 'relax', 'relaxed', 'release', 'relevant', 'reliable', 'relief', 'relieve', 'religion',
  'religious', 'rely', 'remain', 'remark', 'remedy', 'remember', 'remind', 'reminder', 'remote', 'remove', 'rent', 'repair',
  'repeat', 'replace', 'reply', 'report', 'represent', 'request', 'require', 'rescue', 'research', 'resemble', 'reserve', 'resident',
  'resist', 'resolve', 'resort', 'resource', 'respect', 'respond', 'response', 'responsibility', 'rest', 'restaurant', 'restless', 'restore',
  'restrain', 'result', 'results', 'resume', 'retail', 'retain', 'retire', 'retreat', 'return', 'reveal', 'revenge', 'revenue',
  'reverse', 'review', 'revise', 'revive', 'reward', 'rhythm', 'rib', 'ribbon', 'rice', 'rich', 'rid', 'riddle',
  'ride', 'rider', 'ridge', 'rifle', 'right', 'rigid', 'rim', 'ring', 'rinse', 'riot', 'rip', 'ripe',
  'rise', 'risk', 'ritual', 'rival', 'river', 'road', 'roast', 'rob', 'robe', 'robin', 'robot', 'rock',
  'rocket', 'rod', 'rode', 'role', 'roll', 'roller', 'roof', 'room', 'rooster', 'root', 'rope', 'rose',
  'rot', 'rotate', 'rotten', 'rough', 'roughly', 'round', 'route', 'routine', 'row', 'royal', 'rub', 'rubber',
  'rubbish', 'ruby', 'rude', 'rug', 'ruin', 'rule', 'ruler', 'rumble', 'rumor', 'run', 'runner', 'running',
  'runway', 'rural', 'rush', 'rust', 'rusty', 'sack', 'sacred', 'sad', 'saddle', 'sadly', 'safe', 'safely',
  'safety', 'said', 'sail', 'sailor', 'saint', 'sake', 'salad', 'salary', 'sale', 'salmon', 'salon', 'salt',
  'salty', 'salute', 'same', 'sample', 'sand', 'sandal', 'sandwich', 'sandy', 'sane', 'sang', 'sank', 'santa',
  'sap', 'sapphire', 'sarcasm', 'sardine', 'sash', 'sat', 'satin', 'satisfy', 'saturday', 'sauce', 'saucer', 'sausage',
  'save', 'saved', 'saving', 'savings', 'saw', 'say', 'saying', 'says', 'scale', 'scalp', 'scan', 'scar',
  'scarce', 'scare', 'scared', 'scarf', 'scary', 'scatter', 'scene', 'scent', 'schedule', 'scheme', 'scholar', 'school',
  'science', 'scientific', 'scissors', 'scoop', 'scope', 'score', 'scorn', 'scout', 'scramble', 'scrap', 'scrape', 'scratch',
  'scream', 'screen', 'screw', 'script', 'scrub', 'sea', 'seal', 'seam', 'search', 'searched', 'searching', 'season',
  'seat', 'second', 'secret', 'secretary', 'section', 'secure', 'security', 'see', 'seed', 'seek', 'seem', 'seemed',
  'seems', 'seen', 'segment', 'seize', 'seldom', 'select', 'selection', 'self', 'sell', 'selling', 'semester', 'senate',
  'send', 'sending', 'senior', 'sense', 'sensible', 'sensitive', 'sent', 'sentence', 'separate', 'september', 'sequence', 'serene',
  'series', 'serious', 'seriously', 'servant', 'serve', 'server', 'service', 'session', 'set', 'setting', 'settle', 'seven',
  'seventeen', 'seventh', 'seventy', 'several', 'severe', 'sew', 'shade', 'shadow', 'shaft', 'shake', 'shall', 'shallow',
  'shame', 'shampoo', 'shape', 'share', 'shared', 'shark', 'sharp', 'shave', 'shawl', 'she', 'shed', 'sheep',
  'sheet', 'shelf', 'shell', 'shelter', 'shepherd', 'sheriff', 'shield', 'shift', 'shine', 'shiny', 'ship', 'shirt',
  'shiver', 'shock', 'shoe', 'shoelace', 'shoes', 'shone', 'shook', 'shoot', 'shop', 'shopper', 'shopping', 'shore',
  'short', 'shorter', 'shortly', 'shorts', 'shot', 'should', 'shoulder', 'shout', 'shove', 'shovel', 'show', 'showed',
  'shower', 'showing', 'shown', 'shows', 'shred', 'shrimp', 'shrink', 'shrug', 'shut', 'shutter', 'shy', 'sibling',
  'sick', 'sickness', 'side', 'sidewalk', 'sigh', 'sight', 'sign', 'signal', 'signature', 'silence', 'silent', 'silk',
  'silly', 'silver', 'similar', 'simple', 'simply', 'sin', 'since', 'sincere', 'sing', 'singer', 'single', 'sink',
  'sip', 'sir', 'sister', 'sit', 'site', 'sitting', 'situation', 'six', 'sixteen', 'sixth', 'sixty', 'size',
  'skate', 'ski', 'skill', 'skilled', 'skin', 'skip', 'skirt', 'skull', 'sky', 'slab', 'slam', 'slap',
  'slash', 'slate', 'slave', 'sled', 'sleep', 'sleeping', 'sleepy', 'sleeve', 'slice', 'slick', 'slide', 'slight',
  'slightly', 'slim', 'slime', 'slip', 'slipper', 'slippery', 'slit', 'slope', 'slot', 'slow', 'slower', 'slowly',
  'slumber', 'sly', 'small', 'smaller', 'smallest', 'smart', 'smash', 'smell', 'smile', 'smiled', 'smiling', 'smoke',
  'smooth', 'snack', 'snail', 'snake', 'snap', 'snare', 'snatch', 'sneak', 'sneeze', 'sniff', 'snore', 'snow',
  'snowy', 'snug', 'so', 'soak', 'soap', 'soar', 'sob', 'soccer', 'social', 'society', 'sock', 'socks',
  'soda', 'sofa', 'soft', 'soften', 'softly', 'soggy', 'soil', 'solar', 'sold', 'soldier', 'sole', 'solid',
  'solo', 'solve', 'some', 'somebody', 'somehow', 'someone', 'something', 'sometime', 'sometimes', 'somewhat', 'somewhere', 'son',
  'song', 'songs', 'soon', 'soothe', 'sore', 'sorrow', 'sorry', 'sort', 'soul', 'sound', 'soup', 'sour',
  'source', 'south', 'southern', 'sow', 'spa', 'space', 'spade', 'span', 'spare', 'spark', 'sparkle', 'sparrow',
  'speak', 'speaker', 'speaking', 'special', 'specialist', 'species', 'specific', 'speech', 'speed', 'spell', 'spend', 'spending',
  'spent', 'spice', 'spicy', 'spider', 'spike', 'spill', 'spin', 'spinach', 'spine', 'spiral', 'spirit', 'spit',
  'spite', 'splash', 'splendid', 'split', 'spoil', 'spoke', 'spoken', 'sponge', 'sponsor', 'spoon', 'sport', 'sports',
  'spot', 'spouse', 'sprain', 'spray', 'spread', 'spring', 'sprinkle', 'sprint', 'sprout', 'spruce', 'spur', 'spy',
  'squad', 'square', 'squash', 'squat', 'squeak', 'squeeze', 'squid', 'squirrel', 'stab', 'stable', 'stack', 'stadium',
  'staff', 'stage', 'stain', 'stair', 'stairs', 'stake', 'stale', 'stalk', 'stall', 'stamp', 'stand', 'standard',
  'standing', 'star', 'starch', 'stare', 'stark', 'start', 'started', 'starting', 'starve', 'state', 'statement', 'station',
  'statue', 'status', 'stay', 'stayed', 'staying', 'steady', 'steak', 'steal', 'steam', 'steel', 'steep', 'steer',
  'stem', 'step', 'stereo', 'stern', 'stew', 'stick', 'sticker', 'sticky', 'stiff', 'still', 'sting', 'stink',
  'stir', 'stitch', 'stock', 'stocking', 'stomach', 'stone', 'stood', 'stool', 'stoop', 'stop', 'stopped', 'stopping',
  'storage', 'store', 'stork', 'storm', 'stormy', 'story', 'stout', 'stove', 'straight', 'strain', 'strand', 'strange',
  'stranger', 'strap', 'straw', 'strawberry', 'stray', 'streak', 'stream', 'street', 'strength', 'stress', 'stretch', 'strict',
  'stride', 'strike', 'string', 'strip', 'stripe', 'strive', 'stroke', 'stroll', 'strong', 'strongly', 'struck', 'structure',
  'struggle', 'stub', 'stubborn', 'stuck', 'student', 'studio', 'study', 'stuff', 'stumble', 'stump', 'stun', 'stunt',
  'stupid', 'sturdy', 'style', 'subject', 'submit', 'subscribe', 'substance', 'subtle', 'subtract', 'suburb', 'subway', 'succeed',
  'success', 'successful', 'such', 'suck', 'sudden', 'suddenly', 'suffer', 'sufficient', 'sugar', 'suggest', 'suit', 'suitable',
  'suitcase', 'suite', 'sum', 'summer', 'summit', 'sun', 'sunday', 'sunflower', 'sunglasses', 'sunlight', 'sunny', 'sunrise',
  'sunset', 'sunshine', 'super', 'superb', 'superior', 'supermarket', 'supper', 'supply', 'support', 'suppose', 'supreme', 'sure',
  'surely', 'surf', 'surface', 'surgeon', 'surgery', 'surname', 'surprise', 'surround', 'survey', 'survive', 'suspect', 'suspend',
  'swallow', 'swamp', 'swan', 'swap', 'swarm', 'sway', 'swear', 'sweat', 'sweater', 'sweep', 'sweet', 'swell',
  'swept', 'swift', 'swim', 'swimming', 'swing', 'switch', 'sword', 'swore', 'sworn', 'symbol', 'symptom', 'sympathy',
  'system', 'table', 'tablet', 'tack', 'tackle', 'taco', 'tag', 'tail', 'tailor', 'take', 'taken', 'takes',
  'taking', 'tale', 'talent', 'talk', 'talked', 'talking', 'tall', 'tame', 'tan', 'tangle', 'tank', 'tap',
  'tape', 'target', 'task', 'taste', 'tasty', 'taught', 'tax', 'taxi', 'tea', 'teach', 'teacher', 'teaching',
  'team', 'tear', 'tease', 'tech', 'technical', 'technology', 'teddy', 'teen', 'teenager', 'teeth', 'telephone', 'telescope',
  'television', 'tell', 'telling', 'tells', 'temper', 'temperature', 'temple', 'temporary', 'tempt', 'ten', 'tend', 'tender',
  'tennis', 'tense', 'tent', 'tenth', 'term', 'terrible', 'terrific', 'territory', 'terror', 'test', 'text', 'texted',
  'texting', 'texture', 'than', 'thank', 'thankful', 'thanks', 'thanksgiving', 'that', 'the', 'theater', 'their', 'theirs',
  'them', 'theme', 'themselves', 'then', 'theory', 'therapy', 'there', 'therefore', 'thermal', 'these', 'they', 'thick',
  'thief', 'thigh', 'thin', 'thing', 'things', 'think', 'thinking', 'thinks', 'third', 'thirst', 'thirsty', 'thirteen',
  'thirty', 'this', 'thorn', 'thorough', 'those', 'though', 'thought', 'thousand', 'thread', 'threat', 'threaten', 'three',
  'threw', 'thrift', 'thrill', 'throat', 'throne', 'through', 'throughout', 'throw', 'throwing', 'thrown', 'thumb', 'thump',
  'thunder', 'thursday', 'thus', 'tick', 'ticket', 'tickle', 'tide', 'tidy', 'tie', 'tiger', 'tight', 'tighten',
  'tile', 'till', 'tilt', 'timber', 'time', 'timer', 'timid', 'tin', 'tiny', 'tip', 'tiptoe', 'tire',
  'tired', 'tissue', 'title', 'to', 'toast', 'tobacco', 'today', 'toddler', 'toe', 'toes', 'together', 'toilet',
  'token', 'told', 'tolerate', 'toll', 'tomato', 'tomorrow', 'ton', 'tone', 'tongue', 'tonight', 'too', 'took',
  'tool', 'tooth', 'toothbrush', 'toothpaste', 'top', 'topic', 'torch', 'tore', 'torn', 'tornado', 'tortoise', 'toss',
  'total', 'totally', 'touch', 'tough', 'tour', 'tourist', 'toward', 'towel', 'tower', 'town', 'toy', 'trace',
  'track', 'tractor', 'trade', 'tradition', 'traffic', 'tragedy', 'trail', 'train', 'trainer', 'training', 'trait', 'tram',
  'tramp', 'transfer', 'transform', 'transit', 'translate', 'translation', 'transmit', 'transport', 'trap', 'trash', 'trauma', 'travel',
  'tray', 'tread', 'treasure', 'treat', 'treatment', 'tree', 'tremble', 'tremendous', 'trend', 'trial', 'triangle', 'tribe',
  'trick', 'tried', 'tries', 'trigger', 'trim', 'trio', 'trip', 'triple', 'triumph', 'trivial', 'trolley', 'troop',
  'trophy', 'tropical', 'trot', 'trouble', 'trough', 'trousers', 'trout', 'truck', 'true', 'truly', 'trumpet', 'trunk',
  'trust', 'truth', 'try', 'trying', 'tub', 'tube', 'tuck', 'tuesday', 'tug', 'tulip', 'tumble', 'tummy',
  'tuna', 'tune', 'tunnel', 'turkey', 'turn', 'turned', 'turning', 'turnip', 'turtle', 'tutor', 'tv', 'twelve',
  'twenty', 'twice', 'twig', 'twilight', 'twin', 'twine', 'twinkle', 'twist', 'two', 'type', 'typical', 'ugly',
  'ultimate', 'umbrella', 'unable', 'unaware', 'uncle', 'uncomfortable', 'under', 'undergo', 'underground', 'underline', 'underneath', 'understand',
  'understanding', 'understood', 'undo', 'uneven', 'unexpected', 'unfair', 'unfold', 'unfortunate', 'unhappy', 'uniform', 'union', 'unique',
  'unit', 'unite', 'universal', 'universe', 'university', 'unknown', 'unless', 'unlike', 'unlikely', 'unlimited', 'unload', 'unlock',
  'unlucky', 'unnecessary', 'unpack', 'unpleasant', 'unplug', 'unreal', 'unsafe', 'unsure', 'untie', 'until', 'unusual', 'unwrap',
  'up', 'update', 'upgrade', 'uphill', 'uphold', 'upon', 'upper', 'upright', 'upset', 'upside', 'upstairs', 'upstream',
  'upward', 'urban', 'urge', 'urgent', 'us', 'usage', 'use', 'used', 'useful', 'user', 'uses', 'using',
  'usual', 'usually', 'utensil', 'utility', 'utmost', 'utter', 'vacant', 'vacation', 'vaccine', 'vacuum', 'vague', 'vain',
  'valid', 'valley', 'valuable', 'value', 'valve', 'van', 'vanilla', 'vanish', 'vanity', 'vapor', 'variable', 'variety',
  'various', 'varnish', 'vary', 'vase', 'vast', 'vault', 'veal', 'vegetable', 'vegetables', 'vehicle', 'veil', 'vein',
  'velvet', 'vendor', 'vent', 'venture', 'venue', 'verb', 'verbal', 'verdict', 'verify', 'verse', 'version', 'versus',
  'vertical', 'very', 'vessel', 'vest', 'veteran', 'vet', 'veto', 'via', 'viable', 'vibrant', 'vice', 'victim',
  'victory', 'video', 'view', 'viewer', 'vigor', 'villa', 'village', 'villain', 'vine', 'vinegar', 'vineyard', 'vintage',
  'violate', 'violent', 'violet', 'violin', 'virtual', 'virtue', 'virus', 'visa', 'visible', 'vision', 'visit', 'visitor',
  'visual', 'vital', 'vitamin', 'vivid', 'vocal', 'voice', 'void', 'volcano', 'volley', 'volleyball', 'volt', 'volume',
  'volunteer', 'vomit', 'vote', 'voter', 'vouch', 'vow', 'vowel', 'voyage', 'wad', 'waddle', 'wade', 'wafer',
  'waffle', 'wag', 'wage', 'wagon', 'waist', 'wait', 'waiter', 'waiting', 'waitress', 'wake', 'waking', 'walk',
  'walker', 'walking', 'wall', 'wallet', 'walnut', 'walrus', 'wand', 'wander', 'want', 'wanted', 'wanting', 'wants',
  'war', 'ward', 'wardrobe', 'ware', 'warehouse', 'warm', 'warmth', 'warn', 'warning', 'warp', 'warrant', 'warrior',
  'wart', 'wary', 'was', 'wash', 'washer', 'washing', 'wasp', 'waste', 'watch', 'watched', 'watching', 'water',
  'waterfall', 'watermelon', 'waterproof', 'wave', 'wax', 'way', 'we', 'weak', 'weakness', 'wealth', 'wealthy', 'weapon',
  'wear', 'wearing', 'weary', 'weather', 'weave', 'web', 'wedding', 'wedge', 'wednesday', 'weed', 'week', 'weekday',
  'weekend', 'weekly', 'weep', 'weigh', 'weight', 'weird', 'welcome', 'weld', 'welfare', 'well', 'went', 'were',
  'west', 'western', 'wet', 'whale', 'wharf', 'what', 'whatever', 'wheat', 'wheel', 'wheelchair', 'when', 'whenever',
  'where', 'whereas', 'wherever', 'whether', 'which', 'while', 'whim', 'whine', 'whip', 'whirl', 'whisk', 'whisker',
  'whiskey', 'whisper', 'whistle', 'white', 'who', 'whoever', 'whole', 'wholesale', 'whom', 'whose', 'why', 'wick',
  'wicked', 'wide', 'widen', 'widespread', 'widow', 'width', 'wife', 'wig', 'wild', 'wilderness', 'wildlife', 'will',
  'willing', 'willow', 'wilt', 'win', 'wind', 'window', 'windy', 'wine', 'wing', 'wink', 'winner', 'winter',
  'wipe', 'wire', 'wisdom', 'wise', 'wish', 'wished', 'wit', 'witch', 'with', 'withdraw', 'wither', 'within',
  'without', 'witness', 'wizard', 'wobble', 'woe', 'woke', 'woken', 'wolf', 'woman', 'women', 'won', 'wonder',
  'wonderful', 'wood', 'wooden', 'wool', 'word', 'words', 'wore', 'work', 'worker', 'working', 'works', 'workshop',
  'world', 'worm', 'worn', 'worried', 'worry', 'worse', 'worship', 'worst', 'worth', 'worthy', 'would', 'wound',
  'wove', 'woven', 'wrap', 'wrath', 'wreath', 'wreck', 'wrench', 'wrestle', 'wring', 'wrinkle', 'wrist', 'write',
  'writer', 'writing', 'written', 'wrong', 'wrote', 'x-ray', 'xylophone', 'yacht', 'yak', 'yam', 'yank', 'yard',
  'yarn', 'yawn', 'yeah', 'year', 'yearly', 'years', 'yeast', 'yell', 'yellow', 'yes', 'yesterday', 'yet',
  'yield', 'yoga', 'yogurt', 'yolk', 'yonder', 'you', 'young', 'younger', 'youngest', 'your', 'yours', 'yourself',
  'yourselves', 'youth', 'zeal', 'zebra', 'zero', 'zest', 'zigzag', 'zinc', 'zip', 'zipper', 'zone', 'zoo',
  'zoom', 'zucchini',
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
const FUZZY_QUERY_RE = /^[a-z0-9' -]+$/;

function norm(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function collapseRuns(s) {
  let out = '';
  let prev = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch !== prev) {
      out += ch;
      prev = ch;
    }
  }
  return out;
}

const DEFAULT_QUICK_KEY_SET = new Set(SEARCH_DEFAULT_QUICK_ITEMS.map(item => norm(item.text)));

function buildStaticEntries(words, role, tier, skipMap) {
  const list = [];
  const map = new Map();
  for (const raw of words) {
    const cleaned = String(raw || '').trim();
    if (!cleaned) continue;
    const key = norm(cleaned);
    if (!key || map.has(key) || (skipMap && skipMap.has(key))) continue;
    const entry = {
      text: cleaned,
      role,
      tier,
      key,
      collapsed: collapseRuns(key),
      hasSpace: key.indexOf(' ') !== -1,
    };
    map.set(key, entry);
    list.push(entry);
  }
  return { list, map };
}

const STATIC_COMMON_WORDS = buildStaticEntries(COMMON_WORDS, 'next', 3, null);
const STATIC_FIRST_NAMES = buildStaticEntries(COMMON_FIRST_NAMES, 'person', 5, STATIC_COMMON_WORDS.map);

// Single reused flat Int32Array buffer holding the 3 rolling OSA rows (rPrev2, rPrev, rCurr).
let osaBuf = new Int32Array(3 * 128);

function ensureOsaBuf(stride) {
  if (osaBuf.length < 3 * stride) {
    let next = 128;
    while (next < stride) next *= 2;
    osaBuf = new Int32Array(3 * next);
  }
}

/**
 * Banded optimal-string-alignment Damerau-Levenshtein (adjacent transposition = 1)
 * with early abort. Returns packed (subrank << 4) | dist, or -1 when outside maxDist.
 * subrank 2 = whole-word, subrank 3 = candidate prefix within maxDist of query length.
 */
function osaFuzzyScore(a, b, maxDist) {
  const m = a.length;
  const n = b.length;
  if (n < m - maxDist) return -1;

  const colLimit = n < m + maxDist ? n : m + maxDist;
  const stride = colLimit + 1;
  ensureOsaBuf(stride);

  const INF = maxDist + 1;
  let rPrev2 = 0;
  let rPrev = stride;
  let rCurr = stride * 2;

  for (let j = 0; j <= colLimit; j++) {
    osaBuf[rPrev + j] = j;
  }

  let prevJEnd = colLimit;

  for (let i = 1; i <= m; i++) {
    const jStart = i - maxDist > 1 ? i - maxDist : 1;
    const jEnd = i + maxDist < colLimit ? i + maxDist : colLimit;
    const ca = a.charCodeAt(i - 1);
    const caPrev = i > 1 ? a.charCodeAt(i - 2) : 0;

    osaBuf[rCurr] = i;
    if (jStart > 1) {
      osaBuf[rCurr + jStart - 1] = INF;
    }

    let rowMin = jStart === 1 ? i : INF;

    for (let j = jStart; j <= jEnd; j++) {
      const cb = b.charCodeAt(j - 1);
      const cost = ca === cb ? 0 : 1;

      let best = osaBuf[rPrev + j - 1] + cost;
      const del = (j <= prevJEnd ? osaBuf[rPrev + j] : INF) + 1;
      if (del < best) best = del;
      const ins = osaBuf[rCurr + j - 1] + 1;
      if (ins < best) best = ins;

      if (i > 1 && j > 1 && ca === b.charCodeAt(j - 2) && caPrev === cb) {
        const trans = osaBuf[rPrev2 + j - 2] + 1;
        if (trans < best) best = trans;
      }

      osaBuf[rCurr + j] = best;
      if (best < rowMin) rowMin = best;
    }

    if (rowMin > maxDist) return -1;

    const tmp = rPrev2;
    rPrev2 = rPrev;
    rPrev = rCurr;
    rCurr = tmp;
    prevJEnd = jEnd;
  }

  if (Math.abs(n - m) <= maxDist && n <= colLimit) {
    const whole = osaBuf[rPrev + n];
    if (whole <= maxDist) {
      return (2 << 4) | whole;
    }
  }

  const pStart = m - maxDist > 1 ? m - maxDist : 1;
  const pEnd = n - 1 < m + maxDist ? n - 1 : m + maxDist;
  let bestPrefix = INF;
  for (let j = pStart; j <= pEnd; j++) {
    const d = osaBuf[rPrev + j];
    if (d < bestPrefix) bestPrefix = d;
  }
  if (bestPrefix <= maxDist) {
    return (3 << 4) | bestPrefix;
  }
  return -1;
}

export function isKnownFirstName(word) {
  return PROPER_NAME_SET.has(norm(word));
}

/**
 * Pure prefix-first search across editable People, custom board words,
 * active boards, 400+ common first names, and 600+ everyday words.
 * Queries >= 3 ASCII word characters append stroke-friendly fuzzy matches
 * (duplicate-run collapse + bounded OSA Damerau-Levenshtein) only after
 * the existing exact > prefix > wordPrefix > contains buckets.
 */
export function searchVocabulary(query, options = {}) {
  const rawQuery = String(query || '').trim();
  const q = norm(rawQuery);
  const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 24;
  const peopleList = Array.isArray(options.peopleList) ? options.peopleList : [];
  const customBoardWords = options.customBoardWords || {};
  const boards = options.boards || {};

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

  // Dynamic pool: Tier 0 (People), Tier 1 (customBoardWords), Tier 2 (active boards)
  const dynamicPool = new Map();
  const addDynamic = (text, role, tier) => {
    const cleaned = String(text || '').trim();
    if (!cleaned) return;
    const key = norm(cleaned);
    if (!key) return;
    const existing = dynamicPool.get(key);
    if (!existing || tier < existing.tier) {
      dynamicPool.set(key, {
        text: cleaned,
        role: role || 'next',
        tier,
        key,
        collapsed: null,
        hasSpace: key.indexOf(' ') !== -1,
      });
    }
  };

  for (const person of peopleList) {
    addDynamic(person, 'person', 0);
  }
  for (const list of Object.values(customBoardWords)) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const text = typeof item === 'string' ? item : item?.text;
      const role = typeof item === 'string' ? 'next' : (item?.role || 'next');
      addDynamic(text, role, 1);
    }
  }
  for (const board of Object.values(boards)) {
    if (!board || !Array.isArray(board.items)) continue;
    for (const item of board.items) {
      addDynamic(item.text, item.role || 'next', 2);
    }
  }

  // Tier 4: Any additional prediction-engine words/phrases passed in
  let extraPool = null;
  if (Array.isArray(options.extraWords) && options.extraWords.length > 0) {
    extraPool = new Map();
    for (const word of options.extraWords) {
      const cleaned = String(word || '').trim();
      if (!cleaned) continue;
      const key = norm(cleaned);
      if (!key || dynamicPool.has(key) || STATIC_COMMON_WORDS.map.has(key) || extraPool.has(key)) continue;
      extraPool.set(key, {
        text: cleaned,
        role: 'next',
        tier: 4,
        key,
        collapsed: null,
        hasSpace: key.indexOf(' ') !== -1,
      });
    }
  }

  const fuzzyEnabled = q.length >= 3 && FUZZY_QUERY_RE.test(q);
  const maxDist = q.length >= 6 ? 2 : 1;
  const collapsedQ = fuzzyEnabled ? collapseRuns(q) : '';
  const langNorm = options.lang == null ? '' : norm(options.lang);
  const nonEnglishLang = langNorm !== '' && langNorm !== 'en';
  const skipStaticFuzzy = nonEnglishLang;

  let preferredSet = null;
  if (fuzzyEnabled && Array.isArray(options.preferredTexts) && options.preferredTexts.length > 0) {
    preferredSet = new Set();
    for (const text of options.preferredTexts) {
      const k = norm(text);
      if (k) preferredSet.add(k);
    }
  }

  const exact = [];
  const prefix = [];
  const wordPrefix = [];
  const contains = [];
  const fuzzy = [];

  const classifyEntry = (entry, allowFuzzy) => {
    const key = entry.key;
    if (key === q) {
      exact.push(entry);
      return;
    }
    if (key.startsWith(q)) {
      prefix.push(entry);
      return;
    }
    if (entry.hasSpace && key.split(' ').some(w => w.startsWith(q))) {
      wordPrefix.push(entry);
      return;
    }
    if (q.length >= 2 && key.includes(q)) {
      contains.push(entry);
      return;
    }
    if (!allowFuzzy) return;

    const ck = entry.collapsed !== null ? entry.collapsed : (entry.collapsed = collapseRuns(key));
    let subrank = -1;
    let dist = 0;

    if (ck === collapsedQ) {
      subrank = 0;
      dist = 0;
    } else if (ck.startsWith(collapsedQ)) {
      const cDelta = ck.length - collapsedQ.length;
      if (cDelta <= maxDist) {
        subrank = 1;
        dist = cDelta;
      } else {
        return;
      }
    } else {
      const packed = osaFuzzyScore(collapsedQ, ck, maxDist);
      if (packed === -1) return;
      subrank = packed >> 4;
      dist = packed & 0x0f;
    }

    fuzzy.push({
      text: entry.text,
      role: entry.role,
      tier: entry.tier,
      key,
      subrank,
      dist,
      isPreferred: preferredSet !== null && preferredSet.has(key),
      isUrgentOrCore: entry.role === 'urgent' || entry.role === 'need' || DEFAULT_QUICK_KEY_SET.has(key),
      isPerson: entry.tier === 0,
      lenDelta: Math.abs(key.length - q.length),
    });
  };

  for (const entry of dynamicPool.values()) {
    classifyEntry(entry, fuzzyEnabled);
  }
  const allowCommonFuzzy = fuzzyEnabled && !skipStaticFuzzy;
  for (let i = 0; i < STATIC_COMMON_WORDS.list.length; i++) {
    const entry = STATIC_COMMON_WORDS.list[i];
    if (dynamicPool.has(entry.key)) continue;
    classifyEntry(entry, allowCommonFuzzy);
  }
  if (extraPool !== null) {
    for (const entry of extraPool.values()) {
      classifyEntry(entry, fuzzyEnabled && !nonEnglishLang);
    }
  }
  for (let i = 0; i < STATIC_FIRST_NAMES.list.length; i++) {
    const entry = STATIC_FIRST_NAMES.list[i];
    if (dynamicPool.has(entry.key) || (extraPool !== null && extraPool.has(entry.key))) continue;
    classifyEntry(entry, allowCommonFuzzy);
  }

  // Sort names/words cleanly: people/custom first, then alphabetical prefix matches
  const sortAlphaByTier = (arr) => arr.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    return a.key.localeCompare(b.key);
  });

  sortAlphaByTier(exact);
  sortAlphaByTier(prefix);
  sortAlphaByTier(wordPrefix);
  sortAlphaByTier(contains);

  // Keep the exact > prefix > wordPrefix > contains bucket order, but reserve a
  // name quota at the tail of each bucket slice so common first names stay
  // reachable without crowding everyday words out of the top results.
  const NAME_TIER = 5;
  const nameQuota = Math.min(16, Math.max(6, Math.floor(limit / 3)));
  const combined = [];
  let remaining = limit;
  let nameSlotsLeft = nameQuota;
  for (const bucket of [exact, prefix, wordPrefix, contains]) {
    if (remaining <= 0) break;
    const namesInBucket = bucket.filter(e => e.tier === NAME_TIER).length;
    if (bucket.length <= remaining) {
      for (const entry of bucket) {
        combined.push({ text: entry.text, role: entry.role });
      }
      remaining -= bucket.length;
      nameSlotsLeft = Math.max(0, nameSlotsLeft - namesInBucket);
      continue;
    }
    const words = bucket.filter(e => e.tier < NAME_TIER);
    const names = bucket.filter(e => e.tier === NAME_TIER);
    const reserveNames = Math.min(names.length, nameSlotsLeft, remaining);
    const wordTake = Math.min(words.length, remaining - reserveNames);
    const nameTake = Math.min(names.length, remaining - wordTake);
    for (let i = 0; i < wordTake; i++) {
      combined.push({ text: words[i].text, role: words[i].role });
    }
    for (let i = 0; i < nameTake; i++) {
      combined.push({ text: names[i].text, role: names[i].role });
    }
    remaining -= wordTake + nameTake;
    nameSlotsLeft = Math.max(0, nameSlotsLeft - nameTake);
  }

  // Fuzzy bucket ONLY fills leftover slots after exact > prefix > wordPrefix > contains.
  if (remaining > 0 && fuzzy.length > 0) {
    fuzzy.sort((a, b) => {
      if (a.subrank !== b.subrank) return a.subrank - b.subrank;
      if (a.dist !== b.dist) return a.dist - b.dist;
      if (a.isPreferred !== b.isPreferred) return a.isPreferred ? -1 : 1;
      if (a.isUrgentOrCore !== b.isUrgentOrCore) return a.isUrgentOrCore ? -1 : 1;
      if (a.isPerson !== b.isPerson) return a.isPerson ? -1 : 1;
      if (a.lenDelta !== b.lenDelta) return a.lenDelta - b.lenDelta;
      if (a.tier !== b.tier) return a.tier - b.tier;
      return a.key.localeCompare(b.key);
    });
    const take = Math.min(remaining, fuzzy.length);
    for (let i = 0; i < take; i++) {
      combined.push({ text: fuzzy[i].text, role: fuzzy[i].role });
    }
  }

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
    const sliced = combined.slice(0, Math.max(0, limit - 1));
    // Put custom insert cleanly right after top matches (slot index <= 5 if few matches, or slot 11 on Page 1)
    const insertAt = Math.min(sliced.length, 11);
    sliced.splice(insertAt, 0, customTile);
    return sliced.slice(0, limit);
  }

  return combined.slice(0, limit);
}

function getLetterChipMatchTier(key, q) {
  if (key === q) return 0; // exact
  if (key.startsWith(q)) return 1; // prefix
  if (key.indexOf(' ') !== -1 && key.split(' ').some(w => w.startsWith(q))) return 2; // word-prefix
  if (q.length >= 2 && key.includes(q)) return 3; // substring
  return 4; // fuzzy / other
}

/**
 * Pure ranking helper for iMessage-style letter-mode predictive word chips.
 * Preserves searchVocabulary match tiers (exact > prefix > word-prefix > substring > fuzzy)
 * and within each tier promotes matches found in preferredTexts in prediction order.
 * Deduplicates by normalizeKey-equivalent norm() and returns [] when query is empty.
 */
export function rankLetterWordChips(query, { preferredTexts = [], limit = 24, ...searchOpts } = {}) {
  const q = norm(query);
  if (!q) return [];

  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 24;
  // Pull a wide candidate pool so high-ranking predicted words later in the alphabet
  // (e.g., "water" for query "w") are still available to be promoted inside each tier.
  const poolLimit = Math.max(safeLimit, 10000);
  const candidates = searchVocabulary(query, {
    ...searchOpts,
    preferredTexts,
    limit: poolLimit,
  });

  const prefRank = new Map();
  if (Array.isArray(preferredTexts)) {
    for (let i = 0; i < preferredTexts.length; i++) {
      const k = norm(preferredTexts[i]);
      if (k && !prefRank.has(k)) {
        prefRank.set(k, i);
      }
    }
  }

  const seen = new Set();
  const ranked = [];
  let customTile = null;

  for (let i = 0; i < candidates.length; i++) {
    const item = candidates[i];
    if (!item) continue;
    if (item.isCustomSearchInsert) {
      if (!customTile) customTile = item;
      continue;
    }
    const key = norm(item.text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    ranked.push({
      item,
      tier: getLetterChipMatchTier(key, q),
      pRank: prefRank.has(key) ? prefRank.get(key) : Infinity,
      origIdx: i,
    });
  }

  ranked.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.pRank !== b.pRank) return a.pRank - b.pRank;
    return a.origIdx - b.origIdx;
  });

  const out = ranked.map(entry => entry.item);
  if (customTile) {
    if (safeLimit === 1 && out.length === 0) {
      return [customTile];
    }
    const sliced = out.slice(0, Math.max(0, safeLimit - 1));
    sliced.push(customTile);
    return sliced;
  }
  return out.slice(0, safeLimit);
}
