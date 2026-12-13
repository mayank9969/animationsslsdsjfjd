# Wi-Fi Bill animation and handoff review

Imported on 13 December 2026 from `react-threejs-animated-short.zip` (the filename without `(1).zip`). Source SHA-256: `BACC56C9F640DC97F03A56A4E343ABCCBF99F3A44823B78EB0B415882B7E3A6D`.

## Editorial selection

Both supplied archives were compared using packaged stills and 47-second, 5-fps review clips. The selected version has warmer lighting, richer room materials, more cohesive character shapes and more readable upright poses. The alternate archive had flatter lighting, frequent extreme head tilts and crowded overlaps. This selected version remains an editable starting point; the comparison was not approval of a finished episode.

The imported animation source is preserved. Vite's project root uses its canonical filesystem path so eager raw-source imports build correctly through Windows drive junctions. Original QA screenshots and generated render intermediates are not included in the repository.

## Visual pass and spot checks

The current pass keeps the 47-second, 30-fps timeline deterministic and language-specific prop amounts aligned with the two dialogue scripts. Recent still reviews cover Shot 08 frames 601–660, Shot 11 frames 945–1040, the shoe-cubby continuation at 1117–1154, and final beats through frame 1400.

- **Shot 08 / frames 601–660:** the seated character and card read more clearly at 601; the standing figure still clips the right edge there. Frame 650 gives a broader group view. This remains a still check, not motion approval.
- **Shot 11 / frames 945–1040:** updated aisle/clear-lane framing shows the sneakers through the handoff and returns to a wider view with both shoes by the cubby at 1040. Mid-handoff limbs still crowd some shoe views; check the sequence at full speed before sign-off.
- **Shoe-cubby continuation / frames 1117–1154:** Leo’s reach and the shoes are visible in the close insert, but hand/heel contact and the placement need motion review.
- **Tablet return / frames 1098–1110:** captures are refreshed, but the contact-before-release beat still needs visual review against motion.
- **Final payment / frame 1400:** the desk-side composition keeps both principals, the returned tablet, Wi-Fi phone and payment notes in view. The cubby is established earlier rather than in the final shot.
- **English localization:** the shoe sticker and spoken value show $150 (the English adaptation of ₹15,000). English dialogue/UI use Leo, Adam and Ryan; Hinglish retains Leo, Aman and Rohit.

Still-only review does not establish that every grip, foot plant, contact, face cue or transition passes at full speed. Picture/dialogue synchronization and the complete rendered picture/audio still need review.

## Audio production state

All 28 replaceable WAV takes are present (14 per language). The selected performance style was previewed and accepted for both languages: Leo is youthful/energetic, Aman turns forceful/aggressive during the confrontation, and Rohit is grounded/serious. This approval covers the character voice set and preview lines; the complete 47-second mixes have not yet received a full listen-through.

`npm run audio:build` succeeds and writes measured cue manifests plus separate 47-second, 48-kHz stereo PCM mixes. The builder records clip duration, sample rate, peak/RMS, active-speech RMS, per-cue mix gain, 30-fps mouth envelopes and frame-based starts. It trims leading/trailing take silence with 15 ms of edge padding, applies the selected 1.08× speech rate, and keeps a 1.2-second final reaction hold. The former 16.00–20.50-second dead-air stretch has been shortened: Hinglish H07 ends at 17.616s and H08 starts at 19.567s (1.951s gap); English E07 ends at 17.136s and E08 starts at 19.567s (2.431s gap). The unusually quiet Hinglish H08 source is compensated in the mix with a recorded +13.39 dB cue gain; the replaceable WAV itself remains unchanged.

The current manifest reports only one target-window overrun: Hinglish H09 by 0.05s, an explicitly allowed overlap. All other cues fit their scheduled windows. Full-length listening against picture remains pending.

## Render and delivery state

TypeScript and the Vite production build pass. The native-resolution renderer and H.264/AAC encoder are included, but the full 1410-frame sequences and final MP4s have **not** been rendered. A software-rendered native-size still took roughly 12.5–14.8 seconds per frame, so a complete two-language sequence is a substantial local render job. The generated cue manifest and audio-asset ZIP logic are present; the full archive-download path has not yet been exercised end-to-end.

See [`EXPORT.md`](../EXPORT.md) for the local render and verification commands. Generated PNG sequences and MP4s belong under ignored `render-frames/` and `public/downloads/` directories, not Git.
