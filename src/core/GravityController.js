import * as THREE from '../../vendor/three.module.min.js';

export const GRAVITY_DIRECTIONS = {
    DOWN: {
        id: 'DOWN',
        label: 'DOWN',
        blockName: 'YELLOW',
        vector: new THREE.Vector3(0, -1, 0),
        up: new THREE.Vector3(0, 1, 0),
        color: 0xfacc15,
        cssColor: '#facc15',
    },
    UP: {
        id: 'UP',
        label: 'UP',
        blockName: 'BLUE',
        vector: new THREE.Vector3(0, 1, 0),
        up: new THREE.Vector3(0, -1, 0),
        color: 0x38bdf8,
        cssColor: '#38bdf8',
    },
    LEFT: {
        id: 'LEFT',
        label: 'LEFT',
        blockName: 'PURPLE',
        vector: new THREE.Vector3(-1, 0, 0),
        up: new THREE.Vector3(1, 0, 0),
        color: 0xc084fc,
        cssColor: '#c084fc',
    },
    RIGHT: {
        id: 'RIGHT',
        label: 'RIGHT',
        blockName: 'RED',
        vector: new THREE.Vector3(1, 0, 0),
        up: new THREE.Vector3(-1, 0, 0),
        color: 0xf87171,
        cssColor: '#f87171',
    },
    FORWARD: {
        id: 'FORWARD',
        label: 'FORWARD',
        blockName: 'GREEN',
        vector: new THREE.Vector3(0, 0, -1),
        up: new THREE.Vector3(0, 0, 1),
        color: 0x4ade80,
        cssColor: '#4ade80',
    },
    BACKWARD: {
        id: 'BACKWARD',
        label: 'BACKWARD',
        blockName: 'WHITE',
        vector: new THREE.Vector3(0, 0, 1),
        up: new THREE.Vector3(0, 0, -1),
        color: 0xf8fafc,
        cssColor: '#f8fafc',
    },
};

/**
 * Reusable 6-directional gravity controller.
 * Can be attached to the player, physics cubes, or any dynamic rigid entity.
 */
export class GravityController {
    constructor({
        initialDirection = 'DOWN',
        strength = 25.0,
        alignSpeed = 9.0,
    } = {}) {
        this.strength = strength;
        this.alignSpeed = alignSpeed;

        this.directionId = initialDirection;
        this.gravityDir = new THREE.Vector3();
        this.upDir = new THREE.Vector3();

        this.currentQuat = new THREE.Quaternion();
        this.targetQuat = new THREE.Quaternion();
        this.isTransitioning = false;

        this._tempVec = new THREE.Vector3();
        this._deltaQuat = new THREE.Quaternion();
        this._fallbackAxis = new THREE.Vector3(1, 0, 0);

        this.reset(initialDirection);
    }

    reset(directionId = 'DOWN') {
        const def = GRAVITY_DIRECTIONS[directionId] || GRAVITY_DIRECTIONS.DOWN;
        this.directionId = def.id;
        this.gravityDir.copy(def.vector);
        this.upDir.copy(def.up);

        // Build canonical basis quaternion whose local +Y equals upDir
        this.targetQuat.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.upDir);
        if (this.upDir.y < -0.999) {
            // Avoid 180-degree ambiguity on initial UP gravity reset
            this.targetQuat.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
        }
        this.currentQuat.copy(this.targetQuat);
        this.isTransitioning = false;
    }

    /**
     * Smoothly switches gravity toward a new named direction or arbitrary unit vector.
     * Uses parallel transport with an explicit flipAxis for 180-degree inversions.
     */
    setDirection(directionId, flipAxis = null) {
        const def = GRAVITY_DIRECTIONS[directionId];
        if (!def) return false;
        if (this.directionId === def.id) return false;

        const oldUp = this.upDir.clone();
        const newUp = def.up.clone();

        this.directionId = def.id;
        this.gravityDir.copy(def.vector);
        this.upDir.copy(newUp);

        const dot = oldUp.dot(newUp);
        if (dot < -0.999) {
            // 180-degree flip: roll around the current forward axis so look & movement stay straight
            const axis = flipAxis
                ? flipAxis.clone().normalize()
                : new THREE.Vector3(0, 0, -1).applyQuaternion(this.targetQuat).normalize();
            if (Math.abs(axis.dot(oldUp)) > 0.9) {
                axis.set(0, 0, -1).applyQuaternion(this.targetQuat).normalize();
            }
            this._deltaQuat.setFromAxisAngle(axis, Math.PI);
        } else {
            this._deltaQuat.setFromUnitVectors(oldUp, newUp);
        }

        this.targetQuat.premultiply(this._deltaQuat).normalize();
        this.isTransitioning = true;
        return true;
    }

    /**
     * Sets an arbitrary custom gravity vector (supports configurable vector requirement).
     */
    setCustomVector(vector, flipAxis = null) {
        const len = vector.length();
        if (len < 0.0001) return false;
        const gNorm = vector.clone().divideScalar(len);
        const oldUp = this.upDir.clone();
        const newUp = gNorm.clone().negate();

        if (oldUp.distanceTo(newUp) < 0.001) return false;

        // Match named direction if aligned
        this.directionId = 'CUSTOM';
        for (const key of Object.keys(GRAVITY_DIRECTIONS)) {
            if (GRAVITY_DIRECTIONS[key].vector.distanceTo(gNorm) < 0.01) {
                this.directionId = key;
                break;
            }
        }

        this.gravityDir.copy(gNorm);
        this.upDir.copy(newUp);

        const dot = oldUp.dot(newUp);
        if (dot < -0.999) {
            const axis = flipAxis
                ? flipAxis.clone().normalize()
                : new THREE.Vector3(0, 0, -1).applyQuaternion(this.targetQuat).normalize();
            this._deltaQuat.setFromAxisAngle(axis, Math.PI);
        } else {
            this._deltaQuat.setFromUnitVectors(oldUp, newUp);
        }
        this.targetQuat.premultiply(this._deltaQuat).normalize();
        this.isTransitioning = true;
        return true;
    }

    update(dt) {
        const angle = this.currentQuat.angleTo(this.targetQuat);
        if (angle > 0.0008) {
            const t = 1 - Math.exp(-this.alignSpeed * dt);
            this.currentQuat.slerp(this.targetQuat, t);
            this.isTransitioning = true;
        } else {
            this.currentQuat.copy(this.targetQuat);
            this.isTransitioning = false;
        }
    }

    getGravityAcceleration(out = new THREE.Vector3()) {
        return out.copy(this.gravityDir).multiplyScalar(this.strength);
    }

    getCurrentUp(out = new THREE.Vector3()) {
        return out.set(0, 1, 0).applyQuaternion(this.currentQuat).normalize();
    }

    getTargetUp(out = new THREE.Vector3()) {
        return out.copy(this.upDir);
    }

    getMetadata() {
        return GRAVITY_DIRECTIONS[this.directionId] || {
            id: 'CUSTOM',
            label: 'CUSTOM',
            blockName: 'CUSTOM',
            vector: this.gravityDir,
            up: this.upDir,
            color: 0x38bdf8,
            cssColor: '#38bdf8',
        };
    }
}
