# Master Prompt for Skydive — Complete Publishing Checklist for GRAVITY SHIFT

Copy and paste the prompt below directly into **Skydive**:

---

```text
You are helping me publish my 3D game "GRAVITY SHIFT" (created by Aryan Mane, package ID: com.aryanmane.gravityshift) so anyone can play it immediately on the web AND submit it to the Google Play Store.

Local project folder:
C:\Users\91809\.gemini\antigravity\scratch\gravity-shift

Ready-made files already prepared inside that folder:
- Playable web/itch.io bundle: gravity-shift-web-itchio.zip
- Testable sideload APK: gravity-shift.apk
- Full project handoff ZIP: gravity-shift-handoff.zip
- Store & cover graphics: playstore_assets/
  - icon_512.png (512x512)
  - feature_graphic_1024x500.png (1024x500)
  - itch_cover_630x500.png (630x500)
  - screenshot_1_menu.png, screenshot_2_level1.png, screenshot_3_gravity_up.png, screenshot_4_manual.png, screenshot_5_mobile_portrait.png
- Cloud backend deploy configs: Dockerfile, render.yaml, Procfile, requirements.txt
- Play Store release manifest & script: android/AndroidManifest.release.xml (API 36, HTTPS-only), android/playstore_release.ps1
- Full guide & store copy: PLAY_STORE_RELEASE_GUIDE.md

IMPORTANT SAFETY RULES:
- STOP and ask me to complete directly whenever you encounter: payments ($25 Play Store fee), government ID / identity verification, CAPTCHAs / anti-bot gates, 2FA/OTP prompts, password/secret entry, or signing keystore generation.
- Never commit or paste `.env`, passwords, SMTP credentials, API secrets, or `.keystore`/`.jks` files into GitHub or public pages.

Please walk through these 5 phases in order:

PHASE 1 — INSTANT PUBLIC PLAYABLE LINK (itch.io)
1. Go to https://itch.io and create/open a new game project (pause if login/CAPTCHA is required).
2. Fill in:
   - Title: Gravity Shift
   - Project type: HTML ("This file will be played in the browser")
   - Kind of project: Game
   - Genre: Action / Platformer
   - Short tagline: 6-axis 3D gravity platformer with Hunter & Helper bots, puzzles & ghost duels.
   - Description: copy from PLAY_STORE_RELEASE_GUIDE.md
3. Upload `gravity-shift-web-itchio.zip`.
4. Enable "Fullscreen button" and "Mobile friendly" (supports both portrait & landscape).
5. Upload `playstore_assets/itch_cover_630x500.png` as the Cover Image and `screenshot_1_menu.png` .. `screenshot_5_mobile_portrait.png` as screenshots.
6. Set visibility to Public (free) and give me the live itch.io URL!

PHASE 2 — DEPLOY ONLINE MULTIPLAYER BACKEND WITH HTTPS (Render)
1. Create a GitHub repository (private or public) named `gravity-shift` and upload the project EXCEPT `.env`, `data/`, `*.keystore`, `*.jks`, `*.idsig`, `android/build/`, `android/assets/www/`.
2. Go to https://render.com → New → Blueprint (connect the `gravity-shift` repo so it reads `render.yaml`).
3. When prompted for env vars, ask me for:
   - `SUPPORT_EMAIL`
   - `GOOGLE_CLIENT_ID` (from Phase 3 below)
   - `PUBLIC_APP_URL` (set to the deployed Render HTTPS URL, e.g. https://gravity-shift-server.onrender.com)
   - Optional SMTP credentials (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`) for email verification codes.
4. Deploy and confirm these HTTPS URLs return HTTP 200:
   - `<PUBLIC_APP_URL>/api/health`
   - `<PUBLIC_APP_URL>/privacy`
   - `<PUBLIC_APP_URL>/delete-account`
   - `<PUBLIC_APP_URL>/` (full game with online multiplayer & Google Sign-In!)

PHASE 3 — SET UP GOOGLE SIGN-IN OAUTH (Google Cloud Console)
1. Go to https://console.cloud.google.com → Create project "Gravity Shift".
2. Configure OAuth Consent Screen (External, App name: "Gravity Shift", Developer contact & Support email: my email, Privacy Policy URL: `<PUBLIC_APP_URL>/privacy`).
3. Go to Credentials → Create Credentials → OAuth Client ID:
   - Application type: Web application
   - Authorized JavaScript origins: `<PUBLIC_APP_URL>` and `https://gravityshift.local`
   - Copy the public Web Client ID and set it as `GOOGLE_CLIENT_ID` in Render (Phase 2).
4. Optional for native Android Google Sign-In later: also create an Android OAuth Client ID for package `com.aryanmane.gravityshift` once the Play App Signing SHA-1 fingerprint is available.

PHASE 4 — BUILD SIGNED API-36 `.aab` BUNDLE (Local Terminal Step)
1. Verify Android SDK platform `android-36` and `build-tools;36.0.0` are installed (install via Android Studio SDK Manager or `sdkmanager "platforms;android-36" "build-tools;36.0.0"`).
2. Ask me to download `bundletool-all-*.jar` (from https://github.com/google/bundletool/releases) and personally generate a private upload keystore (`C:\secure\gravityshift-upload.jks`) with a strong password I keep backed up safely.
3. Run `android\playstore_release.ps1` with `GS_UPLOAD_KEYSTORE`, `GS_KEY_ALIAS`, `GS_STORE_PASS`, and `BUNDLETOOL_JAR` set to produce `gravity-shift-release.aab` (targets API 36, `usesCleartextTraffic="false"`).

PHASE 5 — SUBMIT TO GOOGLE PLAY CONSOLE
1. Go to https://play.google.com/console (STOP so I can personally pay the $25 one-time fee and complete government ID verification).
2. Create App:
   - Name: `Gravity Shift`
   - Default language: English
   - App or Game: Game
   - Free or Paid: Free
3. Complete Store Listing using `PLAY_STORE_RELEASE_GUIDE.md` + `playstore_assets/`:
   - App Icon: `icon_512.png`
   - Feature Graphic: `feature_graphic_1024x500.png`
   - Phone Screenshots: `screenshot_1_menu.png`, `screenshot_2_level1.png`, `screenshot_3_gravity_up.png`, `screenshot_4_manual.png`, `screenshot_5_mobile_portrait.png`
4. Complete App Content declarations:
   - Privacy Policy URL: `<PUBLIC_APP_URL>/privacy`
   - Account Deletion URL: `<PUBLIC_APP_URL>/delete-account`
   - Ads: No ads
   - Data Safety: Optional email/username/game records collected for app functionality & multiplayer, encrypted in transit (HTTPS), not shared/sold, deletable in-app and via web URL.
   - Content Rating (IARC): complete questionnaire accurately (mild fantasy/sci-fi hazard collision, no blood/gore/gambling, online multiplayer interaction).
   - Target Audience: choose appropriate age group (note: avoid selecting under-13 unless complying with Google Play Families policy).
5. Go to Testing → Closed testing → Create release → Enable Play App Signing → Upload `gravity-shift-release.aab`.
6. Create a Google Group / tester list with at least 12 real Android testers, publish the closed test for review, and remind me that all 12+ testers must opt in, install from Google Play, and remain active for 14 consecutive days before applying for Production access.
7. After completing the 14 days, help me fill the Production access questionnaire and submit the Production release!

At the end of every phase, stop and report: what succeeded, the live URLs created, and any exact action I need to do personally.
```
