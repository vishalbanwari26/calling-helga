"""Voices one call with Gemini speech and finds where each line starts.
Usage: GEMINI_API_KEY=... python3 experiment/record.py <call id> <out name>"""
import base64, difflib, json, os, re, subprocess, sys, urllib.request, uuid
cid, name = sys.argv[1:3]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
call = next(json.loads(l) for l in open(f"{root}/data/calls-checked.jsonl") if json.loads(l)["id"] == cid)
out = f"{root}/docs/audio/{name}.mp3"; os.makedirs(os.path.dirname(out), exist_ok=True)
pcm = f"{root}/data/audio/{name}.pcm"
if not os.path.exists(pcm):
    text = ("Sprich dieses Telefongespräch auf Deutsch, natürlich und in ruhigem Tempo. Ziffern einzeln, mit kurzen Pausen. "
            "Der Assistent ist freundlich und klar. Helga ist 54, Sachbearbeiterin, etwas in Eile.\n\n"
            + "\n".join(("Assistent: " if l["who"] == "agent" else "Helga: ") + l["de"] for l in call["lines"]))
    v = lambda s, n: {"speaker": s, "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": n}}}
    body = {"contents": [{"parts": [{"text": text}]}], "generationConfig": {"responseModalities": ["AUDIO"],
            "speechConfig": {"multiSpeakerVoiceConfig": {"speakerVoiceConfigs": [v("Assistent", "Iapetus"), v("Helga", "Gacrux")]}}}}
    r = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-tts-preview:generateContent",
                               json.dumps(body).encode(), {"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]})
    try: d = json.load(urllib.request.urlopen(r, timeout=300))
    except urllib.error.HTTPError as e: sys.exit(f"{e.code} {e.read().decode()[:400]}")
    open(pcm, "wb").write(base64.b64decode(d["candidates"][0]["content"]["parts"][0]["inlineData"]["data"]))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", pcm, "-b:a", "64k", out], check=True)

# word times from Whisper, matched to the script
key = re.search(r'GROQ_API_KEY="?([^"\n]+)', open(f"{root}/../agent-diff/.env").read())[1]
res = subprocess.run(["curl", "-s", "https://api.groq.com/openai/v1/audio/transcriptions", "-H", f"Authorization: Bearer {key}", "-F", f"file=@{out}",
                      "-F", "model=whisper-large-v3-turbo", "-F", "language=de", "-F", "response_format=verbose_json", "-F", "timestamp_granularities[]=word"], capture_output=True, text=True).stdout
d = json.loads(res); words = d["words"]
DIG = dict(null="0", eins="1", zwei="2", zwo="2", drei="3", vier="4", fünf="5", sechs="6", sieben="7", acht="8", neun="9")
def units(t):
    return [x for w in re.findall(r"\d|[^\W\d_]+", t.lower()) for x in [DIG.get(w, w)]]
heard = [(u, w["start"]) for w in words for u in units(w["word"])]
script = [(u, i) for i, l in enumerate(call["lines"]) for u in units(l["de"])]
m = difflib.SequenceMatcher(None, [u for u, _ in script], [u for u, _ in heard], autojunk=False)
first = {}
for a, b, n in m.get_matching_blocks():
    for k in range(n): first.setdefault(script[a + k][1], heard[b + k][1])
print(f"{name}: {d['duration']:.0f}s, matched {sum(b.size for b in m.get_matching_blocks())}/{len(script)} words, lines {len(first)}/{len(call['lines'])}")
json.dump([round(first.get(i, -1), 2) for i in range(len(call["lines"]))], open(f"{root}/data/{name}.times.json", "w"))
print(open(f"{root}/data/{name}.times.json").read())
