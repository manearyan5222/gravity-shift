import * as THREE from '../../vendor/three.module.min.js';

/**
 * Collectible Golden Relic Coin placed in challenging risk-reward spots.
 */
export class Coin {
    constructor(scene, config, index) {
        this.scene = scene;
        this.index = index;
        this.position = new THREE.Vector3(...(config.pos || [0, 2, 0]));
        this.collectRadius = config.radius ?? 1.65;
        this.collected = false;
        this.phase = index * 1.3;

        this.group = new THREE.Group();
        this.group.position.copy(this.position);

        this._buildMesh();
        this.scene.add(this.group);
    }

    _buildMesh() {
        // Golden bevelled coin disc
        const discGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.14, 20);
        discGeo.rotateX(Math.PI * 0.5);
        const discMat = new THREE.MeshStandardMaterial({
            color: 0xfacc15,
            emissive: 0xca8a04,
            emissiveIntensity: 0.75,
            roughness: 0.18,
            metalness: 0.88,
        });
        this.disc = new THREE.Mesh(discGeo, discMat);
        this.disc.castShadow = true;
        this.group.add(this.disc);

        // Glowing diamond center inlay
        const gemGeo = new THREE.OctahedronGeometry(0.24, 0);
        const gemMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        this.gem = new THREE.Mesh(gemGeo, gemMat);
        this.group.add(this.gem);

        // Orbiting halo ring
        const haloGeo = new THREE.TorusGeometry(0.76, 0.04, 6, 24);
        const haloMat = new THREE.MeshBasicMaterial({
            color: 0xfde047,
            transparent: true,
            opacity: 0.7,
        });
        this.halo = new THREE.Mesh(haloGeo, haloMat);
        this.group.add(this.halo);
    }

    tryCollect(playerCenter) {
        if (this.collected) return false;
        if (playerCenter.distanceTo(this.position) <= this.collectRadius) {
            this.collected = true;
            this.group.visible = false;
            return true;
        }
        return false;
    }

    reset() {
        this.collected = false;
        this.group.visible = true;
    }

    update(dt, elapsed, playerCenter = null, attractRadius = 0) {
        if (this.collected) return;
        if (playerCenter && attractRadius > 0) {
            const dist = this.position.distanceTo(playerCenter);
            if (dist < attractRadius && dist > 0.1) {
                const pullDir = playerCenter.clone().sub(this.position).normalize();
                this.position.addScaledVector(pullDir, Math.min(dist, dt * 16.5));
                this.group.position.x = this.position.x;
                this.group.position.z = this.position.z;
            }
        }
        this.group.position.y = this.position.y + Math.sin(elapsed * 2.6 + this.phase) * 0.2;
        this.disc.rotation.y += dt * 2.4;
        this.gem.rotation.y -= dt * 3.0;
        this.halo.rotation.x += dt * 1.4;
        this.halo.rotation.y += dt * 1.1;
    }

    dispose() {
        this.scene.remove(this.group);
        this.group.traverse((child) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) child.material.dispose();
        });
    }
}

/**
 * Manages all collectible coins in a level.
 */
export class CoinController {
    constructor(scene) {
        this.scene = scene;
        this.coins = [];
    }

    load(coinConfigs = []) {
        this.clear();
        coinConfigs.forEach((cfg, idx) => {
            this.coins.push(new Coin(this.scene, cfg, idx));
        });
    }

    resetAll() {
        for (const c of this.coins) c.reset();
    }

    update(dt, elapsed, playerCenter, onCollect, attractRadius = 0) {
        for (const c of this.coins) {
            c.update(dt, elapsed, playerCenter, attractRadius);
            if (c.tryCollect(playerCenter) && onCollect) {
                onCollect(c);
            }
        }
    }

    getCollectedCount() {
        return this.coins.filter((c) => c.collected).length;
    }

    getTotalCount() {
        return this.coins.length;
    }

    areAllCollected() {
        return this.coins.length === 0 || this.getCollectedCount() >= this.coins.length;
    }

    getStatusText() {
        return `${this.getCollectedCount()} / ${this.getTotalCount()}`;
    }

    clear() {
        for (const c of this.coins) c.dispose();
        this.coins.length = 0;
    }
}
