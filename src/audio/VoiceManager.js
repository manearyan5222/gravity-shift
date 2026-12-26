/**
 * Real Voice Playback + Ultra-Light Warm Speaker Engine (Svara-TTS v1 ready).
 *
 * - Reads assets/voice/svara/manifest.json lazily once so missing Svara MP3s NEVER spam 404 console errors.
 * - When a Svara-TTS clip is installed in the manifest, plays it offline with LRU buffer caching (max 18),
 *   smooth music ducking, crisp micro-chirp, caption sync, and strict anti-overlap priority control.
 * - If a clip is not yet installed (e.g. before running the Colab T4 notebook), falls back cleanly to
 *   browser Web Speech API (hi-IN / mr-IN) with per-emotion rate & pitch shaping across all 12 emotions.
 */
export class VoiceManager {
    constructor(audioManager) {
        this.audio = audioManager;
        this.voiceGain = null;

        // Default Character Voice volume is 0% (users opt in manually in Settings).
        // One-time migration clears prior 0.85 default without overwriting future manual choices.
        try {
            if (!localStorage.getItem('gs_voice_default_zero_v1')) {
                localStorage.setItem('gs_voice_vol', '0');
                localStorage.setItem('gs_voice_default_zero_v1', '1');
            }
        } catch {
            // Ignore
        }
        this.volume = this._loadNumber('gs_voice_vol', 0.0);
        this.muted = this._loadBool('gs_voice_mute', false);

        this.bufferCache = new Map();
        this.maxCache = 18;
        this.currentSource = null;
        this.currentPriority = 0;
        this.isSpeaking = false;
        this.lastSpeakEndMs = 0;
        this.lastAnyVoiceMs = 0;
        this.lastJumpMs = 0;
        this.lastShiftMs = 0;
        this.lastCheckpointMs = 0;
        this.lastRespawnMs = 0;
        this.lastVictoryMs = 0;
        this.playCount = 0;
        this.lastPlayedTag = null;
        this.onCaption = null;
        this._speakSeq = 0;
        this._duckTimer = null;

        this._manifestPromise = null;
        this._installedIds = null; // Set of installed clip IDs (e.g. 'HI-001', 'MR-001')
    }

    _loadNumber(key, fallback) {
        try {
            const v = parseFloat(localStorage.getItem(key));
            return Number.isNaN(v) ? fallback : Math.max(0, Math.min(1, v));
        } catch {
            return fallback;
        }
    }

    _loadBool(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw === null ? fallback : raw === '1' || raw === 'true';
        } catch {
            return fallback;
        }
    }

    _save(key, val) {
        try {
            localStorage.setItem(key, String(val));
        } catch {
            // Ignore
        }
    }

    async _ensureManifest() {
        if (this._installedIds) return this._installedIds;
        if (!this._manifestPromise) {
            this._manifestPromise = fetch('./assets/voice/svara/manifest.json', { cache: 'no-cache' })
                .then((r) => (r.ok ? r.json() : null))
                .then((data) => {
                    const ids = new Set();
                    if (data && Array.isArray(data.hi)) for (const id of data.hi) ids.add(String(id));
                    if (data && Array.isArray(data.mr)) for (const id of data.mr) ids.add(String(id));
                    this._installedIds = ids;
                    return ids;
                })
                .catch(() => {
                    this._installedIds = new Set();
                    return this._installedIds;
                });
        }
        return this._manifestPromise;
    }

    hasInstalledVoicePack() {
        return Boolean(this._installedIds && this._installedIds.size > 0);
    }

    attachContext(ctx, destination = null) {
        if (!ctx || this.voiceGain) return;
        this.voiceGain = ctx.createGain();
        this.voiceGain.gain.value = this._effectiveGain();
        this.voiceGain.connect(destination || ctx.destination);
    }

    _effectiveGain() {
        return this.muted ? 0 : Math.min(1.35, this.volume * 1.15);
    }

    setVolume(val) {
        this.volume = Math.max(0, Math.min(1, val));
        this._save('gs_voice_vol', this.volume);
        if (this.voiceGain && this.audio.ctx) {
            this.voiceGain.gain.setTargetAtTime(this._effectiveGain(), this.audio.ctx.currentTime, 0.04);
        }
    }

    setMuted(muted) {
        this.muted = Boolean(muted);
        this._save('gs_voice_mute', this.muted ? '1' : '0');
        if (this.muted) this.stopCurrent();
        if (this.voiceGain && this.audio.ctx) {
            this.voiceGain.gain.setTargetAtTime(this._effectiveGain(), this.audio.ctx.currentTime, 0.04);
        }
    }

    stopCurrent() {
        this._speakSeq += 1;
        if (this.currentSource) {
            try {
                this.currentSource.onended = null;
                this.currentSource.stop();
            } catch {
                // Ignore
            }
            this.currentSource = null;
        }
        try {
            window.speechSynthesis?.cancel();
        } catch {
            // Ignore
        }
        if (this._duckTimer) {
            clearTimeout(this._duckTimer);
            this._duckTimer = null;
        }
        this.isSpeaking = false;
        this.currentPriority = 0;
        this.audio.setDucking?.(false);
    }

    _cacheSet(url, buf) {
        if (this.bufferCache.has(url)) this.bufferCache.delete(url);
        this.bufferCache.set(url, buf);
        while (this.bufferCache.size > this.maxCache) {
            const oldestKey = this.bufferCache.keys().next().value;
            this.bufferCache.delete(oldestKey);
        }
    }

    async _loadBuffer(url) {
        if (this.bufferCache.has(url)) {
            const cached = this.bufferCache.get(url);
            this._cacheSet(url, cached);
            return cached;
        }
        const ctx = this.audio.ctx;
        if (!ctx) return null;
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const arr = await resp.arrayBuffer();
        const buf = await ctx.decodeAudioData(arr);
        this._cacheSet(url, buf);
        return buf;
    }

    preload(urls = []) {
        if (!this.audio.ctx || this.muted) return;
        this._ensureManifest().then((ids) => {
            if (!ids || ids.size === 0) return;
            for (const u of urls.slice(0, 6)) {
                const m = String(u).match(/(HI|MR)-\d{3}/);
                if (m && ids.has(m[0]) && !this.bufferCache.has(u)) {
                    this._loadBuffer(u).catch(() => {});
                }
            }
        });
    }

    async playDialogueLine(lineObj, priority = 2, opts = {}) {
        if (!lineObj) return false;
        if (this.muted || this.volume <= 0.01) return false;
        if (this.isSpeaking) return false;

        const onPlayed = typeof opts.onPlayed === 'function' ? opts.onPlayed : null;
        const lang = opts.language || 'hindi';
        const isMarathi = lang === 'marathi' || lang === 'marnglish';

        const seq = ++this._speakSeq;
        this.isSpeaking = true;
        this.currentPriority = priority;
        this.lastAnyVoiceMs = performance.now();
        this.lastPlayedTag = lineObj.category;
        this.playCount += 1;

        if (this.onCaption) {
            this.onCaption(lineObj.text, lineObj.tone, 3.0);
        }

        const ctx = this.audio.ctx;
        if (ctx && ctx.state === 'running' && lineObj.file) {
            const installed = await this._ensureManifest();
            const hasClip = installed.has(lineObj.id);
            if (seq !== this._speakSeq || this.muted || this.audio.isSuspended || this.audio.isShutdown) {
                if (seq === this._speakSeq) {
                    this.isSpeaking = false;
                    this.currentPriority = 0;
                }
                return false;
            }
            if (hasClip) {
                this.attachContext(ctx);
                try {
                    const buf = await this._loadBuffer(lineObj.file);
                    if (seq !== this._speakSeq || this.muted || this.audio.isSuspended || this.audio.isShutdown) {
                        if (seq === this._speakSeq) {
                            this.isSpeaking = false;
                            this.currentPriority = 0;
                        }
                        return false;
                    }
                    if (buf && this.voiceGain) {
                        this.audio.setDucking?.(true);
                        this.audio.playVoiceActivate?.();

                        const src = ctx.createBufferSource();
                        src.buffer = buf;
                        src.connect(this.voiceGain);
                        this.currentSource = src;

                        if (this.onCaption) {
                            this.onCaption(lineObj.text, lineObj.tone, Math.max(2.2, buf.duration + 0.55));
                        }

                        src.onended = () => {
                            if (seq !== this._speakSeq) return;
                            this.currentSource = null;
                            this.isSpeaking = false;
                            this.currentPriority = 0;
                            this.lastSpeakEndMs = performance.now();
                            this.audio.setDucking?.(false);
                        };

                        this._duckTimer = setTimeout(() => {
                            if (seq === this._speakSeq && this.isSpeaking) {
                                this.currentSource = null;
                                this.isSpeaking = false;
                                this.currentPriority = 0;
                                this.lastSpeakEndMs = performance.now();
                                this.audio.setDucking?.(false);
                            }
                        }, Math.ceil((buf.duration + 0.9) * 1000));

                        src.start(ctx.currentTime + 0.03);
                        if (onPlayed) onPlayed(lineObj);
                        return true;
                    }
                } catch {
                    // Fall through to Web Speech fallback
                }
            }
        }

        if (seq === this._speakSeq) {
            return this._speakFallbackTTS(lineObj, seq, isMarathi ? 'marathi' : 'hindi', onPlayed);
        }
        return false;
    }

    _fallbackProsody(tone) {
        switch (tone) {
            case 'SHOUTING': return { rate: 1.18, pitch: 1.12, vol: 1.0 };
            case 'ANGRY': return { rate: 1.12, pitch: 0.96, vol: 1.0 };
            case 'FRUSTRATED': return { rate: 1.08, pitch: 0.98, vol: 0.95 };
            case 'EXCITED': return { rate: 1.14, pitch: 1.10, vol: 1.0 };
            case 'LAUGHING': return { rate: 1.10, pitch: 1.08, vol: 0.95 };
            case 'GENUINELY_IMPRESSED': return { rate: 1.00, pitch: 1.03, vol: 0.95 };
            case 'WHISPERING': return { rate: 0.92, pitch: 0.94, vol: 0.65 };
            case 'DISAPPOINTED': return { rate: 0.93, pitch: 0.92, vol: 0.85 };
            case 'EMOTIONALLY_EXHAUSTED': return { rate: 0.88, pitch: 0.89, vol: 0.80 };
            case 'CONFUSED': return { rate: 1.02, pitch: 1.06, vol: 0.95 };
            case 'CURIOUS': return { rate: 1.00, pitch: 1.04, vol: 0.92 };
            default: return { rate: 1.03, pitch: 1.0, vol: 0.92 };
        }
    }

    _speakFallbackTTS(lineObj, seq, lang = 'hindi', onPlayed = null) {
        try {
            if (!('speechSynthesis' in window)) {
                this.isSpeaking = false;
                this.currentPriority = 0;
                this.audio.setDucking?.(false);
                return false;
            }
            const utt = new SpeechSynthesisUtterance(lineObj.text);
            const voices = window.speechSynthesis.getVoices() || [];
            const inVoice = lang === 'marathi'
                ? (voices.find((v) => /mr[-_]IN/i.test(v.lang)) || voices.find((v) => /hi[-_]IN/i.test(v.lang)) || voices.find((v) => /en[-_]IN/i.test(v.lang)))
                : (voices.find((v) => /hi[-_]IN/i.test(v.lang)) || voices.find((v) => /en[-_]IN/i.test(v.lang)));
            // Strictly require an Indian voice so foreign/robotic OS voices NEVER speak Hinglish/Marathi.
            if (!inVoice) {
                this.isSpeaking = false;
                this.currentPriority = 0;
                this.audio.setDucking?.(false);
                if (onPlayed) onPlayed(lineObj);
                return true;
            }
            utt.voice = inVoice;
            utt.lang = inVoice.lang;
            const p = this._fallbackProsody(lineObj.tone);
            utt.volume = Math.max(0, Math.min(1, this.volume * p.vol));
            utt.rate = p.rate;
            utt.pitch = p.pitch;

            this.audio.setDucking?.(true);
            utt.onend = utt.onerror = () => {
                if (seq !== this._speakSeq) return;
                this.isSpeaking = false;
                this.currentPriority = 0;
                this.lastSpeakEndMs = performance.now();
                this.audio.setDucking?.(false);
            };
            window.speechSynthesis.speak(utt);
            if (onPlayed) onPlayed(lineObj);
            return true;
        } catch {
            this.isSpeaking = false;
            this.currentPriority = 0;
            this.audio.setDucking?.(false);
            return false;
        }
    }

    _playMicroChime(notes = []) {
        const ctx = this.audio.ctx;
        if (!ctx || this.muted || this.volume <= 0.01 || this.isSpeaking) return;
        this.attachContext(ctx);
        if (!this.voiceGain || ctx.state !== 'running') return;
        const baseT = ctx.currentTime + 0.005;
        for (const n of notes) {
            const t0 = baseT + (n.delay || 0);
            const dur = n.dur || 0.14;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(n.from, t0);
            osc.frequency.exponentialRampToValueAtTime(n.to || n.from, t0 + dur * 0.85);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime((n.amp ?? 0.08) * this.volume, t0 + 0.014);
            g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);
            osc.connect(g);
            g.connect(this.voiceGain);
            osc.start(t0);
            osc.stop(t0 + dur + 0.02);
        }
    }

    playJump() {
        const now = performance.now();
        if (now - this.lastJumpMs < 750) return;
        this.lastJumpMs = now;
        this._playMicroChime([{ from: 587.33, to: 880, dur: 0.11, amp: 0.075 }]);
    }

    playGravityShift(directionId = 'UP') {
        const now = performance.now();
        if (now - this.lastShiftMs < 650) return;
        this.lastShiftMs = now;
        const pairs = {
            UP: [440, 880], DOWN: [660, 294], LEFT: [587, 440],
            RIGHT: [440, 659], FORWARD: [392, 784], BACKWARD: [698, 349],
        };
        const [a, b] = pairs[directionId] || pairs.UP;
        this._playMicroChime([{ from: a, to: b, dur: 0.14, amp: 0.07 }]);
    }

    playCheckpoint() {
        const now = performance.now();
        if (now - this.lastCheckpointMs < 1400) return;
        this.lastCheckpointMs = now;
        this._playMicroChime([
            { from: 587.33, to: 587.33, dur: 0.14, amp: 0.08 },
            { from: 880, to: 880, dur: 0.18, delay: 0.08, amp: 0.085 },
        ]);
    }

    playRespawn() {
        const now = performance.now();
        if (now - this.lastRespawnMs < 1400) return;
        this.lastRespawnMs = now;
    }

    playVictory() {
        const now = performance.now();
        if (now - this.lastVictoryMs < 1800) return;
        this.lastVictoryMs = now;
    }
}
