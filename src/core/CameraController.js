import * as THREE from '../../vendor/three.module.min.js';
import { raycastOBB } from './Collision.js';

/**
 * Smooth third-person camera aligned to the active 6-directional gravity basis.
 * Supports pointer-lock mouse look + drag fallback and OBB raycast anti-clipping.
 */
export class CameraController {
    constructor(camera) {
        this.camera = camera;

        this.mode = 'THIRD_PERSON'; // 'THIRD_PERSON' | 'FIRST_PERSON'
        this.autoAlign = false;
        this.yaw = 0;
        this.pitch = -0.28; // Slight downward look toward player & platform ahead
        this.distance = 8.4;
        this.minPitch = -1.15;
        this.maxPitch = 1.05;
        this.sensitivity = 0.0024;

        this.currentBasisQuat = new THREE.Quaternion();
        this.smoothedPivot = new THREE.Vector3();
        this.currentDist = this.distance;
        this.focusRightFrac = 0.5; // 0.5 = centered; <0.5 frames subject cleanly to the left (e.g. Customize)
        this.initialized = false;

        this._qYaw = new THREE.Quaternion();
        this._qPitch = new THREE.Quaternion();
        this._camQuat = new THREE.Quaternion();
        this._axisY = new THREE.Vector3(0, 1, 0);
        this._axisX = new THREE.Vector3(1, 0, 0);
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

    reset(player, alignToPlayer = true) {
        this.yaw = alignToPlayer ? player.localYaw : 0;
        this.pitch = this.mode === 'FIRST_PERSON' ? -0.1 : -0.28;
        this.currentDist = this.distance;
        this.currentBasisQuat.copy(player.gravity.targetQuat);
        const up = player.gravity.getTargetUp();
        const pivotOffset = this.mode === 'FIRST_PERSON' ? 1.78 : player.halfHeight + 0.48;
        this.smoothedPivot.copy(player.position).addScaledVector(up, pivotOffset);
        this.initialized = true;
        this.applyCameraTransform([]);
    }

    rotate(dx, dy) {
        this.yaw -= dx * this.sensitivity;
        this.pitch -= dy * this.sensitivity;
        this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
    }

    /**
     * Returns the current horizontal camera basis right axis in world space
     * so 180-degree gravity flips pivot cleanly around the viewer's screen-right axis.
     */
    getRightAxis(out = new THREE.Vector3()) {
        this._qYaw.setFromAxisAngle(this._axisY, this.yaw);
        return out
            .set(1, 0, 0)
            .applyQuaternion(this._qYaw)
            .applyQuaternion(this.currentBasisQuat)
            .normalize();
    }

    /**
     * Returns the camera's forward & up directions for movement projection.
     */
    getMovementBasis() {
        this._qYaw.setFromAxisAngle(this._axisY, this.yaw);
        const yawQuat = this.currentBasisQuat.clone().multiply(this._qYaw);
        return {
            forward: new THREE.Vector3(0, 0, -1).applyQuaternion(yawQuat).normalize(),
            right: new THREE.Vector3(1, 0, 0).applyQuaternion(yawQuat).normalize(),
            up: new THREE.Vector3(0, 1, 0).applyQuaternion(yawQuat).normalize(),
        };
    }

    setAutoAlign(enabled) {
        this.autoAlign = Boolean(enabled);
    }

    update(dt, player, platforms, guideTarget = null) {
        if (!this.initialized) {
            this.reset(player);
            return;
        }

        // Smoothly track gravity basis quaternion without snapping
        const basisAlpha = 1 - Math.exp(-7.5 * dt);
        this.currentBasisQuat.slerp(player.gravity.targetQuat, basisAlpha);

        // When mouse look is turned off, automatically steer camera toward the next objective
        if (this.autoAlign && guideTarget) {
            const up = player.gravity.getTargetUp();
            const toTarget = guideTarget.clone().sub(player.getTargetCenter());
            const vertOffset = toTarget.dot(up);
            const tanTarget = toTarget.clone().addScaledVector(up, -vertOffset);
            const horizDist = tanTarget.length();
            if (horizDist > 0.25) {
                const invQ = player.gravity.targetQuat.clone().invert();
                const localTan = tanTarget.clone().divideScalar(horizDist).applyQuaternion(invQ);
                const targetYaw = Math.atan2(-localTan.x, -localTan.z);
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

        // Smoothly follow player (eye height in first-person, upper torso in third-person)
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.currentBasisQuat).normalize();
        if (this.mode === 'FIRST_PERSON') {
            const eyePos = player.position.clone().addScaledVector(up, 1.78);
            this.smoothedPivot.lerp(eyePos, 1 - Math.exp(-30 * dt));
        } else {
            const targetPivot = player.getCenter().addScaledVector(up, 0.48);
            const pivotAlpha = 1 - Math.exp(-16 * dt);
            this.smoothedPivot.lerp(targetPivot, pivotAlpha);
        }

        this.applyCameraTransform(platforms, dt);
    }

    applyCameraTransform(platforms, dt = 0.016) {
        this._qYaw.setFromAxisAngle(this._axisY, this.yaw);
        this._qPitch.setFromAxisAngle(this._axisX, this.pitch);

        this._camQuat
            .copy(this.currentBasisQuat)
            .multiply(this._qYaw)
            .multiply(this._qPitch)
            .normalize();

        const lookForward = new THREE.Vector3(0, 0, -1).applyQuaternion(this._camQuat).normalize();
        const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this._camQuat).normalize();

        if (this.mode === 'FIRST_PERSON') {
            this.camera.position.copy(this.smoothedPivot);
            this.camera.up.copy(camUp);
            this.camera.lookAt(this.smoothedPivot.clone().addScaledVector(lookForward, 10));
            return;
        }

        const rayDir = lookForward.clone().negate();
        const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this._camQuat).normalize();

        // Check platform occlusion along camera boom
        let targetDist = this.distance;
        for (const plat of platforms) {
            if (!plat.isSolid()) continue;
            const hitDist = raycastOBB(this.smoothedPivot, rayDir, this.distance, plat.getOBB());
            if (hitDist !== null && hitDist < targetDist) {
                targetDist = Math.max(1.85, hitDist - 0.35);
            }
        }

        if (targetDist < this.currentDist) {
            // Pull in quickly so camera never clips through walls
            this.currentDist = THREE.MathUtils.lerp(this.currentDist, targetDist, 1 - Math.exp(-24 * dt));
        } else {
            // Ease back out smoothly
            this.currentDist = THREE.MathUtils.lerp(this.currentDist, targetDist, 1 - Math.exp(-8 * dt));
        }

        // Slide both target & camera right along camRight when focusRightFrac < 0.5 (e.g. Customize showroom)
        const targetPivot = this.smoothedPivot.clone();
        if (Math.abs(this.focusRightFrac - 0.5) > 0.001 && this.camera.isPerspectiveCamera) {
            const halfH = this.currentDist * Math.tan(THREE.MathUtils.degToRad((this.camera.fov || 60) * 0.5));
            const halfW = halfH * (this.camera.aspect || 1.778);
            const offsetRight = (0.5 - this.focusRightFrac) * 2 * halfW;
            targetPivot.addScaledVector(camRight, offsetRight);
        }

        const camPos = targetPivot.clone().addScaledVector(rayDir, this.currentDist);
        this.camera.position.copy(camPos);
        this.camera.up.copy(camUp);
        this.camera.lookAt(targetPivot);
    }
}
