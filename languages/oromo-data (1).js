// ============================================================
// OROMO (Afaan Oromo) DATASET — matches amharic-data.js structure
// ------------------------------------------------------------
// Afaan Oromo is written in Latin script (Qubee), so there's no
// separate transliteration field — `om` is the actual written
// language, `en` is the English gloss.
// ============================================================

export const CATEGORIES = [
  'greetings', 'needs', 'feelings', 'family', 'places',
  'actions', 'time', 'questions', 'numbers', 'food'
];

// ---------------- VOCABULARY ----------------
export const WORDS = {
  hello:    { om: 'Akkam',            en: 'hello',     category: 'greetings' },
  bye:      { om: 'Nagaatti',         en: 'goodbye',   category: 'greetings' },
  thankyou: { om: 'Galatoomi',        en: 'thank you', category: 'greetings' },
  please:   { om: 'Maaloo',           en: 'please',    category: 'greetings' },
  yes:      { om: 'Eeyyee',           en: 'yes',       category: 'greetings' },
  no:       { om: 'Lakki',            en: 'no',        category: 'greetings' },

  water:    { om: 'Bishaan',          en: 'water',      category: 'needs' },
  food:     { om: 'Nyaata',           en: 'food',       category: 'food' },
  drink:    { om: 'Dhuguu',           en: 'to drink',   category: 'actions' },
  milk:     { om: 'Aannan',           en: 'milk',       category: 'food' },
  hungry:   { om: 'Na beela\'e',      en: "I'm hungry", category: 'needs' },
  thirsty:  { om: 'Dheebuun na qabe', en: "I'm thirsty",category: 'needs' },
  potty:    { om: 'Mana fincaanii',   en: 'bathroom',   category: 'needs' },
  snack:    { om: 'Nyaata xiqqaa',    en: 'snack',      category: 'food' },
  sick:     { om: 'Nan dhukkubsadhe', en: "I'm sick",   category: 'feelings' },
  hot:      { om: "Ho'aa",            en: 'hot',        category: 'feelings' },

  happy:    { om: 'Gammadeera',       en: "I'm happy",  category: 'feelings' },
  sad:      { om: 'Gaddeera',         en: "I'm sad",    category: 'feelings' },
  mad:      { om: 'Aareera',          en: "I'm angry",  category: 'feelings' },
  sleepy:   { om: 'Hirriba na qabe',  en: "I'm sleepy", category: 'feelings' },
  sleep:    { om: 'Rafuu',            en: 'to sleep',   category: 'actions' },
  wait:     { om: 'Eeguu',            en: 'to wait',    category: 'actions' },

  mom:      { om: 'Haadha',           en: 'mother',    category: 'family' },
  dad:      { om: 'Abbaa',            en: 'father',    category: 'family' },
  man:      { om: 'Dhiira',           en: 'man',       category: 'family' },
  girl:     { om: 'Intala',           en: 'girl',      category: 'family' },
  boy:      { om: 'Mucaa dhiiraa',    en: 'boy',       category: 'family' },
  person:   { om: 'Nama',             en: 'person',    category: 'family' },

  home:     { om: 'Mana',             en: 'home',      category: 'places' },
  store:    { om: 'Suuqii',           en: 'store',     category: 'places' },
  go:       { om: 'Deemuu',           en: 'to go',     category: 'actions' },
  finish:   { om: 'Xumuruu',          en: 'to finish', category: 'actions' },
  open:     { om: 'Banuu',            en: 'to open',   category: 'actions' },
  close:    { om: 'Cufuu',            en: 'to close',  category: 'actions' },
  look:     { om: 'Ilaaluu',          en: 'to look',   category: 'actions' },
  listen:   { om: 'Dhaggeeffachuu',   en: 'to listen', category: 'actions' },

  now:      { om: 'Amma',             en: 'now',       category: 'time' },
  later:    { om: 'Boodarra',         en: 'later',     category: 'time' },
  morning:  { om: 'Ganama',           en: 'morning',   category: 'time' },
  night:    { om: 'Halkan',           en: 'night',     category: 'time' },
};

// ---------------- SENTENCES ----------------
export const SENTENCES = [
  {
    id: 'greet_01',
    om: 'Akkam jirta?',
    en: 'How are you? (informal)',
    lit: 'how are-you',
    category: 'greetings',
  },
  {
    id: 'needs_01',
    om: 'Ani bishaan barbaada',
    en: 'I want water',
    lit: 'I water want',
    category: 'needs',
  },
  {
    id: 'needs_02',
    om: 'Mana fincaanii deemuu barbaada',
    en: 'I want to go to the bathroom',
    lit: 'bathroom to-go I-want',
    category: 'needs',
  },
  {
    id: 'feel_01',
    om: 'Dadhabeera, rafuu barbaada',
    en: "I'm tired, I want to sleep",
    lit: 'I-am-tired, to-sleep I-want',
    category: 'feelings',
  },
  {
    id: 'family_01',
    om: 'Haadha kootii fi abbaan koo mana jiru',
    en: 'My mother and father are home',
    lit: 'mother my and father my home they-are',
    category: 'family',
  },
  {
    id: 'action_01',
    om: 'Kitaaba banii dubbisi',
    en: 'Open the book and read',
    lit: 'book open-it and-read',
    category: 'actions',
  },
  {
    id: 'time_01',
    om: 'Ganama mana barumsaa deema',
    en: 'In the morning I go to school',
    lit: 'morning school-house I-go',
    category: 'time',
  },
];

// ---------------- Helper functions ----------------
export function englishFor(label) {
  return WORDS[label]?.en || label;
}

export function oromoFor(label) {
  return WORDS[label] || null;
}

export function wordsByCategory(category) {
  return Object.entries(WORDS)
    .filter(([, w]) => w.category === category)
    .map(([id, w]) => ({ id, ...w }));
}

export function sentencesByCategory(category) {
  return SENTENCES.filter((s) => s.category === category);
}

export function randomWord() {
  const keys = Object.keys(WORDS);
  return WORDS[keys[Math.floor(Math.random() * keys.length)]];
}

export function randomSentence() {
  return SENTENCES[Math.floor(Math.random() * SENTENCES.length)];
}
