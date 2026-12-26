import * as THREE from '../../vendor/three.module.min.js';

const _zAxis = new THREE.Vector3(0, 0, 1);
const _normTmp = new THREE.Vector3();

/**
 * True object-pooled particle & shockwave burst system.
 * Reuses meshes & materials instead of allocating/disposing every jump, landing, or jetpack tick,
 * eliminating shader-lookup & GC stutters on low-end laptops and Android WebViews.
 */
export class ParticleSystem {
    constructor(scene) {
        this.scene = scene;
        this.particles = [];
        this.particlePool = [];
        this.rings = [];
        this.ringPool = [];
        this.particleScale = 1.0;
        this.maxParticles = 140;
        this.maxRings = 16;

        this._boxGeo = new THREE.BoxGeometry(1, 1, 1);
        this._octGeo = new THREE.OctahedronGeometry(0.5, 0);
        this._ringGeo = new THREE.RingGeometry(0.75, 1.0, 24);
    }

    setQuality(quality) {
        if (quality === 'LOW') {
            this.particleScale = 0.4;
            this.maxParticles = 48;
            this.maxRings = 8;
        } else if (quality === 'MEDIUM') {
            this.particleScale = 0.72;
            this.maxParticles = 96;
            this.maxRings = 12;
        } else {
            this.particleScale = 1.0;
            this.maxParticles = 160;
            this.maxRings = 16;
        }
    }

    _acquireParticle(useBox) {
        if (this.particlePool.length > 0) {
            const item = this.particlePool.pop();
            item.mesh.geometry = useBox ? this._boxGeo : this._octGeo;
            item.mesh.visible = true;
            return item;
        }
        const mat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.95,
            depthWrite: false,
        });
        const mesh = new THREE.Mesh(useBox ? this._boxGeo : this._octGeo, mat);
        this.scene.add(mesh);
        return {
            mesh,
            velocity: new THREE.Vector3(),
            gravity: new THREE.Vector3(),
            rotSpeed: new THREE.Vector3(),
            age: 0,
            life: 0.5,
            baseScale: 0.14,
        };
    }

    _acquireRing() {
        if (this.ringPool.length > 0) {
            const item = this.ringPool.pop();
            item.mesh.visible = true;
            return item;
        }
        const mat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
        });
        const mesh = new THREE.Mesh(this._ringGeo, mat);
        this.scene.add(mesh);
        return {
            mesh,
            age: 0,
            life: 0.45,
            maxRadius: 3.0,
        };
    }

    emitBurst(position, color, count = 16, speed = 5.5, size = 0.14, life = 0.55, gravityVec = null) {
        const requested = Math.max(1, Math.round(count * this.particleScale));
        const room = Math.max(0, this.maxParticles - this.particles.length);
        const finalCount = Math.min(requested, room);
        if (finalCount <= 0) return;

        for (let i = 0; i < finalCount; i++) {
            const p = this._acquireParticle((i & 1) === 0);
            p.mesh.material.color.setHex(color);
            p.mesh.material.opacity = 0.95;
            p.mesh.position.copy(position);
            const s = size * (0.65 + Math.random() * 0.7);
            p.mesh.scale.setScalar(s);

            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const spd = speed * (0.45 + Math.random() * 0.75);
            p.velocity.set(
                Math.sin(phi) * Math.cos(theta) * spd,
                Math.sin(phi) * Math.sin(theta) * spd,
                Math.cos(phi) * spd
            );
            if (gravityVec) p.gravity.copy(gravityVec);
            else p.gravity.set(0, 0, 0);
            p.rotSpeed.set(
                (Math.random() - 0.5) * 8,
                (Math.random() - 0.5) * 8,
                (Math.random() - 0.5) * 8
            );
            p.age = 0;
            p.life = life * (0.75 + Math.random() * 0.45);
            p.baseScale = s;
            this.particles.push(p);
        }
    }

    emitRing(position, normal, color, maxRadius = 3.2, life = 0.45) {
        if (this.rings.length >= this.maxRings) return;
        const r = this._acquireRing();
        r.mesh.material.color.setHex(color);
        r.mesh.material.opacity = 0.9;
        r.mesh.position.copy(position);

        _normTmp.copy(normal).normalize();
        r.mesh.quaternion.setFromUnitVectors(_zAxis, _normTmp);
        r.mesh.scale.setScalar(0.3);
        r.age = 0;
        r.life = life;
        r.maxRadius = maxRadius;
        this.rings.push(r);
    }

    update(dt) {
        const drag = 1 - Math.min(0.9, 1.8 * dt);
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.age += dt;
            if (p.age >= p.life) {
                p.mesh.visible = false;
                this.particlePool.push(p);
                // O(1) swap-remove instead of splice
                const last = this.particles.pop();
                if (i < this.particles.length) this.particles[i] = last;
                continue;
            }
            const t = p.age / p.life;
            p.velocity.addScaledVector(p.gravity, dt);
            p.velocity.multiplyScalar(drag);
            p.mesh.position.addScaledVector(p.velocity, dt);
            p.mesh.rotation.x += p.rotSpeed.x * dt;
            p.mesh.rotation.y += p.rotSpeed.y * dt;
            p.mesh.rotation.z += p.rotSpeed.z * dt;
            p.mesh.scale.setScalar(p.baseScale * (1 - t * 0.85));
            p.mesh.material.opacity = 1 - t;
        }

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.age += dt;
            if (r.age >= r.life) {
                r.mesh.visible = false;
                this.ringPool.push(r);
                const last = this.rings.pop();
                if (i < this.rings.length) this.rings[i] = last;
                continue;
            }
            const t = r.age / r.life;
            const ease = 1 - Math.pow(1 - t, 3);
            r.mesh.scale.setScalar(0.3 + ease * r.maxRadius);
            r.mesh.material.opacity = (1 - t) * 0.85;
        }
    }

    getActiveCount() {
        return this.particles.length + this.rings.length;
    }

    clear() {
        for (const p of this.particles) {
            p.mesh.visible = false;
            this.particlePool.push(p);
        }
        for (const r of this.rings) {
            r.mesh.visible = false;
            this.ringPool.push(r);
        }
        this.particles.length = 0;
        this.rings.length = 0;
    }
}
