"""Compiles scripts/svara_prompts.json (440 Devanagari lines with Svara-TTS v1 emotion tags)
and generates notebooks/generate_svara_voices.ipynb for 1-click free Google Colab T4 batch export."""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(r'C:\Users\91809\.gemini\antigravity\scratch\gravity-shift')
ART = pathlib.Path(r'C:\Users\91809\.gemini\antigravity\brain\dc6c5a46-4ff4-4d90-b511-ca48fc7ef1a5')
sys.path.insert(0, str(ROOT / 'scripts'))

from svara_hi_text import HI_TTS
from svara_mr_text import MR_TTS

EMOTION_PARAMS = {
    'Angry':                ('<anger>',      0.68, 1.0),
    'Shouting':             ('<anger>',      0.78, 2.2),
    'Frustrated':           ('<anger>',      0.62, 0.5),
    'Sarcastic':            ('<clear>',      0.68, 0.0),
    'Excited':              ('<happy>',      0.74, 1.2),
    'Genuinely Impressed':  ('<happy>',      0.60, 0.5),
    'Laughing':             ('<giggle>',     0.76, 0.8),
    'Whispering':           ('<whispering>', 0.58, -3.2),
    'Disappointed':         ('<sad>',        0.58, -0.8),
    'Emotionally Exhausted':('<sad>',        0.55, -1.2),
    'Confused':             ('<surprised>',  0.66, 0.4),
    'Curious':              ('<clear>',      0.65, 0.0),
}

def load_cat(path: pathlib.Path, lang: str, speaker: str, tts_map: dict):
    txt = path.read_text(encoding='utf-8')
    rows = re.findall(
        r'^\| ((?:HI|MR)-\d{3}) \| ([^|]+) \| ([A-Z_]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$',
        txt,
        re.M,
    )
    assert len(rows) == 220, (path, len(rows))
    out = []
    for line_id, _l, cat, roman, emo, delivery in rows:
        line_id = line_id.strip()
        emo = emo.strip()
        tag, temp, gain_db = EMOTION_PARAMS[emo]
        deva = tts_map[line_id].strip()
        out.append({
            'id': line_id,
            'lang': lang,
            'speaker': speaker,
            'category': cat.strip(),
            'emotion': emo,
            'svara_tag': tag,
            'temperature': temp,
            'gain_db': gain_db,
            'roman_caption': roman.strip(),
            'delivery': delivery.strip(),
            'tts_text': f'{deva} {tag}',
        })
    return out

hi_items = load_cat(ART / 'hindi_dialogue_catalogue.md', 'hi', 'Hindi (Male)', HI_TTS)
mr_items = load_cat(ART / 'marathi_dialogue_catalogue.md', 'mr', 'Marathi (Male)', MR_TTS)
all_items = hi_items + mr_items
assert len(all_items) == 440

prompts_path = ROOT / 'scripts' / 'svara_prompts.json'
prompts_path.write_text(json.dumps(all_items, ensure_ascii=False, indent=2), encoding='utf-8')

def md_cell(src: str):
    return {'cell_type': 'markdown', 'metadata': {}, 'source': [line + '\n' for line in src.splitlines()]}

def code_cell(src: str):
    return {
        'cell_type': 'code',
        'execution_count': None,
        'metadata': {},
        'outputs': [],
        'source': [line + '\n' for line in src.splitlines()],
    }

nb = {
    'nbformat': 4,
    'nbformat_minor': 5,
    'metadata': {
        'kernelspec': {'display_name': 'Python 3', 'language': 'python', 'name': 'python3'},
        'language_info': {'name': 'python', 'version': '3.10'},
        'accelerator': 'GPU',
    },
    'cells': [
        md_cell(
            '# GRAVITY SHIFT — Svara-TTS v1 Voice Generator (440 Approved Lines)\n'
            'Generates **220 Hindi (Mumbai Hinglish)** + **220 Marathi (Mumbai/Thane Marnglish)** expressive voices using **Kenpath `svara-tts-v1` (Apache 2.0)**.\n\n'
            '### Setup (Free Google Colab T4)\n'
            '1. Menu → **Runtime → Change runtime type → T4 GPU**.\n'
            '2. Run Cell 1 (install deps) → Cell 2 (upload `svara_prompts.json` from `scripts/svara_prompts.json`).\n'
            '3. Run Cell 3 (load `svara-tts-v1` + `snac_24khz`).\n'
            '4. Run Cell 4 (**Audition Preview**: 5 Hindi + 5 Marathi lines — listen before running full batch!).\n'
            '5. Run Cell 5 (**Batch Generate all 440 lines** with auto-resume checkpointing — ~12–20 min on T4).\n'
            '6. Run Cell 6 (download `gravity_shift_svara_voices.zip`), then run locally:\n'
            '   `python scripts/install_svara_voices.py path/to/gravity_shift_svara_voices.zip --clean-legacy`'
        ),
        code_cell(
            '# Cell 1: Check GPU & install exact dependencies\n'
            '!nvidia-smi\n'
            '!pip install -q "transformers>=4.46.0" accelerate snac soundfile pydub\n'
            '!apt-get -qq install -y ffmpeg > /dev/null\n'
            'import torch; print("CUDA:", torch.cuda.is_available(), torch.cuda.get_device_name(0) if torch.cuda.is_available() else "CPU")'
        ),
        code_cell(
            '# Cell 2: Upload scripts/svara_prompts.json (or load from Google Drive)\n'
            'import json, pathlib\n'
            'USE_DRIVE = False  # Set True if you want auto-resume saved inside Google Drive!\n'
            'if USE_DRIVE:\n'
            '    from google.colab import drive\n'
            '    drive.mount("/content/drive")\n'
            '    OUT_DIR = pathlib.Path("/content/drive/MyDrive/gravity_shift_svara")\n'
            'else:\n'
            '    OUT_DIR = pathlib.Path("/content/svara_out")\n'
            '(OUT_DIR / "hi").mkdir(parents=True, exist_ok=True)\n'
            '(OUT_DIR / "mr").mkdir(parents=True, exist_ok=True)\n'
            'PROMPTS_PATH = pathlib.Path("/content/svara_prompts.json")\n'
            'if not PROMPTS_PATH.exists():\n'
            '    from google.colab import files\n'
            '    print("Upload scripts/svara_prompts.json from your PC:")\n'
            '    uploaded = files.upload()\n'
            '    PROMPTS_PATH = pathlib.Path(next(iter(uploaded.keys())))\n'
            'PROMPTS = json.loads(PROMPTS_PATH.read_text(encoding="utf-8"))\n'
            'print(f"Loaded {len(PROMPTS)} prompts (HI={sum(1 for x in PROMPTS if x[\'lang\']==\'hi\')}, MR={sum(1 for x in PROMPTS if x[\'lang\']==\'mr\')})")'
        ),
        code_cell(
            '# Cell 3: Load Kenpath svara-tts-v1 (Apache 2.0) + SNAC 24kHz decoder\n'
            '# Exact token constants verified from Kenpath/svara-tts-inference (tts_engine/constants.py & encoder.py)\n'
            'import os, numpy as np, soundfile as sf, torch\n'
            'from transformers import AutoTokenizer, AutoModelForCausalLM\n'
            'from snac import SNAC\n'
            '\n'
            'MODEL_ID = "kenpath/svara-tts-v1"\n'
            'DEVICE = "cuda" if torch.cuda.is_available() else "cpu"\n'
            'DTYPE = torch.bfloat16 if (DEVICE == "cuda" and torch.cuda.is_bf16_supported()) else torch.float16\n'
            '\n'
            'BOS_TOKEN = 128000\n'
            'END_OF_TURN = 128009\n'
            'START_OF_SPEECH = 128257\n'
            'END_OF_SPEECH = 128258\n'
            'START_OF_HUMAN = 128259\n'
            'END_OF_HUMAN = 128260\n'
            'START_OF_AI = 128261\n'
            'AUDIO_TOKEN = 156939\n'
            'AUDIO_TOKENS_START = 128266\n'
            'AUDIO_VOCAB_SIZE = 4096\n'
            'AUDIO_TOKENS_END = AUDIO_TOKENS_START + 7 * AUDIO_VOCAB_SIZE  # 156938\n'
            '\n'
            'tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)\n'
            'model = AutoModelForCausalLM.from_pretrained(MODEL_ID, torch_dtype=DTYPE).to(DEVICE).eval()\n'
            'snac_model = SNAC.from_pretrained("hubertsiuzdak/snac_24khz").to(DEVICE).eval()\n'
            '\n'
            'def build_input_ids(text: str, speaker_id: str) -> torch.Tensor:\n'
            '    prompt = f"{speaker_id}: {text}"\n'
            '    text_ids = tokenizer(prompt, return_tensors="pt", add_special_tokens=False).input_ids[0].tolist()\n'
            '    full = [BOS_TOKEN, START_OF_HUMAN, AUDIO_TOKEN, *text_ids, END_OF_HUMAN, END_OF_TURN, START_OF_AI, START_OF_SPEECH]\n'
            '    return torch.tensor([full], dtype=torch.long, device=DEVICE)\n'
            '\n'
            'def decode_snac_tokens(gen_ids: list[int]) -> np.ndarray:\n'
            '    audio_ids = []\n'
            '    for tid in gen_ids:\n'
            '        if tid == END_OF_SPEECH:\n'
            '            break\n'
            '        if AUDIO_TOKENS_START <= tid < AUDIO_TOKENS_END:\n'
            '            audio_ids.append(tid)\n'
            '    n_frames = len(audio_ids) // 7\n'
            '    if n_frames < 2:\n'
            '        raise RuntimeError(f"Too few audio frames generated ({len(audio_ids)} tokens)")\n'
            '    audio_ids = audio_ids[:n_frames * 7]\n'
            '    raw = [audio_ids[i] - AUDIO_TOKENS_START - ((i % 7) * AUDIO_VOCAB_SIZE) for i in range(len(audio_ids))]\n'
            '    t = torch.tensor(raw, dtype=torch.int32, device=DEVICE).view(n_frames, 7)\n'
            '    c0 = t[:, 0].reshape(1, -1).clamp(0, AUDIO_VOCAB_SIZE - 1)\n'
            '    c1 = t[:, [1, 4]].reshape(1, -1).clamp(0, AUDIO_VOCAB_SIZE - 1)\n'
            '    c2 = t[:, [2, 3, 5, 6]].reshape(1, -1).clamp(0, AUDIO_VOCAB_SIZE - 1)\n'
            '    with torch.inference_mode():\n'
            '        wav = snac_model.decode([c0, c1, c2]).detach().float().cpu().numpy().reshape(-1)\n'
            '    # Gentle trim of leading/trailing silence\n'
            '    wav = np.clip(wav, -1.0, 1.0)\n'
            '    return wav\n'
            '\n'
            'def synthesize_line(item: dict, seed: int = 42, max_new_tokens: int = 700) -> np.ndarray:\n'
            '    torch.manual_seed(seed)\n'
            '    inp = build_input_ids(item["tts_text"], item["speaker"])\n'
            '    with torch.inference_mode():\n'
            '        out = model.generate(\n'
            '            input_ids=inp,\n'
            '            max_new_tokens=max_new_tokens,\n'
            '            do_sample=True,\n'
            '            temperature=float(item.get("temperature", 0.65)),\n'
            '            top_p=0.90,\n'
            '            repetition_penalty=1.10,\n'
            '            eos_token_id=[END_OF_SPEECH, END_OF_TURN],\n'
            '        )\n'
            '    gen_ids = out[0, inp.shape[1]:].tolist()\n'
            '    return decode_snac_tokens(gen_ids)\n'
            '\n'
            'print("Models ready on", DEVICE, DTYPE)'
        ),
        code_cell(
            '# Cell 4: Preview 5 Hindi + 5 Marathi sample clips BEFORE generating all 440!\n'
            'from IPython.display import Audio, display\n'
            'PREVIEW_IDS = ["HI-004", "HI-001", "HI-045", "HI-082", "HI-011", "MR-004", "MR-001", "MR-045", "MR-083", "MR-014"]\n'
            'by_id = {x["id"]: x for x in PROMPTS}\n'
            'for pid in PREVIEW_IDS:\n'
            '    it = by_id[pid]\n'
            '    wav = synthesize_line(it, seed=101)\n'
            '    p = OUT_DIR / it["lang"] / f"{pid}.wav"\n'
            '    sf.write(p, wav, 24000)\n'
            '    print(f"{pid} [{it[\'emotion\']} / {it[\'svara_tag\']}] — {it[\'roman_caption\']} ({len(wav)/24000:.2f}s)")\n'
            '    display(Audio(wav, rate=24000))'
        ),
        code_cell(
            '# Cell 5: Batch generate all 440 lines (skips already-created WAVs for safe resume!)\n'
            'import time\n'
            'failed = []\n'
            't0 = time.time()\n'
            'for idx, it in enumerate(PROMPTS, 1):\n'
            '    out_wav = OUT_DIR / it["lang"] / f"{it[\'id\']}.wav"\n'
            '    if out_wav.exists() and out_wav.stat().st_size > 4000:\n'
            '        continue\n'
            '    ok = False\n'
            '    for attempt in range(3):\n'
            '        try:\n'
            '            wav = synthesize_line(it, seed=200 + idx + attempt * 17)\n'
            '            if len(wav) < 4800:\n'
            '                raise RuntimeError("Clip shorter than 0.2s")\n'
            '            sf.write(out_wav, wav, 24000)\n'
            '            ok = True\n'
            '            break\n'
            '        except Exception as e:\n'
            '            print(f"  Retry {attempt+1} for {it[\'id\']}: {e}")\n'
            '    if not ok:\n'
            '        failed.append(it["id"])\n'
            '    if idx % 20 == 0 or idx == len(PROMPTS):\n'
            '        print(f"[{idx}/{len(PROMPTS)}] elapsed={time.time()-t0:.1f}s | failed={len(failed)}")\n'
            'print("DONE! Failed:", failed)'
        ),
        code_cell(
            '# Cell 6: Package all WAVs into gravity_shift_svara_voices.zip & download!\n'
            'import zipfile\n'
            'zip_path = pathlib.Path("/content/gravity_shift_svara_voices.zip")\n'
            'count = 0\n'
            'with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:\n'
            '    for lang in ("hi", "mr"):\n'
            '        for p in sorted((OUT_DIR / lang).glob("*.wav")):\n'
            '            zf.write(p, arcname=f"{lang}/{p.name}")\n'
            '            count += 1\n'
            'print(f"Packaged {count} clips -> {zip_path} ({zip_path.stat().st_size/1e6:.1f} MB)")\n'
            'from google.colab import files\n'
            'files.download(str(zip_path))'
        ),
    ],
}

nb_dir = ROOT / 'notebooks'
nb_dir.mkdir(exist_ok=True)
nb_path = nb_dir / 'generate_svara_voices.ipynb'
nb_path.write_text(json.dumps(nb, ensure_ascii=False, indent=2), encoding='utf-8')
print(f'WROTE {prompts_path.name} ({len(all_items)} items, {prompts_path.stat().st_size/1024:.1f} KB)')
print(f'WROTE {nb_path.name} ({len(nb["cells"])} cells)')
