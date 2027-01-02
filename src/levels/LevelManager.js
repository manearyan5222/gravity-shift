import * as THREE from '../../vendor/three.module.min.js';
import { LEVELS } from './LevelData.js';
import { PUZZLE_ARENAS } from './PuzzleData.js';
import { MULTIPLAYER_COURSE } from './MultiplayerCourse.js';
import { TUTORIAL_LEVEL } from './TutorialLevel.js';
import { PlatformController } from '../world/PlatformController.js';
import { GravitySwitch } from '../world/GravitySwitch.js';
import { PhysicsCube } from '../world/PhysicsCube.js';
import { ZoneController } from '../world/SpecialZone.js';
import { ObstacleController } from '../world/ObstacleController.js';
import { CoinController } from '../world/CoinController.js';
import { PowerUpController } from '../world/PowerUpController.js';
import { BotController } from '../world/BotController.js';
import { EndlessGenerator } from './EndlessGenerator.js';
import { PuzzleManager } from './PuzzleManager.js';

/**
 * Loads, updates, resets, and cleans up levels, switches, physics cubes, and bounds.
 */
export class LevelManager {
    constructor(scene, callbacks = {}) {
        this.scene = scene;
        this.callbacks = callbacks;

        this.currentIndex = 0;
        this.currentLevel = null;

        this.platformController = new PlatformController(scene, callbacks);
        this.zoneController = new ZoneController(scene);
        this.obstacleController = new ObstacleController(scene, callbacks);
        this.coinController = new CoinController(scene, callbacks.materialLib || null);
        this.powerUpController = new PowerUpController(scene, callbacks.materialLib || null);
        this.botController = new BotController(scene, callbacks);
        this.endlessGenerator = new EndlessGenerator(scene, callbacks);
        this.puzzleManager = new PuzzleManager(
            scene,
            callbacks.onPuzzlePhaseShift || null,
            callbacks.onPuzzleWarningTick || null
        );
        this.isEndless = false;
        this.isPuzzle = false;
        this.isMultiplayer = false;
        this.isTutorial = false;
        this.puzzleIndex = 0;
        this.puzzleStatus = null;
        this.switches = [];
        this.cubes = [];
        this._tutorialLabels = [];
        this.bounds = null;
        this.routeTargets = [];
        this.routeIndex = 0;
    }

    getLevelCount() {
        return LEVELS.length;
    }

    getAllLevels() {
        return LEVELS;
    }

    getPuzzleArenaCount() {
        return PUZZLE_ARENAS.length;
    }

    getAllPuzzleArenas() {
        return PUZZLE_ARENAS;
    }

    _loadStaticConfig(config) {
        this.bounds = {
            min: new THREE.Vector3(...config.bounds.min),
            max: new THREE.Vector3(...config.bounds.max),
        };

        if (config.accentColor != null) {
            this.platformController.setAccentColor(config.accentColor);
        } else {
            this.platformController.setAccentColor(0x7dd3fc);
        }
        this.platformController.load(config.platforms || []);
        this.zoneController.load(config.zones || []);
        this.obstacleController.load(config.obstacles || []);
        this.coinController.load(config.coins || []);
        this.powerUpController.load(config.powerups || []);

        // Gravity shift cubes & physics cubes intentionally removed for clean manual 6-axis play
        this.switches = [];
        this.cubes = [];

        if (Array.isArray(config.labels) && config.labels.length > 0) {
            this._buildHoloLabels(config.labels);
        }

        this.routeTargets = (config.route || []).map((p) => new THREE.Vector3(...p));
        if (this.routeTargets.length === 0 && config.goal) {
            this.routeTargets.push(new THREE.Vector3(...config.goal.pos));
        }
        this.routeIndex = 0;

        // Spawn Hunter (hazard) & Helper (safety) bots ONLY on difficult levels, rarely and well-spaced
        if (Array.isArray(config.bots)) {
            this.botController.load(config.bots);
        } else {
            const autoBots = [];
            const isHardCampaign = !config.isPuzzle && !config.isMultiplayer && typeof config.id === 'number' && config.id >= 4;
            const isMidCampaign = !config.isPuzzle && !config.isMultiplayer && config.id === 3;
            const isHardPuzzle = Boolean(config.isPuzzle) && typeof config.num === 'number' && config.num >= 3;

            if (isHardCampaign && this.routeTargets.length >= 4) {
                const helpIdx = Math.floor(this.routeTargets.length * 0.25);
                const th = this.routeTargets[helpIdx];
                autoBots.push({
                    type: 'HELPER',
                    pos: [th.x + 1.8, th.y + 2.2, th.z],
                    followPlayer: false,
                    patrolRadius: 2.0,
                    zoneRadius: 3.1,
                });
            } else if (isHardPuzzle && config.spawn && config.goal) {
                const mx = (config.spawn[0] + config.goal.pos[0]) * 0.35;
                const my = Math.max(config.spawn[1], config.goal.pos[1]) + 2.0;
                const mz = config.spawn[2] + (config.goal.pos[2] - config.spawn[2]) * 0.35;
                autoBots.push({
                    type: 'HELPER',
                    pos: [mx + 1.8, my, mz],
                    followPlayer: false,
                    patrolRadius: 1.8,
                    zoneRadius: 3.0,
                });
            }

            if ((isMidCampaign || isHardCampaign) && this.routeTargets.length >= 5) {
                const huntIdx = Math.floor(this.routeTargets.length * 0.62);
                const t1 = this.routeTargets[huntIdx];
                autoBots.push({
                    type: 'HUNTER',
                    pos: [t1.x + 2.4, t1.y + 2.0, t1.z],
                    patrolRadius: 3.2,
                    detectRadius: 10.0,
                    zoneRadius: 1.6,
                    chaseSpeed: 3.0,
                });
            } else if (isHardPuzzle && config.spawn && config.goal) {
                const hx = (config.spawn[0] + config.goal.pos[0]) * 0.68;
                const hy = Math.max(config.spawn[1], config.goal.pos[1]) + 2.0;
                const hz = config.spawn[2] + (config.goal.pos[2] - config.spawn[2]) * 0.68;
                autoBots.push({
                    type: 'HUNTER',
                    pos: [hx + 2.2, hy, hz],
                    patrolRadius: 2.6,
                    detectRadius: 9.5,
                    zoneRadius: 1.55,
                    chaseSpeed: 2.7,
                });
            }
            this.botController.load(autoBots);
        }
    }

    loadLevel(index) {
        this.clear();
        this.isEndless = false;
        this.isTutorial = false;
        const safeIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
        this.currentIndex = safeIndex;
        const level = LEVELS[safeIndex];
        this.currentLevel = level;
        this._loadStaticConfig(level);
        return level;
    }

    loadTutorial() {
        this.clear();
        this.isEndless = false;
        this.isPuzzle = false;
        this.isMultiplayer = false;
        this.isTutorial = true;
        this.currentLevel = TUTORIAL_LEVEL;
        this._loadStaticConfig(TUTORIAL_LEVEL);
        return TUTORIAL_LEVEL;
    }

    loadPuzzleArena(index) {
        this.clear();
        this.isPuzzle = true;
        const safeIndex = Math.max(0, Math.min(PUZZLE_ARENAS.length - 1, index));
        this.puzzleIndex = safeIndex;
        const arena = PUZZLE_ARENAS[safeIndex];
        this.currentLevel = { ...arena, isPuzzle: true };
        this._loadStaticConfig(this.currentLevel);
        this.puzzleManager.load(arena, this.platformController.platforms);
        this.puzzleStatus = {
            phase: 0,
            nextPhase: 1 % (arena.phaseCount || 2),
            phaseCount: arena.phaseCount || 2,
            timeRemaining: arena.shiftInterval || 3.0,
            shiftInterval: arena.shiftInterval || 3.0,
            isWarning: false,
            warningRatio: 0,
        };
        return this.currentLevel;
    }

    loadMultiplayerCourse(slotIndex = 0, trackMode = 'SPEEDWAY', trackSeed = null) {
        const cleanMode = String(trackMode || 'SPEEDWAY').toUpperCase();
        if (cleanMode === 'INFINITY') {
            const level = this.loadEndless(trackSeed);
            this.isMultiplayer = true;
            this.isEndless = true;
            const slotXs = [-2.4, -0.8, 0.8, 2.4];
            const sx = slotXs[slotIndex % slotXs.length];
            const course = {
                ...level,
                id: 'infinity_duel',
                name: 'Infinity Duel',
                subtitle: 'Same seeded track • 1 life • Pass through rival reflection • Furthest distance wins!',
                hint: 'INFINITY DUEL • Ghost Rival is Pass-Through • Keys 1–6 Gravity Shift',
                spawn: [sx, 0.7, 1.5],
                isEndless: true,
                isMultiplayer: true,
                trackMode: 'INFINITY',
                trackSeed,
            };
            this.currentLevel = course;
            return course;
        }

        if (cleanMode === 'BASIC') {
            this.clear();
            this.isMultiplayer = true;
            const base = LEVELS[0];
            const slotXs = [-2.4, -0.8, 0.8, 2.4];
            const sx = slotXs[slotIndex % slotXs.length];
            const course = {
                ...base,
                id: 'basic_level_1',
                name: 'Basic Sector 1 (Race)',
                subtitle: 'Same Level 1 track • Pass through rival reflection • Die = respawn at safe spot!',
                hint: 'BASIC DUEL • Ghost Rivals are Pass-Through • Reach Finish Portal First!',
                spawn: [sx, 0.7, 1.5],
                coins: [],
                isMultiplayer: true,
                trackMode: 'BASIC',
            };
            this.currentLevel = course;
            this._loadStaticConfig(course);
            return course;
        }

        this.clear();
        this.isMultiplayer = true;
        const slot = MULTIPLAYER_COURSE.spawnSlots[slotIndex % MULTIPLAYER_COURSE.spawnSlots.length];
        const course = {
            ...MULTIPLAYER_COURSE,
            spawn: slot,
            isMultiplayer: true,
            trackMode: 'SPEEDWAY',
        };
        this.currentLevel = course;
        this._loadStaticConfig(course);
        return course;
    }

    loadEndless(seed = null) {
        this.clear();
        this.isEndless = true;
        this.endlessGenerator.reset(seed);

        const level = {
            id: '∞',
            name: 'Infinity Run',
            subtitle: '1 Life • Manual Gravity Shifts across joined sections • Grab power-ups & climb far.',
            hint: '1 LIFE ONLY • Keys 1–6 or HUD Arrows: Manual Gravity Shift • Collect Coins & Power-Ups',
            spawn: [0, 0.7, 1.5],
            initialGravity: 'DOWN',
            isEndless: true,
        };
        this.currentLevel = level;
        this.bounds = {
            min: new THREE.Vector3(-18, -14, -46),
            max: new THREE.Vector3(18, 24, 18),
        };
        this.endlessSafePos = new THREE.Vector3(0, 0.7, 1.5);
        this.endlessAirTime = 0;
        this.endlessDriftOut = null;
        // Start Infinity Run clean — Hunter & Helper bots only appear rarely at harder depth
        this.botController.clear();
        return level;
    }

    getAllSwitches() {
        return this.isEndless ? this.endlessGenerator.getAllSwitches() : this.switches;
    }

    getAllPlatforms() {
        return this.isEndless ? this.endlessGenerator.getAllPlatforms() : this.platformController.platforms;
    }

    getEndlessDifficulty() {
        return this.isEndless ? this.endlessGenerator.getDifficulty() : 0;
    }

    syncRouteToPosition(pos) {
        if (this.routeTargets.length <= 1) {
            this.routeIndex = 0;
            return;
        }
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < this.routeTargets.length; i++) {
            const d = pos.distanceTo(this.routeTargets[i]);
            if (d < bestDist) {
                bestDist = d;
                bestIdx = i;
            }
        }
        // Point to the node right after the closest node if already very close to it
        if (bestDist < 3.5 && bestIdx < this.routeTargets.length - 1) {
            bestIdx += 1;
        }
        this.routeIndex = bestIdx;
    }

    updateRoute(playerPos) {
        if (this.isEndless) {
            return this.endlessGenerator.updateRoute(playerPos);
        }
        if (this.routeTargets.length === 0) return null;
        while (this.routeIndex < this.routeTargets.length - 1) {
            const curr = this.routeTargets[this.routeIndex];
            const next = this.routeTargets[this.routeIndex + 1];
            const distCurr = playerPos.distanceTo(curr);
            const seg = next.clone().sub(curr);
            const pastCurrent = playerPos.clone().sub(curr).dot(seg) > 0;
            if (distCurr < 3.4 || (pastCurrent && distCurr < 5.0)) {
                this.routeIndex += 1;
            } else {
                break;
            }
        }
        return this.routeTargets[this.routeIndex];
    }

    getNextRouteTarget() {
        if (this.isEndless) {
            return this.endlessGenerator.getNextRouteTarget();
        }
        if (this.routeTargets.length === 0) return null;
        return this.routeTargets[Math.min(this.routeIndex, this.routeTargets.length - 1)];
    }

    resetDynamicObjects() {
        this.platformController.resetAll();
        this.obstacleController.resetAll();
        this.powerUpController.resetAll();
        this.botController.resetAll();
        for (const cube of this.cubes) {
            cube.reset();
        }
    }

    setCubeGravity(directionId) {
        for (const cube of this.cubes) {
            cube.setGravityDirection(directionId);
        }
    }

    updateEndlessSafeAnchor(playerPos, isGrounded, dt = 0, gravityId = 'DOWN') {
        if (!this.isEndless) return;
        if (!this.endlessSafePos) this.endlessSafePos = playerPos.clone();
        if (isGrounded) {
            this.endlessSafePos.copy(playerPos);
            this.endlessAirTime = 0;
            // Only expand Z bounds when grounded on a real platform — never chase an airborne player!
            this.bounds.min.z = Math.min(this.bounds.min.z, playerPos.z - 42);
            this.bounds.max.z = Math.max(this.bounds.min.z + 64, playerPos.z + 18);
        } else {
            this.endlessAirTime += dt;
            // Check forward/backward drift even if player stays within X/Y
            const dzForward = this.endlessSafePos.z - playerPos.z; // positive = moved forward (-Z)
            const dzBack = playerPos.z - this.endlessSafePos.z;    // positive = moved backward (+Z)
            if (gravityId === 'FORWARD' && (dzForward > 22 || this.endlessAirTime > 2.2)) {
                this.endlessDriftOut = 'DRIFTED FORWARD OFF COURSE';
            } else if (gravityId === 'BACKWARD' && (dzBack > 18 || this.endlessAirTime > 2.0)) {
                this.endlessDriftOut = 'DRIFTED BACKWARD OFF COURSE';
            } else if (this.endlessAirTime > 3.6) {
                this.endlessDriftOut = 'LOST CONTACT WITH TRACK';
            } else {
                this.endlessDriftOut = null;
            }
        }
    }

    isInsideBounds(pos) {
        if (!this.bounds) return true;
        if (this.isEndless) {
            if (this.endlessDriftOut) return false;
            const sx = this.endlessSafePos ? this.endlessSafePos.x : 0;
            if (Math.abs(pos.x - sx) > 16) return false;
            if (pos.y < -12 || pos.y > 22) return false;
        }
        return (
            pos.x >= this.bounds.min.x &&
            pos.x <= this.bounds.max.x &&
            pos.y >= this.bounds.min.y &&
            pos.y <= this.bounds.max.y &&
            pos.z >= this.bounds.min.z &&
            pos.z <= this.bounds.max.z
        );
    }

    getNearestSwitch(playerCenter) {
        if (this.isEndless) {
            return this.endlessGenerator.getNearestSwitch(playerCenter);
        }
        let best = null;
        let bestDist = Infinity;
        for (const sw of this.switches) {
            if (sw.canInteract(playerCenter)) {
                const d = sw.position.distanceTo(playerCenter);
                if (d < bestDist) {
                    bestDist = d;
                    best = sw;
                }
            }
        }
        return best;
    }

    getActiveZone(playerCenter) {
        if (this.isEndless) {
            return this.endlessGenerator.getActiveZone(playerCenter);
        }
        return this.zoneController.getActiveZone(playerCenter);
    }

    getCollidableSolids() {
        if (this.isEndless) {
            return this.endlessGenerator.getCollidableSolids();
        }
        const solids = this.obstacleController.getSolidObstacles();
        if (solids.length === 0) return this.platformController.platforms;
        if (!this._solidsBuf) this._solidsBuf = [];
        this._solidsBuf.length = 0;
        const plats = this.platformController.platforms;
        for (let i = 0; i < plats.length; i++) this._solidsBuf.push(plats[i]);
        for (let i = 0; i < solids.length; i++) this._solidsBuf.push(solids[i]);
        return this._solidsBuf;
    }

    checkObstacleCollisions(player, dt = 1 / 120) {
        if (this.isEndless) {
            this.endlessGenerator.checkObstacleCollisions(player);
            return;
        }
        this.obstacleController.checkCollisions(player, dt);
    }

    update(dt, elapsed, currentGravityId, playerPos = null, playerCenter = null, onEndlessCoin = null, playerObj = null, onPowerUp = null) {
        if (this.isEndless) {
            if (playerPos) {
                this.endlessGenerator.update(playerPos);
            }
            const attractRadius = playerObj && playerObj.magnetTimer > 0 ? 11.5 : 0;
            this.endlessGenerator.updateEntities(
                dt,
                elapsed,
                currentGravityId,
                playerCenter || new THREE.Vector3(),
                onEndlessCoin,
                onPowerUp,
                attractRadius,
                this.getNextRouteTarget()
            );
            this.botController.update(dt, elapsed, playerCenter, this.getNextRouteTarget());
            return;
        }
        if (this.isPuzzle) {
            this.puzzleStatus = this.puzzleManager.update(dt, elapsed, playerObj);
        }
        this.platformController.update(dt, elapsed);
        this.zoneController.update(dt, elapsed);
        this.obstacleController.update(dt);
        this.botController.update(dt, elapsed, playerCenter, this.getNextRouteTarget());
        if (playerCenter && onPowerUp) {
            this.powerUpController.update(dt, elapsed, playerCenter, onPowerUp);
        }
        for (const sw of this.switches) {
            sw.update(dt, elapsed, sw.directionId === currentGravityId);
        }
        const solids = this.getCollidableSolids();
        for (const cube of this.cubes) {
            cube.stepPhysics(dt, solids, this.bounds);
        }
    }

    clear() {
        this.platformController.clear();
        this.zoneController.clear();
        this.obstacleController.clear();
        this.coinController.clear();
        this.powerUpController.clear();
        this.botController.clear();
        this.endlessGenerator.clear();
        this.puzzleManager.clear();
        this.isEndless = false;
        this.isPuzzle = false;
        this.isMultiplayer = false;
        this.isTutorial = false;
        this.endlessDriftOut = null;
        this.endlessAirTime = 0;
        this.puzzleStatus = null;
        for (const sw of this.switches) sw.dispose();
        for (const cube of this.cubes) cube.dispose();
        for (const lbl of this._tutorialLabels) {
            this.scene.remove(lbl);
            if (lbl.material?.map) lbl.material.map.dispose();
            if (lbl.material) lbl.material.dispose();
        }
        this._tutorialLabels.length = 0;
        this.switches.length = 0;
        this.cubes.length = 0;
        this.bounds = null;
        this.routeTargets.length = 0;
        this.routeIndex = 0;
    }

    _buildHoloLabels(labels) {
        if (typeof document === 'undefined') return;
        for (const entry of labels) {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 128;
            const ctx = canvas.getContext('2d');
            if (!ctx) continue;
            const accent = entry.color || '#38bdf8';

            ctx.fillStyle = 'rgba(6, 13, 28, 0.88)';
            ctx.strokeStyle = accent;
            ctx.lineWidth = 6;
            const pad = 10;
            const r = 22;
            ctx.beginPath();
            ctx.moveTo(pad + r, pad);
            ctx.lineTo(512 - pad - r, pad);
            ctx.quadraticCurveTo(512 - pad, pad, 512 - pad, pad + r);
            ctx.lineTo(512 - pad, 128 - pad - r);
            ctx.quadraticCurveTo(512 - pad, 128 - pad, 512 - pad - r, 128 - pad);
            ctx.lineTo(pad + r, 128 - pad);
            ctx.quadraticCurveTo(pad, 128 - pad, pad, 128 - pad - r);
            ctx.lineTo(pad, pad + r);
            ctx.quadraticCurveTo(pad, pad, pad + r, pad);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = accent;
            ctx.font = '800 34px system-ui, -apple-system, Segoe UI, sans-serif';
            ctx.fillText(String(entry.title || ''), 256, entry.subtitle ? 48 : 64, 464);

            if (entry.subtitle) {
                ctx.fillStyle = '#e2e8f0';
                ctx.font = '600 22px system-ui, -apple-system, Segoe UI, sans-serif';
                ctx.fillText(String(entry.subtitle), 256, 86, 464);
            }

            const tex = new THREE.CanvasTexture(canvas);
            tex.colorSpace = THREE.SRGBColorSpace;
            const mat = new THREE.SpriteMaterial({
                map: tex,
                transparent: true,
                opacity: 0.94,
                depthWrite: false,
            });
            const sprite = new THREE.Sprite(mat);
            const [lx, ly, lz] = entry.pos || [0, 3.5, 0];
            sprite.position.set(lx, ly, lz);
            sprite.scale.set(2.55, 0.64, 1);
            this.scene.add(sprite);
            this._tutorialLabels.push(sprite);
        }
    }
}
