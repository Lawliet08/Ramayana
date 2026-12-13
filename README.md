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

## Project layout

- `app/src/main/assets/game.js` holds the whole game: an HTML5 canvas engine, with all art drawn in code and all sound made with WebAudio.
- `app/src/main/java/.../MainActivity.java` is a full-screen WebView host that handles immersive mode, the back button and pause/resume.
- You can also play in a desktop browser by opening `app/src/main/assets/index.html`.

## Build it yourself

You need JDK 17+ and the Android SDK (platform 34). Point `ANDROID_HOME` or `local.properties` at the SDK, then run:

```bash
./gradlew assembleRelease
```

The APK is written to `app/build/outputs/apk/release/app-release.apk`. Each push also runs the GitHub Actions workflow, which uploads the APK as a build artifact.

The release build is signed with a debug key so it installs directly. Sign it with your own keystore before publishing to the Play Store.
