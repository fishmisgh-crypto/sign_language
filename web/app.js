import { createRecognizer, STATE, CONFIDENCE_HIGH, CONFIDENCE_LOW } from './src/recognizer.js';
import { englishFor, amharicFor } from './src/vocab.js';
import { initSpeech, speakWord, status as speechStatus, cancel as cancelSpeech } from './src/speech.js';

const $ = (id) => document.getElementById(id);

const video = $('video');
const overlay = $('overlay');
const ctx = overlay.getContext('2d');

const cover = $('cover');
const coverTitle = $('cover-title');
const coverText = $('cover-text');
const coverNote = $('cover-note');
const startBtn = $('start-btn');
const stopBtn = $('stop-btn');
const mirrorBtn = $('mirror-btn');
const speakBtn = $('speak-btn');

const phraseEl = $('phrase');
const phraseEnEl = $('phrase-en');
const phraseAmEl = $('phrase-am');
const phraseSpeakBtn = $('phrase-speak');
const phraseSource = $('phrase-source') || { textContent: '' };
const phraseUndoBtn = $('phrase-undo');
const phraseClearBtn = $('phrase-clear');

let phrase = [];
let loadStep = 0;
let lastLoadMessage = '';

let speechLang = 'both';

const SETTLE_MS = 2200;
let settleTimer = null;
let interpreting = false;

const langBtns = { en: $('lang-en'), am: $('lang-am'), both: $('lang-both') };

function setSpeechLang(next) {
  speechLang = next;
  for (const [k, btn] of Object.entries(langBtns)) {
    btn.setAttribute('aria-pressed', String(k === next));
  }
}

function say(en, am) {
  return speakWord(
    speechLang === 'am' ? null : en,
    speechLang === 'en' ? null : am,
  );
}

function renderPhrase() {
  const has = phrase.length > 0;
  phraseEl.classList.toggle('has-words', has);
  phraseEnEl.textContent = phrase.map((w) => w.en).join(' ');

  const allAm = has && phrase.every((w) => w.am);
  phraseAmEl.textContent = allAm ? phrase.map((w) => w.am).join(' ') : '';
  phraseSpeakBtn.disabled = !has;
  phraseUndoBtn.disabled = !has;
  phraseClearBtn.disabled = !has;
}

function pushPhraseWord(label) {
  const a = amharicFor(label);
  phrase.push({ label, en: englishFor(label), am: a ? a.am : '' });
  renderPhrase();
  armSettle();
}

function armSettle() {
  if (settleTimer) clearTimeout(settleTimer);
  settleTimer = setTimeout(deliverMessage, SETTLE_MS);
}

async function deliverMessage() {
  settleTimer = null;
  if (!phrase.length || interpreting) return;
  interpreting = true;
  const words = phrase.map((w) => w.label);
  const fallbackEn = phrase.map((w) => w.en).join(' ');
  const allAm = phrase.every((w) => w.am);
  const fallbackAm = allAm ? phrase.map((w) => w.am).join(' ') : '';

  let en = fallbackEn;
  let am = fallbackAm;
  try {
    const res = await fetch('/api/interpret', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ words }),
    });
    if (res.ok) {
      const j = await res.json();
      if (j.en) en = j.en;
      if (j.am) am = j.am;
      phraseSource.textContent = j.source === 'gemini' ? '' : 'Spoken as signed';
    }
  } catch {
    phraseSource.textContent = 'Spoken as signed';
  }

  phraseEnEl.textContent = en;
  phraseAmEl.textContent = am;
  phraseEl.classList.add('has-words');

  if (speechOn) renderSpeechNote(say(en, am || null));
  interpreting = false;
  phrase = [];
}
const sayBtn = $('say-btn');

const chip = $('chip');
const chipText = $('chip-text');
const meterFill = $('meter-fill');
const readout = $('readout');
const confChip = $('conf-chip');
const confText = $('conf-text');
const wordPlaceholder = $('word-placeholder');
const wordPair = $('word-pair');
const wordEn = $('word-en');
const wordAm = $('word-am');
const wordTr = $('word-tr');
const speechNote = $('speech-note');
const probsBox = $('probs');
const probsList = $('probs-list');

let recognizer = null;
let stream = null;
let mirrored = true;
let speechOn = true;
let current = null;
let bystander = false;

const HAND_EDGES = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],
  [0,17],
];

function renderVocab(labels) {
  const ul = $('vocab');
  if (!ul) return;
  ul.innerHTML = '';
  for (const label of labels) {
    const a = amharicFor(label);
    const li = document.createElement('li');
    li.className = 'word-card';
    li.innerHTML =
      '<span class="en"></span>' +
      (a ? '<span class="am am" lang="am"></span><span class="tr"></span>'
         : '<span class="no-am">No reviewed Amharic — English only</span>');
    li.querySelector('.en').textContent = englishFor(label);
    if (a) {
      li.querySelector('.am').textContent = a.am;
      li.querySelector('.tr').textContent = a.tr;
    }
    ul.appendChild(li);
  }
}

function drawOverlay({ hands, pose }) {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) return;
  if (overlay.width !== w || overlay.height !== h) {
    overlay.width = w;
    overlay.height = h;
  }
  ctx.clearRect(0, 0, w, h);

  if (pose) {
    ctx.strokeStyle = 'rgba(174,176,178,0.34)';
    ctx.lineWidth = Math.max(2, w / 420);
    const seg = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24]];
    ctx.beginPath();
    for (const [a, b] of seg) {
      const p = pose[a], q = pose[b];
      if (!p || !q) continue;
      ctx.moveTo(p.x * w, p.y * h);
      ctx.lineTo(q.x * w, q.y * h);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(90,169,255,0.85)';
  ctx.fillStyle = '#5AA9FF';
  ctx.lineWidth = Math.max(2, w / 300);
  for (const hand of hands) {
    const lm = hand.landmarks;
    if (!lm) continue;
    ctx.beginPath();
    for (const [a, b] of HAND_EDGES) {
      ctx.moveTo(lm[a].x * w, lm[a].y * h);
      ctx.lineTo(lm[b].x * w, lm[b].y * h);
    }
    ctx.stroke();
    const r = Math.max(2.5, w / 240);
    for (const p of lm) {
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

const CHIP_TEXT = {
  [STATE.UNRECOGNIZED]: 'Not recognized',
  [STATE.LOADING]: 'Loading',
  [STATE.IDLE]: 'Ready',
  [STATE.NO_HANDS]: 'No hands in view',
  [STATE.RECOGNIZING]: 'Watching',
  [STATE.HIGH]: 'Recognized',
  [STATE.LOW]: 'Not sure',
  [STATE.ERROR]: 'Error',
};

function setChip(state, text) {
  chip.className = 'chip chip-' + state;
  chipText.textContent = text || CHIP_TEXT[state] || state;
}

function showWord(label, p, uncertain) {
  const a = amharicFor(label);
  wordPlaceholder.hidden = true;
  wordPair.hidden = false;
  wordEn.textContent = englishFor(label);

  if (a) {
    wordAm.textContent = a.am;
    wordAm.hidden = false;
    wordTr.textContent = a.tr;
    wordTr.hidden = false;
  } else {

    wordAm.textContent = '';
    wordAm.hidden = true;
    wordTr.textContent = 'No reviewed Amharic for this word — English only';
    wordTr.hidden = false;
  }

  confChip.hidden = false;
  confChip.className = 'chip ' + (uncertain ? 'chip-low' : 'chip-high');

  confText.textContent = uncertain
    ? 'Not sure — ' + Math.round(p * 100) + '%'
    : 'Recognized — ' + Math.round(p * 100) + '%';
  sayBtn.hidden = false;
}

function clearWord(message) {
  wordPair.hidden = true;
  wordPlaceholder.hidden = false;
  wordPlaceholder.textContent = message;
  confChip.hidden = true;
  sayBtn.hidden = true;
}

function renderProbs(probs, labels) {
  if (!probs) return;
  probsBox.hidden = false;
  phraseEl.hidden = false;
  if (probsList.children.length !== labels.length) {
    probsList.innerHTML = '';
    for (const l of labels) {
      const li = document.createElement('li');
      li.innerHTML = '<span class="pl"></span><span class="pbar"><i></i></span><span class="pv"></span>';
      li.querySelector('.pl').textContent = englishFor(l);
      probsList.appendChild(li);
    }
  }
  probs.forEach((p, i) => {
    const li = probsList.children[i];
    li.querySelector('i').style.width = (p * 100).toFixed(1) + '%';
    li.querySelector('.pv').textContent = p.toFixed(2);
    li.classList.toggle('is-high', p >= CONFIDENCE_HIGH);
    li.classList.toggle('is-low', p >= CONFIDENCE_LOW && p < CONFIDENCE_HIGH);
  });
}

function onState(s) {
  readout.dataset.state = s.state;

  if (typeof s.bufferFill === 'number') {
    meterFill.style.width = Math.min(100, s.bufferFill * 100).toFixed(0) + '%';
  }
  if (s.probs) renderProbs(s.probs, s.labels);

  switch (s.state) {
    case STATE.LOADING:
      setChip(s.state, s.message || 'Loading');
      if (!cover.hidden && s.message) {
        coverText.textContent = s.message + '...';
        lastLoadMessage = s.message;
        coverNote.textContent = 'Step ' + (++loadStep);
      }
      break;

    case STATE.ERROR:
      setChip(s.state, 'Error');
      clearWord(s.message || 'Something went wrong.');
      break;

    case STATE.NO_HANDS:
      setChip(s.state);
      clearWord('Show your hands to the camera.');
      current = null;
      break;

    case STATE.IDLE:
      setChip(s.state);
      clearWord('Sign one of the six words below.');
      break;

    case STATE.RECOGNIZING:
      setChip(s.state, s.bufferFill < 1 ? 'Filling the window' : 'Watching');
      if (!current) clearWord('Keep signing.');
      break;

    case STATE.UNRECOGNIZED:
      setChip(s.state, 'Not recognized');

      clearWord('That sign was not recognized. It may not be one of the words below.');
      current = null;
      break;

    case STATE.LOW:
      setChip(s.state);
      current = s;
      showWord(s.label, s.p, true);
      break;

    case STATE.HIGH:
      setChip(s.state);
      current = s;
      showWord(s.label, s.p, false);

      if (s.fresh) {
        pushPhraseWord(s.label);
        if (speechOn) {
          const a = amharicFor(s.label);
          renderSpeechNote(say(englishFor(s.label), a ? a.am : null));
        }
      }
      break;
  }
}

function renderSpeechNote(result) {
  const st = speechStatus();
  if (!st.supported) {
    speechNote.textContent = 'This browser has no speech output. Text only.';
    return;
  }
  if (!st.amharic) {
    speechNote.textContent = st.note;
    return;
  }
  speechNote.textContent = result && result.spokeAmharic
    ? 'Spoken in English and Amharic.'
    : st.note;
}

async function start() {
  startBtn.disabled = true;
  coverNote.textContent = '';

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    coverTitle.textContent = 'Camera not available';
    coverText.textContent =
      'This browser does not expose a camera API. A camera is required — there is no ' +
      'file-upload path in this build.';
    startBtn.disabled = false;
    return;
  }

  try {
    coverTitle.textContent = 'Starting';
    coverText.textContent = 'Waiting for camera permission.';
    const attempts = [
      { video: { facingMode: bystander ? 'environment' : 'user',
                 width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
      { video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
      { video: true, audio: false },
    ];
    let lastErr = null;
    stream = null;
    for (let i = 0; i < attempts.length && !stream; i++) {
      coverText.textContent = 'Requesting the camera (' + (i + 1) + ' of ' + attempts.length + ')...';
      try {
        stream = await Promise.race([
          navigator.mediaDevices.getUserMedia(attempts[i]),
          new Promise((_, reject) => setTimeout(
            () => reject(new Error('the camera did not respond within 15 seconds')), 15000)),
        ]);
      } catch (e) {
        lastErr = e;
        if (e && e.name === 'NotAllowedError') break;
      }
    }
    if (!stream) throw (lastErr || new Error('no camera could be opened'));
  } catch (err) {

    const name = (err && err.name) || '';
    coverTitle.textContent = name === 'NotAllowedError' ? 'Camera blocked' : 'Camera unavailable';
    coverText.textContent =
      name === 'NotAllowedError'
        ? 'Permission was refused. Allow camera access for this page in your browser’s ' +
          'site settings (the icon at the left of the address bar), then press Start again.'
        : name === 'NotFoundError'
          ? 'No camera was found on this device.'
          : name === 'NotReadableError'
            ? 'The camera is in use by another application. Close anything else using it, ' +
              'then press Start again.'
            : 'The camera could not be opened (' + (name || 'unknown') + '): ' +
              (err && err.message ? err.message : String(err));
    startBtn.disabled = false;
    startBtn.textContent = 'Try again';
    return;
  }

  video.srcObject = stream;
  await video.play().catch(() => {});

  coverTitle.textContent = 'Loading';
  coverText.textContent = 'Starting...';
  coverNote.textContent = '';
  loadStep = 0;

  try {
    recognizer = await createRecognizer({ video, onState, onFrame: drawOverlay });
  } catch (err) {
    coverTitle.textContent = 'Could not load';
    coverText.textContent = String((err && err.message) || err);
    coverNote.textContent = 'Stopped at step ' + loadStep + ': ' + lastLoadMessage;
    startBtn.disabled = false;
    startBtn.textContent = 'Try again';
    return;
  }

  cover.hidden = true;
  stopBtn.hidden = false;
  recognizer.start();
  try {
    renderVocab(recognizer.labels);
    renderSpeechNote(null);
  } catch (e) {
    console.error(e);
  }
}

function stop() {
  if (recognizer) recognizer.stop();
  cancelSpeech();
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  ctx.clearRect(0, 0, overlay.width, overlay.height);
  cover.hidden = false;
  stopBtn.hidden = true;
  startBtn.disabled = false;
  startBtn.textContent = 'Start camera';
  coverTitle.textContent = 'Camera stopped';
  coverText.textContent = 'The camera has been released.';
  setChip('idle', 'Stopped');
  clearWord('Sign one of the six words below.');
}

function applyMirror() {

  const t = mirrored ? 'scaleX(-1)' : 'none';
  video.style.transform = t;
  overlay.style.transform = t;
  mirrorBtn.setAttribute('aria-pressed', String(mirrored));
  mirrorBtn.textContent = mirrored ? 'Mirror' : 'Mirror off';
}

mirrorBtn.addEventListener('click', () => { mirrored = !mirrored; applyMirror(); });

for (const [k, btn] of Object.entries(langBtns)) {
  btn.addEventListener('click', () => setSpeechLang(k));
}

phraseSpeakBtn.addEventListener('click', () => {
  if (settleTimer) { clearTimeout(settleTimer); settleTimer = null; }
  deliverMessage();
});

phraseUndoBtn.addEventListener('click', () => {
  phrase.pop();
  renderPhrase();
});

phraseClearBtn.addEventListener('click', () => {
  if (settleTimer) { clearTimeout(settleTimer); settleTimer = null; }
  phrase = [];
  cancelSpeech();
  phraseSource.textContent = '';
  renderPhrase();
});

speakBtn.addEventListener('click', () => {
  speechOn = !speechOn;
  speakBtn.setAttribute('aria-pressed', String(speechOn));
  speakBtn.textContent = speechOn ? 'Speech on' : 'Speech off';
  if (!speechOn) cancelSpeech();
});

sayBtn.addEventListener('click', () => {
  if (!current) return;
  const a = amharicFor(current.label);
  renderSpeechNote(say(englishFor(current.label), a ? a.am : null));
});

startBtn.addEventListener('click', start);
stopBtn.addEventListener('click', stop);

function setView(isBystander) {
  bystander = isBystander;
  document.body.classList.toggle('bystander', isBystander);
  $('view-self').classList.toggle('is-on', !isBystander);
  $('view-bystander').classList.toggle('is-on', isBystander);
  $('view-self').setAttribute('aria-pressed', String(!isBystander));
  $('view-bystander').setAttribute('aria-pressed', String(isBystander));

  mirrored = !isBystander;
  applyMirror();
}

$('view-self').addEventListener('click', () => setView(false));
$('view-bystander').addEventListener('click', () => setView(true));

window.addEventListener('pagehide', () => {
  if (stream) stream.getTracks().forEach((t) => t.stop());
});

initSpeech();
applyMirror();

fetch('model/manifest.json')
  .then((r) => r.json())
  .then((m) => renderVocab(m.labels))
  .catch(() => {});
