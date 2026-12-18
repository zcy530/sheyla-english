# Mechanical keyboard samples

Real keyboard recordings from Mechvibes by Hải Nguyễn, at commit `ff1a4b3077f937fa5fc0fc4bd64f6e7637767660`.

License: MIT; see [LICENSE-mechvibes.txt](LICENSE-mechvibes.txt). The original copyright and permission notice is retained there.

| Local directory | Source pack | Original audio |
| --- | --- | --- |
| `./` | [CherryMX Blue - PBT keycaps](https://github.com/hainguyents13/mechvibes/tree/ff1a4b3077f937fa5fc0fc4bd64f6e7637767660/soundpacks/keyboard/cherrymx-blue-pbt) | `sound.ogg` |
| `brown/` | [CherryMX Brown - PBT keycaps](https://github.com/hainguyents13/mechvibes/tree/ff1a4b3077f937fa5fc0fc4bd64f6e7637767660/soundpacks/keyboard/cherrymx-brown-pbt) | `sound.ogg` |
| `red/` | [CherryMX Red - ABS keycaps](https://github.com/hainguyents13/mechvibes/tree/ff1a4b3077f937fa5fc0fc4bd64f6e7637767660/soundpacks/keyboard/cherrymx-red-abs) | `sound.ogg` |
| `black/` | [CherryMX Black - PBT keycaps](https://github.com/hainguyents13/mechvibes/tree/ff1a4b3077f937fa5fc0fc4bd64f6e7637767660/soundpacks/keyboard/cherrymx-black-pbt) | `sound.ogg` |
| `purple/` | [EG Crystal Purple](https://github.com/hainguyents13/mechvibes/tree/ff1a4b3077f937fa5fc0fc4bd64f6e7637767660/soundpacks/keyboard/eg-crystal-purple) | `purple.ogg` |

Each directory contains `key-1.wav` through `key-5.wav`, corresponding to `KeyA`, `KeyS`, `KeyD`, `KeyF`, and `KeyJ`, plus `space.wav` from `Space`. Each sample includes the contiguous press and release segments specified by that pack's `config.json` timing definitions. These are separate source recordings, not pitch-shifted variants of one sound.

The samples are mono 44.1 kHz, 16-bit PCM WAV, peak normalized to 0.78 with 3 ms fades at both edges. The four additional packs retain their full configured press/release intervals (approximately 119–230 ms); no silence removal, synthesis, pitch shifting, or time stretching was applied. Existing Blue samples were retained unchanged.

The additional packs' original configs and OGG files, exact source timings, SHA-256 hashes, measured durations and amplitudes, and reproducible extraction script are kept in the project under `artifacts/mechanical-options/`. No audio is fetched from a third party at runtime.
