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
    hindi: 'gs_dialogue_bag_hindi_v3',
    marathi: 'gs_dialogue_bag_marathi_v3',
};

const BANKS = {
    hindi: DIALOGUES,
    marathi: MARNGLISH_DIALOGUES,
};

export function normalizeDialogueLang(raw) {
    const val = String(raw || '').trim().toLowerCase();
    if (val === 'marathi' || val === 'marnglish' || val === 'mr') return 'marathi';
    return 'hindi';
}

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
 * Dual-Language Persistent Shuffle-Bag Character AI & Dialogue Controller (v3).
 *
 * Two independent, approved fourth-wall-breaking libraries:
 *   1. 'hindi'   (default) — 220 Mumbai-style Hinglish lines (HI-001..HI-220)
 *   2. 'marathi'           — 220 Mumbai/Thane Marnglish lines (MR-001..MR-220)
 *
 * Guarantees:
 * - Instant switching without restart; choice & both shuffle bags persist in localStorage.
 * - Backward-compatible aliases: 'hinglish' -> 'hindi', 'marnglish' -> 'marathi'.
 * - New dialogues added to a bank append ONLY to unusedBag without resetting prior progress.
 * - Marks a dialogue as played ONLY after successful audio playback starts.
 * - Never repeats a dialogue until the active language's full 220-line cycle is exhausted.
 * - Never interrupts an already-playing voice line.
 */
export class DialogueManager {
    constructor(audioManager, config = {}) {
        this.audio = audioManager;
        this.config = {
            ordinaryCooldownMs: config.ordinaryCooldownMs ?? 9500,
            highPriorityGapMs: config.highPriorityGapMs ?? 800,
            longDecisionMs: config.longDecisionMs ?? 12500,
            idleFirstMs: config.idleFirstMs ?? 24000,
            idleRepeatMs: config.idleRepeatMs ?? 28000,
            spontaneousMinMs: config.spontaneousMinMs ?? 19000,
            spontaneousMaxMs: config.spontaneousMaxMs ?? 30000,
            rareChance: config.rareChance ?? 0.08,
            fourthWallChance: config.fourthWallChance ?? 0.22,
            devComplaintChance: config.devComplaintChance ?? 0.16,
            emotionalChance: config.emotionalChance ?? 0.12,
            debugLogs: config.debugLogs ?? false,
        };

        this.byLangId = {
            hindi: new Map(BANKS.hindi.map((d) => [d.id, d])),
            marathi: new Map(BANKS.marathi.map((d) => [d.id, d])),
        };

        this.language = this._loadLanguage();
        this.states = {
            hindi: this._loadBagState('hindi'),
            marathi: this._loadBagState('marathi'),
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
        this.longDecisionFired = false;
        this.nextSpontaneousMs = this._rollSpontaneousDelay();
        this.idleCount = 0;
        this.wasChased = false;
        this.lastNearMissAtMs = 0;
        this.lastUnexpectedAtMs = 0;
        this.lastPlayedLine = null;
    }

    _loadLanguage() {
        try {
            const raw = localStorage.getItem(LANG_KEY);
            if (!raw) return 'hindi';
            const clean = normalizeDialogueLang(raw);
            if (raw !== clean) localStorage.setItem(LANG_KEY, clean);
            return clean;
        } catch {
            return 'hindi';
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

    getLanguage() {
        return this.language;
    }

    setLanguage(lang) {
        const clean = normalizeDialogueLang(lang);
        if (this.language === clean) return clean;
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
        const clean = normalizeDialogueLang(lang);
        return (BANKS[clean] || DIALOGUES).length;
    }

    getDebugStats(lang = this.language) {
        const clean = normalizeDialogueLang(lang);
        const st = this.states[clean];
        const bank = BANKS[clean];
        const map = this.byLangId[clean];
        const byCatUnused = {};
        for (const d of bank) byCatUnused[d.category] = 0;
        for (const id of st.unusedBag) {
            const item = map.get(id);
            if (item) byCatUnused[item.category] = (byCatUnused[item.category] || 0) + 1;
        }
        return {
            language: clean,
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

        let chosen = findInBag(category, preferTones);
        if (!chosen) {
            for (const fb of (CATEGORY_FALLBACK_GROUPS[category] || [])) {
                chosen = findInBag(fb, null);
                if (chosen) break;
            }
        }
        if (!chosen && st.unusedBag.length > 0) {
            chosen = map.get(st.unusedBag[0]);
        }
        return chosen || null;
    }

    markPlayed(lineObj, lang = this.language) {
        if (!lineObj) return;
        const clean = normalizeDialogueLang(lang);
        const st = this.states[clean];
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
        this._saveBagState(clean);

        if (this.config.debugLogs) {
            console.debug(`[Dialogue:${clean}] ${lineObj.id} (${lineObj.category}/${lineObj.tone}) | cycle=${st.cycleNumber} played=${st.playedInCycle.size}/${BANKS[clean].length} unused=${st.unusedBag.length}`);
        }
    }

    _canFire(priority) {
        if (!this.audio?.voice || this.audio.voice.muted || this.audio.voice.volume <= 0.01) return false;
        if (this.audio.voice.isSpeaking) return false;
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
        this.longDecisionFired = false;
        this.wasChased = false;
        this.lastPlayerActionMs = performance.now();
        this.nextSpontaneousMs = this._rollSpontaneousDelay();
        this._updateMood();
    }

    notePlayerAction() {
        this.lastPlayerActionMs = performance.now();
        this.idleCount = 0;
        this.longDecisionFired = false;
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
            this._trigger('WRONG_GRAVITY_SWITCH', PRIORITY.MEDIUM, ['CONFUSED', 'FRUSTRATED', 'SARCASTIC']);
        }
    }

    onUnexpectedEvent() {
        const now = performance.now();
        if (now - this.lastUnexpectedAtMs < 7500) return null;
        this.lastUnexpectedAtMs = now;
        return this._trigger('UNEXPECTED_SITUATION', PRIORITY.MEDIUM, ['SHOUTING', 'CONFUSED', 'LAUGHING', 'EXCITED']);
    }

    onRobotEncounter() {
        return this._trigger('ROBOT_ENCOUNTER', PRIORITY.MEDIUM, ['WHISPERING', 'SHOUTING', 'SARCASTIC']);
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
            if (isRobot) return this._trigger('ROBOT_ENCOUNTER', PRIORITY.HIGH, ['SURPRISED', 'SARCASTIC', 'ANGRY']);
            if (recentBadShift) return this._trigger('WRONG_GRAVITY_SWITCH', PRIORITY.HIGH, ['CONFUSED', 'SARCASTIC', 'FRUSTRATED']);
            if (forgotJump) return this._trigger('STUPID_DECISION', PRIORITY.HIGH, ['DISAPPOINTED', 'SARCASTIC', 'CONFUSED']);
            return this._trigger('DEATH_REACTION', PRIORITY.HIGH, ['DISAPPOINTED', 'SARCASTIC', 'CONFUSED']);
        }
        if (this.consecutiveDeaths >= 7) {
            const roll = Math.random();
            if (roll < 0.16) return this._trigger('EMOTIONAL_MOMENT', PRIORITY.CRITICAL);
            if (roll < 0.34) return this._trigger('DEVELOPER_COMPLAINT', PRIORITY.CRITICAL);
            if (roll < 0.52) return this._trigger('SAVAGE_ROASTING', PRIORITY.CRITICAL);
            if (roll < 0.68) return this._trigger('FOURTH_WALL_CHAT', PRIORITY.CRITICAL);
            return this._trigger('REPEATED_DEATH', PRIORITY.CRITICAL, ['ANGRY', 'SHOUTING', 'EMOTIONALLY_EXHAUSTED', 'FRUSTRATED']);
        }
        if (this.consecutiveDeaths >= 4) {
            const roll = Math.random();
            if (roll < 0.25) return this._trigger('SAVAGE_ROASTING', PRIORITY.CRITICAL, ['SARCASTIC', 'ANGRY', 'LAUGHING']);
            if (roll < 0.42) return this._trigger('DEVELOPER_COMPLAINT', PRIORITY.CRITICAL, ['FRUSTRATED', 'ANGRY', 'SARCASTIC']);
            return this._trigger('REPEATED_DEATH', PRIORITY.CRITICAL, ['FRUSTRATED', 'ANGRY', 'SHOUTING', 'DISAPPOINTED']);
        }
        if (this.consecutiveDeaths === 3) {
            return this._trigger('REPEATED_DEATH', PRIORITY.HIGH, ['SARCASTIC', 'FRUSTRATED', 'LAUGHING']);
        }
        if (isRobot) {
            this.audio.playRobotAttackSfx?.();
            return this._trigger('ROBOT_ENCOUNTER', PRIORITY.HIGH);
        }
        if (recentBadShift) return this._trigger('WRONG_GRAVITY_SWITCH', PRIORITY.HIGH);
        if (forgotJump) return this._trigger('STUPID_DECISION', PRIORITY.HIGH);
        if (Math.random() < this.config.rareChance) return this._trigger('RARE_EASTER_EGG', PRIORITY.HIGH);
        return this._trigger('DEATH_REACTION', PRIORITY.HIGH);
    }

    onNearMiss() {
        const now = performance.now();
        if (now - this.lastNearMissAtMs < 6000) return null;
        this.lastNearMissAtMs = now;
        this.audio.playNearMissSfx?.();
        return this._trigger('NEAR_DEATH', PRIORITY.MEDIUM, ['SHOUTING', 'WHISPERING', 'EXCITED', 'LAUGHING']);
    }

    onUnexpectedSurvival() {
        return this._trigger('LUCKY_ESCAPE', PRIORITY.HIGH, ['LAUGHING', 'EXCITED', 'GENUINELY_IMPRESSED', 'CONFUSED']);
    }

    onSectionComplete() {
        this.cleanCheckpoints += 1;
        this.consecutiveDeaths = 0;
        this.notePlayerAction();
        this._updateMood();
        if (this.cleanCheckpoints >= 2) {
            return this._trigger('WINNING_STREAK', PRIORITY.MEDIUM, ['EXCITED', 'GENUINELY_IMPRESSED', 'LAUGHING', 'SHOUTING']);
        }
        return this._trigger('PERFECT_MOVE', PRIORITY.MEDIUM, ['GENUINELY_IMPRESSED', 'EXCITED', 'SARCASTIC']);
    }

    onPerfectMove() {
        this.consecutiveDeaths = 0;
        this._updateMood();
        this.audio.playAchievementSfx?.();
        return this._trigger('PERFECT_MOVE', PRIORITY.HIGH, ['EXCITED', 'GENUINELY_IMPRESSED', 'LAUGHING']);
    }

    onLevelComplete(deaths = 0) {
        this.consecutiveDeaths = 0;
        this.notePlayerAction();
        this._updateMood();
        if (deaths === 0) return this._trigger('LEVEL_COMPLETION', PRIORITY.CRITICAL, ['EXCITED', 'SHOUTING', 'GENUINELY_IMPRESSED']);
        if (deaths >= 6 && Math.random() < 0.35) return this._trigger('EMOTIONAL_MOMENT', PRIORITY.CRITICAL);
        return this._trigger('LEVEL_COMPLETION', PRIORITY.CRITICAL);
    }

    onHighScore() {
        this.consecutiveDeaths = 0;
        this._updateMood();
        this.audio.playHighScoreSfx?.();
        return this._trigger('WINNING_STREAK', PRIORITY.CRITICAL, ['EXCITED', 'SHOUTING', 'GENUINELY_IMPRESSED']);
    }

    onSecretDiscovery() {
        this.notePlayerAction();
        return this._trigger('HIDDEN_DISCOVERY', PRIORITY.MEDIUM, ['EXCITED', 'WHISPERING', 'GENUINELY_IMPRESSED', 'CURIOUS']);
    }

    updateIdle(isPlaying, isPausedOrModal) {
        if (!isPlaying || isPausedOrModal) return null;
        const now = performance.now();
        const idleMs = now - this.lastPlayerActionMs;
        // Fire a single thoughtful nudge before full AFK inactivity kick-in
        if (!this.longDecisionFired && idleMs >= this.config.longDecisionMs && idleMs < this.config.idleFirstMs) {
            this.longDecisionFired = true;
            return this._trigger('LONG_DECISION_MAKING', PRIORITY.IDLE);
        }
        const idleThreshold = this.idleCount === 0 ? this.config.idleFirstMs : this.config.idleRepeatMs;
        if (idleMs >= idleThreshold) {
            this.lastPlayerActionMs = now;
            this.idleCount += 1;
            const r = Math.random();
            if (r < 0.20) return this._trigger('FOURTH_WALL_CHAT', PRIORITY.IDLE);
            if (r < 0.34) return this._trigger('DEVELOPER_COMPLAINT', PRIORITY.IDLE);
            return this._trigger('PLAYER_INACTIVITY', PRIORITY.IDLE);
        }
        if ((now - this.lastOrdinaryTriggerMs) >= this.nextSpontaneousMs && (now - this.lastAnyTriggerMs) >= this.config.ordinaryCooldownMs) {
            this.nextSpontaneousMs = this._rollSpontaneousDelay();
            const roll = Math.random();
            if (roll < this.config.rareChance) return this._trigger('RARE_EASTER_EGG', PRIORITY.SPONTANEOUS);
            if (roll < this.config.rareChance + this.config.emotionalChance) return this._trigger('EMOTIONAL_MOMENT', PRIORITY.SPONTANEOUS);
            if (roll < this.config.rareChance + this.config.emotionalChance + this.config.devComplaintChance) return this._trigger('DEVELOPER_COMPLAINT', PRIORITY.SPONTANEOUS);
            if (roll < this.config.rareChance + this.config.emotionalChance + this.config.devComplaintChance + this.config.fourthWallChance) {
                return this._trigger('FOURTH_WALL_CHAT', PRIORITY.SPONTANEOUS);
            }
            return this._trigger('RANDOM_CONVERSATION', PRIORITY.SPONTANEOUS);
        }
        return null;
    }

    updateBotThreat(anyChasing) {
        if (anyChasing && !this.wasChased) {
            this.audio.playRobotDetectSfx?.();
            this.audio.setIntensity('DANGER');
            this.onRobotEncounter();
        } else if (!anyChasing && this.wasChased) {
            this.audio.setIntensity('ACTIVE');
            this.onUnexpectedSurvival();
        }
        this.wasChased = Boolean(anyChasing);
    }
}
