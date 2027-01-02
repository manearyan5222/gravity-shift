import { VoiceManager } from './VoiceManager.js';
import { DialogueManager } from './DialogueManager.js';

/**
 * Futuristic Synthwave Arcade Soundtrack + Layered SFX + Ducking + Dialogue Engine.
 * - MENU (96 BPM): mysterious futuristic synthwave pads & shimmer
 * - ACTIVE (124 BPM): energetic electronic bass, gated clap, arcade lead & chorus chords
 * - DANGER (138 BPM): driving high-tension double-time groove during bot chase / shift warning
 * - VICTORY / GAME OVER / HIGH SCORE: distinctive stingers & celebratory accents
 * Zero copyrighted songs, zero external APIs, strict background hard-mute safety.
 */
export class AudioManager {
    constructor() {
        this.ctx = null;
        this.musicGain = null;
        this.musicDuckGain = null;
        this.sfxGain = null;
        this.echoSend = null;
        this.noiseBuffer = null;

        this.musicVolume = this._loadNumber('gs_music_vol', 0.46);
        this.sfxVolume = this._loadNumber('gs_sfx_vol', 0.78);
        this.musicMuted = this._loadBool('gs_music_mute', false);
        this.sfxMuted = this._loadBool('gs_sfx_mute', false);

        this.voice = new VoiceManager(this);
        this.dialogue = new DialogueManager(this);
        // VoiceManager owns the canonical saved language ('english' default for new players)
        if (this.voice.language !== 'english') {
            this.dialogue.setLanguage(this.voice.language);
        }

        this.musicStarted = false;
        this.musicTimer = null;
        this.isSuspended = false;
        this.isShutdown = false;
        this.isDucking = false;
        this.seqStep = 0;
        this.intensity = 'MENU'; // 'MENU' | 'ACTIVE' | 'DANGER' | 'VICTORY'
    }

    _loadNumber(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            if (raw !== null) {
                const v = parseFloat(raw);
                if (!Number.isNaN(v)) return Math.max(0, Math.min(1, v));
            }
        } catch {
            // Ignore
        }
        return fallback;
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

    _buildNoiseBuffer(ctx) {
        const len = Math.floor(ctx.sampleRate * 0.65);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        return buf;
    }

    unlock() {
        if (this.isShutdown || this.isSuspended || (typeof document !== 'undefined' && document.hidden)) {
            return;
        }
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            this.ctx = new AudioCtx();
            this.noiseBuffer = this._buildNoiseBuffer(this.ctx);

            this.compressor = this.ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -14;
            this.compressor.knee.value = 18;
            this.compressor.ratio.value = 4.2;
            this.compressor.attack.value = 0.004;
            this.compressor.release.value = 0.16;
            this.compressor.connect(this.ctx.destination);

            // Shared stereo-like sci-fi feedback echo bus
            this.echoSend = this.ctx.createGain();
            this.echoSend.gain.value = 0.28;
            this.echoDelay = this.ctx.createDelay(1.0);
            this.echoDelay.delayTime.value = 0.362;
            this.echoFilter = this.ctx.createBiquadFilter();
            this.echoFilter.type = 'lowpass';
            this.echoFilter.frequency.value = 1850;
            this.echoFeedback = this.ctx.createGain();
            this.echoFeedback.gain.value = 0.3;

            this.echoSend.connect(this.echoDelay);
            this.echoDelay.connect(this.echoFilter);
            this.echoFilter.connect(this.echoFeedback);
            this.echoFeedback.connect(this.echoDelay);
            this.echoFilter.connect(this.compressor);

            // Dedicated ducking stage sits cleanly between musicGain and compressor
            this.musicDuckGain = this.ctx.createGain();
            this.musicDuckGain.gain.value = this.isDucking ? 0.26 : 1.0;
            this.musicDuckGain.connect(this.compressor);

            this.musicGain = this.ctx.createGain();
            this.musicGain.gain.value = this._effectiveMusicGain();
            this.musicGain.connect(this.musicDuckGain);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = this._effectiveSfxGain();
            this.sfxGain.connect(this.compressor);

            this.voice.attachContext(this.ctx, this.compressor);
        }

        if (this.ctx.state === 'suspended') {
            this.ctx.resume().then(() => {
                this.voice.onAudioUnlocked();
            }).catch(() => {});
        } else {
            this.voice.onAudioUnlocked();
        }
        if (!this.musicStarted) {
            this._startAdaptiveSoundtrack();
        }
    }

    _effectiveMusicGain() {
        return this.musicMuted ? 0 : this.musicVolume * 0.54;
    }

    _effectiveSfxGain() {
        return this.sfxMuted ? 0 : this.sfxVolume * 0.78;
    }

    _sfxEnabled() {
        return Boolean(this.ctx && !this.sfxMuted && this.sfxVolume > 0.01);
    }

    /** Smoothly dips music while character speaks, restoring afterward without stopping playback */
    setDucking(active) {
        this.isDucking = Boolean(active);
        if (!this.musicDuckGain || !this.ctx) return;
        const target = this.isDucking ? 0.26 : 1.0;
        const tc = this.isDucking ? 0.06 : 0.22;
        try {
            this.musicDuckGain.gain.setTargetAtTime(target, this.ctx.currentTime, tc);
        } catch {
            // Ignore
        }
    }

    setMusicVolume(val) {
        this.musicVolume = Math.max(0, Math.min(1, val));
        this._save('gs_music_vol', this.musicVolume);
        if (this.musicGain && this.ctx) {
            this.musicGain.gain.setTargetAtTime(this._effectiveMusicGain(), this.ctx.currentTime, 0.05);
        }
        if (this.echoSend && this.ctx) {
            const anyAudible = (!this.musicMuted && this.musicVolume > 0.01) || (!this.sfxMuted && this.sfxVolume > 0.01);
            this.echoSend.gain.setTargetAtTime(anyAudible ? 0.28 : 0, this.ctx.currentTime, 0.05);
        }
    }

    setMusicMuted(muted) {
        this.musicMuted = Boolean(muted);
        this._save('gs_music_mute', this.musicMuted ? '1' : '0');
        if (this.musicGain && this.ctx) {
            this.musicGain.gain.setTargetAtTime(this._effectiveMusicGain(), this.ctx.currentTime, 0.05);
        }
    }

    setSfxVolume(val) {
        this.sfxVolume = Math.max(0, Math.min(1, val));
        this._save('gs_sfx_vol', this.sfxVolume);
        if (this.sfxGain && this.ctx) {
            this.sfxGain.gain.setTargetAtTime(this._effectiveSfxGain(), this.ctx.currentTime, 0.05);
        }
    }

    setSfxMuted(muted) {
        this.sfxMuted = Boolean(muted);
        this._save('gs_sfx_mute', this.sfxMuted ? '1' : '0');
        if (this.sfxGain && this.ctx) {
            this.sfxGain.gain.setTargetAtTime(this._effectiveSfxGain(), this.ctx.currentTime, 0.05);
        }
    }

    setPopupMessagesEnabled(enabled) {
        this.voice.setPopupEnabled(enabled);
    }

    getPopupMessagesEnabled() {
        return Boolean(this.voice.popupEnabled);
    }

    setVoiceVolume(val) {
        this.voice.setVolume(val);
    }

    setVoiceMuted(muted) {
        this.voice.setMuted(muted);
    }

    setEnglishCaptions(enabled) {
        this.voice.setEnglishCaptions(enabled);
    }

    getEnglishCaptions() {
        return Boolean(this.voice.englishCaptions);
    }

    setDialogueLanguage(lang) {
        const clean = String(lang || '').trim().toLowerCase();
        const resolved = (clean === 'marathi' || clean === 'marnglish' || clean === 'mr')
            ? this.dialogue.setLanguage('marathi')
            : ((clean === 'hindi' || clean === 'hinglish' || clean === 'hi')
                ? this.dialogue.setLanguage('hindi')
                : 'english');
        this.voice.setLanguage(resolved);
        return resolved;
    }

    getDialogueLanguage() {
        return this.voice.language || 'english';
    }

    setIntensity(level) {
        if (level === 'MENU' || level === 'ACTIVE' || level === 'DANGER' || level === 'VICTORY') {
            this.intensity = level;
        }
    }

    _hardMuteOutputs() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        for (const node of [this.musicGain, this.sfxGain, this.voice?.voiceGain, this.echoSend, this.echoFeedback]) {
            if (node && node.gain) {
                try {
                    node.gain.cancelScheduledValues(now);
                    node.gain.value = 0;
                    node.gain.setValueAtTime(0, now);
                } catch {
                    // Ignore
                }
            }
        }
    }

    _restoreOutputs() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const setNow = (node, val) => {
            if (node?.gain) {
                node.gain.cancelScheduledValues(now);
                node.gain.value = val;
                node.gain.setValueAtTime(val, now);
            }
        };
        setNow(this.musicGain, this._effectiveMusicGain());
        setNow(this.musicDuckGain, 1.0);
        setNow(this.sfxGain, this._effectiveSfxGain());
        setNow(this.voice?.voiceGain, this.voice._effectiveGain());
        setNow(this.echoSend, 0.28);
        setNow(this.echoFeedback, 0.3);
    }

    suspendAll() {
        this.isSuspended = true;
        this.voice.stopCurrent();
        if (this.musicTimer) {
            clearTimeout(this.musicTimer);
            this.musicTimer = null;
        }
        this.musicStarted = false;
        this._hardMuteOutputs();
        if (this.ctx && this.ctx.state === 'running') {
            this.ctx.suspend().catch(() => {});
        }
    }

    resumeFromBackground() {
        if (this.isShutdown) return;
        if (typeof document !== 'undefined' && document.hidden) return;
        this.isSuspended = false;
        if (!this.ctx) return;
        this._restoreOutputs();
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        if (!this.musicStarted) {
            this._startAdaptiveSoundtrack();
        }
    }

    shutdown() {
        this.isShutdown = true;
        this.isSuspended = true;
        this.voice.stopCurrent();
        if (this.musicTimer) {
            clearTimeout(this.musicTimer);
            this.musicTimer = null;
        }
        this.musicStarted = false;
        this._hardMuteOutputs();
        if (this.compressor) {
            try { this.compressor.disconnect(); } catch { /* Ignore */ }
            this.compressor = null;
        }
        if (this.ctx) {
            try { this.ctx.close().catch(() => {}); } catch { /* Ignore */ }
            this.ctx = null;
        }
    }

    _playNoiseBurst(time, dur, freq, q, amp, filterType = 'highpass', dest = null) {
        if (!this.noiseBuffer || !this.ctx) return;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = filterType;
        flt.frequency.setValueAtTime(freq, time);
        flt.Q.setValueAtTime(q, time);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(amp, time);
        g.gain.exponentialRampToValueAtTime(0.0005, time + dur);
        src.connect(flt);
        flt.connect(g);
        g.connect(dest || this.musicGain);
        src.start(time);
        src.stop(time + dur + 0.02);
    }

    _startAdaptiveSoundtrack() {
        if (!this.ctx || this.musicStarted) return;
        this.musicStarted = true;

        // Futuristic Synthwave progression: Dm -> Bbmaj7 -> C -> Am
        const bars = [
            { root: 73.42, alt: 110.0, pad: [146.83, 220.0, 261.63, 349.23], arp: [293.66, 349.23, 440.0, 587.33, 440.0, 349.23, 523.25, 440.0] },
            { root: 58.27, alt: 87.31, pad: [116.54, 174.61, 220.0, 293.66], arp: [233.08, 293.66, 349.23, 466.16, 440.0, 349.23, 293.66, 349.23] },
            { root: 65.41, alt: 98.0,  pad: [130.81, 196.0, 261.63, 329.63], arp: [261.63, 329.63, 392.0, 523.25, 587.33, 523.25, 392.0, 329.63] },
            { root: 55.0,  alt: 82.41, pad: [110.0,  164.81, 196.0, 261.63], arp: [220.0, 261.63, 329.63, 440.0, 392.0, 329.63, 261.63, 293.66] },
        ];
        const leads = [
            { 0: 587.33, 6: 698.46, 10: 659.25, 14: 523.25 },
            { 0: 587.33, 4: 466.16, 8: 698.46, 12: 523.25 },
            { 0: 523.25, 6: 659.25, 10: 783.99, 12: 659.25 },
            { 0: 440.0,  6: 523.25, 10: 587.33, 14: 523.25 },
        ];

        const scheduleNext = () => {
            if (this.isShutdown || this.isSuspended || !this.musicStarted) return;
            // Adaptive tempo per state! MENU 96 BPM | ACTIVE 124 BPM | DANGER 138 BPM
            const stepMs = this.intensity === 'DANGER' ? 108 : (this.intensity === 'ACTIVE' ? 121 : 156);
            this.musicTimer = setTimeout(() => {
                tickStep();
                scheduleNext();
            }, stepMs);
        };

        const tickStep = () => {
            if (this.isShutdown || this.isSuspended || !this.ctx || this.ctx.state !== 'running') return;
            if (typeof document !== 'undefined' && document.hidden) return;
            if (this.musicMuted || this.musicVolume <= 0.01) return;

            const now = this.ctx.currentTime;
            const barIdx = Math.floor(this.seqStep / 16) % bars.length;
            const s = this.seqStep % 16;
            const bar = bars[barIdx];
            this.seqStep++;

            const isMenu = this.intensity === 'MENU';
            const isVictory = this.intensity === 'VICTORY';
            const isDanger = this.intensity === 'DANGER';
            const isActive = this.intensity === 'ACTIVE';

            // 1. Lush warm analog synthwave chord pad on beat 1
            if (s === 0) {
                bar.pad.forEach((freq, idx) => {
                    const oscA = this.ctx.createOscillator();
                    const oscB = this.ctx.createOscillator();
                    const flt = this.ctx.createBiquadFilter();
                    const g = this.ctx.createGain();
                    oscA.type = idx === 0 ? 'triangle' : 'sawtooth';
                    oscB.type = 'sine';
                    oscA.frequency.setValueAtTime(freq, now);
                    oscB.frequency.setValueAtTime(freq * 1.005, now);
                    flt.type = 'lowpass';
                    flt.frequency.setValueAtTime(isDanger ? 1450 : (isMenu ? 640 : 960), now);
                    flt.frequency.exponentialRampToValueAtTime(isDanger ? 700 : 420, now + 1.9);
                    const amp = isVictory ? 0.068 : (isMenu ? 0.056 : 0.044);
                    g.gain.setValueAtTime(0.0001, now);
                    g.gain.linearRampToValueAtTime(amp, now + 0.25);
                    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.0);
                    oscA.connect(flt);
                    oscB.connect(flt);
                    flt.connect(g);
                    g.connect(this.musicGain);
                    if (isMenu || isVictory) g.connect(this.echoSend);
                    oscA.start(now);
                    oscB.start(now);
                    oscA.stop(now + 2.05);
                    oscB.stop(now + 2.05);
                });
            }

            // 2. Mysterious menu shimmer / victory chime
            if ((isMenu || isVictory) && s % 4 === 0) {
                const f = bar.arp[(s / 2) % bar.arp.length] * (isVictory ? 2 : 1);
                const osc = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(f, now);
                g.gain.setValueAtTime(0.0001, now);
                g.gain.linearRampToValueAtTime(isVictory ? 0.08 : 0.055, now + 0.015);
                g.gain.exponentialRampToValueAtTime(0.0005, now + 0.65);
                osc.connect(g);
                g.connect(this.musicGain);
                g.connect(this.echoSend);
                osc.start(now);
                osc.stop(now + 0.7);
            }

            // 3. Energetic futuristic arcade synthwave rhythm (ACTIVE & DANGER)
            if (isActive || isDanger) {
                // Punchy kick drum
                if (s === 0 || s === 4 || s === 8 || s === 12 || (isDanger && (s === 14 || s === 10))) {
                    const k = this.ctx.createOscillator();
                    const kg = this.ctx.createGain();
                    k.type = 'sine';
                    k.frequency.setValueAtTime(155, now);
                    k.frequency.exponentialRampToValueAtTime(42, now + 0.12);
                    kg.gain.setValueAtTime(isDanger ? 0.36 : 0.30, now);
                    kg.gain.exponentialRampToValueAtTime(0.0008, now + 0.17);
                    k.connect(kg);
                    kg.connect(this.musicGain);
                    k.start(now);
                    k.stop(now + 0.19);
                }

                // Gated synthwave snare/clap on 2 & 4
                if (s === 4 || s === 12) {
                    this._playNoiseBurst(now, 0.11, 1450, 0.9, isDanger ? 0.15 : 0.11, 'bandpass', this.musicGain);
                }

                // Crisp hi-hats
                if (s % 2 === 0 || isDanger) {
                    const open = s === 6 || s === 14;
                    this._playNoiseBurst(now, open ? 0.095 : 0.035, 7200, 1.0, open ? 0.05 : 0.028, 'highpass', this.musicGain);
                }

                // Rolling 8th-note synthwave bassline (filtered saw + sub!)
                if (s % 2 === 0) {
                    const bn = (s === 6 || s === 14) ? bar.alt : bar.root;
                    const saw = this.ctx.createOscillator();
                    const sub = this.ctx.createOscillator();
                    const bf = this.ctx.createBiquadFilter();
                    const bg = this.ctx.createGain();
                    saw.type = 'sawtooth';
                    sub.type = 'sine';
                    saw.frequency.setValueAtTime(bn * (isDanger && s % 4 === 2 ? 2 : 1), now);
                    sub.frequency.setValueAtTime(bn, now);
                    bf.type = 'lowpass';
                    bf.frequency.setValueAtTime(isDanger ? 1280 : 780, now);
                    bf.frequency.exponentialRampToValueAtTime(160, now + 0.16);
                    bf.Q.setValueAtTime(2.6, now);
                    bg.gain.setValueAtTime(0.18, now);
                    bg.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);
                    saw.connect(bf);
                    sub.connect(bf);
                    bf.connect(bg);
                    bg.connect(this.musicGain);
                    saw.start(now);
                    sub.start(now);
                    saw.stop(now + 0.21);
                    sub.stop(now + 0.21);
                }

                // Driving retro-futuristic arpeggio
                if (isDanger || s % 2 === 1) {
                    const af = bar.arp[s % bar.arp.length] * (isDanger ? 1.5 : 1.0);
                    const ao = this.ctx.createOscillator();
                    const ag = this.ctx.createGain();
                    ao.type = 'triangle';
                    ao.frequency.setValueAtTime(af, now);
                    ag.gain.setValueAtTime(isDanger ? 0.065 : 0.048, now);
                    ag.gain.exponentialRampToValueAtTime(0.0005, now + 0.16);
                    ao.connect(ag);
                    ag.connect(this.musicGain);
                    if (s % 4 === 3) ag.connect(this.echoSend);
                    ao.start(now);
                    ao.stop(now + 0.18);
                }

                // Memorable synthwave arcade lead hook
                const lfFreq = leads[barIdx][s];
                if (lfFreq) {
                    const lo = this.ctx.createOscillator();
                    const lflt = this.ctx.createBiquadFilter();
                    const lg = this.ctx.createGain();
                    lo.type = 'sawtooth';
                    lo.frequency.setValueAtTime(lfFreq, now);
                    lflt.type = 'lowpass';
                    lflt.frequency.setValueAtTime(isDanger ? 2600 : 1950, now);
                    lflt.frequency.exponentialRampToValueAtTime(700, now + 0.42);
                    lg.gain.setValueAtTime(0.0001, now);
                    lg.gain.linearRampToValueAtTime(isDanger ? 0.072 : 0.056, now + 0.018);
                    lg.gain.exponentialRampToValueAtTime(0.0005, now + 0.44);
                    lo.connect(lflt);
                    lflt.connect(lg);
                    lg.connect(this.musicGain);
                    lg.connect(this.echoSend);
                    lo.start(now);
                    lo.stop(now + 0.46);
                }
            }
        };

        tickStep();
        scheduleNext();
    }

    playMenuClick() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(698.46, now);
        osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.042);
        g.gain.setValueAtTime(0.095, now);
        g.gain.exponentialRampToValueAtTime(0.0006, now + 0.072);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.08);
    }

    playMenuNavSfx() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.05);
        g.gain.setValueAtTime(0.07, now);
        g.gain.exponentialRampToValueAtTime(0.0006, now + 0.065);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.075);
    }

    playVoiceActivate() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1240, now);
        osc.frequency.exponentialRampToValueAtTime(1680, now + 0.032);
        g.gain.setValueAtTime(0.055, now);
        g.gain.exponentialRampToValueAtTime(0.0006, now + 0.048);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.055);
    }

    playJump() {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            const sub = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(165, now);
            sub.frequency.exponentialRampToValueAtTime(430, now + 0.14);
            g.gain.setValueAtTime(0.22, now);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.17);
            sub.connect(g);
            g.connect(this.sfxGain);
            sub.start(now);
            sub.stop(now + 0.18);
            this._playNoiseBurst(now, 0.13, 1150, 1.1, 0.075, 'bandpass', this.sfxGain);
        }
        this.voice.playJump();
    }

    playLand(intensity = 1) {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const vol = Math.min(0.28, 0.09 + intensity * 0.02);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(122, now);
        osc.frequency.exponentialRampToValueAtTime(44, now + 0.11);
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.14);
        this._playNoiseBurst(now, 0.06, 520, 1.4, vol * 0.25, 'lowpass', this.sfxGain);
    }

    playBounce() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const ov = this.ctx.createOscillator();
        const og = this.ctx.createGain();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        ov.type = 'triangle';
        osc.frequency.setValueAtTime(196, now);
        osc.frequency.exponentialRampToValueAtTime(784, now + 0.22);
        ov.frequency.setValueAtTime(392, now);
        ov.frequency.exponentialRampToValueAtTime(1174, now + 0.22);
        og.gain.setValueAtTime(0.14, now);
        g.gain.setValueAtTime(0.26, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
        osc.connect(g);
        ov.connect(og);
        og.connect(g);
        g.connect(this.sfxGain);
        if (this.echoSend) g.connect(this.echoSend);
        osc.start(now);
        ov.start(now);
        osc.stop(now + 0.3);
        ov.stop(now + 0.3);
    }

    /** Signature 4-layer futuristic magnetic gravity-shift sound! */
    playGravitySwitch(directionId = 'UP') {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            const high = directionId === 'UP' || directionId === 'FORWARD' || directionId === 'RIGHT';

            // Layer 1: resonant magnetic bass thump
            const sub = this.ctx.createOscillator();
            const subG = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(120, now);
            sub.frequency.exponentialRampToValueAtTime(48, now + 0.22);
            subG.gain.setValueAtTime(0.28, now);
            subG.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
            sub.connect(subG);
            subG.connect(this.sfxGain);
            sub.start(now);
            sub.stop(now + 0.27);

            // Layer 2: electronic energy pulse sweep
            const pulse = this.ctx.createOscillator();
            const pFlt = this.ctx.createBiquadFilter();
            const pG = this.ctx.createGain();
            pulse.type = 'sawtooth';
            pulse.frequency.setValueAtTime(high ? 180 : 480, now);
            pulse.frequency.exponentialRampToValueAtTime(high ? 680 : 140, now + 0.24);
            pFlt.type = 'bandpass';
            pFlt.frequency.setValueAtTime(high ? 900 : 1500, now);
            pFlt.frequency.exponentialRampToValueAtTime(high ? 2800 : 420, now + 0.24);
            pFlt.Q.setValueAtTime(3.0, now);
            pG.gain.setValueAtTime(0.16, now);
            pG.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
            pulse.connect(pFlt);
            pFlt.connect(pG);
            pG.connect(this.sfxGain);
            if (this.echoSend) pG.connect(this.echoSend);
            pulse.start(now);
            pulse.stop(now + 0.28);

            // Layer 3: digital whoosh air noise
            this._playNoiseBurst(now, 0.24, high ? 2200 : 950, 1.8, 0.11, 'bandpass', this.sfxGain);

            // Layer 4: crisp lock-in chime
            const chime = this.ctx.createOscillator();
            const cG = this.ctx.createGain();
            chime.type = 'sine';
            chime.frequency.setValueAtTime(high ? 880 : 587.33, now + 0.08);
            cG.gain.setValueAtTime(0.09, now + 0.08);
            cG.gain.exponentialRampToValueAtTime(0.0006, now + 0.26);
            chime.connect(cG);
            cG.connect(this.sfxGain);
            chime.start(now + 0.08);
            chime.stop(now + 0.28);
        }
        this.voice.playGravityShift(directionId);
    }

    playFallingSfx() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.42);
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.45);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.46);
    }

    playRespawnSfx() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        [293.66, 440.0, 587.33].forEach((f, i) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'triangle';
            const t0 = now + i * 0.045;
            osc.frequency.setValueAtTime(f, t0);
            g.gain.setValueAtTime(0.12, t0);
            g.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.24);
            osc.connect(g);
            g.connect(this.sfxGain);
            if (this.echoSend) g.connect(this.echoSend);
            osc.start(t0);
            osc.stop(t0 + 0.26);
        });
        this.voice.playRespawn();
    }

    playRobotDetectSfx() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        [740, 587, 932].forEach((f, i) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'square';
            const t0 = now + i * 0.055;
            osc.frequency.setValueAtTime(f, t0);
            g.gain.setValueAtTime(0.06, t0);
            g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.08);
            osc.connect(g);
            g.connect(this.sfxGain);
            osc.start(t0);
            osc.stop(t0 + 0.09);
        });
        this.voice.playDangerNearMiss('BOT');
    }

    playRobotAttackSfx() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(480, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.24);
        g.gain.setValueAtTime(0.22, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.3);
        this._playNoiseBurst(now, 0.18, 1200, 1.5, 0.18, 'bandpass', this.sfxGain);
    }

    playNearMissSfx() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        this._playNoiseBurst(now, 0.18, 2400, 2.5, 0.12, 'bandpass', this.sfxGain);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(980, now);
        osc.frequency.exponentialRampToValueAtTime(490, now + 0.18);
        g.gain.setValueAtTime(0.09, now);
        g.gain.exponentialRampToValueAtTime(0.0006, now + 0.2);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.22);
        this.voice.playDangerNearMiss('NEAR_MISS');
    }

    playAchievementSfx() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'triangle';
            const t0 = now + i * 0.055;
            osc.frequency.setValueAtTime(f, t0);
            g.gain.setValueAtTime(0.14, t0);
            g.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.36);
            osc.connect(g);
            g.connect(this.sfxGain);
            if (this.echoSend) g.connect(this.echoSend);
            osc.start(t0);
            osc.stop(t0 + 0.38);
        });
    }

    playHighScoreSfx() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        [587.33, 739.99, 880.0, 1174.66, 1479.98].forEach((f, i) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'triangle';
            const t0 = now + i * 0.068;
            osc.frequency.setValueAtTime(f, t0);
            g.gain.setValueAtTime(0.18, t0);
            g.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.56);
            osc.connect(g);
            g.connect(this.sfxGain);
            if (this.echoSend) g.connect(this.echoSend);
            osc.start(t0);
            osc.stop(t0 + 0.58);
        });
    }

    playGameOverSfx() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        [329.63, 293.66, 261.63, 196.0].forEach((f, i) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'triangle';
            const t0 = now + i * 0.14;
            osc.frequency.setValueAtTime(f, t0);
            g.gain.setValueAtTime(0.17, t0);
            g.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.34);
            osc.connect(g);
            g.connect(this.sfxGain);
            osc.start(t0);
            osc.stop(t0 + 0.36);
        });
    }

    playHazardWarning() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        [587.33, 880.0].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            const t0 = now + i * 0.08;
            osc.frequency.setValueAtTime(freq, t0);
            g.gain.setValueAtTime(0.11, t0);
            g.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.12);
            osc.connect(g);
            g.connect(this.sfxGain);
            osc.start(t0);
            osc.stop(t0 + 0.13);
        });
        this.voice.playDangerNearMiss('LASER');
    }

    playPlatformBreak() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        this._playNoiseBurst(now, 0.26, 820, 1.1, 0.36, 'bandpass', this.sfxGain);
        const thump = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        thump.type = 'sine';
        thump.frequency.setValueAtTime(140, now);
        thump.frequency.exponentialRampToValueAtTime(48, now + 0.18);
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.2);
        thump.connect(g);
        g.connect(this.sfxGain);
        thump.start(now);
        thump.stop(now + 0.22);
    }

    playCheckpoint() {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            [587.33, 880.0, 1174.66].forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                osc.type = 'sine';
                const t0 = now + i * 0.065;
                osc.frequency.setValueAtTime(freq, t0);
                g.gain.setValueAtTime(0.14, t0);
                g.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.34);
                osc.connect(g);
                g.connect(this.sfxGain);
                if (this.echoSend) g.connect(this.echoSend);
                osc.start(t0);
                osc.stop(t0 + 0.36);
            });
        }
    }

    playDeath() {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const flt = this.ctx.createBiquadFilter();
            const g = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(240, now);
            osc.frequency.exponentialRampToValueAtTime(52, now + 0.38);
            flt.type = 'lowpass';
            flt.frequency.setValueAtTime(680, now);
            flt.frequency.exponentialRampToValueAtTime(120, now + 0.38);
            g.gain.setValueAtTime(0.24, now);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
            osc.connect(flt);
            flt.connect(g);
            g.connect(this.sfxGain);
            osc.start(now);
            osc.stop(now + 0.44);
            this._playNoiseBurst(now, 0.28, 520, 1.0, 0.14, 'lowpass', this.sfxGain);
        }
    }

    playZoneEnter(type) {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        if (type === 'FAST') {
            osc.frequency.setValueAtTime(349.23, now);
            osc.frequency.exponentialRampToValueAtTime(880.0, now + 0.18);
        } else {
            osc.frequency.setValueAtTime(440.0, now);
            osc.frequency.exponentialRampToValueAtTime(196.0, now + 0.22);
        }
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.0006, now + 0.26);
        osc.connect(g);
        g.connect(this.sfxGain);
        if (this.echoSend) g.connect(this.echoSend);
        osc.start(now);
        osc.stop(now + 0.28);
    }

    playCoin() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        [1046.5, 1567.98].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            const t0 = now + i * 0.048;
            osc.frequency.setValueAtTime(freq, t0);
            g.gain.setValueAtTime(0.16, t0);
            g.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.30);
            osc.connect(g);
            g.connect(this.sfxGain);
            if (this.echoSend) g.connect(this.echoSend);
            osc.start(t0);
            osc.stop(t0 + 0.32);
        });
    }

    playPortalLocked() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        [261.63, 220.0].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            const t0 = now + i * 0.09;
            osc.frequency.setValueAtTime(freq, t0);
            g.gain.setValueAtTime(0.16, t0);
            g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.16);
            osc.connect(g);
            g.connect(this.sfxGain);
            osc.start(t0);
            osc.stop(t0 + 0.18);
        });
    }

    playLevelComplete() {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            [440.0, 587.33, 698.46, 880.0, 1174.66].forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                osc.type = 'sine';
                const t0 = now + i * 0.07;
                osc.frequency.setValueAtTime(freq, t0);
                g.gain.setValueAtTime(0.17, t0);
                g.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.56);
                osc.connect(g);
                g.connect(this.sfxGain);
                if (this.echoSend) g.connect(this.echoSend);
                osc.start(t0);
                osc.stop(t0 + 0.58);
            });
        }
    }

    playShiftTick(isMorphNow = false) {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(isMorphNow ? 587.33 : 880.0, now);
        if (isMorphNow) osc.frequency.exponentialRampToValueAtTime(392.0, now + 0.14);
        g.gain.setValueAtTime(isMorphNow ? 0.16 : 0.08, now);
        g.gain.exponentialRampToValueAtTime(0.0006, now + (isMorphNow ? 0.16 : 0.08));
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + (isMorphNow ? 0.18 : 0.09));
    }

    playHelperAssist() {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            [587.33, 739.99, 880.0, 1174.66].forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                osc.type = 'sine';
                const t0 = now + i * 0.05;
                osc.frequency.setValueAtTime(freq, t0);
                g.gain.setValueAtTime(0.16, t0);
                g.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.28);
                osc.connect(g);
                g.connect(this.sfxGain);
                if (this.echoSend) g.connect(this.echoSend);
                osc.start(t0);
                osc.stop(t0 + 0.30);
            });
        }
        this.voice.playCollectItem('HELPER');
    }

    playCountdownTick(isGo = false) {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = isGo ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(isGo ? 880.0 : 440.0, now);
        if (isGo) osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.18);
        g.gain.setValueAtTime(isGo ? 0.22 : 0.14, now);
        g.gain.exponentialRampToValueAtTime(0.0006, now + (isGo ? 0.36 : 0.16));
        osc.connect(g);
        g.connect(this.sfxGain);
        if (isGo && this.echoSend) g.connect(this.echoSend);
        osc.start(now);
        osc.stop(now + (isGo ? 0.38 : 0.18));
    }
}
