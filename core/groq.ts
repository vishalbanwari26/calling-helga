import { readFileSync, existsSync } from 'node:fs';

function key(): string {
  if (process.env.GROQ_API_KEY) return process.env.GROQ_API_KEY;
  for (const p of ['../.env', '../../agent-diff/.env']) {
    const u = new URL(p, import.meta.url);
    const m = existsSync(u) && /GROQ_API_KEY="?([^"\n]+)/.exec(readFileSync(u, 'utf8'));
    if (m) return m[1];
  }
  throw new Error('GROQ_API_KEY is missing');
}

/** One JSON answer from Groq. Waits out rate limits, stops on the daily one. */
export async function json<T>(model: string, messages: { role: string; content: string }[], tries = 10): Promise<T> {
  for (let i = 0; i < tries; i++) {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, temperature: 0.2, max_tokens: 900, reasoning_effort: 'low', response_format: { type: 'json_object' } }),
    });
    const body = await r.text();
    if (r.ok) {
      try { return JSON.parse(JSON.parse(body).choices[0].message.content) as T; } catch { continue; }
    }
    if (r.status === 429) {
      if (/per day|TPD/.test(body)) throw new Error(`daily limit: ${body.slice(0, 200)}`);
      await new Promise((f) => setTimeout(f, Math.min(Number(r.headers.get('retry-after')) || 8, 60) * 1000 + 300));
    } else if (r.status === 400 || r.status >= 500) await new Promise((f) => setTimeout(f, 1500));
    else throw new Error(`${r.status} ${body.slice(0, 200)}`);
  }
  throw new Error('no usable answer');
}
