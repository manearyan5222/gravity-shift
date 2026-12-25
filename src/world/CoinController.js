import * as THREE from '../../vendor/three.module.min.js';

/**
 * Collectible Golden Relic Coin placed in challenging risk-reward spots.
 */
export class Coin {
    constructor(scene, config, index, materialLib = null) {
        this.scene = scene;
        this.materialLib = materialLib;
        this.index = index;
        this.position = new THREE.Vector3(...(config.pos || [0, 2, 0]));
        this.baseY = this.position.y;
        this.collectRadius = config.radius ?? 1.65;
        this.collected = false;
        this.phase = index * 1.3;

        this.group = new THREE.Group();
        this.group.position.copy(this.position);

        this._buildMesh();
        this.scene.add(this.group);
    }

    _buildMesh() {
        // Sculpted golden metallic relic medallion + raised torus bezel
        const discGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.14, 24);
        discGeo.rotateX(Math.PI * 0.5);
        const discMat = new THREE.MeshStandardMaterial({
            color: 0xfacc15,
            emissive: 0xd97706,
            emissiveIntensity: 0.72,
            roughness: 0.14,
            metalness: 0.92,
            envMapIntensity: 1.5,
        });
        this.disc = new THREE.Mesh(discGeo, discMat);
        this.disc.castShadow = true;
        this.group.add(this.disc);

        const bezel = new THREE.Mesh(
            new THREE.TorusGeometry(0.54, 0.065, 10, 28),
            new THREE.MeshStandardMaterial({
                color: 0xfef08a,
                emissive: 0xf59e0b,
                emissiveIntensity: 0.65,
                metalness: 0.95,
                roughness: 0.12,
            })
        );
        this.disc.add(bezel);

        // Glowing radiant crystal inlay
        this.gem = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.24, 0),
            new THREE.MeshBasicMaterial({ color: 0xfefce8 })
        );
        this.group.add(this.gem);

        // Orbiting halo ring
        this.halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.8, 0.045, 8, 28),
            new THREE.MeshBasicMaterial({
                color: 0xfde047,
                transparent: true,
                opacity: 0.85,
            })
        );
        this.group.add(this.halo);

        // Warm additive diffraction flare sprite so relics gleam across vistas
        const flareTex = this.materialLib?.textures?.starFlare;
        if (flareTex) {
            const flare = new THREE.Sprite(
                new THREE.SpriteMaterial({
                    map: flareTex,
                    color: 0xfde047,
                    transparent: true,
                    opacity: 0.62,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                })
            );
            flare.scale.set(2.8, 2.8, 1);
            this.group.add(flare);
        }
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
                this.baseY = this.position.y;
                this.group.position.z = this.position.z;
            }
        }
        this.group.position.y = this.baseY + Math.sin(elapsed * 2.6 + this.phase) * 0.22;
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
    constructor(scene, materialLib = null) {
        this.scene = scene;
        this.materialLib = materialLib;
        this.coins = [];
    }

    load(coinConfigs = []) {
        this.clear();
        coinConfigs.forEach((cfg, idx) => {
            this.coins.push(new Coin(this.scene, cfg, idx, this.materialLib));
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
