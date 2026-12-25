"""
Generates:
  1. 125 NEW unfiltered Hinglish voice clips (d209.mp3 .. d333.mp3) -> hi-IN-MadhurNeural
     (Preserves already-verified d001.mp3 .. d208.mp3 untouched!)
  2. 215 ORIGINAL Marnglish voice clips (mr/m001.mp3 .. mr/m215.mp3) -> mr-IN-ManoharNeural
     (Native Mumbai/Thane/Pune Marathi male neural voice!)

All clips pass through the exact same 11-emotion prosody + subtle helmet/speaker DSP
so both languages share the same recognizable robotic college-friend character identity.
"""
import asyncio
import pathlib
import random
import re
import subprocess
import tempfile
import edge_tts

ROOT = pathlib.Path(r'C:\Users\91809\.gemini\antigravity\scratch\gravity-shift')
HI_DIR = ROOT / 'assets' / 'voice'
MR_DIR = HI_DIR / 'mr'
HI_DIR.mkdir(parents=True, exist_ok=True)
MR_DIR.mkdir(parents=True, exist_ok=True)

EMOTION_PROFILES = {
    'ANGRY': (
        '+20%', '+16Hz', '+22%',
        'highpass=f=145,lowpass=f=7900,equalizer=f=3000:t=q:w=1.2:g=5.2,equalizer=f=220:t=q:w=1.4:g=-1.6,'
        'aecho=0.88:0.38:6|11:0.14|0.07,acompressor=threshold=-22dB:ratio=4.5:attack=3:release=45:makeup=6dB,'
        'volume=1.35,alimiter=limit=0.95'
    ),
    'LOUD': (
        '+18%', '+15Hz', '+20%',
        'highpass=f=140,lowpass=f=7900,equalizer=f=2900:t=q:w=1.3:g=4.8,'
        'aecho=0.88:0.38:7|12:0.15|0.07,acompressor=threshold=-21dB:ratio=4.2:attack=3:release=50:makeup=6dB,'
        'volume=1.32,alimiter=limit=0.95'
    ),
    'FRUSTRATED': (
        '+16%', '+11Hz', '+14%',
        'highpass=f=135,lowpass=f=7400,equalizer=f=2650:t=q:w=1.3:g=3.6,'
        'aecho=0.87:0.36:7|13:0.14|0.07,acompressor=threshold=-20dB:ratio=3.8:attack=4:release=55:makeup=5dB,'
        'volume=1.2,alimiter=limit=0.92'
    ),
    'DISAPPOINTED': (
        '-10%', '-8Hz', '-6%',
        'highpass=f=105,lowpass=f=5600,equalizer=f=2800:t=q:w=1.4:g=-1.8,'
        'aecho=0.85:0.34:8|15:0.12|0.06,acompressor=threshold=-18dB:ratio=2.6:attack=8:release=85:makeup=4dB,'
        'volume=0.92,alimiter=limit=0.82'
    ),
    'SARCASTIC': (
        '-2%', '+4Hz', '+4%',
        'highpass=f=125,lowpass=f=7200,equalizer=f=2550:t=q:w=1.4:g=2.8,'
        'aecho=0.87:0.36:7|13:0.13|0.07,acompressor=threshold=-18dB:ratio=3.2:attack=6:release=65:makeup=5dB,'
        'volume=1.08,alimiter=limit=0.88'
    ),
    'SURPRISED': (
        '+15%', '+19Hz', '+16%',
        'highpass=f=140,lowpass=f=8200,equalizer=f=3350:t=q:w=1.3:g=4.0,'
        'aecho=0.88:0.38:7|13:0.14|0.07,acompressor=threshold=-20dB:ratio=3.6:attack=4:release=52:makeup=5.5dB,'
        'volume=1.25,alimiter=limit=0.94'
    ),
    'EXCITED': (
        '+19%', '+17Hz', '+18%',
        'highpass=f=135,lowpass=f=8200,equalizer=f=3200:t=q:w=1.3:g=4.2,'
        'aecho=0.88:0.38:7|13:0.15|0.08,acompressor=threshold=-20dB:ratio=3.8:attack=4:release=48:makeup=5.5dB,'
        'volume=1.28,alimiter=limit=0.94'
    ),
    'ANNOYED': (
        '+10%', '+6Hz', '+8%',
        'highpass=f=130,lowpass=f=7200,equalizer=f=2700:t=q:w=1.3:g=3.0,'
        'aecho=0.87:0.36:7|13:0.13|0.07,acompressor=threshold=-19dB:ratio=3.4:attack=5:release=60:makeup=5dB,'
        'volume=1.14,alimiter=limit=0.90'
    ),
    'BORED': (
        '-12%', '-10Hz', '-8%',
        'highpass=f=105,lowpass=f=5400,equalizer=f=2500:t=q:w=1.4:g=-2.0,'
        'aecho=0.84:0.32:8|15:0.11|0.05,acompressor=threshold=-17dB:ratio=2.5:attack=10:release=95:makeup=4dB,'
        'volume=0.88,alimiter=limit=0.80'
    ),
    'WHISPERING': (
        '-8%', '-5Hz', '-10%',
        'highpass=f=300,lowpass=f=6400,equalizer=f=4100:t=q:w=1.0:g=4.6,'
        'aecho=0.82:0.28:5|9:0.15|0.08,acompressor=threshold=-24dB:ratio=3.2:attack=5:release=75:makeup=4.5dB,'
        'volume=0.82,alimiter=limit=0.72'
    ),
    'CONFIDENT': (
        '+4%', '+2Hz', '+6%',
        'highpass=f=120,lowpass=f=7500,equalizer=f=2750:t=q:w=1.4:g=2.6,'
        'aecho=0.87:0.36:7|13:0.13|0.07,acompressor=threshold=-19dB:ratio=3.2:attack=5:release=65:makeup=5dB,'
        'volume=1.12,alimiter=limit=0.90'
    ),
}

def parse_bank(path, min_id=1):
    txt = path.read_text(encoding='utf-8')
    rows = re.findall(r"line\((\d+),\s*'([A-Z_]+)',\s*'([A-Z_]+)',\s*(['\"])(.*?)\4\)", txt)
    out = []
    for rid, cat, tone, _, text in rows:
        idx = int(rid)
        if idx >= min_id:
            out.append((idx, tone, text))
    return out

def prep_tts_text(text, lang):
    s = text.replace('...', ', ').replace('—', ', ')
    if lang == 'hi':
        s = re.sub(r'\bBSDK\b', 'bhosdi ke', s, flags=re.I)
    else:
        s = re.sub(r'\bBSDK\b', 'bhosdi ke', s, flags=re.I)
        s = re.sub(r'\bBP\b', 'B P', s)
        s = re.sub(r'\bCPU\b', 'C P U', s)
        s = re.sub(r'\bUPSC\b', 'U P S C', s)
    return s

async def synth_one(sem, tmp_dir, lang, idx, tone, text):
    out_path = (HI_DIR / f'd{idx:03d}.mp3') if lang == 'hi' else (MR_DIR / f'm{idx:03d}.mp3')
    if out_path.exists() and out_path.stat().st_size > 1000:
        return (lang, idx, out_path.stat().st_size, 'CACHED')

    rate, pitch, vol, af = EMOTION_PROFILES[tone]
    raw_path = tmp_dir / f'{lang}_{idx:03d}.mp3'
    primary_voice = 'hi-IN-MadhurNeural' if lang == 'hi' else 'mr-IN-ManoharNeural'
    spoken = prep_tts_text(text, lang)

    async with sem:
        last_err = None
        for attempt in range(6):
            use_voice = primary_voice if attempt < 4 else 'en-IN-PrabhatNeural'
            try:
                comm = edge_tts.Communicate(spoken, use_voice, rate=rate, pitch=pitch, volume=vol)
                await comm.save(str(raw_path))
                if raw_path.exists() and raw_path.stat().st_size > 600:
                    break
            except Exception as exc:
                last_err = exc
                await asyncio.sleep(0.8 * (attempt + 1) + random.uniform(0.2, 0.7))
        else:
            raise RuntimeError(f'{lang} #{idx} failed TTS: {last_err}')

    proc = subprocess.run(
        [
            'ffmpeg', '-y', '-hide_banner', '-loglevel', 'error',
            '-i', str(raw_path),
            '-af', af,
            '-ac', '1',
            '-ar', '24000',
            '-codec:a', 'libmp3lame',
            '-b:a', '20k',
            str(out_path),
        ],
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0 or not out_path.exists() or out_path.stat().st_size < 450:
        raise RuntimeError(f'{lang} #{idx} ffmpeg failed: {proc.stderr}')
    raw_path.unlink(missing_ok=True)
    return (lang, idx, out_path.stat().st_size, 'OK')

async def run_jobs(label, jobs, sem, tmp_dir):
    done = 0
    total_b = 0
    ok = 0
    cached = 0
    for start in range(0, len(jobs), 25):
        batch = jobs[start:start + 25]
        res = await asyncio.gather(*[synth_one(sem, tmp_dir, *j) for j in batch])
        for _, _, sz, st in res:
            done += 1
            total_b += sz
            if st == 'OK':
                ok += 1
            else:
                cached += 1
        print(f'{label}_BATCH: {done}/{len(jobs)} ok={ok} cached={cached} ({total_b/1024/1024:.2f} MB)', flush=True)
        await asyncio.sleep(0.35)
    print(f'{label}_DONE: total={done} ok={ok} cached={cached} ({total_b/1024/1024:.2f} MB)', flush=True)

async def main():
    hi_new = [('hi', i, t, txt) for i, t, txt in parse_bank(ROOT / 'src' / 'audio' / 'DialogueBank.js', min_id=209)]
    mr_all = [('mr', i, t, txt) for i, t, txt in parse_bank(ROOT / 'src' / 'audio' / 'MarnglishBank.js', min_id=1)]
    print(f'PLANNED: hi_new={len(hi_new)} mr_all={len(mr_all)}', flush=True)

    sem = asyncio.Semaphore(3)
    with tempfile.TemporaryDirectory() as td:
        tmp_dir = pathlib.Path(td)
        await run_jobs('HI_EXP', hi_new, sem, tmp_dir)
        await run_jobs('MR_ALL', mr_all, sem, tmp_dir)

    hi_count = len(list(HI_DIR.glob('d*.mp3')))
    mr_count = len(list(MR_DIR.glob('m*.mp3')))
    hi_mb = sum(p.stat().st_size for p in HI_DIR.glob('d*.mp3')) / 1024 / 1024
    mr_mb = sum(p.stat().st_size for p in MR_DIR.glob('m*.mp3')) / 1024 / 1024
    print(f'ALL_DUAL_VOICES_DONE: hi={hi_count} ({hi_mb:.2f} MB) | mr={mr_count} ({mr_mb:.2f} MB) | total={hi_count+mr_count} ({hi_mb+mr_mb:.2f} MB)', flush=True)

if __name__ == '__main__':
    asyncio.run(main())
