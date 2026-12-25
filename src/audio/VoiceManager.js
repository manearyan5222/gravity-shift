/**
 * Real Voice Playback + Subtle Sci-Fi Com-Link Engine.
 * Plays pre-generated offline Indian Gen-Z Hinglish robot-speaker MP3 clips from assets/voice/
 * with a small LRU decoded buffer cache, smooth music ducking, anti-overlap priority control,
 * subtle helmet mic activation chirp, and Web Speech API fallback if audio decode fails.
 */
export class VoiceManager {
    constructor(audioManager) {
        this.audio = audioManager;
        this.voiceGain = null;

        this.volume = this._loadNumber('gs_voice_vol', 0.85);
        this.muted = this._loadBool('gs_voice_mute', false);

        this.bufferCache = new Map(); // url -> AudioBuffer (LRU max 18 entries)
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
            this._cacheSet(url, cached); // refresh LRU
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
        for (const u of urls.slice(0, 6)) {
            if (!this.bufferCache.has(u)) {
                this._loadBuffer(u).catch(() => {});
            }
        }
    }

    /**
     * Plays a real spoken Hinglish dialogue line with music ducking, helmet com-link chirp,
     * caption sync, and priority protection (never overlaps multiple lines!).
     */
    async playDialogueLine(lineObj, priority = 2, opts = {}) {
        if (!lineObj) return false;
        if (this.muted || this.volume <= 0.01) {
            return false;
        }
        // Strict anti-interrupt rule: never cut off an already-playing voice line
        if (this.isSpeaking) {
            return false;
        }
        const onPlayed = typeof opts.onPlayed === 'function' ? opts.onPlayed : null;
        const lang = opts.language || 'hinglish';

        const seq = ++this._speakSeq;
        this.isSpeaking = true;
        this.currentPriority = priority;
        this.lastAnyVoiceMs = performance.now();
        this.lastPlayedTag = lineObj.category;
        this.playCount += 1;

        // Subtle caption display immediately on trigger
        if (this.onCaption) {
            this.onCaption(lineObj.text, lineObj.tone, 2.8);
        }

        const ctx = this.audio.ctx;
        if (ctx && ctx.state === 'running' && lineObj.file) {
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
                    // Duck background music smoothly before speaking
                    this.audio.setDucking?.(true);
                    // Brief futuristic com-link activation chirp (only ~40ms)
                    this.audio.playVoiceActivate?.();

                    const src = ctx.createBufferSource();
                    src.buffer = buf;
                    src.connect(this.voiceGain);
                    this.currentSource = src;

                    if (this.onCaption) {
                        this.onCaption(lineObj.text, lineObj.tone, Math.max(2.0, buf.duration + 0.55));
                    }

                    src.onended = () => {
                        if (seq !== this._speakSeq) return;
                        this.currentSource = null;
                        this.isSpeaking = false;
                        this.currentPriority = 0;
                        this.lastSpeakEndMs = performance.now();
                        this.audio.setDucking?.(false);
                    };

                    // Safety fallback unlock in case onended is skipped on background/tab switch
                    this._duckTimer = setTimeout(() => {
                        if (seq === this._speakSeq && this.isSpeaking) {
                            this.currentSource = null;
                            this.isSpeaking = false;
                            this.currentPriority = 0;
                            this.lastSpeakEndMs = performance.now();
                            this.audio.setDucking?.(false);
                        }
                    }, Math.ceil((buf.duration + 0.8) * 1000));

                    src.start(ctx.currentTime + 0.03);
                    if (onPlayed) onPlayed(lineObj);
                    return true;
                }
            } catch {
                // Fall through to Web Speech API fallback
            }
        }

        // Graceful fallback if local MP3 cannot be decoded (e.g., older browser codec restriction)
        if (seq === this._speakSeq) {
            return this._speakFallbackTTS(lineObj, seq, lang, onPlayed);
        }
        return false;
    }

    _speakFallbackTTS(lineObj, seq, lang = 'hinglish', onPlayed = null) {
        try {
            if (!('speechSynthesis' in window)) {
                this.isSpeaking = false;
                this.currentPriority = 0;
                this.audio.setDucking?.(false);
                return false;
            }
            const utt = new SpeechSynthesisUtterance(lineObj.text);
            const voices = window.speechSynthesis.getVoices() || [];
            const inVoice = lang === 'marnglish'
                ? (voices.find((v) => /mr[-_]IN/i.test(v.lang)) || voices.find((v) => /hi[-_]IN/i.test(v.lang)) || voices.find((v) => /en[-_]IN/i.test(v.lang)))
                : (voices.find((v) => /hi[-_]IN/i.test(v.lang)) || voices.find((v) => /en[-_]IN/i.test(v.lang)));
            if (inVoice) utt.voice = inVoice;
            utt.lang = inVoice?.lang || (lang === 'marnglish' ? 'mr-IN' : 'hi-IN');
            utt.volume = Math.max(0, Math.min(1, this.volume));
            utt.rate = lineObj.tone === 'BORED' ? 0.92 : (lineObj.tone === 'LOUD' || lineObj.tone === 'EXCITED' ? 1.15 : 1.05);
            utt.pitch = lineObj.tone === 'ANGRY' || lineObj.tone === 'FRUSTRATED' ? 1.05 : 1.0;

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

    // Lightweight crystalline action micro-chimes kept ONLY when no spoken dialogue is active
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
