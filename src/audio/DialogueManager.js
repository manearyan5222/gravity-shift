import { DIALOGUES, DIALOGUES_BY_CATEGORY } from './DialogueBank.js';

const PRIORITY = {
    IDLE: 1,
    LOW: 2,
    MEDIUM: 3,
    HIGH: 4,
    CRITICAL: 5,
};

/**
 * Centralized event-driven Indian Gen-Z character personality & dialogue controller.
 * Remembers death streaks, recent gravity mistakes, jump timing, idle time, and good play.
 * Prevents spam, overlap, and immediate repetition across all 100 voice lines.
 */
export class DialogueManager {
    constructor(audioManager) {
        this.audio = audioManager;
        this.recentGlobal = [];
        this.recentByCat = {};
        this.lastAnyTriggerMs = 0;
        this.lastCatTriggerMs = {};

        // Persistent session memory (character remembers what just happened!)
        this.consecutiveDeaths = 0;
        this.totalDeaths = 0;
        this.cleanCheckpoints = 0;
        this.coinsThisLevel = 0;
        this.lastJumpAtMs = 0;
        this.lastShiftAtMs = 0;
        this.lastShiftDir = null;
        this.recentShifts = [];
        this.lastPlayerActionMs = performance.now();
        this.idleCount = 0;
        this.wasChased = false;
        this.lastFallAtMs = 0;
        this.levelStartedAtMs = performance.now();
    }

    getTotalDialogueCount() {
        return DIALOGUES.length;
    }

    onLevelStart() {
        this.consecutiveDeaths = 0;
        this.cleanCheckpoints = 0;
        this.coinsThisLevel = 0;
        this.recentShifts = [];
        this.idleCount = 0;
        this.wasChased = false;
        this.lastPlayerActionMs = performance.now();
        this.levelStartedAtMs = performance.now();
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
        this.lastShiftDir = directionId;
        this.notePlayerAction();
        this.recentShifts.push({ t: now, dir: directionId });
        this.recentShifts = this.recentShifts.filter((s) => now - s.t < 2400);

        // If player frantically flips 4+ times inside 2.4s, occasionally roast them!
        if (this.recentShifts.length >= 4 && Math.random() < 0.45) {
            this._trigger('GRAVITY_MISTAKE', PRIORITY.MEDIUM, 7500);
        }
    }

    _pickLine(category, preferredIds = null) {
        const pool = DIALOGUES_BY_CATEGORY[category] || [];
        if (pool.length === 0) return null;

        let candidates = preferredIds
            ? pool.filter((item) => preferredIds.includes(item.id))
            : pool;
        if (candidates.length === 0) candidates = pool;

        const catHist = this.recentByCat[category] || [];
        let fresh = candidates.filter((item) => !catHist.includes(item.id) && !this.recentGlobal.includes(item.id));
        if (fresh.length === 0) fresh = candidates.filter((item) => !catHist.includes(item.id));
        if (fresh.length === 0) fresh = candidates;

        const chosen = fresh[Math.floor(Math.random() * fresh.length)];
        this.recentByCat[category] = [...catHist.slice(-7), chosen.id];
        this.recentGlobal = [...this.recentGlobal.slice(-11), chosen.id];
        return chosen;
    }

    _canFire(category, priority, catCooldownMs = 4500, globalGapMs = 2400) {
        if (!this.audio?.voice || this.audio.voice.muted || this.audio.voice.volume <= 0.01) {
            return false;
        }
        const now = performance.now();
        // High/Critical death/victory lines can break a slightly shorter gap
        const effGap = priority >= PRIORITY.HIGH ? 1100 : globalGapMs;
        if (now - this.lastAnyTriggerMs < effGap) return false;
        const lastCat = this.lastCatTriggerMs[category] || 0;
        if (priority < PRIORITY.CRITICAL && now - lastCat < catCooldownMs) return false;
        return true;
    }

    _trigger(category, priority = PRIORITY.MEDIUM, catCooldownMs = 4800, preferredIds = null) {
        if (!this._canFire(category, priority, catCooldownMs)) return null;
        const line = this._pickLine(category, preferredIds);
        if (!line) return null;

        const now = performance.now();
        this.lastAnyTriggerMs = now;
        this.lastCatTriggerMs[category] = now;
        this.audio.voice.playDialogueLine(line, priority);
        return line;
    }

    /** Trigger 1/2/3/4/8: Death router that remembers streak, jump timing, gravity timing, and robots */
    onDeath(reason = 'OUT OF BOUNDS') {
        const now = performance.now();
        this.consecutiveDeaths += 1;
        this.totalDeaths += 1;
        this.cleanCheckpoints = 0;
        this.notePlayerAction();

        const r = String(reason || '').toUpperCase();
        const isRobot = r.includes('BOT') || r.includes('HUNTER') || r.includes('SWEEPER') || r.includes('LASER') || r.includes('BEAM') || r.includes('CRUSHER');
        const isFall = r.includes('OUT OF') || r.includes('DRIFTED') || r.includes('LOST CONTACT') || r.includes('BOUND');
        const forgotJump = isFall && (now - this.lastJumpAtMs > 1100);
        const recentBadShift = (now - this.lastShiftAtMs) < 2500;

        // Escalating repeated-death frustration memory!
        if (this.consecutiveDeaths >= 7) {
            if (Math.random() < 0.32) {
                return this._trigger('FOURTH_WALL', PRIORITY.CRITICAL, 8000, [91, 92, 93, 94, 95, 96, 97]);
            }
            return this._trigger('REPEATED_DEATH', PRIORITY.CRITICAL, 1500, [68, 69, 70, 66, 67]);
        }
        if (this.consecutiveDeaths >= 4) {
            return this._trigger('REPEATED_DEATH', PRIORITY.CRITICAL, 1500, [61, 62, 63, 64, 65, 66]);
        }
        if (this.consecutiveDeaths === 3) {
            return this._trigger('REPEATED_DEATH', PRIORITY.HIGH, 1500, [61, 62, 63]);
        }

        // Occasional rare 4th-wall break on 2nd death
        if (this.consecutiveDeaths === 2 && Math.random() < 0.14) {
            return this._trigger('FOURTH_WALL', PRIORITY.HIGH, 15000, [91, 92, 93, 94, 95, 97]);
        }

        // Contextual cause routing
        if (isRobot) {
            this.audio.playRobotAttackSfx?.();
            return this._trigger('ROBOT_DEATH', PRIORITY.HIGH, 1600);
        }
        if (recentBadShift) {
            return this._trigger('GRAVITY_MISTAKE', PRIORITY.HIGH, 1600);
        }
        if (forgotJump && Math.random() < 0.62) {
            return this._trigger('FORGOT_JUMP', PRIORITY.HIGH, 1600);
        }
        if (isFall) {
            // Occasional savage taunt on repeat falls
            if (this.consecutiveDeaths === 2 && Math.random() < 0.35) {
                return this._trigger('TOXIC_TAUNT', PRIORITY.HIGH, 4000);
            }
            return this._trigger('FALL_DEATH', PRIORITY.HIGH, 1600);
        }
        return this._trigger('TOXIC_TAUNT', PRIORITY.HIGH, 1800);
    }

    /** Trigger 5: Narrow escape from danger / falling recovery / escaped hunter bot */
    onNearMiss(source = 'HAZARD') {
        this.audio.playNearMissSfx?.();
        if (Math.random() < 0.14) {
            return this._trigger('FOURTH_WALL', PRIORITY.MEDIUM, 18000, [98, 100]);
        }
        return this._trigger('GOOD_PLAY', PRIORITY.MEDIUM, 6500, [41, 46, 48, 50]);
    }

    /** Trigger 6: Completed a checkpoint / hard section cleanly */
    onSectionComplete() {
        this.cleanCheckpoints += 1;
        this.consecutiveDeaths = 0; // Reset frustration on progress!
        this.notePlayerAction();
        if (this.cleanCheckpoints >= 2 || Math.random() < 0.6) {
            return this._trigger('GOOD_PLAY', PRIORITY.MEDIUM, 5500, [41, 42, 43, 45, 49, 50]);
        }
        return null;
    }

    /** Trigger 12: Unusually impressive move (all coins fast / bounce combo / aerial save) */
    onImpressiveMove() {
        this.consecutiveDeaths = 0;
        this.audio.playAchievementSfx?.();
        return this._trigger('GOOD_PLAY', PRIORITY.HIGH, 5500, [44, 45, 46, 47, 48]);
    }

    /** Trigger 7 & 10: Level complete / Perfect run (0 deaths) */
    onLevelComplete(deaths = 0) {
        this.consecutiveDeaths = 0;
        this.notePlayerAction();
        if (deaths === 0) {
            // Perfect run hype!
            return this._trigger('LEVEL_COMPLETE', PRIORITY.CRITICAL, 1000, [71, 72, 75, 78, 79]);
        }
        if (Math.random() < 0.12) {
            return this._trigger('FOURTH_WALL', PRIORITY.CRITICAL, 10000, [98, 100]);
        }
        return this._trigger('LEVEL_COMPLETE', PRIORITY.CRITICAL, 1000);
    }

    /** Trigger 11: New high score / best time */
    onHighScore() {
        this.audio.playHighScoreSfx?.();
        return this._trigger('LEVEL_COMPLETE', PRIORITY.CRITICAL, 800, [72, 75, 78, 79]);
    }

    /** Trigger 9: Idle check called once per frame while PLAYING */
    updateIdle(isPlaying, isPausedOrModal) {
        if (!isPlaying || isPausedOrModal) return;
        const now = performance.now();
        const idleMs = now - this.lastPlayerActionMs;
        const thresholdMs = this.idleCount === 0 ? 11500 : 17500;
        if (idleMs >= thresholdMs) {
            this.lastPlayerActionMs = now;
            this.idleCount += 1;
            if (Math.random() < 0.15) {
                this._trigger('FOURTH_WALL', PRIORITY.IDLE, 16000, [91, 96, 99]);
            } else {
                this._trigger('IDLE', PRIORITY.IDLE, 10000);
            }
        }
    }

    /** Track Hunter bot chase transitions for detection SFX & escaped near-miss */
    updateBotThreat(anyChasing) {
        if (anyChasing && !this.wasChased) {
            this.audio.playRobotDetectSfx?.();
            this.audio.setIntensity('DANGER');
        } else if (!anyChasing && this.wasChased) {
            this.audio.setIntensity('ACTIVE');
            this.onNearMiss('ESCAPED_BOT');
        }
        this.wasChased = Boolean(anyChasing);
    }
}
