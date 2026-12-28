#!/usr/bin/env python3
"""Regenerates sounds/*.mp3 from phoneme codes. Needs espeak-ng, ffmpeg, numpy and scipy."""
import pathlib, subprocess, tempfile, wave
import numpy as np
from scipy.signal import butter, lfilter, sosfilt

# Held sounds are generated directly as ONE continuous sound, so they can never be
# read out as a letter name or repeated. Short sounds come from espeak-ng.
HELD = ["f", "l", "m", "n", "r", "s", "v", "z"]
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

RATE = 22050
SECONDS = 0.85

def band(x, low, high):
    return sosfilt(butter(4, [low, high], "bandpass", fs=RATE, output="sos"), x)

def resonate(x, freq, width):
    r = np.exp(-np.pi * width / RATE)
    a = [1, -2 * r * np.cos(2 * np.pi * freq / RATE), r * r]
    return lfilter([sum(a)], a, x)

def voice():
    """Buzz of the vocal cords, with a gently falling pitch."""
    n = int(RATE * SECONDS)
    pitch = np.linspace(190, 170, n)
    phase = np.cumsum(pitch) / RATE % 1
    pulse = np.where(phase < 0.6, 0.5 - 0.5 * np.cos(2 * np.pi * phase / 0.6), 0.0)
    return np.diff(pulse, prepend=0)

def mouth(formants):
    """Shape the buzz with parallel resonances: (frequency, width, strength)."""
    src = voice()
    out = 0
    for freq, width, gain in formants:
        part = resonate(src, freq, width)
        out = out + gain * part / np.abs(part).max()
    return out

def held(name):
    noise = np.random.default_rng(7).standard_normal(int(RATE * SECONDS))
    unit = lambda x: x / np.sqrt(np.mean(x ** 2))
    if name == "s":
        return unit(band(noise, 4500, 8500))
    if name == "f":
        return unit(band(noise, 1500, 9500))
    if name == "z":
        return unit(band(noise, 4000, 8500)) * 0.6 + unit(mouth([(250, 80, 1)]))
    if name == "v":
        return unit(band(noise, 1500, 7000)) * 0.3 + unit(mouth([(250, 90, 1), (1100, 200, .15)]))
    return mouth({"m": [(270, 80, 1), (1000, 150, .12), (2200, 250, .05)],
                  "n": [(280, 90, 1), (1600, 180, .22), (2600, 250, .12)],
                  "l": [(360, 80, 1), (1100, 120, .45), (2900, 200, .2)],
                  "r": [(420, 90, 1), (1200, 110, .6), (1550, 130, .5)]}[name])

def finish(data, rate, name, tmp):
    fade = int(rate * (.08 if name in HELD else .02))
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
    for name in HELD:
        finish(held(name), RATE, name, tmp)
    for name, code in SHORT.items():
        data, rate = speak(code, 105, tmp)
        finish(data, rate, name, tmp)
