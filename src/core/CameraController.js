import * as THREE from '../../vendor/three.module.min.js';
import { raycastOBB } from './Collision.js';

/**
 * Smooth third-person / first-person camera aligned to the active 6-directional gravity basis,
 * with subtle, non-nauseating cinematic speed FOV kick, damped micro shake, and gravity-flip pulse.
 * Zero per-frame heap allocations in update/getMovementBasis/applyCameraTransform.
 */
export class CameraController {
    constructor(camera) {
        this.camera = camera;

        this.mode = 'THIRD_PERSON'; // 'THIRD_PERSON' | 'FIRST_PERSON'
        this.autoAlign = false;
        this.yaw = 0;
        this.pitch = -0.28;
        this.distance = 8.4;
        this.minPitch = -1.15;
        this.maxPitch = 1.05;
        this.sensitivity = 0.0024;

        this.currentBasisQuat = new THREE.Quaternion();
        this.smoothedPivot = new THREE.Vector3();
        this.currentDist = this.distance;
        this.focusRightFrac = 0.5;
        this.initialized = false;

        // Cinematic feedback state (decays cleanly to 0 outside gameplay)
        this.baseFov = (camera && camera.isPerspectiveCamera && camera.fov) ? camera.fov : 64;
        this.maxFovBoost = 8.0; // e.g. 64° -> 72° (or 65° -> 73°)
        this._appliedFov = this.baseFov;
        this._currentFov = this.baseFov;
        this._targetSpeedRatio = 0;
        this._speedRatio = 0;
        this._shake = 0;
        this._shakeTime = 0;
        this._gravityFovPulse = 0;
        this._gravityRollAmp = 0;
        this._gravityRollPhase = 0;
        this._gravityRollSign = 1;
        this._fromUpdate = false;

        this._qYaw = new THREE.Quaternion();
        this._qPitch = new THREE.Quaternion();
        this._qRoll = new THREE.Quaternion();
        this._camQuat = new THREE.Quaternion();
        this._yawQuat = new THREE.Quaternion();
        this._invQ = new THREE.Quaternion();
        this._axisY = new THREE.Vector3(0, 1, 0);
        this._axisX = new THREE.Vector3(1, 0, 0);

        // Reusable scratch vectors & basis object (zero GC churn)
        this._basisForward = new THREE.Vector3();
        this._basisRight = new THREE.Vector3();
        this._basisUp = new THREE.Vector3();
        this._basisOut = { forward: this._basisForward, right: this._basisRight, up: this._basisUp };
        this._toTarget = new THREE.Vector3();
        this._tanTarget = new THREE.Vector3();
        this._localTan = new THREE.Vector3();
        this._up = new THREE.Vector3();
        this._targetPivot = new THREE.Vector3();
        this._lookForward = new THREE.Vector3();
        this._camUp = new THREE.Vector3();
        this._camRight = new THREE.Vector3();
        this._rayDir = new THREE.Vector3();
        this._camPos = new THREE.Vector3();
        this._lookAt = new THREE.Vector3();
        this._centerTmp = new THREE.Vector3();
    }

    setMode(mode) {
        this.mode = mode === 'FIRST_PERSON' ? 'FIRST_PERSON' : 'THIRD_PERSON';
        if (this.mode === 'FIRST_PERSON') {
            this.minPitch = -1.42;
            this.maxPitch = 1.42;
        } else {
            this.minPitch = -1.15;
            this.maxPitch = 1.05;
        }
        this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
        return this.mode;
    }

    toggleMode() {
        return this.setMode(this.mode === 'THIRD_PERSON' ? 'FIRST_PERSON' : 'THIRD_PERSON');
    }

    /**
     * Smooth FOV kick (0..1+ speed ratio) during sprint, FAST zones, and Aero boost.
     */
    setSpeedRatio(ratio) {
        const v = Number(ratio);
        this._targetSpeedRatio = Number.isFinite(v) ? Math.max(0, Math.min(1.35, v)) : 0;
    }

    /**
     * Adds damped micro camera shake (heavy landing, bumper hit, hazard damage, explosions).
     */
    addShake(intensity = 0.25) {
        const v = Number(intensity);
        if (!Number.isFinite(v) || v <= 0) return;
        this._shake = Math.min(1.0, this._shake + v);
    }

    /**
     * Adds a crisp, weighty FOV + subtle micro-roll settle pulse on 6-axis gravity flips.
     */
    addGravityPulse(strength = 1.0) {
        const s = Math.max(0, Math.min(1.8, Number(strength) || 0));
        if (s <= 0) return;
        this._gravityRollSign = -this._gravityRollSign;
        this._gravityFovPulse = Math.min(4.2, this._gravityFovPulse + 2.8 * s);
        this._gravityRollAmp = Math.min(0.055, Math.max(this._gravityRollAmp, 0.032 * s));
        this._gravityRollPhase = 0;
    }

    _clearFeedback() {
        this._targetSpeedRatio = 0;
        this._speedRatio = 0;
        this._shake = 0;
        this._gravityFovPulse = 0;
        this._gravityRollAmp = 0;
        this._gravityRollPhase = 0;
        this._currentFov = this.baseFov;
        if (this.camera && this.camera.isPerspectiveCamera && Math.abs(this._appliedFov - this.baseFov) > 0.05) {
            this.camera.fov = this.baseFov;
            this._appliedFov = this.baseFov;
            this.camera.updateProjectionMatrix();
        }
    }

    reset(player, alignToPlayer = true) {
        this.yaw = alignToPlayer ? player.localYaw : 0;
        this.pitch = this.mode === 'FIRST_PERSON' ? -0.1 : -0.28;
        this.currentDist = this.distance;
        this.currentBasisQuat.copy(player.gravity.targetQuat);
        const up = player.gravity.getTargetUp(this._up);
        const pivotOffset = this.mode === 'FIRST_PERSON' ? 1.78 : player.halfHeight + 0.48;
        this.smoothedPivot.copy(player.position).addScaledVector(up, pivotOffset);
        this._clearFeedback();
        this.initialized = true;
        this.applyCameraTransform([]);
    }

    rotate(dx, dy) {
        this.yaw -= dx * this.sensitivity;
        this.pitch -= dy * this.sensitivity;
        this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
    }

    getRightAxis(out = new THREE.Vector3()) {
        this._qYaw.setFromAxisAngle(this._axisY, this.yaw);
        return out
            .set(1, 0, 0)
            .applyQuaternion(this._qYaw)
            .applyQuaternion(this.currentBasisQuat)
            .normalize();
    }

    getMovementBasis() {
        this._qYaw.setFromAxisAngle(this._axisY, this.yaw);
        this._yawQuat.copy(this.currentBasisQuat).multiply(this._qYaw);
        this._basisForward.set(0, 0, -1).applyQuaternion(this._yawQuat).normalize();
        this._basisRight.set(1, 0, 0).applyQuaternion(this._yawQuat).normalize();
        this._basisUp.set(0, 1, 0).applyQuaternion(this._yawQuat).normalize();
        return this._basisOut;
    }

    setAutoAlign(enabled) {
        this.autoAlign = Boolean(enabled);
    }

    update(dt, player, platforms, guideTarget = null) {
        if (!this.initialized) {
            this.reset(player);
            return;
        }

        const basisAlpha = 1 - Math.exp(-8.0 * dt);
        this.currentBasisQuat.slerp(player.gravity.targetQuat, basisAlpha);

        if (this.autoAlign && guideTarget) {
            const up = player.gravity.getTargetUp(this._up);
            player.getTargetCenter(this._centerTmp);
            this._toTarget.copy(guideTarget).sub(this._centerTmp);
            const vertOffset = this._toTarget.dot(up);
            this._tanTarget.copy(this._toTarget).addScaledVector(up, -vertOffset);
            const horizDist = this._tanTarget.length();
            if (horizDist > 0.25) {
                this._invQ.copy(player.gravity.targetQuat).invert();
                this._localTan.copy(this._tanTarget).divideScalar(horizDist).applyQuaternion(this._invQ);
                const targetYaw = Math.atan2(-this._localTan.x, -this._localTan.z);
                let delta = targetYaw - this.yaw;
                while (delta > Math.PI) delta -= Math.PI * 2;
                while (delta < -Math.PI) delta += Math.PI * 2;
                this.yaw += delta * (1 - Math.exp(-5.5 * dt));

                const elev = Math.atan2(vertOffset, Math.max(2.0, horizDist));
                const basePitch = this.mode === 'FIRST_PERSON' ? -0.06 : -0.26;
                const targetPitch = Math.max(-0.65, Math.min(0.55, basePitch + elev * 0.65));
                this.pitch = THREE.MathUtils.lerp(this.pitch, targetPitch, 1 - Math.exp(-4.5 * dt));
            }
        }

        this._up.set(0, 1, 0).applyQuaternion(this.currentBasisQuat).normalize();
        if (this.mode === 'FIRST_PERSON') {
            this._targetPivot.copy(player.position).addScaledVector(this._up, 1.78);
            this.smoothedPivot.lerp(this._targetPivot, 1 - Math.exp(-30 * dt));
        } else {
            player.getCenter(this._targetPivot).addScaledVector(this._up, 0.48);
            this.smoothedPivot.lerp(this._targetPivot, 1 - Math.exp(-16 * dt));
        }

        this._fromUpdate = true;
        this.applyCameraTransform(platforms, dt);
        this._fromUpdate = false;
    }

    _updateFeedback(dt) {
        const clampedDt = Math.max(0, Math.min(0.1, dt));
        if (!this._fromUpdate) {
            // MENU / CUSTOMIZE / direct transform calls stay rock-steady and decay cleanly to 0
            this._targetSpeedRatio = 0;
            this._shake *= Math.exp(-14.0 * clampedDt);
            this._gravityFovPulse *= Math.exp(-12.0 * clampedDt);
            this._gravityRollAmp *= Math.exp(-12.0 * clampedDt);
        } else {
            this._shake *= Math.exp(-9.5 * clampedDt);
            this._gravityFovPulse *= Math.exp(-7.2 * clampedDt);
            this._gravityRollAmp *= Math.exp(-6.5 * clampedDt);
        }

        if (this._shake < 0.002) this._shake = 0;
        if (this._gravityFovPulse < 0.02) this._gravityFovPulse = 0;
        if (this._gravityRollAmp < 0.0005) this._gravityRollAmp = 0;

        const speedAlpha = 1 - Math.exp(-6.5 * clampedDt);
        this._speedRatio += (this._targetSpeedRatio - this._speedRatio) * speedAlpha;
        if (Math.abs(this._speedRatio) < 0.001 && this._targetSpeedRatio === 0) {
            this._speedRatio = 0;
        }

        this._shakeTime += clampedDt;
        this._gravityRollPhase += clampedDt * 18.0;

        // Smooth FOV update (calls updateProjectionMatrix ONLY when delta > 0.05°)
        const boost = Math.min(this.maxFovBoost + 2.0, this._speedRatio * this.maxFovBoost + this._gravityFovPulse);
        const targetFov = this.baseFov + boost;
        const fovAlpha = 1 - Math.exp(-9.0 * clampedDt);
        this._currentFov += (targetFov - this._currentFov) * fovAlpha;
        if (Math.abs(this._currentFov - targetFov) < 0.01) this._currentFov = targetFov;

        if (this.camera && this.camera.isPerspectiveCamera) {
            if (Math.abs(this._currentFov - this._appliedFov) > 0.05) {
                this.camera.fov = this._currentFov;
                this._appliedFov = this._currentFov;
                this.camera.updateProjectionMatrix();
            }
        }
    }

    applyCameraTransform(platforms, dt = 0.016) {
        this._updateFeedback(dt);

        this._qYaw.setFromAxisAngle(this._axisY, this.yaw);
        this._qPitch.setFromAxisAngle(this._axisX, this.pitch);

        this._camQuat
            .copy(this.currentBasisQuat)
            .multiply(this._qYaw)
            .multiply(this._qPitch)
            .normalize();

        this._lookForward.set(0, 0, -1).applyQuaternion(this._camQuat).normalize();
        this._camUp.set(0, 1, 0).applyQuaternion(this._camQuat).normalize();
        this._camRight.set(1, 0, 0).applyQuaternion(this._camQuat).normalize();

        // Compute damped dual-harmonic micro shake + gravity roll settle
        const shakeAmp = this._shake * this._shake * (this.mode === 'FIRST_PERSON' ? 0.14 : 0.28);
        const sx = shakeAmp > 0 ? Math.sin(this._shakeTime * 47.0) * 0.68 + Math.sin(this._shakeTime * 79.3 + 1.1) * 0.32 : 0;
        const sy = shakeAmp > 0 ? Math.cos(this._shakeTime * 53.7 + 0.4) * 0.65 + Math.sin(this._shakeTime * 91.1) * 0.35 : 0;
        const gravRoll = this._gravityRollAmp > 0
            ? Math.sin(this._gravityRollPhase) * this._gravityRollAmp * this._gravityRollSign
            : 0;
        const totalRoll = gravRoll + sx * shakeAmp * 0.06;

        if (Math.abs(totalRoll) > 1e-4) {
            this._qRoll.setFromAxisAngle(this._lookForward, totalRoll);
            this._camUp.applyQuaternion(this._qRoll).normalize();
        }

        if (this.mode === 'FIRST_PERSON') {
            this._camPos.copy(this.smoothedPivot);
            if (shakeAmp > 0) {
                this._camPos.addScaledVector(this._camRight, sx * shakeAmp);
                this._camPos.addScaledVector(this._camUp, sy * shakeAmp * 0.78);
            }
            this.camera.position.copy(this._camPos);
            this.camera.up.copy(this._camUp);
            this._lookAt.copy(this._camPos).addScaledVector(this._lookForward, 10);
            this.camera.lookAt(this._lookAt);
            return;
        }

        this._rayDir.copy(this._lookForward).negate();

        let targetDist = this.distance;
        for (let i = 0; i < platforms.length; i++) {
            const plat = platforms[i];
            if (!plat.isSolid()) continue;
            const hitDist = raycastOBB(this.smoothedPivot, this._rayDir, this.distance, plat.getOBB());
            if (hitDist !== null && hitDist < targetDist) {
                targetDist = Math.max(1.85, hitDist - 0.35);
            }
        }

        const lerpRate = targetDist < this.currentDist ? 24 : 8;
        this.currentDist = THREE.MathUtils.lerp(this.currentDist, targetDist, 1 - Math.exp(-lerpRate * dt));

        this._targetPivot.copy(this.smoothedPivot);
        if (Math.abs(this.focusRightFrac - 0.5) > 0.001 && this.camera.isPerspectiveCamera) {
            const halfH = this.currentDist * Math.tan(THREE.MathUtils.degToRad((this.camera.fov || 60) * 0.5));
            const halfW = halfH * (this.camera.aspect || 1.778);
            const offsetRight = (0.5 - this.focusRightFrac) * 2 * halfW;
            this._targetPivot.addScaledVector(this._camRight, offsetRight);
        }

        this._camPos.copy(this._targetPivot).addScaledVector(this._rayDir, this.currentDist);
        if (shakeAmp > 0) {
            const distScale = Math.min(1.0, this.currentDist / 4.5);
            this._camPos.addScaledVector(this._camRight, sx * shakeAmp * distScale);
            this._camPos.addScaledVector(this._camUp, sy * shakeAmp * 0.78 * distScale);
            this._targetPivot.addScaledVector(this._camRight, sx * shakeAmp * 0.32 * distScale);
            this._targetPivot.addScaledVector(this._camUp, sy * shakeAmp * 0.25 * distScale);
        }

        this.camera.position.copy(this._camPos);
        this.camera.up.copy(this._camUp);
        this.camera.lookAt(this._targetPivot);
    }
}
