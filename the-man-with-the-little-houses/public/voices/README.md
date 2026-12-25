# Episode 04 voice assets

The preview offers four separate language-aware playback modes:

- **Narrator-first story mix (N03–N11, default)**: narration takes have priority; full character takes are scheduled only in narration-free gaps where they fit without overlap. Lines that do not fit remain available in the character-dialogue track. The picture runs continuously at 1× for 105 s and any final narrator tail continues over the end frame.
- **Seeker intro + original dialogue**: N01–N02 over the moving opening picture, then the existing character track at D01.
- **Original character dialogue only**: the existing English/Hinglish character cues.
- **Full narration**: the Seeker prologue plus all nine supplied Little Houses story cues.

The Hinglish narrator copy is Romanized Hindi: English terms are localized (for example, Seeker to Khoji, dice to paase, glass to kaanch, Mom to Maa, and Dad to Papa). Proper character names such as Leo, Bunty, and Vale remain unchanged.

Dialogue files are in `english/` and `hinglish/`; `voice_manifest.csv` has 92 rows (91 generated WAVs and English D02 blocked by moderation). Narration files are in `narrator/english/` and `narrator/hinglish/`; `narrator_manifest.csv` has 11 cues per language with durations, scene windows, and retime flags.

Narrator WAVs are mono, 44.1 kHz, 16-bit PCM and peak-normalized to -3 dBFS. The default narrator-first mix preserves full N03–N11 and selected D-cue takes while the picture moves continuously at 1×; narration and character lines never overlap, and no selected take is cut. If narration outlasts the 105 s picture, it continues over the final frame. No music, ambience, or sound effects are added to this track.
