"""Generate static character voice MP3 assets for GRAVITY SHIFT using VoiceStudio.

Uses VoiceStudio's CPU-realtime KittenTTS engine (`KittenML/kitten-tts-mini-0.8`,
Apache-2.0 weights) paired with FFmpeg visor-comms EQ/compression mastering so
deployed Vercel builds and Android APKs play crisp futuristic voice acting with zero
runtime dependency on a VoiceStudio server.

Usage (from scratch venv with VoiceStudio kittentts + soundfile + numpy):
    python scripts/generate_voicestudio_voices.py
"""
from __future__ import annotations

import json
import os
import pathlib
import subprocess
import sys
import tempfile
import wave

ROOT = pathlib.Path(__file__).resolve().parent.parent
VOICESTUDIO_BACKEND = (
    pathlib.Path(__file__).resolve().parents[3]
    / "brain"
    / "dc6c5a46-4ff4-4d90-b511-ca48fc7ef1a5"
    / "scratch"
    / "VoiceStudio"
    / "backend"
)
OUT_DIR = ROOT / "assets" / "voice" / "pilot"
MANIFEST_PATH = OUT_DIR / "manifest.json"
JS_BANK_PATH = ROOT / "src" / "audio" / "CharacterVoiceBank.js"

MODEL_REPO = "KittenML/kitten-tts-mini-0.8"
VOICE_ID = "expr-voice-2-m"  # Jasper (VoiceStudio / KittenTTS male preset)

# (id, category, tone, speed, text, spoken_text_override_or_None)
SCRIPT_LINES = [
    # 1. WELCOME_START (6)
    ("VS_WEL_01", "WELCOME_START", "EXCITED", 1.08,
     "Gravity Shift systems online. Suit calibrated, Pilot!", None),
    ("VS_WEL_02", "WELCOME_START", "EXCITED", 1.08,
     "Orbital thrusters warmed up. Ready to bend some physics?", None),
    ("VS_WEL_03", "WELCOME_START", "GENUINELY_IMPRESSED", 1.06,
     "Welcome aboard the visor link. Pick a sector and launch!", None),
    ("VS_WEL_04", "WELCOME_START", "EXCITED", 1.09,
     "Reactor steady, boots magnetized. Let's make space our floor!", None),
    ("VS_WEL_05", "WELCOME_START", "DIRECT", 1.07,
     "Entering zero-margin orbit. Stay sharp out there, Pilot!", None),
    ("VS_WEL_06", "WELCOME_START", "EXCITED", 1.09,
     "Sector telemetry locked. Show gravity who runs this ship!", None),

    # 2. TUTORIAL_STEP (9 — 8 bays + completion)
    ("TUT_MOVE", "TUTORIAL_STEP", "CURIOUS", 1.05,
     "Bay one! Move forward across the deck using your thrusters.", None),
    ("TUT_JUMP", "TUTORIAL_STEP", "EXCITED", 1.07,
     "Bay two! Clear the gap! Hold jump slightly longer for maximum arc.", None),
    ("TUT_GRAVITY", "TUTORIAL_STEP", "EXCITED", 1.06,
     "Bay three! Rotate gravity ninety degrees to walk walls, or flip straight to the ceiling!", None),
    ("TUT_CAMERA", "TUTORIAL_STEP", "DIRECT", 1.06,
     "Bay four! Sweep your camera view or toggle first-person visor mode anytime.", None),
    ("TUT_ZONES", "TUTORIAL_STEP", "CURIOUS", 1.07,
     "Bay five! Watch the deck! Orange boosts your sprint speed; indigo locks precision control.", None),
    ("TUT_PLATFORMS", "TUTORIAL_STEP", "DIRECT", 1.06,
     "Bay six! Moving, crumbling, and bounce pads ahead. Don't worry, the safety deck has you covered!", None),
    ("TUT_OBSTACLES", "TUTORIAL_STEP", "DIRECT", 1.07,
     "Bay seven! Read every warning sign! Amber beams telegraph before firing, and blades mark their reach.", None),
    ("TUT_GOAL", "TUTORIAL_STEP", "EXCITED", 1.07,
     "Final bay! Grab shields and helper boosts, watch out for hunters, and step into the exit portal!", None),
    ("TUT_COMPLETE", "TUTORIAL_STEP", "EXCITED", 1.10,
     "Training complete! Full suit clearance granted, let's fly!", None),

    # 3. GRAVITY_SWITCH (8)
    ("VS_GRV_01", "GRAVITY_SWITCH", "EXCITED", 1.13,
     "Flipping the horizon!", None),
    ("VS_GRV_02", "GRAVITY_SWITCH", "EXCITED", 1.12,
     "Inverting down vector!", None),
    ("VS_GRV_03", "GRAVITY_SWITCH", "GENUINELY_IMPRESSED", 1.12,
     "Locking onto the wall!", None),
    ("VS_GRV_04", "GRAVITY_SWITCH", "EXCITED", 1.12,
     "Ceiling is the new floor!", None),
    ("VS_GRV_05", "GRAVITY_SWITCH", "DIRECT", 1.12,
     "Gravity vector shifted!", None),
    ("VS_GRV_06", "GRAVITY_SWITCH", "SURPRISED", 1.13,
     "Hold tight, axis rotating!", None),
    ("VS_GRV_07", "GRAVITY_SWITCH", "DIRECT", 1.11,
     "Realigning magnetic boots!", None),
    ("VS_GRV_08", "GRAVITY_SWITCH", "EXCITED", 1.12,
     "Vector locked, keep moving!", None),

    # 4. JUMP_MOVE (6)
    ("VS_JMP_01", "JUMP_MOVE", "EXCITED", 1.14,
     "Boost engaged!", None),
    ("VS_JMP_02", "JUMP_MOVE", "EXCITED", 1.14,
     "Airborne!", None),
    ("VS_JMP_03", "JUMP_MOVE", "EXCITED", 1.13,
     "Full thruster impulse!", None),
    ("VS_JMP_04", "JUMP_MOVE", "GENUINELY_IMPRESSED", 1.12,
     "Clean launch!", None),
    ("VS_JMP_05", "JUMP_MOVE", "EXCITED", 1.13,
     "Orbit leap!", None),
    ("VS_JMP_06", "JUMP_MOVE", "GENUINELY_IMPRESSED", 1.10,
     "Momentum looking sharp!", None),

    # 5. COLLECT_ITEM (6)
    ("VS_COL_01", "COLLECT_ITEM", "GENUINELY_IMPRESSED", 1.10,
     "Energy core secured!", None),
    ("VS_COL_02", "COLLECT_ITEM", "EXCITED", 1.11,
     "Ooh, telemetry boost collected!", "Ooh! Telemetry boost collected!"),
    ("VS_COL_03", "COLLECT_ITEM", "GENUINELY_IMPRESSED", 1.09,
     "Armor shield active, one free hit!", None),
    ("VS_COL_04", "COLLECT_ITEM", "EXCITED", 1.11,
     "Aero thrusters boosted! Fly higher!", None),
    ("VS_COL_05", "COLLECT_ITEM", "EXCITED", 1.10,
     "Magnet field online! Pulling nearby cores!", None),
    ("VS_COL_06", "COLLECT_ITEM", "GENUINELY_IMPRESSED", 1.10,
     "Helper drone boost received! Nice teamwork!", None),

    # 6. DANGER_NEAR_MISS (6)
    ("VS_DNG_01", "DANGER_NEAR_MISS", "SHOUTING", 1.13,
     "Heads up! Hunter drone locking onto our signal!", None),
    ("VS_DNG_02", "DANGER_NEAR_MISS", "SURPRISED", 1.12,
     "That laser beam nearly clipped our visor!", None),
    ("VS_DNG_03", "DANGER_NEAR_MISS", "EXCITED", 1.13,
     "Whoa! Razor-close dodge, keep your momentum!", None),
    ("VS_DNG_04", "DANGER_NEAR_MISS", "SHOUTING", 1.11,
     "Warning! Gravitational pull spiking nearby!", None),
    ("VS_DNG_05", "DANGER_NEAR_MISS", "SHOUTING", 1.13,
     "Threat closing in fast, shift the axis now!", None),
    ("VS_DNG_06", "DANGER_NEAR_MISS", "SURPRISED", 1.11,
     "Heart rate spiked! Smooth escape, Pilot!", None),

    # 7. TAKING_DAMAGE (6)
    ("VS_DMG_01", "TAKING_DAMAGE", "SURPRISED", 1.11,
     "Shield absorbed the impact! Armor holding!", None),
    ("VS_DMG_02", "TAKING_DAMAGE", "GENUINELY_IMPRESSED", 1.10,
     "Titan plating deflected that hit! Keep pushing!", None),
    ("VS_DMG_03", "TAKING_DAMAGE", "SURPRISED", 1.12,
     "Impact! Magnetic bumper knocked us wide!", None),
    ("VS_DMG_04", "TAKING_DAMAGE", "ANGRY", 1.11,
     "Hull breach! Suit pressure dropping!", None),
    ("VS_DMG_05", "TAKING_DAMAGE", "FRUSTRATED", 1.10,
     "Oof! That hazard hit hard, recalibrating!", None),
    ("VS_DMG_06", "TAKING_DAMAGE", "DISAPPOINTED", 1.09,
     "Drift alert! We slipped clean off the deck!", None),

    # 8. LEVEL_COMPLETE (5)
    ("VS_CMP_01", "LEVEL_COMPLETE", "EXCITED", 1.09,
     "Sector cleared! Telemetry looks phenomenal!", None),
    ("VS_CMP_02", "LEVEL_COMPLETE", "EXCITED", 1.09,
     "Touchdown inside the portal! Smooth flying!", None),
    ("VS_CMP_03", "LEVEL_COMPLETE", "GENUINELY_IMPRESSED", 1.08,
     "Another orbital run in the bag! Nicely handled!", None),
    ("VS_CMP_04", "LEVEL_COMPLETE", "GENUINELY_IMPRESSED", 1.08,
     "Zero panic, clean navigation. Sector complete!", None),
    ("VS_CMP_05", "LEVEL_COMPLETE", "EXCITED", 1.09,
     "Puzzle solved! Physics never stood a chance!", None),

    # 9. VICTORY (5)
    ("VS_VIC_01", "VICTORY", "EXCITED", 1.10,
     "Flawless victory! Not a single scratch on the suit!", None),
    ("VS_VIC_02", "VICTORY", "EXCITED", 1.09,
     "Full campaign conquered! You are master of all six axes!", None),
    ("VS_VIC_03", "VICTORY", "EXCITED", 1.11,
     "New personal record! Beat that telemetry!", None),
    ("VS_VIC_04", "VICTORY", "EXCITED", 1.11,
     "First place across the finish line! Unstoppable!", None),
    ("VS_VIC_05", "VICTORY", "EXCITED", 1.10,
     "Mission victory confirmed! Orbital legend status!", None),

    # 10. GAME_OVER (4)
    ("VS_OVR_01", "GAME_OVER", "DISAPPOINTED", 1.05,
     "Run terminated! Zero lives left in Infinity mode!", None),
    ("VS_OVR_02", "GAME_OVER", "DISAPPOINTED", 1.04,
     "Signal lost in deep orbit. Ready for another drop?", None),
    ("VS_OVR_03", "GAME_OVER", "FRUSTRATED", 1.07,
     "Ghost racer beat us to the gate! Rematch time!", None),
    ("VS_OVR_04", "GAME_OVER", "DIRECT", 1.05,
     "Hull offline. Telemetry saved — spin it back up!", "Hull offline. Telemetry saved, spin it back up!"),

    # 11. RESTART (4)
    ("VS_RST_01", "RESTART", "EXCITED", 1.10,
     "Resetting sector clock. Fresh run, let's go!", None),
    ("VS_RST_02", "RESTART", "EXCITED", 1.11,
     "Rewinding thrusters! Clean slate right now!", None),
    ("VS_RST_03", "RESTART", "DIRECT", 1.10,
     "Back on the launch pad. Faster this time!", None),
    ("VS_RST_04", "RESTART", "EXCITED", 1.11,
     "Checkpoint restored! Back in action!", None),

    # 12. UNLOCK_LEVEL (5)
    ("VS_ULK_01", "UNLOCK_LEVEL", "EXCITED", 1.10,
     "All cores gathered! Exit portal is wide open!", None),
    ("VS_ULK_02", "UNLOCK_LEVEL", "EXCITED", 1.09,
     "New sector unlocked! Higher orbits await!", None),
    ("VS_ULK_03", "UNLOCK_LEVEL", "GENUINELY_IMPRESSED", 1.09,
     "Access granted! Next gravity arena unlocked!", None),
    ("VS_ULK_04", "UNLOCK_LEVEL", "EXCITED", 1.11,
     "Portal energized! Head straight for extraction!", None),
    ("VS_ULK_05", "UNLOCK_LEVEL", "EXCITED", 1.09,
     "Clearance upgraded! New challenge coordinates ready!", None),
]


def setup_voicestudio_espeak() -> None:
    if VOICESTUDIO_BACKEND.is_dir():
        sys.path.insert(0, str(VOICESTUDIO_BACKEND))
        try:
            from utils.espeak_data import ensure_espeak_data_path
            ensure_espeak_data_path()
        except Exception as exc:
            print(f"[warn] ensure_espeak_data_path failed: {exc}")


def wav_duration_sec(path: pathlib.Path) -> float:
    with wave.open(str(path), "rb") as wf:
        frames = wf.getnframes()
        rate = wf.getframerate() or 24000
        return frames / float(rate)


def encode_mp3(raw_wav: pathlib.Path, out_mp3: pathlib.Path) -> float:
    trimmed_wav = raw_wav.with_suffix(".clean.wav")
    af = (
        "silenceremove=start_periods=1:start_duration=0:start_threshold=-46dB:start_silence=0.03,"
        "areverse,"
        "silenceremove=start_periods=1:start_duration=0:start_threshold=-48dB:start_silence=0.04,"
        "areverse,"
        "highpass=f=130,"
        "equalizer=f=2600:t=q:w=1.4:g=2.5,"
        "acompressor=threshold=-16dB:ratio=2.4:attack=5:release=60,"
        "alimiter=limit=-1.2dB"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(raw_wav), "-af", af, str(trimmed_wav)],
        check=True,
    )
    dur = wav_duration_sec(trimmed_wav)
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(trimmed_wav),
            "-c:a", "libmp3lame", "-b:a", "64k", "-ac", "1", "-ar", "24000",
            str(out_mp3),
        ],
        check=True,
    )
    return round(dur, 3)


def write_js_bank(entries: list[dict]) -> None:
    categories: dict[str, list[str]] = {}
    for item in entries:
        categories.setdefault(item["category"], []).append(item["id"])

    lines_json = json.dumps(entries, indent=4, ensure_ascii=False)
    cats_json = json.dumps(categories, indent=4, ensure_ascii=False)
    source = (
        "// Auto-generated by scripts/generate_voicestudio_voices.py\n"
        "// Engine: VoiceStudio (github.com/debpalash/VoiceStudio) — KittenTTS CPU ONNX\n"
        "// Model weights: KittenML/kitten-tts-mini-0.8 (Apache-2.0 License)\n\n"
        f"export const CHARACTER_VOICE_LINES = {lines_json};\n\n"
        f"export const VOICE_CATEGORY_IDS = {cats_json};\n"
    )
    JS_BANK_PATH.write_text(source, encoding="utf-8")


def main() -> None:
    setup_voicestudio_espeak()
    import soundfile as sf
    from kittentts import KittenTTS

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Loading VoiceStudio KittenTTS model ({MODEL_REPO}) on CPU...")
    tts = KittenTTS(MODEL_REPO)

    entries: list[dict] = []
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = pathlib.Path(tmpdir)
        for idx, (clip_id, category, tone, speed, text, spoken_override) in enumerate(SCRIPT_LINES, 1):
            spoken = spoken_override or text
            raw_wav = tmp / f"{clip_id}.wav"
            out_mp3 = OUT_DIR / f"{clip_id}.mp3"

            audio = tts.generate(spoken, voice=VOICE_ID, speed=speed)
            sf.write(str(raw_wav), audio, 24000)
            dur = encode_mp3(raw_wav, out_mp3)

            entries.append({
                "id": clip_id,
                "category": category,
                "tone": tone,
                "text": text,
                "durationSec": dur,
                "file": f"./assets/voice/pilot/{clip_id}.mp3",
            })
            print(f"[{idx:02d}/{len(SCRIPT_LINES)}] {clip_id} -> {out_mp3.name} ({dur:.2f}s, {out_mp3.stat().st_size} B)")

    manifest = {
        "generator": "VoiceStudio (https://github.com/debpalash/VoiceStudio)",
        "engine": "kittentts",
        "model": MODEL_REPO,
        "modelLicense": "Apache-2.0",
        "voiceId": VOICE_ID,
        "voiceLabel": "Jasper (Futuristic Pilot DSP)",
        "format": "mp3",
        "sampleRateHz": 24000,
        "bitrateKbps": 64,
        "count": len(entries),
        "clips": entries,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    write_js_bank(entries)
    total_bytes = sum((OUT_DIR / f"{e['id']}.mp3").stat().st_size for e in entries)
    print(f"\nDONE: {len(entries)} MP3 files generated ({total_bytes / 1024:.1f} KB total)")
    print(f"Manifest: {MANIFEST_PATH}")
    print(f"JS bank:  {JS_BANK_PATH}")


if __name__ == "__main__":
    main()
