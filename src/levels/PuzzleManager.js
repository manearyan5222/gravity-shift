import * as THREE from '../../vendor/three.module.min.js';
import { intersectCapsuleOBB } from '../core/Collision.js';

/**
 * Orchestrates deterministic 3-second arena reconfigurations for GRAVITY SHIFT puzzle mode.
 * Manages phase countdowns, 1.2s warning indicators, holographic ghost previews of the next
 * layout, smooth 0.45s morph transitions, and fair grace windows so players are never unfairly trapped.
 */
export class PuzzleManager {
    constructor(scene, onPhaseShift = null, onWarningTick = null) {
        this.scene = scene;
        this.onPhaseShift = onPhaseShift;
        this.onWarningTick = onWarningTick;

        this.active = false;
        this.arena = null;
        this.phaseCount = 2;
        this.shiftInterval = 3.0;
        this.warningLead = 1.2;
        this.graceWindow = 0.45;

        this.currentPhase = 0;
        this.timer = 0;
        this.morphProgress = 1;
        this.lastTickSecond = -1;

        this.platformEntries = [];
        this.ghostGroup = new THREE.Group();
        this.scene.add(this.ghostGroup);
    }

    load(arena, platforms) {
        this.clear();
        this.active = true;
        this.arena = arena;
        this.phaseCount = arena.phaseCount || 2;
        this.shiftInterval = arena.shiftInterval || 3.0;
        this.warningLead = arena.warningLead || 1.2;
        this.graceWindow = arena.graceWindow || 0.45;

        this.currentPhase = 0;
        this.timer = 0;
        this.morphProgress = 1;
        this.lastTickSecond = -1;

        for (let i = 0; i < platforms.length; i++) {
            const plat = platforms[i];
            const cfg = plat.config;
            const entry = this._createEntry(plat, cfg);
            this.platformEntries.push(entry);
        }

        this._applyImmediatePhaseState(0);
    }

    _createEntry(plat, cfg) {
        const phases = Array.isArray(cfg.phases) ? cfg.phases : null;
        const phasePoses = cfg.phasePoses || null;
        const phaseRots = cfg.phaseRots || null;

        let ghostMesh = null;
        if (phases || phasePoses || phaseRots) {
            const boxGeo = new THREE.BoxGeometry(plat.size.x, plat.size.y, plat.size.z);
            const edgesGeo = new THREE.EdgesGeometry(boxGeo);
            const wireMat = new THREE.LineBasicMaterial({
                color: 0x38bdf8,
                transparent: true,
                opacity: 0.25,
            });
            const fillMat = new THREE.MeshBasicMaterial({
                color: 0x38bdf8,
                transparent: true,
                opacity: 0.08,
                depthWrite: false,
            });
            const group = new THREE.Group();
            group.add(new THREE.Mesh(boxGeo, fillMat));
            group.add(new THREE.LineSegments(edgesGeo, wireMat));
            group.visible = false;
            this.ghostGroup.add(group);
            ghostMesh = { group, wireMat, fillMat };
        }

        // Tag platform with puzzle phase controller override so Platform.update respects it
        plat.puzzleControlled = Boolean(phases || phasePoses || phaseRots);

        return {
            plat,
            phases,
            phasePoses,
            phaseRots,
            ghost: ghostMesh,
            fromPos: plat.basePosition.clone(),
            toPos: plat.basePosition.clone(),
            fromQuat: plat.baseQuaternion.clone(),
            toQuat: plat.baseQuaternion.clone(),
            activeInCurrent: true,
            activeInNext: true,
            graceRemaining: 0,
        };
    }

    resetPhase() {
        if (!this.active) return;
        this.currentPhase = 0;
        this.timer = 0;
        this.morphProgress = 1;
        this.lastTickSecond = -1;
        this._applyImmediatePhaseState(0);
    }

    _isInPhase(entry, phase) {
        if (!entry.phases) return true;
        return entry.phases.includes(phase);
    }

    _getTargetPos(entry, phase) {
        if (entry.phasePoses && entry.phasePoses[phase]) {
            return new THREE.Vector3(...entry.phasePoses[phase]);
        }
        return entry.plat.basePosition.clone();
    }

    _getTargetQuat(entry, phase) {
        if (entry.phaseRots && entry.phaseRots[phase]) {
            const r = entry.phaseRots[phase];
            return new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0] || 0, r[1] || 0, r[2] || 0));
        }
        return entry.plat.baseQuaternion.clone();
    }

    _applyImmediatePhaseState(phase) {
        const nextPhase = (phase + 1) % this.phaseCount;
        for (const entry of this.platformEntries) {
            const isActive = this._isInPhase(entry, phase);
            const targetPos = this._getTargetPos(entry, phase);
            const targetQuat = this._getTargetQuat(entry, phase);

            entry.fromPos.copy(targetPos);
            entry.toPos.copy(targetPos);
            entry.fromQuat.copy(targetQuat);
            entry.toQuat.copy(targetQuat);
            entry.activeInCurrent = isActive;
            entry.activeInNext = this._isInPhase(entry, nextPhase);
            entry.graceRemaining = 0;

            entry.plat.position.copy(targetPos);
            entry.plat.prevPosition.copy(targetPos);
            entry.plat.deltaPosition.set(0, 0, 0);
            entry.plat.quaternion.copy(targetQuat);
            entry.plat.prevQuaternion.copy(targetQuat);
            entry.plat.deltaQuaternion.identity();

            entry.plat.state = isActive ? 'ACTIVE' : 'GONE';
            entry.plat.group.visible = isActive;
            entry.plat.bodyMat.opacity = isActive ? 1 : 0;
            entry.plat.syncTransform();
        }
    }

    update(dt, totalElapsed, player = null) {
        if (!this.active) return null;

        this.timer += dt;
        const remaining = Math.max(0, this.shiftInterval - this.timer);

        // Audible tick inside final 1.0s warning window
        if (remaining <= 1.1 && remaining > 0.05) {
            const secBucket = Math.ceil(remaining * 2); // ~0.5s pulse ticks
            if (secBucket !== this.lastTickSecond) {
                this.lastTickSecond = secBucket;
                if (this.onWarningTick) this.onWarningTick(remaining);
            }
        }

        // Trigger deterministic phase shift every 3.0s
        if (this.timer >= this.shiftInterval) {
            this.timer -= this.shiftInterval;
            this.lastTickSecond = -1;
            const prevPhase = this.currentPhase;
            this.currentPhase = (this.currentPhase + 1) % this.phaseCount;
            const nextPhase = (this.currentPhase + 1) % this.phaseCount;
            this.morphProgress = 0;

            for (const entry of this.platformEntries) {
                const wasActive = this._isInPhase(entry, prevPhase);
                const nowActive = this._isInPhase(entry, this.currentPhase);
                entry.activeInCurrent = nowActive;
                entry.activeInNext = this._isInPhase(entry, nextPhase);

                entry.fromPos.copy(entry.plat.position);
                entry.toPos.copy(this._getTargetPos(entry, this.currentPhase));
                entry.fromQuat.copy(entry.plat.quaternion);
                entry.toQuat.copy(this._getTargetQuat(entry, this.currentPhase));

                if (nowActive) {
                    // Incoming platforms solidify immediately so pre-timed jumps catch cleanly
                    entry.plat.state = 'ACTIVE';
                    entry.plat.group.visible = true;
                    entry.plat.bodyMat.opacity = 1;
                    entry.graceRemaining = 0;

                    // Prevent wedging/trapping if incoming platform materializes overlapping player capsule
                    if (!wasActive && player) {
                        const up = player.gravity.getTargetUp();
                        const foot = player.position.clone().addScaledVector(up, player.radius);
                        const head = player.position.clone().addScaledVector(up, player.height - player.radius);
                        const hit = intersectCapsuleOBB(foot, head, player.radius, entry.plat.getOBB());
                        if (hit && hit.depth > 0.05) {
                            player.position.addScaledVector(up, hit.depth + 0.05);
                            const vUp = player.velocity.dot(up);
                            if (vUp < 0) player.velocity.addScaledVector(up, -vUp);
                        }
                    }
                } else if (wasActive && !nowActive) {
                    // Departing platform gets brief grace solidity before fading away
                    entry.graceRemaining = 0.28;
                    entry.plat.state = 'ACTIVE';
                    entry.plat.group.visible = true;
                } else {
                    entry.plat.state = 'GONE';
                    entry.plat.group.visible = false;
                }
            }

            if (this.onPhaseShift) {
                this.onPhaseShift(this.currentPhase, this.phaseCount);
            }
        }

        // Smooth morph interpolation over graceWindow
        if (this.morphProgress < 1) {
            this.morphProgress = Math.min(1, this.morphProgress + dt / Math.max(0.1, this.graceWindow));
        }
        const t = this.morphProgress * this.morphProgress * (3 - 2 * this.morphProgress);

        const nextPhase = (this.currentPhase + 1) % this.phaseCount;
        const timeLeft = Math.max(0, this.shiftInterval - this.timer);
        const warningRatio = timeLeft <= this.warningLead
            ? Math.min(1, (this.warningLead - timeLeft) / this.warningLead)
            : 0;

        for (const entry of this.platformEntries) {
            const p = entry.plat;
            p.prevPosition.copy(p.position);
            p.prevQuaternion.copy(p.quaternion);

            if (entry.phasePoses) {
                p.position.lerpVectors(entry.fromPos, entry.toPos, t);
            }
            if (entry.phaseRots) {
                p.quaternion.slerpQuaternions(entry.fromQuat, entry.toQuat, t);
            }

            p.deltaPosition.copy(p.position).sub(p.prevPosition);
            p.deltaQuaternion.copy(p.prevQuaternion).invert().premultiply(p.quaternion);

            // Handle grace period on departing blocks
            if (!entry.activeInCurrent && entry.graceRemaining > 0) {
                entry.graceRemaining -= dt;
                const gFrac = Math.max(0, entry.graceRemaining / 0.28);
                p.bodyMat.opacity = Math.max(0.2, gFrac);
                if (entry.graceRemaining <= 0) {
                    p.state = 'GONE';
                    p.group.visible = false;
                }
            }

            // Warning visual cues on active platforms about to vanish
            if (entry.activeInCurrent && p.edgeMat) {
                if (!entry.activeInNext && warningRatio > 0) {
                    const pulse = 0.5 + 0.5 * Math.sin(totalElapsed * 22);
                    p.edgeMat.color.setHex(0xf59e0b);
                    p.bodyMat.emissive.setHex(0x92400e);
                    p.bodyMat.emissiveIntensity = 0.25 + pulse * 0.45;
                } else if (entry.activeInNext || !entry.phases) {
                    p.edgeMat.color.setHex(entry.phases ? 0x38bdf8 : 0x2dd4bf);
                    p.bodyMat.emissive.setHex(0x0c4a6e);
                    p.bodyMat.emissiveIntensity = 0.08;
                }
            }

            // Update ghost preview for next phase configuration
            if (entry.ghost) {
                const showInactiveIncoming = !entry.activeInCurrent && entry.activeInNext;
                const showPoseMove = Boolean(entry.phasePoses || entry.phaseRots) && warningRatio > 0.05;
                const shouldShowGhost = showInactiveIncoming || showPoseMove;

                entry.ghost.group.visible = shouldShowGhost;
                if (shouldShowGhost) {
                    const nextPos = this._getTargetPos(entry, nextPhase);
                    const nextQuat = this._getTargetQuat(entry, nextPhase);
                    entry.ghost.group.position.copy(nextPos);
                    entry.ghost.group.quaternion.copy(nextQuat);

                    const pulse = 0.5 + 0.5 * Math.sin(totalElapsed * 14);
                    const isWarn = warningRatio > 0;
                    entry.ghost.wireMat.color.setHex(isWarn ? 0x4ade80 : 0x38bdf8);
                    entry.ghost.wireMat.opacity = isWarn ? (0.45 + 0.45 * pulse) : 0.25;
                    entry.ghost.fillMat.color.setHex(isWarn ? 0x4ade80 : 0x38bdf8);
                    entry.ghost.fillMat.opacity = isWarn ? (0.14 + 0.14 * pulse) : 0.06;
                }
            }

            p.syncTransform();
        }

        return {
            phase: this.currentPhase,
            nextPhase,
            phaseCount: this.phaseCount,
            timeRemaining: timeLeft,
            shiftInterval: this.shiftInterval,
            isWarning: warningRatio > 0,
            warningRatio,
        };
    }

    clear() {
        this.active = false;
        this.arena = null;
        for (const entry of this.platformEntries) {
            if (entry.plat) entry.plat.puzzleControlled = false;
            if (entry.ghost) {
                entry.ghost.group.traverse((obj) => {
                    if (obj.geometry) obj.geometry.dispose();
                    if (obj.material) obj.material.dispose();
                });
                this.ghostGroup.remove(entry.ghost.group);
            }
        }
        this.platformEntries = [];
    }
}
