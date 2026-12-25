"""Installs Svara-TTS v1 WAV/MP3 clips from gravity_shift_svara_voices.zip (or folder)
into assets/voice/svara/{hi,mr}/ with the approved ultra-light warm speaker DSP touch,
writes assets/voice/svara/manifest.json, and optionally removes legacy edge-tts files.

Usage:
    python scripts/install_svara_voices.py path/to/gravity_shift_svara_voices.zip --clean-legacy
"""
import argparse
import json
import pathlib
import shutil
import subprocess
import tempfile
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
PROMPTS_FILE = ROOT / 'scripts' / 'svara_prompts.json'
OUT_BASE = ROOT / 'assets' / 'voice' / 'svara'
FFMPEG = shutil.which('ffmpeg') or (
    r'C:\Users\91809\AppData\Local\Microsoft\WinGet\Packages'
    r'\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe'
    r'\ffmpeg-9.0.2-full_build\bin\ffmpeg.EXE'
)

# Approved A4 profile: Ultra-light warm speaker touch (90%+ natural human voice)
WARM_SPEAKER_BASE = (
    'highpass=f=85,lowpass=f=9800,'
    'equalizer=f=240:width_type=o:width=1.2:g=1.4,'
    'equalizer=f=3200:width_type=o:width=1.5:g=1.6,'
    'acompressor=threshold=-20dB:ratio=2.2:attack=8:release=110:makeup=1.5,'
    'alimiter=limit=0.95'
)

def process_clip(src: pathlib.Path, dst: pathlib.Path, gain_db: float, emotion: str):
    extra = []
    if emotion == 'Whispering':
        extra.append('lowpass=f=6800')
    if abs(gain_db) > 0.05:
        extra.append(f'volume={gain_db:.1f}dB')
    af = ','.join([WARM_SPEAKER_BASE, *extra])
    cmd = [
        FFMPEG, '-y', '-hide_banner', '-loglevel', 'error',
        '-i', str(src),
        '-af', af,
        '-ar', '24000', '-ac', '1', '-b:a', '32k',
        str(dst),
    ]
    subprocess.run(cmd, check=True)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('source', help='Path to gravity_shift_svara_voices.zip or extracted folder')
    ap.add_argument('--clean-legacy', action='store_true', help='Remove old edge-tts d*.mp3 and mr/m*.mp3 clips')
    args = ap.parse_args()

    prompts = json.loads(PROMPTS_FILE.read_text(encoding='utf-8'))
    by_id = {p['id']: p for p in prompts}

    src_path = pathlib.Path(args.source)
    if not src_path.exists():
        raise SystemExit(f'Source not found: {src_path}')
    if not pathlib.Path(FFMPEG).exists() and shutil.which('ffmpeg') is None:
        raise SystemExit(f'ffmpeg not found at {FFMPEG}')

    tmp_ctx = tempfile.TemporaryDirectory() if src_path.is_file() else None
    try:
        work_dir = pathlib.Path(tmp_ctx.name) if tmp_ctx else src_path
        if src_path.is_file():
            with zipfile.ZipFile(src_path) as zf:
                # Zip-slip protection
                for member in zf.namelist():
                    dest = (work_dir / member).resolve()
                    if not str(dest).startswith(str(work_dir.resolve())):
                        raise SystemExit(f'Unsafe zip path rejected: {member}')
                zf.extractall(work_dir)

        (OUT_BASE / 'hi').mkdir(parents=True, exist_ok=True)
        (OUT_BASE / 'mr').mkdir(parents=True, exist_ok=True)

        installed = {'hi': [], 'mr': []}
        found = sorted(work_dir.rglob('*.wav')) + sorted(work_dir.rglob('*.mp3'))
        for clip in found:
            cid = clip.stem.strip()
            meta = by_id.get(cid)
            if not meta:
                continue
            lang = meta['lang']
            dst = OUT_BASE / lang / f'{cid}.mp3'
            process_clip(clip, dst, float(meta.get('gain_db', 0.0)), meta['emotion'])
            if cid not in installed[lang]:
                installed[lang].append(cid)

        installed['hi'].sort()
        installed['mr'].sort()
        manifest = {
            'provider': 'svara-tts-v1',
            'dsp': 'ultra_light_warm_speaker',
            'hi': installed['hi'],
            'mr': installed['mr'],
        }
        (OUT_BASE / 'manifest.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
        total_mb = sum(p.stat().st_size for p in OUT_BASE.rglob('*.mp3')) / 1024 / 1024
        print(f"INSTALLED: HI={len(installed['hi'])}/220 | MR={len(installed['mr'])}/220 | total={total_mb:.2f} MB")

        if args.clean_legacy and (installed['hi'] or installed['mr']):
            legacy_hi = list((ROOT / 'assets' / 'voice').glob('d*.mp3'))
            legacy_mr = list((ROOT / 'assets' / 'voice' / 'mr').glob('m*.mp3'))
            for p in legacy_hi + legacy_mr:
                p.unlink(missing_ok=True)
            print(f"CLEANED legacy edge-tts files: {len(legacy_hi)} HI + {len(legacy_mr)} MR")
    finally:
        if tmp_ctx:
            tmp_ctx.cleanup()

if __name__ == '__main__':
    main()
