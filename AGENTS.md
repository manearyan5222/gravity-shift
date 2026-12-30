# AGENTS.md — GRAVITY SHIFT (Codex Context)

Read [CODEX_HANDOFF.md](CODEX_HANDOFF.md) for the full commit history, file map, voice-pack recipe, and known issues before making edits.

## Project Summary
- **Name:** GRAVITY SHIFT (by **Aryan Mane**) — 3D six-directional gravity platformer built with vanilla ES modules + Three.js (no build bundler), FastAPI + WebSocket backend (auth, multiplayer race, phone-as-controller), and native Android WebView APK wrapper.
- **Game Modes:** 10-Sector Campaign (unique biomes, 3 relic coins/level), Infinity Run (1 life, endless), Gravity Shift Puzzles (3-second deterministic morphing arenas), Multiplayer Race (2–4 players + offline ghost bot fallback).
- **Latest commit:** updated after `7bb5081` (player-feedback upgrade + 440 native Indian voice clips; check `git log -1`).

## Run / Build / Verify Commands (Windows PowerShell)
- **Local static web preview:** `python -m http.server 8080` (open `http://127.0.0.1:8080/index.html`; note `/api/auth/me` 404 is expected without FastAPI).
- **Full server (auth + multiplayer + phone controller):** `python serve.py` (see `.env.example`).
- **Rebuild web ZIP + signed APK after audio/code changes:**
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts/finish_svara_upgrade.ps1 -ZipPath "<path\to\voices.zip>"
  ```
  (Or rebuild individually: `scripts/install_svara_voices.py`, zip `['index.html','manifest.webmanifest','service-worker.js','.nojekyll','assets','src','styles','vendor']` → `gravity-shift-web.zip`, then set `$env:GS_KEYSTORE_PASS` and run `powershell -ExecutionPolicy Bypass -File android/build_apk.ps1` → `gravity-shift.apk`.)
- **Existing tests:** `tests/play_all_tests.py`, `tests/verify_handoff.py`. Use `socketserver.ThreadingTCPServer` (single-threaded stalls parallel ES modules) and `;` instead of `&&` in PowerShell.

## Current State & Next Pending Task (Voice Overhaul)
- Dialogue banks were replaced at `0cbfde4` with **220 approved Hindi (`HI-001`–`HI-220`)** and **220 approved Marathi (`MR-001`–`MR-220`)** fourth-wall-breaking lines across **20 triggers × 11 lines** and **12 emotions** — see `docs/voice_overhaul/`.
- Settings dropdown (`#setting-dialogue-lang`) uses exact labels **`Hindi`** / **`Marathi`**, backed by independent persistent shuffle-bags (`gs_dialogue_bag_hindi_v3`, `gs_dialogue_bag_marathi_v3`) in `src/audio/DialogueManager.js`.
- **Voice recordings removed (2026-12-29):** Deleted all MP3s in `assets/voice/` (`989` files, `17.25 MB`) and removed browser TTS / `speechSynthesis` fallback. All **220 Hindi (`HI-001`–`HI-220`)** and **220 Marathi (`MR-001`–`MR-220`)** text messages remain intact in `DialogueBank.js` / `MarnglishBank.js` (`file:` MP3 refs stripped) and `docs/voice_overhaul/`.
- **Popup Messages default to `ON` (2026-12-30):** `VoiceManager.js` is a text-only popup message manager controlled by `gs_popup_msgs` (`'ON'` by default with one-time migration key `gs_popup_default_on_v2`) via `#setting-popup-msgs` in Settings, paired with **`Message Language`** (`#setting-dialogue-lang`: `Hindi` / `Marathi`). Popups stay visible longer (`5.5–9.5s`) and immediately preempt any older active popup with the latest message. Music and SFX continue working normally.
- **Customizable 3D Visor Faces & Matching Mini-Character (2026-12-30):** `PlayerController.js` adds 6 `FACE_STYLES` (`CLASSIC_BOT`, `HAPPY`, `FIERCE`, `COOL_SHADES`, `KAWAII`, `PIXEL_RETRO`) drawn onto a curved front visor decal, fixed front-facing visor dome (`rotation.x = -Math.PI * 0.5`), and Customize bay opens front-facing (`yaw = Math.PI - 0.30`, turning forward when changing `faceStyle`/`visorFinish`). `src/ui/MiniCharacterBubble.js` mirrors the 3D astronaut silhouette (helmet, ear pods, dark chest plate, yellow telemetry core, gauntlets, class gear, and selected visor face) with 12 animated emotions, talking pulse, speech bubble tail, and tap-to-wave.
- **Self-Contained 6-Bay Training Bay Tutorial (2026-12-30):** Upgraded `src/levels/TutorialLevel.js` into an 8-step, 6-bay interactive arena covering 100% of Field Manual mechanics so players never need to open the Field Manual — Move/Coins, Jump/Jetpack visual, 6-axis relative gravity chamber (`LEFT`/`RIGHT`/`UP` walls + 6-key chip legend), Camera/View, `FAST`/`SLOW` zones, all 5 special platform types (`MOVING`, `ROTATING`, `DISAPPEARING`, `BREAKABLE`, `BOUNCING` + safety catch floor & recovery bounce pads), all 6 obstacles (`BUMPER_IDOL`, `PULSING_BARRIER`, `THORN_SWEEPER`, `SPIN_BLADE`, `CRUSHER`, `GRAVITY_WELL`), all 3 power-ups (`SHIELD`, `AERO`, `MAGNET` + demo coins), `HELPER` & `HUNTER` bots, **23 holographic 3D canvas labels** (`LevelManager._buildHoloLabels`, `2.55×0.64`), live **`Sprinter` / `Acrobat` / `Titan`** class picker right inside Step 8, and top-left card docking so the center 3D view & banners stay unobstructed. Service worker bumped to `gravity-shift-shell-v6`.
- **Live web portal (2026-12-30):** Hosted directly via GitHub Pages (`https://manearyan5222.github.io/gravity-shift/`) with `.nojekyll`, Open Graph tags, and toolbar **`Fullscreen`** button. All itch.io files/references removed.
- **Phone-as-Controller QR & Manual Pairing (2026-12-30):** PC pairing screen separates `OPTION 1 • SCAN QR WITH PHONE` and `OPTION 2 • MANUAL PAIRING CODE` (`start_phone_controller.bat`, `GS_HOST=0.0.0.0`). Phone `/controller` offers separate **`Scan QR Code`** (live `getUserMedia` + `BarcodeDetector`, plus raw-body photo upload `POST /api/controller/decode-qr` with OpenCV white quiet-zone retry for plain HTTP LAN Wi-Fi) and **`Enter Code`** tabs.
- **Multiplayer hidden from live UI (2026-12-30):** Removed `#btn-mode-multiplayer` from Mode Select (now a clean 3-card grid: Campaign / Infinity / Gravity Shift Puzzles). `backend/` & `src/multiplayer/` remain archived in the repo for a future hosted update.
- `gravity-shift.apk` is **stale** until rebuilt with `$env:GS_KEYSTORE_PASS` set.
- **What the user plans to send next:** **their own voice recording(s)** covering the Hindi & Marathi dialogue packs in one (or more) voice messages (`.ogg`/`.opus`/`.m4a`/`.mp3`/`.wav`, ~2s pause between lines).
  - **Rules explicitly set by the user:**
    1. **Skipped lines = intentionally omitted** (only lines actually recorded go into the final game).
    2. **User's own new/ad-libbed lines = add them** with matching gameplay trigger & emotion.
    3. **Repeated/similar takes or jokes = deduplicate** (keep only the single best take).
    4. **Change the voice timbre** while keeping the user's **exact dialogue, Mumbai/Thane accent, laughs, shouting, whispers, and emotion** (local `ffmpeg 9.0.2` already has `rubberband`, `silencedetect`, and `asetrate`!). Generate **2–3 quick preview morphs first** so the user picks the character voice before batch-processing all clips, installing into `assets/voice/svara/{hi,mr}/`, updating `manifest.json` + banks, cleaning legacy `edge-tts` clips, and rebuilding ZIP + APK.

## Non-Negotiable Constraints & Preferences
- **Do NOT rebuild the game from scratch** or break 10-level campaign, 6-axis relative gravity (`90°` roll per tap), Infinity Run, Gravity Shift puzzles, Multiplayer, customization (left-framed 3D astronaut in landscape), zero-scroll Free Fire landscape dashboard, background hard-mute/RAF pause, or `0f69831` security hardening.
- **No paid APIs / no copyrighted audio / no external runtime internet requirement** for gameplay audio. Cloud TTS APIs (Sarvam, ElevenLabs, Google, Azure) ban severe profanity (`gaalis`/`shivya`) in ToS — keep audio local/self-hosted or user-recorded.
- **Low-RAM laptop:** `Intel Core i3-1005G1` (2 cores @ `1.20 GHz`), `7.77 GB` RAM (`~2.3 GB` free), Intel UHD Graphics (no CUDA GPU). Do **not** download heavy local LLMs/TTS (cached `Kokoro-82M` + `bol-tts-marathi` ONNX models were intentionally deleted at the user's request), Docker, or SonarQube CLI.
- **Play Store note:** Unfiltered Hindi/Marathi profanity requires a **Mature / 18+** content rating.
- **Honesty rule:** Never claim audio was subjectively listened to by ear or tested on a physical Android phone unless that actually happened.
- **Never commit secrets or binaries:** `.env`, `*.keystore`, `*.idsig`, `data/`, `android/build/` are gitignored; keep untracked ZIP/APK out of git commits.
