import { DIALOGUES, CATEGORY_FALLBACK_GROUPS } from './DialogueBank.js';
import { MARNGLISH_DIALOGUES } from './MarnglishBank.js';

const PRIORITY = {
    IDLE: 1,
    SPONTANEOUS: 2,
    MEDIUM: 3,
    HIGH: 4,
    CRITICAL: 5,
};

const LANG_KEY = 'gs_dialogue_lang';
const BAG_KEYS = {
    hinglish: 'gs_dialogue_bag_hinglish',
    marnglish: 'gs_dialogue_bag_marnglish',
};

const BANKS = {
    hinglish: DIALOGUES,
    marnglish: MARNGLISH_DIALOGUES,
};

function shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
    }
    return arr;
}

/**
 * Dual-Language Persistent Shuffle-Bag Character AI & Dialogue Controller.
 *
 * Maintains two completely independent global no-repeat libraries:
 *   1. 'hinglish'  (default) — 333 unfiltered Indian Hinglish dialogues
 *   2. 'marnglish'           — 215 original Mumbai/Thane/Pune Marathi + English dialogues
 *
 * Guarantees:
 * - Instant switching without restart; selection & both shuffle bags persist in localStorage.
 * - New dialogues added to a bank append ONLY to unusedBag without resetting prior progress.
 * - Marks a dialogue as played ONLY after successful audio playback starts.
 * - Never repeats a dialogue until the entire active language cycle is exhausted.
 * - Never interrupts an already-playing voice line.
 */
export class DialogueManager {
    constructor(audioManager, config = {}) {
        this.audio = audioManager;
        this.config = {
            ordinaryCooldownMs: config.ordinaryCooldownMs ?? 9500,
            highPriorityGapMs: config.highPriorityGapMs ?? 800,
            idleFirstMs: config.idleFirstMs ?? 22000,
            idleRepeatMs: config.idleRepeatMs ?? 26000,
            spontaneousMinMs: config.spontaneousMinMs ?? 19000,
            spontaneousMaxMs: config.spontaneousMaxMs ?? 31000,
            rareChance: config.rareChance ?? 0.08,
            fourthWallChance: config.fourthWallChance ?? 0.12,
            debugLogs: config.debugLogs ?? false,
        };

        this.byLangId = {
            hinglish: new Map(BANKS.hinglish.map((d) => [d.id, d])),
            marnglish: new Map(BANKS.marnglish.map((d) => [d.id, d])),
        };

        this.language = this._loadLanguage();
        this.states = {
            hinglish: this._loadBagState('hinglish'),
            marnglish: this._loadBagState('marnglish'),
        };

        // Session personality memory & mood progression
        this.mood = 'FRIENDLY';
        this.consecutiveDeaths = 0;
        this.totalDeaths = 0;
        this.cleanCheckpoints = 0;
        this.lastJumpAtMs = 0;
        this.lastShiftAtMs = 0;
        this.recentShifts = [];
        this.lastAnyTriggerMs = 0;
        this.lastOrdinaryTriggerMs = 0;
        this.lastPlayerActionMs = performance.now();
        this.nextSpontaneousMs = this._rollSpontaneousDelay();
        this.idleCount = 0;
        this.wasChased = false;
        this.lastNearMissAtMs = 0;
        this.lastPlayedLine = null;
    }

    _loadLanguage() {
        try {
            const raw = localStorage.getItem(LANG_KEY);
            return raw === 'marnglish' ? 'marnglish' : 'hinglish';
        } catch {
            return 'hinglish';
        }
    }

    _saveLanguage(lang) {
        try {
            localStorage.setItem(LANG_KEY, lang);
        } catch {
            // Ignore
        }
    }

    _loadBagState(lang) {
        const bank = BANKS[lang];
        const validIds = new Set(bank.map((d) => d.id));
        const catPlayedInit = {};
        for (const d of bank) catPlayedInit[d.category] = 0;

        try {
            const raw = localStorage.getItem(BAG_KEYS[lang]);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.unusedBag) && Array.isArray(parsed.playedIds)) {
                    const playedSet = new Set(parsed.playedIds.filter((id) => validIds.has(id)));
                    const unusedSet = new Set(parsed.unusedBag.filter((id) => validIds.has(id) && !playedSet.has(id)));
                    // Smart merge: append newly added IDs to unused pool without resetting progress!
                    const newIds = [];
                    for (const id of validIds) {
                        if (!playedSet.has(id) && !unusedSet.has(id)) {
                            newIds.push(id);
                        }
                    }
                    const unusedBag = [...unusedSet, ...shuffleInPlace(newIds)];
                    const catPlayed = { ...catPlayedInit, ...(parsed.categoryPlayed || {}) };
                    return {
                        cycleNumber: Math.max(1, Number(parsed.cycleNumber) || 1),
                        unusedBag,
                        playedInCycle: playedSet,
                        repeatedInCycle: Number(parsed.repeatedInCycle) || 0,
                        recentHistory: Array.isArray(parsed.recentHistory) ? parsed.recentHistory.slice(-15) : [],
                        categoryPlayed: catPlayed,
                    };
                }
            }
        } catch {
            // Corrupt storage falls through to fresh shuffled bag
        }
        return {
            cycleNumber: 1,
            unusedBag: shuffleInPlace(bank.map((d) => d.id)),
            playedInCycle: new Set(),
            repeatedInCycle: 0,
            recentHistory: [],
            categoryPlayed: catPlayedInit,
        };
    }

    _saveBagState(lang) {
        const st = this.states[lang];
        if (!st) return;
        try {
            localStorage.setItem(BAG_KEYS[lang], JSON.stringify({
                cycleNumber: st.cycleNumber,
                unusedBag: st.unusedBag,
                playedIds: [...st.playedInCycle],
                repeatedInCycle: st.repeatedInCycle,
                recentHistory: st.recentHistory.slice(-15),
                categoryPlayed: st.categoryPlayed,
            }));
        } catch {
            // Ignore quota errors
        }
    }

    _activeState() {
        return this.states[this.language];
    }

    _activeBank() {
        return BANKS[this.language];
    }

    _activeMap() {
        return this.byLangId[this.language];
    }

    getLanguage() {
        return this.language;
    }

    setLanguage(lang) {
        const clean = lang === 'marnglish' ? 'marnglish' : 'hinglish';
        if (this.language === clean) return clean;
        // Stop any currently playing old-language voice cleanly on live switch
        this.audio?.voice?.stopCurrent?.();
        this.language = clean;
        this._saveLanguage(clean);
        this.lastAnyTriggerMs = 0;
        this.lastOrdinaryTriggerMs = 0;
        return clean;
    }

    _rollSpontaneousDelay() {
        const span = this.config.spontaneousMaxMs - this.config.spontaneousMinMs;
        return this.config.spontaneousMinMs + Math.random() * span;
    }

    _refillShuffleBag(lang = this.language, advanceCycle = true) {
        const st = this.states[lang];
        const bank = BANKS[lang];
        if (advanceCycle) st.cycleNumber += 1;
        st.unusedBag = shuffleInPlace(bank.map((d) => d.id));
        st.playedInCycle.clear();
        st.repeatedInCycle = 0;
        this._saveBagState(lang);
        if (this.config.debugLogs) {
            console.debug(`[DialogueManager:${lang}] Started cycle ${st.cycleNumber} (${st.unusedBag.length} fresh lines)`);
        }
    }

    _updateMood() {
        if (this.consecutiveDeaths >= 7) this.mood = 'SAVAGE';
        else if (this.consecutiveDeaths >= 4) this.mood = 'FRUSTRATED';
        else if (this.consecutiveDeaths >= 2) this.mood = 'SARCASTIC';
        else if (this.cleanCheckpoints >= 3) this.mood = 'CONFIDENT';
        else if (this.cleanCheckpoints === 2) this.mood = 'EXCITED';
        else if (this.cleanCheckpoints === 1) this.mood = 'IMPRESSED';
        else this.mood = 'FRIENDLY';
    }

    getTotalDialogueCount(lang = this.language) {
        return (BANKS[lang] || DIALOGUES).length;
    }

    getDebugStats(lang = this.language) {
        const st = this.states[lang];
        const bank = BANKS[lang];
        const map = this.byLangId[lang];
        const byCatUnused = {};
        for (const d of bank) byCatUnused[d.category] = 0;
        for (const id of st.unusedBag) {
            const item = map.get(id);
            if (item) byCatUnused[item.category] = (byCatUnused[item.category] || 0) + 1;
        }
        return {
            language: lang,
            cycle: st.cycleNumber,
            total: bank.length,
            played: st.playedInCycle.size,
            unused: st.unusedBag.length,
            repeatedInCycle: st.repeatedInCycle,
            mood: this.mood,
            consecutiveDeaths: this.consecutiveDeaths,
            recent: [...st.recentHistory],
            categoryPlayed: { ...st.categoryPlayed },
            categoryUnused: byCatUnused,
        };
    }

    logCycleSummary(lang = this.language) {
        const s = this.getDebugStats(lang);
        return (
            `[${s.language}] Dialogue cycle: ${s.cycle}\n` +
            `Played: ${s.played}/${s.total}\n` +
            `Unused: ${s.unused}/${s.total}\n` +
            `Repeated dialogues: ${s.repeatedInCycle}`
        );
    }

    /** Selects the best UNUSED dialogue without removing it yet (commit happens on playback success!). */
    _peekUnused(category, preferTones = null, lang = this.language) {
        const st = this.states[lang];
        const map = this.byLangId[lang];
        if (st.unusedBag.length === 0) {
            this._refillShuffleBag(lang, true);
        }

        const findInBag = (catName, tones) => {
            const matches = [];
            for (let i = 0; i < st.unusedBag.length; i++) {
                const item = map.get(st.unusedBag[i]);
                if (item && item.category === catName) matches.push(item);
            }
            if (matches.length === 0) return null;
            if (tones && tones.length > 0) {
                const toned = matches.filter((m) => tones.includes(m.tone));
                if (toned.length > 0) return toned[0];
            }
            return matches[0];
        };

        // 1. Exact category match
        let chosen = findInBag(category, preferTones);
        // 2. Contextual fallback categories
        if (!chosen) {
            for (const fb of (CATEGORY_FALLBACK_GROUPS[category] || [])) {
                chosen = findInBag(fb, null);
                if (chosen) break;
            }
        }
        // 3. Any remaining unused line in global cycle (zero early repeats!)
        if (!chosen && st.unusedBag.length > 0) {
            chosen = map.get(st.unusedBag[0]);
        }
        return chosen || null;
    }

    /** Commits a dialogue as played ONLY after successful audio playback begins. */
    markPlayed(lineObj, lang = this.language) {
        if (!lineObj) return;
        const st = this.states[lang];
        const idx = st.unusedBag.indexOf(lineObj.id);
        if (idx >= 0) {
            st.unusedBag.splice(idx, 1);
        }
        if (st.playedInCycle.has(lineObj.id)) {
            st.repeatedInCycle += 1;
        }
        st.playedInCycle.add(lineObj.id);
        st.recentHistory = [...st.recentHistory.slice(-14), lineObj.id];
        st.categoryPlayed[lineObj.category] = (st.categoryPlayed[lineObj.category] || 0) + 1;
        this.lastPlayedLine = lineObj;
        this._saveBagState(lang);

        if (this.config.debugLogs) {
            console.debug(`[Dialogue:${lang}] #${lineObj.id} (${lineObj.category}/${lineObj.tone}) | cycle=${st.cycleNumber} played=${st.playedInCycle.size}/${BANKS[lang].length} unused=${st.unusedBag.length}`);
        }
    }

    _canFire(priority) {
        if (!this.audio?.voice || this.audio.voice.muted || this.audio.voice.volume <= 0.01) return false;
        if (this.audio.voice.isSpeaking) return false; // never interrupt active speech
        const now = performance.now();
        if (priority >= PRIORITY.HIGH) {
            return (now - this.lastAnyTriggerMs) >= this.config.highPriorityGapMs;
        }
        return (now - this.lastOrdinaryTriggerMs) >= this.config.ordinaryCooldownMs
            && (now - this.lastAnyTriggerMs) >= this.config.ordinaryCooldownMs * 0.65;
    }

    _trigger(category, priority = PRIORITY.MEDIUM, preferTones = null) {
        if (!this._canFire(priority)) return null;
        const lang = this.language;
        const line = this._peekUnused(category, preferTones, lang);
        if (!line) return null;

        const now = performance.now();
        this.lastAnyTriggerMs = now;
        if (priority < PRIORITY.HIGH) this.lastOrdinaryTriggerMs = now;

        // Mark played strictly inside onPlayed callback once playback actually succeeds!
        this.audio.voice.playDialogueLine(line, priority, {
            language: lang,
            onPlayed: (playedLine) => this.markPlayed(playedLine, lang),
        });
        return line;
    }

    onLevelStart() {
        this.consecutiveDeaths = 0;
        this.cleanCheckpoints = 0;
        this.recentShifts = [];
        this.idleCount = 0;
        this.wasChased = false;
        this.lastPlayerActionMs = performance.now();
        this.nextSpontaneousMs = this._rollSpontaneousDelay();
        this._updateMood();
    }

    notePlayerAction() {
        this.lastPlayerActionMs = performance.now();
        this.idleCount = 0;
    }

    noteJump() {
        this.lastJumpAtMs = performance.now();
        this.notePlayerAction();
    }

    noteGravityShift(directionId) {
        const now = performance.now();
        this.lastShiftAtMs = now;
        this.notePlayerAction();
        this.recentShifts.push({ t: now, dir: directionId });
        this.recentShifts = this.recentShifts.filter((s) => now - s.t < 2400);
        if (this.recentShifts.length >= 4 && Math.random() < 0.55) {
            this._trigger('GRAVITY_MISTAKE', PRIORITY.MEDIUM, ['ANNOYED', 'SARCASTIC']);
        }
    }

    onDeath(reason = 'OUT OF BOUNDS') {
        const now = performance.now();
        this.consecutiveDeaths += 1;
        this.totalDeaths += 1;
        this.cleanCheckpoints = 0;
        this.notePlayerAction();
        this._updateMood();

        const r = String(reason || '').toUpperCase();
        const isRobot = r.includes('BOT') || r.includes('HUNTER') || r.includes('SWEEPER') || r.includes('LASER') || r.includes('BEAM') || r.includes('CRUSHER');
        const isFall = r.includes('OUT OF') || r.includes('DRIFTED') || r.includes('LOST CONTACT') || r.includes('BOUND');
        const forgotJump = isFall && (now - this.lastJumpAtMs > 1050);
        const recentBadShift = (now - this.lastShiftAtMs) < 2500;

        if (this.consecutiveDeaths === 1) {
            if (isRobot) return this._trigger('ROBOT_DEATH', PRIORITY.HIGH, ['SURPRISED', 'SARCASTIC']);
            if (recentBadShift) return this._trigger('GRAVITY_MISTAKE', PRIORITY.HIGH, ['SURPRISED', 'SARCASTIC']);
            if (forgotJump) return this._trigger('FORGOT_JUMP', PRIORITY.HIGH, ['DISAPPOINTED', 'SARCASTIC']);
            return this._trigger('FALL_DEATH', PRIORITY.HIGH, ['DISAPPOINTED', 'SARCASTIC']);
        }
        if (this.consecutiveDeaths >= 7) {
            if (Math.random() < this.config.fourthWallChance + 0.14) {
                return this._trigger('FOURTH_WALL', PRIORITY.CRITICAL);
            }
            return this._trigger('REPEATED_DEATH', PRIORITY.CRITICAL, ['ANGRY', 'FRUSTRATED', 'DISAPPOINTED', 'BORED']);
        }
        if (this.consecutiveDeaths >= 4) {
            if (Math.random() < 0.25) {
                return this._trigger(isRobot ? 'ROBOT_DEATH' : (recentBadShift ? 'GRAVITY_MISTAKE' : 'FALL_DEATH'), PRIORITY.CRITICAL, ['ANGRY', 'LOUD', 'FRUSTRATED']);
            }
            return this._trigger('REPEATED_DEATH', PRIORITY.CRITICAL, ['FRUSTRATED', 'ANGRY', 'ANNOYED']);
        }
        if (this.consecutiveDeaths === 3) {
            return this._trigger('REPEATED_DEATH', PRIORITY.HIGH, ['SARCASTIC', 'ANNOYED', 'FRUSTRATED']);
        }
        if (isRobot) {
            this.audio.playRobotAttackSfx?.();
            return this._trigger('ROBOT_DEATH', PRIORITY.HIGH);
        }
        if (recentBadShift) return this._trigger('GRAVITY_MISTAKE', PRIORITY.HIGH);
        if (forgotJump) return this._trigger('FORGOT_JUMP', PRIORITY.HIGH);
        if (Math.random() < this.config.rareChance) return this._trigger('RARE_SPECIAL', PRIORITY.HIGH);
        return this._trigger('FALL_DEATH', PRIORITY.HIGH);
    }

    onNearMiss() {
        const now = performance.now();
        if (now - this.lastNearMissAtMs < 6000) return null;
        this.lastNearMissAtMs = now;
        this.audio.playNearMissSfx?.();
        return this._trigger('NEAR_DEATH', PRIORITY.MEDIUM, ['SURPRISED', 'EXCITED']);
    }

    onUnexpectedSurvival() {
        return this._trigger('UNEXPECTED_SURVIVAL', PRIORITY.HIGH, ['SURPRISED', 'EXCITED', 'SARCASTIC']);
    }

    onSectionComplete() {
        this.cleanCheckpoints += 1;
        this.consecutiveDeaths = 0;
        this.notePlayerAction();
        this._updateMood();
        return this._trigger('GOOD_PLAY', PRIORITY.MEDIUM, this.mood === 'CONFIDENT' ? ['CONFIDENT', 'EXCITED'] : null);
    }

    onPerfectMove() {
        this.consecutiveDeaths = 0;
        this._updateMood();
        this.audio.playAchievementSfx?.();
        return this._trigger('PERFECT_MOVE', PRIORITY.HIGH, ['EXCITED', 'SURPRISED']);
    }

    onLevelComplete(deaths = 0) {
        this.consecutiveDeaths = 0;
        this.notePlayerAction();
        this._updateMood();
        if (deaths === 0) return this._trigger('LEVEL_COMPLETE', PRIORITY.CRITICAL, ['EXCITED', 'SURPRISED']);
        return this._trigger('LEVEL_COMPLETE', PRIORITY.CRITICAL);
    }

    onHighScore() {
        this.consecutiveDeaths = 0;
        this._updateMood();
        this.audio.playHighScoreSfx?.();
        return this._trigger('HIGH_SCORE', PRIORITY.CRITICAL, ['EXCITED', 'SURPRISED']);
    }

    onSecretDiscovery() {
        this.notePlayerAction();
        return this._trigger('SECRET_DISCOVERY', PRIORITY.MEDIUM, ['SURPRISED', 'EXCITED', 'CONFIDENT']);
    }

    updateIdle(isPlaying, isPausedOrModal) {
        if (!isPlaying || isPausedOrModal) return null;
        const now = performance.now();
        const idleMs = now - this.lastPlayerActionMs;
        const idleThreshold = this.idleCount === 0 ? this.config.idleFirstMs : this.config.idleRepeatMs;
        if (idleMs >= idleThreshold) {
            this.lastPlayerActionMs = now;
            this.idleCount += 1;
            if (Math.random() < this.config.fourthWallChance) return this._trigger('FOURTH_WALL', PRIORITY.IDLE);
            return this._trigger('IDLE', PRIORITY.IDLE);
        }
        if ((now - this.lastOrdinaryTriggerMs) >= this.nextSpontaneousMs && (now - this.lastAnyTriggerMs) >= this.config.ordinaryCooldownMs) {
            this.nextSpontaneousMs = this._rollSpontaneousDelay();
            const roll = Math.random();
            if (roll < this.config.rareChance) return this._trigger('RARE_SPECIAL', PRIORITY.SPONTANEOUS);
            if (roll < this.config.rareChance + this.config.fourthWallChance) return this._trigger('FOURTH_WALL', PRIORITY.SPONTANEOUS);
            return this._trigger('RANDOM_OBSERVATION', PRIORITY.SPONTANEOUS);
        }
        return null;
    }

    updateBotThreat(anyChasing) {
        if (anyChasing && !this.wasChased) {
            this.audio.playRobotDetectSfx?.();
            this.audio.setIntensity('DANGER');
        } else if (!anyChasing && this.wasChased) {
            this.audio.setIntensity('ACTIVE');
            this.onUnexpectedSurvival();
        }
        this.wasChased = Boolean(anyChasing);
    }
}
