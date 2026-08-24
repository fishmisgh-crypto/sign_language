const AM = 'am';
const EN = 'en';

let voices = [];
let amVoice = null;
let enVoice = null;
let ready = false;

function pick(prefix) {

  return (
    voices.find((v) => v.lang && v.lang.toLowerCase() === prefix) ||
    voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix + '-')) ||
    voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix)) ||
    null
  );
}

function refresh() {
  if (!('speechSynthesis' in window)) return;
  voices = window.speechSynthesis.getVoices() || [];
  amVoice = pick(AM);
  enVoice = pick(EN);
  if (voices.length) ready = true;
}

export function initSpeech() {
  if (!('speechSynthesis' in window)) return;
  refresh();

  window.speechSynthesis.addEventListener('voiceschanged', refresh);
}

export function status() {
  if (!('speechSynthesis' in window)) {
    return { supported: false, amharic: false, english: false,
             note: 'This browser has no speech output.' };
  }
  return {
    supported: true,
    ready,
    amharic: !!amVoice,
    english: !!enVoice,
    amVoiceName: amVoice ? amVoice.name : null,

    note: amVoice
      ? 'Speaking English and Amharic.'
      : 'No Amharic voice on this device — Amharic is shown as text, spoken in English only.',
  };
}

export function cancel() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function utter(text, voice, lang, rate) {
  const u = new SpeechSynthesisUtterance(text);
  if (voice) u.voice = voice;
  u.lang = lang;
  u.rate = rate;
  window.speechSynthesis.speak(u);
  return u;
}

export function speakWord(english, amharic) {
  if (!('speechSynthesis' in window)) {
    return { spokeEnglish: false, spokeAmharic: false };
  }
  refresh();
  window.speechSynthesis.cancel();

  let spokeEnglish = false;
  let spokeAmharic = false;

  if (english) {
    utter(english, enVoice, enVoice ? enVoice.lang : 'en-US', 0.95);
    spokeEnglish = true;
  }

  if (amharic && amVoice) {
    utter(amharic, amVoice, amVoice.lang, 0.92);
    spokeAmharic = true;
  }

  return { spokeEnglish, spokeAmharic };
}
