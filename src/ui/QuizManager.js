import { QUIZ_TIERS } from '../levels/QuizData.js';

const STORAGE_KEY = 'gs_quiz_mastery';

/**
 * Interactive progressive Quiz Academy manager.
 * Renders tier selection, reasoning questions, immediate feedback explanations,
 * missed-question retry mode, and best score persistence without blocking gameplay.
 */
export class QuizManager {
    constructor({ audio, accountClient, onRecordSaved }) {
        this.audio = audio;
        this.account = accountClient;
        this.onRecordSaved = onRecordSaved;

        this.mastery = this._loadMastery();
        this.activeTier = null;
        this.questionQueue = [];
        this.currentIndex = 0;
        this.selectedOption = null;
        this.answered = false;
        this.correctCount = 0;
        this.missedIds = [];
        this.isRetryMissed = false;

        this.el = {
            tierGrid: document.getElementById('quiz-tier-grid'),
            runnerWrap: document.getElementById('quiz-runner-wrap'),
            summaryWrap: document.getElementById('quiz-summary-wrap'),
            tierBadge: document.getElementById('quiz-tier-badge'),
            progressText: document.getElementById('quiz-progress-text'),
            questionText: document.getElementById('quiz-question-text'),
            optionsList: document.getElementById('quiz-options-list'),
            feedbackBox: document.getElementById('quiz-feedback-box'),
            btnNext: document.getElementById('btn-quiz-next'),
            btnBackTiers: document.getElementById('btn-quiz-tiers'),
            summaryScore: document.getElementById('quiz-summary-score'),
            summaryDesc: document.getElementById('quiz-summary-desc'),
            btnRetryMissed: document.getElementById('btn-quiz-retry-missed'),
            btnRetryAll: document.getElementById('btn-quiz-retry-all'),
        };

        this._bindEvents();
    }

    _bindEvents() {
        this.el.btnNext?.addEventListener('click', () => {
            if (!this.answered) return;
            this.currentIndex += 1;
            if (this.currentIndex >= this.questionQueue.length) {
                this._finishTier();
            } else {
                this._renderQuestion();
            }
        });

        this.el.btnBackTiers?.addEventListener('click', () => this.showTierSelection());
        this.el.btnRetryMissed?.addEventListener('click', () => this._startMissedRetry());
        this.el.btnRetryAll?.addEventListener('click', () => {
            if (this.activeTier) this.startTier(this.activeTier.id);
        });
    }

    _loadMastery() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    }

    _saveMastery() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.mastery));
        } catch {
            // Ignore storage quota issues
        }
    }

    syncFromAccountRecords(records = []) {
        if (!Array.isArray(records)) return;
        let changed = false;
        for (const rec of records) {
            if (rec.mode === 'QUIZ' && rec.levelKey) {
                const prev = this.mastery[rec.levelKey] || { bestPct: 0, attempts: 0 };
                if ((rec.score || 0) > (prev.bestPct || 0)) {
                    this.mastery[rec.levelKey] = {
                        ...prev,
                        bestPct: rec.score,
                    };
                    changed = true;
                }
            }
        }
        if (changed) this._saveMastery();
    }

    resetLocalMastery() {
        this.mastery = {};
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch {
            // Ignore
        }
    }

    showTierSelection() {
        this.el.runnerWrap?.classList.add('hidden');
        this.el.summaryWrap?.classList.add('hidden');
        this.el.tierGrid?.classList.remove('hidden');
        this.renderTiers();
    }

    renderTiers() {
        if (!this.el.tierGrid) return;
        this.el.tierGrid.innerHTML = '';
        for (const tier of QUIZ_TIERS) {
            const stat = this.mastery[tier.id];
            const bestPct = stat?.bestPct ?? null;
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'level-card quiz-tier-card';
            card.dataset.tierId = tier.id;
            card.innerHTML = `
                <div class="level-card-top">
                    <span class="level-num" style="color:#38bdf8">${tier.badge}</span>
                    ${bestPct !== null ? `<span class="level-badge">BEST ${bestPct}%</span>` : `<span class="level-badge pending">${tier.questions.length} Qs</span>`}
                </div>
                <div class="level-title">${tier.title}</div>
                <div class="level-desc">${tier.description}</div>
            `;
            card.addEventListener('click', () => {
                this.audio?.unlock?.();
                this.audio?.playMenuClick?.();
                this.startTier(tier.id);
            });
            this.el.tierGrid.appendChild(card);
        }
    }

    startTier(tierId) {
        const tier = QUIZ_TIERS.find((t) => t.id === tierId) || QUIZ_TIERS[0];
        this.activeTier = tier;
        this.questionQueue = [...tier.questions];
        this.currentIndex = 0;
        this.correctCount = 0;
        this.missedIds = [];
        this.isRetryMissed = false;

        this.el.tierGrid?.classList.add('hidden');
        this.el.summaryWrap?.classList.add('hidden');
        this.el.runnerWrap?.classList.remove('hidden');
        this._renderQuestion();
    }

    _startMissedRetry() {
        if (!this.activeTier || this.missedIds.length === 0) return;
        const missedSet = new Set(this.missedIds);
        this.questionQueue = this.activeTier.questions.filter((q) => missedSet.has(q.id));
        this.currentIndex = 0;
        this.correctCount = 0;
        this.missedIds = [];
        this.isRetryMissed = true;

        this.el.summaryWrap?.classList.add('hidden');
        this.el.runnerWrap?.classList.remove('hidden');
        this._renderQuestion();
    }

    _renderQuestion() {
        const q = this.questionQueue[this.currentIndex];
        if (!q) return;

        this.selectedOption = null;
        this.answered = false;

        if (this.el.tierBadge) {
            this.el.tierBadge.textContent = `${this.activeTier.badge}${this.isRetryMissed ? ' • REVIEW MISSED' : ''}`;
        }
        if (this.el.progressText) {
            this.el.progressText.textContent = `Question ${this.currentIndex + 1} / ${this.questionQueue.length}`;
        }
        if (this.el.questionText) {
            this.el.questionText.textContent = q.prompt;
        }
        if (this.el.feedbackBox) {
            this.el.feedbackBox.className = 'quiz-feedback hidden';
            this.el.feedbackBox.textContent = '';
        }
        if (this.el.btnNext) {
            this.el.btnNext.classList.add('hidden');
            this.el.btnNext.textContent =
                this.currentIndex + 1 >= this.questionQueue.length ? 'View Tier Summary' : 'Next Question';
        }

        if (!this.el.optionsList) return;
        this.el.optionsList.innerHTML = '';
        q.options.forEach((optText, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'quiz-option-btn';
            btn.dataset.optionIndex = String(idx);
            const letter = String.fromCharCode(65 + idx);
            btn.innerHTML = `<span class="quiz-opt-key">${letter}</span><span>${optText}</span>`;
            btn.addEventListener('click', () => this._selectAnswer(idx));
            this.el.optionsList.appendChild(btn);
        });
    }

    _selectAnswer(idx) {
        if (this.answered) return;
        const q = this.questionQueue[this.currentIndex];
        if (!q) return;

        this.answered = true;
        this.selectedOption = idx;
        const isCorrect = idx === q.answerIndex;

        if (isCorrect) {
            this.correctCount += 1;
            this.audio?.playCheckpoint?.();
        } else {
            this.missedIds.push(q.id);
            this.audio?.playMenuClick?.();
        }

        const buttons = this.el.optionsList?.querySelectorAll('.quiz-option-btn') || [];
        buttons.forEach((btn, bIdx) => {
            btn.disabled = true;
            if (bIdx === q.answerIndex) {
                btn.classList.add('correct');
            } else if (bIdx === idx && !isCorrect) {
                btn.classList.add('wrong');
            }
        });

        if (this.el.feedbackBox) {
            this.el.feedbackBox.className = `quiz-feedback ${isCorrect ? 'ok' : 'err'}`;
            this.el.feedbackBox.innerHTML = `<strong>${isCorrect ? 'Correct!' : 'Review Tactical Reason:'}</strong> ${q.explanation}`;
        }

        this.el.btnNext?.classList.remove('hidden');
    }

    _finishTier() {
        const total = this.questionQueue.length || 1;
        const pct = Math.round((this.correctCount / total) * 100);

        if (!this.isRetryMissed) {
            const prev = this.mastery[this.activeTier.id] || { bestPct: 0, attempts: 0 };
            this.mastery[this.activeTier.id] = {
                bestPct: Math.max(prev.bestPct || 0, pct),
                attempts: (prev.attempts || 0) + 1,
            };
            this._saveMastery();

            if (this.account?.isSignedIn()) {
                this.account
                    .saveRecord({
                        mode: 'QUIZ',
                        levelKey: this.activeTier.id,
                        score: pct,
                        coins: this.correctCount,
                    })
                    .then(() => this.onRecordSaved?.())
                    .catch(() => {
                        // Non-blocking save
                    });
            }
        }

        this.el.runnerWrap?.classList.add('hidden');
        this.el.summaryWrap?.classList.remove('hidden');

        if (this.el.summaryScore) {
            this.el.summaryScore.textContent = `${this.correctCount} / ${total} (${pct}%)`;
        }
        if (this.el.summaryDesc) {
            this.el.summaryDesc.textContent =
                pct === 100
                    ? 'Full mastery achieved! Every sector and multiplayer strategy check passed.'
                    : this.missedIds.length > 0
                    ? `You missed ${this.missedIds.length} question(s). Review those explanations right now or dive straight back into any game mode — gameplay is never locked.`
                    : 'Great review run! Replay the full tier anytime to push for 100%.';
        }
        if (this.el.btnRetryMissed) {
            if (this.missedIds.length > 0) {
                this.el.btnRetryMissed.classList.remove('hidden');
            } else {
                this.el.btnRetryMissed.classList.add('hidden');
            }
        }
    }
}
