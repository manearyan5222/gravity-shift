import { CHARACTER_VOICE_LINES, VOICE_CATEGORY_IDS } from './CharacterVoiceBank.js';
import { USER_VOICE_BANKS } from './UserVoiceBanks.js';

const ALL_BANKS = {
    english: {
        lines: CHARACTER_VOICE_LINES,
        categories: VOICE_CATEGORY_IDS,
    },
    hindi: USER_VOICE_BANKS.hindi,
    marathi: USER_VOICE_BANKS.marathi,
};

const LINE_BY_ID_BY_LANG = {
    english: new Map(CHARACTER_VOICE_LINES.map((l) => [l.id, l])),
    hindi: new Map(USER_VOICE_BANKS.hindi.lines.map((l) => [l.id, l])),
    marathi: new Map(USER_VOICE_BANKS.marathi.lines.map((l) => [l.id, l])),
};

const CATEGORY_FALLBACK = {
    WELCOME_START: ['GRAVITY_SWITCH', 'JUMP_MOVE', 'COLLECT_ITEM'],
    TUTORIAL_STEP: ['WELCOME_START', 'GRAVITY_SWITCH', 'COLLECT_ITEM'],
    GRAVITY_SWITCH: ['JUMP_MOVE', 'DANGER_NEAR_MISS', 'WELCOME_START'],
    JUMP_MOVE: ['GRAVITY_SWITCH', 'COLLECT_ITEM', 'WELCOME_START'],
    COLLECT_ITEM: ['GRAVITY_SWITCH', 'JUMP_MOVE', 'UNLOCK_LEVEL'],
    DANGER_NEAR_MISS: ['TAKING_DAMAGE', 'GRAVITY_SWITCH', 'RESTART'],
    TAKING_DAMAGE: ['RESTART', 'DANGER_NEAR_MISS', 'GAME_OVER'],
    RESTART: ['TAKING_DAMAGE', 'GAME_OVER', 'DANGER_NEAR_MISS'],
    GAME_OVER: ['RESTART', 'TAKING_DAMAGE'],
    UNLOCK_LEVEL: ['LEVEL_COMPLETE', 'VICTORY', 'COLLECT_ITEM'],
    LEVEL_COMPLETE: ['VICTORY', 'UNLOCK_LEVEL'],
    VICTORY: ['LEVEL_COMPLETE', 'UNLOCK_LEVEL'],
};

function normalizeVoiceLang(raw) {
    const val = String(raw || '').trim().toLowerCase();
    if (val === 'marathi' || val === 'marnglish' || val === 'mr') return 'marathi';
    if (val === 'hindi' || val === 'hinglish' || val === 'hi') return 'hindi';
    return 'english';
}

const LINE_BY_ID = new Map([
    ...CHARACTER_VOICE_LINES.map((l) => [l.id, l]),
    ...USER_VOICE_BANKS.hindi.lines.map((l) => [l.id, l]),
    ...USER_VOICE_BANKS.marathi.lines.map((l) => [l.id, l]),
]);

const CATEGORY_COOLDOWNS_MS = {
    WELCOME_START: 3000,
    TUTORIAL_STEP: 200,
    GRAVITY_SWITCH: 4200,
    JUMP_MOVE: 11000,
    COLLECT_ITEM: 5500,
    DANGER_NEAR_MISS: 5500,
    TAKING_DAMAGE: 2200,
    LEVEL_COMPLETE: 1000,
    VICTORY: 1000,
    GAME_OVER: 1000,
    RESTART: 2200,
    UNLOCK_LEVEL: 1500,
};

const MAX_DECODED_BUFFERS = 28;

function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
    }
    return copy;
}

/**
 * Character Voice Acting & Popup Caption Manager.
 *
 * Plays VoiceStudio-generated static MP3 voice lines (`assets/voice/pilot/*.mp3`)
 * with Web Audio comms EQ + ducking, fallback HTMLAudioElement playback, autoplay
 * unlock queueing, per-category shuffle bags, cooldowns, and strict single-channel
 * priority arbitration. Preserves Hindi/Marathi MiniCharacterBubble popup captions.
 */
export class VoiceManager {
    constructor(audioManager) {
        this.audio = audioManager;
        this.ctx = null;
        this.voiceGain = null;
        this.commsFilter = null;
        this.presenceFilter = null;

        try {
            if (!localStorage.getItem('gs_popup_default_on_v2')) {
                localStorage.setItem('gs_popup_msgs', 'ON');
                localStorage.setItem('gs_popup_default_on_v2', '1');
            }
        } catch {
            // Ignore
        }

        this.volume = this._loadNumber('gs_voice_vol', 0.85);
        this.muted = this._loadBool('gs_voice_mute', false);
        this.popupEnabled = this._loadBool('gs_popup_msgs', true);
        this.englishCaptions = this._loadBool('gs_english_captions', true);
        this.language = normalizeVoiceLang(this._loadString('gs_dialogue_lang', 'english'));

        this.isSpeaking = false;
        this.currentPriority = 0;
        this.lastSpeakEndMs = 0;
        this.lastAnyVoiceMs = 0;
        this.playCount = 0;
        this.lastPlayedTag = null;
        this.lastPlayedId = null;
        this.lastAudioTriggeredAtMs = 0;
        this.onCaption = null;

        this._speakSeq = 0;
        this._hideTimer = null;
        this._activeSource = null;
        this._activeHtmlAudio = null;
        this._pendingClip = null;
        this._preloaded = false;

        this._bufferCache = new Map();
        this._inflightDecodes = new Map();
        this._categoryBags = new Map();
        this._categoryCooldownUntil = new Map();
        this._lastLineByCategory = new Map();
        this._globalUsedIds = {
            hindi: this._loadUsedSet('gs_voice_used_hindi_v1'),
            marathi: this._loadUsedSet('gs_voice_used_marathi_v1'),
            english: this._loadUsedSet('gs_voice_used_english_v1'),
        };
        this._cycleCount = {
            hindi: this._loadNumber('gs_voice_cycle_hindi_v1', 1),
            marathi: this._loadNumber('gs_voice_cycle_marathi_v1', 1),
            english: this._loadNumber('gs_voice_cycle_english_v1', 1),
        };
    }

    _loadString(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw === null ? fallback : raw;
        } catch {
            return fallback;
        }
    }

    _loadUsedSet(key) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return new Set();
            const arr = JSON.parse(raw);
            return Array.isArray(arr) ? new Set(arr) : new Set();
        } catch {
            return new Set();
        }
    }

    _saveUsedSet(lang) {
        try {
            const set = this._globalUsedIds[lang];
            if (set) {
                localStorage.setItem(`gs_voice_used_${lang}_v1`, JSON.stringify([...set]));
                localStorage.setItem(`gs_voice_cycle_${lang}_v1`, String(this._cycleCount[lang] || 1));
            }
        } catch {
            // Ignore
        }
    }

    setLanguage(raw) {
        const next = normalizeVoiceLang(raw);
        this.language = next;
        this._categoryBags.clear();
        this._categoryCooldownUntil.clear();
        this._save('gs_dialogue_lang', next);
        return next;
    }

    getUnusedStats(lang = this.language) {
        const k = normalizeVoiceLang(lang);
        const bank = ALL_BANKS[k] || ALL_BANKS.english;
        const used = this._globalUsedIds[k] || new Set();
        const total = bank.lines.length;
        const played = [...used].filter((id) => LINE_BY_ID_BY_LANG[k].has(id)).length;
        return { lang: k, total, played, remaining: Math.max(0, total - played), cycle: this._cycleCount[k] || 1 };
    }

    _markClipUsed(lineId, lang = this.language) {
        const k = normalizeVoiceLang(lang);
        const bank = ALL_BANKS[k] || ALL_BANKS.english;
        let used = this._globalUsedIds[k];
        if (!used) {
            used = new Set();
            this._globalUsedIds[k] = used;
        }
        used.add(lineId);
        // Only reset cycle after EVERY clip in this language has played once!
        if (used.size >= bank.lines.length) {
            used.clear();
            this._cycleCount[k] = (this._cycleCount[k] || 1) + 1;
        }
        this._saveUsedSet(k);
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
        return CHARACTER_VOICE_LINES.length > 0;
    }

    attachContext(ctx, outputNode) {
        if (!ctx || !outputNode || this.ctx === ctx) return;
        this.ctx = ctx;

        this.commsFilter = ctx.createBiquadFilter();
        this.commsFilter.type = 'highpass';
        this.commsFilter.frequency.value = 115;

        this.presenceFilter = ctx.createBiquadFilter();
        this.presenceFilter.type = 'peaking';
        this.presenceFilter.frequency.value = 2500;
        this.presenceFilter.Q.value = 1.1;
        this.presenceFilter.gain.value = 1.6;

        this.voiceGain = ctx.createGain();
        this.voiceGain.gain.value = this._effectiveGain();

        this.commsFilter.connect(this.presenceFilter);
        this.presenceFilter.connect(this.voiceGain);
        this.voiceGain.connect(outputNode);
    }

    onAudioUnlocked() {
        if (!this._isVoiceAudible()) {
            this._pendingClip = null;
            return;
        }
        if (!this._preloaded) {
            this._preloaded = true;
            const bank = ALL_BANKS[this.language] || ALL_BANKS.english;
            this.preload(bank.lines.slice(0, 5).map((l) => l.id));
        }
        if (this._pendingClip) {
            const pending = this._pendingClip;
            this._pendingClip = null;
            if ((performance.now() - pending.queuedAt) < 8000) {
                this._startVoiceLine(pending.lineObj, pending.priority, pending.opts);
            }
        }
    }

    preload(ids = []) {
        if (!this.ctx || !this._isVoiceAudible()) return;
        for (const id of ids) {
            const line = LINE_BY_ID.get(id);
            if (line && line.file && !this._bufferCache.has(line.id)) {
                this._loadAudioBuffer(line).catch(() => {});
            }
        }
    }

    _isVoiceAudible() {
        return !this.muted && this.volume > 0.01;
    }

    _effectiveGain() {
        return this._isVoiceAudible() ? this.volume * 0.96 : 0;
    }

    setEnglishCaptions(enabled) {
        this.englishCaptions = Boolean(enabled);
        this._save('gs_english_captions', this.englishCaptions ? '1' : '0');
    }

    setPopupEnabled(enabled) {
        this.popupEnabled = Boolean(enabled);
        this._save('gs_popup_msgs', this.popupEnabled ? 'ON' : 'OFF');
        if (!this.popupEnabled && !this._activeSource && !this._activeHtmlAudio) {
            this.stopCurrent();
        }
    }

    setVolume(val) {
        const clean = Math.max(0, Math.min(1, Number(val) || 0));
        this.volume = clean;
        this._save('gs_voice_vol', this.volume);
        if (this.voiceGain && this.ctx) {
            try {
                this.voiceGain.gain.setTargetAtTime(this._effectiveGain(), this.ctx.currentTime, 0.04);
            } catch {
                // Ignore
            }
        }
        if (this._activeHtmlAudio) {
            this._activeHtmlAudio.volume = Math.max(0, Math.min(1, this._effectiveGain()));
        }
        if (!this._isVoiceAudible()) {
            this.stopAudioOnly();
        }
    }

    setMuted(muted) {
        this.muted = Boolean(muted);
        this._save('gs_voice_mute', this.muted ? '1' : '0');
        if (this.voiceGain && this.ctx) {
            try {
                this.voiceGain.gain.setTargetAtTime(this._effectiveGain(), this.ctx.currentTime, 0.04);
            } catch {
                // Ignore
            }
        }
        if (this._activeHtmlAudio) {
            this._activeHtmlAudio.volume = Math.max(0, Math.min(1, this._effectiveGain()));
        }
        if (this.muted) {
            this._pendingClip = null;
            this.stopAudioOnly();
        }
    }

    stopAudioOnly() {
        if (this._activeSource) {
            try {
                this._activeSource.onended = null;
                this._activeSource.stop();
                this._activeSource.disconnect();
            } catch {
                // Ignore already stopped
            }
            this._activeSource = null;
        }
        if (this._activeHtmlAudio) {
            try {
                this._activeHtmlAudio.onended = null;
                this._activeHtmlAudio.onerror = null;
                this._activeHtmlAudio.pause();
                this._activeHtmlAudio.currentTime = 0;
            } catch {
                // Ignore
            }
            this._activeHtmlAudio = null;
        }
        this.audio?.setDucking?.(false);
    }

    stopCurrent() {
        this._speakSeq += 1;
        this._pendingClip = null;
        if (this._hideTimer) {
            clearTimeout(this._hideTimer);
            this._hideTimer = null;
        }
        this.stopAudioOnly();
        this.isSpeaking = false;
        this.currentPriority = 0;
    }

    _nextFromCategory(category, preferredIds = []) {
        const lang = this.language;
        const bank = ALL_BANKS[lang] || ALL_BANKS.english;
        const byId = LINE_BY_ID_BY_LANG[lang] || LINE_BY_ID_BY_LANG.english;
        const used = this._globalUsedIds[lang] || new Set();

        // Reset global cycle automatically if every clip in this language has already been played
        if (used.size >= bank.lines.length) {
            used.clear();
            this._cycleCount[lang] = (this._cycleCount[lang] || 1) + 1;
            this._saveUsedSet(lang);
        }

        // 1. Check preferred IDs first (strictly unplayed only!)
        for (const prefId of preferredIds) {
            const prefLine = byId.get(prefId);
            if (prefLine && !used.has(prefLine.id) && prefLine.id !== this.lastPlayedId) {
                this._lastLineByCategory.set(category, prefLine.id);
                return prefLine;
            }
        }

        // 2. Unplayed clips in requested category
        const catIds = (bank.categories[category] || []).filter((id) => !used.has(id));
        if (catIds.length > 0) {
            const pool = shuffleArray(catIds);
            const nextId = pool[0];
            this._lastLineByCategory.set(category, nextId);
            return byId.get(nextId) || null;
        }

        // 3. Unplayed clips in related fallback categories (zero repeats before full cycle ends!)
        for (const fbCat of (CATEGORY_FALLBACK[category] || [])) {
            const fbIds = (bank.categories[fbCat] || []).filter((id) => !used.has(id));
            if (fbIds.length > 0) {
                const nextId = shuffleArray(fbIds)[0];
                this._lastLineByCategory.set(category, nextId);
                return byId.get(nextId) || null;
            }
        }

        // 4. Any remaining unplayed clip in the active language bank
        const remaining = bank.lines.filter((l) => !used.has(l.id));
        if (remaining.length > 0) {
            const pick = shuffleArray(remaining)[0];
            this._lastLineByCategory.set(category, pick.id);
            return pick;
        }

        return null;
    }

    async _loadAudioBuffer(lineObj) {
        if (!this.ctx || !lineObj?.file) return null;
        if (this._bufferCache.has(lineObj.id)) {
            const buf = this._bufferCache.get(lineObj.id);
            this._bufferCache.delete(lineObj.id);
            this._bufferCache.set(lineObj.id, buf);
            return buf;
        }
        if (this._inflightDecodes.has(lineObj.id)) {
            return this._inflightDecodes.get(lineObj.id);
        }
        const promise = (async () => {
            try {
                const resp = await fetch(lineObj.file, { cache: 'force-cache' });
                if (!resp.ok) return null;
                const arr = await resp.arrayBuffer();
                if (!this.ctx) return null;
                const decoded = await this.ctx.decodeAudioData(arr);
                if (this._bufferCache.size >= MAX_DECODED_BUFFERS) {
                    const oldestKey = this._bufferCache.keys().next().value;
                    if (oldestKey) this._bufferCache.delete(oldestKey);
                }
                this._bufferCache.set(lineObj.id, decoded);
                return decoded;
            } catch {
                return null;
            } finally {
                this._inflightDecodes.delete(lineObj.id);
            }
        })();
        this._inflightDecodes.set(lineObj.id, promise);
        return promise;
    }

    /**
     * Speak a specific line ID (used for Tutorial bays, PowerUp specifics, Portal Unlock, etc.)
     */
    speakLineById(lineId, priority = 4, opts = {}) {
        const line = LINE_BY_ID.get(lineId);
        if (!line) return false;
        return this._enqueueOrSpeak(line, priority, opts);
    }

    /**
     * Speak an appropriate non-repeating line from a VoiceStudio gameplay event category.
     */
    speakEvent(category, priority = 2, opts = {}) {
        if (!this._isVoiceAudible() && !this.popupEnabled) return false;
        if (this._isVoiceAudible() && this.isSpeaking && !opts.preempt && priority <= this.currentPriority) {
            return false;
        }
        const now = performance.now();
        const cooldownMs = opts.cooldownMs ?? CATEGORY_COOLDOWNS_MS[category] ?? 3000;
        const until = this._categoryCooldownUntil.get(category) || 0;
        if (!opts.ignoreCooldown && now < until) {
            return false;
        }

        const preferredIds = Array.isArray(opts.preferredIds) ? opts.preferredIds : [];
        const line = this._nextFromCategory(category, preferredIds);
        if (!line) return false;

        const ok = this._enqueueOrSpeak(line, priority, opts);
        if (ok) {
            this._categoryCooldownUntil.set(category, now + cooldownMs);
        }
        return ok;
    }

    _enqueueOrSpeak(lineObj, priority, opts = {}) {
        if (!lineObj) return false;
        if (!this._isVoiceAudible()) {
            // Even if voice is muted, allow caption-only display if popups enabled for critical guidance
            if (this.popupEnabled && opts.showCaptionWhenMuted && this.onCaption) {
                const dur = Math.max(3.6, Math.min(7.5, 2.5 + String(lineObj.text || '').length * 0.06));
                this.onCaption(lineObj.text, lineObj.tone, dur);
            }
            return false;
        }

        if (this.isSpeaking && !opts.preempt && priority <= this.currentPriority) {
            return false;
        }

        if (this.audio?.isShutdown || this.audio?.isSuspended || (typeof document !== 'undefined' && document.hidden)) {
            return false;
        }

        // If AudioContext is missing or suspended (autoplay gate before first gesture), queue welcome line cleanly
        if (!this.ctx || this.ctx.state === 'suspended') {
            if (opts.queueIfLocked !== false) {
                this._pendingClip = { lineObj, priority, opts, queuedAt: performance.now() };
            }
            // Still try unlocking if inside a user gesture call stack
            this.audio?.unlock?.();
            if (!this.ctx || this.ctx.state === 'suspended') {
                return Boolean(opts.queueIfLocked !== false);
            }
            this._pendingClip = null;
        }

        return this._startVoiceLine(lineObj, priority, opts);
    }

    _startVoiceLine(lineObj, priority, opts = {}) {
        if (!lineObj || !this._isVoiceAudible()) return false;
        if (this.audio?.isShutdown || this.audio?.isSuspended || (typeof document !== 'undefined' && document.hidden)) {
            return false;
        }

        this.stopCurrent();

        const seq = ++this._speakSeq;
        this.isSpeaking = true;
        this.currentPriority = priority;
        this.lastAnyVoiceMs = performance.now();
        this.lastAudioTriggeredAtMs = this.lastAnyVoiceMs;
        this.lastPlayedTag = lineObj.category;
        this.lastPlayedId = lineObj.id;
        this.playCount += 1;
        this._markClipUsed(lineObj.id, this.language);

        const captionText = (this.language !== 'english' && this.englishCaptions && lineObj.captionEn)
            ? lineObj.captionEn
            : lineObj.text;
        const captionDur = Math.max(2.6, (lineObj.durationSec || 2.5) + 1.2);
        if (this.popupEnabled && opts.caption !== false && this.onCaption) {
            this.onCaption(captionText, lineObj.tone, captionDur);
        }

        this.audio?.setDucking?.(true);

        const finishPlayback = () => {
            if (seq !== this._speakSeq) return;
            this.stopAudioOnly();
            this.isSpeaking = false;
            this.currentPriority = 0;
            this.lastSpeakEndMs = performance.now();
            if (this._hideTimer) {
                clearTimeout(this._hideTimer);
                this._hideTimer = null;
            }
        };

        // Safety failsafe timer in case AudioBufferSource onended doesn't fire
        const safetyMs = Math.ceil(((lineObj.durationSec || 3.5) + 1.5) * 1000);
        this._hideTimer = setTimeout(finishPlayback, safetyMs);

        if (this.ctx && this.commsFilter && this.ctx.state === 'running') {
            this._loadAudioBuffer(lineObj).then((buf) => {
                if (seq !== this._speakSeq || !this.ctx || !this.commsFilter || !this._isVoiceAudible()) {
                    return;
                }
                if (!buf) {
                    this._playHtmlAudioFallback(lineObj, seq, finishPlayback);
                    return;
                }
                try {
                    const src = this.ctx.createBufferSource();
                    src.buffer = buf;
                    src.connect(this.commsFilter);
                    src.onended = finishPlayback;
                    this._activeSource = src;
                    src.start(0);
                } catch {
                    this._playHtmlAudioFallback(lineObj, seq, finishPlayback);
                }
            });
        } else {
            this._playHtmlAudioFallback(lineObj, seq, finishPlayback);
        }

        return true;
    }

    _playHtmlAudioFallback(lineObj, seq, onDone) {
        if (seq !== this._speakSeq || !lineObj?.file || !this._isVoiceAudible()) {
            onDone();
            return;
        }
        try {
            const el = new Audio(lineObj.file);
            el.volume = Math.max(0, Math.min(1, this._effectiveGain()));
            el.onended = onDone;
            el.onerror = onDone;
            this._activeHtmlAudio = el;
            const p = el.play();
            if (p && typeof p.catch === 'function') {
                p.catch(() => {
                    onDone();
                });
            }
        } catch {
            onDone();
        }
    }

    /**
     * Preserved entry point for Hindi/Marathi MiniCharacterBubble commentary (DialogueManager).
     */
    playDialogueLine(lineObj, priority = 2, opts = {}) {
        if (!lineObj || !this.popupEnabled) return false;
        const now = performance.now();
        // Never overwrite an active or just-started VoiceStudio spoken line's subtitle
        // Skip Hindi/Marathi text-only popups while English voice mode is active
        if (this.language === 'english') {
            return false;
        }
        if (this._activeSource || this._activeHtmlAudio) {
            return false;
        }
        if (this._isVoiceAudible() && (now - this.lastAudioTriggeredAtMs) < 3500) {
            return false;
        }
        if (this.isSpeaking && this.currentPriority >= 4 && priority < 4) {
            return false;
        }
        if (now - this.lastAudioTriggeredAtMs < 1400 && priority < 4) {
            return false;
        }

        if (this._hideTimer && !this._activeSource && !this._activeHtmlAudio) {
            clearTimeout(this._hideTimer);
            this._hideTimer = null;
        }

        const onPlayed = typeof opts.onPlayed === 'function' ? opts.onPlayed : null;
        const text = String(lineObj.text || '');
        const durationSec = Math.max(5.5, Math.min(9.5, 4.0 + text.length * 0.075));

        if (this.onCaption) {
            this.onCaption(text, lineObj.tone, durationSec);
        }
        if (onPlayed) {
            onPlayed(lineObj);
        }

        if (!this._activeSource && !this._activeHtmlAudio) {
            const seq = ++this._speakSeq;
            this.isSpeaking = true;
            this.currentPriority = priority;
            this.lastAnyVoiceMs = now;
            this.lastPlayedTag = lineObj.category;
            this.playCount += 1;
            this._hideTimer = setTimeout(() => {
                if (seq === this._speakSeq) {
                    this.isSpeaking = false;
                    this.currentPriority = 0;
                    this.lastSpeakEndMs = performance.now();
                    this._hideTimer = null;
                }
            }, Math.ceil(durationSec * 1000));
        }

        return true;
    }

    playWelcome(opts = {}) {
        return this.speakEvent('WELCOME_START', 4, { preempt: true, queueIfLocked: true, ...opts });
    }

    playTutorialStep(actionId) {
        if (this.language !== 'english') {
            const map = {
                ZONES: this.language === 'marathi' ? 'MR_U13' : 'HI_U10',
                MOVE: this.language === 'marathi' ? 'MR_U01' : 'HI_U01',
                JUMP: this.language === 'marathi' ? 'MR_U08' : 'HI_U07',
                GRAVITY: this.language === 'marathi' ? 'MR_U04' : 'HI_U05',
                GOAL: this.language === 'marathi' ? 'MR_U28' : 'HI_U28',
            };
            const id = map[String(actionId || '').toUpperCase()];
            if (id) {
                const used = this._globalUsedIds[this.language];
                if (!used?.has(id)) return this.speakLineById(id, 4, { preempt: true });
            }
            return false;
        }
        const keyMap = {
            MOVE: 'TUT_MOVE',
            JUMP: 'TUT_JUMP',
            GRAVITY: 'TUT_GRAVITY',
            CAMERA: 'TUT_CAMERA',
            ZONES: 'TUT_ZONES',
            PLATFORMS: 'TUT_PLATFORMS',
            OBSTACLES: 'TUT_OBSTACLES',
            GOAL: 'TUT_GOAL',
            COMPLETE: 'TUT_COMPLETE',
        };
        const lineId = keyMap[String(actionId || '').toUpperCase()];
        if (!lineId) return false;
        return this.speakLineById(lineId, 4, { preempt: true, showCaptionWhenMuted: false });
    }

    playJump() {
        return this.speakEvent('JUMP_MOVE', 1, { queueIfLocked: false });
    }

    playGravityShift(directionId) {
        const pref = [];
        if (directionId === 'UP') pref.push('VS_GRV_04', 'VS_GRV_02');
        else if (directionId === 'LEFT' || directionId === 'RIGHT') pref.push('VS_GRV_03', 'VS_GRV_06');
        else if (directionId === 'DOWN') pref.push('VS_GRV_07', 'VS_GRV_08');
        return this.speakEvent('GRAVITY_SWITCH', 2, { preferredIds: pref, queueIfLocked: false });
    }

    playCollectItem(kind = 'COIN') {
        const k = String(kind || '').toUpperCase();
        const pref = [];
        if (k === 'SHIELD') pref.push('VS_COL_03');
        else if (k === 'AERO') pref.push('VS_COL_04');
        else if (k === 'MAGNET') pref.push('VS_COL_05');
        else if (k === 'HELPER') pref.push('VS_COL_06');
        else pref.push('VS_COL_01', 'VS_COL_02');
        return this.speakEvent('COLLECT_ITEM', 2, {
            preferredIds: pref,
            ignoreCooldown: k === 'SHIELD' || k === 'AERO' || k === 'MAGNET' || k === 'HELPER',
            queueIfLocked: false,
        });
    }

    playDangerNearMiss(kind = 'NEAR_MISS') {
        const k = String(kind || '').toUpperCase();
        const pref = [];
        if (k === 'BOT') pref.push('VS_DNG_01', 'VS_DNG_05');
        else if (k === 'WELL') pref.push('VS_DNG_04');
        else if (k === 'LASER') pref.push('VS_DNG_02');
        else pref.push('VS_DNG_03', 'VS_DNG_06');
        return this.speakEvent('DANGER_NEAR_MISS', 3, { preferredIds: pref, queueIfLocked: false });
    }

    playTakingDamage(kind = 'HAZARD') {
        const k = String(kind || '').toUpperCase();
        const pref = [];
        if (k === 'SHIELD') pref.push('VS_DMG_01');
        else if (k === 'TITAN_GUARD') pref.push('VS_DMG_02');
        else if (k === 'BUMPER') pref.push('VS_DMG_03');
        else if (k.includes('OUT OF') || k.includes('DRIFT') || k.includes('BOUND') || k.includes('FALL')) {
            pref.push('VS_DMG_06', 'VS_DMG_05');
        } else {
            pref.push('VS_DMG_04', 'VS_DMG_05');
        }
        return this.speakEvent('TAKING_DAMAGE', 3, { preferredIds: pref, preempt: true, queueIfLocked: false });
    }

    playCheckpoint() {
        return this.speakEvent('COLLECT_ITEM', 2, { preferredIds: ['VS_COL_06', 'VS_COL_02'], queueIfLocked: false });
    }

    playRespawn() {
        return this.speakEvent('RESTART', 3, { preferredIds: ['VS_RST_04'], queueIfLocked: false });
    }

    playRestart() {
        return this.speakEvent('RESTART', 4, {
            preferredIds: ['VS_RST_01', 'VS_RST_02', 'VS_RST_03'],
            preempt: true,
            ignoreCooldown: true,
            queueIfLocked: false,
        });
    }

    playUnlockLevel(kind = 'LEVEL') {
        const k = String(kind || '').toUpperCase();
        const pref = k === 'PORTAL'
            ? ['VS_ULK_01', 'VS_ULK_04']
            : (k === 'PUZZLE' ? ['VS_ULK_03', 'VS_ULK_05'] : ['VS_ULK_02', 'VS_ULK_05']);
        return this.speakEvent('UNLOCK_LEVEL', 4, { preferredIds: pref, preempt: true, ignoreCooldown: true });
    }

    playVictory(kind = 'CLEAR') {
        const k = String(kind || '').toUpperCase();
        if (k === 'FLAWLESS') return this.speakEvent('VICTORY', 4, { preferredIds: ['VS_VIC_01', 'VS_VIC_05'], preempt: true });
        if (k === 'CAMPAIGN_FINAL') return this.speakEvent('VICTORY', 4, { preferredIds: ['VS_VIC_02', 'VS_VIC_05'], preempt: true });
        if (k === 'HIGH_SCORE') return this.speakEvent('VICTORY', 4, { preferredIds: ['VS_VIC_03', 'VS_VIC_05'], preempt: true });
        if (k === 'RACE_WIN') return this.speakEvent('VICTORY', 4, { preferredIds: ['VS_VIC_04', 'VS_VIC_05'], preempt: true });
        if (k === 'PUZZLE') return this.speakEvent('LEVEL_COMPLETE', 4, { preferredIds: ['VS_CMP_05', 'VS_CMP_01'], preempt: true });
        return this.speakEvent('LEVEL_COMPLETE', 4, { preempt: true });
    }

    playGameOver(kind = 'INFINITY') {
        const k = String(kind || '').toUpperCase();
        const pref = k === 'RACE_LOSS' ? ['VS_OVR_03', 'VS_OVR_02'] : ['VS_OVR_01', 'VS_OVR_04', 'VS_OVR_02'];
        return this.speakEvent('GAME_OVER', 4, { preferredIds: pref, preempt: true });
    }
}
