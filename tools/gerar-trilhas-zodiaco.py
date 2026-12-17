"""Gera 12 pequenas trilhas instrumentais sintetizadas, sem samples externos."""
import math
import random
import struct
import wave
from pathlib import Path

RATE, LENGTH = 22050, 16
OUT = Path(__file__).resolve().parents[1] / 'assets' / 'zodiaco'
# Cada signo tem tonalidade, progressão e motivo diferentes.
THEMES = [
 ('aries', 48, [0, 5, 7, 3], [0, 7, 4, 9, 7, 4, 2, 0]),
 ('touro', 43, [0, 7, 5, 0], [0, 4, 7, 9, 7, 4, 2, 4]),
 ('gemeos', 50, [0, 2, 5, 7], [0, 4, 9, 7, 2, 7, 4, 11]),
 ('cancer', 45, [0, 5, 3, 7], [7, 4, 2, 0, 4, 7, 9, 7]),
 ('leao', 48, [0, 3, 5, 7], [0, 4, 7, 12, 9, 7, 4, 7]),
 ('virgem', 46, [0, 5, 7, 2], [0, 2, 4, 7, 4, 2, 0, 7]),
 ('libra', 48, [0, 7, 9, 5], [4, 7, 9, 7, 4, 2, 4, 7]),
 ('escorpiao', 45, [0, 3, 8, 7], [0, 3, 7, 10, 7, 5, 3, 0]),
 ('sagitario', 50, [0, 5, 9, 7], [0, 7, 9, 12, 7, 4, 7, 2]),
 ('capricornio', 43, [0, 3, 5, 7], [0, 3, 5, 7, 10, 7, 5, 3]),
 ('aquario', 46, [0, 2, 7, 5], [0, 7, 11, 9, 5, 7, 2, 4]),
 ('peixes', 45, [0, 8, 5, 7], [0, 3, 7, 10, 12, 10, 7, 3]),
]

def freq(note):
    return 440.0 * 2 ** ((note - 69) / 12)

def generate(name, root, progression, melody, seed):
    rng = random.Random(seed)
    samples = [0.0] * (RATE * LENGTH)
    # Camadas suaves com ataques e saídas graduais evitam estalos nos acordes.
    for bar, step in enumerate(progression):
        minor = (name in ('cancer', 'escorpiao', 'capricornio', 'peixes')) or (bar == 2 and seed % 3 == 0)
        notes = [root + step, root + step + (3 if minor else 4), root + step + 7]
        start, duration = bar * 4, 4
        for note in notes:
            f = freq(note)
            for j in range(duration * RATE):
                x = j / RATE
                env = min(1, x / 0.7, (duration - x) / 0.7)
                t = start + x
                samples[start * RATE + j] += .036 * env * (math.sin(2*math.pi*f*t) + .22*math.sin(2*math.pi*f*2*t))
    # Um motivo sincopado e eco leve tornam as demonstrações distintas.
    for n in range(16):
        if n % 8 == (seed % 4) + 3: continue
        start = n * 1.0 + (0.12 if seed % 2 and n % 4 == 2 else 0)
        pitch = root + 12 + melody[(n + (seed // 3)) % len(melody)] + (12 if seed in (2, 6, 10) and n % 3 == 0 else 0)
        f = freq(pitch)
        amplitude = .07 + rng.random() * .02
        for echo, gain in ((0, 1), (.24, .25)):
            i0 = int((start + echo) * RATE)
            for j in range(min(int(1.55 * RATE), len(samples) - i0)):
                x = j / RATE
                env = (1 - math.exp(-x * 24)) * math.exp(-x * (2.3 + seed % 3 * .25))
                # Timbres suaves; não há locução ou canto.
                signal = math.sin(2*math.pi*f*x) + .28*math.sin(2*math.pi*f*2*x) + .08*math.sin(2*math.pi*f*3*x)
                samples[i0+j] += amplitude * gain * env * signal
    frames = bytearray()
    for i, v in enumerate(samples):
        t = i / RATE
        fade = min(1.0, t/.3, (LENGTH-t)/.5)
        frames.extend(struct.pack('<h', int(max(-1, min(1, v * fade)) * 32767)))
    with wave.open(str(OUT / (name + '.wav')), 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(RATE); f.writeframes(frames)

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for i, (name, root, progression, melody) in enumerate(THEMES):
        generate(name, root, progression, melody, i + 1)
