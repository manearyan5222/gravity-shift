"""
Generates all 100 local Indian Gen-Z Hinglish robot-speaker MP3 voice lines
into assets/voice/d001.mp3 .. assets/voice/d100.mp3 using free edge-tts + ffmpeg DSP.

- Uses hi-IN-MadhurNeural with phonetic Devanagari-Hinglish scripts for natural Hindi delivery
- Uses en-IN-PrabhatNeural for English-heavy gaming slang lines
- Applies subtle futuristic helmet/speaker DSP via ffmpeg (zero over-processing!)
- Zero runtime API calls or paid dependencies: outputs offline assets bundled with the game.
"""
import asyncio
import pathlib
import subprocess
import tempfile
import edge_tts

ROOT = pathlib.Path(r'C:\Users\91809\.gemini\antigravity\scratch\gravity-shift')
OUT_DIR = ROOT / 'assets' / 'voice'
OUT_DIR.mkdir(parents=True, exist_ok=True)

# Voice prosody presets per delivery tone (keeps natural young-adult Indian cadence)
TONE_PROSODY = {
    'SHOCKED':     ('+14%', '+10Hz'),
    'SARCASTIC':   ('+5%',  '+3Hz'),
    'ANGRY':       ('+15%', '+8Hz'),
    'LOUD':        ('+18%', '+12Hz'),
    'ANNOYED':     ('+10%', '+5Hz'),
    'EXCITED':     ('+17%', '+11Hz'),
    'CELEBRATORY': ('+15%', '+12Hz'),
    'FRUSTRATED':  ('+13%', '+9Hz'),
    'BORED':       ('-3%',  '-3Hz'),
    'DIRECT':      ('+5%',  '+2Hz'),
}

# (id, voice_code, tone, spoken_script)
# 'H' = hi-IN-MadhurNeural (authentic Hindi+Hinglish phonetics)
# 'E' = en-IN-PrabhatNeural (authentic Indian English slang delivery)
# Note: "BSDK" expanded phonetically so TTS speaks natural Indian cadence rather than awkward spelling
SCRIPTS = [
    # A: Death by Falling (1-10)
    (1,  'H', 'LOUD',        'अबे चूतिये, नीचे देख लेता!'),
    (2,  'E', 'SARCASTIC',   'Bro really said, I believe I can fly!'),
    (3,  'H', 'SHOCKED',     'क्या कर रहा है भाई, माँ कसम!'),
    (4,  'H', 'SARCASTIC',   'ओये, ज़मीन से इतना प्यार क्यों है?'),
    (5,  'H', 'SARCASTIC',   'गांड फट गई क्या जंप करने में?'),
    (6,  'H', 'SARCASTIC',   'भाई, तू गिरा नहीं, तूने सुसाइड कर लिया!'),
    (7,  'E', 'SARCASTIC',   "Congratulations! World's fastest suicide!"),
    (8,  'H', 'ANNOYED',     'इतना कॉन्फिडेंस किस बात का था?'),
    (9,  'H', 'SARCASTIC',   'एक बार और ट्राय कर, शायद इस बार ज़मीन हट जाए!'),
    (10, 'E', 'SARCASTIC',   'Skill issue hai bhai, skill issue!'),

    # B: Killed by Robot (11-20)
    (11, 'H', 'SHOCKED',     'अबे एक बॉट से हार गया? सीरियसली?'),
    (12, 'H', 'ANGRY',       'बॉट ने तेरी गांड मार दी!'),
    (13, 'H', 'ANNOYED',     'भाई, अनइंस्टॉल कर दे, प्लीज़!'),
    (14, 'H', 'SARCASTIC',   'एन पी सी से भी नहीं जीता जा रहा?'),
    (15, 'E', 'ANGRY',       'Bro got cooked by a fucking robot!'),
    (16, 'H', 'ANGRY',       'क्या चूतिया गेमप्ले था ये!'),
    (17, 'H', 'SARCASTIC',   'बॉट भी बोल रहा होगा, ईज़ी था भाई!'),
    (18, 'H', 'SARCASTIC',   'तेरी ए आई से भी नहीं बन रही!'),
    (19, 'H', 'ANGRY',       'भोसड़ी के, सामने देख के तो खेल!'),
    (20, 'H', 'SARCASTIC',   'भाई, तू इंसान है या ट्यूटोरियल एन पी सी?'),

    # C: Forgot to Jump (21-30)
    (21, 'H', 'LOUD',        'अबे जंप करना था, चूतिये!'),
    (22, 'H', 'SARCASTIC',   'स्पेसबार से ब्रेकअप हो गया क्या?'),
    (23, 'H', 'LOUD',        'गांड में हाथ डाल के खेल रहा है?'),
    (24, 'H', 'ANNOYED',     'भाई, जंप बटन खा गया क्या?'),
    (25, 'H', 'SHOCKED',     'इतना बड़ा गैप था, एंड ब्रो डिड नथिंग!'),
    (26, 'H', 'LOUD',        'लोडू, आँखें खोल!'),
    (27, 'H', 'ANNOYED',     'जंप कर देता तो क्या बिगड़ जाता?'),
    (28, 'H', 'FRUSTRATED',  'क्या हग दिया भाई!'),
    (29, 'E', 'SARCASTIC',   'Reaction time equals Internet Explorer!'),
    (30, 'H', 'SARCASTIC',   'भाई, दिमाग लगा ले थोड़ा, फ्री है!'),

    # D: Gravity Switch Mistakes (31-40)
    (31, 'H', 'SARCASTIC',   'अबे ग्रैविटी स्विच करनी थी, ज़िन्दगी नहीं!'),
    (32, 'H', 'LOUD',        'भोसड़ी के, रॉंग साइड है!'),
    (33, 'H', 'ANNOYED',     'क्या चूतिया स्विच मारा है!'),
    (34, 'H', 'SARCASTIC',   'भाई, तेरा दिमाग भी अपसाइड डाउन है क्या?'),
    (35, 'H', 'ANGRY',       'ग्रैविटी ने नहीं, तूने अपनी गांड मरवाई है!'),
    (36, 'E', 'SARCASTIC',   'Bro is fighting physics and losing!'),
    (37, 'H', 'ANNOYED',     'ओये, इतना भी क्या पागलपन है?'),
    (38, 'H', 'SARCASTIC',   'स्विच दबाया या अपनी मौत का बटन?'),
    (39, 'H', 'SARCASTIC',   'भाई, तू रहने दे, ग्रैविटी संभाल लेगी!'),
    (40, 'E', 'SARCASTIC',   'Next time brain dot e x e start karke aana!'),

    # E: Playing Really Well (41-50)
    (41, 'H', 'EXCITED',     'ओह भाई! क्या गेमप्ले है!'),
    (42, 'H', 'EXCITED',     'आज तो तू कुक कर रहा है!'),
    (43, 'H', 'EXCITED',     'फाइनली, भोसड़ी के में टैलेंट निकला!'),
    (44, 'E', 'EXCITED',     'Bro is HIM!'),
    (45, 'H', 'EXCITED',     'अरे ओ पी! एकदम ओ पी!'),
    (46, 'H', 'EXCITED',     'भाई, तू तो क्रैक्ड निकला!'),
    (47, 'H', 'EXCITED',     'रुक जा भाई, इतना भी प्रो मत बन!'),
    (48, 'E', 'EXCITED',     'Holy shit! That was clean!'),
    (49, 'H', 'EXCITED',     'माँ कसम, दिल जीत लिया!'),
    (50, 'H', 'EXCITED',     'ऐसे ही खेल, मुझे ज़िंदा रहना है!'),

    # F: Savage and Toxic Taunts (51-60)
    (51, 'H', 'SARCASTIC',   'तेरे हाथ में फोन है या गोबर?'),
    (52, 'H', 'ANNOYED',     'भाई, तेरा गेमप्ले देख के डिप्रेशन आ गया!'),
    (53, 'H', 'ANGRY',       'भोसड़ी के, थोड़ा तो दिमाग चला!'),
    (54, 'H', 'SARCASTIC',   'स्किल इशू का वॉकिंग एग्जांपल है तू!'),
    (55, 'H', 'ANNOYED',     'तेरी वजह से मेरा कैरेक्टर डिप्रेशन में है!'),
    (56, 'H', 'FRUSTRATED',  'भाई, तू रहने दे, मैं खुद कूद जाता हूँ!'),
    (57, 'H', 'SARCASTIC',   'एन पी सी भी तुझसे बेटर खेल लेगा!'),
    (58, 'H', 'ANNOYED',     'क्या बवासीर गेमप्ले है!'),
    (59, 'E', 'SARCASTIC',   'Bro is running on two percent brain battery!'),
    (60, 'H', 'SARCASTIC',   'गांड में दम है तो बिना मरे लेवल कम्प्लीट कर!'),

    # G: Repeated Deaths (61-70)
    (61, 'H', 'FRUSTRATED',  'फिर से? अबे कितनी बार मरेगा?'),
    (62, 'H', 'FRUSTRATED',  'भाई, मुझे मारने का कॉन्ट्रैक्ट मिला है क्या?'),
    (63, 'H', 'ANGRY',       'सेम मिस्टेक अगेन? क्या चूतिया है!'),
    (64, 'H', 'FRUSTRATED',  'मेन कैरेक्टर हूँ या तेरा पंचिंग बैग?'),
    (65, 'H', 'FRUSTRATED',  'भोसड़ी के, कुछ तो सीख ले!'),
    (66, 'H', 'FRUSTRATED',  'तेरी वजह से मेरी सोल अनइंस्टॉल हो गई!'),
    (67, 'H', 'BORED',       'अब तो मुझे मरने में भी मज़ा नहीं आता!'),
    (68, 'H', 'FRUSTRATED',  'भाई, तुझसे नहीं हो पाएगा!'),
    (69, 'H', 'ANNOYED',     'रिस्पॉन का मिसयूज़ कर रहा है तू!'),
    (70, 'H', 'DIRECT',      'डेवलपर को बोल, मुझे कोई नया प्लेयर चाहिए!'),

    # H: Level Completion and Achievements (71-80)
    (71, 'H', 'CELEBRATORY', 'अरे वाह! भोसड़ी के ने कर दिखाया!'),
    (72, 'E', 'CELEBRATORY', "Let's fucking gooo!"),
    (73, 'H', 'CELEBRATORY', 'भाई, आज तो इज़्ज़त बचा ली!'),
    (74, 'H', 'SARCASTIC',   'फाइनली, एक काम ढंग से किया!'),
    (75, 'H', 'CELEBRATORY', 'ओये होये! प्रो मैक्स अल्ट्रा लेजेंड!'),
    (76, 'H', 'SHOCKED',     'माँ कसम, अनएक्सपेक्टेड था!'),
    (77, 'H', 'CELEBRATORY', 'लेवल क्लियर! अब अगली में गांड फटेगी!'),
    (78, 'E', 'EXCITED',     'Bro is built different!'),
    (79, 'H', 'CELEBRATORY', 'आज तो तू सच में गेमर लग रहा है!'),
    (80, 'H', 'SARCASTIC',   'चल, मान लिया। तू नूब नहीं है!'),

    # I: Player Idle (81-90)
    (81, 'H', 'BORED',       'अबे सो गया क्या?'),
    (82, 'H', 'BORED',       'हेलो भोसड़ी के, गेम चल रहा है!'),
    (83, 'H', 'SARCASTIC',   'मुझे स्टैच्यू बना के रखेगा क्या?'),
    (84, 'H', 'BORED',       'भाई, चाय पीने गया है क्या?'),
    (85, 'H', 'SARCASTIC',   'इतना क्या सोच रहा है, शादी करनी है?'),
    (86, 'H', 'BORED',       'ओये, ज़िंदा है या फोन हैंग हो गया?'),
    (87, 'H', 'ANNOYED',     'ए एफ के रहना बंद कर, लोडू!'),
    (88, 'H', 'BORED',       'भाई, मैं बोर हो रहा हूँ!'),
    (89, 'H', 'ANNOYED',     'क्या बकचोदी चल रही है?'),
    (90, 'H', 'BORED',       'चल ना भाई, मेरी शिफ्ट खत्म कर!'),

    # J: Rare and Fourth-Wall (91-100)
    (91,  'H', 'DIRECT',     'मुझे पता है तू स्क्रीन के पीछे हंस रहा है, भोसड़ी के!'),
    (92,  'H', 'DIRECT',     'एक बात बोलूँ? तू थोड़ा चूतिया है!'),
    (93,  'H', 'DIRECT',     'डेवलपर ने मुझे बनाया, लेकिन टॉर्चर तू कर रहा है!'),
    (94,  'H', 'DIRECT',     'भाई, मुझे कंट्रोल करना बंद कर, थेरेपी चाहिए!'),
    (95,  'H', 'DIRECT',     'अगर मैं रियल होता ना, तुझे थप्पड़ मार देता!'),
    (96,  'H', 'DIRECT',     'तू मुझे नहीं खेल रहा, मैं तेरी पेशेंस टेस्ट कर रहा हूँ!'),
    (97,  'H', 'DIRECT',     'तेरा गेमप्ले देख के मेरा प्रोसेसर जल गया!'),
    (98,  'H', 'DIRECT',     'ओये, चीट तो नहीं कर रहा? इतना अच्छा कैसे खेल लिया?'),
    (99,  'H', 'DIRECT',     'मैं गेम का कैरेक्टर हूँ, तेरा नौकर नहीं!'),
    (100, 'H', 'DIRECT',     'सुन भोसड़ी के, अगली बार जीत के दिखा। मैं वेट कर रहा हूँ!'),
]

# Subtle futuristic robot-speaker DSP chain:
# - Clean vocal band (highpass 125Hz, slight crisp boost at 2.8kHz, gentle lowpass 7.5kHz)
# - Ultra-mild metallic speaker resonance (short 7ms/13ms slapback at low mix, zero mud)
# - Smooth dynamic leveling so quiet/loud lines sit evenly over ducked music
ROBOT_FILTER = (
    'highpass=f=125,'
    'lowpass=f=7600,'
    'equalizer=f=2800:t=q:w=1.4:g=3.2,'
    'aecho=0.88:0.42:7|13:0.16|0.09,'
    'acompressor=threshold=-18dB:ratio=3.2:attack=5:release=60:makeup=3dB,'
    'alimiter=limit=0.92'
)


async def synth_one(sem, tmp_dir, item):
    idx, vcode, tone, script = item
    final_path = OUT_DIR / f'd{idx:03d}.mp3'
    if final_path.exists() and final_path.stat().st_size > 1200:
        return (idx, final_path.stat().st_size, 'CACHED')
    voice = 'hi-IN-MadhurNeural' if vcode == 'H' else 'en-IN-PrabhatNeural'
    rate, pitch = TONE_PROSODY[tone]
    raw_path = tmp_dir / f'raw_{idx:03d}.mp3'

    async with sem:
        last_err = None
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(script, voice, rate=rate, pitch=pitch)
                await comm.save(str(raw_path))
                break
            except Exception as exc:
                last_err = exc
                await asyncio.sleep(0.8 * (attempt + 1))
        else:
            raise RuntimeError(f'Line {idx} failed TTS: {last_err}')

    proc = subprocess.run(
        [
            'ffmpeg', '-y', '-hide_banner', '-loglevel', 'error',
            '-i', str(raw_path),
            '-af', ROBOT_FILTER,
            '-ac', '1',
            '-ar', '24000',
            '-codec:a', 'libmp3lame',
            '-b:a', '24k',
            str(final_path),
        ],
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0 or not final_path.exists() or final_path.stat().st_size < 500:
        raise RuntimeError(f'Line {idx} ffmpeg failed: {proc.stderr}')
    raw_path.unlink(missing_ok=True)
    return (idx, final_path.stat().st_size, 'OK')


async def main():
    sem = asyncio.Semaphore(5)
    with tempfile.TemporaryDirectory() as td:
        tmp_dir = pathlib.Path(td)
        results = await asyncio.gather(*[synth_one(sem, tmp_dir, item) for item in SCRIPTS])
    total = sum(r[1] for r in results)
    ok_n = sum(1 for r in results if r[2] == 'OK')
    cached_n = sum(1 for r in results if r[2] == 'CACHED')
    print(f'VOICE_GEN_DONE: total={len(results)} ok={ok_n} cached={cached_n} bytes={total} ({total/1024/1024:.2f} MB)')


if __name__ == '__main__':
    asyncio.run(main())
