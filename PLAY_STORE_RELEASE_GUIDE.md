# GRAVITY SHIFT — Publishing & Play Store Release Guide

Developer: **Aryan Mane**
Package ID: `com.aryanmane.gravityshift`
Current Release Target: **Android 16 (API 36)** (`android/AndroidManifest.release.xml`)

---

## 1. Ready-to-Upload Assets (`playstore_assets/`)
| File | Dimensions | Where Used |
| --- | --- | --- |
| `playstore_assets/icon_512.png` | `512 × 512 px` | Google Play App Icon |
| `playstore_assets/feature_graphic_1024x500.png` | `1024 × 500 px` | Google Play Feature Graphic |
| `playstore_assets/itch_cover_630x500.png` | `630 × 500 px` | itch.io Cover Image |
| `playstore_assets/screenshot_1_menu.png` | `1280 × 720 px` | Landscape / Desktop Screenshot |
| `playstore_assets/screenshot_2_level1.png` | `1280 × 720 px` | Landscape Gameplay Screenshot |
| `playstore_assets/screenshot_3_gravity_up.png` | `1280 × 720 px` | Gravity Shift Up Screenshot |
| `playstore_assets/screenshot_4_manual.png` | `1280 × 720 px` | Field Manual Screenshot |
| `playstore_assets/screenshot_5_mobile_portrait.png` | `540 × 960 px` | Portrait Phone Screenshot (6-Way Pad) |

---

## 2. Ready-to-Use Store Listing Copy
- **App Name:** `Gravity Shift`
- **Short Description (78 chars):** `6-axis 3D gravity platformer with Hunter & Helper bots, puzzles & ghost duels.`
- **Category:** Game → Action (or Platformer / Puzzle)
- **Full Description:**
```
Master all six gravity directions in GRAVITY SHIFT — a fast, modern 3D platformer built by Aryan Mane.

Flip gravity Down, Up, Left, Right, Forward, or Backward across floating sci-fi ruins, morphing puzzle arenas, and an endless survival course.

KEY FEATURES
• 6-Axis Manual Gravity Control — Switch smoothly with a thumb-friendly 6-way mobile pad or keyboard keys 1–6.
• Five-Level Campaign — Handcrafted orbital sectors with relic coins, moving bridges, rotating pads, crushers, spin blades, and gravity wells.
• Infinity Run — Endless procedural track with 1 life, escalating difficulty, and tight drift boundaries.
• Gravity Shift Puzzles — Deterministic puzzle vaults that shift every 3 seconds with advance visual previews.
• Hunter & Helper Bots — Evade red Hunter drones that chase you, and stay near green Helper drones for Aero + Coin Magnet assist boosts.
• 3 Explorer Classes — Choose Sprinter (+speed), Acrobat (+jump & air control), or Titan (hazard guard & extra coyote time).
• Online Ghost Duels & Friendly Rooms — Race random opponents on the same track (Basic or seeded Infinity) or host private 4-player rooms. Opponents appear as pass-through translucent reflections, and finite races respawn you safely after 1.5s.
• Field Manual Included — Quick visual guide to every gravity axis, bot, obstacle, power-up, and platform.
• Full Offline Support — Play solo modes immediately with a Local Pilot profile; optional Google Sign-In & cloud sync when connected to an online server.
• Adaptive Audio & Character Voice — Procedural synthwave soundtrack, SFX, and helmet-radio voice bursts with separate volume/mute sliders.
• Clean Mobile Controls — Portrait & landscape support, analog joystick, 6-way gravity D-pad, camera view toggle, and immediate close-on-back.
```

---

## 3. Data Safety Declaration (Play Console)
Because Gravity Shift supports **optional online accounts & multiplayer**, declare:
- **Data collected (encrypted in transit via HTTPS):**
  - *Personal info → Email address* (optional — only when user creates an online account or uses Google Sign-In; used for app functionality & account management)
  - *Personal info → Name / User IDs* (optional username/callsign & explorer name)
  - *App activity → Other actions* (game records, best scores, race match history)
- **Data sharing:** None sold or shared with third-party advertisers.
- **Data deletion:** Supported both **in-app** (`Account & Profile → Delete Account`) and on the **web** (`https://<YOUR-BACKEND-DOMAIN>/delete-account`).
- **Privacy Policy URL:** `https://<YOUR-BACKEND-DOMAIN>/privacy`
- **Ads:** No ads.

---

## 4. Instant Web / itch.io Hosting (Free — Zero Review Wait!)
1. **Static Web / itch.io / Netlify Drop:**
   - Upload `gravity-shift-web-itchio.zip` to [itch.io](https://itch.io) as an **HTML** game (check *"This file will be played in the browser"*, enable Mobile friendly + Fullscreen button), **OR** drag-and-drop the extracted ZIP onto [Netlify Drop](https://app.netlify.com/drop) for an instant public URL!
   - Offline solo modes, Field Manual, audio/voice, bots, and PWA "Install App" work immediately.
2. **Online Multiplayer + Google Sign-In Backend (HTTPS):**
   - Push this folder to GitHub (`.gitignore` `.env`, `data/`, and `*.keystore`!).
   - Deploy via **Render** (uses `render.yaml` automatically) or **Railway** (uses `Dockerfile` / `Procfile`).
   - Set env vars in the dashboard: `APP_ENV=production`, `GOOGLE_CLIENT_ID`, `PUBLIC_APP_URL`, `SUPPORT_EMAIL`, optional `SMTP_*`.

---

## 5. Building the Play Store `.aab` Release Bundle
1. Install **Android 16 (API 36)** SDK + **bundletool**:
   ```powershell
   sdkmanager "platforms;android-36" "build-tools;36.0.0"
   ```
   Download `bundletool-all-*.jar` from GitHub releases (`google/bundletool`).
2. Generate a **NEW private Play Store upload keystore** (back it up securely — never commit it!):
   ```powershell
   keytool -genkeypair -v -keystore C:\secure\gravityshift-upload.jks -alias gravityshift-upload -keyalg RSA -keysize 2048 -validity 10000
   ```
3. Run the release builder script:
   ```powershell
   $env:GS_UPLOAD_KEYSTORE = "C:\secure\gravityshift-upload.jks"
   $env:GS_KEY_ALIAS       = "gravityshift-upload"
   $env:GS_STORE_PASS      = "<your-strong-password>"
   $env:BUNDLETOOL_JAR     = "C:\tools\bundletool-all.jar"
   powershell -ExecutionPolicy Bypass -File android\playstore_release.ps1
   ```
   This outputs **`gravity-shift-release.aab`** targeting **API 36** with **`usesCleartextTraffic="false"`**.

---

## 6. Google Play Console Closed Testing Requirement
New personal developer accounts created after Nov 13, 2023 must run a **Closed Test** with at least **12 opted-in testers** on physical Android devices for **14 consecutive days** before applying for **Production** access.
