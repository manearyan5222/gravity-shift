# GRAVITY SHIFT — Complete Project Handoff for Codex

**Workspace:** `C:\Users\91809\.gemini\antigravity\scratch\gravity-shift`  
**Branch / HEAD:** `main` @ `96f58fa`  
**Last Updated:** 2026-12-26

This document summarizes everything built, changed, verified, and pending so Codex can pick up seamlessly with zero guesswork.

---

## 1. Commit Timeline (`main`)

| Commit | Summary |
|---|---|
| `e4edc7b` | Initial commit: 3D game, multiplayer backend, Play Store configs |
| `dd5d7ee` | Updated game icon and Play Store/itch.io banners to 3D sci-fi art |
| `8682b5f` | Fixed static-host HTTP 403 signup on itch.io (auto local-profile fallback) |
| `4810af5` / `86cc15e` | Hard-muted music & stopped RAF loop synchronously on blur/background/exit |
| `eaf1634` / `8e067f6` | Relative 90° gravity rotation; restricted Hunter/Helper bots to harder levels/puzzles |
| `390ec53` | Orbital Atelier frosted-glass UI redesign & 2×2 mode grid |
| `7ef1bba` | Clean separator spacing above Auth footer Back button |
| `bed8d2f` | Animated main menu (drifting mini-astronauts, bigger featured buttons) |
| `6961314` | Fixed Left/Right staying screen-aligned when looking back and during gravity flips |
| `5bcb096` | Fixed LAN controller/multiplayer, offline ghost bot race, Free Fire zero-scroll landscape dashboard, Celestial Drift audio |
| `0f69831` | Security hardening: escaped XSS sinks, CSP/security headers, WS caps/rate limits, auth guards, WebView & Docker hardening |
| `7c40b9a` | Framed 3D astronaut on left side in horizontal Customize view (zero-scroll compact card) |
| `55b2fdb` | **10-Sector Campaign + major 3D graphics overhaul** (added Levels 6–10 with unique biomes, procedural ceramic-titanium PBR plates, GLSL galactic sky dome, ringed exoplanet, monumental halo ring, sculpted platforms/portals, bloom on MEDIUM/HIGH) |
| `9cc79c1` | v1 100 Hinglish `edge-tts` voice lines, `DialogueManager`, variable-tempo D-minor Synthwave Arcade music, 16-method SFX suite, music ducking |
| `48d87f9` | v2 dual-language unfiltered `edge-tts` banks (333 Hinglish + 215 Marnglish) & dual persistent shuffle-bags (**packages currently on disk were built at this commit**) |
| `0cbfde4` | **v3 approved fourth-wall overhaul:** replaced banks with **220 Hindi (`HI-001`–`HI-220`)** + **220 Marathi (`MR-001`–`MR-220`)** across 20 triggers & 12 emotions, renamed Settings selector to **`Hindi` / `Marathi`**, added zero-404 `manifest.json` guard in `VoiceManager.js`, added `scripts/svara_prompts.json` + Colab notebook + `install_svara_voices.py` |
| `96f58fa` | Embedded all 440 Devanagari prompts inside `notebooks/generate_svara_voices.ipynb` (80.4 KB self-contained) and added `scripts/finish_svara_upgrade.ps1` |
| `7bb5081` | Moved dev keystore password in `android/build_apk.ps1` to `$env:GS_KEYSTORE_PASS` and flipped repo public |
| `78e025d` | Player-feedback upgrade + 440 native Indian voice clips |
| `fac331c` | Removed all voice recordings; text-only popup messages (default OFF) with Settings toggle |
| `fd414c1` | Public web portal (GitHub Pages `.nojekyll`, Open Graph, `Fullscreen`), itch.io removal, 3-card Mode Select, `MiniCharacterBubble.js` |
| `1d302f8` | Phone-as-Controller QR pairing UX fix (`start_phone_controller.bat`, `#phone-server-url`, `renderPhonePairingError`, `GS_HOST=0.0.0.0`) |
| `45d4d91` | Avatar popups ON + longer + preemption, 6 customizable 3D visor faces (fixed front dome orientation), matching mini-bot, split phone QR/manual tabs |
| `8d42050` | Complete 6-bay Training Bay Tutorial covering all Field Manual mechanics |
| `5b68bd8` / `ffd7b5d` / `507ad41` | Native Android `BluetoothHidDevice` Gamepad mode (HID handshake fixes, mobile-matched full-screen look UI, `ACTION` removed) + web `GamepadReceiver.js` |
| *(latest)* | **8 Complex Multi-Phase Puzzle Arenas + Vercel & AWS Amplify configs:** expanded `PuzzleData.js` (4 → 8 arenas via modular `src/levels/PuzzleDataExtra.js`: `Twin Helix`, `Pendulum Vault`, `Mobius Spire`, `Omega Cube`) with 3–4 phases, `phaseRots` rotating drawbridges, `phasePoses` lifts, `FAST`/`SLOW` zones, all 6 hazards, Helper/Hunter bots, safety catch decks, dynamic `mode-puzzle-meta`, lifted mini-bubble above desktop `1 ↓ DOWN` bar, and added `vercel.json`, `.vercelignore`, and `amplify.yml`. SW bumped to `v8`. |

---

## 2. Key File Map

### Core Game (`src/` — vanilla ES modules + `vendor/` Three.js)
- **Audio & Dialogue AI (`src/audio/`):**
  - `DialogueBank.js` — 220 Hindi (`HI-001`–`HI-220`, Mumbai Hinglish), 20 categories, `CATEGORY_FALLBACK_GROUPS`, file paths `./assets/voice/svara/hi/HI-XXX.mp3`.
  - `MarnglishBank.js` — 220 Marathi (`MR-001`–`MR-220`, Mumbai/Thane Marnglish, native Marathi syntax), file paths `./assets/voice/svara/mr/MR-XXX.mp3`.
  - `DialogueManager.js` — Dual independent persistent shuffle-bags (`gs_dialogue_bag_hindi_v3`, `gs_dialogue_bag_marathi_v3`), zero-repeat full-cycle guarantee, legacy alias migration (`hinglish` → `hindi`, `marnglish` → `marathi`), `onPlayed` commit strictly after playback starts, 20 triggers (`DEATH_REACTION`, `REPEATED_DEATH`, `STUPID_DECISION`, `WRONG_GRAVITY_SWITCH`, `ROBOT_ENCOUNTER`, `NEAR_DEATH`, `LUCKY_ESCAPE`, `PERFECT_MOVE`, `WINNING_STREAK`, `PLAYER_INACTIVITY`, `LONG_DECISION_MAKING`, `SAVAGE_ROASTING`, `DEVELOPER_COMPLAINT`, `FOURTH_WALL_CHAT`, `HIDDEN_DISCOVERY`, `LEVEL_COMPLETION`, `EMOTIONAL_MOMENT`, `RANDOM_CONVERSATION`, `RARE_EASTER_EGG`, `UNEXPECTED_SITUATION`).
  - `VoiceManager.js` — Lazily loads `./assets/voice/svara/manifest.json` once; only fetches MP3s listed in the manifest (prevents 404 console spam); 18-entry LRU buffer cache; strict anti-interrupt; music ducking; Web Speech (`hi-IN`/`mr-IN`) fallback with per-emotion rate/pitch across all 12 emotions.
  - `AudioManager.js` — Variable-tempo D-minor Synthwave Arcade music (`MENU` 96 / `ACTIVE` 124 / `DANGER` 138 BPM / `VICTORY`), 4-layer magnetic `playGravitySwitch()`, 16-method SFX suite, `musicDuckGain` (ducks music to ~26% during speech).
- **Gameplay & UI:** `src/core/GameManager.js`, `PlayerController.js`, `GravityController.js`, `CameraController.js`, `CheckpointManager.js`, `PostProcessor.js`, `Collision.js`; `src/levels/LevelData.js` (10 biomes), `LevelManager.js`, `EndlessGenerator.js`, `PuzzleData.js`, `PuzzleManager.js`, `MultiplayerCourse.js`; `src/world/` (`SpaceEnvironment.js`, `MaterialLibrary.js`, `PlatformController.js`, `ObstacleController.js`, `SpecialZone.js`, `CoinController.js`, `BotController.js`, `PowerUpController.js`, `ParticleSystem.js`, etc.); `src/ui/UIManager.js`, `TouchControls.js`; `index.html`, `styles/main.css` (all 12 emotion caption tone classes `.tone-*` preserving underscores), `controller.html`.
- **Multiplayer & Accounts:** `src/multiplayer/` (`MultiplayerClient.js`, `PhoneControllerHost.js`, `RemotePlayerManager.js`), `src/services/AccountClient.js`, `backend/` (`app.py`, `routes_auth.py`, `routes_profile.py`, `multiplayer.py`, `controller_ws.py`, `security.py`, `mailer.py`, `db.py`, `migrations/`).
- **Android Packaging:** `android/build_apk.ps1`, `android/playstore_release.ps1`, `android/AndroidManifest.xml`, `android/AndroidManifest.release.xml`, `PLAY_STORE_RELEASE_GUIDE.md`.

### Voice Overhaul Assets, Docs & Scripts
- `docs/voice_overhaul/voice_candidates_report.md` — 14-candidate research report (why `edge-tts` fell short, profanity ToS flags, licenses, hardware check, A/B audition script).
- `docs/voice_overhaul/hindi_dialogue_catalogue.md` — Approved 220 Hindi lines (`HI-001`–`HI-220`) with trigger, emotion, and delivery instructions.
- `docs/voice_overhaul/marathi_dialogue_catalogue.md` — Approved 220 Marathi lines (`MR-001`–`MR-220`) with trigger, emotion, and delivery instructions.
- `assets/voice/svara/manifest.json` — Currently `{ "provider": "svara-tts-v1", "dsp": "ultra_light_warm_speaker", "hi": [], "mr": [] }`.
- `assets/voice/d001.mp3..d333.mp3` & `assets/voice/mr/m001.mp3..m215.mp3` — Legacy `edge-tts` files (333 + 215 = 548 MP3s, unreferenced since `0cbfde4`, kept on disk until `--clean-legacy` runs).
- `scripts/build_approved_banks.py` — Regenerates `DialogueBank.js` & `MarnglishBank.js` from the two catalogue markdown files.
- `scripts/svara_hi_text.py`, `scripts/svara_mr_text.py`, `scripts/svara_prompts.json`, `scripts/build_svara_bundle.py`, `notebooks/generate_svara_voices.ipynb` — Alternative Svara-TTS v1 Colab T4 pipeline (not run because built-in browser blocked `setInputFiles` on Colab and local PC lacks CUDA GPU / RAM).
- `scripts/install_svara_voices.py` — Applies ultra-light warm speaker `ffmpeg` DSP (`highpass=85, lowpass=9800, 240Hz +1.4dB, 3.2kHz +1.6dB, 2.2:1 comp, limiter`), per-emotion gain (`Shouting +2.2dB`, `Whispering -3.2dB`), writes `manifest.json`, and supports `--clean-legacy`.
- `scripts/finish_svara_upgrade.ps1` — Runs installer (`--clean-legacy`), rebuilds `gravity-shift-web-itchio.zip`, and runs `android/build_apk.ps1`.

---

## 3. Why We Switched to User-Recorded Voice + Morphing

1. **Current `edge-tts` bottleneck:** Only 1 Indian male voice per language (`hi-IN-MadhurNeural`, `mr-IN-ManoharNeural`), both locked to `General (Friendly, Positive)` — zero real emotions.
2. **Local hardware:** `Intel Core i3-1005G1` (2 cores @ `1.20 GHz`), `7.77 GB` RAM (`~2.3 GB` free), Intel UHD Graphics (no CUDA GPU). Too small for 3B `svara-tts-v1` (even `IQ4_XS` is `1.91 GB`).
3. **Colab blocker:** Browser tool enforces a block on `setInputFiles` on `colab.research.google.com` (protected auth host).
4. **ONNX test cancelled:** `Kokoro-82M-v1.0-ONNX` (`92 MB`) + `bol-tts-marathi-onnx` (`283 MB`) were downloaded and then **deleted at the user's request** (`360.2 MB` freed; `C:` free `~90.7 GB`) because they lack emotion tags and cannot match real Mumbai/Thane slang, laughs, shouts, whispers, and accent.
5. **Cloud APIs (Sarvam/ElevenLabs/Google/Azure):** Terms of Service prohibit severe profanity (`gaalis`/`shivya`), so unsuitable for the unfiltered script.
6. **Agreed path:** The **user will record their own voice** for both Hindi and Marathi packs (single voice message per language or multiple files, `.ogg`/`.opus`/`.m4a`/`.mp3`/`.wav`, ~2s quiet pause between lines) and send them here.

---

## 4. Exact Recipe for Codex When the User Sends Recording(s)

1. **Inspect & transcribe:** Identify which file is Hindi vs Marathi. Slice on silences using local `ffmpeg`:
   ```text
   C:\Users\91809\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.EXE
   ```
   (Verified compiled filters: `silencedetect`, `rubberband`, `asetrate`!)
2. **Apply the user's exact selection rules:**
   - **Skipped lines** → exclude them from `DialogueBank.js` / `MarnglishBank.js` (do **not** fall back to `edge-tts` for skipped lines).
   - **New ad-libbed lines** → transcribe, assign new IDs (e.g. `HI-221+`, `MR-221+`), pick matching trigger (from the 20 categories) & emotion (from the 12 emotions).
   - **Repeated/similar takes or jokes** → deduplicate and keep only the cleanest, sharpest single take.
3. **Transform voice timbre (preserve exact dialogue, timing, emotion & Mumbai/Thane accent):**
   - Generate **2–3 quick preview morphs** on a sample line first using `ffmpeg rubberband` (independent pitch + formant shift + EQ + optional ultra-light warm speaker touch) so the user chooses their favorite character sound **before** batch-converting the whole pack.
   - *(Optional alternative if the user wants a totally different vocal cord identity: AI speech-to-speech via Seed-VC / OpenVoice V2 on Colab T4 using a consented target voice clip.)*
4. **Install & update banks:**
   - Output mono `24 kHz`, `32 kbps` MP3 clips to `assets/voice/svara/hi/*.mp3` and `assets/voice/svara/mr/*.mp3`.
   - Update `src/audio/DialogueBank.js` and `src/audio/MarnglishBank.js` to match **exact final recorded/deduped IDs**, and update `assets/voice/svara/manifest.json` (`provider: "user-voice-morph"` or similar, exact `hi` and `mr` ID arrays).
   - Remove legacy `assets/voice/d*.mp3` and `assets/voice/mr/m*.mp3`.
5. **Verify in headless Chromium:**
   - Confirm `decodeAudioData` succeeds on 100% of installed MP3s (`badCount: 0`).
   - Confirm `0` JS `pageerror`s and `0` unexpected 404s (only `/api/auth/me` 404 is expected on static HTTP server).
   - Confirm `Hindi` / `Marathi` Settings selector, live switch, reload persistence, and zero-repeat full shuffle-bag cycles for both languages.
   - Chrome path: `C:\Program Files\Google\Chrome\Application\chrome.exe` with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --no-sandbox`. Avoid running `build_apk.ps1` concurrently with headless Chrome.
6. **Package & commit:**
   - Rebuild `gravity-shift-web-itchio.zip` (root entries: `index.html`, `manifest.webmanifest`, `service-worker.js`, `assets`, `src`, `styles`, `vendor` — matches existing layout).
   - Rebuild signed `gravity-shift.apk` via `powershell -ExecutionPolicy Bypass -File android/build_apk.ps1`.
   - Commit only tracked source/assets/manifest changes (never commit untracked `.zip`/`.apk`/`.idsig`/`.keystore`/`.env`/`data/`).
   - Remind the user to manually re-upload `gravity-shift-web-itchio.zip` on `https://itch.io/game/edit/5732971`.

---

## 5. Current Packages on Disk (Untracked, Built at `48d87f9` — Stale vs `96f58fa`)
- `gravity-shift-web-itchio.zip`: `5,417,387` bytes (`5.17 MB`, `2026-12-25 15:26:36`)
- `gravity-shift.apk`: `6,888,321` bytes (`6.57 MB`, `2026-12-25 15:28:05`)
- `gravity-shift-handoff.zip`: `3,921,826` bytes (`3.74 MB`, `2026-12-24 12:01:18`)

## 6. Known Open / Untouched Items
- **Pilot Profile screenshot issues (raised earlier, untouched):** offline `EMAIL VERIFIED` badge, empty local stats grid, dim `Log Out` button, relative `/privacy` & `/delete-account` links on APK.
- **Honest verification limits:** Prior audio checks were automated (`decodeAudioData` + `volumedetect` + Playwright); no physical Android handset testing or human-ear listening test of the APK has been performed yet.
- **Store compliance:** Approved unfiltered Hindi/Marathi banks contain profanity (`gaalis`/`shivya`) → declare **Mature / 18+** if publishing to Google Play Store.
