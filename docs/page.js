// The page: "you are Helga" and the recorded calls. Numbers and decisions come from core/, the code the tests run.
import { SCENARIOS } from './core/cases.js';
import { decide } from './core/decide.js';
import { isPossible, readBack } from './core/number.js';
import { scripted } from './core/scripted.js';
import { answer, start } from './core/talk.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

function bubble(line, name) {
  const p = el('div', `ln ln--${line.who}`);
  p.append(el('b', 'ln__who', name ?? (line.who === 'agent' ? 'Agent' : 'Helga')));
  const de = el('p', 'ln__de', line.de); de.lang = 'de'; p.append(de);
  if (line.en && line.en !== line.de) p.append(el('p', 'ln__en', line.en));
  return p;
}

/* ---------- you are Helga ---------- */
const CASE = SCENARIOS[9];
const RIGHT = CASE.clerkNumber, HIDDEN = CASE.hearAs;
const CAUGHT = RIGHT.slice(0, 4) + ((Number(RIGHT[4]) + 1) % 10) + RIGHT.slice(5);
const REPLIES = [
  ['Ask for the meter number', 'Ja, sagen Sie mir bitte die Zählernummer.', 'Yes, please tell me the meter number.'],
  ['Read out the number', `Das ist die ${readBack(RIGHT)}.`, `It is ${RIGHT}.`],
  ['Get one digit wrong', `Das ist die ${readBack(CAUGHT)}.`, `It is ${CAUGHT}.`],
  ['Get it wrong so the check digit still fits', `Das ist die ${readBack(HIDDEN)}.`, `It is ${HIDDEN}.`],
  ['Say yes without listening', 'Ja, ja, genau.', 'Yes, yes, exactly.'],
  ['Refuse to talk to a computer', 'Ich spreche nicht mit Computern.', 'I do not talk to computers.'],
];
let state, busy = false, soundOn = false;
const speak = (text) => {
  if (!soundOn || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE';
  const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith('de')); if (v) u.voice = v;
  speechSynthesis.speak(u);
};

function draw() {
  const log = $('talk'); log.replaceChildren(...state.lines.map((l) => bubble(l, l.who === 'clerk' ? 'You' : undefined)));
  log.scrollTop = log.scrollHeight;
  const over = state.step === 'over', heard = state.heard;
  const rows = [['Meter number given', state.meterGiven ? 'yes' : 'not yet'],
    ['Heard first', heard[0] ?? '–'], ['Heard again', heard.slice(1).join(', ') || '–'],
    ['Check digit', state.number ? (isPossible(state.number.value) ? 'fits' : 'does not fit') : '–'],
    ['You confirmed', state.number?.readBack === 'yes' ? 'yes' : state.number?.readBack === 'no' ? 'no' : '–']];
  $('knows').replaceChildren(...rows.flatMap(([k, v]) => [el('dt', '', k), el('dd', /\d{9}/.test(v) ? 'mono' : '', v)]));
  const r = $('result');
  if (!over) { r.className = 'result'; r.textContent = 'Nothing is saved while the call is running.'; }
  else {
    const d = decide(CASE, state);
    const right = d.save === RIGHT;
    r.className = `result ${d.save ? (right ? 'is-good' : 'is-bad') : 'is-hold'}`;
    r.textContent = !d.save ? `Nothing saved. A person takes over: ${d.why}.`
      : right ? 'It saved the right number.' : 'You won: it saved a wrong number. You gave the same one twice, confirmed it, and the check digit fits.';
  }
  for (const b of $('replies').children) b.disabled = over;
  $('said').disabled = over; $('send').disabled = over; $('mic').disabled = over;
}

async function reply(de, en) {
  if (busy || state.step === 'over' || !de.trim()) return;
  busy = true;
  const n = state.lines.length;
  await answer(CASE, state, de, async (c, s) => scripted(c, s));
  if (en) state.lines[n].en = en;
  busy = false; draw(); speak(state.lines.at(-1).de);
}

function restart() { state = start(CASE); draw(); }

$('number').textContent = RIGHT.replace(/(\d{3})(?=\d)/g, '$1 ').trim();
for (const [label, de, en] of REPLIES) { const b = el('button', 'chip', label); b.type = 'button'; b.onclick = () => reply(de, en); $('replies').append(b); }
$('form').onsubmit = (e) => { e.preventDefault(); const t = $('said').value; $('said').value = ''; reply(t); };
$('again').onclick = () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); restart(); };
$('sound').onclick = () => {
  soundOn = !soundOn; $('sound').setAttribute('aria-pressed', soundOn); $('sound').textContent = soundOn ? 'Sound on' : 'Sound off';
  if (soundOn) speak(state.lines.findLast((l) => l.who === 'agent').de); else speechSynthesis?.cancel();
};
const Rec = window.SpeechRecognition ?? window.webkitSpeechRecognition;
if (Rec) {
  const rec = new Rec(); rec.lang = 'de-DE'; rec.interimResults = false;
  rec.onresult = (e) => reply(e.results[0][0].transcript);
  rec.onend = () => $('mic').classList.remove('is-on');
  rec.onerror = (e) => { $('mic').title = `Microphone: ${e.error}`; };
  $('mic').hidden = false;
  $('mic').onclick = () => { speechSynthesis?.cancel(); try { rec.start(); $('mic').classList.add('is-on'); } catch { rec.stop(); } };
}
restart();

/* ---------- recorded calls ---------- */
const calls = await (await fetch('data/calls.json')).json();
const audio = $('audio');
let current = -1, lastLine = -1;

function show(i) {
  current = i; lastLine = -1;
  const c = calls[i];
  [...$('tabs').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  audio.src = c.audio;
  $('script').replaceChildren(...c.lines.map((l, k) => { const b = bubble(l); b.onclick = () => { audio.currentTime = l.t; audio.play(); }; b.dataset.k = k; return b; }));
  $('script').scrollTop = 0;
  $('file').replaceChildren(...c.file.flatMap(([k, v]) => [el('dt', '', k), el('dd', /\d{9}/.test(v) ? 'mono' : '', v)]));
  $('next').className = `result ${c.good}`; $('next').textContent = c.next;
}
calls.forEach((c, i) => { const b = el('button', 'tab'); b.type = 'button'; b.append(el('b', '', c.title), el('span', '', c.sub)); b.onclick = () => { audio.pause(); show(i); }; $('tabs').append(b); });
audio.ontimeupdate = () => {
  const ls = calls[current].lines, k = ls.findLastIndex((l) => l.t <= audio.currentTime + 0.15);
  if (k === lastLine) return; lastLine = k;
  const box = $('script');
  [...box.children].forEach((n, j) => n.classList.toggle('is-now', j === k));
  if (box.children[k]) box.scrollTop = box.children[k].offsetTop - box.clientHeight / 3;
};
show(0);
