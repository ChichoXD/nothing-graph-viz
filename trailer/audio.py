# Synthesises audio.wav from scratch (numpy only, no samples). Times match scene.js.
import wave, os
import numpy as np
SR, D = 48000, 32
N = SR * D
t = np.arange(N) / SR
rnd = np.random.default_rng(7)
mix = np.zeros((N, 2))

def add(at, sig, gain=1.0, pan=0.0):
    i = int(at * SR); sig = sig[: N - i]
    mix[i:i + len(sig), 0] += sig * gain * np.sqrt((1 - pan) / 2)
    mix[i:i + len(sig), 1] += sig * gain * np.sqrt((1 + pan) / 2)

def noise(n, lo, hi):
    f = np.fft.rfft(rnd.standard_normal(n)); hz = np.fft.rfftfreq(n, 1 / SR)
    f *= 1 / (1 + (lo / np.maximum(hz, 1)) ** 4) / (1 + (hz / hi) ** 4)
    x = np.fft.irfft(f, n); return x / np.abs(x).max()

def boom(size=1.0):
    u = np.arange(int(2.8 * SR)) / SR
    f = 34 + 95 * np.exp(-u * 9)
    low = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-u * 1.9)
    return size * (low + 0.45 * noise(len(u), 80, 3500) * np.exp(-u * 5))

def riser(length):
    n = int(length * SR); u = np.linspace(0, 1, n)
    tone = np.sin(2 * np.pi * np.cumsum(70 * 2 ** (u * 2.6)) / SR)
    return (noise(n, 500, 7000) * 0.7 + 0.35 * tone) * u ** 2.6 * np.minimum(1, (1 - u) * 60)

def whoosh(length):
    n = int(length * SR); u = np.linspace(0, 1, n)
    return noise(n, 200, 1800) * np.sin(np.pi * u) ** 3

def tick(f=2400, k=70):
    u = np.arange(int(0.12 * SR)) / SR
    return np.sin(2 * np.pi * f * u) * np.exp(-u * k)

# drone: A minor bed that opens up over time
swell = np.interp(t, [0, .7, 1.2, 9, 13, 17.4, 17.6, 20, 24, 28, 30, 31.3, 32], [0, .15, .6, .8, 1, 1, .5, .9, .55, .6, 1, .6, 0])
for ch in (0, 1):
    for f, g in ((55, .5), (82.41, .25), (110, .22), (164.81, .1), (220, .07), (261.63, .05)):
        for det in (-0.16, 0.2):
            mix[:, ch] += g * 0.16 * swell * np.sin(2 * np.pi * (f + det * (1 if ch else -1)) * t + rnd.random() * 6) * (1 + .25 * np.sin(2 * np.pi * .13 * t + f))
# pulse, 120 bpm, while the shapes are on screen
for b in np.arange(13.0, 24.0, 0.5):
    if 17.4 < b < 20: continue
    u = np.arange(int(.3 * SR)) / SR
    add(b, np.sin(2 * np.pi * np.cumsum(46 + 70 * np.exp(-u * 40)) / SR) * np.exp(-u * 13), .5)
    add(b + .25, noise(int(.05 * SR), 6000, 14000) * np.exp(-np.arange(int(.05 * SR)) / SR * 90), .09, .3)
add(0, tick(880, 25), .25); add(0.05, riser(.65), .35)
add(.7, boom(), .75); add(1.0, whoosh(1.6), .3, -.4); add(3.6, whoosh(1.5), .22, .5)
for k in range(70):  # connections
    add(5.6 + 3.8 * k / 70 + rnd.random() * .08, tick(float(rnd.choice([880, 1046.5, 1318.5, 1760, 2093])), 45), .055, rnd.random() * 1.4 - .7)
add(10.2, riser(2.85), .5); add(13.05, boom(.8), .65)
add(14.0, whoosh(1.3), .3, -.5); add(15.6, whoosh(1.3), .3, .5)
add(16.5, riser(1.0), .5); add(17.5, boom(1.1), .8); add(18.6, whoosh(1.9), .3)
add(20.4, boom(.5), .5); add(21.4, whoosh(1.4), .2, .5); add(23.0, whoosh(1.9), .4)
for start, n, step in ((24.5, 24, .024), (25.3, 28, .024), (26.3, 29, .018)):  # typing
    for i in range(0, n, 2): add(start + i * step, tick(1700 + 500 * rnd.random(), 160), .1, .1)
add(27.9, riser(1.4), .4); add(29.3, boom(.9), .7)
mix = np.tanh(mix * 1.1)
mix *= 0.84 / np.abs(mix).max()
mix[-int(.25 * SR):] *= np.linspace(1, 0, int(.25 * SR))[:, None]
with wave.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'audio.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print('peak', np.abs(mix).max(), 'rms', np.sqrt((mix ** 2).mean()))
