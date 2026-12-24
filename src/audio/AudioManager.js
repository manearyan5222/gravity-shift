import { VoiceManager } from './VoiceManager.js';

/**
 * Procedural Web Audio API synthesizer for adaptive multi-layer space synthwave music,
 * gameplay/UI/multiplayer SFX, and coordinated character voice lines.
 * Zero external copyrighted audio dependencies; obeys strict browser autoplay unlock rules.
 */
export class AudioManager {
    constructor() {
        this.ctx = null;
        this.musicGain = null;
        this.sfxGain = null;

        this.musicVolume = this._loadNumber('gs_music_vol', 0.45);
        this.sfxVolume = this._loadNumber('gs_sfx_vol', 0.75);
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

    unlock() {
        if (this.isShutdown || this.isSuspended || (typeof document !== 'undefined' && document.hidden)) {
            return;
        }
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            this.ctx = new AudioCtx();

            this.compressor = this.ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -14;
            this.compressor.knee.value = 18;
            this.compressor.ratio.value = 4;
            this.compressor.attack.value = 0.005;
            this.compressor.release.value = 0.14;
            this.compressor.connect(this.ctx.destination);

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
        return this.musicMuted ? 0 : this.musicVolume * 0.62;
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
        for (const node of [this.musicGain, this.sfxGain, this.voice?.voiceGain]) {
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
        if (this.musicGain?.gain) {
            const mv = this._effectiveMusicGain();
            this.musicGain.gain.cancelScheduledValues(now);
            this.musicGain.gain.value = mv;
            this.musicGain.gain.setValueAtTime(mv, now);
        }
        if (this.sfxGain?.gain) {
            const sv = this._effectiveSfxGain();
            this.sfxGain.gain.cancelScheduledValues(now);
            this.sfxGain.gain.value = sv;
            this.sfxGain.gain.setValueAtTime(sv, now);
        }
        if (this.voice?.voiceGain?.gain) {
            const vv = this.voice._effectiveGain();
            this.voice.voiceGain.gain.cancelScheduledValues(now);
            this.voice.voiceGain.gain.value = vv;
            this.voice.voiceGain.gain.setValueAtTime(vv, now);
        }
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

    _startAdaptiveSoundtrack() {
        if (!this.ctx || this.musicStarted) return;
        this.musicStarted = true;

        // 125 BPM 8th-note groove (240ms step)
        // Progression: Am -> F -> C -> G (synthwave minor drive)
        const progressions = [
            { root: 110.0, chord: [220.0, 261.63, 329.63, 440.0] }, // Am
            { root: 87.31, chord: [174.61, 220.0, 261.63, 349.23] }, // Fmaj7
            { root: 130.81, chord: [261.63, 329.63, 392.0, 523.25] }, // C
            { root: 98.0, chord: [196.0, 246.94, 293.66, 392.0] }, // G
        ];

        const tickStep = () => {
            if (this.isShutdown || this.isSuspended || !this.ctx || this.ctx.state !== 'running') return;
            if (typeof document !== 'undefined' && document.hidden) return;
            if (this.musicMuted || this.musicVolume <= 0.01) return;

            const now = this.ctx.currentTime;
            const barIdx = Math.floor(this.seqStep / 8) % progressions.length;
            const beatStep = this.seqStep % 8;
            const prog = progressions[barIdx];
            this.seqStep++;

            // Pad chord at start of every bar
            if (beatStep === 0) {
                prog.chord.slice(0, 3).forEach((freq, idx) => {
                    const osc = this.ctx.createOscillator();
                    const filter = this.ctx.createBiquadFilter();
                    const gain = this.ctx.createGain();
                    osc.type = idx === 0 ? 'triangle' : 'sine';
                    osc.frequency.setValueAtTime(freq * 0.5, now);
                    filter.type = 'lowpass';
                    filter.frequency.setValueAtTime(this.intensity === 'DANGER' ? 950 : 620, now);
                    const amp = this.intensity === 'VICTORY' ? 0.18 : 0.13;
                    gain.gain.setValueAtTime(0.0001, now);
                    gain.gain.linearRampToValueAtTime(amp, now + 0.25);
                    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
                    osc.connect(filter);
                    filter.connect(gain);
                    gain.connect(this.musicGain);
                    osc.start(now);
                    osc.stop(now + 1.9);
                });
            }

            // Gentle audible synth melody even on Menu & Victory
            if (this.intensity === 'MENU' || this.intensity === 'VICTORY') {
                if (beatStep % 2 === 0) {
                    const mFreq = prog.chord[(beatStep / 2) % prog.chord.length];
                    const mel = this.ctx.createOscillator();
                    const melGain = this.ctx.createGain();
                    mel.type = 'triangle';
                    mel.frequency.setValueAtTime(mFreq, now);
                    melGain.gain.setValueAtTime(0.09, now);
                    melGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
                    mel.connect(melGain);
                    melGain.connect(this.musicGain);
                    mel.start(now);
                    mel.stop(now + 0.38);
                }
            }

            // Energetic driving bassline + kick pulse in ACTIVE & DANGER modes
            if (this.intensity === 'ACTIVE' || this.intensity === 'DANGER') {
                if (beatStep === 0 || beatStep === 4) {
                    const kick = this.ctx.createOscillator();
                    const kickGain = this.ctx.createGain();
                    kick.type = 'sine';
                    kick.frequency.setValueAtTime(145, now);
                    kick.frequency.exponentialRampToValueAtTime(42, now + 0.14);
                    kickGain.gain.setValueAtTime(this.intensity === 'DANGER' ? 0.36 : 0.28, now);
                    kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
                    kick.connect(kickGain);
                    kickGain.connect(this.musicGain);
                    kick.start(now);
                    kick.stop(now + 0.17);
                }

                const bassOsc = this.ctx.createOscillator();
                const bassFilter = this.ctx.createBiquadFilter();
                const bassGain = this.ctx.createGain();
                const octaveJump = (this.intensity === 'DANGER' && beatStep % 2 === 1) ? 1.0 : 0.5;
                bassOsc.type = 'sawtooth';
                bassOsc.frequency.setValueAtTime(prog.root * octaveJump, now);
                bassFilter.type = 'lowpass';
                bassFilter.frequency.setValueAtTime(this.intensity === 'DANGER' ? 680 : 520, now);
                bassGain.gain.setValueAtTime(0.22, now);
                bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
                bassOsc.connect(bassFilter);
                bassFilter.connect(bassGain);
                bassGain.connect(this.musicGain);
                bassOsc.start(now);
                bassOsc.stop(now + 0.2);

                // Cosmic arpeggio melody
                const arpFreq = prog.chord[beatStep % prog.chord.length] * (this.intensity === 'DANGER' ? 1.5 : 1.0);
                const arp = this.ctx.createOscillator();
                const arpGain = this.ctx.createGain();
                arp.type = 'triangle';
                arp.frequency.setValueAtTime(arpFreq, now);
                arpGain.gain.setValueAtTime(this.intensity === 'DANGER' ? 0.14 : 0.11, now);
                arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
                arp.connect(arpGain);
                arpGain.connect(this.musicGain);
                arp.start(now);
                arp.stop(now + 0.18);
            }

            // Soft crisp rhythmic pulse on offbeats in ACTIVE / DANGER
            if ((this.intensity === 'ACTIVE' && beatStep % 4 === 2) || (this.intensity === 'DANGER' && beatStep % 2 === 1)) {
                const tickOsc = this.ctx.createOscillator();
                const tickGain = this.ctx.createGain();
                tickOsc.type = 'square';
                tickOsc.frequency.setValueAtTime(this.intensity === 'DANGER' ? 1400 : 980, now);
                tickGain.gain.setValueAtTime(0.025, now);
                tickGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.04);
                tickOsc.connect(tickGain);
                tickGain.connect(this.musicGain);
                tickOsc.start(now);
                tickOsc.stop(now + 0.045);
            }
        };

        tickStep();
        this.musicTimer = setInterval(tickStep, 240);
    }

    playMenuClick() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(560, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.05);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.065);
    }

    playJump() {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(210, now);
            osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
            gain.gain.setValueAtTime(0.24, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(now);
            osc.stop(now + 0.17);
        }
        this.voice.playJump();
    }

    playLand(intensity = 1) {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const vol = Math.min(0.32, 0.1 + intensity * 0.02);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(135, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.13);
    }

    playBounce() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.24);
        gain.gain.setValueAtTime(0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.29);
    }

    playGravitySwitch(directionId = 'UP') {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            const osc1 = this.ctx.createOscillator();
            const osc2 = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc1.type = 'sawtooth';
            osc2.type = 'sine';
            osc1.frequency.setValueAtTime(160, now);
            osc1.frequency.exponentialRampToValueAtTime(640, now + 0.22);
            osc2.frequency.setValueAtTime(480, now);
            osc2.frequency.exponentialRampToValueAtTime(240, now + 0.28);

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(1600, now);
            filter.frequency.exponentialRampToValueAtTime(420, now + 0.32);

            gain.gain.setValueAtTime(0.28, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

            osc1.connect(filter);
            osc2.connect(filter);
            filter.connect(gain);
            gain.connect(this.sfxGain);

            osc1.start(now);
            osc2.start(now);
            osc1.stop(now + 0.35);
            osc2.stop(now + 0.35);
        }
        this.voice.playGravityShift(directionId);
    }

    playHazardWarning() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        [680, 920].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            const t0 = now + i * 0.07;
            osc.frequency.setValueAtTime(freq, t0);
            gain.gain.setValueAtTime(0.14, t0);
            gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06);
            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(t0);
            osc.stop(t0 + 0.065);
        });
    }

    playPlatformBreak() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const bufferSize = this.ctx.sampleRate * 0.22;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900, now);
        filter.Q.value = 1.8;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        noise.start(now);
    }

    playCheckpoint() {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            const notes = [523.25, 659.25, 783.99];
            notes.forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + i * 0.06);
                gain.gain.setValueAtTime(0.18, now + i * 0.06);
                gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.24);
                osc.connect(gain);
                gain.connect(this.sfxGain);
                osc.start(now + i * 0.06);
                osc.stop(now + i * 0.06 + 0.25);
            });
        }
        this.voice.playCheckpoint();
    }

    playDeath() {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(280, now);
            osc.frequency.exponentialRampToValueAtTime(55, now + 0.42);

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(800, now);
            filter.frequency.exponentialRampToValueAtTime(140, now + 0.42);

            gain.gain.setValueAtTime(0.28, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(now);
            osc.stop(now + 0.45);
        }
        this.voice.playRespawn();
    }

    playZoneEnter(type) {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        if (type === 'FAST') {
            osc.frequency.setValueAtTime(280, now);
            osc.frequency.exponentialRampToValueAtTime(680, now + 0.16);
        } else {
            osc.frequency.setValueAtTime(420, now);
            osc.frequency.exponentialRampToValueAtTime(160, now + 0.22);
        }
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.25);
    }

    playCoin() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        [880, 1318.5].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            const t0 = now + i * 0.055;
            osc.frequency.setValueAtTime(freq, t0);
            gain.gain.setValueAtTime(0.22, t0);
            gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(t0);
            osc.stop(t0 + 0.23);
        });
    }

    playPortalLocked() {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        [220, 175].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            const t0 = now + i * 0.09;
            osc.frequency.setValueAtTime(freq, t0);
            gain.gain.setValueAtTime(0.2, t0);
            gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(t0);
            osc.stop(t0 + 0.15);
        });
    }

    playLevelComplete() {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
            notes.forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                const t0 = now + i * 0.075;
                osc.frequency.setValueAtTime(freq, t0);
                gain.gain.setValueAtTime(0.22, t0);
                gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.48);
                osc.connect(gain);
                gain.connect(this.sfxGain);
                osc.start(t0);
                osc.stop(t0 + 0.5);
            });
        }
        this.voice.playVictory();
    }

    playShiftTick(isMorphNow = false) {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = isMorphNow ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(isMorphNow ? 520 : 760, now);
        if (isMorphNow) {
            osc.frequency.exponentialRampToValueAtTime(340, now + 0.12);
        }
        gain.gain.setValueAtTime(isMorphNow ? 0.18 : 0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (isMorphNow ? 0.14 : 0.07));
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + (isMorphNow ? 0.15 : 0.08));
    }

    playHelperAssist() {
        if (this._sfxEnabled()) {
            const now = this.ctx.currentTime;
            [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                const t0 = now + i * 0.05;
                osc.frequency.setValueAtTime(freq, t0);
                gain.gain.setValueAtTime(0.2, t0);
                gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
                osc.connect(gain);
                gain.connect(this.sfxGain);
                osc.start(t0);
                osc.stop(t0 + 0.24);
            });
        }
        this.voice.playCheckpoint();
    }

    playCountdownTick(isGo = false) {
        if (!this._sfxEnabled()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = isGo ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
        if (isGo) {
            osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.18);
        }
        gain.gain.setValueAtTime(isGo ? 0.24 : 0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.32 : 0.14));
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + (isGo ? 0.34 : 0.15));
    }
}
