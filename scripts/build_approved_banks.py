"""Builds DialogueBank.js (220 Hindi lines) and MarnglishBank.js (220 Marathi lines)
directly from the approved catalogue markdown artifacts so zero lines drift or typo."""
import json
import pathlib
import re

ART = pathlib.Path(r'C:\Users\91809\.gemini\antigravity\brain\dc6c5a46-4ff4-4d90-b511-ca48fc7ef1a5')
ROOT = pathlib.Path(r'C:\Users\91809\.gemini\antigravity\scratch\gravity-shift')

EMOTION_TO_SVARA = {
    'Angry': ('<anger>', 0.68),
    'Shouting': ('<anger>', 0.78),
    'Frustrated': ('<anger>', 0.62),
    'Sarcastic': ('<clear>', 0.68),
    'Excited': ('<happy>', 0.74),
    'Genuinely Impressed': ('<happy>', 0.60),
    'Laughing': ('<giggle>', 0.76),
    'Whispering': ('<whispering>', 0.58),
    'Disappointed': ('<sad>', 0.58),
    'Emotionally Exhausted': ('<sad>', 0.55),
    'Confused': ('<surprised>', 0.66),
    'Curious': ('<clear>', 0.65),
}

def tone_slug(emotion: str) -> str:
    return re.sub(r'[^A-Z0-9]+', '_', emotion.strip().upper()).strip('_')

def parse_catalogue(path: pathlib.Path, lang_code: str):
    txt = path.read_text(encoding='utf-8')
    rows = re.findall(
        r'^\| ((?:HI|MR)-\d{3}) \| ([^|]+) \| ([A-Z_]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$',
        txt,
        re.M,
    )
    items = []
    for line_id, _lang, category, dialogue, emotion, delivery in rows:
        emo = emotion.strip()
        tag, temp = EMOTION_TO_SVARA[emo]
        items.append({
            'id': line_id.strip(),
            'category': category.strip(),
            'tone': tone_slug(emo),
            'emotion': emo,
            'text': dialogue.strip(),
            'delivery': delivery.strip(),
            'svaraTag': tag,
            'temperature': temp,
            'file': f'./assets/voice/svara/{lang_code}/{line_id.strip()}.mp3',
        })
    return items

def format_js_entries(items):
    lines = []
    for it in items:
        lines.append(
            f"    {{ id: {json.dumps(it['id'])}, category: {json.dumps(it['category'])}, "
            f"tone: {json.dumps(it['tone'])}, text: {json.dumps(it['text'], ensure_ascii=False)}, "
            f"svaraTag: {json.dumps(it['svaraTag'])}, file: {json.dumps(it['file'])} }},"
        )
    return '\n'.join(lines)

hi = parse_catalogue(ART / 'hindi_dialogue_catalogue.md', 'hi')
mr = parse_catalogue(ART / 'marathi_dialogue_catalogue.md', 'mr')
assert len(hi) == 220, len(hi)
assert len(mr) == 220, len(mr)

FALLBACKS = {
    'DEATH_REACTION':        ['REPEATED_DEATH', 'STUPID_DECISION', 'WRONG_GRAVITY_SWITCH', 'ROBOT_ENCOUNTER', 'SAVAGE_ROASTING'],
    'REPEATED_DEATH':        ['DEATH_REACTION', 'SAVAGE_ROASTING', 'DEVELOPER_COMPLAINT', 'FOURTH_WALL_CHAT', 'EMOTIONAL_MOMENT'],
    'STUPID_DECISION':       ['DEATH_REACTION', 'SAVAGE_ROASTING', 'WRONG_GRAVITY_SWITCH', 'LONG_DECISION_MAKING'],
    'WRONG_GRAVITY_SWITCH':  ['DEATH_REACTION', 'STUPID_DECISION', 'UNEXPECTED_SITUATION', 'DEVELOPER_COMPLAINT'],
    'ROBOT_ENCOUNTER':       ['DEATH_REACTION', 'NEAR_DEATH', 'UNEXPECTED_SITUATION', 'FOURTH_WALL_CHAT'],
    'NEAR_DEATH':            ['LUCKY_ESCAPE', 'UNEXPECTED_SITUATION', 'PERFECT_MOVE', 'ROBOT_ENCOUNTER'],
    'LUCKY_ESCAPE':          ['NEAR_DEATH', 'PERFECT_MOVE', 'WINNING_STREAK', 'UNEXPECTED_SITUATION'],
    'PERFECT_MOVE':          ['WINNING_STREAK', 'LUCKY_ESCAPE', 'LEVEL_COMPLETION', 'HIDDEN_DISCOVERY'],
    'WINNING_STREAK':        ['PERFECT_MOVE', 'LEVEL_COMPLETION', 'LUCKY_ESCAPE', 'EMOTIONAL_MOMENT'],
    'PLAYER_INACTIVITY':     ['RANDOM_CONVERSATION', 'LONG_DECISION_MAKING', 'FOURTH_WALL_CHAT', 'RARE_EASTER_EGG'],
    'LONG_DECISION_MAKING':  ['PLAYER_INACTIVITY', 'SAVAGE_ROASTING', 'RANDOM_CONVERSATION', 'FOURTH_WALL_CHAT'],
    'SAVAGE_ROASTING':       ['REPEATED_DEATH', 'STUPID_DECISION', 'DEATH_REACTION', 'FOURTH_WALL_CHAT'],
    'DEVELOPER_COMPLAINT':   ['FOURTH_WALL_CHAT', 'RANDOM_CONVERSATION', 'UNEXPECTED_SITUATION', 'RARE_EASTER_EGG'],
    'FOURTH_WALL_CHAT':      ['RANDOM_CONVERSATION', 'DEVELOPER_COMPLAINT', 'RARE_EASTER_EGG', 'EMOTIONAL_MOMENT'],
    'HIDDEN_DISCOVERY':      ['PERFECT_MOVE', 'LUCKY_ESCAPE', 'RARE_EASTER_EGG', 'WINNING_STREAK'],
    'LEVEL_COMPLETION':      ['WINNING_STREAK', 'PERFECT_MOVE', 'EMOTIONAL_MOMENT', 'RARE_EASTER_EGG'],
    'EMOTIONAL_MOMENT':      ['FOURTH_WALL_CHAT', 'RANDOM_CONVERSATION', 'LEVEL_COMPLETION', 'RARE_EASTER_EGG'],
    'RANDOM_CONVERSATION':   ['FOURTH_WALL_CHAT', 'DEVELOPER_COMPLAINT', 'RARE_EASTER_EGG', 'PLAYER_INACTIVITY'],
    'RARE_EASTER_EGG':       ['FOURTH_WALL_CHAT', 'RANDOM_CONVERSATION', 'DEVELOPER_COMPLAINT', 'EMOTIONAL_MOMENT'],
    'UNEXPECTED_SITUATION':  ['NEAR_DEATH', 'WRONG_GRAVITY_SWITCH', 'DEVELOPER_COMPLAINT', 'ROBOT_ENCOUNTER'],
}

cats = sorted({it['category'] for it in hi})
assert len(cats) == 20, cats

hi_js = (
    "/**\n"
    " * Approved Hindi (Mumbai-style Hinglish) Fourth-Wall Dialogue Bank — 220 lines (HI-001..HI-220).\n"
    " * Generated from approved hindi_dialogue_catalogue.md; audio generated via Svara-TTS v1 (Apache 2.0).\n"
    " */\n\n"
    "export const DIALOGUE_CATEGORIES = {\n"
    + '\n'.join(f"    {c}: '{c}'," for c in cats)
    + "\n};\n\n"
    "export const DIALOGUES = [\n"
    + format_js_entries(hi)
    + "\n];\n\n"
    "export const DIALOGUES_BY_CATEGORY = DIALOGUES.reduce((acc, item) => {\n"
    "    if (!acc[item.category]) acc[item.category] = [];\n"
    "    acc[item.category].push(item);\n"
    "    return acc;\n"
    "}, {});\n\n"
    "export const CATEGORY_FALLBACK_GROUPS = "
    + json.dumps(FALLBACKS, indent=4)
    + ";\n"
)

mr_js = (
    "/**\n"
    " * Approved Marathi (Mumbai/Thane Marnglish) Fourth-Wall Dialogue Bank — 220 lines (MR-001..MR-220).\n"
    " * Generated from approved marathi_dialogue_catalogue.md; audio generated via Svara-TTS v1 (Apache 2.0).\n"
    " */\n\n"
    "export const MARNGLISH_DIALOGUES = [\n"
    + format_js_entries(mr)
    + "\n];\n\n"
    "export const MARNGLISH_BY_CATEGORY = MARNGLISH_DIALOGUES.reduce((acc, item) => {\n"
    "    if (!acc[item.category]) acc[item.category] = [];\n"
    "    acc[item.category].push(item);\n"
    "    return acc;\n"
    "}, {});\n"
)

(ROOT / 'src/audio/DialogueBank.js').write_text(hi_js, encoding='utf-8')
(ROOT / 'src/audio/MarnglishBank.js').write_text(mr_js, encoding='utf-8')

manifest_dir = ROOT / 'assets/voice/svara'
manifest_dir.mkdir(parents=True, exist_ok=True)
(manifest_dir / 'hi').mkdir(exist_ok=True)
(manifest_dir / 'mr').mkdir(exist_ok=True)
manifest_path = manifest_dir / 'manifest.json'
if not manifest_path.exists():
    manifest_path.write_text(
        json.dumps({'provider': 'svara-tts-v1', 'dsp': 'ultra_light_warm_speaker', 'hi': [], 'mr': []}, indent=2),
        encoding='utf-8',
    )

print(f'WROTE DialogueBank.js ({len(hi)} lines), MarnglishBank.js ({len(mr)} lines), categories={len(cats)}')
