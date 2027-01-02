import { GRAVITY_DIRECTIONS } from '../core/GravityController.js';
import { MiniCharacterBubble } from './MiniCharacterBubble.js';

const GRAVITY_ARROWS = {
    DOWN: '↓',
    UP: '↑',
    LEFT: '←',
    RIGHT: '→',
    FORWARD: '▲',
    BACKWARD: '▼',
};

/**
 * Controls all menus, HUD updates, level selection cards, settings sliders, and toast notifications.
 */
export class UIManager {
    constructor(handlers) {
        this.handlers = handlers;

        this.screens = {
            mainMenu: document.getElementById('screen-main-menu'),
            modeSelect: document.getElementById('screen-mode-select'),
            levelSelect: document.getElementById('screen-level-select'),
            puzzleSelect: document.getElementById('screen-puzzle-select'),
            quiz: document.getElementById('screen-quiz'),
            phonePair: document.getElementById('screen-phone-pair'),
            auth: document.getElementById('screen-auth'),
            profile: document.getElementById('screen-profile'),
            multiplayer: document.getElementById('screen-multiplayer'),
            mpResults: document.getElementById('screen-mp-results'),
            customize: document.getElementById('screen-customize'),
            settings: document.getElementById('screen-settings'),
            quit: document.getElementById('screen-quit'),
            exitConfirm: document.getElementById('screen-exit-confirm'),
            hud: document.getElementById('screen-hud'),
            pause: document.getElementById('screen-pause'),
            complete: document.getElementById('screen-complete'),
            endlessOver: document.getElementById('screen-endless-over'),
        };

        this.el = {
            hudExplorer: document.getElementById('hud-explorer'),
            hudLevel: document.getElementById('hud-level'),
            hudGravityBadge: document.getElementById('hud-gravity-badge'),
            hudGravityArrow: document.getElementById('hud-gravity-arrow'),
            hudGravityText: document.getElementById('hud-gravity-text'),
            hudZoneBadge: document.getElementById('hud-zone-badge'),
            hudPowerups: document.getElementById('hud-powerups'),
            hudPhoneBadge: document.getElementById('hud-phone-badge'),
            hudGravitySelector: document.getElementById('hud-gravity-selector'),
            hudTimer: document.getElementById('hud-timer'),
            hudCoins: document.getElementById('hud-coins'),
            hudCheckpointLabel: document.getElementById('hud-checkpoint-label'),
            hudCheckpoint: document.getElementById('hud-checkpoint'),
            hudDeathsLabel: document.getElementById('hud-deaths-label'),
            hudDeaths: document.getElementById('hud-deaths'),
            hudHint: document.getElementById('hud-hint'),
            hudPrompt: document.getElementById('hud-interact-prompt'),
            hudBanner: document.getElementById('hud-status-banner'),
            hudVoiceCaption: document.getElementById('hud-voice-caption'),
            hudTutorialCard: document.getElementById('hud-tutorial-card'),
            tutorialStepTitle: document.getElementById('tutorial-step-title'),
            tutorialStepText: document.getElementById('tutorial-step-text'),
            tutorialStepExtra: document.getElementById('tutorial-step-extra'),
            tutorialDots: document.getElementById('tutorial-dots'),
            btnTutorialNext: document.getElementById('btn-tutorial-next'),
            deathFlash: document.getElementById('death-flash'),
            pointerPrompt: document.getElementById('pointer-lock-hint'),

            levelGrid: document.getElementById('level-grid'),
            puzzleGrid: document.getElementById('puzzle-grid'),

            menuAccountChip: document.getElementById('menu-account-chip'),
            menuAccountText: document.getElementById('menu-account-text'),
            btnMenuLogout: document.getElementById('btn-menu-logout'),
            modeCampaignMeta: document.getElementById('mode-campaign-meta'),
            modeInfinityMeta: document.getElementById('mode-infinity-meta'),
            modePuzzleMeta: document.getElementById('mode-puzzle-meta'),

            hudShiftWidget: document.getElementById('hud-shift-widget'),
            hudShiftPhase: document.getElementById('hud-shift-phase'),
            hudShiftTimer: document.getElementById('hud-shift-timer'),
            hudShiftFill: document.getElementById('hud-shift-fill'),

            hudMpStandings: document.getElementById('hud-mp-standings'),
            hudMpCountdown: document.getElementById('hud-mp-countdown'),

            authAlert: document.getElementById('auth-alert'),
            authVerifyBox: document.getElementById('auth-verify-box'),
            btnAuthContinue: document.getElementById('btn-auth-continue'),
            phoneQrBox: document.getElementById('phone-qr-box'),
            phoneServerUrlInput: document.getElementById('phone-server-url'),
            phonePairCode: document.getElementById('phone-pair-code'),
            phonePairUrl: document.getElementById('phone-pair-url'),
            phonePairStatus: document.getElementById('phone-pair-status'),
            btnPhoneDisconnect: document.getElementById('btn-phone-disconnect'),
            verifyCodeInput: document.getElementById('verify-code-input'),
            formLogin: document.getElementById('form-login'),
            formRegister: document.getElementById('form-register'),
            formForgotWrap: document.getElementById('form-forgot-wrap'),
            formForgot: document.getElementById('form-forgot'),
            formReset: document.getElementById('form-reset'),
            formVerifyEmail: document.getElementById('form-verify-email'),

            profileHeading: document.getElementById('profile-heading'),
            profileMetaStrip: document.getElementById('profile-meta-strip'),
            profileVerifyBanner: document.getElementById('profile-verify-banner'),
            profileVerifyAlert: document.getElementById('profile-verify-alert'),
            profileVerifyCode: document.getElementById('profile-verify-code'),
            profileRecordsGrid: document.getElementById('profile-records-grid'),

            mpAlert: document.getElementById('mp-alert'),
            mpTrackSelect: document.getElementById('mp-track-select'),
            mpEntryView: document.getElementById('mp-entry-view'),
            mpLobbyView: document.getElementById('mp-lobby-view'),
            mpRoomList: document.getElementById('mp-room-list'),
            mpJoinCode: document.getElementById('mp-join-code'),
            mpRoomCode: document.getElementById('mp-room-code'),
            mpRoomStatus: document.getElementById('mp-room-status'),
            mpLobbyHint: document.getElementById('mp-lobby-hint'),
            mpRoster: document.getElementById('mp-roster'),
            btnMpReady: document.getElementById('btn-mp-ready'),
            btnMpStart: document.getElementById('btn-mp-start'),
            mpResultTitle: document.getElementById('mp-result-title'),
            mpResultSubtitle: document.getElementById('mp-result-subtitle'),
            mpResultsList: document.getElementById('mp-results-list'),
            authDevGoogleBox: document.getElementById('auth-dev-google-box'),
            formDevGoogle: document.getElementById('form-dev-google'),
            devGoogleEmail: document.getElementById('dev-google-email'),
            devGoogleName: document.getElementById('dev-google-name'),

            musicSlider: document.getElementById('setting-music'),
            musicVal: document.getElementById('setting-music-val'),
            btnMuteMusic: document.getElementById('btn-mute-music'),
            sfxSlider: document.getElementById('setting-sfx'),
            sfxVal: document.getElementById('setting-sfx-val'),
            btnMuteSfx: document.getElementById('btn-mute-sfx'),
            voiceSlider: document.getElementById('setting-voice'),
            voiceVal: document.getElementById('setting-voice-val'),
            btnMuteVoice: document.getElementById('btn-mute-voice'),
            popupMsgsSelect: document.getElementById('setting-popup-msgs'),
            dialogueLangSelect: document.getElementById('setting-dialogue-lang'),
            serverUrlInput: document.getElementById('setting-server-url'),
            sensSlider: document.getElementById('setting-sens'),
            sensVal: document.getElementById('setting-sens-val'),
            qualitySelect: document.getElementById('setting-quality'),
            viewSelect: document.getElementById('setting-view'),
            mouseSelect: document.getElementById('setting-mouse'),
            touchSelect: document.getElementById('setting-touch'),
            orientationSelect: document.getElementById('setting-orientation'),
            btnHudView: document.getElementById('btn-hud-view'),

            customName: document.getElementById('custom-name'),
            customArchetypeGrid: document.getElementById('custom-archetype-grid'),
            customVisor: document.getElementById('custom-visor'),
            customFace: document.getElementById('custom-face'),
            customSuitSwatches: document.getElementById('custom-suit-swatches'),
            customTrimSwatches: document.getElementById('custom-trim-swatches'),

            completeSubtitle: document.getElementById('complete-subtitle'),
            completeTime: document.getElementById('complete-time'),
            completeDeaths: document.getElementById('complete-deaths'),
            completeCoins: document.getElementById('complete-coins'),
            btnNextLevel: document.getElementById('btn-next-level'),

            endlessReason: document.getElementById('endless-reason'),
            endlessDistance: document.getElementById('endless-distance'),
            endlessBest: document.getElementById('endless-best'),
            endlessCoins: document.getElementById('endless-coins'),
        };

        this.bannerTimer = 0;
        this.voiceCaptionTimer = 0;
        this.miniBubble = new MiniCharacterBubble(this.el.hudVoiceCaption);
        this._bindEvents();
    }

    _bindEvents() {
        document.getElementById('btn-play').addEventListener('click', () => this.handlers.onOpenModes());
        document.getElementById('btn-tutorial')?.addEventListener('click', () => this.handlers.onStartTutorial?.());
        document.getElementById('btn-tutorial-skip')?.addEventListener('click', () => this.handlers.onTutorialSkip?.());
        document.getElementById('btn-tutorial-next')?.addEventListener('click', () => this.handlers.onTutorialNext?.());
        document.getElementById('btn-quiz')?.addEventListener('click', () => this.handlers.onOpenQuiz());
        document.getElementById('btn-quiz-back')?.addEventListener('click', () => this.showScreen('mainMenu'));
        document.getElementById('btn-phone-controller')?.addEventListener('click', () => this.handlers.onOpenPhoneController('mainMenu'));
        document.getElementById('btn-pause-phone')?.addEventListener('click', () => this.handlers.onOpenPhoneController('pause'));
        document.getElementById('btn-phone-regenerate')?.addEventListener('click', () => this.handlers.onRegeneratePhonePair());
        document.getElementById('btn-phone-disconnect')?.addEventListener('click', () => this.handlers.onDisconnectPhone());
        document.getElementById('btn-phone-back')?.addEventListener('click', () => this.handlers.onClosePhonePair());
        const btBanner = document.getElementById('phone-bt-banner');
        const btBtn = document.getElementById('btn-open-bt-gamepad');
        if (window.AndroidBtGamepad && btBanner && btBtn) {
            btBanner.classList.remove('hidden');
            btBtn.addEventListener('click', () => {
                window.location.href = './bt_controller.html';
            });
        }
        document.getElementById('btn-account')?.addEventListener('click', () => this.handlers.onOpenAccount());
        document.getElementById('menu-account-chip')?.addEventListener('click', () => this.handlers.onOpenAccount());
        this.el.btnMenuLogout?.addEventListener('click', () => this.handlers.onLogout());
        this.el.btnAuthContinue?.addEventListener('click', () => this.handlers.onAuthContinue());
        document.getElementById('btn-customize').addEventListener('click', () => this.handlers.onOpenCustomize());
        document.getElementById('btn-fullscreen')?.addEventListener('click', () => this.toggleFullscreen());
        document.getElementById('btn-settings').addEventListener('click', () => this.handlers.onOpenSettings());
        document.getElementById('btn-quit').addEventListener('click', () => this.handlers.onQuit());

        document.getElementById('btn-mode-campaign')?.addEventListener('click', () => this.handlers.onOpenLevels());
        document.getElementById('btn-mode-infinity')?.addEventListener('click', () => this.handlers.onPlayInfinity());
        document.getElementById('btn-mode-puzzle')?.addEventListener('click', () => this.handlers.onOpenPuzzles());
        document.getElementById('btn-modes-back')?.addEventListener('click', () => this.showScreen('mainMenu'));

        document.getElementById('btn-levels-back').addEventListener('click', () => this.showScreen('modeSelect'));
        document.getElementById('btn-puzzles-back')?.addEventListener('click', () => this.showScreen('modeSelect'));
        document.getElementById('btn-customize-back').addEventListener('click', () => this.handlers.onCloseCustomize());
        document.getElementById('btn-reset-progress')?.addEventListener('click', () => {
            this.handlers.onResetLocalProgress();
            const badge = document.getElementById('settings-reset-status');
            if (badge) {
                badge.classList.remove('hidden');
                setTimeout(() => badge.classList.add('hidden'), 2400);
            }
        });
        document.getElementById('btn-settings-back').addEventListener('click', () => this.handlers.onCloseSettings());
        document.getElementById('btn-quit-return').addEventListener('click', () => this.showScreen('mainMenu'));
        document.getElementById('btn-exit-yes-stay')?.addEventListener('click', () => this.handlers.onExitConfirmStay?.());
        document.getElementById('btn-exit-no-quit')?.addEventListener('click', () => this.handlers.onExitConfirmQuit?.());

        // Auth tabs & forms
        document.querySelectorAll('.auth-tab').forEach((tab) => {
            tab.addEventListener('click', () => this.setAuthTab(tab.dataset.tab));
        });
        document.getElementById('btn-auth-back')?.addEventListener('click', () => this.handlers.onCloseAuth());

        this.el.formLogin?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handlers.onLogin({
                identifier: document.getElementById('login-identifier').value,
                password: document.getElementById('login-password').value,
            });
        });

        this.el.formRegister?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handlers.onRegister({
                email: document.getElementById('reg-email').value,
                username: document.getElementById('reg-username').value,
                password: document.getElementById('reg-password').value,
            });
        });

        this.el.formForgot?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handlers.onForgotPassword(document.getElementById('forgot-email').value);
        });

        this.el.formReset?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handlers.onResetPassword({
                email: document.getElementById('reset-email').value,
                code: document.getElementById('reset-code').value,
                newPassword: document.getElementById('reset-password').value,
            });
        });

        this.el.formVerifyEmail?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handlers.onVerifyEmail(this.el.verifyCodeInput?.value || '');
        });

        document.getElementById('btn-resend-verify')?.addEventListener('click', () => this.handlers.onResendVerification());
        document.getElementById('btn-google-signin')?.addEventListener('click', () => this.handlers.onGoogleSignIn?.());
        document.getElementById('btn-offline-signin')?.addEventListener('click', () => this.handlers.onOfflineSignIn?.());
        document.getElementById('btn-dev-google-cancel')?.addEventListener('click', () => {
            this.el.authDevGoogleBox?.classList.add('hidden');
        });
        this.el.formDevGoogle?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handlers.onDevGoogleSubmit?.({
                devEmail: this.el.devGoogleEmail?.value || '',
                devName: this.el.devGoogleName?.value || '',
            });
        });

        // Profile controls
        document.getElementById('btn-profile-verify')?.addEventListener('click', () => {
            this.handlers.onVerifyEmail(this.el.profileVerifyCode?.value || '');
        });
        document.getElementById('btn-profile-resend')?.addEventListener('click', () => this.handlers.onResendVerification());
        document.getElementById('btn-profile-customize')?.addEventListener('click', () => this.handlers.onOpenCustomize());
        document.getElementById('btn-delete-account')?.addEventListener('click', () => this.handlers.onDeleteAccount?.());
        document.getElementById('btn-logout')?.addEventListener('click', () => this.handlers.onLogout());
        document.getElementById('btn-profile-back')?.addEventListener('click', () => this.showScreen('mainMenu'));

        // Multiplayer lobby controls
        document.getElementById('btn-mp-quick')?.addEventListener('click', () => {
            const trackMode = this.el.mpTrackSelect?.value || 'BASIC';
            this.handlers.onMpQuickMatch(trackMode);
        });
        document.getElementById('btn-mp-offline-ghost')?.addEventListener('click', () => {
            const trackMode = this.el.mpTrackSelect?.value || 'BASIC';
            this.handlers.onMpOfflineGhost?.(trackMode);
        });
        document.getElementById('btn-mp-host')?.addEventListener('click', () => {
            const trackMode = this.el.mpTrackSelect?.value || 'SPEEDWAY';
            this.handlers.onMpHostRoom(trackMode);
        });
        document.getElementById('btn-mp-refresh')?.addEventListener('click', () => this.handlers.onMpRefresh());
        document.getElementById('form-mp-join')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handlers.onMpJoinRoom(this.el.mpJoinCode?.value || '');
        });
        this.el.btnMpReady?.addEventListener('click', () => this.handlers.onMpToggleReady());
        this.el.btnMpStart?.addEventListener('click', () => this.handlers.onMpStartRace());
        document.getElementById('btn-mp-leave')?.addEventListener('click', () => this.handlers.onMpLeaveRoom());
        document.getElementById('btn-mp-back')?.addEventListener('click', () => this.handlers.onMpBack());
        document.getElementById('btn-mp-results-lobby')?.addEventListener('click', () => this.handlers.onOpenMultiplayer());
        document.getElementById('btn-mp-results-menu')?.addEventListener('click', () => this.handlers.onMainMenu());

        document.getElementById('btn-hud-pause').addEventListener('click', (e) => {
            e.stopPropagation();
            this.handlers.onPause();
        });

        this.el.btnHudView.addEventListener('click', (e) => {
            e.stopPropagation();
            this.handlers.onToggleView();
        });

        document.getElementById('btn-resume').addEventListener('click', () => this.handlers.onResume());
        document.getElementById('btn-pause-restart').addEventListener('click', () => this.handlers.onRestart());
        document.getElementById('btn-pause-menu').addEventListener('click', () => this.handlers.onMainMenu());

        document.getElementById('btn-complete-restart').addEventListener('click', () => this.handlers.onRestart());
        document.getElementById('btn-complete-menu').addEventListener('click', () => this.handlers.onMainMenu());
        this.el.btnNextLevel.addEventListener('click', () => this.handlers.onNextLevel());

        document.getElementById('btn-endless-retry').addEventListener('click', () => this.handlers.onPlayInfinity());
        document.getElementById('btn-endless-menu').addEventListener('click', () => this.handlers.onMainMenu());

        this.el.musicSlider.addEventListener('input', (e) => {
            const v = parseFloat(e.target.value);
            this.el.musicVal.textContent = `${Math.round(v * 100)}%`;
            this.handlers.onMusicVolumeChange(v);
        });

        this.el.sfxSlider.addEventListener('input', (e) => {
            const v = parseFloat(e.target.value);
            this.el.sfxVal.textContent = `${Math.round(v * 100)}%`;
            this.handlers.onSfxVolumeChange(v);
        });

        this.el.voiceSlider?.addEventListener('input', (e) => {
            const v = parseFloat(e.target.value);
            if (this.el.voiceVal) this.el.voiceVal.textContent = `${Math.round(v * 100)}%`;
            this.handlers.onVoiceVolumeChange?.(v);
        });

        this.el.btnMuteMusic?.addEventListener('click', () => this.handlers.onToggleMusicMute());
        this.el.btnMuteSfx?.addEventListener('click', () => this.handlers.onToggleSfxMute());
        this.el.btnMuteVoice?.addEventListener('click', () => this.handlers.onToggleVoiceMute?.());
        this.el.popupMsgsSelect?.addEventListener('change', (e) => {
            this.handlers.onPopupMessagesChange?.(e.target.value === 'ON');
        });
        this.el.dialogueLangSelect?.addEventListener('change', (e) => {
            this.handlers.onDialogueLanguageChange?.(e.target.value);
        });
        this.el.serverUrlInput?.addEventListener('change', (e) => {
            this.handlers.onServerUrlChange(e.target.value);
        });

        this.el.sensSlider.addEventListener('input', (e) => {
            const v = parseFloat(e.target.value);
            this.el.sensVal.textContent = `${v.toFixed(1)}x`;
            this.handlers.onSensitivityChange(v);
        });

        this.el.viewSelect.addEventListener('change', (e) => {
            this.handlers.onViewModeChange(e.target.value);
        });

        this.el.mouseSelect.addEventListener('change', (e) => {
            this.handlers.onMouseControlsChange(e.target.value === 'ON');
        });

        this.el.touchSelect.addEventListener('change', (e) => {
            this.handlers.onTouchControlsChange(e.target.value);
        });

        this.el.orientationSelect.addEventListener('change', (e) => {
            this.handlers.onOrientationChange(e.target.value);
        });

        this.el.qualitySelect.addEventListener('change', (e) => {
            this.handlers.onQualityChange(e.target.value);
        });

        this.el.customName.addEventListener('input', (e) => {
            this.handlers.onCustomizeChange({ name: e.target.value.trim() || 'Explorer' });
        });

        this.el.customVisor.addEventListener('change', (e) => {
            this.handlers.onCustomizeChange({ visorFinish: e.target.value });
        });

        this.el.customFace?.addEventListener('change', (e) => {
            this.handlers.onCustomizeChange({ faceStyle: e.target.value });
        });

        this.el.customSuitSwatches?.querySelectorAll('.swatch').forEach((btn) => {
            btn.addEventListener('click', () => {
                this._markActiveSwatch(this.el.customSuitSwatches, btn.dataset.color);
                this.handlers.onCustomizeChange({ suitColor: btn.dataset.color });
            });
        });

        this.el.customTrimSwatches?.querySelectorAll('.swatch').forEach((btn) => {
            btn.addEventListener('click', () => {
                this._markActiveSwatch(this.el.customTrimSwatches, btn.dataset.color);
                this.handlers.onCustomizeChange({ trimColor: btn.dataset.color });
            });
        });

        this.el.customArchetypeGrid?.querySelectorAll('.archetype-card').forEach((btn) => {
            btn.addEventListener('click', () => {
                const cid = btn.dataset.archetype;
                this._markActiveArchetype(cid);
                this.handlers.onCustomizeChange({ characterId: cid });
            });
        });

        this.el.hudGravitySelector?.querySelectorAll('.grav-dir-btn').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.handlers.onManualGravity?.(btn.dataset.gdir);
            });
        });
    }

    _markActiveArchetype(characterId) {
        if (!this.el.customArchetypeGrid) return;
        this.el.customArchetypeGrid.querySelectorAll('.archetype-card').forEach((c) => {
            c.classList.toggle('active', c.dataset.archetype === characterId);
        });
    }

    _markActiveSwatch(container, color) {
        if (!container) return;
        container.querySelectorAll('.swatch').forEach((s) => {
            s.classList.toggle('active', s.dataset.color?.toLowerCase() === color?.toLowerCase());
        });
    }

    initCustomization(cfg) {
        if (this.el.customName) this.el.customName.value = cfg.name || 'Aryan';
        if (this.el.customVisor) this.el.customVisor.value = cfg.visorFinish || 'CYAN_CHROME';
        if (this.el.customFace) this.el.customFace.value = cfg.faceStyle || 'CLASSIC_BOT';
        if (this.el.hudExplorer) this.el.hudExplorer.textContent = (cfg.name || 'Aryan').toUpperCase();
        this.miniBubble?.setCustomization(cfg);
        this._markActiveArchetype(cfg.characterId || 'SPRINTER');
        this._markActiveSwatch(this.el.customSuitSwatches, cfg.suitColor);
        this._markActiveSwatch(this.el.customTrimSwatches, cfg.trimColor);
    }

    initSettings(
        musicVol,
        sfxVol,
        sensitivityScale,
        viewMode = 'THIRD_PERSON',
        mouseEnabled = true,
        touchMode = 'AUTO',
        orientationMode = 'AUTO',
        quality = 'AUTO',
        popupMsgsEnabled = true,
        musicMuted = false,
        sfxMuted = false,
        serverUrl = '',
        dialogueLang = 'hindi',
        voiceVol = 0.85,
        voiceMuted = false
    ) {
        this.el.musicSlider.value = String(musicVol);
        this.el.musicVal.textContent = `${Math.round(musicVol * 100)}%`;
        this.el.sfxSlider.value = String(sfxVol);
        this.el.sfxVal.textContent = `${Math.round(sfxVol * 100)}%`;
        if (this.el.voiceSlider) this.el.voiceSlider.value = String(voiceVol);
        if (this.el.voiceVal) this.el.voiceVal.textContent = `${Math.round(voiceVol * 100)}%`;
        this.setPopupMessagesEnabled(popupMsgsEnabled);
        this.updateMuteButtons({ musicMuted, sfxMuted, voiceMuted });
        if (this.el.serverUrlInput && serverUrl) {
            this.el.serverUrlInput.value = serverUrl;
        }
        this.el.sensSlider.value = String(sensitivityScale);
        this.el.sensVal.textContent = `${sensitivityScale.toFixed(1)}x`;
        this.setViewMode(viewMode);
        this.setMouseControls(mouseEnabled);
        this.setTouchMode(touchMode);
        this.setOrientationMode(orientationMode);
        this.setQuality(quality);
        this.setDialogueLanguage(dialogueLang);
    }

    setPopupMessagesEnabled(enabled) {
        if (this.el.popupMsgsSelect) {
            this.el.popupMsgsSelect.value = enabled ? 'ON' : 'OFF';
        }
        if (!enabled) {
            this.miniBubble?.hide();
            this.voiceCaptionTimer = 0;
        }
    }

    toggleFullscreen() {
        try {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen?.().catch(() => {});
            } else {
                document.exitFullscreen?.().catch(() => {});
            }
        } catch {
            // Ignore unsupported fullscreen API
        }
    }

    setDialogueLanguage(lang) {
        if (this.el.dialogueLangSelect) {
            const val = String(lang || '').toLowerCase();
            if (val === 'marathi' || val === 'marnglish' || val === 'mr') {
                this.el.dialogueLangSelect.value = 'marathi';
            } else if (val === 'english' || val === 'en' || val === 'pilot') {
                this.el.dialogueLangSelect.value = 'english';
            } else {
                this.el.dialogueLangSelect.value = 'hindi';
            }
        }
    }

    updateMuteButtons({ musicMuted, sfxMuted, voiceMuted }) {
        const apply = (btn, isMuted) => {
            if (!btn) return;
            btn.classList.toggle('muted', Boolean(isMuted));
            btn.textContent = isMuted ? 'Muted' : 'Mute';
        };
        apply(this.el.btnMuteMusic, musicMuted);
        apply(this.el.btnMuteSfx, sfxMuted);
        if (typeof voiceMuted === 'boolean') apply(this.el.btnMuteVoice, voiceMuted);
    }

    setQuality(quality) {
        if (this.el.qualitySelect) {
            this.el.qualitySelect.value = quality;
        }
    }

    setTouchMode(mode) {
        if (this.el.touchSelect) {
            this.el.touchSelect.value = mode;
        }
    }

    setOrientationMode(mode) {
        if (this.el.orientationSelect) {
            this.el.orientationSelect.value = mode;
        }
    }

    setMouseControls(enabled) {
        if (this.el.mouseSelect) {
            this.el.mouseSelect.value = enabled ? 'ON' : 'OFF';
        }
    }

    setViewMode(viewMode) {
        const isFirst = viewMode === 'FIRST_PERSON';
        if (this.el.viewSelect) this.el.viewSelect.value = isFirst ? 'FIRST_PERSON' : 'THIRD_PERSON';
        if (this.el.btnHudView) {
            this.el.btnHudView.textContent = isFirst ? '👁 1st Person' : '👁 3rd Person';
        }
    }

    renderLevelList(levels, progressMap, endlessBest = 0) {
        this.totalCampaignLevels = levels.length;
        this.el.levelGrid.innerHTML = '';
        levels.forEach((lvl, idx) => {
            const record = progressMap[lvl.id];
            const card = document.createElement('button');
            card.className = 'level-card';
            card.innerHTML = `
                <div class="level-card-top">
                    <span class="level-num">LEVEL ${lvl.id}</span>
                    ${record ? `<span class="level-badge">CLEAR • ${this.formatTime(record.bestTime)}</span>` : `<span class="level-badge pending">SECTOR ${lvl.id}</span>`}
                </div>
                <div class="level-title">${lvl.name}</div>
                <div class="level-desc">${lvl.subtitle}</div>
            `;
            card.addEventListener('click', () => this.handlers.onSelectLevel(idx));
            this.el.levelGrid.appendChild(card);
        });

        const infCard = document.createElement('button');
        infCard.className = 'level-card level-card-infinity';
        infCard.innerHTML = `
            <div class="level-card-top">
                <span class="level-num" style="color:#fbbf24">LEVEL ∞ • 1 LIFE</span>
                <span class="level-badge" style="color:#fbbf24;border-color:rgba(245,158,11,0.45);background:rgba(245,158,11,0.14)">BEST • ${endlessBest} m</span>
            </div>
            <div class="level-title">Infinity Run</div>
            <div class="level-desc">Endless procedural orbital course with 1 life and escalating difficulty.</div>
        `;
        infCard.addEventListener('click', () => this.handlers.onPlayInfinity());
        this.el.levelGrid.appendChild(infCard);
    }

    showScreen(name) {
        Object.entries(this.screens).forEach(([key, el]) => {
            if (!el) return;
            el.classList.toggle('hidden', key !== name);
        });
        if (name !== 'hud' && name !== 'mainMenu') {
            this.miniBubble?.hide();
            this.voiceCaptionTimer = 0;
        }
    }

    showHudAndOverlay(overlayName) {
        Object.entries(this.screens).forEach(([key, el]) => {
            if (!el) return;
            const visible = key === 'hud' || key === overlayName;
            el.classList.toggle('hidden', !visible);
        });
    }

    setLevelInfo(level) {
        if (level.isTutorial) {
            this.el.hudLevel.textContent = 'TUTORIAL — TRAINING BAY';
        } else if (level.isEndless) {
            this.el.hudLevel.textContent = 'LEVEL ∞ — INFINITY RUN (1 LIFE)';
        } else if (level.isPuzzle) {
            this.el.hudLevel.textContent = `PUZZLE ${level.num} — ${level.name.toUpperCase()}`;
        } else if (level.isMultiplayer) {
            this.el.hudLevel.textContent = `RACE — ${level.name.toUpperCase()}`;
        } else {
            this.el.hudLevel.textContent = `LEVEL ${level.id} — ${level.name.toUpperCase()}`;
        }
        this.el.hudHint.textContent = level.isTutorial ? '' : (level.hint || '');
        this.el.hudHint.classList.toggle('hidden', Boolean(level.isTutorial) || !level.hint);
        this.el.hudCheckpointLabel.textContent = level.isEndless ? 'DISTANCE' : 'CHECKPOINT';
        this.el.hudDeathsLabel.textContent = level.isEndless ? 'LIFE' : 'DEATHS';
        this.el.hudShiftWidget?.classList.toggle('hidden', !level.isPuzzle);
        this.el.hudMpStandings?.classList.toggle('hidden', !level.isMultiplayer);
        this.el.hudMpCountdown?.classList.add('hidden');
    }

    updateTutorialCard(step, index = 0, total = 8, activeClassId = 'SPRINTER') {
        const card = this.el.hudTutorialCard;
        if (!card) return;
        if (!step) {
            card.classList.add('hidden');
            document.getElementById('screen-hud')?.classList.remove('tutorial-mode');
            return;
        }
        card.classList.remove('hidden');
        document.getElementById('screen-hud')?.classList.add('tutorial-mode');
        this.el.hudVoiceCaption?.classList.add('hidden');
        this.voiceCaptionTimer = 0;
        if (this.el.tutorialStepTitle) this.el.tutorialStepTitle.textContent = step.title;
        if (this.el.tutorialStepText) this.el.tutorialStepText.textContent = step.text;
        if (this.el.tutorialStepExtra) {
            const extra = this.el.tutorialStepExtra;
            extra.innerHTML = '';
            const hasChips = Array.isArray(step.chips) && step.chips.length > 0;
            const hasClasses = Boolean(step.showClassPicker);
            if (!hasChips && !hasClasses) {
                extra.classList.add('hidden');
            } else {
                extra.classList.remove('hidden');
                if (hasChips) {
                    const row = document.createElement('div');
                    row.className = 'tutorial-chips';
                    for (const ch of step.chips) {
                        const pill = document.createElement('span');
                        pill.className = 'tutorial-chip';
                        pill.style.setProperty('--tc', ch.color || '#38bdf8');
                        pill.textContent = ch.label;
                        row.appendChild(pill);
                    }
                    extra.appendChild(row);
                }
                if (hasClasses) {
                    const row = document.createElement('div');
                    row.className = 'tutorial-class-row';
                    const classes = [
                        { id: 'SPRINTER', name: 'Sprinter', perk: '+10% Speed', color: '#38bdf8' },
                        { id: 'ACROBAT', name: 'Acrobat', perk: '+10% Jump/Air', color: '#4ade80' },
                        { id: 'TITAN', name: 'Titan', perk: 'Guard / 6s', color: '#fbbf24' },
                    ];
                    for (const cls of classes) {
                        const btn = document.createElement('button');
                        btn.type = 'button';
                        btn.className = 'tutorial-class-btn' + (activeClassId === cls.id ? ' active' : '');
                        btn.style.setProperty('--tc', cls.color);
                        btn.innerHTML = `<strong>${cls.name}</strong><small>${cls.perk}</small>`;
                        btn.addEventListener('click', () => {
                            row.querySelectorAll('.tutorial-class-btn').forEach((b) => b.classList.remove('active'));
                            btn.classList.add('active');
                            this.handlers.onTutorialClassSelect?.(cls.id);
                        });
                        row.appendChild(btn);
                    }
                    extra.appendChild(row);
                }
            }
        }
        if (this.el.btnTutorialNext) {
            this.el.btnTutorialNext.textContent = index >= total - 1 ? 'Start Playing →' : 'Next →';
        }
        if (this.el.tutorialDots) {
            this.el.tutorialDots.innerHTML = '';
            for (let i = 0; i < total; i++) {
                const dot = document.createElement('span');
                dot.className = 'tutorial-dot' + (i === index ? ' active' : (i < index ? ' done' : ''));
                this.el.tutorialDots.appendChild(dot);
            }
        }
    }

    updatePuzzleHUD(status) {
        if (!this.el.hudShiftWidget) return;
        if (!status) {
            this.el.hudShiftWidget.classList.add('hidden');
            return;
        }
        this.el.hudShiftWidget.classList.remove('hidden');
        this.el.hudShiftWidget.classList.toggle('warning', Boolean(status.isWarning));
        const phaseLetters = ['A', 'B', 'C', 'D'];
        const cur = phaseLetters[status.phase] || String(status.phase + 1);
        const nxt = phaseLetters[status.nextPhase] || String(status.nextPhase + 1);
        this.el.hudShiftPhase.textContent = `PHASE ${cur} → NEXT ${nxt}`;
        this.el.hudShiftTimer.textContent = status.isWarning
            ? `⚠ SHIFT IN ${status.timeRemaining.toFixed(1)}s`
            : `SHIFT IN ${status.timeRemaining.toFixed(1)}s`;
        const pct = Math.max(0, Math.min(100, (status.timeRemaining / status.shiftInterval) * 100));
        this.el.hudShiftFill.style.width = `${pct}%`;
    }

    updateAccountUI({ user, progressMap, puzzleProgress, puzzleTotal, endlessBest }) {
        if (this.el.menuAccountChip && this.el.menuAccountText) {
            this.el.menuAccountChip.classList.toggle('signed-in', Boolean(user));
            if (user) {
                const badge = user.isOffline
                    ? 'Offline Local'
                    : (user.auth_provider === 'google' ? 'Google' : (user.email_verified ? 'Verified' : 'Signed In'));
                this.el.menuAccountText.textContent = `${user.username} • ${badge}`;
            } else {
                this.el.menuAccountText.textContent = 'Guest Pilot • Sign In (Online or Offline)';
            }
        }
        this.el.btnMenuLogout?.classList.toggle('hidden', !user);
        if (this.el.modeCampaignMeta) {
            const total = this.totalCampaignLevels || 10;
            const clears = Object.keys(progressMap || {}).length;
            this.el.modeCampaignMeta.textContent = `${total} Sectors • ${clears}/${total} Cleared`;
        }
        if (this.el.modeInfinityMeta) {
            this.el.modeInfinityMeta.textContent = `Best: ${endlessBest || 0} m`;
        }
        if (this.el.modePuzzleMeta) {
            const pTotal = puzzleTotal || this.totalPuzzleArenas || 8;
            this.totalPuzzleArenas = pTotal;
            const pClears = Object.keys(puzzleProgress || {}).length;
            this.el.modePuzzleMeta.textContent = `${pTotal} Arenas • ${pClears}/${pTotal} Cleared`;
        }
    }

    renderPuzzleList(arenas, puzzleProgress = {}) {
        if (!this.el.puzzleGrid) return;
        this.el.puzzleGrid.innerHTML = '';
        arenas.forEach((arena, idx) => {
            const rec = puzzleProgress[arena.id];
            const card = document.createElement('button');
            card.className = 'level-card';
            card.innerHTML = `
                <div class="level-card-top">
                    <span class="level-num" style="color:#2dd4bf">PUZZLE ${arena.num} • ${arena.phaseCount} PHASES</span>
                    ${rec ? `<span class="level-badge">BEST • ${this.formatTime(rec.bestTime)}</span>` : `<span class="level-badge pending">3.0s SHIFT</span>`}
                </div>
                <div class="level-title">${arena.name}</div>
                <div class="level-desc">${arena.subtitle}</div>
            `;
            card.addEventListener('click', () => this.handlers.onSelectPuzzle(idx));
            this.el.puzzleGrid.appendChild(card);
        });
    }

    setAuthTab(tabName) {
        const clean = tabName === 'register' || tabName === 'forgot' ? tabName : 'login';
        document.querySelectorAll('.auth-tab').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.tab === clean);
        });
        this.el.formLogin?.classList.toggle('hidden', clean !== 'login');
        this.el.formRegister?.classList.toggle('hidden', clean !== 'register');
        this.el.formForgotWrap?.classList.toggle('hidden', clean !== 'forgot');
        this.clearAuthAlert();
    }

    showAuthAlert(msg, type = 'info') {
        if (!this.el.authAlert) return;
        this.el.authAlert.textContent = msg;
        this.el.authAlert.className = `auth-alert ${type === 'error' ? 'error' : (type === 'success' ? 'success' : '')}`;
        this.el.authAlert.classList.remove('hidden');
    }

    clearAuthAlert() {
        if (this.el.authAlert) {
            this.el.authAlert.classList.add('hidden');
            this.el.authAlert.textContent = '';
        }
    }

    showProfileVerifyAlert(msg, type = 'info') {
        if (!this.el.profileVerifyAlert) return;
        this.el.profileVerifyAlert.textContent = msg;
        this.el.profileVerifyAlert.style.color = type === 'error' ? '#fca5a5' : (type === 'success' ? '#86efac' : '#7dd3fc');
        this.el.profileVerifyAlert.classList.remove('hidden');
    }

    setVerifyBoxVisible(visible, continueLabel = null) {
        this.el.authVerifyBox?.classList.toggle('hidden', !visible);
        if (this.el.btnAuthContinue) {
            this.el.btnAuthContinue.classList.toggle('hidden', !continueLabel);
            if (continueLabel) this.el.btnAuthContinue.textContent = continueLabel;
        }
    }

    _escapeHtml(raw) {
        return String(raw ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    _safeColor(raw, fallback = '#38bdf8') {
        const s = String(raw ?? '').trim();
        return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
    }

    renderProfile({ user, profile, records = [], recentMatches = [] }) {
        if (!user) return;
        if (this.el.profileHeading) {
            this.el.profileHeading.textContent = `${profile?.explorerName || user.username} — Pilot Profile`;
        }
        if (this.el.profileMetaStrip) {
            const vBadge = user.email_verified
                ? '<span class="level-badge">EMAIL VERIFIED</span>'
                : '<span class="level-badge pending" style="color:#fbbf24;border-color:rgba(251,191,36,0.4)">EMAIL UNVERIFIED</span>';
            this.el.profileMetaStrip.innerHTML = `
                <span class="mp-chip">Username: ${this._escapeHtml(user.username)}</span>
                <span class="mp-chip">Email: ${this._escapeHtml(user.email)}</span>
                ${vBadge}
            `;
        }
        this.el.profileVerifyBanner?.classList.toggle('hidden', Boolean(user.email_verified));

        if (this.el.profileRecordsGrid) {
            this.el.profileRecordsGrid.innerHTML = '';
            if (records.length === 0) {
                this.el.profileRecordsGrid.innerHTML = `
                    <div class="profile-record-card" style="grid-column:1/-1;text-align:center;color:var(--text-muted)">
                        No saved mission records yet. Complete Campaign levels, Infinity runs, Gravity Shift puzzles, or Multiplayer races to log your stats!
                    </div>`;
            } else {
                for (const rec of records) {
                    const card = document.createElement('div');
                    card.className = 'profile-record-card';
                    const safeScore = Number(rec.bestScore) || 0;
                    const safeWins = Number(rec.wins) || 0;
                    const safeMatches = Number(rec.matchesPlayed) || 0;
                    const safeCoins = Number(rec.bestCoins) || 0;
                    const statLine = rec.mode === 'INFINITY'
                        ? `Best Distance: <strong>${safeScore} m</strong>`
                        : (rec.mode === 'QUIZ'
                            ? `Best Mastery: <strong>${safeScore}%</strong>`
                            : (rec.mode === 'MULTIPLAYER'
                                ? `Wins: <strong>${safeWins}</strong> / ${safeMatches} • Best: ${rec.bestTimeMs ? this.formatTime(rec.bestTimeMs / 1000) : '—'}`
                                : `Best Time: <strong>${rec.bestTimeMs ? this.formatTime(rec.bestTimeMs / 1000) : '—'}</strong> • Coins: ${safeCoins}`));
                    card.innerHTML = `
                        <div class="level-num">${this._escapeHtml(rec.mode)} • ${this._escapeHtml(String(rec.levelKey || '').toUpperCase())}</div>
                        <div style="margin-top:6px;font-size:13px">${statLine}</div>
                    `;
                    this.el.profileRecordsGrid.appendChild(card);
                }
            }
            if (recentMatches.length > 0) {
                const matchCard = document.createElement('div');
                matchCard.className = 'profile-record-card';
                matchCard.style.gridColumn = '1 / -1';
                const rows = recentMatches.slice(0, 3).map((m) => {
                    const me = m.results.find((r) => r.userId === user.id);
                    const rankText = me ? `#${Number(me.rank) || 1}` : '—';
                    return `<div style="display:flex;justify-content:space-between;font-size:12px;margin-top:4px;color:var(--text-muted)"><span>Room ${this._escapeHtml(m.roomCode)} (${this._escapeHtml(m.courseId)})</span><span>Rank ${rankText}</span></div>`;
                }).join('');
                matchCard.innerHTML = `<div class="level-num">RECENT ONLINE RACES</div>${rows}`;
                this.el.profileRecordsGrid.appendChild(matchCard);
            }
        }
    }

    showMpAlert(msg, type = 'info') {
        if (!this.el.mpAlert) return;
        if (!msg) {
            this.el.mpAlert.classList.add('hidden');
            return;
        }
        this.el.mpAlert.textContent = msg;
        this.el.mpAlert.className = `auth-alert ${type === 'error' ? 'error' : (type === 'success' ? 'success' : '')}`;
        this.el.mpAlert.classList.remove('hidden');
    }

    renderPublicRooms(rooms = []) {
        if (!this.el.mpRoomList) return;
        this.el.mpRoomList.innerHTML = '';
        if (rooms.length === 0) {
            this.el.mpRoomList.innerHTML = '<div style="font-size:13px;color:var(--text-muted);padding:10px">No open public lobbies yet — click Quick Matchmaking or Host Private Room!</div>';
            return;
        }
        for (const r of rooms) {
            const row = document.createElement('div');
            row.className = 'mp-room-row';
            row.innerHTML = `
                <span><strong>${this._escapeHtml(r.code)}</strong> • ${this._escapeHtml(r.status)}</span>
                <span>${Number(r.players) || 0} / ${Number(r.maxPlayers) || 4} Pilots</span>
                <button class="btn btn-primary" type="button" style="padding:7px 14px;font-size:12px">Join</button>
            `;
            row.querySelector('button').addEventListener('click', () => this.handlers.onMpJoinRoom(r.code));
            this.el.mpRoomList.appendChild(row);
        }
    }

    renderMultiplayerLobby(room, youUserId) {
        const inRoom = Boolean(room);
        this.el.mpEntryView?.classList.toggle('hidden', inRoom);
        this.el.mpLobbyView?.classList.toggle('hidden', !inRoom);
        if (!room) return;

        this.el.mpRoomCode.textContent = room.code;
        if (room.status === 'COUNTDOWN') {
            this.el.mpRoomStatus.textContent = `STARTING IN ${room.countdown}...`;
            if (this.el.mpLobbyHint) this.el.mpLobbyHint.textContent = 'All pilots ready — locking orbital launch bay!';
        } else {
            this.el.mpRoomStatus.textContent = `${room.status} (${room.players.length}/${room.maxPlayers})`;
            const connectedCount = room.players.filter((p) => p.connected).length;
            const unreadyCount = room.players.filter((p) => p.connected && !p.ready).length;
            if (this.el.mpLobbyHint) {
                if (connectedCount < room.minPlayers) {
                    this.el.mpLobbyHint.textContent = `Share code ${room.code} with a second pilot (another signed-in player/browser) — need ${room.minPlayers}–${room.maxPlayers} players to launch.`;
                } else if (unreadyCount > 0) {
                    this.el.mpLobbyHint.textContent = `Waiting for ${unreadyCount} pilot(s) to click Ready Up!`;
                } else {
                    this.el.mpLobbyHint.textContent = 'All pilots ready — race countdown starting!';
                }
            }
        }

        const me = room.players.find((p) => p.userId === youUserId);
        if (this.el.btnMpReady && me) {
            this.el.btnMpReady.textContent = me.ready ? 'Unready' : 'Ready Up';
            this.el.btnMpReady.classList.toggle('btn-primary', !me.ready);
        }
        const isHost = room.hostUserId === youUserId;
        const canStart = isHost && room.players.filter((p) => p.connected).length >= room.minPlayers
            && room.players.filter((p) => p.connected).every((p) => p.ready);
        if (this.el.btnMpStart) {
            this.el.btnMpStart.classList.toggle('hidden', !canStart);
        }

        if (this.el.mpRoster) {
            this.el.mpRoster.innerHTML = '';
            room.players.forEach((p) => {
                const row = document.createElement('div');
                row.className = 'mp-roster-row';
                const youTag = p.userId === youUserId ? ' (You)' : '';
                const hostTag = p.isHost ? ' ★ Host' : '';
                const connTag = p.connected ? '' : ' • Reconnecting';
                row.innerHTML = `
                    <div style="display:flex;align-items:center;gap:10px">
                        <span style="width:14px;height:14px;border-radius:4px;background:${this._safeColor(p.suitColor, '#e2e8f0')};border:2px solid ${this._safeColor(p.trimColor, '#38bdf8')}"></span>
                        <strong>${this._escapeHtml(p.explorerName || p.username)}${youTag}${hostTag}${connTag}</strong>
                    </div>
                    <span class="mp-chip ${p.ready ? 'ready' : ''}">${p.ready ? 'READY' : 'WAITING'}</span>
                `;
                this.el.mpRoster.appendChild(row);
            });
        }
    }

    showMultiplayerCountdown(label) {
        if (!this.el.hudMpCountdown) return;
        if (!label) {
            this.el.hudMpCountdown.classList.add('hidden');
            return;
        }
        this.el.hudMpCountdown.textContent = String(label);
        this.el.hudMpCountdown.classList.remove('hidden');
    }

    updateMultiplayerHUD(players = [], youUserId, isFinite = true) {
        if (!this.el.hudMpStandings) return;
        this.el.hudMpStandings.classList.remove('hidden');
        this.el.hudMpStandings.innerHTML = `<div class="stat-label" style="margin-bottom:2px">${isFinite ? 'LIVE RACE STANDINGS' : 'INFINITY DUEL (DISTANCE)'}</div>`;
        players.forEach((p, idx) => {
            const item = document.createElement('div');
            item.className = 'mp-standing-item';
            let right;
            if (p.forfeited) right = '<span style="color:#f87171">FORFEIT</span>';
            else if (p.eliminated) right = `<span style="color:#fb7185">OUT ${Math.round(p.distance || p.progress || 0)}m</span>`;
            else if (p.respawning) right = '<span style="color:#fbbf24">RESPAWN</span>';
            else if (p.finished) right = `<span style="color:#4ade80">${this.formatTime((p.finishTimeMs || 0) / 1000)}</span>`;
            else if (!isFinite) right = `${Math.round(p.distance || p.progress || 0)} m`;
            else right = `${Math.round(p.progress || 0)}%`;
            const highlight = p.userId === youUserId ? 'color:#fde047' : '';
            item.innerHTML = `<span style="${highlight}">#${idx + 1} ${this._escapeHtml(p.explorerName || p.username)}</span><span>${right}</span>`;
            this.el.hudMpStandings.appendChild(item);
        });
    }

    showMultiplayerResults({ room, youUserId, reason }) {
        if (!room) return;
        const winner = room.players.find((p) => p.userId === room.winnerUserId);
        const isYouWinner = winner && winner.userId === youUserId;
        this.el.mpResultTitle.textContent = isYouWinner
            ? 'Victory!'
            : (winner ? `${winner.explorerName || winner.username} Wins!` : 'Race Concluded');
        this.el.mpResultSubtitle.textContent = `Room ${room.code} • ${reason || room.status}`;

        if (this.el.mpResultsList) {
            this.el.mpResultsList.innerHTML = '';
            room.players.forEach((p, idx) => {
                const row = document.createElement('div');
                row.className = 'mp-result-row';
                const status = p.forfeited
                    ? 'Forfeited'
                    : (p.finishTimeMs ? this.formatTime(p.finishTimeMs / 1000) : `${Math.round(p.progress || 0)}%`);
                row.innerHTML = `
                    <span><strong>#${Number(p.finishRank) || idx + 1}</strong> ${this._escapeHtml(p.explorerName || p.username)}${p.userId === youUserId ? ' (You)' : ''}</span>
                    <span>${this._escapeHtml(status)}</span>
                `;
                this.el.mpResultsList.appendChild(row);
            });
        }
        this.showHudAndOverlay('mpResults');
    }

    updateHUD({ gravityId, elapsed, coinText = '0 / 0', checkpointText, deaths, activeZone = null, powerUps = null }) {
        const meta = GRAVITY_DIRECTIONS[gravityId] || GRAVITY_DIRECTIONS.DOWN;
        this.el.hudGravityArrow.textContent = GRAVITY_ARROWS[meta.id] || '↓';
        this.el.hudGravityText.textContent = `${meta.label} (${meta.blockName})`;
        this.el.hudGravityBadge.style.borderColor = meta.cssColor;
        this.el.hudGravityBadge.style.color = meta.cssColor;

        this.el.hudGravitySelector?.querySelectorAll('.grav-dir-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.gdir === meta.id);
        });

        if (this.el.hudPowerups) {
            const pills = [];
            if (powerUps?.hasShield) {
                pills.push('<span class="hud-powerup-pill" style="border-color:#38bdf8;color:#38bdf8">SHIELD READY</span>');
            }
            if (powerUps?.aeroTimer > 0) {
                pills.push(`<span class="hud-powerup-pill" style="border-color:#4ade80;color:#4ade80">AERO ${powerUps.aeroTimer.toFixed(1)}s</span>`);
            }
            if (powerUps?.magnetTimer > 0) {
                pills.push(`<span class="hud-powerup-pill" style="border-color:#facc15;color:#facc15">MAGNET ${powerUps.magnetTimer.toFixed(1)}s</span>`);
            }
            this.el.hudPowerups.innerHTML = pills.join('');
        }

        if (activeZone) {
            const pct = Math.round((activeZone.speedMultiplier - 1) * 100);
            const prefix = activeZone.type === 'FAST' ? '⚡ SPEED ZONE' : '❄ SLOW ZONE';
            const sign = pct >= 0 ? `+${pct}%` : `${pct}%`;
            this.el.hudZoneBadge.textContent = `${prefix} (${sign})`;
            this.el.hudZoneBadge.style.borderColor = activeZone.style.cssColor;
            this.el.hudZoneBadge.style.color = activeZone.style.cssColor;
            this.el.hudZoneBadge.classList.remove('hidden');
        } else {
            this.el.hudZoneBadge.classList.add('hidden');
        }

        this.el.hudTimer.textContent = this.formatTime(elapsed);
        this.el.hudCoins.textContent = coinText;
        this.el.hudCheckpoint.textContent = checkpointText;
        this.el.hudDeaths.textContent = String(deaths);
    }

    setInteractPrompt(switchObj) {
        if (!switchObj) {
            this.el.hudPrompt.classList.add('hidden');
            return;
        }
        this.el.hudPrompt.classList.remove('hidden');
        const keyNum = { DOWN: 1, UP: 2, LEFT: 3, RIGHT: 4, FORWARD: 5, BACKWARD: 6 }[switchObj.directionId] || 'E';
        this.el.hudPrompt.innerHTML = `Guide Beacon → Press <kbd>${keyNum}</kbd> or <kbd>E</kbd> for <strong style="color:${switchObj.meta.cssColor}">${switchObj.meta.label}</strong>`;
    }

    setPointerLockHint(isLocked, isPlaying, mouseEnabled = true, touchActive = false) {
        if (!isPlaying || touchActive) {
            this.el.pointerPrompt.classList.add('hidden');
            return;
        }
        if (!mouseEnabled) {
            this.el.pointerPrompt.classList.remove('hidden');
            this.el.pointerPrompt.innerHTML = 'Auto-Camera • <kbd>WASD</kbd> Move • <kbd>SPACE</kbd> Jump • <kbd>1–6</kbd> Gravity • <kbd>V</kbd> View';
            return;
        }
        this.el.pointerPrompt.classList.toggle('hidden', isLocked);
        this.el.pointerPrompt.innerHTML = '<kbd>WASD</kbd> Move • <kbd>SPACE</kbd> Jump • <kbd>1–6</kbd> Gravity • Drag/Click Look • <kbd>V</kbd> View • <kbd>ESC</kbd> Pause';
    }

    showBanner(text, cssColor = '#38bdf8', duration = 1.6) {
        this.el.hudBanner.textContent = text;
        this.el.hudBanner.style.color = cssColor;
        this.el.hudBanner.style.borderColor = cssColor;
        this.el.hudBanner.classList.remove('hidden');
        this.bannerTimer = duration;
    }

    triggerDeathFlash() {
        this.el.deathFlash.classList.remove('active');
        void this.el.deathFlash.offsetWidth;
        this.el.deathFlash.classList.add('active');
    }

    showVoiceCaption(text, tone = 'SARCASTIC', duration = 2.8) {
        if (!this.el.hudVoiceCaption || !text) return;
        const hudVisible = this.screens.hud && !this.screens.hud.classList.contains('hidden');
        const menuVisible = this.screens.mainMenu && !this.screens.mainMenu.classList.contains('hidden');
        if (!hudVisible && !menuVisible) {
            this.miniBubble?.hide();
            this.voiceCaptionTimer = 0;
            return;
        }
        if (this.el.hudTutorialCard && !this.el.hudTutorialCard.classList.contains('hidden')) {
            this.miniBubble?.hide();
            return;
        }
        this.miniBubble?.show(text, tone, duration);
        this.voiceCaptionTimer = Math.max(5.5, duration);
    }

    updateTimers(dt) {
        if (this.bannerTimer > 0) {
            this.bannerTimer -= dt;
            if (this.bannerTimer <= 0) {
                this.el.hudBanner.classList.add('hidden');
            }
        }
        if (this.voiceCaptionTimer > 0) {
            this.voiceCaptionTimer -= dt;
            this.miniBubble?.update(dt);
            if (this.voiceCaptionTimer <= 0) {
                this.miniBubble?.hide();
            }
        }
    }

    showLevelComplete({ level, time, deaths, coinText = '0 / 0', hasNextLevel }) {
        if (level.isPuzzle) {
            this.el.completeSubtitle.textContent = `Puzzle ${level.num}: ${level.name} Solved`;
            this.el.btnNextLevel.textContent = 'Next Puzzle';
        } else {
            this.el.completeSubtitle.textContent = `Level ${level.id}: ${level.name} Cleared`;
            this.el.btnNextLevel.textContent = 'Next Level';
        }
        this.el.completeTime.textContent = this.formatTime(time);
        this.el.completeDeaths.textContent = String(deaths);
        this.el.completeCoins.textContent = coinText;
        this.el.btnNextLevel.classList.toggle('hidden', !hasNextLevel);
        this.showHudAndOverlay('complete');
    }

    showEndlessGameOver({ reason, distance, bestDistance, coins, time }) {
        this.el.endlessReason.textContent = `${reason} • Survived ${this.formatTime(time)}`;
        this.el.endlessDistance.textContent = `${distance} m`;
        this.el.endlessBest.textContent = `${bestDistance} m`;
        this.el.endlessCoins.textContent = String(coins);
        this.showHudAndOverlay('endlessOver');
    }

    renderPhonePairing(data) {
        if (this.el.phoneQrBox && data?.qrSvg) {
            this.el.phoneQrBox.innerHTML = data.qrSvg;
        }
        if (this.el.phonePairCode) {
            this.el.phonePairCode.textContent = data?.code || '------';
        }
        if (this.el.phonePairUrl) {
            this.el.phonePairUrl.textContent = data?.controllerUrl || '';
        }
        this.setPhonePairStatus(
            false,
            data?.isLoopbackOnly
                ? 'Loopback host detected — connect on same Wi-Fi using your PC LAN IP.'
                : `Ready! Scan QR or enter code ${data?.code || ''} on your phone.`
        );
    }

    renderPhonePairingError(message) {
        if (this.el.phoneQrBox) {
            this.el.phoneQrBox.textContent = '';
            const box = document.createElement('div');
            box.style.cssText = 'color:#0f172a;font-size:11.5px;line-height:1.48;padding:12px;text-align:center;font-weight:600';
            const title = document.createElement('div');
            title.style.cssText = 'font-weight:800;color:#0369a1;margin-bottom:6px;letter-spacing:0.04em';
            title.textContent = 'STATIC HOST • NO WI-FI RELAY';
            const body = document.createElement('div');
            body.textContent = 'Vercel & GitHub Pages have no backend for Wi-Fi QR. Use your Android APK in Bluetooth Mode directly with this site, or open http://127.0.0.1:8080 for Wi-Fi QR.';
            box.appendChild(title);
            box.appendChild(body);
            this.el.phoneQrBox.appendChild(box);
        }
        if (this.el.phonePairCode) {
            this.el.phonePairCode.textContent = '------';
        }
        if (this.el.phonePairUrl) {
            this.el.phonePairUrl.textContent = 'Run start_phone_controller.bat (or python serve.py) on PC';
        }
        this.setPhonePairStatus(false, message);
    }

    setPhoneServerUrlInput(url) {
        if (this.el.phoneServerUrlInput) {
            this.el.phoneServerUrlInput.value = String(url || '');
        }
    }

    getPhoneServerUrlInput() {
        return String(this.el.phoneServerUrlInput?.value || '').trim();
    }

    setPhonePairStatus(phoneConnected, message) {
        if (this.el.phonePairStatus) {
            this.el.phonePairStatus.textContent = message;
            this.el.phonePairStatus.className = `auth-alert ${phoneConnected ? 'success' : ''}`;
        }
        this.el.btnPhoneDisconnect?.classList.toggle('hidden', !phoneConnected);
        if (this.el.hudPhoneBadge) {
            this.el.hudPhoneBadge.classList.toggle('hidden', !phoneConnected);
        }
    }

    getVisibleScreen() {
        const overlayPriority = ['exitConfirm', 'quit', 'pause', 'complete', 'endlessOver', 'mpResults'];
        for (const key of overlayPriority) {
            const node = this.screens[key];
            if (node && !node.classList.contains('hidden')) {
                return key;
            }
        }
        for (const [key, node] of Object.entries(this.screens)) {
            if (key === 'hud') continue;
            if (node && !node.classList.contains('hidden')) {
                return key;
            }
        }
        if (this.screens.hud && !this.screens.hud.classList.contains('hidden')) {
            return 'hud';
        }
        return 'mainMenu';
    }

    showExitConfirm(note = '', shake = false) {
        this.showScreen('exitConfirm');
        const noteEl = this.el.exitConfirmNote || document.getElementById('exit-confirm-note');
        const panelEl = this.el.exitConfirmPanel || document.querySelector('#screen-exit-confirm .exit-wordplay-panel');
        if (noteEl) {
            if (note) {
                noteEl.textContent = note;
                noteEl.classList.remove('hidden');
            } else {
                noteEl.textContent = '';
                noteEl.classList.add('hidden');
            }
        }
        if (panelEl && shake) {
            panelEl.classList.remove('wordplay-shake');
            void panelEl.offsetWidth;
            panelEl.classList.add('wordplay-shake');
        }
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        const tenths = Math.floor((seconds * 10) % 10);
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
    }
}
