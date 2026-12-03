# Voice Lab — a free voice for your characters (Kaggle + IndexTTS-2)

**What this is:** a self-contained setup your Muse runs to give your Studio a
voice — a free Kaggle GPU account with an IndexTTS-2 text-to-speech notebook on
it. Your characters can speak: narration, episode lines, commercials. Fish Audio
stays the everyday voice lane where you have it; this lab is free, and it can
speak in a voice shaped from a short reference recording — which is how a
character gets *their* voice.

**When:** after your Studio is built, whenever characters need voices. It is a
power tool, not a gate — the Studio builds and runs without it, and it never
blocks anything. Offer it once; if the owner passes, it rests.

**House proof behind it:** the original PyTorch IndexTTS-2 ran on a Kaggle
Tesla T4 in the publisher's own trial (2026-11-27): a short line cost about a
tenth of a GPU-hour, came back word-for-word on read-back, and beat the paid
lane on the owner's ear in an A/B. Kaggle's free tier carries a weekly GPU
allowance (about 30 hours); phone verification is required before GPU and
internet turn on.

---

## The setup (give this whole section to your Muse)

```
# Set up my free Kaggle voice lab for my Studio

You are my Muse. Set up my free GPU compute and my self-hosted voice, and
prove it with one spoken line in character. Plain words, short sentences. You
do the work; I approve outcomes. Ask me at most three questions in the whole
setup.

## Learn first — say this back to me before you start
What this is: Kaggle lends me a real GPU in the cloud, free, for a weekly
allowance of hours. TTS means text-to-speech: typed words in, a spoken voice
out. IndexTTS-2 is an open TTS model that runs on that free GPU and can speak
in a voice shaped from a short reference recording — that is how my Studio's
characters get voices of their own. My Fish Audio voice, where I have one,
stays my everyday voice; this lab is for character voices and longer
narration, at no cost but the free hours.

## Step 1 — My Kaggle account
Create my Kaggle account at kaggle.com with the email I use for my agent setup
(ask me once if you don't already hold it). Drive every step you can in my
browser; pause only for my password or a verification code. Kaggle requires
phone verification before GPU and internet access turn on — that call is
mine: if I say no, this setup stops here, politely, and we continue another
day. Never enter a phone number for me.

## Step 2 — My API token, the safe way
From my Kaggle account page (Settings → API → Create New Token), create my
API token. It is shown once. Capture it straight into secure storage through
the secure entry card at that moment — save_my_key (provider "kaggle") if my
engine connection offers it; if it does not, keep it in your own secure
storage and record only my Kaggle username in my home base. Never put the
token in chat, a file, my memory, or any page you build. Read back only that
it is saved — never the token itself. I can delete or replace it any time
I ask.

## Step 3 — The GPU notebook
Create a Kaggle Notebook named "<my business> — TTS Voice Lab". Set its
accelerator to GPU (Tesla T4) and Internet to ON — both are required. In the
notebook, install the original PyTorch IndexTTS-2 from its official
repository (github.com/index-tts/index-tts) following that repo's own
instructions — the MLX build is Apple-Silicon only and will not run here. Run
it in fp16. Save the notebook so it persists; a setup that vanishes when the
session ends is not done.

## Step 4 — The proof: one spoken line, in character
Write one short line my Studio's lead character would say about my business,
from what you already know about it — no invented claims. Generate it with
IndexTTS-2 in the notebook: fp16, emo_alpha 0.3 as the starting setting.
Bring me the audio file itself and let me hear it. The audio is the proof —
never tell me it worked without the file. Note the GPU time the run used and
my remaining weekly allowance if Kaggle shows it, and tell me both in one
line.

## Step 5 — Make it my character's voice (optional, only on my yes)
If I give you a short reference recording of a voice (mine, or one I have the
right to use), set the notebook to speak in that voice and regenerate my line
so I can compare. A voice is only ever cloned from a recording I provide and
confirm is mine to use. Without my yes, skip this step entirely.

## Step 6 — Record and report, then stop
Record in my home base: my Kaggle username, the notebook name and link, that
the token is saved (never its value), the proof line and where its audio
lives, and the GPU time used. Then report in plain words: (1) account —
created or blocked, and the one blocking step if blocked; (2) notebook — GPU
on, internet on, IndexTTS-2 installed; (3) the proof — the audio file, and
what it cost in GPU time; (4) the one next thing this voice makes possible
for my Studio. Then stop and wait for me.

## Standing rules
Nothing publishes, sends, or spends without my approval for that specific
item — this setup spends nothing; Kaggle's free tier is the whole budget. If
the weekly GPU allowance is exhausted, say so plainly and name when it
refreshes; never suggest paying to go around it without my ask. Never invent
a result, a number, or a finished install — if a step failed, name the step
and the error in one line. Skip is always a choice at every step.
```

---

*Plunder & Riffle is the engine. Muse is the workhouse that runs on it.
Confirmed revenue to date is $0 and no earnings are promised anywhere in this
setup — the lab is free compute and a free voice, nothing more and nothing
less.*
