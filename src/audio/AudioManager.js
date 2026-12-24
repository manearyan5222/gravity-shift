import { VoiceManager } from './VoiceManager.js';

/**
 * "Celestial Drift" — Original Web Audio API cosmic soundtrack, shared space echo bus,
 * tactile layered SFX, and coordinated "NOVA" crystalline companion voice.
 * Key: D Dorian (Dm9 -> Bbmaj7 -> C6/9 -> Am7) at 118 BPM (16-step groove).
 * Zero copyrighted external assets; strict browser autoplay & background hard-mute safety.
 */
export class AudioManager {
    constructor() {
        this.ctx = null;
        this.musicGain = null;
        this.sfxGain = null;
        this.echoSend = null;
        this.noiseBuffer = null;

        this.musicVolume = this._loadNumber('gs_music_vol', 0.48);
        this.sfxVolume = this._loadNumber('gs_sfx_vol', 0.78);
        this.musicMuted = this._loadBool('gs_music_mute', false);
        this.sfxMuted = this._loadBool('gs_sfx_mute', false);

        this.voice = new VoiceManager(this);

        this.musicStarted = false;
        this.musicTimer = null;
        this.isSuspended = false;
        this.isShutdown = false;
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
        const len = Math.floor(ctx.sampleRate * 0.6);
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
            this.compressor.ratio.value = 4;
            this.compressor.attack.value = 0.004;
            this.compressor.release.value = 0.16;
            this.compressor.connect(this.ctx.destination);

            // Shared warm outer-space feedback echo bus (gives music, SFX & voice lush depth)
            this.echoSend = this.ctx.createGain();
            this.echoSend.gain.value = 0.30;
            this.echoDelay = this.ctx.createDelay(1.0);
            this.echoDelay.delayTime.value = 0.381; // dotted 8th at ~118 BPM
            this.echoFilter = this.ctx.createBiquadFilter();
            this.echoFilter.type = 'lowpass';
            this.echoFilter.frequency.value = 1950;
            this.echoFeedback = this.ctx.createGain();
            this.echoFeedback.gain.value = 0.32;

            this.echoSend.connect(this.echoDelay);
            this.echoDelay.connect(this.echoFilter);
            this.echoFilter.connect(this.echoFeedback);
            this.echoFeedback.connect(this.echoDelay);
            this.echoFilter.connect(this.compressor);

            this.musicGain = this.ctx.createGain();
            this.musicGain.gain.value = this._effectiveMusicGain();
            this.musicGain.connect(this.compressor);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = this._effectiveSfxGain();
            this.sfxGain.connect(this.compressor);

            this.voice.attachContext(this.ctx, this.compressor);
        }

        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }

        if (!this.musicStarted) {
            this._startAdaptiveSoundtrack();
        }
    }

    _effectiveMusicGain() {
        return this.musicMuted ? 0 : this.musicVolume * 0.60;
    }

    _effectiveSfxGain() {
        return this.sfxMuted ? 0 : this.sfxVolume * 0.78;
    }

    _sfxEnabled() {
        return Boolean(this.ctx && !this.sfxMuted && this.sfxVolume > 0.01);
    }

    setMusicVolume(val) {
        this.musicVolume = Math.max(0, Math.min(1, val));
        this._save('gs_music_vol', this.musicVolume);
        if (this.musicGain && this.ctx) {
            this.musicGain.gain.setTargetAtTime(this._effectiveMusicGain(), this.ctx.currentTime, 0.05);
        }
        if (this.echoSend && this.ctx) {
            const anyAudible = (!this.musicMuted && this.musicVolume > 0.01) || (!this.sfxMuted && this.sfxVolume > 0.01) || (!this.voice.muted && this.voice.volume > 0.01);
            this.echoSend.gain.setTargetAtTime(anyAudible ? 0.30 : 0, this.ctx.currentTime, 0.05);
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

    setVoiceVolume(val) {
        this.voice.setVolume(val);
    }

    setVoiceMuted(muted) {
        this.voice.setMuted(muted);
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
        setNow(this.sfxGain, this._effectiveSfxGain());
        setNow(this.voice?.voiceGain, this.voice._effectiveGain());
        setNow(this.echoSend, 0.30);
        setNow(this.echoFeedback, 0.32);
    }

    suspendAll() {
        this.isSuspended = true;
        if (this.musicTimer) {
            clearInterval(this.musicTimer);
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
        if (this.musicTimer) {
            clearInterval(this.musicTimer);
            this.musicTimer = null;
        }
        this.musicStarted = false;
        this._hardMuteOutputs();
        if (this.compressor) {
            try {
                this.compressor.disconnect();
            } catch {
                // Ignore
            }
            this.compressor = null;
        }
        if (this.ctx) {
            try {
                this.ctx.close().catch(() => {});
            } catch {
                // Ignore
            }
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

        // 118 BPM 16th-note groove (~127ms per step)
        // Unique dreamy cosmic progression: Dm9 -> Bbmaj7 -> C6/9 -> Am7
        const bars = [
            { root: 73.42, bassAlt: 110.0, pad: [146.83, 220.0, 261.63, 329.63], arp: [293.66, 349.23, 440.0, 523.25, 659.25, 523.25, 440.0, 349.23] },
            { root: 58.27, bassAlt: 87.31, pad: [116.54, 174.61, 220.0, 293.66], arp: [233.08, 293.66, 349.23, 440.0, 587.33, 440.0, 349.23, 293.66] },
            { root: 65.41, bassAlt: 98.0,  pad: [130.81, 196.0, 220.0, 293.66], arp: [261.63, 329.63, 392.0, 440.0, 587.33, 440.0, 392.0, 329.63] },
            { root: 55.0,  bassAlt: 82.41, pad: [110.0,  164.81, 196.0, 261.63], arp: [220.0, 261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 261.63] },
        ];
        // Singing cosmic lead motif across 4 bars (step -> freq)
        const leadMotifs = [
            { 0: 587.33, 6: 659.25, 10: 523.25, 14: 440.0 },
            { 0: 587.33, 4: 698.46, 8: 659.25,  12: 440.0 },
            { 0: 523.25, 6: 587.33, 10: 659.25, 12: 783.99 },
            { 0: 659.25, 6: 523.25, 10: 440.0,  14: 392.0 },
        ];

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

            // 1. Lush detuned analog space pad at start of each bar
            if (s === 0) {
                bar.pad.forEach((freq, idx) => {
                    const oscA = this.ctx.createOscillator();
                    const oscB = this.ctx.createOscillator();
                    const flt = this.ctx.createBiquadFilter();
                    const g = this.ctx.createGain();
                    oscA.type = idx === 0 ? 'triangle' : 'sine';
                    oscB.type = 'sine';
                    oscA.frequency.setValueAtTime(freq, now);
                    oscB.frequency.setValueAtTime(freq * 1.0045, now); // silky chorus detune
                    flt.type = 'lowpass';
                    flt.frequency.setValueAtTime(isDanger ? 1400 : (isMenu ? 720 : 980), now);
                    flt.frequency.exponentialRampToValueAtTime(isDanger ? 760 : 480, now + 2.0);
                    const amp = isVictory ? 0.095 : (isMenu ? 0.08 : 0.068);
                    g.gain.setValueAtTime(0.0001, now);
                    g.gain.linearRampToValueAtTime(amp, now + 0.34);
                    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
                    oscA.connect(flt);
                    oscB.connect(flt);
                    flt.connect(g);
                    g.connect(this.musicGain);
                    if (isMenu || isVictory) g.connect(this.echoSend);
                    oscA.start(now);
                    oscB.start(now);
                    oscA.stop(now + 2.15);
                    oscB.stop(now + 2.15);
                });
            }

            // 2. Floating starlight glass chimes on Menu & Victory
            if ((isMenu || isVictory) && s % 4 === 0) {
                const f = bar.arp[(s / 2) % bar.arp.length] * (isVictory ? 2 : 1);
                const osc = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(f, now);
                g.gain.setValueAtTime(0.0001, now);
                g.gain.linearRampToValueAtTime(isVictory ? 0.09 : 0.065, now + 0.015);
                g.gain.exponentialRampToValueAtTime(0.0005, now + 0.72);
                osc.connect(g);
                g.connect(this.musicGain);
                g.connect(this.echoSend);
                osc.start(now);
                osc.stop(now + 0.75);
            }

            // 3. Driving cosmic groove in ACTIVE & DANGER
            if (isActive || isDanger) {
                // Warm punchy kick (4-on-the-floor + syncopated kick in DANGER)
                if (s === 0 || s === 4 || s === 8 || s === 12 || (isDanger && s === 14)) {
                    const k = this.ctx.createOscillator();
                    const kg = this.ctx.createGain();
                    k.type = 'sine';
                    k.frequency.setValueAtTime(140, now);
                    k.frequency.exponentialRampToValueAtTime(42, now + 0.13);
                    kg.gain.setValueAtTime(isDanger ? 0.34 : 0.28, now);
                    kg.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);
                    k.connect(kg);
                    kg.connect(this.musicGain);
                    k.start(now);
                    k.stop(now + 0.2);
                }

                // Soft silky clap / rim on beats 2 & 4
                if (s === 4 || s === 12) {
                    this._playNoiseBurst(now, 0.09, 1350, 1.2, isDanger ? 0.12 : 0.085, 'bandpass', this.musicGain);
                }

                // Brushed airy hi-hats (zero ugly square-wave buzz!)
                if (s % 2 === 0 || (isDanger && s % 2 === 1)) {
                    const openHat = s === 6 || s === 14;
                    this._playNoiseBurst(now, openHat ? 0.11 : 0.04, 6800, 1.0, openHat ? 0.055 : 0.032, 'highpass', this.musicGain);
                }

                // Plucked melodic bassline with sub weight
                if (s % 2 === 0) {
                    const bassNote = s === 6 || s === 14 ? bar.bassAlt : bar.root;
                    const sub = this.ctx.createOscillator();
                    const pluck = this.ctx.createOscillator();
                    const bf = this.ctx.createBiquadFilter();
                    const bg = this.ctx.createGain();
                    sub.type = 'sine';
                    pluck.type = 'triangle';
                    sub.frequency.setValueAtTime(bassNote, now);
                    pluck.frequency.setValueAtTime(bassNote * 2, now);
                    bf.type = 'lowpass';
                    bf.frequency.setValueAtTime(isDanger ? 920 : 620, now);
                    bf.frequency.exponentialRampToValueAtTime(160, now + 0.18);
                    bg.gain.setValueAtTime(0.21, now);
                    bg.gain.exponentialRampToValueAtTime(0.0008, now + 0.21);
                    sub.connect(bf);
                    pluck.connect(bf);
                    bf.connect(bg);
                    bg.connect(this.musicGain);
                    sub.start(now);
                    pluck.start(now);
                    sub.stop(now + 0.22);
                    pluck.stop(now + 0.22);
                }

                // Glassy delayed space arpeggio
                if (isDanger || s % 2 === 0) {
                    const af = bar.arp[s % bar.arp.length] * (isDanger ? 1.5 : 1.0);
                    const ao = this.ctx.createOscillator();
                    const ag = this.ctx.createGain();
                    ao.type = 'sine';
                    ao.frequency.setValueAtTime(af, now);
                    ag.gain.setValueAtTime(isDanger ? 0.068 : 0.052, now);
                    ag.gain.exponentialRampToValueAtTime(0.0005, now + 0.2);
                    ao.connect(ag);
                    ag.connect(this.musicGain);
                    if (s % 4 === 2) ag.connect(this.echoSend);
                    ao.start(now);
                    ao.stop(now + 0.22);
                }

                // Singing cosmic lead motif
                const leadF = leadMotifs[barIdx][s];
                if (leadF) {
                    const lo = this.ctx.createOscillator();
                    const lf = this.ctx.createBiquadFilter();
                    const lg = this.ctx.createGain();
                    lo.type = 'triangle';
                    lo.frequency.setValueAtTime(leadF, now);
                    lf.type = 'lowpass';
                    lf.frequency.setValueAtTime(2200, now);
                    lf.frequency.exponentialRampToValueAtTime(850, now + 0.45);
                    lg.gain.setValueAtTime(0.0001, now);
                    lg.gain.linearRampToValueAtTime(isDanger ? 0.1 : 0.08, now + 0.02);
                    lg.gain.exponentialRampToValueAtTime(0.0005, now + 0.48);
                    lo.connect(lf);
                    lf.connect(lg);
                    lg.connect(this.musicGain);
                    lg.connect(this.echoSend);
                    lo.start(now);
                    lo.stop(now + 0.5);
                }
            }
        };

        tickStep();
        this.musicTimer = setInterval(tickStep, 127); // ~118 BPM 16th-note pulse
    }

    playMenuClick() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(698.46, now);
        osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.045);
        g.gain.setValueAtTime(0.095, now);
        g.gain.exponentialRampToValueAtTime(0.0006, now + 0.075);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.08);
    }

    playJump() {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            // Warm thruster thump + silky air puff
            const sub = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(165, now);
            sub.frequency.exponentialRampToValueAtTime(420, now + 0.14);
            g.gain.setValueAtTime(0.21, now);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.17);
            sub.connect(g);
            g.connect(this.sfxGain);
            sub.start(now);
            sub.stop(now + 0.18);
            this._playNoiseBurst(now, 0.14, 1100, 1.1, 0.075, 'bandpass', this.sfxGain);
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
        const g = this.ctx.createGain();
        osc.type = 'sine';
        ov.type = 'triangle';
        osc.frequency.setValueAtTime(196, now);
        osc.frequency.exponentialRampToValueAtTime(784, now + 0.22);
        ov.frequency.setValueAtTime(392, now);
        ov.frequency.exponentialRampToValueAtTime(1174, now + 0.22);
        const og = this.ctx.createGain();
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

    playGravitySwitch(directionId = 'UP') {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            // Smooth magnetic warp whoosh + sub pulse (zero harsh buzzing!)
            const up = directionId === 'UP' || directionId === 'FORWARD';
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(up ? 140 : 320, now);
            osc.frequency.exponentialRampToValueAtTime(up ? 520 : 96, now + 0.24);
            g.gain.setValueAtTime(0.22, now);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
            osc.connect(g);
            g.connect(this.sfxGain);
            if (this.echoSend) g.connect(this.echoSend);
            osc.start(now);
            osc.stop(now + 0.3);
            this._playNoiseBurst(now, 0.22, up ? 1800 : 780, 1.5, 0.09, 'bandpass', this.sfxGain);
        }
        this.voice.playGravityShift(directionId);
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
        this.voice.playCheckpoint();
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
        this.voice.playRespawn();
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
        // Crisp glassy diamond-coin sparkle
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
        this.voice.playVictory();
    }

    playShiftTick(isMorphNow = false) {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(isMorphNow ? 587.33 : 880.0, now);
        if (isMorphNow) {
            osc.frequency.exponentialRampToValueAtTime(392.0, now + 0.14);
        }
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
        this.voice.playCheckpoint();
    }

    playCountdownTick(isGo = false) {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = isGo ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(isGo ? 880.0 : 440.0, now);
        if (isGo) {
            osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.18);
        }
        g.gain.setValueAtTime(isGo ? 0.22 : 0.14, now);
        g.gain.exponentialRampToValueAtTime(0.0006, now + (isGo ? 0.36 : 0.16));
        osc.connect(g);
        g.connect(this.sfxGain);
        if (isGo && this.echoSend) g.connect(this.echoSend);
        osc.start(now);
        osc.stop(now + (isGo ? 0.38 : 0.18));
    }
}
