#!/usr/bin/env python3
"""Regenerates sounds/*.mp3 from phoneme codes. Needs espeak-ng, ffmpeg and numpy."""
import pathlib, subprocess, tempfile, wave
import numpy as np

# Held sounds (can be stretched) and short sounds (stops keep only a tiny "uh").
HELD = {"f": "f", "l": "l", "m": "m", "n": "n", "r": "r-", "s": "s", "v": "v", "z": "z"}
SHORT = {"a": "'a:", "b": "b@", "d": "d@", "e": "'E:", "g": "g@", "h": "h@", "i": "'I:",
         "j": "dZ@", "k": "k@", "o": "'A:", "p": "p@", "q": "kw@", "t": "t@", "u": "'V:",
         "w": "w@", "x": "ks", "y": "j@"}
OUT = pathlib.Path(__file__).resolve().parent.parent / "sounds"

def speak(codes, speed, tmp):
    path = tmp / "t.wav"
    subprocess.run(["espeak-ng", "-v", "en-us", "-s", str(speed), "-p", "55",
                    "-w", str(path), f"[[{codes}]]"], check=True)
    with wave.open(str(path)) as w:
        rate = w.getframerate()
        data = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768
    loud = np.where(np.abs(data) > 0.006)[0]
    return data[loud[0]:loud[-1] + 1], rate

def stretch(data, rate, seconds):
    """Cross-fade loop the steady middle of a held sound."""
    n = len(data)
    core = data[int(n * .15):int(n * .80)]
    fade = min(int(rate * .04), len(core) // 3)
    ramp = np.linspace(0, 1, fade)
    out = core.copy()
    while len(out) < rate * seconds:
        out[-fade:] = out[-fade:] * (1 - ramp) + core[:fade] * ramp
        out = np.concatenate([out, core[fade:]])
    return out[:int(rate * seconds)]

def finish(data, rate, name, tmp):
    fade = int(rate * .02)
    data = data.copy()
    data[:fade] *= np.linspace(0, 1, fade)
    data[-fade:] *= np.linspace(1, 0, fade)
    rms = np.sqrt(np.mean(data ** 2))
    data *= min(0.16 / rms, 0.9 / np.abs(data).max())
    path = tmp / "o.wav"
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes((data * 32767).astype(np.int16).tobytes())
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(path),
                    "-b:a", "64k", str(OUT / f"{name}.mp3")], check=True)

with tempfile.TemporaryDirectory() as t:
    tmp = pathlib.Path(t)
    for name, code in HELD.items():
        data, rate = speak(f"{code}:" * 4, 80, tmp)
        finish(stretch(data, rate, .85), rate, name, tmp)
    for name, code in SHORT.items():
        data, rate = speak(code, 105, tmp)
        finish(data, rate, name, tmp)
