# Culture music clips: sources and attribution

Each clip is a short excerpt of a real field recording. Processing for every clip: trimmed, downmixed to mono, two-pass EBU R128 loudness normalisation to −18 LUFS (true peak ≤ −1.4 dBTP), 0.5 s fade-in and 1.5 s fade-out, encoded as 64 kbps AAC (.m4a). Under CC BY, these processed excerpts are adaptations ("changes were made"). Raw downloads, Gemini listening transcripts and notes are in `Minzu/research/audio/`.

| cardId | file | excerpt of source | length | licence |
|---|---|---|---|---|
| weiwuer.dutar | dutar.m4a | 1:15–1:57 | 42 s | CC BY 4.0 |
| menggu.matouqin | matouqin.m4a | 6:28–6:53 | 25 s | CC BY 3.0 |
| han.luogu | luogu.m4a | 0:12–0:54 | 42 s | CC BY 4.0 |
| zang.guozhuang | guozhuang.m4a | 0:40–1:15.5 | 35.5 s | CC BY 3.0 |
| hui.huaer | (none, see gaps) | | | |
| man.dangu | (none, see gaps) | | | |

## Attributions (CC BY form)

**dutar.m4a**: "Uighur Traditional Music 2.wav" by RTB45, https://freesound.org/people/RTB45/sounds/192677/, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Excerpted, mono, loudness-normalised and faded. The recordist's description: an instrumental Uyghur traditional piece, field-recorded in Turpan, Xinjiang. An old man plays a bowed spike fiddle and his son plays a drum. The lead instrument is a bowed fiddle, not a dutar, so the text in `index.json` only says "拉弦乐器 / 鼓".

**matouqin.m4a**: "Traditional Music from Henan Mongol Autonomous County" (YouTube), https://www.youtube.com/watch?v=wdIzXgmRPUU. Audio recorded by Tshe brtan sgrol ma for the Plateau Cultural Heritage Protection Group and published by Gerald Roche. Licensed under CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/); the YouTube licence field reads "Creative Commons Attribution license (reuse allowed)". Audio only, excerpted, mono, loudness-normalised and faded. The excerpt is the opening of track 3: an unaccompanied solo male song in long-song style, made up only of sustained non-lexical vocables. The cut ends before the first sung words, so there are no lyrics. There is no horsehead fiddle in it, because no freely licensed morin khuur recording could be verified.

**luogu.m4a**: "Drums of Xian, China" by RTB45, https://freesound.org/people/RTB45/sounds/234922/, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Excerpted, mono, loudness-normalised and faded. The recordist's description: a drum performance at the South Gate of Xi'an's Ming-dynasty city wall.

**guozhuang.m4a**: "Tibetan Building Song in Lhasa" by Gerald Roche, https://www.youtube.com/watch?v=mkU1Ntgsnvc, licensed under CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Audio only, excerpted, mono, loudness-normalised and faded. The uploader's description: a building song recorded at the Jokhang in Lhasa in summer 2009. The cut ends at source 1:15.5, before bystander speech at about 1:17. Gemini hears group singing with clapping and stomping, like a circle dance. Roche's page only calls it a "building song", so the title stays 拉萨建房劳动歌.

## Gemini listening checks (2026-12-05)

Model: agy `gemini-4-neon-high`. Transcripts: `research/audio/gemini_*.txt`.

| clip | instruments / voice | speech | alcohol | religious | political |
|---|---|---|---|---|---|
| weiwuer.dutar | spike fiddle, frame drum, plucked lute; instrumental | none | ABSENT | ABSENT | ABSENT |
| han.luogu | gongs, cymbals, drums, woodblock | none | ABSENT | ABSENT | ABSENT |
| menggu.matouqin | solo male, non-lexical vocables only | none | ABSENT | ABSENT | ABSENT |
| zang.guozhuang | Tibetan group singing, clapping, stomping | faint crowd murmur at 0:19–0:21, no Mandarin | UNCERTAIN (lyrics untranslated) | ABSENT | UNCERTAIN (lyrics untranslated) |

Rejected after the check:
- RTB45 "Mongolian Welcoming Song" (Freesound 232410). It is a toasting song («金杯斟满…奶酒…干一杯»).
- Longer cut of the Henan long song (6:28–6:59). Alcohol UNCERTAIN, because sung words start at about 6:51.
- Henan lullaby (20:52–21:34). Alcohol UNCERTAIN, and it is Amdo Tibetan.
- Commons `File:Long song.webm` (CC BY 4.0). Only 4 s long.

## Gaps (AUDIO-ENGINE should use its procedural fallback)

- **huaer (回 花儿 / 口弦)**: no recording with a verifiable free licence was found. Sources checked: Wikimedia Commons, Freesound, Internet Archive, Europeana, YouTube with the CC filter, and the Cambridge Apollo repository.
- **dangu (满 单鼓 / 八角鼓 / Manchu folk song)**: same sources, nothing usable.
