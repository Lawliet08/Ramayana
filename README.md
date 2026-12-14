# Mythology games for Android

This repo holds two separate games:

- **Ramayana: The Journey of Rama** is an action platformer, described below. The app is [`apk/Ramayana.apk`](apk/Ramayana.apk).
- **Samudra Manthan: The Churning of the Ocean** is a rhythm game, described further down. The app is [`apk/SamudraManthan.apk`](apk/SamudraManthan.apk).
- **Ashwatthama: The Undying** is a 3D action roguelite, described further down. The app is [`apk/Ashwatthama.apk`](apk/Ashwatthama.apk) (Android 7.0 or newer).

---

# Ramayana: The Journey of Rama

A playable Android action game that retells the Ramayana in six chapters.

| # | Chapter | Gameplay |
|---|---------|----------|
| 1 | Exile to Dandaka | Platformer: fight rakshasas and reach the sages' hermitage |
| 2 | The Golden Deer | Platformer, ending in a boss fight with Maricha, who can vanish |
| 3 | Kishkindha | Platformer: collect Sita's 5 jewels and find Hanuman |
| 4 | Hanuman's Leap | Flying: cross the ocean, dodge rocks, sea serpents and Surasa |
| 5 | Siege of Lanka | The hardest platformer stage, with archers and charging brutes |
| 6 | Ravana | Final boss: ten heads, fireballs, fire waves, meteors. Finish him with the Brahmastra |

After the last chapter, the story ends with the return to Ayodhya and the first Diwali.

## Install on your phone

1. Download [`apk/Ramayana.apk`](apk/Ramayana.apk) to your Android phone (Android 5.0 or newer).
2. Open it. If Android asks, allow your browser or file manager to install unknown apps.
3. Tap **Install** and play. The game runs in landscape and works offline.

## Controls

**Touch:** ◀ ▶ to move, **JUMP**, **BOW** to shoot arrows, **ASTRA** to fire the Brahmastra when the divine meter is full.
In Hanuman's Leap, hold anywhere to fly up, and use **ROAR** to clear the sky.
The Android back button pauses the game.

**Keyboard (browser):** arrows or A/D to move, Up/W/Space to jump, J/X to shoot, K/C for the Brahmastra, P or Esc to pause.

Collect lotuses to fill the divine meter. Mangoes restore a heart. Your progress is saved, and unlocked chapters can be replayed from **Chapters**.

---

# Samudra Manthan: The Churning of the Ocean

A two-lane rhythm game. The asuras hold Vasuki's head and the devas hold the tail. Pull in time with the tabla to churn the Ocean of Milk with Mount Mandara.

- Notes slide along the serpent from the mountain toward two rings. Tap the **left half** of the screen for the asuras and the **right half** for the devas as each note reaches its ring. Each hit plucks a note of the raga, so the melody comes from your playing.
- **Hold notes** have a golden trail: keep holding until it ends. **Twin notes** are joined by a dotted line: tap both sides at once. **Purple poison notes** must be left alone.
- Missed beats shake the mountain. If its stability runs out, Mandara sinks and the stage is lost.

Each stage opens with an illustrated, animated story, told across 4 to 7 pages. It runs from Durvasa's curse on Indra to the eclipse and the Kumbh Mela.

| # | Stage | Raga · tempo | What happens |
|---|-------|--------------|--------------|
| 1 | The Churning Begins | Bhupali · 88 BPM | Kamadhenu, Uchchaihshravas and Airavata rise and fly to their claimants |
| 2 | The Sinking Mountain | Yaman · 98 BPM | Mandara sinks until Kurma, the tortoise, rises beneath it. Kaustubha, Parijata and the Apsaras. Hold and twin notes begin |
| 3 | Halahala | Bhairav · 106 BPM | A poison cloud darkens the sea. Shiva drinks it and his throat turns blue. Poison notes begin |
| 4 | Lakshmi Rises | Malkauns · 112 BPM | Panchajanya, Sharanga, Lakshmi (who chooses Vishnu) and Dhanvantari with the amrita |
| 5 | Mohini | Kafi · 120 BPM | Mohini dances and pours the amrita. Svarbhanu hides among the devas, then the Sun and Moon cry out, the Sudarshana chakra flies and the eclipse begins |

- **Manthan Surge:** at a 25-hit combo the ocean turns gold, the score multiplier rises to ×1.5, and Vasuki breathes fire on the asuras.
- **Ratna Codex:** each treasure or legend you witness is added to a lore book of 18 entries: the fourteen ratnas plus Kurma, Neelakantha, Mohini, and Rahu and Ketu. Each entry says who claimed it and tells its story.

The game has Easy and Normal modes, and each stage saves its best score and a 1–3 star rating.
**Tap timing** on the title screen shifts the judging by ±120 ms if your phone's audio feels late.
Keyboard: F/D/← for the left lane and J/K/→ for the right lane. P or Esc pauses.

The code is in `manthan/src/main/assets/`:

| File | Contents |
|------|----------|
| `core.js` | Canvas helpers, saving and synthesized audio |
| `lore.js` | Stages, story text and the codex |
| `art.js` | Figures, creatures, sky, ocean and the story scenes, all drawn in code |
| `game.js` | Rhythm engine, stage events and menus |

The music, a tabla theka and tanpura drone, is made in code with WebAudio, and notes are timed against the audio clock.

# Ashwatthama: The Undying

A 3D action roguelite with an original story woven from the Mahabharata and the folklore of Ashwatthama.

After the night massacre at Kurukshetra, Krishna curses Ashwatthama to wander for three thousand years. The jewel in his forehead is torn out and breaks into six pieces that fall through time. Kali, the demon of the dark age, uses the pieces to chain the age to him. Ashwatthama hunts them across six chapters, and every time he falls, the wound in his brow opens wider.

| # | Chapter | Guardian |
|---|---------|----------|
| 1 | Kurukshetra, a year after the war | Kapala, the Pyre-Born |
| 2 | Dvaraka, the drowning city | Makara, Beast of the Drowned City |
| 3 | Ujjain, the king and the corpse | Vetala-Raja, King of the Cremation Ground |
| 4 | Asirgarh Fort, 1601 CE | Brahmarakshasa, the Fallen Teacher |
| 5 | Bombay in the monsoon | Megha-Asura, the Storm Eater |
| 6 | The Edge of the Age | Kali, Demon of the Dark Age |

- **Story:** a six-scene prologue (Duryodhana broken by the lake on the eighteenth night, the owl among the crows, the night raid, the curse, Kali, the long wandering), then cutscenes before and after every chapter, including memories of the lie that killed Drona and of the rice water his mother gave him for milk. The cast includes Kripa, Krishna, old Arjuna at Dvaraka, King Vikramaditya, Ira across two centuries, and Kali. Tap to advance a line; the Skip button jumps past a scene.
- **Combat:** move with the left thumb. Tap **ATTACK** for a 3-hit sword combo that aims itself at the nearest foe. **DASH** passes through anything. **ASTRA** fires when its ring is full.
- **Enemies:** pretas lunge, dakinis charge along a red line, vetalas shoot from a distance, the drowned crowd in, and rakshasas slam a red circle. Watch the red markings on the ground and dash out of them.
- **The wound:** you cannot die. Each fall costs a wound and you rise again with a burst that throws enemies back. Four wounds lose the run.
- **Blessings:** after every chamber, choose 1 of 3 blessings. There are 14, including Agneyastra, Varunastra, Narayanastra, Sammohana, Brahmashirsha, Drona's Teaching, Rudra's Fury and Karna's Resolve, so every run builds differently.
- **The shrine at Asirgarh:** shards you collect buy permanent upgrades. Clearing a chapter unlocks the next.
- **Endless Wandering:** unlocks after the ending, with a best-chamber record.
- **Share:** the run-over and victory screens have a Share button that opens the Android share sheet.

Keyboard in a browser: WASD or arrows to move, J or Space to attack, K or Shift to dash, L or E for the astra, P or Esc to pause.

### Characters

The people, enemies and bosses are skinned 3D models built in Blender from the [MakeHuman](https://github.com/makehumancommunity/makehuman) base body (CC0), dressed by code in `undying/blender/` (crowns, hair, saris, armour, garlands, wings, extra arms, weapons) and animated in the game by a small keyframe animator. Ashwatthama's three looks (the boy, the young warrior and the undying wanderer) follow reference sheets; the rest of the cast are interim designs from written briefs, to be redone the same way as their sheets arrive. The Makara and the storm are still built from simple shapes in code.

The game runs on [Three.js](https://threejs.org); the scenery, the music and the sound effects are made in code. The source is in `undying/web/src/`:

| File | Contents |
|------|----------|
| `story.js` | Story, chapters, blessings and upgrades |
| `scenes.js` | The cutscenes: cast, sets, camera shots and lines |
| `cutscene.js` | The cutscene player |
| `engine.js` | Renderer, input, synthesized audio and particles |
| `assets.js` | Loads the packed character models |
| `anim.js` | Poses, animation clips and the animator |
| `actors.js` | Characters, enemies and bosses built from the pack |
| `models.js` | The procedural creatures, effects and fallbacks |
| `world.js` | The six arenas |
| `combat.js` | Combat and enemy AI |
| `ui.js` | HUD and overlays |
| `main.js` | Game flow and screens |

To rebuild the bundle in the Android assets, run:

```bash
cd undying/web && npm install && npm run build
```

To rebuild the character pack (`undying/web/assets/models.bin`) you need Python with the `bpy` module (Blender 5 as a Python package) and a checkout of the MakeHuman repository; set `MH_DATA` to its `makehuman/data` folder. The arguments are the output file and, optionally, the characters to build:

```bash
python undying/blender/build_models.py undying/web/assets/models.bin
```

## Project layout

- `app/src/main/assets/game.js` holds the whole game: an HTML5 canvas engine, with all art drawn in code and all sound made with WebAudio.
- `app/src/main/java/.../MainActivity.java` is a full-screen WebView host that handles immersive mode, the back button and pause/resume.
- You can also play in a desktop browser by opening `app/src/main/assets/index.html`.

## Build it yourself

You need JDK 17+ and the Android SDK (platform 34). Point `ANDROID_HOME` or `local.properties` at the SDK, then run:

```bash
./gradlew assembleRelease
```

The APKs are written to `app/build/outputs/apk/release/app-release.apk` (Ramayana), `manthan/build/outputs/apk/release/manthan-release.apk` (Samudra Manthan) and `undying/build/outputs/apk/release/undying-release.apk` (Ashwatthama). Each push also runs the GitHub Actions workflow, which uploads all three APKs as build artifacts.

The release build is signed with a debug key so it installs directly. Sign it with your own keystore before publishing to the Play Store.
