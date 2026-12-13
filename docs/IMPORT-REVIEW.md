# Wi-Fi Bill animation baseline

Imported on 13 December 2026 from `react-threejs-animated-short.zip` (the filename without `(1)`).

Source SHA-256: `BACC56C9F640DC97F03A56A4E343ABCCBF99F3A44823B78EB0B415882B7E3A6D`.

## Selection

Compared both supplied archives using their packaged stills and newly rendered 47-second, 5 fps review clips. Sampled the full timelines, with additional inspection of the refund/shoe-return interval and the second version's ending. Both browser builds completed and both review renders reported no page errors.

The chosen version has stronger warm lighting, richer room materials, more cohesive character shapes and more readable upright poses. The alternative archive, `react-threejs-animated-short (1).zip`, has brighter but flatter lighting, frequent extreme head tilts and crowded overlapping poses. This is an editorial selection of the better starting point, not approval of a finished episode.

The imported animation source is preserved. The Vite project root is normalized to its real filesystem path so eager raw-source imports build correctly through Windows drive junctions. The original `qa/` directory, which contains packaged review screenshots and Linux library documentation, is excluded from this repository import. Generated dependencies and render intermediates are also excluded.

## Observed issues for the next pass

1. **Opening, 0–3 s:** Leo and some of the money action are cropped; Aman dominates the right side. Reframe to show the shoe transaction and Leo's arrival together.
2. **Wi-Fi excuse, 6.5–10 s:** keep the phone's ₹300 and Wi-Fi symbol readable during the explanation gesture; avoid letting the raised hand/screen move out of the portrait frame.
3. **Tablet offer, 20.5–27 s:** the ₹2,000 phone is readable in some frames, but close cuts crop faces and props. Keep tablet, price and buyer reaction connected.
4. **Refund, 31–35 s:** the note handoff reaches the edge of the picture. Keep both hands and both ₹500 notes visible through contact and release.
5. **Shoe return, 35–40 s:** shoes disappear from Rohit's feet without a clearly readable hand-assisted removal. Stage heel grip, loosening, foot clearance and placement of each shoe. Check Rohit's stand and exit.
6. **Tablet return, 40–43 s:** show the tablet meeting the mat and the hand releasing, with clear room geography.
7. **Final payment, 43–47 s:** Leo's body and arm block the cash and Aman's reaction. Reframe the ending so ₹200 + ₹100, the Wi-Fi phone and both reactions read together; show the secured shoe cubby.
8. **Whole sequence:** inspect feet, prop grips, surface contacts, repeated gestures and facial timing at full motion speed after changes. Existing QA metadata does not establish that these visual requirements passed.

## Voice work after animation fixes

The current user-approved baseline is silent. No dialogue, narration, music or audio files are claimed to be present. The user now wants voice added after the animation issues are fixed. Before generation, lock the requested language and corrected spoken script, then generate actual replaceable takes and retime the animation to those recordings. Preserve the explicit refund and correct the debt-direction error in the earlier draft. Do not use a voice manifest or browser speech as a substitute for packaged audio.

## Preview and export

Run `npm ci`, then `npm run dev` for the editable scene. `npm run build` creates `dist/index.html`. See `EXPORT.md` for the documented frame API. The local baseline video is a silent 47-second H.264 MP4 at 1440 × 2560, 30 fps, exported from the selected timeline. Generated previews and videos live under ignored `exports/` locally; they are not source files.
