# GRAVITY SHIFT — Voice Replacement Research & Comparison Report (Phases 1–3)

> [!IMPORTANT]
> **Approval Gate Active:** No existing game code, audio files, or dialogue banks have been modified. Review the voice candidates below and the two 220-line catalogues ([hindi_dialogue_catalogue.md](file:///C:/Users/91809/.gemini/antigravity/brain/dc6c5a46-4ff4-4d90-b511-ca48fc7ef1a5/hindi_dialogue_catalogue.md) and [marathi_dialogue_catalogue.md](file:///C:/Users/91809/.gemini/antigravity/brain/dc6c5a46-4ff4-4d90-b511-ca48fc7ef1a5/marathi_dialogue_catalogue.md)), then tell me your preferred voice path and which dialogue IDs to approve.

---

## Why the Current Voices Sound Flat (Technical Root Cause)

Your current build uses `edge-tts 7.4.2` with `hi-IN-MadhurNeural` (Hindi) and `mr-IN-ManoharNeural` (Marathi). Querying `edge-tts --list-voices` directly shows the exact bottleneck:

| Voice ID | Gender | Supported Styles |
|---|---|---|
| `hi-IN-MadhurNeural` | Male | `General` (`Friendly, Positive`) **only** |
| `mr-IN-ManoharNeural` | Male | `General` (`Friendly, Positive`) **only** |
| `en-IN-PrabhatNeural` | Male | `General` (`Friendly, Positive`) **only** |

There are **no other Indian male voices** and **no emotional style tags** (`angry`, `sad`, `whispering`, `shouting`, `laughing`) available through `edge-tts`. That is why pitch/speed/DSP tweaks cannot make the character sound like a real college friend shouting, laughing, or sounding exhausted.

### Local Hardware Reality Check
Inspected on this PC:
- **OS / CPU / RAM:** Windows, 4 CPU cores, **8 GB RAM** (`7.77 GB` usable)
- **GPU:** **Intel(R) UHD Graphics** (`1024 MB` shared VRAM — **no dedicated NVIDIA CUDA GPU**)
- **Free Disk:** `97.7 GB` (`torch 2.15.0` CPU, `edge-tts 7.4.2`)

**Practical implication:** Heavy open-weight GPU models (`Svara-TTS v1`, `Indic Parler-TTS`, `IndicF5`, `Veena`, `Chatterbox`) **should be batch-generated on a free Google Colab T4 GPU (16 GB VRAM)** or tested on their **official Hugging Face Spaces** — then exported once as compact offline `.mp3`/`.ogg` clips bundled into the game (₹0 cost, zero runtime GPU/internet needed). Only lightweight CPU models (`bol-tts-marathi-onnx` / `Kokoro-82M-ONNX` / `Piper`) can run locally on this laptop.

> [!CAUTION]
> **Profanity / ToS Reality Check:** Most commercial cloud APIs (**Sarvam AI**, **ElevenLabs**, **Google Cloud**, **Azure**, **Cartesia**) explicitly restrict *abusive, obscene, or severe profanity* in their Terms of Service / Acceptable Use Policies and can reject prompts or suspend accounts. **Open-weight self-hosted models (Apache 2.0 / MIT)** and **real human voice recording** do **not** run cloud moderation filters on your creative game script. (Google Play Store still requires a **Mature / 18+** content-rating declaration if profanity ships in the APK.)

---

## Quick Side-by-Side Matrix (14 Legitimate Candidates)

| # | Candidate | Type | Hindi | Marathi | Emotion Control | Free Tier / Cost | Commercial Use | Unfiltered Slang/Gaali Safety |
|---|---|---|---|---|---|---|---|---|
| 1 | **Svara-TTS v1** (Kenpath) | Open-weight (HF) | Strong | **Strong** | **Best tags** (`<anger>`, `<giggle>`, `<whispering>`, `<surprised>`, `<sad>`, `<happy>`) | Free (Colab T4 / HF Space) | **Yes (Apache 2.0)** | Self-hosted — **no cloud filter** |
| 2 | **Indic Parler-TTS** (AI4Bharat) | Open-weight (HF) | Strong | Strong | **Prompt-driven** (pitch, pace, mood, acoustic style) | Free (Colab T4 / HF Space) | **Yes (Apache 2.0)**\* | Self-hosted — **no cloud filter** |
| 3 | **IndicF5** (AI4Bharat) | Open-weight (HF) | **Near-human** | **Near-human** | **Mirrors reference clip** (laughter, anger, exhaustion!) | Free (Colab T4 / HF Space) | **Yes (MIT)** | Self-hosted — **no cloud filter** |
| 4 | **Human Voice (Self / Friend + DSP)** | Real Recording | **10/10** | **10/10** | **10/10 genuine acting & laughs** | Free (phone/mic + Audacity) | **Yes (100% yours)** | **100% authentic** |
| 5 | **bol-tts-marathi** (Kokoro-82M) | Open-weight ONNX | No (Marathi only) | Good (`mm_vivek`) | Low-Medium (natural cadence, no emotion tags) | Free (runs on CPU!) | **Yes (Apache 2.0)** | Self-hosted — **no cloud filter** |
| 6 | **Kokoro-82M** (hexgrad) | Open-weight ONNX | Good (`hm_omega`, `hm_psi`) | No (pair w/ #5) | Low-Medium (no emotion tags) | Free (92 MB q8 CPU!) | **Yes (Apache 2.0)** | Self-hosted — **no cloud filter** |
| 7 | **Veena** (Maya Research) | Open-weight (HF) | **Very Good Hinglish** | No (check `maya2-native`) | Good conversational cadence | Free (Colab T4) | **Yes (Apache 2.0)** | Self-hosted — **no cloud filter** |
| 8 | **Chatterbox Multilingual** (+ Indic LoRA) | Open-weight (HF) | Strong | LoRA adapter only | **Strong** (`exaggeration` slider + cloning) | Free (Colab T4) | **Yes (MIT)** | Self-hosted — **no cloud filter** |
| 9 | **Sarvam AI (Bulbul v3 / v4 Flash)** | Cloud API | **Excellent Hinglish** | **Excellent** | Strong LLM-inferred prosody + `temperature` | ₹100 non-expiring (~33k–50k chars) | **Yes** (credits grant rights) | **Restricted** (AUP bans severe profanity) |
| 10 | **Google Chirp 3 HD / Gemini TTS** | Cloud API | Very Good | Good–Very Good | **Strong** in Gemini TTS prompts | 1M chars/mo free (Cloud) / AI Studio tier | **Yes** (audio rights owned) | **Restricted** (safety filters) |
| 11 | **Azure AI Speech (F0)** | Cloud API | Good | Good | Voice-dependent (`express-as` limited on Indic) | 500k chars/mo free | **Yes** | **Restricted** (Microsoft policy) |
| 12 | **ElevenLabs (Multilingual / v3)** | Cloud API | Very Good | Good–Very Good | **Very Strong** | 10k chars/mo free | **No on Free** ($6+/mo Starter) | **Restricted** (moderation) |
| 13 | **Cartesia Sonic** | Cloud API | Very Good | Good | Good (code-switching optimized) | 20k credits/mo free | **No on Free** ($5+/mo Pro) | **Restricted** |
| 14 | **Fish Audio** | Cloud API | Good | Community-dependent | Good | Trial/free credits | **No on Free** (paid plan req.) | **Restricted** |

*Plus two items evaluated and **rejected** for commercial shipping:*
- **`facebook/mms-tts-mar` / `hin` (Meta MMS-TTS):** **CC-BY-NC-4.0** (Non-Commercial only — cannot legally ship in a monetized/Play Store game).
- **Piper TTS (`rhasspy/piper-voices`):** Core engine is MIT, but individual Indic voices often inherit non-commercial dataset restrictions (`IndicTTS`) and sound flat/robotic without emotional control.
- **AI4Bharat Rasa Dataset (`ai4bharat/Rasa`):** **CC-BY-4.0** (gated on HF) — an expressive **dataset** (6 Ekman emotions across Hindi & Marathi), *not* a plug-and-play TTS model, useful as legal **reference emotion clips** to prompt **IndicF5**!

*\*Note on Indic Parler-TTS:* Model weights are **Apache 2.0**, though commercial users should check training-dataset attribution notes on the model card before Play Store launch.

---

## Detailed 9-Field Candidate Profiles

### 1. Svara-TTS v1 (`kenpath/svara-tts-v1`) — **Top Overall AI Pick for Both Languages**
1. **Model/Platform:** Svara-TTS v1 by Kenpath Technologies (Llama-derived + SNAC 24 kHz codec).
2. **Demo / Sample:** Official live Space — [huggingface.co/spaces/kenpath/svara-tts](https://huggingface.co/spaces/kenpath/svara-tts) (Model card: [huggingface.co/kenpath/svara-tts-v1](https://huggingface.co/kenpath/svara-tts-v1)).
3. **Hindi Support:** Yes — native Hindi Male speaker + Indian English.
4. **Marathi Support:** Yes — native Marathi Male speaker (19+ Indic languages total).
5. **Naturalness & Pronunciation:** Very strong regional cadence and natural Indic phonetics; works best with Devanagari script for Hindi/Marathi words and Roman for English words (test exact slang words in the Space!).
6. **Emotional Expression:** **Best open-source tag control for Indic languages** — supports inline tags including `<happy>`, `<sad>`, `<anger>`, `<giggle>`, `<whispering>`, `<surprised>`.
7. **Free Usage Limits:** Unlimited self-hosted (runs on free **Google Colab T4**); public HF Space has ZeroGPU queue limits.
8. **Commercial-Use Licensing:** **Apache 2.0** — commercial use allowed with copyright/license notice.
9. **Integration Requirements:** Batch-generate MP3/OGG offline via Python/Colab notebook (needs GPU VRAM; GGUF/4-bit/FP8 ports exist). Zero runtime change to the game's `VoiceManager.js`.

### 2. AI4Bharat IndicF5 (`ai4bharat/IndicF5`) — **Best If You Record 6 Short Reference Clips**
1. **Model/Platform:** IndicF5 by AI4Bharat (IIT Madras, F5-TTS architecture trained on 1,400+ hours).
2. **Demo / Sample:** Official live Space — [huggingface.co/spaces/ai4bharat/IndicF5](https://huggingface.co/spaces/ai4bharat/IndicF5) (Model card: [huggingface.co/ai4bharat/IndicF5](https://huggingface.co/ai4bharat/IndicF5)).
3. **Hindi Support:** Yes (native polyglot across 11 Indian languages).
4. **Marathi Support:** Yes (native Marathi support).
5. **Naturalness & Pronunciation:** Near-human timbre and natural breathing/pauses because it copies a real reference clip's energy and accent.
6. **Emotional Expression:** **Driven by your reference audio!** Supply 5–10 second clips (e.g., *angry*, *sarcastic*, *laughing*, *whispering*, *exhausted*, *excited*) recorded by **you or a consenting friend** (or licensed CC-BY-4.0 `ai4bharat/Rasa` clips) and it mirrors that exact mood across all 200+ lines.
7. **Free Usage Limits:** Unlimited self-hosted on free Colab T4; gated repo requires free Hugging Face login + token (`HF_TOKEN`).
8. **Commercial-Use Licensing:** **MIT License** (for model weights; ensure you have consent/license for whichever reference audio clip you feed in!).
9. **Integration Requirements:** Batch script on Colab T4 generating static MP3s for the game.

### 3. AI4Bharat Indic Parler-TTS (`ai4bharat/indic-parler-tts`)
1. **Model/Platform:** Indic Parler-TTS by AI4Bharat.
2. **Demo / Sample:** Official live Space — [huggingface.co/spaces/ai4bharat/indic-parler-tts](https://huggingface.co/spaces/ai4bharat/indic-parler-tts) (Model card: [huggingface.co/ai4bharat/indic-parler-tts](https://huggingface.co/ai4bharat/indic-parler-tts)).
3. **Hindi Support:** Yes (20+ Indic languages + English).
4. **Marathi Support:** Yes (native Marathi).
5. **Naturalness & Pronunciation:** Good–very good, though slang/code-mixing consistency needs auditioning per prompt.
6. **Emotional Expression:** **Text-prompt controlled** (e.g., *"A young Indian male speaker talking rapidly in an annoyed, sarcastic tone, close-mic studio quality, clear speech."*).
7. **Free Usage Limits:** Unlimited on free Colab T4; gated repo requires free HF login + token.
8. **Commercial-Use Licensing:** **Apache 2.0** (review underlying dataset attribution notes on the model card for commercial releases).
9. **Integration Requirements:** Batch script on Colab T4 → offline MP3s.

### 4. Real Human Voice (You or a College Friend + Light Helmet/Com-Link DSP)
1. **Model/Platform:** Direct recording via phone mic in a quiet room (bedsheet/closet acoustics) + free **Audacity** + existing `ffmpeg` helmet DSP.
2. **Demo / Sample:** Record 5 test lines (below) on your phone voice memo — you instantly hear Mumbai/Thane authenticity no AI can fake yet.
3. **Hindi Support:** **10/10** (genuine Hinglish code-switching).
4. **Marathi Support:** **10/10** (genuine Mumbai/Thane Marathi accent, tone, and shivya).
5. **Naturalness & Pronunciation:** Unbeatable.
6. **Emotional Expression:** Genuine laughter, voice cracks, deadpan pauses, real shouting, tired sighs.
7. **Free Usage Limits:** 100% free (1–2 hours total to record 200 short 2-second punchlines per language!).
8. **Commercial-Use Licensing:** **100% yours** (with written/verbal permission if a friend voices it).
9. **Integration Requirements:** Drop WAV/MP3 files into a script that slices, normalizes loudness, adds subtle optional speaker warmth/DSP, and exports MP3s. **Hybrid superpower:** record just **6–8 mood reference clips** and use **IndicF5** to synthesize the remaining hundreds of lines in that exact real voice!

### 5. `bol-tts-marathi` (`shreyask/bol-tts-marathi`) — **Best CPU-Only Marathi Backup**
1. **Model/Platform:** Kokoro-82M fine-tune for Marathi & Minglish (male voice `mm_vivek` adapted from AI4Bharat Rasa).
2. **Demo / Sample:** [huggingface.co/spaces/shreyask/bol-tts-marathi](https://huggingface.co/spaces/shreyask/bol-tts-marathi) (ONNX repo: `shreyask/bol-tts-marathi-onnx`, `~283–325 MB`).
3. **Hindi Support:** No (Marathi only; pair with Kokoro-82M #6 for Hindi).
4. **Marathi Support:** Yes — explicitly trained on Marathi + Minglish code-switching.
5. **Naturalness & Pronunciation:** Crisp and natural for an 82M model, far lighter than 3B Speech-LLMs.
6. **Emotional Expression:** Limited — no inline emotion tags or shouting/whispering controls.
7. **Free Usage Limits:** Unlimited, runs locally on **CPU** (even on this 8 GB RAM laptop!).
8. **Commercial-Use Licensing:** **Apache 2.0**.
9. **Integration Requirements:** Download ONNX model (`~283 MB`) locally and batch-export MP3s.

### 6. Kokoro-82M (`hexgrad/Kokoro-82M`) — **Best CPU-Only Hindi Backup**
1. **Model/Platform:** Compact 82M StyleTTS2-based neural TTS (`onnx-community/Kokoro-82M-v1.0-ONNX`, quantized `92.4 MB`).
2. **Demo / Sample:** [huggingface.co/hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Hindi male voices: `hm_omega`, `hm_psi`).
3. **Hindi Support:** Yes (Devanagari recommended).
4. **Marathi Support:** No (pair with `bol-tts-marathi` #5).
5. **Naturalness & Pronunciation:** Clean cadence for its size; struggles slightly on Romanized slang without Devanagari/phoneme prep.
6. **Emotional Expression:** Low — steady tone, no dynamic tags.
7. **Free Usage Limits:** Unlimited, runs locally on **CPU**.
8. **Commercial-Use Licensing:** **Apache 2.0**.
9. **Integration Requirements:** Python `kokoro` / `onnxruntime` CPU batch script.

### 7. Veena (`maya-research/Veena`)
1. **Model/Platform:** 3B Llama-based Indian TTS by Maya Research (`24 kHz` SNAC).
2. **Demo / Sample:** [huggingface.co/maya-research/Veena](https://huggingface.co/maya-research/Veena) (male speakers: *agastya*, *vinaya*).
3. **Hindi Support:** **Very strong Hindi/English/Hinglish**.
4. **Marathi Support:** Not primary in base Veena (verify their newer `maya2-native` if pairing).
5. **Naturalness & Pronunciation:** High natural conversational rhythm on Hinglish.
6. **Emotional Expression:** Good contextual prosody; fewer explicit tags than Svara-TTS.
7. **Free Usage Limits:** Free self-hosted on GPU (Colab T4 / GGUF quantizations).
8. **Commercial-Use Licensing:** **Apache 2.0**.
9. **Integration Requirements:** Colab T4 batch export; pair with another Marathi model if needed.

### 8. Chatterbox Multilingual (+ Community `Chatterbox Indic LoRA`)
1. **Model/Platform:** Resemble AI open-source multilingual TTS + community Indic LoRA adapter.
2. **Demo / Sample:** Search Resemble AI Chatterbox Space on Hugging Face.
3. **Hindi Support:** Yes (native in 23-language base model).
4. **Marathi Support:** Only via community Indic LoRA fine-tune (verify quality before committing!).
5. **Naturalness & Pronunciation:** Very expressive for Hindi; Marathi adapter quality varies vs Svara/IndicF5.
6. **Emotional Expression:** **Strong** (`exaggeration` control slider + zero-shot voice cloning).
7. **Free Usage Limits:** Free self-hosted on GPU (Colab T4).
8. **Commercial-Use Licensing:** **MIT License** (verify LoRA adapter card separately).
9. **Integration Requirements:** Colab T4 batch script.

### 9. Sarvam AI (`Bulbul v3` / `Bulbul v4 Flash`)
1. **Model/Platform:** Sarvam AI Indian speech platform ([sarvam.ai](https://www.sarvam.ai/)).
2. **Demo / Sample:** Sarvam AI web studio / dashboard TTS tester (speakers include `shubh`, `aditya`, `rahul`, `rohan`).
3. **Hindi Support:** **Best-in-class commercial Hinglish** code-switching.
4. **Marathi Support:** **Best-in-class commercial Marathi** phonetics.
5. **Naturalness & Pronunciation:** Studio-grade, natural schwa deletion and regional accents.
6. **Emotional Expression:** LLM-inferred tone/pauses + `pace` (`0.5–2.0`) and `temperature` (`0.01–1.0`).
7. **Free Usage Limits:** **₹100 non-expiring free signup credits** (Bulbul v3: `₹3/1k chars`, v4 Flash: `₹2/1k chars` → **33k–50k chars** = easily covers 400+ short lines!).
8. **Commercial-Use Licensing:** **Yes** — consuming signup or paid credits grants commercial production rights.
9. **Integration Requirements:** Simple Python API (`sarvamai`) with your key. **Major caveat:** Sarvam's Terms of Service **prohibit severe profanity/abusive material** — only pick Sarvam for *clean/mild-slang* lines!

### 10. Google Cloud Chirp 3 HD / Gemini TTS
1. **Model/Platform:** Google Cloud Text-to-Speech ([cloud.google.com/text-to-speech](https://cloud.google.com/text-to-speech)) & Gemini TTS in AI Studio.
2. **Demo / Sample:** Official Google Cloud / AI Studio audio console.
3. **Hindi Support:** Very good (`hi-IN` Chirp 3 HD e.g. `Charon`, plus Gemini TTS personas).
4. **Marathi Support:** Good–Very good (`mr-IN` Chirp 3 HD e.g. `Achird`, `Algenib`).
5. **Naturalness & Pronunciation:** High clarity; leans slightly polished/broadcast rather than rowdy college friend.
6. **Emotional Expression:** **Strong in Gemini TTS** via natural-language acting prompts.
7. **Free Usage Limits:** Cloud Chirp 3 HD up to `1M chars/mo` free tier (`$300` new-account trial); AI Studio has developer free limits.
8. **Commercial-Use Licensing:** **Yes** — you own rights to generated audio output.
9. **Integration Requirements:** Cloud billing account + API key; **caveat:** strict safety filters block profanity.

### 11. Azure AI Speech (F0 Free Tier)
1. **Model/Platform:** Microsoft Azure AI Speech (upgraded API beyond `edge-tts`).
2. **Demo / Sample:** Azure Speech Studio Voice Gallery.
3. **Hindi / Marathi Support:** Same underlying neural base family (`hi-IN-MadhurNeural`, `mr-IN-ManoharNeural`) unless using HD/multilingual voices.
4. **Naturalness & Emotion:** Slightly cleaner SSML control (`<prosody>`, `<break>`), **but** `mstts:express-as` styles are **limited/unavailable** on most Indic male voices compared to US English.
5. **Free Usage Limits:** `500,000 chars/mo` free (F0 tier, 20 TPS limit).
6. **Commercial-Use Licensing:** **Yes**.
7. **Verdict:** **Skip unless testing newer multilingual HD voices** — won't solve the "same robotic Madhur/Manohar voice" complaint.

### 12–14. ElevenLabs / Cartesia Sonic / Fish Audio
- **ElevenLabs** ([elevenlabs.io](https://elevenlabs.io/)): Strongest global polish & emotion, **10,000 credits/mo free**, **NO commercial license on Free** (`$6/mo` Starter minimum, generate *while subscribed*). Safety moderation applies.
- **Cartesia Sonic** ([cartesia.ai](https://cartesia.ai/)): Excellent low-latency Indic code-switching, **20,000 credits/mo free**, **NO commercial license on Free** (`$5/mo` Pro minimum).
- **Fish Audio** ([fish.audio](https://fish.audio/)): Community voices for Hindi/Marathi, free trial credits, **NO commercial license on Free** (paid plan required). Check individual voice rights to avoid unauthorized celebrity clones!

---

## Phase 2: Identical A/B Audition Script Pack

Because this PC has **no NVIDIA GPU** and no external cloud API keys are authorized (and you explicitly forbade pitch/speed tweaks of the existing `edge-tts` voices), **I did not fake "upgraded" clips locally with `edge-tts`.** Instead, paste these **exact 5 Hindi + 5 Marathi test lines** directly into the official free demos below to compare apples-to-apples by ear in 2 minutes:

- **Demo 1 (Top Pick):** [Svara-TTS Space](https://huggingface.co/spaces/kenpath/svara-tts) *(supports inline tags shown in brackets)*
- **Demo 2:** [Indic Parler-TTS Space](https://huggingface.co/spaces/ai4bharat/indic-parler-tts) *(use description prompts below)*
- **Demo 3:** [IndicF5 Space](https://huggingface.co/spaces/ai4bharat/IndicF5) *(record 1 quick 6-sec angry/sarcastic phone clip as reference!)*
- **Demo 4 (Marathi CPU option):** [bol-tts-marathi Space](https://huggingface.co/spaces/shreyask/bol-tts-marathi) *(select `mm_vivek`)*
- **Demo 5 (Clean-text comparison only):** [Sarvam AI](https://www.sarvam.ai/) *(skip line 1 if testing clean ToS compliance)*

### Identical Test Set — Hindi (Mumbai Hinglish)
1. **Angry / Shouting** (`Parler prompt: "Young Indian male shouting frustrated, energetic, close-mic"`):
   - `<anger> अरे देख के तो चल यार! कंट्रोल तेरे हाथ में है और हर बार गिरता मैं हूँ!`
2. **Sarcastic / Deadpan** (`Parler prompt: "Young Indian male speaking casually with dry sarcasm and slight pause"`):
   - `वाह, क्या प्लैनिंग थी भाई। अगली बार मैप भेज देना मुझे भी, ताकि मैं पहले से आँखें बंद कर लूँ।`
3. **Whispering / Fourth-Wall** (`Parler prompt: "Young Indian male whispering conspiratorially, quiet, close mic"`):
   - `<whispering> सुन... सच बता, डेवलपर ने तेरे से पैसे लिए हैं क्या मुझे बार-बार मारने के?`
4. **Laughing / Excited** (`Parler prompt: "Young Indian male excited and laughing with relief"`):
   - `<giggle> अरे बच गया! <happy> ओए, तेरी किस्मत तुझसे ज़्यादा काम कर रही है आज!`
5. **Emotionally Exhausted** (`Parler prompt: "Young Indian male sighing, tired and emotionally drained"`):
   - `<sad> यार, मैं गेम के अंदर हूँ पर थकान असली वाली लग रही है। एक बार तो चेकपॉइंट पार कर दे...`

### Identical Test Set — Marathi (Mumbai/Thane Marnglish)
1. **Angry / Shouting:**
   - `<anger> अरे नीट बघून तर चाल! बटन तुझ्या हातात आहे आणि खाली मी आपटतोय!`
2. **Sarcastic / Deadpan:**
   - `वा, काय जबरदस्त प्लॅनिंग होतं! पुढच्या वेळी आधी सांग, म्हणजे मी आधीच श्वास धरून ठेवतो.`
3. **Whispering / Fourth-Wall:**
   - `<whispering> ऐक ना... खरं सांग, डेव्हलपरने तुला टार्गेट दिलंय का मला दर मिनिटाला पाडायचं?`
4. **Laughing / Excited:**
   - `<giggle> अरे वाचलो रे! <happy> देवाची कृपा, आज तुझं डोकं बरोबर वेळेत चाललं!`
5. **Emotionally Exhausted:**
   - `<sad> भाऊ, गेममध्ये अडकलोय पण थकवा खरा येतोय. एकदा तरी हा लेव्हल शांतपणे क्लिअर कर ना...`

---

## Recommended Next Step (Choose 1 Path)

1. **Path A — Best Zero-Cost AI (Recommended):** Audition **Svara-TTS v1** (Apache 2.0) on its HF Space. If you like it, I'll write a **1-click Google Colab T4 notebook** that generates *only your approved Hindi + Marathi lines* in Devanagari/mixed script with native `<anger>/<giggle>/<whispering>/<happy>/<sad>` tags, applies subtle speaker polish, and drops clean MP3s into the game.
2. **Path B — Ultimate Authenticity (Zero AI Limitations):** Record **6–8 short voice clips yourself** (or with a college friend) for **IndicF5** zero-shot cloning — **OR** record all approved lines directly on your phone mic (1–2 hours total). Unmatched Mumbai/Thane slang, laughs, and gaalis.
3. **Path C — Hybrid Fallback (Zero GPU/Colab):** Run **`Kokoro-82M`** (`hm_omega` Hindi) + **`bol-tts-marathi`** (`mm_vivek` Marathi) locally on CPU (Apache 2.0, zero emotion tags).
4. **Path D — Clean Commercial API:** **Sarvam AI** (using ₹100 free non-expiring credits) — **only** if you select non-profane lines that fit Sarvam's Terms of Service.
