// How often does speech-to-text get a number wrong on a phone line?
// 240 invented, valid numbers: spoken by macOS German voices, sent through a simulated phone line, transcribed by Whisper.
// Conditions, number and seed were fixed before the first run. Nothing is retried because of a wrong result.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { checkDigit, heardNumber, inPairs, isPossible, readBack } from '../core/number.ts';

const KEY = /GROQ_API_KEY="?([^"\n]+)/.exec(readFileSync(new URL('../../agent-diff/.env', import.meta.url), 'utf8'))![1];
const MODEL = 'whisper-large-v3-turbo';
const OUT = new URL('../data/phone.jsonl', import.meta.url).pathname;
const TMP = new URL('../data/audio/', import.meta.url).pathname;
mkdirSync(TMP, { recursive: true });

const VOICES = ['Anna', 'Eddy', 'Flo', 'Sandy', 'Shelley', 'Reed', 'Grandma'];
const LINES = { quiet: null, noisy: 8 } as const; // signal-to-noise ratio in dB
const STYLES = { digits: readBack, pairs: inPairs } as const;
const PER_CONDITION = 60;

let seed = 20261211;
const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const newNumber = () => {
  const ten = String(4 + Math.floor(random() * 6)) + Array.from({ length: 9 }, () => Math.floor(random() * 10)).join('');
  return ten + checkDigit(ten);
};

function speak(text: string, voice: string, file: string) {
  execFileSync('say', ['-v', voice === 'Anna' ? voice : `${voice} (German (Germany))`, '-r', '185', '-o', file, text]);
}

/** Phone line: 300-3400 Hz, 8 kHz mu-law, optionally pink noise at a fixed level below the speech. */
function phoneLine(input: string, output: string, snr: number | null, noiseSeed: number) {
  const band = 'highpass=f=300,lowpass=f=3400';
  if (snr === null) {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', input, '-af', band, '-ar', '8000', '-ac', '1', '-c:a', 'pcm_mulaw', output]);
    return;
  }
  const level = /mean_volume: (-?[\d.]+)/.exec(String(execFileSync('sh', ['-c', `ffmpeg -i "${input}" -af ${band},volumedetect -f null - 2>&1`])))![1];
  const raw = /mean_volume: (-?[\d.]+)/.exec(String(execFileSync('sh', ['-c', `ffmpeg -f lavfi -t 5 -i anoisesrc=c=pink:seed=${noiseSeed}:a=0.5 -af ${band},volumedetect -f null - 2>&1`])))![1];
  const gain = Number(level) - snr - Number(raw);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', input, '-f', 'lavfi', '-i', `anoisesrc=c=pink:seed=${noiseSeed}:a=0.5`,
    '-filter_complex', `[1]volume=${gain}dB[n];[0][n]amix=inputs=2:duration=first:normalize=0,${band}`, '-ar', '8000', '-ac', '1', '-c:a', 'pcm_mulaw', output]);
}

async function transcribe(file: string): Promise<string> {
  for (let i = 0; i < 12; i++) {
    const form = new FormData();
    form.set('file', new Blob([readFileSync(file)]), 'call.wav');
    form.set('model', MODEL); form.set('language', 'de'); form.set('temperature', '0');
    const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${KEY}` }, body: form });
    if (r.ok) return (await r.json() as { text: string }).text.trim();
    if (r.status !== 429 && r.status < 500) throw new Error(`${r.status} ${await r.text()}`);
    await new Promise((f) => setTimeout(f, (Number(r.headers.get('retry-after')) || 5) * 1000 + 500));
  }
  throw new Error('gave up');
}

/** What the caller would notice: wrong length, a check digit that does not fit, or nothing at all. */
export function outcome(said: string, heard: string): 'right' | 'length' | 'check' | 'unnoticed' {
  if (said === heard) return 'right';
  if (heard.length !== 11) return 'length';
  return isPossible(heard) ? 'unnoticed' : 'check';
}

const limit = Number(process.argv[2] ?? Infinity);
const done = existsSync(OUT) ? readFileSync(OUT, 'utf8').trim().split('\n').filter(Boolean).length : 0;
let n = 0;
for (let k = 0; k < PER_CONDITION; k++) for (const [style, say] of Object.entries(STYLES)) for (const [line, snr] of Object.entries(LINES)) {
  const said = newNumber(), voice = VOICES[n % VOICES.length];
  n++;
  if (n <= done || n > limit) continue;
  const a = `${TMP}${n}.aiff`, w = `${TMP}${n}.wav`;
  speak(`Die richtige Marktlokation ist die ${say(said)}.`, voice, a);
  phoneLine(a, w, snr, n);
  const text = await transcribe(w), heard = heardNumber(text);
  appendFileSync(OUT, JSON.stringify({ n, style, line, voice, said, text, heard, outcome: outcome(said, heard) }) + '\n');
  rmSync(a); if (n > 8) rmSync(w);
  console.log(n, style, line, voice, said, heard, outcome(said, heard));
  await new Promise((f) => setTimeout(f, 3000));
}
