import * as THREE from '../../vendor/three.module.min.js';
import { Platform, PLATFORM_TYPES } from '../world/PlatformController.js';
import { GravitySwitch } from '../world/GravitySwitch.js';
import { SpecialZone, ZONE_TYPES } from '../world/SpecialZone.js';
import { Obstacle, OBSTACLE_TYPES } from '../world/ObstacleController.js';
import { Coin } from '../world/CoinController.js';
import { PowerUp } from '../world/PowerUpController.js';
import { BotEntity } from '../world/BotController.js';

function createSeededRandom(seed) {
    let a = (seed >>> 0) || 1;
    return function nextRand() {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Procedural endless level generator for Infinity Mode (1 life, scaling difficulty).
 * Supports optional deterministic seed so multiplayer Infinity Duel rivals share the exact same track.
 * Streams segments ahead along -Z and cleans up segments far behind the player.
 */
export class EndlessGenerator {
    constructor(scene, callbacks = {}) {
        this.scene = scene;
        this.callbacks = callbacks;

        this.segments = [];
        this.segmentIndex = 0;
        this.cursorZ = 0;
        this.cursorX = 0;
        this.cursorY = 0;
        this.currentGravity = 'DOWN';
        this.coinCounter = 0;
        this._rand = Math.random;

        this.routeTargets = [];
        this.routeIndex = 0;
    }

    reset(seed = null) {
        this.clear();
        this._rand = seed !== null && seed !== undefined ? createSeededRandom(Number(seed)) : Math.random;
        this.segmentIndex = 0;
        this.cursorZ = 0;
        this.cursorX = 0;
        this.cursorY = 0;
        this.currentGravity = 'DOWN';
        this.coinCounter = 0;
        this.routeTargets = [];
        this.routeIndex = 0;

        // Spawn safe starting sanctuary platform
        this._spawnStartSegment();
        // Pre-stream initial segments ahead
        this.update(new THREE.Vector3(0, 0.7, 1.5));
    }

    _spawnStartSegment() {
        const seg = this._createSegmentShell(-4);
        const startPlat = new Platform(
            this.scene,
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [8, 1.2, 8] },
            this.callbacks
        );
        seg.platforms.push(startPlat);
        this.segments.push(seg);
        this.cursorZ = -4;
        this.cursorX = 0;
        this.cursorY = 0;
    }

    _createSegmentShell(endZ) {
        return {
            index: this.segmentIndex++,
            endZ,
            platforms: [],
            switches: [],
            zones: [],
            obstacles: [],
            bots: [],
            coins: [],
            powerups: [],
        };
    }

    getDifficulty() {
        // Ramps smoothly from 0.0 -> 1.0 over ~28 segments, then continues subtle scaling
        return Math.min(1.35, this.segmentIndex / 28);
    }

    update(playerPos) {
        // Generate ahead up to 85m past player
        while (this.cursorZ > playerPos.z - 85) {
            this._generateNextSegment();
        }

        // Prune segments far behind player (+38m behind)
        while (this.segments.length > 0 && this.segments[0].endZ > playerPos.z + 38) {
            const old = this.segments.shift();
            this._disposeSegment(old);
        }
    }

    _generateNextSegment() {
        const diff = this.getDifficulty();
        const segIdx = this.segmentIndex;

        // Periodically trigger a gravity shift every 4-5 segments (after segment 2)
        const shouldShift = segIdx >= 3 && segIdx % 4 === 0;
        if (shouldShift) {
            this._generateGravityTransitionSegment(diff);
            return;
        }

        if (this.currentGravity === 'DOWN') {
            this._generateFloorSegment(diff);
        } else if (this.currentGravity === 'UP') {
            this._generateCeilingSegment(diff);
        } else if (this.currentGravity === 'LEFT' || this.currentGravity === 'RIGHT') {
            this._generateWallSegment(diff);
        }
    }

    _generateFloorSegment(diff) {
        const gap = 2.1 + Math.min(2.4, diff * 2.1) + this._rand() * 0.6;
        const width = Math.max(2.8, 5.6 - diff * 2.2);
        const length = Math.max(3.2, 6.2 - diff * 2.2);

        const nextX = Math.max(-6, Math.min(6, this.cursorX + (this._rand() - 0.5) * (3.2 + diff * 2.5)));
        const nextY = Math.max(-2.5, Math.min(3.5, this.cursorY + (this._rand() - 0.5) * 1.6));
        const centerZ = this.cursorZ - gap - length * 0.5;
        const endZ = centerZ - length * 0.5;

        const seg = this._createSegmentShell(endZ);

        // Pick platform type scaled by difficulty
        let type = PLATFORM_TYPES.NORMAL;
        const roll = this._rand();
        if (diff > 0.15 && roll < 0.18 + diff * 0.12) {
            type = PLATFORM_TYPES.DISAPPEARING;
        } else if (diff > 0.25 && roll < 0.34 + diff * 0.15) {
            type = PLATFORM_TYPES.BREAKABLE;
        } else if (diff > 0.18 && roll < 0.50 + diff * 0.1) {
            type = PLATFORM_TYPES.MOVING;
        } else if (diff > 0.32 && roll < 0.64) {
            type = PLATFORM_TYPES.ROTATING;
        } else if (roll > 0.85) {
            type = PLATFORM_TYPES.BOUNCING;
        }

        const cfg = {
            type,
            pos: [nextX, nextY, centerZ],
            size: type === PLATFORM_TYPES.ROTATING ? [Math.max(5.5, 7.6 - diff * 1.6), 1.0, 2.8] : [width, 1.2, length],
        };

        if (type === PLATFORM_TYPES.MOVING) {
            const amp = 2.4 + diff * 1.6;
            cfg.waypoints = [
                [nextX - amp, nextY, centerZ],
                [nextX + amp, nextY, centerZ],
            ];
            cfg.speed = 0.65 + diff * 0.55;
        } else if (type === PLATFORM_TYPES.ROTATING) {
            cfg.axis = [0, 1, 0];
            cfg.rotSpeed = (this._rand() < 0.5 ? 1 : -1) * (0.65 + diff * 0.65);
        } else if (type === PLATFORM_TYPES.DISAPPEARING) {
            cfg.delay = Math.max(0.65, 1.15 - diff * 0.35);
            cfg.respawn = 2.5;
        } else if (type === PLATFORM_TYPES.BREAKABLE) {
            cfg.delay = Math.max(0.55, 1.0 - diff * 0.32);
            cfg.respawn = 3.2;
        } else if (type === PLATFORM_TYPES.BOUNCING) {
            cfg.bounceForce = 18.0;
        }

        seg.platforms.push(new Platform(this.scene, cfg, this.callbacks));

        // Optional Speed / Slow zone
        if (type === PLATFORM_TYPES.NORMAL && this._rand() < 0.38) {
            const zType = this._rand() < 0.5 ? ZONE_TYPES.FAST : ZONE_TYPES.SLOW;
            seg.zones.push(
                new SpecialZone(this.scene, {
                    type: zType,
                    pos: [nextX, nextY + 1.8, centerZ],
                    size: [width * 0.9, 2.4, length * 0.85],
                })
            );
        }

        // Obstacles scaling with difficulty
        if (type === PLATFORM_TYPES.NORMAL || type === PLATFORM_TYPES.ROTATING) {
            this._maybeAddObstacle(seg, [nextX, nextY + 1.4, centerZ], 'DOWN', diff);
        }

        // Spawn Hunter (hazard) & Helper (safety) bots rarely, only at harder depth
        if (seg.index >= 10 && seg.index % 12 === 0) {
            seg.bots.push(
                new BotEntity(this.scene, {
                    type: 'HUNTER',
                    pos: [nextX + (this._rand() < 0.5 ? -2.4 : 2.4), nextY + 2.2, centerZ],
                    patrolRadius: 3.2,
                    detectRadius: 10.0,
                    zoneRadius: 1.6,
                    chaseSpeed: 2.8 + diff * 0.8,
                })
            );
        } else if (seg.index >= 12 && seg.index % 15 === 0) {
            seg.bots.push(
                new BotEntity(this.scene, {
                    type: 'HELPER',
                    pos: [nextX + (this._rand() < 0.5 ? 2.0 : -2.0), nextY + 2.2, centerZ],
                    patrolRadius: 2.0,
                    zoneRadius: 3.1,
                })
            );
        }

        // High-risk side coin every 3 segments
        if (seg.index % 3 === 0) {
            const sideDir = this._rand() < 0.5 ? -1 : 1;
            const coinPlatX = nextX + sideDir * (width * 0.5 + 3.2);
            const coinPlatY = nextY + 0.8;
            seg.platforms.push(
                new Platform(
                    this.scene,
                    {
                        type: diff > 0.4 ? PLATFORM_TYPES.BREAKABLE : PLATFORM_TYPES.NORMAL,
                        pos: [coinPlatX, coinPlatY, centerZ],
                        size: [2.6, 1.0, 2.6],
                        delay: 0.85,
                    },
                    this.callbacks
                )
            );
            seg.coins.push(
                new Coin(this.scene, { pos: [coinPlatX, coinPlatY + 1.6, centerZ] }, this.coinCounter++)
            );
        } else if (seg.index % 4 === 2 && type === PLATFORM_TYPES.NORMAL) {
            const pTypes = ['SHIELD', 'AERO', 'MAGNET'];
            const pType = pTypes[seg.index % pTypes.length];
            seg.powerups.push(
                new PowerUp(this.scene, { type: pType, pos: [nextX, nextY + 1.7, centerZ] }, seg.index)
            );
        }

        this.routeTargets.push(new THREE.Vector3(nextX, nextY + 0.8, centerZ));
        this.segments.push(seg);
        this.cursorX = nextX;
        this.cursorY = nextY;
        this.cursorZ = endZ;
    }

    _generateCeilingSegment(diff) {
        const gap = 2.0 + Math.min(2.2, diff * 1.9);
        const width = Math.max(3.0, 5.8 - diff * 2.0);
        const length = Math.max(3.6, 6.5 - diff * 2.0);
        const nextX = Math.max(-3.5, Math.min(3.5, this.cursorX + (this._rand() - 0.5) * 2.4));
        const centerZ = this.cursorZ - gap - length * 0.5;
        const endZ = centerZ - length * 0.5;

        const seg = this._createSegmentShell(endZ);
        const type = diff > 0.35 && this._rand() < 0.35 ? PLATFORM_TYPES.DISAPPEARING : PLATFORM_TYPES.NORMAL;
        seg.platforms.push(
            new Platform(
                this.scene,
                { type, pos: [nextX, 9.0, centerZ], size: [width, 1.2, length], delay: 1.0 },
                this.callbacks
            )
        );

        if (type === PLATFORM_TYPES.NORMAL) {
            this._maybeAddObstacle(seg, [nextX, 7.6, centerZ], 'UP', diff);
        }

        this.routeTargets.push(new THREE.Vector3(nextX, 8.2, centerZ));
        this.segments.push(seg);
        this.cursorX = nextX;
        this.cursorY = 9.0;
        this.cursorZ = endZ;
    }

    _generateWallSegment(diff) {
        const isLeft = this.currentGravity === 'LEFT';
        const wallX = isLeft ? -8.0 : 8.0;
        const faceOffset = isLeft ? 1.5 : -1.5;

        const gap = 2.0 + Math.min(2.0, diff * 1.8);
        const height = Math.max(3.2, 6.4 - diff * 2.2);
        const length = Math.max(3.6, 6.6 - diff * 2.0);
        const nextY = Math.max(1.5, Math.min(6.5, this.cursorY + (this._rand() - 0.5) * 2.0));
        const centerZ = this.cursorZ - gap - length * 0.5;
        const endZ = centerZ - length * 0.5;

        const seg = this._createSegmentShell(endZ);
        const roll = this._rand();
        let type = PLATFORM_TYPES.NORMAL;
        if (diff > 0.3 && roll < 0.3) type = PLATFORM_TYPES.DISAPPEARING;
        else if (diff > 0.25 && roll < 0.55) type = PLATFORM_TYPES.MOVING;

        const cfg = {
            type,
            pos: [wallX, nextY, centerZ],
            size: [1.2, height, length],
            delay: 1.05,
        };
        if (type === PLATFORM_TYPES.MOVING) {
            cfg.waypoints = [
                [wallX, nextY - 1.6, centerZ],
                [wallX, nextY + 1.6, centerZ],
            ];
            cfg.speed = 0.65 + diff * 0.5;
        }
        seg.platforms.push(new Platform(this.scene, cfg, this.callbacks));

        if (type === PLATFORM_TYPES.NORMAL) {
            this._maybeAddObstacle(seg, [wallX + faceOffset, nextY, centerZ], this.currentGravity, diff);
        }

        this.routeTargets.push(new THREE.Vector3(wallX + faceOffset, nextY, centerZ));
        this.segments.push(seg);
        this.cursorX = wallX;
        this.cursorY = nextY;
        this.cursorZ = endZ;
    }

    _generateGravityTransitionSegment(diff) {
        const seg = this._createSegmentShell(this.cursorZ - 14);

        // Always return to DOWN from UP/LEFT/RIGHT, or pick UP/LEFT/RIGHT from DOWN
        let targetDir = 'DOWN';
        if (this.currentGravity === 'DOWN') {
            const choices = ['UP', 'LEFT', 'RIGHT'];
            targetDir = choices[Math.floor(this._rand() * choices.length)];
        }

        // Place GravitySwitch right ahead of current cursor
        let switchPos;
        if (this.currentGravity === 'DOWN') {
            switchPos = [this.cursorX, this.cursorY + 1.8, this.cursorZ + 0.4];
        } else if (this.currentGravity === 'UP') {
            switchPos = [this.cursorX, 7.1, this.cursorZ + 0.4];
        } else if (this.currentGravity === 'LEFT') {
            switchPos = [-6.2, this.cursorY, this.cursorZ + 0.4];
        } else {
            switchPos = [6.2, this.cursorY, this.cursorZ + 0.4];
        }

        // Gravity shift cubes removed — manual 6-axis gravity buttons/keys control transitions directly
        this.routeTargets.push(new THREE.Vector3(...switchPos));

        // Catch platform aligned to new gravity
        const catchCenterZ = this.cursorZ - 6.5;
        const catchEndZ = catchCenterZ - 6.5;
        seg.endZ = catchEndZ;

        if (targetDir === 'UP') {
            seg.platforms.push(
                new Platform(this.scene, { type: PLATFORM_TYPES.NORMAL, pos: [-3.8, 4.5, this.cursorZ - 1.5], size: [1.2, 9.6, 5.2] }, this.callbacks),
                new Platform(this.scene, { type: PLATFORM_TYPES.NORMAL, pos: [0, 9.0, catchCenterZ], size: [8.2, 1.2, 14.0] }, this.callbacks)
            );
            this.cursorX = 0;
            this.cursorY = 9.0;
            this.routeTargets.push(new THREE.Vector3(0, 8.2, catchCenterZ));
        } else if (targetDir === 'LEFT') {
            seg.platforms.push(
                new Platform(this.scene, { type: PLATFORM_TYPES.NORMAL, pos: [-4.0, this.cursorY, this.cursorZ - 1.5], size: [9.0, 1.2, 5.2] }, this.callbacks),
                new Platform(this.scene, { type: PLATFORM_TYPES.NORMAL, pos: [-8.0, 4.0, catchCenterZ], size: [1.2, 8.8, 14.0] }, this.callbacks)
            );
            this.cursorX = -8.0;
            this.cursorY = 4.0;
            this.routeTargets.push(new THREE.Vector3(-6.5, 4.0, catchCenterZ));
        } else if (targetDir === 'RIGHT') {
            seg.platforms.push(
                new Platform(this.scene, { type: PLATFORM_TYPES.NORMAL, pos: [4.0, this.cursorY, this.cursorZ - 1.5], size: [9.0, 1.2, 5.2] }, this.callbacks),
                new Platform(this.scene, { type: PLATFORM_TYPES.NORMAL, pos: [8.0, 4.0, catchCenterZ], size: [1.2, 8.8, 14.0] }, this.callbacks)
            );
            this.cursorX = 8.0;
            this.cursorY = 4.0;
            this.routeTargets.push(new THREE.Vector3(6.5, 4.0, catchCenterZ));
        } else {
            // Returning to DOWN with joined wall/ceiling drop aprons
            seg.platforms.push(
                new Platform(this.scene, { type: PLATFORM_TYPES.NORMAL, pos: [0, 4.5, this.cursorZ - 1.5], size: [16.4, 1.2, 5.0] }, this.callbacks),
                new Platform(this.scene, { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, catchCenterZ], size: [9.0, 1.2, 14.0] }, this.callbacks)
            );
            this.cursorX = 0;
            this.cursorY = 0;
            this.routeTargets.push(new THREE.Vector3(0, 0.8, catchCenterZ));
        }

        // Extra mid-air risk coin floating along high-difficulty transitions
        if (diff > 0.25) {
            seg.coins.push(new Coin(this.scene, { pos: [0, 4.2, catchCenterZ] }, this.coinCounter++));
        }

        this.currentGravity = targetDir;
        this.cursorZ = catchEndZ;
        this.segments.push(seg);
    }

    _maybeAddObstacle(seg, center, gravDir, diff) {
        const chance = 0.22 + diff * 0.45;
        if (this._rand() > chance) return;

        const [cx, cy, cz] = center;
        const speedMult = 1 + diff * 0.75;
        const pick = this._rand();

        if (gravDir === 'DOWN' || gravDir === 'UP') {
            if (pick < 0.22) {
                seg.obstacles.push(
                    new Obstacle(this.scene, {
                        type: OBSTACLE_TYPES.BUMPER_IDOL,
                        pos: [cx + (this._rand() < 0.5 ? -1.1 : 1.1), cy, cz],
                        radius: 0.85,
                        knockback: 11 + diff * 4,
                    })
                );
            } else if (pick < 0.46) {
                seg.obstacles.push(
                    new Obstacle(this.scene, {
                        type: OBSTACLE_TYPES.PULSING_BARRIER,
                        pos: [cx, cy, cz],
                        size: [4.2, 1.3, 0.45],
                        activeDuration: Math.max(1.0, 1.5 - diff * 0.3),
                        idleDuration: Math.max(1.0, 1.5 - diff * 0.35),
                        warningDuration: 0.65,
                    })
                );
            } else if (pick < 0.68) {
                seg.obstacles.push(
                    new Obstacle(this.scene, {
                        type: OBSTACLE_TYPES.THORN_SWEEPER,
                        pos: [cx - 2.0, cy, cz],
                        size: [1.0, 1.0, 1.4],
                        waypoints: [[cx - 2.2, cy, cz], [cx + 2.2, cy, cz]],
                        speed: 0.8 * speedMult,
                    })
                );
            } else if (pick < 0.86 || diff < 0.25) {
                seg.obstacles.push(
                    new Obstacle(this.scene, {
                        type: OBSTACLE_TYPES.SPIN_BLADE,
                        pos: [cx, cy, cz],
                        size: [4.6, 0.42, 0.55],
                        axis: [0, 1, 0],
                        rotSpeed: 1.3 * speedMult,
                    })
                );
            } else {
                // High-difficulty Gravity Well placed off-center so players can steer cleanly around it
                const side = this._rand() < 0.5 ? -2.2 : 2.2;
                seg.obstacles.push(
                    new Obstacle(this.scene, {
                        type: OBSTACLE_TYPES.GRAVITY_WELL,
                        pos: [cx + side, cy + 0.6, cz],
                        wellRadius: 4.0,
                        coreRadius: 0.72,
                        pullStrength: 12.0 + diff * 3.0,
                    })
                );
            }
        } else {
            // Wall obstacles (LEFT / RIGHT)
            if (pick < 0.5) {
                seg.obstacles.push(
                    new Obstacle(this.scene, {
                        type: OBSTACLE_TYPES.THORN_SWEEPER,
                        pos: [cx, cy - 2.0, cz],
                        size: [1.0, 1.0, 1.4],
                        waypoints: [[cx, cy - 2.2, cz], [cx, cy + 2.2, cz]],
                        speed: 0.8 * speedMult,
                    })
                );
            } else {
                seg.obstacles.push(
                    new Obstacle(this.scene, {
                        type: OBSTACLE_TYPES.PULSING_BARRIER,
                        pos: [cx, cy, cz],
                        size: [1.2, 5.2, 0.45],
                        activeDuration: 1.4,
                        idleDuration: 1.4,
                    })
                );
            }
        }
    }

    getAllPlatforms() {
        const list = [];
        for (const s of this.segments) {
            list.push(...s.platforms);
        }
        return list;
    }

    getAllSwitches() {
        const list = [];
        for (const s of this.segments) {
            list.push(...s.switches);
        }
        return list;
    }

    getCollidableSolids() {
        const list = this.getAllPlatforms();
        for (const s of this.segments) {
            for (const o of s.obstacles) {
                if (o.isSolidObstacle()) {
                    list.push({
                        isSolid: () => true,
                        getOBB: () => o.getOBB(),
                        deltaPosition: o.deltaPosition,
                        deltaQuaternion: new THREE.Quaternion(),
                        onPlayerContact: () => {},
                    });
                }
            }
        }
        return list;
    }

    getActiveZone(playerCenter) {
        for (const s of this.segments) {
            for (const z of s.zones) {
                if (z.containsPoint(playerCenter)) return z;
            }
        }
        return null;
    }

    getNearestSwitch(playerCenter) {
        let best = null;
        let bestDist = Infinity;
        for (const s of this.segments) {
            for (const sw of s.switches) {
                if (sw.canInteract(playerCenter)) {
                    const d = sw.position.distanceTo(playerCenter);
                    if (d < bestDist) {
                        bestDist = d;
                        best = sw;
                    }
                }
            }
        }
        return best;
    }

    updateRoute(playerPos) {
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
        if (this.routeTargets.length === 0) return null;
        return this.routeTargets[Math.min(this.routeIndex, this.routeTargets.length - 1)];
    }

    updateEntities(dt, elapsed, currentGravityId, playerCenter, onCoinCollect, onPowerUpCollect = null, attractRadius = 0, guideTarget = null) {
        for (const s of this.segments) {
            for (const p of s.platforms) p.update(dt, elapsed);
            for (const z of s.zones) z.update(dt, elapsed);
            for (const o of s.obstacles) o.update(dt);
            for (const b of s.bots || []) b.update(dt, elapsed, playerCenter, guideTarget, this.callbacks);
            for (const sw of s.switches) sw.update(dt, elapsed, sw.directionId === currentGravityId);
            for (const c of s.coins) {
                c.update(dt, elapsed, playerCenter, attractRadius);
                if (c.tryCollect(playerCenter) && onCoinCollect) {
                    onCoinCollect(c);
                }
            }
            for (const pu of s.powerups || []) {
                pu.update(dt, elapsed);
                if (pu.tryCollect(playerCenter) && onPowerUpCollect) {
                    onPowerUpCollect(pu);
                }
            }
        }
    }

    checkObstacleCollisions(player) {
        for (const s of this.segments) {
            for (const o of s.obstacles) {
                o.checkPlayerCollision(player, this.callbacks);
            }
        }
    }

    _disposeSegment(seg) {
        for (const p of seg.platforms) p.dispose();
        for (const sw of seg.switches) sw.dispose();
        for (const z of seg.zones) z.dispose();
        for (const o of seg.obstacles) o.dispose();
        for (const b of seg.bots || []) b.dispose();
        for (const c of seg.coins) c.dispose();
        for (const pu of seg.powerups || []) pu.dispose();
    }

    clear() {
        for (const s of this.segments) {
            this._disposeSegment(s);
        }
        this.segments.length = 0;
        this.routeTargets.length = 0;
        this.routeIndex = 0;
    }
}
