/**
 * Original procedural sci-fi helmet-radio character voice synthesizer.
 * Generates short formant-filtered vocal contours with radio squelch chirps,
 * strict per-event cooldowns, variation pools, and zero-overlap gating.
 */
export class VoiceManager {
    constructor(audioManager) {
        this.audio = audioManager;
        this.voiceGain = null;

        this.volume = this._loadNumber('gs_voice_vol', 0.8);
        this.muted = this._loadBool('gs_voice_mute', false);

        this.lastAnyVoiceMs = 0;
        this.lastJumpMs = 0;
        this.lastShiftMs = 0;
        this.lastCheckpointMs = 0;
        this.lastRespawnMs = 0;
        this.lastVictoryMs = 0;
        this.playCount = 0;
        this.lastPlayedTag = null;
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
        return this.muted ? 0 : this.volume * 1.15;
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
        if (this.voiceGain && this.audio.ctx) {
            this.voiceGain.gain.setTargetAtTime(this._effectiveGain(), this.audio.ctx.currentTime, 0.04);
        }
    }

    _canSpeak(tag, lastTagMs, tagCooldownMs, minGlobalGapMs = 680) {
        if (this.muted || this.volume <= 0.01) return false;
        const nowMs = performance.now();
        if (nowMs - this.lastAnyVoiceMs < minGlobalGapMs) return false;
        if (nowMs - lastTagMs < tagCooldownMs) return false;
        this.lastAnyVoiceMs = nowMs;
        this.lastPlayedTag = tag;
        this.playCount += 1;
        return true;
    }

    /**
     * Synthesizes a short 2-formant helmet-radio vocal phrase from syllable descriptors.
     * Syllables: [{ f0Start, f0End, f1, f2, dur, delay }]
     */
    _speakSyllables(syllables = []) {
        const ctx = this.audio.ctx;
        if (!ctx) return;
        this.attachContext(ctx);
        if (!this.voiceGain || ctx.state !== 'running') return;

        const baseT = ctx.currentTime + 0.01;
        // Brief helmet comm click
        this._commChirp(baseT, 1650, 0.028);

        for (const syl of syllables) {
            const t0 = baseT + (syl.delay || 0);
            const dur = syl.dur || 0.14;

            const src = ctx.createOscillator();
            src.type = 'sawtooth';
            src.frequency.setValueAtTime(syl.f0Start || 175, t0);
            src.frequency.exponentialRampToValueAtTime(Math.max(70, syl.f0End || 195), t0 + dur);

            // Wider bandpass formants so vocal bursts cut clearly through mobile speakers
            const f1 = ctx.createBiquadFilter();
            f1.type = 'bandpass';
            f1.frequency.setValueAtTime(syl.f1 || 620, t0);
            f1.Q.setValueAtTime(2.6, t0);

            const f2 = ctx.createBiquadFilter();
            f2.type = 'bandpass';
            f2.frequency.setValueAtTime(syl.f2 || 1550, t0);
            f2.Q.setValueAtTime(3.2, t0);

            // Warm direct vocal core mix
            const coreMix = ctx.createGain();
            coreMix.gain.setValueAtTime(0.24, t0);

            // Helmet radio highpass shelf
            const radioHP = ctx.createBiquadFilter();
            radioHP.type = 'highpass';
            radioHP.frequency.setValueAtTime(240, t0);

            const env = ctx.createGain();
            env.gain.setValueAtTime(0.001, t0);
            env.gain.linearRampToValueAtTime(0.55, t0 + 0.02);
            env.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

            src.connect(f1);
            src.connect(f2);
            src.connect(coreMix);
            f1.connect(radioHP);
            f2.connect(radioHP);
            coreMix.connect(radioHP);
            radioHP.connect(env);
            env.connect(this.voiceGain);

            src.start(t0);
            src.stop(t0 + dur + 0.02);
        }
    }

    _commChirp(time, freq, dur) {
        const ctx = this.audio.ctx;
        if (!ctx || !this.voiceGain) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time);
        g.gain.setValueAtTime(0.06, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + dur);
        osc.connect(g);
        g.connect(this.voiceGain);
        osc.start(time);
        osc.stop(time + dur + 0.01);
    }

    playJump() {
        if (!this._canSpeak('JUMP', this.lastJumpMs, 1150, 520)) return;
        this.lastJumpMs = performance.now();
        const variants = [
            [{ f0Start: 165, f0End: 245, f1: 580, f2: 1450, dur: 0.11, delay: 0.02 }],
            [{ f0Start: 180, f0End: 270, f1: 720, f2: 1750, dur: 0.10, delay: 0.02 }],
            [
                { f0Start: 155, f0End: 195, f1: 520, f2: 1350, dur: 0.08, delay: 0.02 },
                { f0Start: 205, f0End: 275, f1: 690, f2: 1820, dur: 0.09, delay: 0.11 },
            ],
        ];
        const pick = variants[this.playCount % variants.length];
        this._speakSyllables(pick);
    }

    playGravityShift(directionId = 'UP') {
        if (!this._canSpeak(`SHIFT_${directionId}`, this.lastShiftMs, 1050, 620)) return;
        this.lastShiftMs = performance.now();
        const isUp = directionId === 'UP' || directionId === 'FORWARD';
        const base = isUp ? 190 : 148;
        const variants = [
            [
                { f0Start: base, f0End: base * 1.12, f1: 620, f2: 1650, dur: 0.09, delay: 0.02 },
                { f0Start: base * 1.18, f0End: isUp ? base * 1.48 : base * 0.9, f1: isUp ? 480 : 760, f2: isUp ? 2050 : 1220, dur: 0.14, delay: 0.12 },
            ],
            [
                { f0Start: base * 1.05, f0End: isUp ? base * 1.42 : base * 0.88, f1: 660, f2: 1720, dur: 0.17, delay: 0.02 },
            ],
        ];
        this._speakSyllables(variants[this.playCount % variants.length]);
    }

    playCheckpoint() {
        if (!this._canSpeak('CHECKPOINT', this.lastCheckpointMs, 2000, 650)) return;
        this.lastCheckpointMs = performance.now();
        this._speakSyllables([
            { f0Start: 175, f0End: 215, f1: 560, f2: 1580, dur: 0.10, delay: 0.02 },
            { f0Start: 225, f0End: 265, f1: 720, f2: 1920, dur: 0.14, delay: 0.14 },
        ]);
    }

    playRespawn() {
        if (!this._canSpeak('RESPAWN', this.lastRespawnMs, 2200, 650)) return;
        this.lastRespawnMs = performance.now();
        this._speakSyllables([
            { f0Start: 185, f0End: 135, f1: 680, f2: 1350, dur: 0.15, delay: 0.02 },
            { f0Start: 160, f0End: 195, f1: 600, f2: 1620, dur: 0.12, delay: 0.19 },
        ]);
    }

    playVictory() {
        if (!this._canSpeak('VICTORY', this.lastVictoryMs, 2500, 500)) return;
        this.lastVictoryMs = performance.now();
        this._speakSyllables([
            { f0Start: 185, f0End: 220, f1: 700, f2: 1820, dur: 0.11, delay: 0.02 },
            { f0Start: 225, f0End: 265, f1: 760, f2: 2050, dur: 0.11, delay: 0.15 },
            { f0Start: 265, f0End: 310, f1: 640, f2: 2150, dur: 0.22, delay: 0.28 },
        ]);
    }
}
