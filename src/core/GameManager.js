import * as THREE from '../../vendor/three.module.min.js';
import { MaterialLibrary } from '../world/MaterialLibrary.js';
import { SpaceEnvironment } from '../world/SpaceEnvironment.js';
import { PostProcessor } from './PostProcessor.js';
import { ParticleSystem } from '../world/ParticleSystem.js';
import { PlayerController } from './PlayerController.js';
import { CameraController } from './CameraController.js';
import { CheckpointManager } from './CheckpointManager.js';
import { LevelManager } from '../levels/LevelManager.js';
import { AudioManager } from '../audio/AudioManager.js';
import { UIManager } from '../ui/UIManager.js';
import { QuizManager } from '../ui/QuizManager.js';
import { TouchControls } from '../ui/TouchControls.js';
import { GRAVITY_DIRECTIONS, resolveRelativeGravity } from './GravityController.js';
import { getTutorialSteps } from '../levels/TutorialLevel.js';
import { AccountClient } from '../services/AccountClient.js';
import { MultiplayerClient } from '../multiplayer/MultiplayerClient.js';
import { PhoneControllerHost } from '../multiplayer/PhoneControllerHost.js';
import { RemotePlayerManager } from '../multiplayer/RemotePlayerManager.js';
import { GamepadReceiver } from '../input/GamepadReceiver.js';

/**
 * Top-level game orchestrator: renderer, fixed-step physics loop, input, states, and progression.
 */
export class GameManager {
    constructor(canvas) {
        this.canvas = canvas;
        this.state = 'MENU'; // MENU | PLAYING | PAUSED | DEAD | COMPLETE

        // Scene & Renderer
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 720);
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            powerPreference: 'high-performance',
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.15;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        // Subsystems
        this.audio = new AudioManager();
        this.audio.voice.onCaption = (text, tone, dur) => {
            if (!this.audio.getPopupMessagesEnabled()) return;
            this.ui?.showVoiceCaption(text, tone, dur);
        };
        this.materialLib = new MaterialLibrary(this.renderer);
        this.environment = new SpaceEnvironment(this.scene, this.materialLib);
        this.postProcessor = new PostProcessor(this.renderer, this.scene, this.camera);
        this.particles = new ParticleSystem(this.scene);
        this.checkpointManager = new CheckpointManager(this.scene, this.materialLib);
        this.cameraController = new CameraController(this.camera);
        this.account = new AccountClient();
        this.remotePlayers = new RemotePlayerManager(this.scene);
        this.authReturnTarget = 'mainMenu';
        this.phonePairReturnTarget = 'mainMenu';
        this.puzzleProgress = this._loadPuzzleProgress();

        this.multiplayer = new MultiplayerClient({
            onRoomUpdate: (room) => {
                const isFin = room?.isFinite !== false;
                if (this.state === 'MENU' || this.state === 'MP_LOBBY') {
                    this.ui.renderMultiplayerLobby(room, this.multiplayer.youUserId);
                }
                if (this.state === 'PLAYING' || this.state === 'RACE_COUNTDOWN') {
                    this.remotePlayers.syncPlayers(room.players, this.multiplayer.youUserId, isFin);
                    this.ui.updateMultiplayerHUD(room.players, this.multiplayer.youUserId, isFin);
                }
            },
            onCountdown: (seconds, room) => {
                if (this.state !== 'RACE_COUNTDOWN') {
                    this._enterMultiplayerCourse(room, true);
                }
                this.ui.renderMultiplayerLobby(room, this.multiplayer.youUserId);
                this.ui.showMultiplayerCountdown(seconds);
                this.audio.setIntensity('DANGER');
                this.audio.playCountdownTick(false);
            },
            onRaceStart: (room) => {
                const isFin = room?.isFinite !== false;
                if (this.state !== 'RACE_COUNTDOWN' && this.state !== 'PLAYING') {
                    this._enterMultiplayerCourse(room, false);
                }
                this.state = 'PLAYING';
                this.levelElapsed = 0;
                this.ui.showMultiplayerCountdown('GO!');
                this.audio.setIntensity('ACTIVE');
                this.audio.playCountdownTick(true);
                setTimeout(() => {
                    if (this.state === 'PLAYING') this.ui.showMultiplayerCountdown(null);
                }, 900);
                this.remotePlayers.syncPlayers(room.players, this.multiplayer.youUserId, isFin);
                this.ui.updateMultiplayerHUD(room.players, this.multiplayer.youUserId, isFin);
                this.ui.showBanner(
                    isFin ? 'RACE STARTED! PASS THROUGH RIVAL GHOSTS!' : 'INFINITY DUEL! SAME TRACK • 1 LIFE!',
                    '#4ade80',
                    1.8
                );
            },
            onPositions: (players) => {
                if (this.state === 'PLAYING') {
                    const isFin = this.multiplayer.room?.isFinite !== false;
                    this.remotePlayers.syncPlayers(players, this.multiplayer.youUserId, isFin);
                    this.ui.updateMultiplayerHUD(players, this.multiplayer.youUserId, isFin);
                }
            },
            onPlayerRespawning: (msg) => {
                if (msg.userId !== this.multiplayer.youUserId && msg.room) {
                    const who = msg.room.players?.find((p) => p.userId === msg.userId);
                    this.ui.showBanner(`${who?.explorerName || 'Rival'} respawning...`, '#fbbf24', 1.1);
                }
            },
            onPlayerEliminated: (msg) => {
                if (msg.userId !== this.multiplayer.youUserId && msg.room) {
                    const who = msg.room.players?.find((p) => p.userId === msg.userId);
                    this.ui.showBanner(`${who?.explorerName || 'Rival'} out at ${Math.round(msg.distance || 0)}m!`, '#f87171', 1.5);
                }
            },
            onPlayerFinished: (msg) => {
                if (msg.userId === this.multiplayer.youUserId) {
                    this.audio.playLevelComplete();
                this.audio.voice.playVictory(msg.rank === 1 ? 'RACE_WIN' : 'CLEAR');
        this.audio.setIntensity('VICTORY');
                    this.ui.showBanner(`FINISH VERIFIED! RANK #${msg.rank}`, '#4ade80', 2.0);
                } else {
                    const who = msg.room?.players?.find((p) => p.userId === msg.userId);
                    this.ui.showBanner(`${who?.explorerName || 'Opponent'} finished #${msg.rank}!`, '#c084fc', 1.6);
                }
                if (msg.room) {
                    this.ui.updateMultiplayerHUD(msg.room.players, this.multiplayer.youUserId);
                }
            },
            onRaceFinished: (msg) => {
                this._handleMultiplayerFinished(msg);
            },
            onCorrection: (msg) => {
                if (Array.isArray(msg.pos) && msg.pos.length === 3) {
                    this.player.position.set(msg.pos[0], msg.pos[1], msg.pos[2]);
                    this.player.velocity.set(0, 0, 0);
                    this.ui.showBanner('POSITION SYNC CORRECTION', '#f59e0b', 1.1);
                }
            },
            onNotice: (msg) => {
                this.ui.showMpAlert(msg.message, msg.level === 'warn' ? 'error' : 'info');
                if (this.state === 'RACE_COUNTDOWN') {
                    this.state = 'MP_LOBBY';
                    this.audio.setIntensity('MENU');
                    this.remotePlayers.clear();
                    this.ui.showMultiplayerCountdown(null);
                    this.ui.showScreen('multiplayer');
                }
            },
            onError: (err) => {
                this.ui.showMpAlert(err.message, 'error');
            },
        }, this.account);

        this._fxUp = new THREE.Vector3();
        this._fxVel = new THREE.Vector3();
        this._pCenterTmp = new THREE.Vector3();
        this.tutorialActive = false;
        this.tutorialStepIdx = 0;
        this.tutorialSteps = [];
        this.tutorialReturnLevel = null; // null | { type: 'level', index } | { type: 'menu' }
        this.tutorialMoved = false;
        this.tutorialJumped = false;
        this.tutorialFlipped = false;
        this.tutorialLooked = false;
        this.tutorialHintShown = false;

        // Adaptive performance monitor (active only when qualityMode === 'AUTO')
        this.qualityMode = 'AUTO';
        this.effectiveQuality = 'HIGH';
        this._perfWarmup = 2.0;
        this._perfAccum = 0;
        this._perfFrames = 0;
        this._perfSlowStreak = 0;
        this._lastAvgFrameMs = 16.6;

        this.player = new PlayerController(this.scene, {
            onJump: (pos, up) => {
                this.audio.playJump();
                this.audio.dialogue.noteJump();
                this.player.triggerJumpBoostVisual();
                const jumpCol = this.player.aeroTimer > 0
                    ? 0x4ade80
                    : (this.player.customization?.characterId === 'ACROBAT' ? 0xc084fc : (this.player.customization?.characterId === 'TITAN' ? 0xfbbf24 : 0x38bdf8));
                this.particles.emitJumpBoost(pos, up, jumpCol);
                if (this.tutorialActive) {
                    this.tutorialJumped = true;
                    this._advanceTutorialIfAction('JUMP');
                }
            },
            onLand: (pos, up, speed) => {
                this.audio.playLand(speed);
                this.particles.emitLandingRing(pos, up, Math.min(1.6, 0.65 + speed * 0.06), 0xe0f2fe);
                if (speed > 10.5) {
                    this.cameraController.addShake(Math.min(0.26, (speed - 10.0) * 0.025));
                }
            },
        });
        this.player.setMaterialLibrary?.(this.materialLib);
        this._trailTimer = 0;

        this.levelManager = new LevelManager(this.scene, {
            materialLib: this.materialLib,
            onBounce: (pos) => {
                this.audio.playBounce();
                this.particles.emitBurst(pos, 0x4ade80, 16, 6.0, 0.13, 0.45);
            },
            onBreak: (pos) => {
                this.audio.playPlatformBreak();
                this.particles.emitBurst(pos, 0xfb7185, 22, 6.8, 0.18, 0.65, this.player.gravity.getGravityAcceleration());
            },
            onHazardHit: (reason = 'HAZARD IMPACT') => {
                this.triggerDeath(reason);
            },
            onHazardWarning: () => {
                this.audio.playHazardWarning();
            },
            onHelperAssist: (pos) => {
                this.player.aeroTimer = Math.max(this.player.aeroTimer, 4.0);
                this.player.magnetTimer = Math.max(this.player.magnetTimer, 5.0);
                this.audio.playHelperAssist();
                this.particles.emitBurst(pos, 0x34d399, 20, 6.0, 0.14, 0.5);
                this.particles.emitRing(pos, this.player.gravity.getTargetUp(), 0x10b981, 3.6, 0.45);
                this.ui.showBanner('HELPER BOT ASSIST: AERO + MAGNET!', '#34d399', 1.5);
                this.audio.dialogue.onRobotEncounter();
            },
            onBumperHit: (pos) => {
                this.audio.playBounce();
                this.cameraController.addShake(0.26);
                this.player.triggerDamageAnim?.('DAMAGE');
                this.particles.emitSuitPulse(pos, 0xfbbf24, 2.0);
                this.particles.emitBurst(pos, 0xfbbf24, 14, 6.2, 0.14, 0.45);
                this.audio.voice.playTakingDamage('BUMPER');
                this.audio.dialogue.onUnexpectedEvent();
            },
            onPuzzlePhaseShift: (phase) => {
                this.audio.playShiftTick(true);
                const letters = ['A', 'B', 'C', 'D'];
                this.ui.showBanner(`ARENA SHIFT → PHASE ${letters[phase] || phase + 1}`, '#2dd4bf', 1.0);
                if (Math.random() < 0.25) this.audio.dialogue.onUnexpectedEvent();
            },
            onPuzzleWarningTick: () => {
                this.audio.playShiftTick(false);
            },
        });

        this.ui = new UIManager({
            onStartTutorial: () => {
                this.audio.unlock();
                this.startTutorial({ type: 'menu' });
            },
            onTutorialSkip: () => {
                this.audio.playMenuClick();
                this._finishTutorial(true);
            },
            onTutorialNext: () => {
                this.audio.playMenuClick();
                this._nextTutorialStep();
            },
            onTutorialClassSelect: (characterId) => {
                this.audio.playMenuClick();
                this.setPlayerCustomization({ characterId });
                this.ui.showBanner(`CLASS: ${characterId}`, '#38bdf8', 1.1);
            },
            onOpenModes: () => {
                this.audio.unlock();
                this._refreshAccountSummaries();
                this.ui.showScreen('modeSelect');
            },
            onOpenQuiz: () => {
                this.audio.unlock();
                this.ui.showScreen('quiz');
            },
            onOpenPhoneController: async (returnTo = 'mainMenu') => {
                this.audio.unlock();
                this.phonePairReturnTarget = returnTo;
                this.ui.setPhoneServerUrlInput(this.account.baseUrl || '');
                this.ui.showScreen('phonePair');
                if (!this.phoneController.session) {
                    await this._createPhonePairingSession();
                } else {
                    this.ui.renderPhonePairing(this.phoneController.session);
                    this.ui.setPhonePairStatus(
                        this.phoneController.phoneConnected,
                        this.phoneController.phoneConnected
                            ? `Phone connected (${this.phoneController.session.code})!`
                            : `Ready! Scan QR or enter code ${this.phoneController.session.code} on your phone.`
                    );
                }
            },
            onRegeneratePhonePair: async () => {
                const typed = this.ui.getPhoneServerUrlInput();
                if (typed) {
                    this.account.setServerUrl(typed);
                    this.phoneController.setBaseUrl(this.account.baseUrl);
                }
                await this._createPhonePairingSession();
            },
            onDisconnectPhone: () => this.phoneController.disconnectPhone(),
            onClosePhonePair: () => {
                if (this.phonePairReturnTarget === 'pause') {
                    this.ui.showHudAndOverlay('pause');
                } else {
                    this.ui.showScreen('mainMenu');
                }
            },
            onPlay: () => {
                this.audio.unlock();
                this.startLevel(0);
            },
            onPlayInfinity: () => {
                this.audio.unlock();
                this.startInfinity();
            },
            onOpenLevels: () => {
                this.audio.unlock();
                this.ui.renderLevelList(this.levelManager.getAllLevels(), this.progress, this.endlessBestDistance);
                this.ui.showScreen('levelSelect');
            },
            onOpenPuzzles: () => {
                this.audio.unlock();
                this.ui.renderPuzzleList(this.levelManager.getAllPuzzleArenas(), this.puzzleProgress);
                this.ui.showScreen('puzzleSelect');
            },
            onSelectPuzzle: (idx) => {
                this.audio.unlock();
                this.startPuzzle(idx);
            },
            onOpenAccount: () => {
                this.audio.unlock();
                this.authReturnTarget = 'mainMenu';
                if (this.account.isSignedIn()) {
                    this._openProfileScreen();
                } else {
                    this.ui.setAuthTab('login');
                    this.ui.setVerifyBoxVisible(false);
                    this.ui.showScreen('auth');
                }
            },
            onCloseAuth: () => {
                if (this.account.isSignedIn() && this.authReturnTarget === 'multiplayer') {
                    this._openMultiplayerScreen();
                } else {
                    this.ui.showScreen(this.authReturnTarget === 'multiplayer' ? 'modeSelect' : 'mainMenu');
                }
            },
            onAuthContinue: () => {
                this.audio.playMenuClick();
                if (this.authReturnTarget === 'multiplayer') {
                    this._openMultiplayerScreen();
                } else {
                    this._openProfileScreen();
                }
            },
            onLogin: async (creds) => this._handleLogin(creds),
            onRegister: async (creds) => this._handleRegister(creds),
            onForgotPassword: async (email) => this._handleForgotPassword(email),
            onResetPassword: async (payload) => this._handleResetPassword(payload),
            onVerifyEmail: async (code) => this._handleVerifyEmail(code),
            onResendVerification: async () => this._handleResendVerification(),
            onLogout: async () => this._handleLogout(),
            onGoogleSignIn: async () => this._handleGoogleSignIn(),
            onOfflineSignIn: async () => this._handleOfflineSignIn(),
            onDevGoogleSubmit: async (payload) => this._handleDevGoogleSubmit(payload),
            onDeleteAccount: async () => this._handleDeleteAccount(),
            onOpenMultiplayer: async () => this._openMultiplayerScreen(),
            onMpQuickMatch: async (trackMode = 'BASIC') => this._mpQuickMatch(trackMode),
            onMpOfflineGhost: (trackMode = 'BASIC') => this._startOfflineGhostRace(trackMode),
            onMpHostRoom: async (trackMode = 'SPEEDWAY') => this._mpHostRoom(trackMode),
            onMpJoinRoom: async (code) => this._mpJoinRoom(code),
            onMpRefresh: async () => this._mpRefreshRooms(),
            onMpToggleReady: () => {
                const me = this.multiplayer.room?.players?.find((p) => p.userId === this.multiplayer.youUserId);
                this.multiplayer.setReady(!me?.ready);
            },
            onMpStartRace: () => this.multiplayer.startRace(),
            onMpLeaveRoom: () => {
                this.offlineGhostRace = null;
                this.multiplayer.leaveRoom();
                this.ui.renderMultiplayerLobby(null, null);
                this._mpRefreshRooms();
            },
            onMpBack: () => {
                this.offlineGhostRace = null;
                if (this.multiplayer.room) {
                    this.multiplayer.leaveRoom();
                    this.ui.renderMultiplayerLobby(null, null);
                }
                this.state = 'MENU';
                this.audio.setIntensity('MENU');
                this.ui.showScreen('modeSelect');
            },
            onOpenCustomize: () => {
                this.audio.unlock();
                this._customizePrevCamMode = this.cameraController.mode;
                this.state = 'CUSTOMIZE';
                this.player.setFirstPersonMode(false);
                this.player.setPreviewMode?.(true);
                this.cameraController.setMode('THIRD_PERSON');
                this.cameraController.currentDist = 3.55;
                this.cameraController.distance = 3.55;
                this.cameraController.pitch = -0.10;
                this.cameraController.yaw = Math.PI - 0.30; // Start facing the front visor so face styles are immediately visible
                // Center pivot vertically on astronaut torso (boots + helmet fully visible in landscape)
                this.cameraController.smoothedPivot.copy(this.player.position).add(new THREE.Vector3(0, 1.0, 0));
                const isLandscape = window.innerWidth > window.innerHeight;
                this.cameraController.focusRightFrac = isLandscape ? (window.innerWidth <= 960 ? 0.23 : 0.27) : 0.5;
                this.cameraController.applyCameraTransform([], 0.016);
                this.ui.showScreen('customize');
            },
            onCloseCustomize: () => {
                this.state = 'MENU';
                this.audio.setIntensity('MENU');
                this.player.setPreviewMode?.(false);
                this.cameraController.focusRightFrac = 0.5;
                this.cameraController.distance = 8.4;
                this.cameraController.currentDist = 8.4;
                this.cameraController.pitch = -0.28;
                const restoreMode = this._customizePrevCamMode || this.cameraController.mode;
                this._customizePrevCamMode = null;
                this.cameraController.setMode(restoreMode);
                this.player.setFirstPersonMode(this.cameraController.mode === 'FIRST_PERSON');
                this._syncProfileToAccount();
                this.ui.showScreen('mainMenu');
            },
            onCustomizeChange: (patch) => {
                this.setPlayerCustomization(patch);
                if (this.state === 'CUSTOMIZE' && (patch.faceStyle !== undefined || patch.visorFinish !== undefined)) {
                    this.cameraController.yaw = Math.PI - 0.20;
                }
            },
            onOpenSettings: () => {
                this.audio.unlock();
                this.ui.showScreen('settings');
            },
            onCloseSettings: () => {
                this._syncProfileToAccount();
                this.ui.showScreen('mainMenu');
            },
            onQuit: () => {
                this.exitPointerLock();
                if (window.AndroidBridge && typeof window.AndroidBridge.exitApp === 'function') {
                    this.shutdownForExit();
                    window.AndroidBridge.exitApp();
                    return;
                }
                this.ui.showScreen('quit');
            },
            onExitConfirmStay: () => this._confirmStayInGame(),
            onExitConfirmQuit: () => this._confirmExitGame(),
            onSelectLevel: (idx) => {
                this.audio.unlock();
                this.startLevel(idx);
            },
            onPause: () => this.pauseGame(),
            onResume: () => this.resumeGame(),
            onRestart: () => this.restartLevel(),
            onMainMenu: () => this.returnToMainMenu(),
            onNextLevel: () => {
                if (this.levelManager.isPuzzle) {
                    const next = this.levelManager.puzzleIndex + 1;
                    if (next < this.levelManager.getPuzzleArenaCount()) {
                        this.startPuzzle(next);
                    } else {
                        this.returnToMainMenu();
                    }
                    return;
                }
                const next = this.levelManager.currentIndex + 1;
                if (next < this.levelManager.getLevelCount()) {
                    this.startLevel(next);
                } else {
                    this.returnToMainMenu();
                }
            },
            onMusicVolumeChange: (v) => this.audio.setMusicVolume(v),
            onSfxVolumeChange: (v) => this.audio.setSfxVolume(v),
            onVoiceVolumeChange: (v) => this.audio.setVoiceVolume(v),
            onPopupMessagesChange: (enabled) => {
                this.audio.setPopupMessagesEnabled(enabled);
                this.ui.setPopupMessagesEnabled(enabled);
                this.audio.playMenuClick();
                if (enabled) {
                    const isMr = this.audio.getDialogueLanguage() === 'marathi';
                    this.ui.showVoiceCaption(
                        isMr
                            ? 'Popup msgs ON! Marathi mode ready.'
                            : 'Popup msgs ON! Hindi mode ready.',
                        'GENUINELY_IMPRESSED',
                        2.6
                    );
                }
            },
            onDialogueLanguageChange: (lang) => {
                const applied = this.audio.setDialogueLanguage(lang);
                this.ui.setDialogueLanguage(applied);
                this.audio.playMenuClick();
                if (this.audio.getPopupMessagesEnabled()) {
                    const msg = applied === 'marathi'
                        ? 'Marathi voice active! Chal suru karuya!'
                        : (applied === 'english'
                            ? 'English Pilot voice active!'
                            : 'Hindi voice active! Chal shuru karte hain!');
                    this.ui.showVoiceCaption(msg, 'GENUINELY_IMPRESSED', 2.6);
                }
            },
            onToggleMusicMute: () => {
                this.audio.setMusicMuted(!this.audio.musicMuted);
                this.ui.updateMuteButtons({
                    musicMuted: this.audio.musicMuted,
                    sfxMuted: this.audio.sfxMuted,
                    voiceMuted: this.audio.voice.muted,
                });
            },
            onToggleSfxMute: () => {
                this.audio.setSfxMuted(!this.audio.sfxMuted);
                this.ui.updateMuteButtons({
                    musicMuted: this.audio.musicMuted,
                    sfxMuted: this.audio.sfxMuted,
                    voiceMuted: this.audio.voice.muted,
                });
            },
            onToggleVoiceMute: () => {
                this.audio.setVoiceMuted(!this.audio.voice.muted);
                this.ui.updateMuteButtons({
                    musicMuted: this.audio.musicMuted,
                    sfxMuted: this.audio.sfxMuted,
                    voiceMuted: this.audio.voice.muted,
                });
            },
            onServerUrlChange: (url) => {
                this.account.setServerUrl(url);
                this.phoneController.setBaseUrl(this.account.baseUrl);
                this.account.restoreSession();
            },
            onResetLocalProgress: () => this.resetLocalTestProgress(),
            onSensitivityChange: (scale) => {
                this.sensitivityScale = scale;
                this.cameraController.sensitivity = 0.0024 * scale;
                this._saveSetting('gs_sens_scale', scale);
            },
            onViewModeChange: (mode) => this.setCameraViewMode(mode, false),
            onToggleView: () => this.toggleCameraViewMode(),
            onManualGravity: (dirId) => this.triggerManualGravity(dirId),
            onMouseControlsChange: (enabled) => this.setMouseControlsEnabled(enabled),
            onTouchControlsChange: (mode) => this.setTouchControlsMode(mode),
            onOrientationChange: (mode) => this.setOrientationMode(mode),
            onQualityChange: (q) => this.setQualityMode(q),
        });

        this.touchControls = new TouchControls({
            onLook: (dx, dy) => {
                if (this.mouseControlsEnabled && this.state === 'PLAYING') {
                    this.cameraController.rotate(dx, dy);
                    if (this.tutorialActive && (Math.abs(dx) + Math.abs(dy) > 12)) {
                        this.tutorialLooked = true;
                        this._advanceTutorialIfAction('CAMERA');
                    }
                }
            },
            onJumpStart: () => {
                this.audio.unlock();
                if (this.state === 'PLAYING') this.player.queueJump();
            },
            onJumpEnd: () => {
                if (this.state === 'PLAYING') this.player.releaseJump();
            },
            onManualGravity: (dirId) => {
                this.audio.unlock();
                if (this.state === 'PLAYING') this.triggerManualGravity(dirId);
            },
            onToggleView: () => {
                this.audio.unlock();
                if (this.state === 'PLAYING') this.toggleCameraViewMode();
            },
        });

        // Settings & Progression
        this.sensitivityScale = this._loadSetting('gs_sens_scale', 1.0);
        this.cameraController.sensitivity = 0.0024 * this.sensitivityScale;
        const savedView = this._loadStringSetting('gs_camera_mode', 'THIRD_PERSON');
        this.mouseControlsEnabled = this._loadStringSetting('gs_mouse_look', 'ON') !== 'OFF';
        const savedTouchMode = this._loadStringSetting('gs_touch_mode', 'AUTO');
        const savedOrientation = this._loadStringSetting('gs_orientation', 'AUTO');
        const savedQuality = this._loadStringSetting('gs_quality', 'AUTO');
        const savedCustom = this._loadJsonSetting('gs_player_custom', {
            name: 'Aryan',
            characterId: 'SPRINTER',
            suitColor: '#e2e8f0',
            visorFinish: 'CYAN_CHROME',
            faceStyle: 'CLASSIC_BOT',
            trimColor: '#38bdf8',
        });

        this.setCameraViewMode(savedView, false);
        this.setMouseControlsEnabled(this.mouseControlsEnabled);
        this.setTouchControlsMode(savedTouchMode);
        this.setOrientationMode(savedOrientation);
        this.setQualityMode(savedQuality);
        this.setPlayerCustomization(savedCustom);
        this.ui.initSettings(
            this.audio.musicVolume,
            this.audio.sfxVolume,
            this.sensitivityScale,
            savedView,
            this.mouseControlsEnabled,
            savedTouchMode,
            savedOrientation,
            savedQuality,
            this.audio.getPopupMessagesEnabled(),
            this.audio.musicMuted,
            this.audio.sfxMuted,
            this.account.getServerUrl(),
            this.audio.getDialogueLanguage(),
            this.audio.voice.volume,
            this.audio.voice.muted
        );
        this.progress = this._loadProgress();
        this.endlessBestDistance = this._loadSetting('gs_endless_best', 0);

        // Run metrics
        this.levelElapsed = 0;
        this.deaths = 0;
        this.deathTimer = 0;
        this.lastDeathReason = 'OUT OF BOUNDS';
        this.endlessDistance = 0;
        this.endlessCoins = 0;
        this.lastZoneType = null;
        this.manualShiftCooldown = 0;
        this.totalElapsed = 0;
        this.accumulator = 0;
        this.fixedDt = 1 / 120;

        // Input state
        this.input = {
            forward: false,
            backward: false,
            left: false,
            right: false,
            sprint: false,
        };
        this.isDraggingLook = false;
        this.lastMouse = { x: 0, y: 0 };

        this._bindInputs();
        this._phoneWasConnected = false;
        this.phoneController = new PhoneControllerHost({
            baseUrl: this.account.baseUrl,
            onStatusChange: ({ phoneConnected, code }) => {
                if (phoneConnected) {
                    this._phoneWasConnected = true;
                    this.ui.setPhonePairStatus(true, `Phone connected to this PC (${code})!`);
                } else if (this._phoneWasConnected) {
                    this._phoneWasConnected = false;
                    this.ui.setPhonePairStatus(false, `Phone disconnected. Reconnect on phone or scan QR (${code}).`);
                } else {
                    this.ui.setPhonePairStatus(false, `Ready! Scan QR or enter code ${code} on your phone.`);
                }
            },
            onLook: (dx, dy) => {
                if (this.state === 'PLAYING') {
                    this.cameraController.rotate(dx, dy);
                    if (this.tutorialActive && (Math.abs(dx) + Math.abs(dy) > 12)) {
                        this.tutorialLooked = true;
                        this._advanceTutorialIfAction('CAMERA');
                    }
                }
            },
            onJumpStart: () => {
                this.audio.unlock();
                if (this.state === 'PLAYING') this.player.queueJump();
            },
            onJumpEnd: () => {
                if (this.state === 'PLAYING') this.player.releaseJump();
            },
            onShift: () => {
                this.audio.unlock();
                if (this.state === 'PLAYING') this._tryActivateSwitch();
            },
            onManualGravity: (dirId) => {
                this.audio.unlock();
                if (this.state === 'PLAYING') this.triggerManualGravity(dirId);
            },
            onView: () => {
                this.audio.unlock();
                if (this.state === 'PLAYING') this.toggleCameraViewMode();
            },
            onPause: () => {
                if (this.state === 'PLAYING') this.pauseGame();
                else if (this.state === 'PAUSED') this.resumeGame();
            },
        });
        this.gamepad = new GamepadReceiver({
            onConnect: (id) => {
                this.ui.showBanner(`GAMEPAD CONNECTED: ${String(id).slice(0, 24)}`, '#4ade80', 2.0);
            },
            onDisconnect: () => {
                this.ui.showBanner('GAMEPAD DISCONNECTED', '#fbbf24', 1.6);
            },
            onLook: (dx, dy) => {
                if (this.state === 'PLAYING') {
                    this.cameraController.rotate(dx, dy);
                    if (this.tutorialActive && (Math.abs(dx) + Math.abs(dy) > 12)) {
                        this.tutorialLooked = true;
                        this._advanceTutorialIfAction('CAMERA');
                    }
                }
            },
            onJumpStart: () => {
                this.audio.unlock();
                if (this.state === 'PLAYING') this.player.queueJump();
            },
            onJumpEnd: () => {
                if (this.state === 'PLAYING') this.player.releaseJump();
            },
            onShift: () => {
                this.audio.unlock();
                if (this.state === 'PLAYING') this._tryActivateSwitch();
            },
            onManualGravity: (dirId) => {
                this.audio.unlock();
                if (this.state === 'PLAYING') this.triggerManualGravity(dirId);
            },
            onView: () => {
                this.audio.unlock();
                if (this.state === 'PLAYING') this.toggleCameraViewMode();
            },
            onPause: () => {
                if (this.state === 'PLAYING') this.pauseGame();
                else if (this.state === 'PAUSED') this.resumeGame();
            },
        });
        this.quizManager = new QuizManager({
            audio: this.audio,
            accountClient: this.account,
            onRecordSaved: () => this._refreshAccountSummaries(),
        });
        this._loadPreviewScene();
        this.ui.showScreen('mainMenu');
        this.audio.voice.playWelcome({ queueIfLocked: true });
        this._refreshAccountSummaries();
        this._initAccountSession();

        this._rafId = null;
        this._suspended = false;
        this._stopped = false;
        this._bindLifecycleHooks();

        this.lastFrameTime = performance.now();
        this._rafId = requestAnimationFrame((t) => this._loop(t));
    }

    _bindLifecycleHooks() {
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.onAppBackground();
            } else {
                this.onAppForeground();
            }
        });
        document.addEventListener('freeze', () => this.onAppBackground());
        document.addEventListener('resume', () => {
            if (!document.hidden) this.onAppForeground();
        });
        window.addEventListener('blur', () => this.onAppBackground());
        window.addEventListener('focus', () => {
            if (!document.hidden) this.onAppForeground();
        });
        window.addEventListener('pagehide', () => this.shutdownForExit());
        window.addEventListener('beforeunload', () => this.shutdownForExit());
        this._setupBackNavigation();
    }

    _setupBackNavigation() {
        this._exitStayCount = 0;
        this._exitConfirmReaskCount = 0;
        this._allowBrowserExit = false;
        this._backSentinelReady = false;

        const pushSentinel = () => {
            if (this._allowBrowserExit || this._stopped) return;
            try {
                if (window.history && typeof window.history.pushState === 'function') {
                    window.history.pushState({ gsBackTrap: true }, '', window.location.href);
                    this._backSentinelReady = true;
                }
            } catch {
                // Ignore restricted history contexts
            }
        };

        pushSentinel();
        window.addEventListener('pointerdown', () => {
            if (!this._backSentinelReady) pushSentinel();
        }, { once: true, passive: true });

        window.addEventListener('popstate', () => {
            if (this._allowBrowserExit || this._stopped) return;
            if (this.handleBackNavigation()) {
                pushSentinel();
            }
        });
    }

    _confirmStayInGame() {
        this.audio.playMenuClick?.();
        this._exitStayCount = (this._exitStayCount || 0) + 1;
        this._exitConfirmReaskCount = 0;
        this.state = 'MENU';
        this.ui.showScreen('mainMenu');
    }

    _confirmExitGame() {
        this.audio.playMenuClick?.();
        this._allowBrowserExit = true;
        this.exitPointerLock();
        this.shutdownForExit();
        if (window.AndroidBridge && typeof window.AndroidBridge.exitApp === 'function') {
            window.AndroidBridge.exitApp();
            return;
        }
        this.ui.showScreen('quit');
        try {
            window.close();
        } catch {
            // Browser may block closing tabs not opened via script
        }
    }

    handleBackNavigation() {
        if (this._stopped) return false;
        const screen = this.ui.getVisibleScreen();

        if (screen === 'quit') {
            return false;
        }

        if (screen === 'exitConfirm') {
            this.audio.playMenuClick?.();
            this._exitConfirmReaskCount = (this._exitConfirmReaskCount || 0) + 1;
            const msg = this._exitConfirmReaskCount <= 1
                ? 'Read the message properly! 😉 Press YES to keep playing, or NO to exit.'
                : 'Hey, actually read it this time! 😅 YES = Keep playing, NO = Exit the game.';
            this.ui.showExitConfirm(msg, true);
            return true;
        }

        if (screen === 'hud' || this.state === 'PLAYING' || this.state === 'DEAD') {
            if (this.state === 'PLAYING') {
                this.pauseGame();
                return true;
            }
            if (this.state === 'DEAD') {
                this.returnToMainMenu();
                return true;
            }
        }

        if (screen === 'pause' || this.state === 'PAUSED') {
            this.resumeGame();
            return true;
        }

        if (screen === 'complete' || screen === 'endlessOver' || screen === 'mpResults') {
            this.audio.playMenuClick?.();
            this.returnToMainMenu();
            return true;
        }

        if (screen === 'levelSelect' || screen === 'puzzleSelect') {
            this.audio.playMenuClick?.();
            this.ui.showScreen('modeSelect');
            return true;
        }

        if (screen === 'multiplayer') {
            this.audio.playMenuClick?.();
            this.ui.handlers.onMpBack?.();
            return true;
        }

        if (screen === 'modeSelect' || screen === 'quiz' || screen === 'profile') {
            this.audio.playMenuClick?.();
            this.ui.showScreen('mainMenu');
            return true;
        }

        if (screen === 'phonePair') {
            this.audio.playMenuClick?.();
            this.ui.handlers.onClosePhonePair?.();
            return true;
        }

        if (screen === 'customize') {
            this.audio.playMenuClick?.();
            this.ui.handlers.onCloseCustomize?.();
            return true;
        }

        if (screen === 'settings') {
            this.audio.playMenuClick?.();
            this.ui.handlers.onCloseSettings?.();
            return true;
        }

        if (screen === 'auth') {
            this.audio.playMenuClick?.();
            this.ui.handlers.onCloseAuth?.();
            return true;
        }

        // Main menu -> show wordplay exit dialog
        this.audio.playMenuClick?.();
        let note = '';
        let shake = false;
        if ((this._exitStayCount || 0) === 1) {
            note = 'Read the message properly! 😉 Pressing YES meant KEEP playing — press NO if you really want to quit.';
            shake = true;
        } else if ((this._exitStayCount || 0) >= 2) {
            note = 'Still tapping YES?! 😅 Read properly: YES = Back to game, NO = Actually exit!';
            shake = true;
        }
        this.ui.showExitConfirm(note, shake);
        return true;
    }

    onAppBackground() {
        if (this._stopped || this._suspended) return;
        this._suspended = true;
        this._clearInputs();
        if (this.state === 'PLAYING') {
            this.pauseGame();
        }
        if (this._rafId !== null) {
            cancelAnimationFrame(this._rafId);
            this._rafId = null;
        }
        this.audio.suspendAll();
    }

    onAppForeground() {
        if (this._stopped || !this._suspended) return;
        if (document.hidden) return;
        this._suspended = false;
        this.audio.resumeFromBackground();
        this.lastFrameTime = performance.now();
        if (this._rafId === null) {
            this._rafId = requestAnimationFrame((t) => this._loop(t));
        }
    }

    shutdownForExit() {
        if (this._stopped) return;
        this._stopped = true;
        this._suspended = true;
        this._clearInputs();
        if (this._rafId !== null) {
            cancelAnimationFrame(this._rafId);
            this._rafId = null;
        }
        this.audio.shutdown();
        try {
            this.multiplayer?.disconnect?.(true);
        } catch {
            // Ignore
        }
        try {
            this.phoneController?.closeSession?.();
        } catch {
            // Ignore
        }
    }

    async _initAccountSession() {
        this.account.onChange((state) => this._applyAccountState(state));
        const res = await this.account.restoreSession();
        if (res?.sessionExpired) {
            this.ui.showAuthAlert('Your previous session expired or was revoked. Please sign in again.', 'info');
        }
    }

    _applyAccountState({ user, profile, records }) {
        if (profile) {
            this.setPlayerCustomization(
                {
                    name: profile.explorerName,
                    characterId: profile.settings?.characterId || 'SPRINTER',
                    suitColor: profile.suitColor,
                    visorFinish: profile.visorFinish,
                    trimColor: profile.trimColor,
                },
                false
            );
            const s = profile.settings || {};
            if (s.quality) this.setQualityMode(s.quality);
            if (typeof s.musicVol === 'number') this.audio.setMusicVolume(s.musicVol);
            if (typeof s.sfxVol === 'number') this.audio.setSfxVolume(s.sfxVol);
            if (typeof s.voiceVol === 'number') this.audio.setVoiceVolume(s.voiceVol);
            if (typeof s.popupMsgsEnabled === 'boolean') {
                this.audio.setPopupMessagesEnabled(s.popupMsgsEnabled);
                this.ui.setPopupMessagesEnabled(s.popupMsgsEnabled);
            }
            if (typeof s.musicMuted === 'boolean') this.audio.setMusicMuted(s.musicMuted);
            if (typeof s.sfxMuted === 'boolean') this.audio.setSfxMuted(s.sfxMuted);
            if (typeof s.voiceMuted === 'boolean') this.audio.setVoiceMuted(s.voiceMuted);
            this.ui.updateMuteButtons({
                musicMuted: this.audio.musicMuted,
                sfxMuted: this.audio.sfxMuted,
                voiceMuted: this.audio.voice.muted,
            });
            if (typeof s.sensScale === 'number') {
                this.sensitivityScale = s.sensScale;
                this.cameraController.sensitivity = 0.0024 * s.sensScale;
            }
            if (s.viewMode) this.setCameraViewMode(s.viewMode, false);
            if (typeof s.mouseEnabled === 'boolean') this.setMouseControlsEnabled(s.mouseEnabled);
            if (s.touchMode) this.setTouchControlsMode(s.touchMode);
            if (s.orientationMode) this.setOrientationMode(s.orientationMode);
        }

        if (Array.isArray(records)) {
            for (const rec of records) {
                if (rec.mode === 'CAMPAIGN' && rec.bestTimeMs) {
                    const idNum = parseInt(String(rec.levelKey).replace('level_', ''), 10);
                    if (!Number.isNaN(idNum)) {
                        const sec = rec.bestTimeMs / 1000;
                        if (!this.progress[idNum] || sec < this.progress[idNum].bestTime) {
                            this.progress[idNum] = { bestTime: sec };
                        }
                    }
                } else if (rec.mode === 'INFINITY' && rec.bestScore > this.endlessBestDistance) {
                    this.endlessBestDistance = rec.bestScore;
                    this._saveSetting('gs_endless_best', this.endlessBestDistance);
                } else if (rec.mode === 'GRAVITY_SHIFT' && rec.bestTimeMs) {
                    const sec = rec.bestTimeMs / 1000;
                    const prev = this.puzzleProgress[rec.levelKey];
                    if (!prev || sec < prev.bestTime) {
                        this.puzzleProgress[rec.levelKey] = { bestTime: sec, coins: rec.bestCoins || 0 };
                    }
                }
            }
            this.quizManager?.syncFromAccountRecords(records);
        }
        this._refreshAccountSummaries();
    }

    _refreshAccountSummaries() {
        this.ui.updateAccountUI({
            user: this.account.user,
            progressMap: this.progress,
            puzzleProgress: this.puzzleProgress,
            puzzleTotal: this.levelManager.getPuzzleArenaCount(),
            endlessBest: this.endlessBestDistance,
        });
    }

    _syncProfileToAccount() {
        if (!this.account.isSignedIn()) return;
        this.account.updateProfile({
            explorerName: this.player.customization.name,
            suitColor: this.player.customization.suitColor,
            visorFinish: this.player.customization.visorFinish,
            trimColor: this.player.customization.trimColor,
            settings: {
                characterId: this.player.customization.characterId || 'SPRINTER',
                quality: this._loadStringSetting('gs_quality', 'AUTO'),
                musicVol: this.audio.musicVolume,
                sfxVol: this.audio.sfxVolume,
                voiceVol: this.audio.voice.volume,
                popupMsgsEnabled: this.audio.getPopupMessagesEnabled(),
                musicMuted: this.audio.musicMuted,
                sfxMuted: this.audio.sfxMuted,
                voiceMuted: this.audio.voice.muted,
                sensScale: this.sensitivityScale,
                viewMode: this.cameraController.mode,
                mouseEnabled: this.mouseControlsEnabled,
                touchMode: this.touchControls.mode,
                orientationMode: this._loadStringSetting('gs_orientation', 'AUTO'),
            },
        }).catch(() => {});
    }

    async _handleRegister(creds) {
        this.ui.clearAuthAlert();
        const btn = document.getElementById('btn-register-submit');
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Creating Account...';
        }
        try {
            const res = await this.account.register(creds);
            if (res.offline) {
                this.ui.setVerifyBoxVisible(false);
                this._syncProfileToAccount();
                await this._openProfileScreen();
                this.ui.showBanner('LOCAL PILOT ACCOUNT READY!', '#4ade80', 1.8);
                return;
            }
            const devNote = res.devVerificationCode
                ? ` [Dev Verification Code: ${res.devVerificationCode}]`
                : '';
            const nextLabel = this.authReturnTarget === 'multiplayer'
                ? 'Continue to Multiplayer Lobby →'
                : 'Open Pilot Profile →';
            this.ui.showAuthAlert(`${res.message}${devNote}`, res.mailDelivery === 'failed' ? 'error' : 'success');
            this.ui.setVerifyBoxVisible(true, nextLabel);
            this._syncProfileToAccount();
        } catch (err) {
            this.ui.showAuthAlert(err.message, 'error');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.textContent = 'Create Account';
            }
        }
    }

    async _handleLogin(creds) {
        this.ui.clearAuthAlert();
        const btn = document.getElementById('btn-login-submit');
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Signing In...';
        }
        try {
            await this.account.login(creds);
            this.ui.setVerifyBoxVisible(false);
            if (this.authReturnTarget === 'multiplayer') {
                await this._openMultiplayerScreen();
            } else {
                await this._openProfileScreen();
            }
        } catch (err) {
            this.ui.showAuthAlert(err.message, 'error');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.textContent = 'Sign In';
            }
        }
    }

    async _handleForgotPassword(email) {
        this.ui.clearAuthAlert();
        try {
            const res = await this.account.forgotPassword(email);
            const devNote = res.devResetCode ? ` [Dev Reset Code: ${res.devResetCode}]` : '';
            this.ui.showAuthAlert(`${res.message}${devNote}`, 'success');
            const resetEmail = document.getElementById('reset-email');
            if (resetEmail && !resetEmail.value) resetEmail.value = email;
        } catch (err) {
            this.ui.showAuthAlert(err.message, 'error');
        }
    }

    async _handleResetPassword(payload) {
        this.ui.clearAuthAlert();
        try {
            const res = await this.account.resetPassword(payload);
            this.ui.setAuthTab('login');
            this.ui.showAuthAlert(res.message, 'success');
        } catch (err) {
            this.ui.showAuthAlert(err.message, 'error');
        }
    }

    async _handleVerifyEmail(code) {
        const email = this.account.user?.email || document.getElementById('reg-email')?.value || '';
        const onProfile = !document.getElementById('screen-profile')?.classList.contains('hidden');
        const report = (msg, type) => {
            this.ui.showAuthAlert(msg, type);
            if (onProfile) this.ui.showProfileVerifyAlert(msg, type);
        };
        if (!email) {
            report('Sign in or register first before verifying email.', 'error');
            return;
        }
        try {
            const res = await this.account.verifyEmail({ email, code });
            report(res.message, 'success');
            this.ui.setVerifyBoxVisible(false);
            if (onProfile) {
                await this._openProfileScreen();
            } else if (this.authReturnTarget === 'multiplayer') {
                await this._openMultiplayerScreen();
            }
        } catch (err) {
            report(err.message, 'error');
        }
    }

    async _handleResendVerification() {
        const onProfile = !document.getElementById('screen-profile')?.classList.contains('hidden');
        const report = (msg, type) => {
            this.ui.showAuthAlert(msg, type);
            if (onProfile) this.ui.showProfileVerifyAlert(msg, type);
        };
        try {
            const res = await this.account.resendVerification();
            const devNote = res.devVerificationCode ? ` [Dev Code: ${res.devVerificationCode}]` : '';
            report(`${res.message}${devNote}`, 'success');
        } catch (err) {
            report(err.message, 'error');
        }
    }

    async _handleLogout() {
        this.multiplayer.disconnect(true);
        await this.account.logout();
        this.ui.showScreen('mainMenu');
    }

    async _handleOfflineSignIn() {
        const suggested = this.player.customization?.name || 'Explorer';
        const res = this.account.signInOffline(suggested);
        if (res?.authenticated) {
            this.ui.setVerifyBoxVisible(false);
            this._syncProfileToAccount();
            await this._openProfileScreen();
            this.ui.showAuthAlert('Signed in with Offline Local Pilot (no server required).', 'success');
        }
    }

    async _handleGoogleSignIn() {
        this.ui.clearAuthAlert();
        const providers = await this.account.getAuthProviders();
        if (providers.offline) {
            this.ui.showAuthAlert(
                'No online server connected — using Offline Local Pilot mode. Set an Online Server URL in Settings to use Google Sign-In.',
                'info'
            );
            this.ui.el.authDevGoogleBox?.classList.remove('hidden');
            return;
        }
        if (providers.googleConfigured && providers.googleClientId) {
            try {
                if (!window.google?.accounts?.id) {
                    await new Promise((resolve, reject) => {
                        const s = document.createElement('script');
                        s.src = 'https://accounts.google.com/gsi/client';
                        s.async = true;
                        s.defer = true;
                        s.onload = resolve;
                        s.onerror = () => reject(new Error('Could not load Google Sign-In script.'));
                        document.head.appendChild(s);
                    });
                }
                window.google.accounts.id.initialize({
                    client_id: providers.googleClientId,
                    callback: async (response) => {
                        try {
                            await this.account.googleSignIn({ idToken: response.credential });
                            this.ui.setVerifyBoxVisible(false);
                            if (this.authReturnTarget === 'multiplayer') await this._openMultiplayerScreen();
                            else await this._openProfileScreen();
                        } catch (err) {
                            this.ui.showAuthAlert(err.message, 'error');
                        }
                    },
                });
                window.google.accounts.id.prompt();
                return;
            } catch (err) {
                this.ui.showAuthAlert(err.message, 'error');
                return;
            }
        }
        if (providers.devGoogleEnabled) {
            this.ui.el.authDevGoogleBox?.classList.remove('hidden');
            this.ui.showAuthAlert('Local Dev Mode: enter a test Google email below (set GOOGLE_CLIENT_ID in .env for real Google OAuth).', 'info');
            return;
        }
        this.ui.showAuthAlert('Google Sign-In is not configured on this server yet.', 'error');
    }

    async _handleDevGoogleSubmit({ devEmail, devName }) {
        this.ui.clearAuthAlert();
        try {
            await this.account.googleSignIn({ devEmail, devName });
            this.ui.el.authDevGoogleBox?.classList.add('hidden');
            this.ui.setVerifyBoxVisible(false);
            if (this.authReturnTarget === 'multiplayer') {
                await this._openMultiplayerScreen();
            } else {
                await this._openProfileScreen();
            }
        } catch (err) {
            this.ui.showAuthAlert(err.message, 'error');
        }
    }

    async _handleDeleteAccount() {
        const ok = window.confirm(
            'Permanently delete your Gravity Shift account and all saved records? This cannot be undone.'
        );
        if (!ok) return;
        try {
            this.multiplayer.disconnect(true);
            await this.account.deleteAccount();
            this.ui.showScreen('mainMenu');
            this.ui.showBanner('ACCOUNT DELETED', '#f87171', 2.0);
        } catch (err) {
            this.ui.showAuthAlert(err.message, 'error');
        }
    }

    async _createPhonePairingSession() {
        try {
            this.phoneController.setBaseUrl(this.account.baseUrl);
            this.ui.setPhonePairStatus(false, 'Generating secure QR & pairing session...');
            const data = await this.phoneController.createPairingSession();
            this.ui.renderPhonePairing(data);
        } catch (err) {
            this.ui.renderPhonePairingError(`Pairing setup failed: ${err.message}`);
        }
    }

    async _openProfileScreen() {
        if (!this.account.isSignedIn()) {
            this.ui.setAuthTab('login');
            this.ui.showScreen('auth');
            return;
        }
        try {
            const data = await this.account.fetchFullProfile();
            this.ui.renderProfile(data);
            this.ui.showScreen('profile');
        } catch {
            this.ui.setAuthTab('login');
            this.ui.showScreen('auth');
        }
    }

    async _openMultiplayerScreen() {
        this.audio.unlock();
        this.offlineGhostRace = null;
        this.state = 'MP_LOBBY';
        this.ui.showMpAlert('');
        this.ui.renderMultiplayerLobby(this.multiplayer.room, this.multiplayer.youUserId);
        this.ui.showScreen('multiplayer');

        if (!this.account._hasRemoteEndpoint()) {
            this.ui.showMpAlert(
                'No online server connected on this host. Click "Solo vs Ghost Bot (Offline)" to race immediately, or enter your PC server URL (http://<LAN-IP>:8080) in Settings for 2–4 player online races.',
                'info'
            );
            this.ui.renderPublicRooms([]);
            return;
        }
        if (!this.account.isSignedIn() || this.account.offlineMode) {
            this.ui.showMpAlert(
                'You are playing as a Local/Guest Pilot. Click "Solo vs Ghost Bot (Offline)" to race now, or sign in with an Online Account for live 2–4 player rooms.',
                'info'
            );
            this.ui.renderPublicRooms([]);
            return;
        }
        await this._mpRefreshRooms();
    }

    _startOfflineGhostRace(trackMode = 'BASIC') {
        this.audio.unlock();
        const mode = trackMode === 'INFINITY' || trackMode === 'SPEEDWAY' ? trackMode : 'BASIC';
        const isFin = mode !== 'INFINITY';
        const seed = Math.floor(Math.random() * 1000000) + 1;
        const myName = (this.player.customization?.name || 'You').slice(0, 14);
        const course = this.levelManager.loadMultiplayerCourse(0, mode, seed);
        const routePts = Array.isArray(course.route) && course.route.length > 0
            ? course.route.map((p) => new THREE.Vector3(...p))
            : [];
        const startPos = new THREE.Vector3(...course.spawn);
        if (course.goal && course.goal.pos) {
            routePts.push(new THREE.Vector3(...course.goal.pos));
        }

        const botSpeed = mode === 'SPEEDWAY' ? 6.9 : 5.8;
        this.offlineGhostRace = {
            mode,
            isFinite: isFin,
            startPos,
            routePts,
            botPos: startPos.clone().add(new THREE.Vector3(1.8, 0, 0)),
            botIdx: 0,
            botSpeed,
            botDistance: 0,
            botProgress: 0,
            botFinished: false,
            botFinishTimeMs: null,
            playerProgress: 0,
            playerDistance: 0,
            countdownTimer: 3.0,
            lastTick: 4,
            myName,
            youId: -1,
            botId: -2,
        };

        this.particles.clear();
        this.remotePlayers.clear();
        this.environment.setPlayableBounds(isFin ? this.levelManager.bounds : null);
        this.checkpointManager.load(
            course.spawn,
            course.initialGravity,
            isFin ? (course.checkpoints || []) : [],
            isFin ? (course.goal || null) : null
        );
        this.player.spawn(startPos, course.initialGravity, this.levelManager.getNextRouteTarget());
        this.lastSafePos = startPos.clone();
        this.lastSafeGravity = course.initialGravity;
        this.cameraController.reset(this.player, true);

        this.levelElapsed = 0;
        this.deaths = 0;
        this.deathTimer = 0;
        this.endlessDistance = 0;
        this.endlessCoins = 0;
        this.lastZoneType = null;
        this._clearInputs();

        this.state = 'RACE_COUNTDOWN';
        this.ui.setLevelInfo({
            ...course,
            name: `${course.name} • Offline Ghost Bot`,
        });
        this.ui.showScreen('hud');
        this.touchControls.updateVisibility(true);
        this.touchControls.setActiveGravity(course.initialGravity);
        this._syncOfflineGhostHud();
    }

    _syncOfflineGhostHud() {
        const race = this.offlineGhostRace;
        if (!race) return;
        const players = [
            {
                userId: race.youId,
                username: race.myName,
                explorerName: race.myName,
                suitColor: this.player.customization?.suitColor || '#e2e8f0',
                visorFinish: this.player.customization?.visorFinish || 'CYAN_CHROME',
                trimColor: this.player.customization?.trimColor || '#38bdf8',
                pos: [this.player.position.x, this.player.position.y, this.player.position.z],
                quat: [0, 0, 0, 1],
                gravity: this.player.gravity.directionId,
                progress: race.playerProgress,
                distance: race.playerDistance,
                finished: false,
                eliminated: false,
                respawning: this.state === 'DEAD',
                forfeited: false,
                connected: true,
            },
            {
                userId: race.botId,
                username: 'GHOST BOT',
                explorerName: 'GHOST BOT',
                suitColor: '#c084fc',
                visorFinish: 'AMETHYST_PRISM',
                trimColor: '#f472b6',
                pos: [race.botPos.x, race.botPos.y, race.botPos.z],
                quat: [0, 0, 0, 1],
                gravity: 'DOWN',
                progress: race.botProgress,
                distance: race.botDistance,
                finished: race.botFinished,
                finishTimeMs: race.botFinishTimeMs,
                eliminated: false,
                respawning: false,
                forfeited: false,
                connected: true,
            },
        ].sort((a, b) => (race.isFinite ? b.progress - a.progress : b.distance - a.distance));
        this.remotePlayers.syncPlayers(players, race.youId, race.isFinite);
        this.ui.updateMultiplayerHUD(players, race.youId, race.isFinite);
    }

    _finishOfflineGhostRace(playerWon, reason) {
        const race = this.offlineGhostRace;
        if (!race) return;
        const pMs = Math.max(100, Math.round(this.levelElapsed * 1000));
        const bMs = race.botFinishTimeMs || Math.max(pMs + 800, Math.round(this.levelElapsed * 1000 + 1200));
        const entries = [
            {
                userId: race.youId,
                username: race.myName,
                explorerName: race.myName,
                finished: race.isFinite && playerWon,
                finishTimeMs: race.isFinite && playerWon ? pMs : null,
                progress: Math.round(race.playerProgress),
                distance: race.playerDistance,
                rank: playerWon ? 1 : 2,
            },
            {
                userId: race.botId,
                username: 'GHOST BOT (OFFLINE)',
                explorerName: 'GHOST BOT (OFFLINE)',
                finished: race.isFinite && race.botFinished,
                finishTimeMs: race.isFinite && race.botFinished ? bMs : null,
                progress: Math.round(race.botProgress),
                distance: race.botDistance,
                rank: playerWon ? 2 : 1,
            },
        ].sort((a, b) => a.rank - b.rank);

        this.state = 'COMPLETE';
        this._clearInputs();
        this.exitPointerLock();
        this.touchControls.updateVisibility(false);
        this.ui.setPointerLockHint(false, false);
        this.ui.showMultiplayerCountdown(null);
        this.remotePlayers.clear();
        if (playerWon) {
            this.audio.playLevelComplete();
            this.player.triggerVictoryAnim?.();
            this.audio.voice.playVictory('RACE_WIN');
        } else {
            this.audio.playGameOverSfx();
            this.audio.voice.playGameOver('RACE_LOSS');
        }
        this.audio.setIntensity('VICTORY');

        const room = {
            code: 'LOCAL',
            trackName: `${race.mode} • Offline Practice vs Ghost Bot`,
            isFinite: race.isFinite,
            winnerUserId: playerWon ? race.youId : race.botId,
            players: entries,
        };
        this.offlineGhostRace = null;
        this.ui.showMultiplayerResults({ room, youUserId: race.youId, reason });
    }

    async _mpRefreshRooms() {
        try {
            const rooms = await this.multiplayer.listRooms();
            this.ui.renderPublicRooms(rooms);
        } catch (err) {
            this.ui.showMpAlert(err.message, 'error');
        }
    }

    async _mpQuickMatch(trackMode = 'BASIC') {
        this.ui.showMpAlert('');
        try {
            const room = await this.multiplayer.quickMatch(trackMode);
            this.ui.renderMultiplayerLobby(room, this.multiplayer.youUserId);
        } catch (err) {
            this.ui.showMpAlert(err.message, 'error');
        }
    }

    async _mpHostRoom(trackMode = 'SPEEDWAY') {
        this.ui.showMpAlert('');
        try {
            const room = await this.multiplayer.createRoom(false, trackMode, 4);
            this.ui.renderMultiplayerLobby(room, this.multiplayer.youUserId);
        } catch (err) {
            this.ui.showMpAlert(err.message, 'error');
        }
    }

    async _mpJoinRoom(code) {
        this.ui.showMpAlert('');
        try {
            const room = await this.multiplayer.joinRoom(code);
            this.ui.renderMultiplayerLobby(room, this.multiplayer.youUserId);
        } catch (err) {
            this.ui.showMpAlert(err.message, 'error');
        }
    }

    _enterMultiplayerCourse(room, waitForGo = true) {
        const me = room?.players?.find((p) => p.userId === this.multiplayer.youUserId);
        const slot = me ? me.slot : 0;
        const trackMode = room?.trackMode || 'SPEEDWAY';
        const trackSeed = room?.trackSeed ?? null;
        const isFin = room?.isFinite !== false;
        const course = this.levelManager.loadMultiplayerCourse(slot, trackMode, trackSeed);
        this.environment.setBiome(trackMode === 'INFINITY' ? 'emerald_canopy' : (trackMode === 'BASIC' ? 'solar_dawn' : 'sovereign_gold'));
        this.particles.clear();
        this.remotePlayers.clear();
        this.environment.setPlayableBounds(isFin ? this.levelManager.bounds : null);
        this.checkpointManager.load(
            course.spawn,
            course.initialGravity,
            isFin ? (course.checkpoints || []) : [],
            isFin ? (course.goal || null) : null
        );
        this.player.spawn(
            new THREE.Vector3(...course.spawn),
            course.initialGravity,
            this.levelManager.getNextRouteTarget()
        );
        this.lastSafePos = new THREE.Vector3(...course.spawn);
        this.lastSafeGravity = course.initialGravity;
        this.cameraController.reset(this.player, true);

        this.levelElapsed = 0;
        this.deaths = 0;
        this.deathTimer = 0;
        this.endlessDistance = 0;
        this.endlessCoins = 0;
        this.lastZoneType = null;
        this._clearInputs();

        this.state = waitForGo ? 'RACE_COUNTDOWN' : 'PLAYING';
        this.ui.setLevelInfo(course);
        this.ui.showScreen('hud');
        this.touchControls.updateVisibility(true);
        this.touchControls.setActiveGravity(course.initialGravity);
        this.remotePlayers.syncPlayers(room?.players || [], this.multiplayer.youUserId, isFin);
        this.ui.updateMultiplayerHUD(room?.players || [], this.multiplayer.youUserId, isFin);
    }

    _handleMultiplayerFinished(msg) {
        this.state = 'COMPLETE';
        this._clearInputs();
        this.exitPointerLock();
        this.touchControls.updateVisibility(false);
        this.ui.setPointerLockHint(false, false);
        this.ui.showMultiplayerCountdown(null);
        this.remotePlayers.clear();

        if (msg.winnerUserId === this.multiplayer.youUserId) {
            this.audio.playLevelComplete();
            this.player.triggerVictoryAnim?.();
            this.audio.voice.playVictory('RACE_WIN');
        } else {
            this.audio.playGameOverSfx();
            this.audio.voice.playGameOver('RACE_LOSS');
        }
        this.audio.setIntensity('VICTORY');
        this.audio.setIntensity('VICTORY');
        this.account.restoreSession().catch(() => {});
        this.ui.showMultiplayerResults({
            room: msg.room,
            youUserId: this.multiplayer.youUserId,
            reason: msg.reason,
        });
        this.multiplayer.disconnect(true);
    }

    _loadSetting(key, fallback) {
        try {
            const val = parseFloat(localStorage.getItem(key));
            return Number.isNaN(val) ? fallback : val;
        } catch {
            return fallback;
        }
    }

    _loadStringSetting(key, fallback) {
        try {
            return localStorage.getItem(key) || fallback;
        } catch {
            return fallback;
        }
    }

    _loadJsonSetting(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
        } catch {
            return fallback;
        }
    }

    _applyEffectiveQuality(q) {
        const clean = q === 'LOW' || q === 'MEDIUM' || q === 'ULTRA' ? q : 'HIGH';
        this.effectiveQuality = clean;
        this._adaptiveDprScale = 1.0;
        const rawDpr = window.devicePixelRatio || 1;
        // Cap DPR per tier to balance sharpness and fillrate across phones & desktops
        const dpr = clean === 'LOW'
            ? 1.0
            : (clean === 'MEDIUM'
                ? Math.min(rawDpr, 1.25)
                : (clean === 'ULTRA' ? Math.min(rawDpr, 2.0) : Math.min(rawDpr, 1.5)));
        this.renderer.setPixelRatio(dpr);
        this.renderer.shadowMap.enabled = clean !== 'LOW';
        if (typeof document !== 'undefined' && document.body) {
            document.body.classList.toggle('perf-low', clean === 'LOW');
        }
        this.postProcessor.setQuality(clean);
        this.postProcessor.resize(window.innerWidth, window.innerHeight);
        this.environment.setQuality(clean);
        this.particles.setQuality(clean);
        this.levelManager?.platformController?.setQuality?.(clean);
    }

    setQualityMode(quality) {
        const mode = quality === 'LOW' || quality === 'MEDIUM' || quality === 'HIGH' || quality === 'ULTRA' ? quality : 'AUTO';
        this.qualityMode = mode;
        this._perfWarmup = 1.2;
        this._perfAccum = 0;
        this._perfFrames = 0;
        this._perfSlowStreak = 0;
        this._adaptiveDprScale = 1.0;
        if (mode === 'AUTO') {
            const isLowSpec = (navigator.deviceMemory && navigator.deviceMemory <= 4)
                || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)
                || Boolean(this.touchControls?.isTouchDevice);
            // Default safely to LOW on phones / low-spec laptops and MEDIUM on desktops for smooth 60 FPS!
            const startTier = isLowSpec ? 'LOW' : 'MEDIUM';
            this._applyEffectiveQuality(startTier);
        } else {
            this._applyEffectiveQuality(mode);
        }
        this.ui.setQuality(mode);
        try {
            localStorage.setItem('gs_quality', mode);
        } catch {
            // Ignore
        }
    }

    _updateAdaptiveQuality(rawDt) {
        if (this.qualityMode !== 'AUTO' || this.state !== 'PLAYING') return;
        if (this._perfWarmup > 0) {
            this._perfWarmup -= rawDt;
            return;
        }
        if (rawDt <= 0 || rawDt > 0.25) return; // ignore tab-switch spikes
        this._perfAccum += rawDt;
        this._perfFrames += 1;
        if (this._perfAccum >= 0.9) {
            const avgMs = (this._perfAccum / this._perfFrames) * 1000;
            this._lastAvgFrameMs = avgMs;
            this._perfAccum = 0;
            this._perfFrames = 0;
            if (avgMs > 28.0) {
                if (this.effectiveQuality !== 'LOW') {
                    const nextTier = this.effectiveQuality === 'ULTRA'
                        ? 'HIGH'
                        : (this.effectiveQuality === 'HIGH' ? 'MEDIUM' : 'LOW');
                    this._applyEffectiveQuality(nextTier);
                    this._perfSlowStreak = 0;
                    this._perfWarmup = 1.6;
                    this.ui.showBanner(`Auto-Performance → ${nextTier} for smoother FPS`, '#38bdf8', 1.8);
                } else if (avgMs > 30.0 && (this._adaptiveDprScale || 1.0) > 0.78) {
                    this._adaptiveDprScale = Math.max(0.75, (this._adaptiveDprScale || 1.0) - 0.12);
                    this.renderer.setPixelRatio(this._adaptiveDprScale);
                    if (this.environment.dustMat?.uniforms?.uPixelRatio) {
                        this.environment.dustMat.uniforms.uPixelRatio.value = this._adaptiveDprScale;
                    }
                    this.postProcessor.resize(window.innerWidth, window.innerHeight);
                    this._perfWarmup = 1.8;
                }
            } else {
                this._perfSlowStreak = 0;
            }
        }
    }

    startTutorial(returnTarget = { type: 'level', index: 0 }) {
        this.remotePlayers.clear();
        const level = this.levelManager.loadTutorial();
        this.environment.setBiome(level.biome || 'solar_dawn');
        this.particles.clear();
        this.environment.setPlayableBounds(this.levelManager.bounds);
        this.checkpointManager.load(level.spawn, level.initialGravity, level.checkpoints, level.goal);
        this.player.spawn(
            new THREE.Vector3(...level.spawn),
            level.initialGravity,
            this.levelManager.getNextRouteTarget()
        );
        this.cameraController.reset(this.player, true);

        this.levelElapsed = 0;
        this.deaths = 0;
        this.deathTimer = 0;
        this.lastZoneType = null;
        this.tutorialActive = true;
        this.tutorialReturnLevel = returnTarget;
        this.tutorialSteps = getTutorialSteps(this.touchControls.isActive());
        this.tutorialStepIdx = 0;
        this.tutorialMoved = false;
        this.tutorialJumped = false;
        this.tutorialFlipped = false;
        this.tutorialLooked = false;
        this._clearInputs();

        this.state = 'PLAYING';
        this.audio.setIntensity('ACTIVE');
        this.ui.setLevelInfo(level);
        this.ui.showScreen('hud');
        this.touchControls.updateVisibility(true);
        this.ui.setPointerLockHint(
            document.pointerLockElement === this.canvas,
            true,
            this.mouseControlsEnabled,
            this.touchControls.isActive()
        );
        this.ui.updateTutorialCard(
            this.tutorialSteps[0],
            0,
            this.tutorialSteps.length,
            this.player.customization?.characterId
        );
        this.ui.showBanner('TRAINING BAY (6 BAYS) — MASTER EVERYTHING OR SKIP', '#38bdf8', 2.0);
        this.audio.voice.playTutorialStep(this.tutorialSteps[0]?.action || 'MOVE');
    }

    _advanceTutorialIfAction(action) {
        if (!this.tutorialActive) return;
        const step = this.tutorialSteps[this.tutorialStepIdx];
        if (step && step.action === action && this.tutorialStepIdx < this.tutorialSteps.length - 1) {
            this.tutorialStepIdx += 1;
            const nextStep = this.tutorialSteps[this.tutorialStepIdx];
            this.ui.updateTutorialCard(
                nextStep,
                this.tutorialStepIdx,
                this.tutorialSteps.length,
                this.player.customization?.characterId
            );
            this.audio.playCheckpoint();
            this.audio.voice.playTutorialStep(nextStep?.action);
        }
    }

    _setTutorialStepAtLeast(action) {
        if (!this.tutorialActive) return;
        const targetIdx = this.tutorialSteps.findIndex((s) => s.action === action);
        if (targetIdx > this.tutorialStepIdx) {
            this.tutorialStepIdx = targetIdx;
            const curStep = this.tutorialSteps[this.tutorialStepIdx];
            this.ui.updateTutorialCard(
                curStep,
                this.tutorialStepIdx,
                this.tutorialSteps.length,
                this.player.customization?.characterId
            );
            this.audio.playCheckpoint();
            this.audio.voice.playTutorialStep(curStep?.action);
        }
    }

    _nextTutorialStep() {
        if (!this.tutorialActive) return;
        if (this.tutorialStepIdx < this.tutorialSteps.length - 1) {
            this.tutorialStepIdx += 1;
            const curStep = this.tutorialSteps[this.tutorialStepIdx];
            this.ui.updateTutorialCard(
                curStep,
                this.tutorialStepIdx,
                this.tutorialSteps.length,
                this.player.customization?.characterId
            );
            this.audio.voice.playTutorialStep(curStep?.action);
        } else {
            this._finishTutorial(false);
        }
    }

    _finishTutorial(skipped = false) {
        try {
            localStorage.setItem('gs_tutorial_done', '1');
        } catch {
            // Ignore
        }
        const target = this.tutorialReturnLevel || { type: 'menu' };
        this.tutorialActive = false;
        this.tutorialReturnLevel = null;
        this.ui.updateTutorialCard(null);
        if (!skipped) {
            this.audio.voice.playTutorialStep('COMPLETE');
        }
        if (target.type === 'level') {
            this.startLevel(target.index ?? 0, true);
        } else {
            this.state = 'MENU';
            this.audio.setIntensity('MENU');
            this.exitPointerLock();
            this.touchControls.updateVisibility(false);
            this.ui.showScreen('mainMenu');
            if (!skipped) this.ui.showBanner('ALL MECHANICS MASTERED — READY TO PLAY!', '#4ade80', 2.0);
        }
    }

    setPlayerCustomization(patch, syncCloud = true) {
        this.player.applyCustomization(patch);
        this.ui.initCustomization(this.player.customization);
        try {
            localStorage.setItem('gs_player_custom', JSON.stringify(this.player.customization));
        } catch {
            // Ignore
        }
    }

    setCameraViewMode(mode, showBanner = true) {
        const applied = this.cameraController.setMode(mode);
        this.player.setFirstPersonMode(applied === 'FIRST_PERSON');
        this.ui.setViewMode(applied);
        try {
            localStorage.setItem('gs_camera_mode', applied);
        } catch {
            // Ignore
        }
        if (showBanner && this.state === 'PLAYING') {
            this.ui.showBanner(
                applied === 'FIRST_PERSON' ? 'CAMERA: FIRST PERSON' : 'CAMERA: THIRD PERSON',
                '#34d399',
                1.2
            );
        }
    }

    toggleCameraViewMode() {
        const next = this.cameraController.mode === 'THIRD_PERSON' ? 'FIRST_PERSON' : 'THIRD_PERSON';
        this.setCameraViewMode(next, true);
        if (this.tutorialActive) {
            this.tutorialLooked = true;
            this._advanceTutorialIfAction('CAMERA');
        }
    }

    setMouseControlsEnabled(enabled) {
        this.mouseControlsEnabled = Boolean(enabled);
        this.cameraController.setAutoAlign(!this.mouseControlsEnabled);
        this.ui.setMouseControls(this.mouseControlsEnabled);
        if (!this.mouseControlsEnabled) {
            this.exitPointerLock();
            this.isDraggingLook = false;
        }
        try {
            localStorage.setItem('gs_mouse_look', this.mouseControlsEnabled ? 'ON' : 'OFF');
        } catch {
            // Ignore
        }
        this.ui.setPointerLockHint(
            document.pointerLockElement === this.canvas,
            this.state === 'PLAYING',
            this.mouseControlsEnabled,
            this.touchControls ? this.touchControls.isActive() : false
        );
    }

    setTouchControlsMode(mode) {
        this.touchControls.setMode(mode);
        this.ui.setTouchMode(mode);
        try {
            localStorage.setItem('gs_touch_mode', mode);
        } catch {
            // Ignore
        }
        this.touchControls.updateVisibility(this.state === 'PLAYING');
        this.ui.setPointerLockHint(
            document.pointerLockElement === this.canvas,
            this.state === 'PLAYING',
            this.mouseControlsEnabled,
            this.touchControls.isActive()
        );
    }

    setOrientationMode(mode) {
        const clean = mode === 'LANDSCAPE' || mode === 'PORTRAIT' ? mode : 'AUTO';
        this.ui.setOrientationMode(clean);
        try {
            localStorage.setItem('gs_orientation', clean);
        } catch {
            // Ignore
        }
        try {
            if (window.AndroidBridge && typeof window.AndroidBridge.setOrientation === 'function') {
                window.AndroidBridge.setOrientation(clean);
            } else if (screen.orientation) {
                if (clean === 'LANDSCAPE' && screen.orientation.lock) {
                    screen.orientation.lock('landscape').catch(() => {});
                } else if (clean === 'PORTRAIT' && screen.orientation.lock) {
                    screen.orientation.lock('portrait').catch(() => {});
                } else if (clean === 'AUTO' && screen.orientation.unlock) {
                    screen.orientation.unlock();
                }
            }
        } catch {
            // Ignore unsupported orientation lock in desktop browsers
        }
    }

    _saveSetting(key, val) {
        try {
            localStorage.setItem(key, String(val));
        } catch {
            // Ignore
        }
    }

    _loadProgress() {
        try {
            return JSON.parse(localStorage.getItem('gs_progress') || '{}');
        } catch {
            return {};
        }
    }

    _loadPuzzleProgress() {
        try {
            return JSON.parse(localStorage.getItem('gs_puzzle_progress') || '{}');
        } catch {
            return {};
        }
    }

    _savePuzzleRecord(arenaId, time, coins = 0) {
        const prev = this.puzzleProgress[arenaId];
        if (!prev || time < prev.bestTime) {
            this.puzzleProgress[arenaId] = { bestTime: time, coins: Math.max(prev?.coins || 0, coins) };
            try {
                localStorage.setItem('gs_puzzle_progress', JSON.stringify(this.puzzleProgress));
            } catch {
                // Ignore
            }
        }
        this._refreshAccountSummaries();
        this.account.saveRecord({
            mode: 'GRAVITY_SHIFT',
            levelKey: arenaId,
            timeMs: Math.round(time * 1000),
            coins,
        });
    }

    _saveLevelRecord(levelId, time, coins = 0) {
        const prev = this.progress[levelId];
        const isBest = !prev || time < prev.bestTime;
        if (isBest) {
            this.progress[levelId] = { bestTime: time };
            try {
                localStorage.setItem('gs_progress', JSON.stringify(this.progress));
            } catch {
                // Ignore
            }
        }
        this._refreshAccountSummaries();
        this.account.saveRecord({
            mode: 'CAMPAIGN',
            levelKey: `level_${levelId}`,
            timeMs: Math.round(time * 1000),
            coins,
        });
        return isBest;
    }

    resetLocalTestProgress() {
        this.progress = {};
        this.puzzleProgress = {};
        this.endlessBestDistance = 0;
        this.quizManager?.resetLocalMastery();
        try {
            localStorage.removeItem('gs_progress');
            localStorage.removeItem('gs_puzzle_progress');
            localStorage.removeItem('gs_endless_best');
            localStorage.removeItem('gs_tutorial_done');
        } catch {
            // Ignore
        }
        this._refreshAccountSummaries();
        this.audio.playMenuClick();
    }

    _loadPreviewScene() {
        const lvl = this.levelManager.loadLevel(0);
        this.environment.setBiome(lvl.biome || 'solar_dawn');
        this.environment.setPlayableBounds(null);
        this.checkpointManager.load(lvl.spawn, lvl.initialGravity, lvl.checkpoints, lvl.goal);
        this.player.spawn(
            new THREE.Vector3(...lvl.spawn),
            lvl.initialGravity,
            this.levelManager.getNextRouteTarget()
        );
        this.cameraController.reset(this.player, true);
    }

    _bindInputs() {
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
            this.postProcessor.resize(window.innerWidth, window.innerHeight);
        });

        window.addEventListener('keydown', (e) => {
            const activeTag = document.activeElement?.tagName;
            if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
                return;
            }
            this.audio.unlock();
            const code = e.code;

            if (code === 'Escape' || code === 'KeyP') {
                if (this.state === 'PLAYING') {
                    this.pauseGame();
                } else if (this.state === 'PAUSED') {
                    this.resumeGame();
                }
                return;
            }

            if (code === 'KeyR' && this.state === 'PLAYING') {
                this.restartLevel();
                return;
            }

            if (code === 'KeyV' && !e.repeat && this.state === 'PLAYING') {
                this.toggleCameraViewMode();
                return;
            }

            if (this.state !== 'PLAYING') return;

            if (code === 'KeyW' || code === 'ArrowUp') this.input.forward = true;
            if (code === 'KeyS' || code === 'ArrowDown') this.input.backward = true;
            if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = true;
            if (code === 'KeyD' || code === 'ArrowRight') this.input.right = true;
            if (code === 'ShiftLeft' || code === 'ShiftRight') this.input.sprint = true;

            if (code === 'Space') {
                e.preventDefault();
                if (!e.repeat) this.player.queueJump();
            }

            if (code === 'KeyE' && !e.repeat) {
                this._tryActivateSwitch();
            }

            if (!e.repeat) {
                const manualMap = {
                    Digit1: 'DOWN',
                    Digit2: 'UP',
                    Digit3: 'LEFT',
                    Digit4: 'RIGHT',
                    Digit5: 'FORWARD',
                    Digit6: 'BACKWARD',
                };
                if (manualMap[code]) {
                    this.triggerManualGravity(manualMap[code]);
                }
            }
        });

        window.addEventListener('keyup', (e) => {
            const code = e.code;
            if (code === 'KeyW' || code === 'ArrowUp') this.input.forward = false;
            if (code === 'KeyS' || code === 'ArrowDown') this.input.backward = false;
            if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = false;
            if (code === 'KeyD' || code === 'ArrowRight') this.input.right = false;
            if (code === 'ShiftLeft' || code === 'ShiftRight') this.input.sprint = false;
            if (code === 'Space') this.player.releaseJump();
        });

        this.canvas.addEventListener('click', () => {
            this.audio.unlock();
            if (
                this.mouseControlsEnabled &&
                !this.touchControls.isActive() &&
                this.state === 'PLAYING' &&
                document.pointerLockElement !== this.canvas
            ) {
                this.canvas.requestPointerLock?.();
            }
        });

        document.addEventListener('pointerlockchange', () => {
            const locked = document.pointerLockElement === this.canvas;
            this.ui.setPointerLockHint(
                locked,
                this.state === 'PLAYING',
                this.mouseControlsEnabled,
                this.touchControls.isActive()
            );
        });

        window.addEventListener('mousemove', (e) => {
            if (!this.mouseControlsEnabled || this.state !== 'PLAYING') return;
            if (document.pointerLockElement === this.canvas) {
                this.cameraController.rotate(e.movementX, e.movementY);
                if (this.tutorialActive && (Math.abs(e.movementX) + Math.abs(e.movementY) > 12)) {
                    this.tutorialLooked = true;
                    this._advanceTutorialIfAction('CAMERA');
                }
            } else if (this.isDraggingLook) {
                const dx = e.clientX - this.lastMouse.x;
                const dy = e.clientY - this.lastMouse.y;
                this.lastMouse.x = e.clientX;
                this.lastMouse.y = e.clientY;
                this.cameraController.rotate(dx, dy);
                if (this.tutorialActive && (Math.abs(dx) + Math.abs(dy) > 12)) {
                    this.tutorialLooked = true;
                    this._advanceTutorialIfAction('CAMERA');
                }
            }
        });

        this.canvas.addEventListener('mousedown', (e) => {
            if (!this.mouseControlsEnabled || this.state !== 'PLAYING') return;
            this.isDraggingLook = true;
            this.lastMouse.x = e.clientX;
            this.lastMouse.y = e.clientY;
        });

        window.addEventListener('mouseup', () => {
            this.isDraggingLook = false;
        });

        window.addEventListener(
            'touchstart',
            () => {
                this.audio.unlock();
            },
            { passive: true }
        );
        window.addEventListener(
            'pointerdown',
            () => {
                this.audio.unlock();
            },
            { passive: true }
        );
    }

    _clearInputs() {
        this.input.forward = false;
        this.input.backward = false;
        this.input.left = false;
        this.input.right = false;
        this.input.sprint = false;
        this.isDraggingLook = false;
        this.touchControls?.resetState();
    }

    exitPointerLock() {
        if (document.pointerLockElement === this.canvas) {
            document.exitPointerLock?.();
        }
    }

    startLevel(index, bypassTutorial = false) {
        if (!bypassTutorial && index === 0) {
            try {
                if (!localStorage.getItem('gs_tutorial_done')) {
                    this.startTutorial({ type: 'level', index: 0 });
                    return;
                }
            } catch {
                // Continue into level if storage blocked
            }
        }
        this.tutorialActive = false;
        this.tutorialReturnLevel = null;
        this.ui.updateTutorialCard(null);
        this.remotePlayers.clear();
        const level = this.levelManager.loadLevel(index);
        this.environment.setBiome(level.biome || 'solar_dawn');
        this.audio.dialogue.onLevelStart();
        this.particles.clear();
        this.environment.setPlayableBounds(this.levelManager.bounds);
        this.checkpointManager.load(level.spawn, level.initialGravity, level.checkpoints, level.goal);
        this.player.spawn(
            new THREE.Vector3(...level.spawn),
            level.initialGravity,
            this.levelManager.getNextRouteTarget()
        );
        this.cameraController.reset(this.player, true);

        this.levelElapsed = 0;
        this.deaths = 0;
        this.deathTimer = 0;
        this.lastZoneType = null;
        this._clearInputs();

        this.state = 'PLAYING';
        this.audio.setIntensity('ACTIVE');
        this.ui.setLevelInfo(level);
        this.ui.showScreen('hud');
        this.touchControls.updateVisibility(true);
        this.ui.setPointerLockHint(
            document.pointerLockElement === this.canvas,
            true,
            this.mouseControlsEnabled,
            this.touchControls.isActive()
        );
        this.ui.showBanner(`LEVEL ${level.id}: ${level.name.toUpperCase()}`, '#34d399', 2.0);
        this.audio.voice.playWelcome({ preempt: false, queueIfLocked: false });
    }

    startInfinity() {
        this.tutorialActive = false;
        this.tutorialReturnLevel = null;
        this.ui.updateTutorialCard(null);
        const level = this.levelManager.loadEndless();
        this.environment.setBiome('emerald_canopy');
        this.audio.dialogue.onLevelStart();
        this.particles.clear();
        this.environment.setPlayableBounds(null);
        this.checkpointManager.load(level.spawn, level.initialGravity, [], null);
        this.player.spawn(
            new THREE.Vector3(...level.spawn),
            level.initialGravity,
            this.levelManager.getNextRouteTarget()
        );
        this.cameraController.reset(this.player, true);

        this.levelElapsed = 0;
        this.deaths = 0;
        this.deathTimer = 0;
        this.endlessDistance = 0;
        this.endlessCoins = 0;
        this.lastZoneType = null;
        this._clearInputs();

        this.state = 'PLAYING';
        this.audio.setIntensity('ACTIVE');
        this.ui.setLevelInfo(level);
        this.ui.showScreen('hud');
        this.touchControls.updateVisibility(true);
        this.ui.setPointerLockHint(
            document.pointerLockElement === this.canvas,
            true,
            this.mouseControlsEnabled,
            this.touchControls.isActive()
        );
        this.ui.showBanner('INFINITY MODE — 1 LIFE ONLY', '#fbbf24', 2.2);
        this.audio.voice.playWelcome({ preempt: false, queueIfLocked: false });
    }

    startPuzzle(index) {
        this.tutorialActive = false;
        this.tutorialReturnLevel = null;
        this.ui.updateTutorialCard(null);
        this.remotePlayers.clear();
        const arena = this.levelManager.loadPuzzleArena(index);
        const pBiomes = ['crystal_mirage', 'amethyst_rift', 'vortex_spire', 'eclipse_crown', 'solar_foundry', 'emerald_canopy', 'sovereign_gold', 'ivory_citadel'];
        this.environment.setBiome(arena.biome || pBiomes[index % pBiomes.length]);
        this.audio.dialogue.onLevelStart();
        this.particles.clear();
        this.environment.setPlayableBounds(this.levelManager.bounds);
        this.checkpointManager.load(arena.spawn, arena.initialGravity, arena.checkpoints, arena.goal);
        this.player.spawn(
            new THREE.Vector3(...arena.spawn),
            arena.initialGravity,
            this.levelManager.getNextRouteTarget()
        );
        this.cameraController.reset(this.player, true);

        this.levelElapsed = 0;
        this.deaths = 0;
        this.deathTimer = 0;
        this.lastZoneType = null;
        this._clearInputs();

        this.state = 'PLAYING';
        this.audio.setIntensity('ACTIVE');
        this.ui.setLevelInfo(arena);
        this.ui.showScreen('hud');
        this.touchControls.updateVisibility(true);
        this.ui.setPointerLockHint(
            document.pointerLockElement === this.canvas,
            true,
            this.mouseControlsEnabled,
            this.touchControls.isActive()
        );
        this.ui.showBanner(`GRAVITY SHIFT ${arena.num}: ${arena.name.toUpperCase()}`, '#2dd4bf', 2.0);
        this.audio.voice.playWelcome({ preempt: false, queueIfLocked: false });
    }

    restartLevel() {
        this.audio.voice.playRestart();
        if (this.levelManager.isTutorial) {
            this.startTutorial(this.tutorialReturnLevel || { type: 'menu' });
        } else if (this.levelManager.isEndless) {
            this.startInfinity();
        } else if (this.levelManager.isPuzzle) {
            this.startPuzzle(this.levelManager.puzzleIndex);
        } else if (this.levelManager.isMultiplayer) {
            // In online race, R safely returns player to their latest checkpoint rather than leaving race
            this._respawnAtCheckpoint();
        } else {
            this.startLevel(this.levelManager.currentIndex);
        }
    }

    pauseGame() {
        if (this.state !== 'PLAYING') return;
        this.state = 'PAUSED';
        this.audio.setIntensity('MENU');
        this._clearInputs();
        this.exitPointerLock();
        this.touchControls.updateVisibility(false);
        this.ui.setPointerLockHint(false, false);
        this.ui.showHudAndOverlay('pause');
    }

    resumeGame() {
        if (this.state !== 'PAUSED') return;
        this.state = 'PLAYING';
        this.audio.setIntensity('ACTIVE');
        this.ui.showScreen('hud');
        this.touchControls.updateVisibility(true);
        this.ui.setPointerLockHint(
            document.pointerLockElement === this.canvas,
            true,
            this.mouseControlsEnabled,
            this.touchControls.isActive()
        );
    }

    returnToMainMenu() {
        this.tutorialActive = false;
        this.tutorialReturnLevel = null;
        this.ui.updateTutorialCard(null);
        this.ui.miniBubble?.hide();
        this.ui.voiceCaptionTimer = 0;
        this.offlineGhostRace = null;
        this.cameraController.focusRightFrac = 0.5;
        if (this.multiplayer.room) {
            this.multiplayer.leaveRoom();
        }
        this.remotePlayers.clear();
        this.ui.showMultiplayerCountdown(null);
        this.state = 'MENU';
        this.audio.setIntensity('MENU');
        this._clearInputs();
        this.exitPointerLock();
        this.touchControls.updateVisibility(false);
        this.ui.setPointerLockHint(false, false);
        this._loadPreviewScene();
        this._refreshAccountSummaries();
        this.ui.showScreen('mainMenu');
    }

    _tryActivateSwitch() {
        const nearest = this.levelManager.getNearestSwitch(this.player.getCenter());
        if (nearest && nearest.trigger()) {
            this.applyGravityShift(nearest.directionId, nearest.position);
            return;
        }
        const cycle = ['DOWN', 'UP', 'LEFT', 'RIGHT', 'FORWARD', 'BACKWARD'];
        const idx = cycle.indexOf(this.player.gravity.directionId);
        const nextDir = cycle[(idx + 1) % cycle.length];
        this.triggerManualGravity(nextDir);
    }

    triggerManualGravity(directionId) {
        if (!GRAVITY_DIRECTIONS[directionId] || this.manualShiftCooldown > 0) return false;
        this.manualShiftCooldown = 0.06;
        const resolved = resolveRelativeGravity(this.player.gravity.directionId, directionId);
        return this.applyGravityShift(resolved, this.player.getCenter());
    }

    applyGravityShift(directionId, effectPos = null) {
        const flipAxis = this.cameraController.getMovementBasis().forward;
        const changed = this.player.setGravityDirection(directionId, flipAxis);
        this.levelManager.setCubeGravity(directionId);

        if (changed) {
            const meta = GRAVITY_DIRECTIONS[directionId];
            this.touchControls?.setActiveGravity(directionId);
            this.audio.playGravitySwitch(directionId);
            this.audio.dialogue.noteGravityShift(directionId);
            const origin = effectPos || this.player.getCenter();
            this.particles.emitGravityShift(origin, meta.up, meta.color);
            this.cameraController.addGravityPulse(1.0);
            if (this.tutorialActive) {
                this.tutorialFlipped = true;
                this._advanceTutorialIfAction('GRAVITY');
            }
            if (!this.tutorialActive && this.levelManager.currentIndex === 0 && !this.tutorialHintShown && directionId !== 'DOWN') {
                this.tutorialHintShown = true;
                this.ui.showBanner(`GRAVITY → ${meta.label}  •  Press 1 ↓ anytime to reset!`, meta.cssColor, 2.2);
            } else {
                this.ui.showBanner(`GRAVITY → ${meta.label} (${meta.blockName})`, meta.cssColor, 1.35);
            }
        }
        return changed;
    }

    _handlePowerUpCollected(pu) {
        if (!pu) return;
        this.player.applyPowerUp(pu.type);
        this.audio.playCheckpoint();
        this.audio.voice.playCollectItem(pu.type);
        this.audio.dialogue.onSecretDiscovery();
        this.particles.emitBurst(pu.position, pu.meta.color, 26, 7.0, 0.16, 0.6);
        this.particles.emitRing(pu.position, this.player.gravity.getTargetUp(), pu.meta.color, 3.6, 0.45);
        this.ui.showBanner(`${pu.meta.label} — ${pu.meta.desc}`, pu.meta.cssColor, 1.8);
    }

    triggerDeath(reason = 'OUT OF BOUNDS') {
        if (this.state !== 'PLAYING') return;
        const absorbed = this.player.tryAbsorbHazardHit(reason);
        if (absorbed) {
            if (absorbed === 'SHIELD' || absorbed === 'TITAN_GUARD') {
                const label = absorbed === 'SHIELD' ? 'SHIELD ABSORBED HAZARD!' : 'TITAN GUARD DEFLECTED HAZARD!';
                const pColor = absorbed === 'SHIELD' ? 0x38bdf8 : 0xfbbf24;
                this.audio.playBounce();
                this.player.triggerDamageAnim?.(absorbed);
                this.cameraController.addShake(0.24);
                this.audio.voice.playTakingDamage(absorbed);
                this.audio.dialogue.onUnexpectedSurvival();
                this.particles.emitSuitPulse(this.player.getCenter(), pColor, 2.3);
                this.particles.emitBurst(this.player.getCenter(), pColor, 22, 7.0, 0.16, 0.55);
                this.ui.showBanner(label, absorbed === 'SHIELD' ? '#38bdf8' : '#fbbf24', 1.4);
            }
            return;
        }
        const isFiniteMp = this.levelManager.isMultiplayer && !this.levelManager.isEndless;
        this.state = 'DEAD';
        this.deaths += 1;
        this.deathTimer = isFiniteMp ? 1.5 : 0.72;
        this.lastDeathReason = reason;
        this._clearInputs();

        if (this.levelManager.isMultiplayer && !this.offlineGhostRace) {
            this.multiplayer.sendPlayerDied(reason);
        }

        this.audio.playDeath();
        this.player.triggerDamageAnim?.('DAMAGE');
        this.cameraController.addShake(0.42);
        this.particles.emitSuitPulse(this.player.getCenter(), 0xf87171, 2.4);
        const isFallDeath = /OUT OF|DRIFTED|LOST CONTACT|BOUND/i.test(reason);
        if (isFallDeath) this.audio.playFallingSfx();
        this.audio.voice.playTakingDamage(reason);
        this.audio.dialogue.onDeath(reason);
        this.ui.triggerDeathFlash();
        const suffix = this.levelManager.isEndless
            ? 'RUN ENDED'
            : (isFiniteMp ? 'RESPAWNING IN 1.5s...' : 'RESPAWNING');
        this.ui.showBanner(`${reason} — ${suffix}`, '#f87171', isFiniteMp ? 1.5 : 1.2);
        this.particles.emitBurst(this.player.getCenter(), 0xf87171, 28, 7.0, 0.16, 0.65);
    }

    _endEndlessRun() {
        if (this.offlineGhostRace) {
            this._finishOfflineGhostRace(false, 'PLAYER_ELIMINATED');
            return;
        }
        this.state = 'COMPLETE';
        this._clearInputs();
        this.exitPointerLock();
        this.touchControls.updateVisibility(false);
        this.ui.setPointerLockHint(false, false);

        let isNewBest = false;
        if (this.endlessDistance > this.endlessBestDistance) {
            this.endlessBestDistance = this.endlessDistance;
            this._saveSetting('gs_endless_best', this.endlessBestDistance);
            isNewBest = true;
        }
        if (isNewBest && this.endlessDistance >= 20) {
            this.audio.playHighScoreSfx();
            this.audio.voice.playVictory('HIGH_SCORE');
            this.audio.dialogue.onHighScore();
        } else {
            this.audio.playGameOverSfx();
            this.audio.voice.playGameOver('INFINITY');
        }
        this._refreshAccountSummaries();
        this.account.saveRecord({
            mode: 'INFINITY',
            levelKey: 'endless',
            score: this.endlessDistance,
            coins: this.endlessCoins,
        });

        this.ui.showEndlessGameOver({
            reason: this.lastDeathReason,
            distance: this.endlessDistance,
            bestDistance: this.endlessBestDistance,
            coins: this.endlessCoins,
            time: this.levelElapsed,
        });
    }

    _respawnAtCheckpoint() {
        this.levelManager.resetDynamicObjects();
        const useSafeSpot = this.levelManager.isMultiplayer && !this.levelManager.isEndless && this.lastSafePos;
        const targetPos = useSafeSpot ? this.lastSafePos : this.checkpointManager.respawnPosition;
        const targetGrav = useSafeSpot ? (this.lastSafeGravity || this.checkpointManager.respawnGravity) : this.checkpointManager.respawnGravity;
        this.levelManager.syncRouteToPosition(targetPos);
        this.player.spawn(
            targetPos,
            targetGrav,
            this.levelManager.getNextRouteTarget()
        );
        this.touchControls?.setActiveGravity(targetGrav);
        this.cameraController.reset(this.player, true);
        if (this.levelManager.isMultiplayer && !this.levelManager.isEndless && !this.offlineGhostRace) {
            if (!this._mpQuat) this._mpQuat = new THREE.Quaternion();
            this.player.visualRoot.getWorldQuaternion(this._mpQuat);
            this.multiplayer.sendPlayerState({
                pos: this.player.position,
                quat: this._mpQuat,
                gravity: targetGrav,
                respawn: true,
            });
        }
        this.state = 'PLAYING';
        this.audio.setIntensity('ACTIVE');
        this.audio.playRespawnSfx();
    }

    _completeLevel() {
        if (this.state !== 'PLAYING') return;
        if (this.levelManager.isTutorial) {
            this.audio.playLevelComplete();
            this._finishTutorial(false);
            return;
        }
        this.state = 'COMPLETE';
        this._clearInputs();
        this.exitPointerLock();
        this.touchControls.updateVisibility(false);
        this.ui.setPointerLockHint(false, false);

        this.audio.playLevelComplete();
        this.audio.setIntensity('VICTORY');
        this.player.triggerVictoryAnim?.();
        const pos = this.player.getCenter();
        this.particles.emitSuitPulse(pos, 0x4ade80, 3.4);
        this.particles.emitBurst(pos, 0x4ade80, 32, 8.5, 0.18, 0.85);
        this.particles.emitRing(pos, this.player.gravity.getTargetUp(), 0x38bdf8, 5.2, 0.6);

        const level = this.levelManager.currentLevel;
        const collectedCount = this.levelManager.coinController.collectedCount;
        if (this.levelManager.isPuzzle) {
            const hadPrevPuzzle = Boolean(this.puzzleProgress[level.id]);
            const hasNextPuzzle = this.levelManager.puzzleIndex < this.levelManager.getPuzzleArenaCount() - 1;
            this._savePuzzleRecord(level.id, this.levelElapsed, collectedCount);
            if (!hadPrevPuzzle && hasNextPuzzle) {
                this.audio.voice.playUnlockLevel('PUZZLE');
            } else {
                this.audio.voice.playVictory(this.deaths === 0 ? 'FLAWLESS' : 'PUZZLE');
            }
            this.ui.showLevelComplete({
                level,
                time: this.levelElapsed,
                deaths: this.deaths,
                coinText: this.levelManager.coinController.getStatusText(),
                hasNextLevel: hasNextPuzzle,
            });
            return;
        }
        const hadPrev = Boolean(this.progress[level.id]);
        const hasNextLevel = this.levelManager.currentIndex < this.levelManager.getLevelCount() - 1;
        const isNewBest = this._saveLevelRecord(level.id, this.levelElapsed, collectedCount);
        if (!hasNextLevel) {
            this.audio.voice.playVictory('CAMPAIGN_FINAL');
        } else if (!hadPrev) {
            this.audio.voice.playUnlockLevel('LEVEL');
        } else if (this.deaths === 0) {
            this.audio.voice.playVictory('FLAWLESS');
        } else if (isNewBest) {
            this.audio.voice.playVictory('HIGH_SCORE');
        } else {
            this.audio.voice.playVictory('CLEAR');
        }
        if (hadPrev && isNewBest) {
            this.audio.dialogue.onHighScore();
        } else {
            this.audio.dialogue.onLevelComplete(this.deaths);
        }

        this.ui.showLevelComplete({
            level,
            time: this.levelElapsed,
            deaths: this.deaths,
            coinText: this.levelManager.coinController.getStatusText(),
            hasNextLevel,
        });
    }

    _loop(now) {
        if (this._stopped || this._suspended || document.hidden) {
            this._rafId = null;
            return;
        }
        this._rafId = requestAnimationFrame((t) => this._loop(t));

        const rawDt = (now - this.lastFrameTime) / 1000;
        this.lastFrameTime = now;
        const dt = Math.min(0.05, Math.max(0, rawDt));
        this.totalElapsed += dt;

        this.ui.updateTimers(dt);
        this.particles.update(dt);
        this._updateAdaptiveQuality(rawDt);

        if (window) {
            window.__gsPerf = {
                qualityMode: this.qualityMode,
                effectiveQuality: this.effectiveQuality,
                avgFrameMs: Math.round(this._lastAvgFrameMs * 10) / 10,
                fps: this._lastAvgFrameMs > 0 ? Math.round(1000 / this._lastAvgFrameMs) : 60,
                activeParticles: this.particles.getActiveCount(),
                drawCalls: this.renderer.info.render.calls,
                triangles: this.renderer.info.render.triangles,
                geometries: this.renderer.info.memory.geometries,
                textures: this.renderer.info.memory.textures,
                programs: this.renderer.info.programs ? this.renderer.info.programs.length : 0,
                dpr: this.renderer.getPixelRatio(),
                tutorialActive: this.tutorialActive,
            };
        }

        if (this.state === 'MENU' || this.state === 'CUSTOMIZE' || this.state === 'MP_LOBBY') {
            this.levelManager.update(dt, this.totalElapsed, 'DOWN');
            this.environment.update(dt, this.totalElapsed, null);
            if (this.state === 'CUSTOMIZE') {
                const isLandscape = window.innerWidth > window.innerHeight;
                this.cameraController.focusRightFrac = isLandscape ? (window.innerWidth <= 960 ? 0.23 : 0.27) : 0.5;
                this.cameraController.smoothedPivot.copy(this.player.position);
                this.cameraController.smoothedPivot.y += 1.0;
                this.cameraController.yaw += dt * 0.26;
                this.player.syncVisuals?.(dt, false, false, null);
            } else {
                this.cameraController.focusRightFrac = 0.5;
                this.cameraController.yaw += dt * 0.12;
                this.player.syncVisuals?.(dt, false, false, null);
            }
            this.cameraController.applyCameraTransform(this.levelManager.platformController.platforms, dt);
            this.postProcessor.render();
            return;
        }

        if (this.state === 'RACE_COUNTDOWN') {
            if (this.offlineGhostRace) {
                const race = this.offlineGhostRace;
                race.countdownTimer -= dt;
                const sec = Math.max(0, Math.ceil(race.countdownTimer));
                if (sec < race.lastTick) {
                    race.lastTick = sec;
                    if (sec > 0) {
                        this.audio.playCountdownTick(false);
                        this.ui.showMultiplayerCountdown(sec);
                    } else {
                        this.audio.playCountdownTick(true);
                        this.ui.showMultiplayerCountdown('GO!');
                        this.state = 'PLAYING';
                        this.audio.setIntensity('ACTIVE');
                        setTimeout(() => this.ui.showMultiplayerCountdown(null), 650);
                    }
                }
            }
            this.levelManager.update(dt, this.totalElapsed, 'DOWN');
            this.remotePlayers.update(dt);
            this.cameraController.update(
                dt,
                this.player,
                this.levelManager.getCollidableSolids(),
                this.levelManager.getNextRouteTarget()
            );
            this.environment.update(dt, this.totalElapsed, this.player.position);
            this.postProcessor.render();
            return;
        }

        if (this.state === 'PLAYING' || this.state === 'PAUSED') {
            this.gamepad?.poll(dt);
        }

        if (this.state === 'PLAYING') {
            this.levelElapsed += dt;
            if (this.manualShiftCooldown > 0) this.manualShiftCooldown = Math.max(0, this.manualShiftCooldown - dt);
            this.accumulator += dt;

            while (this.accumulator >= this.fixedDt) {
                const pCenterPre = this.player.getCenter(this._pCenterTmp);
                this.levelManager.update(
                    this.fixedDt,
                    this.totalElapsed,
                    this.player.gravity.directionId,
                    this.player.position,
                    pCenterPre,
                    (coin) => {
                        this.endlessCoins += 1;
                        this.audio.playCoin();
                        this.audio.voice.playCollectItem('COIN');
                        this.particles.emitBurst(coin.position, 0xfacc15, 22, 6.5, 0.14, 0.55);
                        this.ui.showBanner(`COIN +1 (TOTAL: ${this.endlessCoins})`, '#facc15', 1.2);
                    },
                    this.player,
                    (pu) => this._handlePowerUpCollected(pu)
                );
                const camBasis = this.cameraController.getMovementBasis();
                const guideTarget = this.levelManager.updateRoute(this.player.position);
                const activeZone = this.levelManager.getActiveZone(pCenterPre);
                const solids = this.levelManager.getCollidableSolids();
                const touchMove = this.touchControls.getMovementState();
                const phoneMove = this.phoneController.getMovementState();
                const gpMove = this.gamepad ? this.gamepad.getMovementState() : { analogX: 0, analogY: 0, sprint: false };
                const combinedInput = {
                    forward: this.input.forward,
                    backward: this.input.backward,
                    left: this.input.left,
                    right: this.input.right,
                    sprint: this.input.sprint || touchMove.sprint || phoneMove.sprint || gpMove.sprint,
                    analogX: Math.max(-1, Math.min(1, (touchMove.analogX || 0) + (phoneMove.analogX || 0) + (gpMove.analogX || 0))),
                    analogY: Math.max(-1, Math.min(1, (touchMove.analogY || 0) + (phoneMove.analogY || 0) + (gpMove.analogY || 0))),
                };

                if (combinedInput.forward || combinedInput.backward || combinedInput.left || combinedInput.right || Math.abs(combinedInput.analogX) > 0.15 || Math.abs(combinedInput.analogY) > 0.15) {
                    this.audio.dialogue.notePlayerAction();
                    if (this.tutorialActive && !this.tutorialMoved) {
                        this.tutorialMoved = true;
                        this._advanceTutorialIfAction('MOVE');
                    }
                }

                this.player.stepPhysics(
                    this.fixedDt,
                    combinedInput,
                    camBasis,
                    solids,
                    this.levelManager.cubes,
                    guideTarget,
                    activeZone
                );

                this.levelManager.checkObstacleCollisions(this.player, this.fixedDt);
                if (this.state !== 'PLAYING') break;

                if (this.levelManager.isEndless) {
                    const dist = Math.max(0, Math.floor(1.5 - this.player.position.z));
                    if (dist > this.endlessDistance) this.endlessDistance = dist;
                    this.levelManager.updateEndlessSafeAnchor(
                        this.player.position,
                        this.player.isGrounded,
                        this.fixedDt,
                        this.player.gravity.directionId
                    );
                } else if (this.levelManager.isMultiplayer && this.player.isGrounded) {
                    if (!this.lastSafePos) this.lastSafePos = this.player.position.clone();
                    else this.lastSafePos.copy(this.player.position);
                    this.lastSafeGravity = this.player.gravity.directionId;
                }

                if (this.tutorialActive) {
                    const pz = this.player.position.z;
                    if (pz < -128) this._setTutorialStepAtLeast('GOAL');
                    else if (pz < -89.5) this._setTutorialStepAtLeast('OBSTACLES');
                    else if (pz < -50.5) this._setTutorialStepAtLeast('PLATFORMS');
                    else if (activeZone || pz < -31) this._setTutorialStepAtLeast('ZONES');
                    else if (pz < -28.2) this._setTutorialStepAtLeast('CAMERA');
                    else if (pz < -15) this._setTutorialStepAtLeast('GRAVITY');
                }

                // Boundary check — never fall or drift forward endlessly
                if (!this.levelManager.isInsideBounds(this.player.position)) {
                    this.triggerDeath(this.levelManager.endlessDriftOut || 'OUT OF PLAYABLE SPACE');
                    break;
                }

                this.accumulator -= this.fixedDt;
            }

            if (this.state === 'PLAYING') {
                // Visual-only jetpack ember trail while jump boost animation plays
                if (this.player.jumpBoostAnim > 0.15 && Math.random() < 0.4) {
                    const noz = this.player.getJetpackWorldPos();
                    this._fxVel.copy(this.player.gravity.getTargetUp(this._fxUp)).multiplyScalar(-3.2);
                    this.particles.emitBurst(noz, this.player.aeroTimer > 0 ? 0x4ade80 : 0x38bdf8, 2, 1.4, 0.08, 0.22, this._fxVel);
                }
                const curSpeed = this.player.velocity.length();
                this.cameraController.setSpeedRatio?.(Math.max(0, Math.min(1.35, (curSpeed - 4.0) / 10.0)));
                this._trailTimer -= dt;
                const activeZoneNow = this.levelManager.getActiveZone(this.player.getCenter(this._pCenterTmp));
                const fastTrail = curSpeed > 10.2 || activeZoneNow?.type === 'FAST' || this.player.aeroTimer > 0 || (this.player.customization?.characterId === 'SPRINTER' && curSpeed > 8.6);
                if (fastTrail && this._trailTimer <= 0) {
                    this._trailTimer = activeZoneNow?.type === 'FAST' ? 0.045 : 0.075;
                    const trailColor = activeZoneNow?.type === 'FAST'
                        ? 0xfb923c
                        : (this.player.aeroTimer > 0 ? 0x4ade80 : (this.player.customization?.characterId === 'ACROBAT' ? 0xc084fc : 0x38bdf8));
                    this.particles.emitDirectionalTrail(
                        this.player.getJetpackWorldPos(),
                        this.player.velocity,
                        trailColor,
                        activeZoneNow?.type === 'FAST' ? 1.8 : 1.25,
                        0.085,
                        0.22
                    );
                }
                const pCenter = this.player.getCenter(this._pCenterTmp);
                const attractRadius = this.player.magnetTimer > 0 ? 11.5 : 0;
                if (!this.levelManager.isEndless) {
                    this.levelManager.coinController.update(dt, this.totalElapsed, pCenter, (coin) => {
                        this.audio.playCoin();
                        this.particles.emitBurst(coin.position, 0xfacc15, 22, 6.5, 0.14, 0.55);
                        this.particles.emitRing(coin.position, this.player.gravity.getTargetUp(), 0xfde047, 3.0, 0.4);
                        const allDone = this.levelManager.coinController.areAllCollected();
                        if (allDone) {
                            this.audio.voice.playUnlockLevel('PORTAL');
                            this.audio.dialogue.onPerfectMove();
                        } else {
                            this.audio.voice.playCollectItem('COIN');
                            this.audio.dialogue.onSecretDiscovery();
                        }
                        this.ui.showBanner(
                            allDone
                                ? 'ALL COINS COLLECTED — PORTAL UNLOCKED!'
                                : `COIN COLLECTED (${this.levelManager.coinController.getStatusText()})`,
                            allDone ? '#4ade80' : '#facc15',
                            1.6
                        );
                    }, attractRadius, (coinPos, targetPos) => {
                        this.particles.emitMagnetArc(coinPos, targetPos, 0xfacc15);
                    });

                    const portalUnlocked = this.levelManager.isTutorial || this.levelManager.isPuzzle || this.levelManager.isMultiplayer
                        ? true
                        : this.levelManager.coinController.areAllCollected();
                    this.checkpointManager.update(
                        dt,
                        this.totalElapsed,
                        pCenter,
                        (cp) => {
                            this.audio.playCheckpoint();
                            this.audio.dialogue.onSectionComplete();
                            this.particles.emitBurst(cp.pos, 0x2dd4bf, 20, 5.5, 0.14, 0.55);
                            this.ui.showBanner('CHECKPOINT REACHED', '#2dd4bf', 1.3);
                        },
                        () => {
                            if (this.offlineGhostRace) {
                                this._finishOfflineGhostRace(true, 'YOU_FINISHED_FIRST');
                            } else if (this.levelManager.isMultiplayer) {
                                // Authoritative server determines winner after validating checkpoint gates + finish
                                if (!this._mpQuat) this._mpQuat = new THREE.Quaternion();
                                this.player.visualRoot.getWorldQuaternion(this._mpQuat);
                                this.multiplayer.sendPlayerState({
                                    pos: this.player.position,
                                    quat: this._mpQuat,
                                    gravity: this.player.gravity.directionId,
                                });
                            } else {
                                this._completeLevel();
                            }
                        },
                        portalUnlocked,
                        () => {
                            this.audio.playPortalLocked();
                            this.ui.showBanner(
                                `COLLECT ALL COINS FIRST (${this.levelManager.coinController.getStatusText()})`,
                                '#f59e0b',
                                1.8
                            );
                        }
                    );
                }

                if (this.levelManager.isPuzzle) {
                    this.ui.updatePuzzleHUD(this.levelManager.puzzleStatus);
                    this.audio.setIntensity(this.levelManager.puzzleStatus?.isWarning ? 'DANGER' : 'ACTIVE');
                } else {
                    this.ui.updatePuzzleHUD(null);
                    const anyChasing = Boolean(this.levelManager.botController?.bots?.some((b) => b.chasing));
                    this.audio.dialogue.updateBotThreat(anyChasing);
                }
                this.audio.dialogue.updateIdle(this.state === 'PLAYING', false);

                if (this.offlineGhostRace) {
                    const race = this.offlineGhostRace;
                    if (!race.isFinite) {
                        race.botPos.z -= race.botSpeed * dt;
                        race.botPos.x = 1.6 * Math.sin(this.totalElapsed * 1.1);
                        race.botDistance = Math.max(0, Math.round((race.startPos.z - race.botPos.z) * 10) / 10);
                        race.playerDistance = Math.max(0, Math.round((race.startPos.z - this.player.position.z) * 10) / 10);
                    } else if (race.routePts.length > 0 && !race.botFinished) {
                        const target = race.routePts[race.botIdx];
                        const toT = target.clone().sub(race.botPos);
                        const d = toT.length();
                        const step = race.botSpeed * dt;
                        if (d <= step + 0.15) {
                            race.botPos.copy(target);
                            if (race.botIdx < race.routePts.length - 1) {
                                race.botIdx += 1;
                            } else {
                                race.botFinished = true;
                                race.botFinishTimeMs = Math.max(100, Math.round(this.levelElapsed * 1000));
                                race.botProgress = 100;
                                this._finishOfflineGhostRace(false, 'GHOST_BOT_FINISHED_FIRST');
                            }
                        } else if (d > 0.001) {
                            race.botPos.addScaledVector(toT.divideScalar(d), step);
                        }
                        if (this.offlineGhostRace && !race.botFinished) {
                            race.botProgress = Math.min(99, Math.round(((race.botIdx + 0.4) / race.routePts.length) * 100));
                            const totalZ = Math.max(10, race.startPos.z - race.routePts[race.routePts.length - 1].z);
                            race.playerProgress = Math.max(0, Math.min(99, Math.round(((race.startPos.z - this.player.position.z) / totalZ) * 100)));
                        }
                    }
                    if (this.offlineGhostRace) {
                        this._syncOfflineGhostHud();
                        this.remotePlayers.update(dt);
                    }
                } else if (this.levelManager.isMultiplayer) {
                    this.remotePlayers.update(dt);
                    if (!this._mpQuat) this._mpQuat = new THREE.Quaternion();
                    this.player.visualRoot.getWorldQuaternion(this._mpQuat);
                    this.multiplayer.sendPlayerState({
                        pos: this.player.position,
                        quat: this._mpQuat,
                        gravity: this.player.gravity.directionId,
                    });
                }

                const nearestSwitch = this.levelManager.getNearestSwitch(pCenter);
                this.ui.setInteractPrompt(nearestSwitch);
                this.touchControls.setShiftAvailable(
                    Boolean(nearestSwitch),
                    nearestSwitch ? nearestSwitch.meta.cssColor : '#34d399'
                );

                if (this.player.isGrounded && this.levelManager.bounds && !this.levelManager.isEndless) {
                    const b = this.levelManager.bounds;
                    const p = this.player.position;
                    const nearEdge = (p.y - b.min.y < 4.0) || (p.x - b.min.x < 3.0) || (b.max.x - p.x < 3.0);
                    if (nearEdge && !this.player.wasGrounded) {
                        this.audio.dialogue.onNearMiss();
                    }
                }
                const currentZone = this.levelManager.getActiveZone(pCenter);
                const curZoneType = currentZone ? currentZone.type : null;
                if (curZoneType && curZoneType !== this.lastZoneType) {
                    this.audio.playZoneEnter(curZoneType);
                    if (curZoneType === 'FAST') {
                        this.audio.voice.speakEvent('JUMP_MOVE', 1, { preferredIds: ['VS_JMP_06', 'VS_JMP_03'], queueIfLocked: false });
                    }
                }
                this.lastZoneType = curZoneType;

                this.ui.updateHUD({
                    gravityId: this.player.gravity.directionId,
                    elapsed: this.levelElapsed,
                    coinText: this.levelManager.isEndless
                        ? String(this.endlessCoins)
                        : this.levelManager.coinController.getStatusText(),
                    checkpointText: this.levelManager.isEndless
                        ? `${this.endlessDistance} m`
                        : this.checkpointManager.getCheckpointStatus(),
                    deaths: this.levelManager.isEndless ? '1 / 1' : this.deaths,
                    activeZone: currentZone,
                    powerUps: {
                        hasShield: this.player.hasShield,
                        aeroTimer: this.player.aeroTimer,
                        magnetTimer: this.player.magnetTimer,
                    },
                });
            }

            this.cameraController.update(
                dt,
                this.player,
                this.levelManager.getCollidableSolids(),
                this.levelManager.getNextRouteTarget()
            );
            this.environment.update(dt, this.totalElapsed, this.player.position);
        } else if (this.state === 'DEAD') {
            this.deathTimer -= dt;
            this.cameraController.update(
                dt,
                this.player,
                this.levelManager.getCollidableSolids(),
                this.levelManager.getNextRouteTarget()
            );
            this.environment.update(dt, this.totalElapsed, this.player.position);
            if (this.deathTimer <= 0) {
                if (this.levelManager.isEndless) {
                    this._endEndlessRun();
                } else {
                    this._respawnAtCheckpoint();
                }
            }
        } else {
            this.environment.update(dt * 0.25, this.totalElapsed, this.player.position);
        }

        this.postProcessor.render();
    }
}
