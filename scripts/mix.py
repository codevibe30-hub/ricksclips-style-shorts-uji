#!/usr/bin/env python3
"""Mix VO (Speko Puck) + newly generated gamelan-flavoured backsound + SFX.
Backsound is synthesized here (original pentatonic pattern), no library track."""
import json, os, subprocess, wave
import numpy as np
ROOT = os.path.expanduser("~/workspace/ricksclips-style-shorts-uji")
timing = json.load(open(f"{ROOT}/src/timing.json"))
TOTAL = timing["total"]; SR = 48000
n = int(TOTAL * SR)
music = np.zeros(n); sfx = np.zeros(n)

def add(buf, sig, at):
    i = int(at * SR); j = min(n, i + len(sig))
    if j > i: buf[i:j] += sig[:j - i]

def pluck(freq, dur=0.55, amp=0.16):
    t = np.arange(int(dur * SR)) / SR
    env = np.exp(-t * 7)
    return amp * env * (np.sin(2*np.pi*freq*t) + 0.45*np.sin(2*np.pi*freq*2.01*t) + 0.2*np.sin(2*np.pi*freq*3.02*t))

def thump(freq=82, dur=0.28, amp=0.30):
    t = np.arange(int(dur * SR)) / SR
    f = freq * (1 - 0.35 * t / dur)
    return amp * np.exp(-t * 11) * np.sin(2*np.pi*np.cumsum(f)/SR)

# pelog-ish pentatonic on D, cheerful interlocking pattern, 112 bpm
scale = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99]
melody = [4,5,4,2, 3,4,5,4, 2,3,4,3, 1,2,3,2, 4,5,6,5, 4,3,2,3, 4,4,3,2, 1,2,0,1]
beat = 60/112; step = beat/2
t = 0.15; i = 0
while t < TOTAL - 0.4:
    night = 47.45 < t < 55.55
    amp = 0.085 if night else 0.13
    add(music, pluck(scale[melody[i % len(melody)]], amp=amp), t)
    if i % 2 == 1: add(music, pluck(scale[melody[(i+4) % len(melody)]]*2, dur=0.3, amp=amp*0.45), t)
    if i % 8 == 0: add(music, pluck(scale[0]/2, dur=1.4, amp=0.16), t)       # gong-ish low
    if i % 4 == 2: add(music, thump(96, amp=0.20), t)                        # kendang
    if i % 4 == 0: add(music, thump(74, amp=0.24), t)
    t += step; i += 1
fade = int(1.2*SR); music[-fade:] *= np.linspace(1, 0, fade)
music[:int(0.3*SR)] *= np.linspace(0, 1, int(0.3*SR))

def bell(freq=2093, dur=0.5, amp=0.22):
    t = np.arange(int(dur*SR))/SR
    return amp*np.exp(-t*9)*(np.sin(2*np.pi*freq*t)+0.5*np.sin(2*np.pi*freq*2.76*t))
def boing(dur=0.42, amp=0.20):
    t = np.arange(int(dur*SR))/SR
    f = 140 + 260*np.exp(-t*6)*np.abs(np.sin(t*22))
    return amp*np.exp(-t*5)*np.sin(2*np.pi*np.cumsum(f)/SR)
def pop(amp=0.25):
    t = np.arange(int(0.16*SR))/SR
    f = 300 + 700*t/0.16
    return amp*np.exp(-t*16)*np.sin(2*np.pi*np.cumsum(f)/SR)
def whoosh(dur=0.7, amp=0.10):
    rng = np.random.default_rng(7)
    x = rng.standard_normal(int(dur*SR))
    x = np.convolve(x, np.ones(240)/240, mode="same")
    env = np.sin(np.linspace(0, np.pi, len(x)))**2
    return amp*env*x/np.max(np.abs(x))

for k in range(4): add(sfx, bell(), 4.15 + k*0.42)          # ting ting gerobak
for k in range(3): add(sfx, pop(), 10.5 + k*1.7)            # bakso membesar
add(sfx, boing(), 16.9)
for k in range(5): add(sfx, whoosh(), 22.6 + k*1.8)         # lari di pasar
for k in range(6): add(sfx, boing(), 31.9 + k*1.21)         # memantul di jembatan
for k in range(4): add(sfx, pop(0.2), 43.9 + k*0.95)        # voli
add(sfx, bell(1568), 55.7); add(sfx, bell(2093), 56.15)

def write_wav(path, x):
    x = np.clip(x, -0.98, 0.98)
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x*32767).astype(np.int16).tobytes())
write_wav(f"{ROOT}/voice/backsound.wav", music)
write_wav(f"{ROOT}/voice/sfx.wav", sfx)

# VO track: sentences placed at timing starts, atempo applied per file first
parts = []
for s in timing["sentences"]:
    src = f"{ROOT}/voice/s{s['i']:02d}.wav"; dst = f"{ROOT}/voice/t{s['i']:02d}.wav"
    subprocess.run(["ffmpeg","-y","-v","error","-i",src,"-filter:a","atempo=1.13","-ar","48000",dst],check=True)
    parts.append((dst, int(s["start"]*1000)))
inputs = []; filt = []
for idx,(p,ms) in enumerate(parts):
    inputs += ["-i", p]; filt.append(f"[{idx}:a]adelay={ms}:all=1[a{idx}]")
inputs += ["-i", f"{ROOT}/voice/backsound.wav", "-i", f"{ROOT}/voice/sfx.wav"]
mix_in = "".join(f"[a{i}]" for i in range(len(parts)))
filt.append(f"{mix_in}amix=inputs={len(parts)}:normalize=0[vo]")
filt.append(f"[{len(parts)}:a]volume=0.62[bg]")
filt.append(f"[{len(parts)+1}:a]volume=0.9[fx]")
filt.append("[vo][bg][fx]amix=inputs=3:normalize=0,alimiter=limit=0.95,loudnorm=I=-14:TP=-1.5:LRA=11[out]")
cmd = ["ffmpeg","-y","-v","error"] + inputs + ["-filter_complex",";".join(filt),
       "-map","[out]","-t",str(TOTAL),"-ar","48000",f"{ROOT}/voice/mix.wav"]
subprocess.run(cmd, check=True)
print("mix.wav", TOTAL, "s")
