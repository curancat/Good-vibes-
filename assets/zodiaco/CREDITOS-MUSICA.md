# Trilhas de prévia do Zodíaco

As 12 trilhas instrumentais são arranjos algorítmicos deste projeto, feitos a partir de amostras de piano, violão de nylon e violão de aço gravadas da biblioteca **Meta Open Sound**. São demonstrações para avaliação; não foram validadas por audição em todos os dispositivos, nem se declara que os samples sejam exclusivos.

As coleções de instrumentos Meta Piano, Meta Nylon Guitar e Meta Steel Guitar são disponibilizadas pela Meta sob **CC0 1.0 Universal**. Links para a origem e licença das próprias coleções:

- https://github.com/facebookincubator/Meta-open-sound/tree/main/systems/instruments/meta-piano
- https://github.com/facebookincubator/Meta-open-sound/blob/main/systems/instruments/meta-piano/LICENSE
- https://github.com/facebookincubator/Meta-open-sound/tree/main/systems/instruments/meta-nylon-guitar
- https://github.com/facebookincubator/Meta-open-sound/blob/main/systems/instruments/meta-nylon-guitar/LICENSE
- https://github.com/facebookincubator/Meta-open-sound/tree/main/systems/instruments/meta-steel-guitar
- https://github.com/facebookincubator/Meta-open-sound/blob/main/systems/instruments/meta-steel-guitar/LICENSE

Arquivos originais usados e seus SHA-256 (antes de qualquer processamento):

| Arquivo da coleção | SHA-256 |
|---|---|
| `meta-piano/ogg/INSPiano_Vel03_C3_01.ogg` | `cd800dd561d3980c62db9fd48e008821fe374c23ce59abf25749c89ba607f966` |
| `meta-piano/ogg/INSPiano_Vel03_C4_01.ogg` | `f6df379bfb60e074fdb640eb33298a3150960b9c27fa9247740036fb8d9b55d6` |
| `meta-piano/ogg/INSPiano_Vel03_C5_01.ogg` | `d447e6331aa7b37d7405b10531ecbba70211e4e7973e9b55bdae5c307cd88f23` |
| `meta-nylon-guitar/ogg/INSGuitarNylon_StringA_Vel01Finger_C3_01.ogg` | `1d2fc1967e765530d1182f11896fef16a52427b81eae3a5e3386aa56828bc2a2` |
| `meta-nylon-guitar/ogg/INSGuitarNylon_StringA_Vel01Finger_C4_01.ogg` | `7b10691400013ef6c392e9caee88bfbc14aee7599c353a2bd30a7a5cb1c88b53` |
| `meta-steel-guitar/ogg/INSGuitarSteel_StringA_Vel02_C3_01.ogg` | `ac74e2a3ebfedf276a45881f8b16d6deaa35fe50d9db8fa5e9b496423dfb7b68` |
| `meta-steel-guitar/ogg/INSGuitarSteel_StringA_Vel02_C4_01.ogg` | `260cd485b0d067b1c18c44d31788e57db5910e79dc0cadb5ae5648f59f1be707` |

Para reproduzir os arranjos, obtenha os sete arquivos da origem e renomeie-os na pasta de samples para `piano-C3.ogg`, `piano-C4.ogg`, `piano-C5.ogg`, `guitar-C3.ogg`, `guitar-C4.ogg`, `steel-C3.ogg` e `steel-C4.ogg`. Depois execute `python3 tools/gerar-trilhas-zodiaco.py --samples CAMINHO --ffmpeg CAMINHO_DO_FFMPEG` com numpy, soundfile e FFmpeg/libmp3lame instalados. O programa combina notas, ritmos em três e quatro tempos, harmonia e eco, e exporta um MP3 por signo.
