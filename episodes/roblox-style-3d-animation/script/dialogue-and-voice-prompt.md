# Dialogue and Combined Voice-Generation Prompt

The ZIP provides dialogue cues and synthetic sound effects, but it does not contain recorded character voice tracks. The cue text below is transcribed from `src/data/timeline.ts`; timings are the existing 30 fps cue windows converted to seconds. Keep each language as a separate track and keep character identity consistent within each language.

## Voice fit

- **Bunty:** Young adult male, mid-range with a slightly grainy, expressive edge. Quick, sharp, and playful; his roasts land dry and confident, never shouty or cruel. Hinglish: natural urban Indian Hindi-English code-switching. English: casual contemporary American English with relaxed phrasing.
- **Kabir:** Young adult male, medium-to-bright register, gym-bro swagger, slightly nasal, and conversational. Begins smug and breezy, then breaks into comic panic and pleading while staying intelligible. Hinglish: natural Indian delivery. English: casual American English, not an exaggerated accent.
- **Leo:** Young adult male, calm mid-range voice, clean diction, dry and observant. Never yells or overacts; the reveal and final line should feel matter-of-fact. Hinglish: fluent urban Indian code-switching. English: clear, broadly General American.
- **Date (off-screen):** Young adult woman, friendly, casual, brief call from outside the door. Hinglish: natural Indian delivery. English: relaxed contemporary American English.

## English character names

The Hinglish track retains Bunty, Kabir, Leo, and the off-screen date. In the English track, use Ben (Bunty), Kyle (Kabir), Leo, and Emma (the off-screen date). The lowercase cue IDs remain unchanged for asset compatibility.

## Existing dialogue and cue timings

Timings are seconds from the 60-second animation; use them as placement windows, not instructions to unnaturally rush a take.

| Cue | Time | Speaker | Hinglish | English |
|---|---:|---|---|---|
| s1_bunty | 0.27–3.60 | Bunty | Abe pura dabba saaf kar diya?! Tu roommate hai ya nagarpalika ka bulldozer?! | Bro inhaled the entire box?! Are you a roommate or an industrial garbage disposal?! |
| s1_kabir | 3.80–7.87 | Kabir | Pre-date fuel tha, Bunty! Agle pandrah minute mein bandi aa rahi hai, protein window miss thodi karunga! | It was pre-date fuel, Ben! My match gets here in fifteen minutes. I’m not missing my metabolic window! |
| s2_bunty | 8.40–12.40 | Bunty | Protein window ke chakkar mein tune mera specialty burger udaya hai, bhikhari! | Metabolic window?! You straight-up stole my twenty-dollar specialty burger, freeloader! |
| s2_kabir | 12.93–17.60 | Kabir | Chillar ke liye mat ro! Ek burger hi toh tha. Thoda dil bada rakh—bhaichara on top! | Stop crying over pocket change! Expand your mindset—bro code on top! |
| s3_leo | 18.40–24.60 | Leo | Dil ka pata nahi, Kabir… par gala sambhal. Tune normal burger nahi khaya. ‘Ghost Pepper Death Challenge’ tha. | Mindset won’t save your throat, Kyle. That wasn’t a normal burger. It was the restaurant’s ‘Reaper Death Challenge’. |
| s3_kabir | 25.07–27.80 | Kabir | Abe gym bro hoon main. Thoda sa spicy sab jhel leta— | Please. I eat spicy street food for breakfast, bro. A little pepper isn’t gonna— |
| s4_leo | 28.40–30.00 | Leo | Do minute poore ho gaye. | Your two minutes are up. |
| s4_kabir | 31.50–34.80 | Kabir | Abe… gale mein acid kisne daal diya?! Pet mein aag lag gayi! Paani kahan hai?! | Bro… my esophagus feels like battery acid! My stomach’s on fire! Where’s the water?! |
| s4_bunty | 35.00–37.80 | Bunty | Paani mat peena! Capsaicin oil pura fefde mein phail jayega! | Don’t drink water! Water just bonds with the pepper oil and pushes it into your chest! |
| s5_kabir | 42.27–45.40 | Kabir | Bunty! Doodh de de, bhai! Pair padta hoon! Bandi ne abhi text kiya hai—woh lift mein hai! | Ben! Give me the milk, please! Her car just pulled up outside! |
| s5_bunty | 46.33–49.87 | Bunty | Arey Kabir bhai… ‘bhaichara on top’ na? Milk hum dono akele share kar rahe hain. | Hey, man… ‘bro code on top,’ right? We’re sharing the milk… with ourselves. |
| s6_date | 50.27–51.60 | Date (off-screen) | Kabir? Main aa gayi! | Kyle? It’s me! |
| s6_leo | 54.27–56.60 | Leo | Date aa gayi, Kabir. Jaake ‘bhaichara’ explain kar. | Door’s open, Kyle. Go show your date that bro code. |
| s6_bunty | 56.80–59.87 | Bunty | Body spray accha tha, bhai… bas saans se volcano nikal raha hai! | Cologne smells great, bro. Too bad your breath is literal lava! |

There is a planned 1.5-second full audio drop at 30.00–31.50. Do not place dialogue inside that silence.

## Copyable combined voice-generation prompt

Generate the dialogue for the supplied 60-second Roblox-style animated comedy short in two separate versions: one Hinglish track and one English track. Use the exact source lines and cue IDs/timings in the accompanying dialogue table. Do not translate, rewrite, omit, add, reorder, or combine lines. The Hinglish and English versions have separate wording; use each version exactly as written.

Create one clean audio clip per cue, named with its cue ID and language, for example `s1_bunty_hi.wav` and `s1_bunty_en.wav`. Use the cue windows as edit placement guides; allow natural performance and clear diction without forcing every line to fill its entire window. Keep a consistent voice identity for each character across every line in that language. Perform the words exactly as supplied, including the cut-off dash at the end of Kabir’s interrupted line. Do not add breaths, ad-libs, reactions, narration, or extra dialogue unless naturally present in the spoken take.

VOICE DIRECTION
- Bunty: young adult male, mid-range, slightly grainy, lively and sharp. Play roasts with dry, confident timing; keep the slow-sip line relaxed and teasing, not angry. Hinglish should sound like natural urban Indian code-switching; English should sound casual and contemporary, broadly American.
- Kabir: young adult male, medium-to-bright register, slightly nasal gym-bro confidence. Start breezy and smug; turn sharply into strained, panicked comedy at the pepper reveal; make the milk plea genuinely desperate but still intelligible. Hinglish should sound naturally Indian; English should sound conversational and broadly American.
- Leo: young adult male, calm mid-range, precise diction, understated and observant. Keep him composed and dry; the warning and final line should land without shouting or smugness. Hinglish should sound fluent and naturally Indian; English should be clear, broadly General American.
- Date: young adult woman, brief friendly call from outside the door, natural and casual. Use a natural Indian delivery for Hinglish and relaxed contemporary American English for the English take.

TIMING AND MIX
The animation is 30 fps. Keep all dialogue out of the intentional 30.00–31.50 silence. Preserve the late doorbell, lock, and door-opening effects as separate replaceable SFX; do not synthesize them into the dialogue. Do not generate music or sound effects. Leave a small clean head and tail on each clip so an editor can place it accurately. Return the clips grouped by language, with cue IDs and speaker labels.

The line about water and capsaicin is scripted fictional dialogue; deliver it as Bunty’s rushed, overconfident comic panic, not as narrator or real-world instructional advice.
