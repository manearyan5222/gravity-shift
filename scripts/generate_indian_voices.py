"""Generates all 440 approved character voice lines using native Indian male neural voices
(`hi-IN-MadhurNeural` for Hindi/Hinglish and `mr-IN-ManoharNeural` for Marathi/Marnglish),
applies emotion-aware rate/pitch/gain shaping + the approved ultra-light warm speaker DSP,
installs them into `assets/voice/svara/{hi,mr}/`, and updates `assets/voice/svara/manifest.json`.

Strictly uses Indian (-IN) male neural voices only. User-recorded voice packs (or Svara-TTS
clips) can later overwrite the exact same `HI-###.mp3` / `MR-###.mp3` paths seamlessly via
`scripts/install_svara_voices.py` with zero game-code changes.
"""
import asyncio
import json
import pathlib
import re
import shutil
import subprocess
import tempfile
import time

import edge_tts

ROOT = pathlib.Path(__file__).resolve().parent.parent
PROMPTS_FILE = ROOT / "scripts" / "svara_prompts.json"
OUT_BASE = ROOT / "assets" / "voice" / "svara"
FFMPEG = shutil.which("ffmpeg") or (
    r"C:\Users\91809\AppData\Local\Microsoft\WinGet\Packages"
    r"\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe"
    r"\ffmpeg-9.0.2-full_build\bin\ffmpeg.EXE"
)

VOICES = {
    "hi": "hi-IN-MadhurNeural",
    "mr": "mr-IN-ManoharNeural",
}

# Emotion-aware prosody shaping (rate, pitch) for natural conversational variance
EMOTION_PROSODY = {
    "Shouting": ("+14%", "+5Hz"),
    "Angry": ("+10%", "+2Hz"),
    "Frustrated": ("+7%", "-1Hz"),
    "Excited": ("+12%", "+4Hz"),
    "Laughing": ("+9%", "+3Hz"),
    "Genuinely Impressed": ("+2%", "+2Hz"),
    "Whispering": ("-8%", "-4Hz"),
    "Disappointed": ("-7%", "-4Hz"),
    "Emotionally Exhausted": ("-11%", "-5Hz"),
    "Confused": ("+3%", "+3Hz"),
    "Curious": ("+1%", "+2Hz"),
    "Sarcastic": ("+1%", "-2Hz"),
}

WARM_SPEAKER_BASE = (
    "highpass=f=85,lowpass=f=9800,"
    "equalizer=f=240:width_type=o:width=1.2:g=1.4,"
    "equalizer=f=3200:width_type=o:width=1.5:g=1.6,"
    "acompressor=threshold=-20dB:ratio=2.2:attack=8:release=110:makeup=1.5,"
    "alimiter=limit=0.95"
)


def clean_tts_text(raw: str) -> str:
    txt = re.sub(r"<[^>]+>", "", raw or "")
    txt = re.sub(r"\s+", " ", txt).strip()
    return txt


def apply_dsp(src: pathlib.Path, dst: pathlib.Path, gain_db: float, emotion: str):
    extra = []
    if emotion == "Whispering":
        extra.append("lowpass=f=6800")
    if abs(gain_db) > 0.05:
        extra.append(f"volume={gain_db:.1f}dB")
    af = ",".join([WARM_SPEAKER_BASE, *extra])
    cmd = [
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(src),
        "-af", af,
        "-ar", "24000", "-ac", "1", "-b:a", "32k",
        str(dst),
    ]
    subprocess.run(cmd, check=True)


async def generate_one(sem, tmp_dir: pathlib.Path, item: dict, counters: dict):
    cid = item["id"]
    lang = item["lang"]
    voice = VOICES[lang]
    emotion = item.get("emotion", "Sarcastic")
    rate, pitch = EMOTION_PROSODY.get(emotion, ("+2%", "+0Hz"))
    gain_db = float(item.get("gain_db", 0.0))
    text = clean_tts_text(item.get("tts_text", ""))
    dst = OUT_BASE / lang / f"{cid}.mp3"

    # Skip valid already-generated clips so script can resume cleanly
    if dst.exists() and dst.stat().st_size > 1200:
        counters["ok"] += 1
        counters["installed"][lang].append(cid)
        return

    raw_mp3 = tmp_dir / f"{cid}.raw.mp3"
    async with sem:
        for attempt in range(4):
            try:
                comm = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
                await comm.save(str(raw_mp3))
                if not raw_mp3.exists() or raw_mp3.stat().st_size < 400:
                    raise RuntimeError("Empty TTS output")
                await asyncio.to_thread(apply_dsp, raw_mp3, dst, gain_db, emotion)
                raw_mp3.unlink(missing_ok=True)
                counters["ok"] += 1
                counters["installed"][lang].append(cid)
                done = counters["ok"] + counters["fail"]
                if done % 40 == 0 or done == counters["total"]:
                    print(f"[voices] {done}/{counters['total']} (ok={counters['ok']}, fail={counters['fail']})", flush=True)
                return
            except Exception as exc:
                if attempt == 3:
                    counters["fail"] += 1
                    counters["errors"].append(f"{cid}: {exc}")
                    print(f"[voices] FAIL {cid}: {exc}", flush=True)
                else:
                    await asyncio.sleep(0.9 * (attempt + 1))


async def main():
    t0 = time.time()
    prompts = json.loads(PROMPTS_FILE.read_text(encoding="utf-8"))
    (OUT_BASE / "hi").mkdir(parents=True, exist_ok=True)
    (OUT_BASE / "mr").mkdir(parents=True, exist_ok=True)

    counters = {
        "total": len(prompts),
        "ok": 0,
        "fail": 0,
        "installed": {"hi": [], "mr": []},
        "errors": [],
    }
    sem = asyncio.Semaphore(8)
    with tempfile.TemporaryDirectory() as td:
        tmp_dir = pathlib.Path(td)
        tasks = [generate_one(sem, tmp_dir, item, counters) for item in prompts]
        await asyncio.gather(*tasks)

    hi_ids = sorted(set(counters["installed"]["hi"]))
    mr_ids = sorted(set(counters["installed"]["mr"]))
    manifest = {
        "provider": "edge-tts-indian",
        "voices": VOICES,
        "dsp": "ultra_light_warm_speaker",
        "hi": hi_ids,
        "mr": mr_ids,
    }
    (OUT_BASE / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    total_mb = sum(p.stat().st_size for p in OUT_BASE.rglob("*.mp3")) / 1024 / 1024
    dt = time.time() - t0
    print(
        f"DONE in {dt:.1f}s | HI={len(hi_ids)}/220 | MR={len(mr_ids)}/220 | "
        f"fail={counters['fail']} | size={total_mb:.2f} MB",
        flush=True,
    )
    if counters["errors"]:
        print("ERRORS:", counters["errors"][:10], flush=True)


if __name__ == "__main__":
    asyncio.run(main())
