# GRAVITY SHIFT — 3D Directional Gravity Platformer & Multiplayer Race

**Creator:** Aryan Mane  
**Engine & Stack:** Three.js r170 (bundled locally, ES Modules) + Python 3.12 / FastAPI / Uvicorn WebSockets / SQLite (`scrypt` + `HttpOnly` sessions).

GRAVITY SHIFT is a 4-mode 3D sci-fi platformer featuring 6-axis directional gravity (`DOWN`, `UP`, `LEFT`, `RIGHT`, `FORWARD`, `BACKWARD`), PBR shaders/post-processing, adaptive Web Audio synthwave soundtrack + procedural helmet-radio voice lines, desktop & mobile touch controls, and an Android APK wrapper.

---

## 1. Prerequisites & Quick Launch (Windows)

### Prerequisites
- **Python 3.10+** (verified on **Python 3.12.10**)
- Modern desktop/mobile browser (Edge, Chrome, Firefox, Safari)
- *(Optional for Android APK rebuilds)* Android SDK Build Tools (`35.0.0`), Platform `android-35`, and Java JDK

### Setup & Launch Commands (Windows PowerShell)
```powershell
cd gravity-shift
pip install -r requirements.txt
python serve.py
```
- The game opens automatically at `http://127.0.0.1:8080/index.html` (set `$env:NO_OPEN="1"` before running `python serve.py` to suppress auto-opening a browser tab).
- SQLite schema migrations (`backend/migrations/001_init.sql`) run automatically at startup and create `./data/gravity_shift.db`.
- No Node.js, npm, or external CDN downloads are required (`vendor/three.module.min.js` is bundled locally).

---

## 2. Project Structure

```text
gravity-shift/
├── backend/                  # FastAPI REST, SQLite migrations, scrypt auth, WS multiplayer & controller
│   ├── migrations/001_init.sql
│   ├── app.py                # Static + API + WebSocket + /controller server entrypoint
│   ├── auth_utils.py         # Session cookie / Bearer auth, CSRF origin checks, rate limits
│   ├── config.py             # .env configuration & defaults
│   ├── controller_ws.py      # LAN pairing API (/api/controller/*) & rate-limited phone WS relay
│   ├── db.py                 # SQLite WAL connection & migration runner
│   ├── mailer.py             # SMTP mailer + local dev outbox logger with transport fallback
│   ├── multiplayer.py        # Authoritative 2–4 player rooms, countdown, anti-cheat
│   ├── qr_gen.py             # Pure-Python QR Matrix & SVG generator (zero external dependencies)
│   ├── race_course.py        # Shared course gates/bounds mirrored on server
│   ├── routes_auth.py        # Register, login, logout, verify email, password reset
│   ├── routes_profile.py     # Authenticated profile & per-user records API (incl. QUIZ mastery)
│   └── security.py           # scrypt hashing, HMAC WS tickets, sliding rate limiter
├── controller.html           # Mobile Phone-as-Controller gamepad page (served at /controller)
├── src/
│   ├── audio/                # AudioManager (adaptive music & SFX) + VoiceManager
│   ├── controller/           # phone_controller.js (stick/D-pad, camera pad, haptics, left-hand flip)
│   ├── core/                 # PlayerController, GravityController, CameraController, GameManager, PostProcessor
│   ├── levels/               # LevelData, EndlessGenerator, PuzzleData/Manager, MultiplayerCourse, QuizData
│   ├── multiplayer/          # MultiplayerClient (WS sync), RemotePlayerManager, PhoneControllerHost
│   ├── services/AccountClient.js
│   ├── ui/                   # UIManager + QuizManager + TouchControls
│   └── world/                # SpaceEnvironment, PlatformController, ObstacleController, GravitySwitch, etc.
├── scripts/                  # TEST-ONLY helper scripts (reset & seed accounts)
├── tests/verify_handoff.py   # End-to-end automated verification script
├── android/                  # Android WebView wrapper + build_apk.ps1
├── .env.example              # Configuration template (placeholders only)
├── serve.py                  # Launches Uvicorn on GS_HOST:GS_PORT
└── README.md
```

---

## 3. Configuration: Local Defaults vs. Production Placeholders

Copy `.env.example` to `.env` if you want to customize settings. **Never commit `.env` or real credentials to source control.**

| Variable | Working Local Default | Production Placeholder / Requirement |
| :--- | :--- | :--- |
| `APP_ENV` | `development` | Set `production` |
| `GS_HOST` | `127.0.0.1` | Set `0.0.0.0` (behind reverse proxy / LAN IP for external devices) |
| `GS_PORT` | `8080` | Your server port |
| `GS_SECRET_KEY` | Ephemeral per-process random hex if unset | Required `64`-char hex: `python -c "import secrets; print(secrets.token_hex(32))"` |
| `GS_DB_PATH` | `./data/gravity_shift.db` | Persistent disk path for SQLite (or external DB migration for multi-instance scale) |
| `GS_ALLOWED_ORIGINS` | `http://127.0.0.1:8080,http://localhost:8080,https://gravityshift.local` | Add your HTTPS domain(s), comma-separated |
| `GS_SESSION_TTL_HOURS` | `720` (30-day sliding window) | Adjust desired session lifetime |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | Blank (logs emails locally to `data/dev_mail_outbox.log` and shows dev code hints in UI) | Required real SMTP provider credentials to deliver real emails (dev codes are disabled in `production`) |

---

## 4. Test-Only Accounts & Running 4 Local Multiplayer Clients

### Option A: Seed 4 Ready-to-Use Test Accounts (`APP_ENV=development` ONLY)
**TEST-ONLY WARNING:** Only for local development/QA testing; refuses to run if `APP_ENV != development`.

```powershell
python scripts/seed_test_accounts.py
```
Creates four verified accounts (unique suit colors preconfigured):
- `pilot1_test` (`pilot1_test@example.com`) / Password: `TestPilot1!`
- `pilot2_test` (`pilot2_test@example.com`) / Password: `TestPilot1!`
- `pilot3_test` (`pilot3_test@example.com`) / Password: `TestPilot1!`
- `pilot4_test` (`pilot4_test@example.com`) / Password: `TestPilot1!`

### Option B: Run 4 Simultaneous Local Clients for Real Multiplayer Testing
Because browser tabs in the **same normal window** share one `HttpOnly` `gs_session` cookie, you **must** use **4 separate browser profiles / incognito contexts** to sign in as 4 distinct pilots locally:
1. Ensure `python serve.py` is running.
2. Open 4 isolated browser sessions (for example, Edge Guest/Work profiles, Chrome Incognito + Edge Incognito + Firefox Private Window, or Chrome `--user-data-dir` instances):
   ```powershell
   msedge --inprivate http://127.0.0.1:8080/index.html
   msedge --user-data-dir="$env:TEMP\gs_p2" http://127.0.0.1:8080/index.html
   msedge --user-data-dir="$env:TEMP\gs_p3" http://127.0.0.1:8080/index.html
   msedge --user-data-dir="$env:TEMP\gs_p4" http://127.0.0.1:8080/index.html
   ```
3. Sign in as `pilot1_test`..`pilot4_test` (or register 4 fresh accounts).
4. Client 1 opens **Play • Select Mode → Multiplayer Race → Host Private Room** (note the 6-character code, e.g., `ORB42X`).
5. Clients 2–4 open **Multiplayer Race → Join Room** with the room code (or click **Quick Matchmaking**).
6. All 2–4 players click **Ready Up** -> server triggers an authoritative `3 - 2 - 1 - GO!` countdown and live race.

---

## 5. Automated & Manual Test Scenarios

### Automated Reproducible Verification
With `python serve.py` running in one terminal (and Playwright + Edge installed):
```powershell
python tests/verify_handoff.py
```

### Manual Feedback Test Checklist
1. **Account Creation & Multiplayer Access**: Click `Play • Select Mode → Multiplayer Race`, switch to `Sign Up`, register a new user, verify email using `[Dev Verification Code: ...]`, click `Continue to Multiplayer Lobby →`, and host a room.
2. **Persistent Session & Logout**: Refresh/close and reopen the browser (`http://127.0.0.1:8080/index.html`) — confirm you remain signed in without storing passwords in `localStorage`. Click `Log Out`, confirm header returns to `Guest Pilot`, then sign back in.
3. **Password Recovery**: Under `Account & Profile → Recovery`, submit email, copy `[Dev Reset Code: ...]`, set a new password, confirm prior session is invalidated, and log in with the new password.
4. **Multiplayer Lobby & Race (`2–4` players)**: Verify Ready Up state, 3s countdown, live standings HUD (`#1..#4`), remote astronaut movement, out-of-bounds checkpoint respawn (`R`), mid-race tab disconnect + reopen reconnect, and authoritative finish winner screen.
5. **Five-Level Campaign**: Play Levels 1–5 (`Select Mode → Five-Level Campaign`), collect all 3 coins per sector to unlock the Goal Portal, trigger checkpoints, and complete Level 1–5.
6. **Infinity Run**: Play `Infinity Run` (1 life only), verify distance increases continuously ahead, coin pickups count, and falling out of bounds ends the run and records Best Distance.
7. **Gravity Shift Puzzles (3s Morphing Vaults)**: Open `Select Mode → Gravity Shift`:
   - Confirm arenas deterministically shift every `3.0s` with a `1.2s` amber/cyan warning countdown + holographic ghost previews of the next safe configuration.
   - Test Puzzles 1–4 across all 6 gravity directions (`DOWN`, `UP`, `LEFT`, `RIGHT`, `FORWARD`, `BACKWARD`) and confirm checkpoints & respawns work cleanly.
8. **Obstacles & Respawn**: Test telegraphed `PULSING_BARRIER` (`IDLE` -> amber pre-fire guide `WARNING` -> lethal `ACTIVE`), `GRAVITY_WELL` vortex pull vs. center singularity core, `SPIN_BLADE` danger halo ring, `THORN_SWEEPER`, `BUMPER_IDOL`, and solid `CRUSHER`.
9. **Audio & Character Voice Settings**: Open `Settings` and test independent **Music Volume**, **Sound Effects**, **Character Voice** sliders + **Mute** toggles; jump and switch gravity rapidly to verify voice cooldowns prevent overlapping spam.
10. **Gravity Quiz Academy**: Click `Gravity Quiz Academy` on the Main Menu, play Tiers 1–4 (Recruit → Specialist → Tactician → Ace Pilot), miss a question intentionally to inspect the tactical explanation banner, click **Retry Missed Questions**, and verify that core Campaign/Infinity/Multiplayer modes remain unlocked regardless of quiz scores.
11. **Email Verification (Local Dev & Resend/Expiry)**: Register an account, inspect `[Dev Verification Code: ...]` in the UI banner or `data/dev_mail_outbox.log`, test an invalid code (`400`), test **Resend Code**, and confirm verification works both right after Sign Up and inside `Account & Profile`. When deploying with real SMTP (`SMTP_*` in `.env`), connection errors report clear `502` / delivery-failure feedback rather than failing silently.
12. **Phone-as-Controller (Same Wi-Fi Wireless Gamepad)**:
   - Bind `.env` to `GS_HOST=0.0.0.0` (so LAN phones can reach your PC) and allow private Wi-Fi inbound traffic on TCP port `8080`:
     ```powershell
     New-NetFirewallRule -DisplayName "Gravity Shift Server (LAN)" -Direction Inbound -Protocol TCP -LocalPort 8080 -Profile Private -Action Allow
     ```
     *(Never disable your firewall globally or open Public firewall profiles.)*
   - Open `Phone Controller (QR)` from the Main Menu (or Pause Menu), scan the QR code or enter the 6-character pairing code at `http://<PC_LAN_IP>:8080/controller`.
   - Test **Stick / D-Pad** switching, **Jump**, **6-Axis Manual Gravity Buttons**, **Shift / E**, **Camera Touch Pad**, **1st/3rd View**, **Pause**, **Left-Handed Layout**, **Button Size (`SM`/`MD`/`LG`)**, **Haptic Vibration**, **Disconnect** (zeros movement safely), and **Reconnect**, plus confirm keyboard & mouse continue working seamlessly as fallback.
   - In Multiplayer, pair only the PC participant that initiated the QR session — other rooms/participants remain isolated.
13. **Explorer Classes & Map Power-Ups**: Open **Customize Explorer** and switch between **Sprinter** (`+10%` move speed), **Acrobat** (`+10%` jump & air control), and **Titan** (`50%` hazard guard & extra coyote time). Collect **Shield Orb**, **Aero Boost**, and **Coin Magnet** pickups across Levels 1–5, Puzzles, and Infinity Run.

---

## 6. Controls Guide

### Desktop (Keyboard & Mouse)
- `W A S D` / Arrow Keys: Move relative to current gravity orientation
- `SPACE`: Jump (variable height; works on floors, walls, and ceilings)
- `1`–`6` or On-Screen HUD Arrows: **Manual 6-Axis Gravity Shift** anytime (`1` Down, `2` Up, `3` Left, `4` Right, `5` Forward, `6` Backward)
- `E`: Context-align to nearby directional Guide Beacon (or cycle gravity axis)
- `SHIFT`: Optional desktop sprint
- `V`: Toggle **Third-Person** / **First-Person** camera (raised first-person eye view)
- `Mouse` (click canvas for pointer lock, or click-drag): Rotate camera
- *Settings → Mouse Controls: Off* enables **Auto-Point Camera** toward your next route waypoint
- `R`: Quick Restart (or respawn at latest checkpoint in Multiplayer)
- `ESC` / `P`: Pause / Resume

### Mobile / Touch Controls
- Left thumbstick: Move smoothly (outer ring reaches full pace automatically — no cluttered `RUN` button)
- Right thumb buttons: enlarged `JUMP` & `SHIFT` buttons + clickable HUD 6-axis direction bar + top-right `VIEW` button + drag open screen to look
- *Settings → Mobile Orientation*: supports `Auto`, `Horizontal (Landscape)`, and `Vertical (Portrait)`

---

## 7. Resetting Local Test Progress & Database

- **Reset In-Browser Progress Only**: Open **Settings → Reset Local Progress** (`#btn-reset-progress`) to clear cached Campaign, Puzzle, Infinity, and Quiz local best records (`gs_progress`, `gs_puzzle_progress`, `gs_endless_best`, `gs_quiz_mastery`). Clear site data in DevTools to wipe browser `HttpOnly` cookies if desired.
- **Full Server + Account + Match Reset (`APP_ENV=development`)**:
  ```powershell
  python scripts/reset_test_state.py
  ```

---

## 8. Android APK Testing Notes

- Signed APK included at `gravity-shift.apk`. To rebuild after edits:
  ```powershell
  powershell -ExecutionPolicy Bypass -File android/build_apk.ps1
  ```
- Because Android APK loads static assets from `https://gravityshift.local`, online accounts & multiplayer require running `python serve.py` with `GS_HOST=0.0.0.0` (so the phone/emulator can reach your machine) and setting **Settings → Server URL** inside the app to `http://10.0.2.2:8080` (Android Emulator) or `http://<your-PC-LAN-IP>:8080` (same Wi-Fi).
- **Important**: Replace the included demo keystore (`android/gravity-shift.keystore`) before publishing externally.

---

## 9. Known Limitations & Items Requiring Your Setup

- **Single-Node In-Memory Multiplayer Rooms**: Active WebSocket room state lives inside the single Uvicorn worker process (`python serve.py`), backed by SQLite WAL. Multi-worker scaling (`--workers > 1`) would require Redis pub/sub state sharing.
- **Email Delivery Requires External SMTP**: Local dev mode logs verification & reset codes to `data/dev_mail_outbox.log` and shows dev code hints in UI. Live email delivery requires populating `SMTP_*` credentials and setting `APP_ENV=production` in `.env`.
- **Hosting & TLS**: Public multiplayer over the internet requires hosting behind HTTPS (`wss://` WebSockets + secure cookies) and adding your domain to `GS_ALLOWED_ORIGINS`.
- **Verification Scope**: All automated tests (`tests/verify_handoff.py`) were executed locally using headless Edge (`msedge`) + FastAPI/SQLite + WebSockets; no external third-party tester or ChatGPT review has been executed yet.
