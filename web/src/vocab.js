export const AMHARIC = {
  hello:    { am: 'ሰላም',          tr: 'selam' },
  bye:      { am: 'ደህና ሁን',       tr: 'dehna hun' },
  thankyou: { am: 'አመሰግናለሁ',      tr: 'ameseginalehu' },
  please:   { am: 'እባክዎ',          tr: 'ebakwo' },
  yes:      { am: 'አዎ',            tr: 'awo' },
  no:       { am: 'አይ',            tr: 'ay' },
  water:    { am: 'ውሃ',            tr: 'wuha' },
  food:     { am: 'ምግብ',           tr: 'migib' },
  drink:    { am: 'መጠጣት',         tr: "met'et'at" },
  milk:     { am: 'ወተት',           tr: 'wetet' },
  hungry:   { am: 'ራበኝ',           tr: 'rabegn' },
  thirsty:  { am: 'ጠማኝ',           tr: "t'emagn" },
  potty:    { am: 'ሽንት ቤት',        tr: 'shint bet' },
  snack:    { am: 'መክሰስ',          tr: 'mekses' },
  sick:     { am: 'አሞኛል',          tr: 'amognal' },
  hot:      { am: 'ሞቃት',           tr: 'moqat' },
  happy:    { am: 'ደስ ብሎኛል',      tr: 'des blognal' },
  sad:      { am: 'አዝኛለሁ',        tr: 'aznyalehu' },
  mad:      { am: 'ተናድጃለሁ',       tr: 'tenadjalehu' },
  sleepy:   { am: 'እንቅልፌ መጣ',     tr: "inqilfe met'a" },
  sleep:    { am: 'መተኛት',          tr: 'metegnat' },
  wait:     { am: 'መቆየት',          tr: 'meqoyet' },
  mom:      { am: 'እናት',           tr: 'enat' },
  dad:      { am: 'አባት',           tr: 'abat' },
  man:      { am: 'ወንድ',           tr: 'wend' },
  girl:     { am: 'ሴት ልጅ',         tr: 'set lij' },
  boy:      { am: 'ወንድ ልጅ',        tr: 'wend lij' },
  person:   { am: 'ሰው',            tr: 'sew' },
  home:     { am: 'ቤት',            tr: 'bet' },
  store:    { am: 'ሱቅ',            tr: 'suq' },
  go:       { am: 'መሄድ',           tr: 'mehed' },
  finish:   { am: 'መጨረስ',          tr: 'mecheres' },
  open:     { am: 'መክፈት',          tr: 'mekfet' },
  close:    { am: 'መዝጋት',          tr: 'mezgat' },
  look:     { am: 'መመልከት',        tr: 'memelket' },
  listen:   { am: 'ማዳመጥ',          tr: "madamet'" },
  now:      { am: 'አሁን',           tr: 'ahun' },
  later:    { am: 'በኋላ',           tr: 'behwala' },
  morning:  { am: 'ጠዋት',           tr: "t'ewat" },
  night:    { am: 'ሌሊት',           tr: 'lelit' },
};

const DISPLAY = { thankyou: 'thank you' };

export function englishFor(label) {
  return DISPLAY[label] || label;
}

export function amharicFor(label) {
  return AMHARIC[label] || null;
}
