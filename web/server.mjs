import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT || 8137);

function loadEnv() {
  const out = {};
  const p = join(ROOT, '..', '.env');
  if (!existsSync(p)) return out;
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i > 0) out[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  return out;
}

const ENV = loadEnv();
const GEMINI_KEY = ENV.GEMINI_API_KEY || '';
const GEMINI_MODEL = ENV.GEMINI_MODEL || 'gemini-2.0-flash';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.bin': 'application/octet-stream',
  '.task': 'application/octet-stream',
  '.svg': 'image/svg+xml',
};

const PROMPT = [
  'You turn a sequence of recognized sign-language words into one natural sentence.',
  '',
  'Rules:',
  '- The words arrive in the order they were signed. Word order in sign language is not',
  '  English word order, so reorder freely to produce natural English.',
  '- Add only the function words English grammar requires (articles, copula, pronouns).',
  '  Never introduce new content: no nouns, verbs, or ideas that are not in the input.',
  '- If the words do not form a coherent message, return them joined plainly. Do not invent',
  '  a meaning to make it sound fluent.',
  '- Keep it short. This is spoken aloud to a person waiting.',
  '',
  'Return ONLY minified JSON: {"en":"<English sentence>","am":"<Amharic translation>"}',
  'No markdown, no code fence, no commentary.',
].join('\n');

async function interpret(words) {
  const plain = words.join(' ');
  if (!GEMINI_KEY) {
    return { en: plain, am: '', source: 'passthrough', reason: 'no GEMINI_API_KEY in .env' };
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`;
  const body = {
    system_instruction: { parts: [{ text: PROMPT }] },
    contents: [{ role: 'user', parts: [{ text: 'Signed words: ' + plain }] }],
    generationConfig: { temperature: 0.2, maxOutputTokens: 200, responseMimeType: 'application/json' },
  };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      return { en: plain, am: '', source: 'passthrough', reason: `gemini ${res.status}` };
    }
    const j = await res.json();
    const txt = j?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const parsed = JSON.parse(txt);
    return {
      en: String(parsed.en || plain),
      am: String(parsed.am || ''),
      source: 'gemini',
    };
  } catch (err) {
    return { en: plain, am: '', source: 'passthrough', reason: String(err.message || err) };
  } finally {
    clearTimeout(timer);
  }
}

createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/api/interpret') {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 4096) { res.writeHead(413).end(); return; }
    }
    let words = [];
    try {
      const parsed = JSON.parse(raw || '{}');
      if (Array.isArray(parsed.words)) {
        words = parsed.words.filter((w) => typeof w === 'string').slice(0, 40);
      }
    } catch {  }
    if (!words.length) {
      res.writeHead(400, { 'content-type': 'application/json' })
         .end(JSON.stringify({ error: 'words[] required' }));
      return;
    }
    const out = await interpret(words);
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
       .end(JSON.stringify(out));
    return;
  }

  if (req.method === 'GET' && req.url === '/api/status') {
    res.writeHead(200, { 'content-type': 'application/json' })
       .end(JSON.stringify({ gemini: Boolean(GEMINI_KEY), model: GEMINI_MODEL }));
    return;
  }

  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const rel = normalize(urlPath === '/' ? '/index.html' : urlPath);
  const file = join(ROOT, rel);
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try {
    const buf = await readFile(file);
    const ext = extname(file);
    const noStore = ['.html', '.js', '.mjs', '.css', '.json'].includes(ext);
    res.writeHead(200, {
      'content-type': MIME[ext] || 'application/octet-stream',
      'cache-control': noStore ? 'no-store, must-revalidate' : 'no-cache',
      'content-length': buf.length,
    });
    res.end(req.method === 'HEAD' ? undefined : buf);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Sign Language  http://127.0.0.1:${PORT}`);
  console.log(GEMINI_KEY
    ? `Gemini: ${GEMINI_MODEL} (key loaded server-side, never sent to the browser)`
    : 'Gemini: no key in .env — messages are spoken as the plain word sequence');
});
