import { createGate, STATE } from '../src/gate.js';

const L = ['boy', 'bye', 'close', 'dad', 'drink', 'finish'];
const at = (label, p) => { const v = new Array(L.length).fill((1 - p) / (L.length - 1)); v[L.indexOf(label)] = p; return v; };

let failed = 0;
const check = (name, got, want) => {
  const ok = got === want;
  if (!ok) failed++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${name.padEnd(58)} got ${got}, want ${want}`);
};

{
  const g = createGate(L);
  const r = g.push(at('bye', 0.30), 0);
  check('p=0.30 -> no result shown', r.state, STATE.RECOGNIZING);
  check('p=0.30 -> no label offered', String(r.label), 'null');
}

{
  const g = createGate(L);
  const r = g.push(at('drink', 0.55), 0);
  check('p=0.55 -> marked uncertain', r.state, STATE.LOW);
  check('p=0.55 -> label shown', r.label, 'drink');
  check('p=0.55 -> never auto-spoken', String(r.fresh), 'false');
}

{
  const g = createGate(L);
  check('1st high window is not yet stable', g.push(at('dad', 0.9), 0).state, STATE.LOW);
  check('2nd high window is not yet stable', g.push(at('dad', 0.9), 100).state, STATE.LOW);
  check('3rd high window becomes stable', g.push(at('dad', 0.9), 200).state, STATE.HIGH);
}

{
  const g = createGate(L);
  g.push(at('close', 0.95), 0); g.push(at('close', 0.95), 100);
  const first = g.push(at('close', 0.95), 200);
  check('announced on the transition into stable', String(first.fresh), 'true');
  let extra = 0;
  for (let t = 300; t <= 1200; t += 100) if (g.push(at('close', 0.95), t).fresh) extra++;
  check('held pose does not re-announce', String(extra), '0');
}

{
  const g = createGate(L);
  for (const t of [0, 100, 200]) g.push(at('boy', 0.9), t);
  for (const t of [300, 400]) g.push(at('finish', 0.9), t);
  check('new word announces on its own transition', String(g.push(at('finish', 0.9), 500).fresh), 'true');
}

{
  const g = createGate(L);
  g.push(at('bye', 0.9), 0); g.push(at('dad', 0.9), 100); g.push(at('bye', 0.9), 200);
  check('flapping labels never reach stable', g.push(at('dad', 0.9), 300).state, STATE.LOW);
}

{
  const g = createGate(L);
  for (const t of [0, 100, 200]) g.push(at('drink', 0.9), t);
  for (let t = 300; t < 2600; t += 100) g.push(at('boy', 0.10), t);
  for (const t of [2600, 2700]) g.push(at('drink', 0.9), t);
  check('same word re-announces after a quiet gap', String(g.push(at('drink', 0.9), 2800).fresh), 'true');
}

{
  const g = createGate(L);
  for (const t of [0, 100, 200]) g.push(at('dad', 0.9), t);
  g.clear();
  check('clear() drops the stability history', g.push(at('dad', 0.9), 300).state, STATE.LOW);
}

console.log(failed ? `\n${failed} check(s) FAILED` : '\nPASS — the gate behaves as contract section 6 specifies.');
process.exit(failed ? 1 : 0);
