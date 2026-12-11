# Calling Helga

A demo voice agent that phones a grid operator's clerk about a stuck electricity sign-up, gets the right market-location number, and does not save a wrong one.

**[Try it: you are Helga, the clerk](https://vishalbanwari.tech/calling-helga/)**

The task comes from the [voice-agent challenge](https://github.com/nomos-energy/voice-agent) Nomos published. This is an independent demo. Every customer, address and number is invented, and it dials nobody.

## How a number gets saved

The language model talks. Code says every number, keeps a record of what was heard, and decides what happens after the call ([core/decide.ts](core/decide.ts), [core/talk.ts](core/talk.ts)).

A number is saved only if

1. it has 11 digits and the [check digit](https://bdew.de/media/documents/AWH_Identifikatoren-in-der-Marktkommunikation_Version.1.2.pdf) fits,
2. the clerk said it the same way twice and then said yes to the read-back,
3. it is not the number we already had,
4. the clerk was told the meter number, so it is not another flat.

Otherwise a person takes over. For calls without a number, the agent acts only on a reason that appears in the clerk's own words.

## Results

**Phone line.** 240 invented numbers, spoken by macOS German voices, sent through a simulated phone line (8 kHz, half of them with noise) and transcribed by Whisper large-v3-turbo.

| Line | Numbers | Heard wrong | Wrong length | Check digit does not fit | Unnoticed |
|---|---|---|---|---|---|
| Quiet | 120 | 7 | 7 | 0 | 0 |
| Noisy (8 dB) | 120 | 51 | 33 | 18 | 0 |

The length and the check digit caught all 58. Hearing the number twice caught nothing extra here. It is for the mistakes the check digit cannot see, for example a 2 turned into a 7 in an even place. If a real line shows the same, asking only once would save the clerk a sentence.

**Simulated calls.** 12 invented calls about a number, with mishearings, a busy clerk who says yes to everything, and a clerk who reads out the number we already had. A language model plays the clerk. "Model alone" is the same model with one prompt, told to read every number back.

| After the call | With checks | Model alone |
|---|---|---|
| Right step taken | 11 | 4 |
| Left to a person or a later call | 1 | 2 |
| Wrong step | 0 | 6 |

On its own the model saved five numbers it should not have: one with 12 digits, one whose check digit did not fit, two misheard ones and the number already known to be wrong. In four calls it hung up before the clerk could answer the read-back, and once it made up a postcode.

The other 12 calls, about rejected or unanswered sign-ups, ended with the right step 11 times and with a second call once. They are not compared yet, because the model-alone run hit the daily limit of the free API. All transcripts are in [data](data).

## What it does not show

- The voices are synthetic and the noise level was my choice, so the error rates say nothing about a real call centre. What carries over is which check catches which mistake.
- It can be beaten: if the clerk reads the same wrong number twice, confirms it, and the check digit fits, the agent believes it. There is a test for that. The grid operator's own confirmation message has to be the last check.
- Both sides of the simulated calls are language models. I read the calls and fixed the agent twice before the run reported here, on the same 24 cases, so they are no longer unseen, and the plain prompt it is compared with was not improved at all.
- On the web page the small talk is scripted. The number handling is the same code as in the tests.

## Run it

Node 24 or newer, no packages.

```bash
npm test                              # 27 tests
node build.ts                         # core/*.ts -> docs/core/*.js for the page
node experiment/calls.ts checked      # the 24 calls, needs GROQ_API_KEY in .env
node experiment/calls.ts alone
node experiment/phone.ts              # the 240 numbers, needs macOS and ffmpeg
```
