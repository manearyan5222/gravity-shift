/**
 * Text-Only Character Popup Message Manager.
 *
 * All voice MP3 recordings and browser TTS synthesis have been removed.
 * Approved Hindi (HI-001..HI-220) and Marathi (MR-001..MR-220) messages remain
 * intact in DialogueBank.js / MarnglishBank.js and appear via the customizable
 * mini-character speech bubble.
 *
 * Default: ON (one-time migration resets prior auto-OFF default to ON once;
 * toggling OFF in Settings persists afterward). Incoming messages cleanly
 * preempt the currently displayed message so the latest one always appears.
 */
export class VoiceManager {
    constructor(audioManager) {
        this.audio = audioManager;
        this.voiceGain = null;

        try {
            if (!localStorage.getItem('gs_popup_default_on_v2')) {
                localStorage.setItem('gs_popup_msgs', 'ON');
                localStorage.setItem('gs_popup_default_on_v2', '1');
            }
        } catch {
            // Ignore
        }

        this.popupEnabled = this._loadBool('gs_popup_msgs', true);
        // Keep volume/muted mirrors aligned so DialogueManager skips triggers when OFF
        this.volume = this.popupEnabled ? 1.0 : 0.0;
        this.muted = !this.popupEnabled;

        this.isSpeaking = false;
        this.currentPriority = 0;
        this.lastSpeakEndMs = 0;
        this.lastAnyVoiceMs = 0;
        this.playCount = 0;
        this.lastPlayedTag = null;
        this.onCaption = null;
        this._speakSeq = 0;
        this._hideTimer = null;
    }

    _loadBool(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            if (raw === null) return fallback;
            return raw === '1' || raw === 'ON' || raw === 'true';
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

    hasInstalledVoicePack() {
        return false;
    }

    attachContext() {}
    preload() {}

    _effectiveGain() {
        return 0;
    }

    setPopupEnabled(enabled) {
        this.popupEnabled = Boolean(enabled);
        this.volume = this.popupEnabled ? 1.0 : 0.0;
        this.muted = !this.popupEnabled;
        this._save('gs_popup_msgs', this.popupEnabled ? 'ON' : 'OFF');
        if (!this.popupEnabled) {
            this.stopCurrent();
        }
    }

    setVolume(val) {
        this.setPopupEnabled(Number(val) > 0.01);
    }

    setMuted(muted) {
        this.setPopupEnabled(!muted);
    }

    stopCurrent() {
        this._speakSeq += 1;
        if (this._hideTimer) {
            clearTimeout(this._hideTimer);
            this._hideTimer = null;
        }
        this.isSpeaking = false;
        this.currentPriority = 0;
    }

    playDialogueLine(lineObj, priority = 2, opts = {}) {
        if (!lineObj || !this.popupEnabled) return false;

        // Always preempt any active popup so the latest message displays immediately
        if (this._hideTimer) {
            clearTimeout(this._hideTimer);
            this._hideTimer = null;
        }

        const onPlayed = typeof opts.onPlayed === 'function' ? opts.onPlayed : null;
        const seq = ++this._speakSeq;
        this.isSpeaking = true;
        this.currentPriority = priority;
        this.lastAnyVoiceMs = performance.now();
        this.lastPlayedTag = lineObj.category;
        this.playCount += 1;

        const text = String(lineObj.text || '');
        // Comfortable reading time (5.5s – 9.5s)
        const durationSec = Math.max(5.5, Math.min(9.5, 4.0 + text.length * 0.075));

        if (this.onCaption) {
            this.onCaption(text, lineObj.tone, durationSec);
        }
        if (onPlayed) {
            onPlayed(lineObj);
        }

        this._hideTimer = setTimeout(() => {
            if (seq === this._speakSeq) {
                this.isSpeaking = false;
                this.currentPriority = 0;
                this.lastSpeakEndMs = performance.now();
                this._hideTimer = null;
            }
        }, Math.ceil(durationSec * 1000));

        return true;
    }

    playJump() {}
    playGravityShift() {}
    playCheckpoint() {}
    playRespawn() {}
    playVictory() {}
}
