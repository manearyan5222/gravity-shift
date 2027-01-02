import * as THREE from '../../vendor/three.module.min.js';

const _pullDir = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _tiltAxis = new THREE.Vector3();
const _tiltQuat = new THREE.Quaternion();
const _identityQuat = new THREE.Quaternion();

/**
 * Intricate rotating Collectible Energy Core placed in challenging risk-reward spots.
 */
export class Coin {
    constructor(scene, config, index, materialLib = null) {
        this.scene = scene;
        this.materialLib = materialLib;
        this.index = index;
        this.position = new THREE.Vector3(...(config.pos || [0, 2, 0]));
        this.originPosition = this.position.clone();
        this.baseY = this.position.y;
        this.collectRadius = config.radius ?? 1.65;
        this.collected = false;
        this.phase = index * 1.3;
        this._pullSpeed = 0;
        this._pullTimer = 0;

        this.group = new THREE.Group();
        this.group.position.copy(this.position);

        this._buildMesh();
        this.scene.add(this.group);
    }

    _batchStaticGroup(grp) {
        const buckets = new Map();
        const remove = [];
        for (const ch of grp.children) {
            if (!ch.isMesh || !ch.material || Array.isArray(ch.material)) continue;
            const g = ch.geometry;
            if (!g?.attributes?.position || !g?.attributes?.normal) continue;
            if (!buckets.has(ch.material)) buckets.set(ch.material, []);
            buckets.get(ch.material).push(ch);
        }
        const vp = new THREE.Vector3();
        const vn = new THREE.Vector3();
        const nm = new THREE.Matrix3();
        for (const [mat, list] of buckets.entries()) {
            if (list.length < 2) continue;
            let total = 0;
            for (const m of list) total += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count;
            const pos = new Float32Array(total * 3);
            const nor = new Float32Array(total * 3);
            let off = 0;
            let castAny = false;
            for (const m of list) {
                m.updateMatrix();
                nm.getNormalMatrix(m.matrix);
                if (m.castShadow) castAny = true;
                const g = m.geometry;
                const pA = g.attributes.position;
                const nA = g.attributes.normal;
                const idx = g.index;
                const n = idx ? idx.count : pA.count;
                for (let i = 0; i < n; i++) {
                    const vi = idx ? idx.getX(i) : i;
                    vp.fromBufferAttribute(pA, vi).applyMatrix4(m.matrix);
                    vn.fromBufferAttribute(nA, vi).applyMatrix3(nm).normalize();
                    const o = (off + i) * 3;
                    pos[o] = vp.x; pos[o + 1] = vp.y; pos[o + 2] = vp.z;
                    nor[o] = vn.x; nor[o + 1] = vn.y; nor[o + 2] = vn.z;
                }
                off += n;
                remove.push(m);
            }
            const mg = new THREE.BufferGeometry();
            mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
            mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
            const mm = new THREE.Mesh(mg, mat);
            mm.castShadow = castAny;
            grp.add(mm);
        }
        const mergedGeos = new Set();
        for (const m of remove) {
            mergedGeos.add(m.geometry);
            grp.remove(m);
        }
        mergedGeos.forEach((g) => g.dispose());
    }

    _buildMesh() {
        // Spinner wrapper so magnet tilt applies cleanly to the outer group while housing spins
        this.coreSpinner = new THREE.Group();
        this.group.add(this.coreSpinner);

        // 1. Chamfered brushed-titanium/gold outer housing ring
        const housingMat = new THREE.MeshStandardMaterial({
            color: 0xd8d3c8,
            emissive: 0x78350f,
            emissiveIntensity: 0.22,
            metalness: 0.94,
            roughness: 0.22,
            envMapIntensity: 1.5,
        });
        const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.068, 12, 32), housingMat);
        outerRing.castShadow = true;
        this.coreSpinner.add(outerRing);

        // 4 cardinal rivet tabs locking the outer housing
        const tabGeo = new THREE.BoxGeometry(0.14, 0.12, 0.18);
        const tabMat = new THREE.MeshStandardMaterial({
            color: 0xfde68a,
            emissive: 0xb45309,
            emissiveIntensity: 0.35,
            metalness: 0.96,
            roughness: 0.16,
        });
        for (let i = 0; i < 4; i++) {
            const ang = (i * Math.PI) * 0.5;
            const tab = new THREE.Mesh(tabGeo, tabMat);
            tab.position.set(Math.cos(ang) * 0.57, Math.sin(ang) * 0.57, 0);
            tab.rotation.z = ang;
            this.coreSpinner.add(tab);
        }

        // 2. Grooved radiant gold turbine bezel
        const goldMat = new THREE.MeshStandardMaterial({
            color: 0xfacc15,
            emissive: 0xd97706,
            emissiveIntensity: 0.85,
            metalness: 0.96,
            roughness: 0.13,
            envMapIntensity: 1.6,
        });
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.046, 10, 28), goldMat);
        this.coreSpinner.add(bezel);

        // Recessed front/back twin bevel collars
        const collarGeo = new THREE.TorusGeometry(0.49, 0.022, 8, 28);
        const collarF = new THREE.Mesh(collarGeo, goldMat);
        collarF.position.z = 0.042;
        const collarB = new THREE.Mesh(collarGeo, goldMat);
        collarB.position.z = -0.042;
        this.coreSpinner.add(collarF, collarB);

        // 8 radial turbine vanes bridging bezel to core aperture
        const vaneGeo = new THREE.BoxGeometry(0.055, 0.145, 0.052);
        for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI) * 0.25;
            const vane = new THREE.Mesh(vaneGeo, goldMat);
            vane.position.set(Math.cos(ang) * 0.36, Math.sin(ang) * 0.36, 0);
            vane.rotation.z = ang + 0.32;
            vane.rotation.y = 0.38;
            this.coreSpinner.add(vane);
        }

        // 3. Faceted octahedron crystalline star-core pulsing warm white-gold
        this.gemMat = new THREE.MeshStandardMaterial({
            color: 0xfffbeb,
            emissive: 0xfde047,
            emissiveIntensity: 1.45,
            metalness: 0.15,
            roughness: 0.08,
            flatShading: true,
        });
        this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), this.gemMat);
        this.group.add(this.gem);

        // Inner crisp bright star diamond
        this.gemCore = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.13, 0),
            new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        this.gemCore.rotation.set(Math.PI * 0.25, Math.PI * 0.25, 0);
        this.gem.add(this.gemCore);

        // 4. Dual counter-tilted thin orbiting energy gyro rings
        this.halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.76, 0.024, 8, 36),
            new THREE.MeshBasicMaterial({
                color: 0xfde047,
                transparent: true,
                opacity: 0.85,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        this.halo.rotation.set(0.55, 0.2, 0.35);
        this.group.add(this.halo);

        this.haloOuter = new THREE.Mesh(
            new THREE.TorusGeometry(0.89, 0.018, 8, 36),
            new THREE.MeshBasicMaterial({
                color: 0xfef9c3,
                transparent: true,
                opacity: 0.58,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        this.haloOuter.rotation.set(-0.62, -0.3, -0.45);
        this.group.add(this.haloOuter);

        // Batch static metallic children inside coreSpinner per material (15 meshes -> 3 draw calls!)
        this._batchStaticGroup(this.coreSpinner);

        // 5. Soft additive halo flare sprite (uses MaterialLibrary starFlare when available)
        const flareTex = this.materialLib?.textures?.starFlare;
        if (flareTex) {
            this.flare = new THREE.Sprite(
                new THREE.SpriteMaterial({
                    map: flareTex,
                    color: 0xfde047,
                    transparent: true,
                    opacity: 0.65,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                })
            );
            this.flare.scale.set(2.9, 2.9, 1);
            this.group.add(this.flare);
        } else {
            this.flare = null;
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
        this.position.copy(this.originPosition);
        this.baseY = this.originPosition.y;
        this.group.position.copy(this.originPosition);
        this.group.quaternion.copy(_identityQuat);
        this._pullSpeed = 0;
        this._pullTimer = 0;
        this.group.visible = true;
    }

    update(dt, elapsed, playerCenter = null, attractRadius = 0, onMagnetPull = null) {
        if (this.collected) return;

        let isPulled = false;
        if (playerCenter && attractRadius > 0) {
            const distSq = this.position.distanceToSquared(playerCenter);
            if (distSq < attractRadius * attractRadius && distSq > 0.01) {
                isPulled = true;
                const dist = Math.sqrt(distSq);
                _pullDir.copy(playerCenter).sub(this.position).multiplyScalar(1 / dist);

                const closeness = 1 - dist / attractRadius;
                this._pullSpeed = Math.min(24.0, Math.max(13.5, this._pullSpeed + dt * 36.0));
                const step = Math.min(dist, dt * this._pullSpeed * (1 + closeness * 0.75));
                this.position.addScaledVector(_pullDir, step);
                this.group.position.x = this.position.x;
                this.baseY = this.position.y;
                this.group.position.z = this.position.z;

                // Lean gently along the pull vector
                _tiltAxis.crossVectors(_worldUp, _pullDir);
                if (_tiltAxis.lengthSq() > 1e-5) {
                    _tiltAxis.normalize();
                    _tiltQuat.setFromAxisAngle(_tiltAxis, 0.35 + closeness * 0.35);
                    this.group.quaternion.slerp(_tiltQuat, 1 - Math.exp(-10 * dt));
                }

                // Throttled curved golden magnet trail callback (~every 0.07s per pulled coin)
                this._pullTimer -= dt;
                if (this._pullTimer <= 0 && onMagnetPull) {
                    this._pullTimer = 0.07;
                    onMagnetPull(this.position, playerCenter);
                }
            }
        }

        if (!isPulled) {
            this._pullSpeed = Math.max(0, this._pullSpeed - dt * 28.0);
            this._pullTimer = 0;
            this.group.quaternion.slerp(_identityQuat, 1 - Math.exp(-6 * dt));
        }

        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.4 + this.phase);
        this.group.position.y = this.baseY + Math.sin(elapsed * 2.6 + this.phase) * 0.22;

        const spinBoost = isPulled ? 2.4 : 1.0;
        this.coreSpinner.rotation.y += dt * 2.2 * spinBoost;
        this.gem.rotation.y -= dt * 3.1 * spinBoost;
        this.gem.rotation.x += dt * 1.1;
        this.gem.scale.setScalar(0.92 + pulse * 0.16);
        this.gemMat.emissiveIntensity = 1.15 + pulse * 0.75;

        this.halo.rotation.x += dt * 1.65 * spinBoost;
        this.halo.rotation.y += dt * 1.15 * spinBoost;
        this.haloOuter.rotation.x -= dt * 1.1 * spinBoost;
        this.haloOuter.rotation.z += dt * 1.45 * spinBoost;

        if (this.flare) {
            const fScale = 2.65 + pulse * 0.55 + (isPulled ? 0.45 : 0);
            this.flare.scale.set(fScale, fScale, 1);
            this.flare.material.opacity = 0.52 + pulse * 0.22;
        }
    }

    dispose() {
        this.scene.remove(this.group);
        this.group.traverse((child) => {
            if (child.geometry && !child.isSprite) child.geometry.dispose();
            if (child.material) child.material.dispose();
        });
    }
}

/**
 * Manages all collectible energy cores in a level.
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

    reset() {
        this.resetAll();
    }

    update(dt, elapsed, playerCenter, onCollect, attractRadius = 0, onMagnetPull = null) {
        for (const c of this.coins) {
            c.update(dt, elapsed, playerCenter, attractRadius, onMagnetPull);
            if (c.tryCollect(playerCenter) && onCollect) {
                onCollect(c);
            }
        }
    }

    getCollectedCount() {
        let count = 0;
        for (let i = 0; i < this.coins.length; i++) {
            if (this.coins[i].collected) count++;
        }
        return count;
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
