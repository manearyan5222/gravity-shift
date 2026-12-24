/**
 * "NOVA" — Original crystalline harmonic orbital companion voice synthesizer.
 * Replaces harsh sawtooth formant buzzing with warm glass-bell/choir tonal phrases,
 * subtle airy breath puffs, directional pitch contours, gentle vibrato, and space echo.
 */
export class VoiceManager {
    constructor(audioManager) {
        this.audio = audioManager;
        this.voiceGain = null;

        this.volume = this._loadNumber('gs_voice_vol', 0.78);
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
        return this.muted ? 0 : this.volume * 0.92;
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

    _canSpeak(tag, lastTagMs, tagCooldownMs, minGlobalGapMs = 620) {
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
     * Plays a warm crystalline harmonic tone phrase (sine fundamental + gentle harmonic fifth
     * + soft lowpass warmth + optional airy puff + echo bus send).
     */
    _singPhrase(notes = [], { echo = true, breath = false } = {}) {
        const ctx = this.audio.ctx;
        if (!ctx) return;
        this.attachContext(ctx);
        if (!this.voiceGain || ctx.state !== 'running') return;

        const baseT = ctx.currentTime + 0.008;
        const echoBus = echo && this.audio.echoSend ? this.audio.echoSend : null;

        for (const n of notes) {
            const t0 = baseT + (n.delay || 0);
            const dur = n.dur || 0.22;
            const fStart = Math.max(90, n.from || 523.25);
            const fEnd = Math.max(90, n.to || fStart);
            const amp = n.amp ?? 0.24;

            // Warm smooth pure fundamental + shimmering soft upper harmonic
            const body = ctx.createOscillator();
            body.type = 'sine';
            body.frequency.setValueAtTime(fStart, t0);
            body.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur * 0.82);

            const overtone = ctx.createOscillator();
            overtone.type = 'triangle';
            overtone.frequency.setValueAtTime(fStart * (n.harm || 2.0), t0);
            overtone.frequency.exponentialRampToValueAtTime(fEnd * (n.harm || 2.0), t0 + dur * 0.82);

            // Subtle warm vibrato on longer held notes
            let lfo = null;
            if (dur >= 0.19) {
                lfo = ctx.createOscillator();
                const lfoGain = ctx.createGain();
                lfo.frequency.setValueAtTime(5.4, t0);
                lfoGain.gain.setValueAtTime(fStart * 0.012, t0);
                lfo.connect(lfoGain);
                lfoGain.connect(body.frequency);
                lfo.start(t0);
                lfo.stop(t0 + dur + 0.04);
            }

            const overGain = ctx.createGain();
            overGain.gain.setValueAtTime(n.harmMix ?? 0.14, t0);

            const warmth = ctx.createBiquadFilter();
            warmth.type = 'lowpass';
            warmth.frequency.setValueAtTime(2250, t0);
            warmth.frequency.exponentialRampToValueAtTime(980, t0 + dur);
            warmth.Q.setValueAtTime(0.9, t0);

            const env = ctx.createGain();
            env.gain.setValueAtTime(0.0001, t0);
            env.gain.linearRampToValueAtTime(amp, t0 + Math.min(0.028, dur * 0.22));
            env.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

            body.connect(warmth);
            overtone.connect(overGain);
            overGain.connect(warmth);
            warmth.connect(env);
            env.connect(this.voiceGain);
            if (echoBus) env.connect(echoBus);

            body.start(t0);
            overtone.start(t0);
            body.stop(t0 + dur + 0.03);
            overtone.stop(t0 + dur + 0.03);
        }

        if (breath && this.audio.noiseBuffer) {
            const ns = ctx.createBufferSource();
            ns.buffer = this.audio.noiseBuffer;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(1650, baseT);
            bp.Q.setValueAtTime(1.4, baseT);
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.0001, baseT);
            ng.gain.linearRampToValueAtTime(0.055, baseT + 0.02);
            ng.gain.exponentialRampToValueAtTime(0.0001, baseT + 0.14);
            ns.connect(bp);
            bp.connect(ng);
            ng.connect(this.voiceGain);
            ns.start(baseT);
            ns.stop(baseT + 0.16);
        }
    }

    playJump() {
        if (!this._canSpeak('JUMP', this.lastJumpMs, 980, 480)) return;
        this.lastJumpMs = performance.now();
        // Playful crystalline lift pip-chimes (D Dorian friendly!)
        const variants = [
            [{ from: 587.33, to: 880.0, dur: 0.16, amp: 0.18, harm: 1.5, harmMix: 0.16 }],
            [{ from: 659.25, to: 987.77, dur: 0.15, amp: 0.18, harm: 2.0, harmMix: 0.12 }],
            [
                { from: 523.25, to: 587.33, dur: 0.09, amp: 0.14, harm: 2.0, harmMix: 0.1 },
                { from: 698.46, to: 1046.5, dur: 0.15, delay: 0.075, amp: 0.17, harm: 1.5, harmMix: 0.14 },
            ],
        ];
        this._singPhrase(variants[this.playCount % variants.length], { echo: true, breath: true });
    }

    playGravityShift(directionId = 'UP') {
        if (!this._canSpeak(`SHIFT_${directionId}`, this.lastShiftMs, 900, 520)) return;
        this.lastShiftMs = performance.now();
        // Distinct musical contour per gravity axis!
        const contours = {
            UP: [
                { from: 440.0, to: 659.25, dur: 0.16, amp: 0.17, harm: 1.5, harmMix: 0.15 },
                { from: 659.25, to: 880.0, dur: 0.24, delay: 0.11, amp: 0.19, harm: 2.0, harmMix: 0.14 },
            ],
            DOWN: [
                { from: 659.25, to: 440.0, dur: 0.18, amp: 0.17, harm: 1.5, harmMix: 0.13 },
                { from: 440.0, to: 293.66, dur: 0.24, delay: 0.12, amp: 0.2, harm: 2.0, harmMix: 0.1 },
            ],
            LEFT: [
                { from: 587.33, to: 523.25, dur: 0.14, amp: 0.16, harm: 1.5, harmMix: 0.14 },
                { from: 698.46, to: 587.33, dur: 0.2, delay: 0.09, amp: 0.17, harm: 2.0, harmMix: 0.12 },
            ],
            RIGHT: [
                { from: 523.25, to: 587.33, dur: 0.14, amp: 0.16, harm: 1.5, harmMix: 0.14 },
                { from: 587.33, to: 783.99, dur: 0.2, delay: 0.09, amp: 0.17, harm: 2.0, harmMix: 0.12 },
            ],
            FORWARD: [
                { from: 392.0, to: 783.99, dur: 0.22, amp: 0.18, harm: 1.5, harmMix: 0.18 },
            ],
            BACKWARD: [
                { from: 698.46, to: 349.23, dur: 0.24, amp: 0.18, harm: 1.5, harmMix: 0.15 },
            ],
        };
        this._singPhrase(contours[directionId] || contours.UP, { echo: true, breath: true });
    }

    playCheckpoint() {
        if (!this._canSpeak('CHECKPOINT', this.lastCheckpointMs, 1800, 560)) return;
        this.lastCheckpointMs = performance.now();
        // Warm luminous sanctuary call (Dmaj9 shimmer)
        this._singPhrase([
            { from: 587.33, to: 587.33, dur: 0.2, amp: 0.18, harm: 1.5, harmMix: 0.18 },
            { from: 880.0, to: 880.0, dur: 0.22, delay: 0.11, amp: 0.19, harm: 2.0, harmMix: 0.14 },
            { from: 1174.66, to: 1174.66, dur: 0.34, delay: 0.23, amp: 0.18, harm: 1.5, harmMix: 0.12 },
        ], { echo: true });
    }

    playRespawn() {
        if (!this._canSpeak('RESPAWN', this.lastRespawnMs, 1800, 560)) return;
        this.lastRespawnMs = performance.now();
        // Soft comforting recalibration chime
        this._singPhrase([
            { from: 440.0, to: 329.63, dur: 0.24, amp: 0.17, harm: 2.0, harmMix: 0.08 },
            { from: 392.0, to: 440.0, dur: 0.26, delay: 0.2, amp: 0.18, harm: 1.5, harmMix: 0.12 },
        ], { echo: true });
    }

    playVictory() {
        if (!this._canSpeak('VICTORY', this.lastVictoryMs, 2200, 480)) return;
        this.lastVictoryMs = performance.now();
        // Euphoric celestial rising fanfare
        this._singPhrase([
            { from: 587.33, to: 587.33, dur: 0.22, amp: 0.18, harm: 1.5, harmMix: 0.16 },
            { from: 698.46, to: 698.46, dur: 0.22, delay: 0.11, amp: 0.18, harm: 1.5, harmMix: 0.16 },
            { from: 880.0, to: 880.0, dur: 0.24, delay: 0.22, amp: 0.2, harm: 2.0, harmMix: 0.16 },
            { from: 1174.66, to: 1318.51, dur: 0.5, delay: 0.34, amp: 0.22, harm: 1.5, harmMix: 0.18 },
        ], { echo: true, breath: true });
    }
}
