#!/usr/bin/env python3
"""Arranjos instrumentais de prévia usando samples CC0 de piano, violão de nylon e violão de aço.

Exige numpy, soundfile, ffmpeg e a pasta de samples descrita em
assets/zodiaco/CREDITOS-MUSICA.md. Não usa samples ou redes em tempo de execução do app.
"""
import argparse
import math
import subprocess
import tempfile
from pathlib import Path
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'zodiaco'
RATE = 32000
# tom (MIDI), andamento, acordes (deslocamento, terça menor), padrão melódico,
# padrão de arpejo, timbre principal. 16 compassos instrumentais para cada signo.
THEMES = [
 ('aries', 48, 104, [(0,0),(5,0),(9,1),(7,0)], [0,2,4,2,5,4,2,0], [0,2,1,2,0,2,1,2], 'piano'),
 ('touro', 48, 76, [(0,0),(7,0),(9,1),(5,0)], [2,1,0,2,4,2,1,0], [0,1,2,1,0,1,2,1], 'guitar'),
 ('gemeos', 50, 100, [(0,0),(9,1),(5,0),(7,0)], [0,4,2,5,1,4,2,0], [0,2,1,2,1,0,2,1], 'piano'),
 ('cancer', 45, 72, [(0,1),(5,0),(3,0),(7,0)], [4,2,1,0,1,2,4,2], [0,1,2,1,0,2,1,2], 'piano'),
 ('leao', 48, 96, [(0,0),(5,0),(7,0),(0,0)], [0,2,4,5,4,2,5,4], [0,2,1,2,0,1,2,1], 'piano'),
 ('virgem', 53, 80, [(0,0),(5,0),(2,1),(7,0)], [1,2,0,1,2,4,2,1], [0,1,2,1,2,1,0,1], 'guitar'),
 ('libra', 48, 84, [(0,0),(9,1),(5,0),(7,0)], [2,4,2,1,0,1,2,4], [0,1,2,1,0,2,1,2], 'piano'),
 ('escorpiao', 45, 76, [(0,1),(8,0),(5,1),(7,0)], [0,1,2,4,2,1,0,4], [0,2,1,0,2,1,2,1], 'guitar'),
 ('sagitario', 50, 102, [(0,0),(7,0),(9,1),(5,0)], [0,2,5,4,2,4,1,0], [0,2,1,2,1,2,0,2], 'guitar'),
 ('capricornio', 43, 78, [(0,0),(4,1),(5,0),(7,0)], [0,1,2,0,4,2,1,0], [0,1,2,1,0,1,2,1], 'piano'),
 ('aquario', 50, 92, [(0,0),(5,0),(2,1),(7,0)], [0,4,1,5,2,4,1,2], [0,2,1,0,2,1,2,1], 'piano'),
 ('peixes', 45, 74, [(0,1),(8,0),(3,0),(7,0)], [4,2,1,2,0,1,2,0], [0,1,2,1,0,2,1,2], 'guitar'),
]

def load_samples(folder):
    data = {}
    for kind, notes in [('piano', [('C3',48),('C4',60),('C5',72)]), ('guitar', [('C3',48),('C4',60)]), ('steel', [('C3',48),('C4',60)])]:
        for name, midi in notes:
            signal, rate = sf.read(folder / f'{kind}-{name}.ogg', dtype='float32')
            if signal.ndim > 1: signal = signal.mean(axis=1)
            data[(kind,midi)] = (signal, rate)
    return data

def render(name, tonic, bpm, chords, melody, pattern, lead, sources, ffmpeg):
    beat = 60.0 / bpm
    # Valsa, balada, sincopado e marcha têm compassos e acentuações próprios.
    styles = {
        'aries': ('driving', 'steel'), 'touro': ('waltz', 'guitar'),
        'gemeos': ('syncopated', 'steel'), 'cancer': ('waltz', 'piano'),
        'leao': ('driving', 'piano'), 'virgem': ('waltz', 'guitar'),
        'libra': ('waltz', 'piano'), 'escorpiao': ('sparse', 'guitar'),
        'sagitario': ('driving', 'steel'), 'capricornio': ('sparse', 'piano'),
        'aquario': ('syncopated', 'steel'), 'peixes': ('waltz', 'guitar'),
    }
    style, lead = styles[name]
    beats = 3 if style == 'waltz' else 4
    length = 16 * beats * beat
    mix = np.zeros((int((length + 1.2) * RATE), 2), dtype=np.float32)
    def note(kind, pitch, when, duration, gain, pan):
        choices = [n for k,n in sources if k == kind]
        source_note = min(choices, key=lambda n: abs(n - pitch))
        signal, sample_rate = sources[(kind, source_note)]
        ratio = 2 ** ((pitch-source_note)/12) * sample_rate / RATE
        count = min(int(duration*RATE), int((len(signal)-1)/ratio))
        if count <= 0: return
        x = np.arange(count) * ratio
        out = np.interp(x, np.arange(len(signal)), signal).astype(np.float32)
        # Ataque e liberação suaves preservam o caráter dos instrumentos.
        fadein = min(int(.015*RATE), count)
        fadeout = min(int(.24*RATE), count)
        out[:fadein] *= np.linspace(0,1,fadein,dtype=np.float32)
        out[-fadeout:] *= np.linspace(1,0,fadeout,dtype=np.float32)
        idx = int(when * RATE)
        count = min(count, len(mix)-idx)
        if count <= 0: return
        out = out[:count] * gain
        mix[idx:idx+count,0] += out * math.sqrt((1-pan)/2)
        mix[idx:idx+count,1] += out * math.sqrt((1+pan)/2)
    for bar in range(16):
        shift, minor = chords[bar % 4]
        chord = [tonic+shift, tonic+shift+(3 if minor else 4), tonic+shift+7, tonic+shift+12]
        pos = bar * beats * beat
        # A seção B muda a instrumentação e as notas da melodia.
        section = bar // 8
        note('piano', chord[0]-12, pos, beat*(beats-.3), .23, -.18)
        if style == 'waltz':
            steps = [(0,0), (1,1), (1.5,2), (2,1), (2.5,2)]
        elif style == 'syncopated':
            steps = [(0,0), (.75,2), (1.5,1), (2.25,2), (3,1), (3.5,2)]
        elif style == 'sparse':
            steps = [(0,0), (1,2), (2.5,1), (3.25,2)]
        else:
            steps = [(0,0), (.5,2), (1,1), (1.5,2), (2,0), (2.5,2), (3,1), (3.5,2)]
        accompaniment = 'steel' if section and style in ('driving','syncopated') else 'guitar'
        for idx, (offset, degree) in enumerate(steps):
            degree = pattern[(idx + bar//4) % 8] if style == 'driving' else degree
            note(accompaniment, chord[degree], pos + offset*beat, beat*1.3, .10 if idx%2 else .14, -.38)
        if bar % 2 == 0:
            for n in chord[:3]: note('piano', n, pos, beat*(beats-.5), .06, .14)
        # Ritmos de frase, pausas e respostas variam entre os estilos e seções.
        offsets = {'waltz': [0, 1, 2], 'syncopated': [0, .75, 2, 3.25],
                   'sparse': [0, 1.5, 3], 'driving': [0, 1, 2, 3]}[style]
        for idx, offset in enumerate(offsets):
            if (idx == len(offsets)-1 and bar % 4 == 3) or (idx == 1 and bar % 3 == 1): continue
            degree = melody[(bar*2+idx+section*3)%len(melody)]
            tones = [chord[0], chord[1], chord[2], chord[3], chord[1]+12, chord[2]+12]
            note(lead, tones[degree], pos + offset*beat, beat*(1.45 if idx == 1 else 1.05), .17, .32)
        if section and bar % 2 == 1:
            note('steel' if lead != 'steel' else 'piano', chord[2]+12,
                 pos + (beats-.5)*beat, beat*.7, .09, -.04)
    # Eco discreto e fade nas pontas para o reinício não estalar.
    delayed = int(.24 * RATE)
    mix[delayed:,0] += mix[:-delayed,1].copy() * .12
    mix[delayed:,1] += mix[:-delayed,0].copy() * .10
    count = int(length*RATE)
    mix = mix[:count]
    fadein, fadeout = int(.4*RATE), int(.8*RATE)
    mix[:fadein] *= np.linspace(0,1,fadein,dtype=np.float32)[:,None]
    mix[-fadeout:] *= np.linspace(1,0,fadeout,dtype=np.float32)[:,None]
    peak = max(.001, float(np.max(np.abs(mix))))
    mix *= .78 / peak
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp)/'render.wav'
        sf.write(wav, mix, RATE, subtype='PCM_16')
        subprocess.run([ffmpeg, '-v','error','-y','-i',str(wav),'-codec:a','libmp3lame','-b:a','96k',str(OUT/(name+'.mp3'))], check=True)
    print(f'{name}: {length:.1f}s')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--samples', type=Path, required=True)
    parser.add_argument('--ffmpeg', default='ffmpeg')
    args = parser.parse_args()
    source = load_samples(args.samples)
    for settings in THEMES: render(*settings, source, args.ffmpeg)
