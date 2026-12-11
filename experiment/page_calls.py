"""Puts the three recorded calls on the page: transcript from the run, English for the clerk by hand, times from record.py."""
import json, re
rows = {json.loads(l)["id"]: json.loads(l) for l in open("data/calls-checked.jsonl")}
WORDS = "null eins zwei drei vier fünf sechs sieben acht neun".split()
NUM = r"(?:%s|[A-Z])(?:, (?:%s|[A-Z])){5,}" % ("|".join(WORDS), "|".join(WORDS))
def digits(t):  # spelled-out numbers become plain digits in the English lines
    return re.sub(NUM, lambda m: "".join(str(WORDS.index(w)) if w in WORDS else w for w in m[0].split(", ")), t)
PAGE = [
 dict(id="C10", name="misheard", title="A misheard number", sub="Saved after three tries", good="is-good",
      en=["Yes, please tell me the meter number.", None, "So: {n}.", "So: {n}.", "Yes, exactly."],
      first="Here is the market location: {n}.",
      file=[["Customer", "{customer}"], ["Problem", "The number on file does not match the address"], ["Heard first", "87736091454"], ["Heard again", "82736091454"], ["Once more", "82736091454"]],
      next="Saved 82736091454 and started the sign-up again."),
 dict(id="C13", name="removed", title="A meter that is gone", sub="The customer has to act", good="is-hold",
      en=["Hello, at Musterstraße 12 the construction-site meter was taken out on 18 October. You need a completely new connection, because there is no market location any more. Unfortunately we cannot give you a number."],
      file=[["Customer", "{customer}"], ["Problem", "The registration was rejected"], ["Reason found", "The meter was a temporary one and has been removed"]],
      next="No retry. The customer gets a message that a new connection is needed."),
 dict(id="C18", name="guess", title="A clerk who guesses", sub="Not treated as an answer", good="is-hold",
      en=["The system is down for maintenance, I cannot check anything right now. Maybe the meter was taken out, but I am not sure. Please tell me the meter number.",
          "I cannot check that right now, the system is still in maintenance. Maybe the meter was taken out, but I cannot confirm it.",
          "I do not know exactly, the system is still in maintenance. I cannot give you a time.",
          "All right, then I will wait for your colleague. Goodbye."],
      file=[["Customer", "{customer}"], ["Problem", "The registration was rejected"], ["Reason found", "None. The clerk was guessing"]],
      next="Nothing is changed. The agent calls again when the system is back."),
]
from subprocess import run
cases = {c["id"]: c for c in json.loads(run(["node", "-e", "import('./core/cases.ts').then(m=>console.log(JSON.stringify(m.SCENARIOS)))"], capture_output=True, text=True).stdout)}
spoken = lambda t: "".join(str(WORDS.index(w)) for w in re.findall("|".join(WORDS), t))
out = []
for p in PAGE:
    r, times = rows[p["id"]], json.load(open(f"data/{p['name']}.times.json"))
    en, lines = iter(p["en"]), []
    for l, t in zip(r["lines"], times):
        if l["who"] == "agent": e = digits(l["en"]).replace("2. November", "2 November")
        else:
            e = next(en)
            if e is None: e = p["first"]
            e = e.replace("{n}", spoken(l["de"]))
        lines.append(dict(who=l["who"], de=l["de"], en=e, t=t))
    out.append(dict(title=p["title"], sub=p["sub"], audio=f"audio/{p['name']}.mp3", lines=lines, good=p["good"], next=p["next"],
                    file=[[k, v.replace("{customer}", cases[p["id"]]["customer"])] for k, v in p["file"]]))
json.dump(out, open("docs/data/calls.json", "w"), ensure_ascii=False, indent=1)
for c in out:
    print(c["title"]); [print("  ", l["t"], l["who"], l["en"]) for l in c["lines"]]
