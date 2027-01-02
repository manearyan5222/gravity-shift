import * as THREE from '../../vendor/three.module.min.js';

const _zAxis = new THREE.Vector3(0, 0, 1);
const _yAxis = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3(1, 0, 0);
const _normTmp = new THREE.Vector3();
const _dirTmp = new THREE.Vector3();
const _tanA = new THREE.Vector3();
const _tanB = new THREE.Vector3();
const _posTmp = new THREE.Vector3();
const _arcTmp = new THREE.Vector3();
const _arcNext = new THREE.Vector3();
const _colorTmp = new THREE.Color();
const _whiteColor = new THREE.Color(0xffffff);

function _createSoftGlowTexture(size = 128) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.2, 'rgba(255, 255, 255, 0.82)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.25)');
    grad.addColorStop(0.82, 'rgba(255, 255, 255, 0.04)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
}

function _createEnergyRingTexture(size = 256) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    grad.addColorStop(0.56, 'rgba(255, 255, 255, 0.0)');
    grad.addColorStop(0.72, 'rgba(255, 255, 255, 0.28)');
    grad.addColorStop(0.82, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.88, 'rgba(255, 255, 255, 0.68)');
    grad.addColorStop(0.95, 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
}

/**
 * True object-pooled additive sci-fi VFX system.
 * Reuses meshes, sprites, and materials instead of allocating/disposing during gameplay,
 * eliminating shader-lookup & GC stutters while letting bloom make energy effects gleam.
 */
export class ParticleSystem {
    constructor(scene) {
        this.scene = scene;
        this.particles = [];
        this.particlePool = [];
        this.rings = [];
        this.ringPool = [];
        this.flashes = [];
        this.flashPool = [];

        this.particleScale = 1.0;
        this.maxParticles = 220;
        this.maxRings = 24;
        this.maxFlashes = 16;

        this._boxGeo = new THREE.BoxGeometry(1, 1, 1);
        this._octGeo = new THREE.OctahedronGeometry(0.5, 0);
        this._ringGeo = new THREE.PlaneGeometry(2, 2);

        this._glowTex = _createSoftGlowTexture(128);
        this._ringTex = _createEnergyRingTexture(256);
    }

    setQuality(quality) {
        if (quality === 'LOW') {
            this.particleScale = 0.4;
            this.maxParticles = 64;
            this.maxRings = 10;
            this.maxFlashes = 6;
        } else if (quality === 'MEDIUM') {
            this.particleScale = 0.72;
            this.maxParticles = 128;
            this.maxRings = 16;
            this.maxFlashes = 10;
        } else if (quality === 'ULTRA') {
            this.particleScale = 1.3;
            this.maxParticles = 320;
            this.maxRings = 32;
            this.maxFlashes = 24;
        } else {
            this.particleScale = 1.0;
            this.maxParticles = 220;
            this.maxRings = 24;
            this.maxFlashes = 16;
        }
    }

    _acquireParticle(useBox) {
        if (this.particlePool.length > 0) {
            const item = this.particlePool.pop();
            item.mesh.geometry = useBox ? this._boxGeo : this._octGeo;
            item.mesh.visible = true;
            item.mode = 'spark';
            item.delay = 0;
            item.dragRate = 1.8;
            item.baseOpacity = 0.95;
            item.baseLength = 0.14;
            item.baseWidth = 0.14;
            item.alignToVel = false;
            return item;
        }
        const mat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const mesh = new THREE.Mesh(useBox ? this._boxGeo : this._octGeo, mat);
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        return {
            mesh,
            mode: 'spark', // 'spark' | 'streak' | 'arc'
            velocity: new THREE.Vector3(),
            gravity: new THREE.Vector3(),
            rotSpeed: new THREE.Vector3(),
            arcStart: new THREE.Vector3(),
            arcCtrl: new THREE.Vector3(),
            arcEnd: new THREE.Vector3(),
            age: 0,
            delay: 0,
            life: 0.5,
            dragRate: 1.8,
            baseScale: 0.14,
            baseLength: 0.14,
            baseWidth: 0.14,
            baseOpacity: 0.95,
            alignToVel: false,
        };
    }

    _acquireRing() {
        if (this.ringPool.length > 0) {
            const item = this.ringPool.pop();
            item.mesh.visible = true;
            item.drift.set(0, 0, 0);
            item.delay = 0;
            item.startRadius = 0.25;
            item.maxRadius = 3.0;
            item.baseOpacity = 0.9;
            item.easePower = 3;
            return item;
        }
        const mat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            map: this._ringTex || null,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const mesh = new THREE.Mesh(this._ringGeo, mat);
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        return {
            mesh,
            drift: new THREE.Vector3(),
            age: 0,
            delay: 0,
            life: 0.45,
            startRadius: 0.25,
            maxRadius: 3.0,
            baseOpacity: 0.9,
            easePower: 3,
        };
    }

    _acquireFlash() {
        if (this.flashPool.length > 0) {
            const item = this.flashPool.pop();
            item.sprite.visible = true;
            return item;
        }
        const mat = new THREE.SpriteMaterial({
            color: 0xffffff,
            map: this._glowTex || null,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const sprite = new THREE.Sprite(mat);
        sprite.frustumCulled = false;
        this.scene.add(sprite);
        return {
            sprite,
            age: 0,
            life: 0.22,
            startSize: 0.6,
            endSize: 2.2,
            baseOpacity: 0.85,
        };
    }

    _emitFlash(position, color, startSize = 0.6, endSize = 2.2, life = 0.22, opacity = 0.85) {
        if (!this._glowTex || this.flashes.length >= this.maxFlashes) return;
        const f = this._acquireFlash();
        f.sprite.material.color.set(color);
        f.sprite.material.opacity = opacity;
        f.sprite.position.copy(position);
        f.sprite.scale.set(startSize, startSize, 1);
        f.age = 0;
        f.life = life;
        f.startSize = startSize;
        f.endSize = endSize;
        f.baseOpacity = opacity;
        this.flashes.push(f);
    }

    _buildOrthoBasis(normal, outA, outB) {
        _normTmp.copy(normal);
        const lenSq = _normTmp.lengthSq();
        if (lenSq < 1e-6) {
            _normTmp.set(0, 1, 0);
        } else {
            _normTmp.multiplyScalar(1 / Math.sqrt(lenSq));
        }
        const ref = Math.abs(_normTmp.y) < 0.9 ? _yAxis : _xAxis;
        outA.crossVectors(ref, _normTmp).normalize();
        outB.crossVectors(_normTmp, outA).normalize();
    }

    _pushRing(position, normal, color, startRadius, maxRadius, life, opacity = 0.9, driftVec = null, delay = 0, easePower = 3) {
        if (this.rings.length >= this.maxRings) return;
        const r = this._acquireRing();
        r.mesh.material.color.set(color);
        r.mesh.material.opacity = delay > 0 ? 0 : opacity;
        r.mesh.position.copy(position);
        _normTmp.copy(normal);
        if (_normTmp.lengthSq() < 1e-6) _normTmp.set(0, 1, 0);
        else _normTmp.normalize();
        r.mesh.quaternion.setFromUnitVectors(_zAxis, _normTmp);
        r.mesh.scale.setScalar(startRadius);
        if (driftVec) r.drift.copy(driftVec);
        r.age = 0;
        r.delay = delay;
        r.life = life;
        r.startRadius = startRadius;
        r.maxRadius = maxRadius;
        r.baseOpacity = opacity;
        r.easePower = easePower;
        this.rings.push(r);
    }

    emitBurst(position, color, count = 16, speed = 5.5, size = 0.14, life = 0.55, gravityVec = null) {
        const requested = Math.max(1, Math.round(count * this.particleScale));
        const room = Math.max(0, this.maxParticles - this.particles.length);
        const finalCount = Math.min(requested, room);
        if (finalCount <= 0) return;

        for (let i = 0; i < finalCount; i++) {
            const p = this._acquireParticle((i & 1) === 0);
            p.mesh.material.color.set(color);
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
            p.baseOpacity = 0.95;
            this.particles.push(p);
        }
    }

    emitRing(position, normal, color, maxRadius = 3.2, life = 0.45) {
        this._pushRing(position, normal, color, 0.3, maxRadius, life, 0.9, null, 0, 3);
    }

    /**
     * Stretched glowing velocity streak aligned to dirVec for speed zones, sprinting, and Aero boost.
     */
    emitDirectionalTrail(position, dirVec, color, length = 1.4, width = 0.08, life = 0.24) {
        if (this.particles.length >= this.maxParticles) return;
        _dirTmp.copy(dirVec);
        const lenSq = _dirTmp.lengthSq();
        if (lenSq < 1e-6) return;
        _dirTmp.multiplyScalar(1 / Math.sqrt(lenSq));

        const p = this._acquireParticle(false);
        p.mode = 'streak';
        p.mesh.material.color.set(color);
        p.mesh.material.opacity = 0.92;
        p.mesh.position.copy(position);
        p.mesh.quaternion.setFromUnitVectors(_zAxis, _dirTmp);
        p.mesh.scale.set(width, width, length);
        p.velocity.copy(_dirTmp).multiplyScalar(length * 2.2);
        p.gravity.set(0, 0, 0);
        p.rotSpeed.set(0, 0, 0);
        p.dragRate = 2.6;
        p.age = 0;
        p.life = life;
        p.baseWidth = width;
        p.baseLength = length;
        p.baseOpacity = 0.92;
        this.particles.push(p);
    }

    /**
     * Signature 6-axis gravity-shift VFX: dual counter-expanding rings perpendicular to upVec,
     * directional vector arrow sparks flying along -upVec, and a crisp short core flash.
     */
    emitGravityShift(origin, upVec, color = 0x38bdf8) {
        this._buildOrthoBasis(upVec, _tanA, _tanB);
        _dirTmp.copy(_normTmp); // unit upVec

        // Outer expanding energy ring drifting along +upVec
        _posTmp.copy(origin).addScaledVector(_dirTmp, 0.14);
        _arcTmp.copy(_dirTmp).multiplyScalar(1.1);
        this._pushRing(_posTmp, _dirTmp, color, 0.25, 4.2, 0.48, 0.95, _arcTmp, 0, 3);

        // Counter-expanding/contracting bright lock-in ring drifting along -upVec
        _colorTmp.set(color).lerp(_whiteColor, 0.52);
        _posTmp.copy(origin).addScaledVector(_dirTmp, -0.16);
        _arcTmp.copy(_dirTmp).multiplyScalar(-1.6);
        this._pushRing(_posTmp, _dirTmp, _colorTmp, 2.75, 0.35, 0.36, 0.85, _arcTmp, 0, 2);

        // Crisp core energy flash
        this._emitFlash(origin, _colorTmp, 0.9, 3.3, 0.24, 0.9);

        // Directional vector arrow sparks accelerating along -upVec (new gravity pull)
        const requested = Math.max(4, Math.round(12 * this.particleScale));
        const room = Math.max(0, this.maxParticles - this.particles.length);
        const count = Math.min(requested, room);
        for (let i = 0; i < count; i++) {
            const p = this._acquireParticle(false);
            p.mode = 'streak';
            const ang = (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
            const ringR = 0.45 + Math.random() * 0.85;
            _posTmp.copy(origin)
                .addScaledVector(_tanA, Math.cos(ang) * ringR)
                .addScaledVector(_tanB, Math.sin(ang) * ringR)
                .addScaledVector(_dirTmp, (Math.random() - 0.3) * 0.9);

            p.mesh.position.copy(_posTmp);
            _arcTmp.copy(_dirTmp).negate();
            p.mesh.quaternion.setFromUnitVectors(_zAxis, _arcTmp);
            const w = 0.08 + Math.random() * 0.04;
            const len = 0.9 + Math.random() * 0.65;
            p.mesh.scale.set(w, w, len);
            p.mesh.material.color.set(i % 3 === 0 ? _colorTmp : color);
            p.mesh.material.opacity = 0.95;

            const spd = 9.0 + Math.random() * 5.0;
            p.velocity.copy(_arcTmp).multiplyScalar(spd);
            p.gravity.copy(_arcTmp).multiplyScalar(8.0);
            p.rotSpeed.set(0, 0, 0);
            p.dragRate = 0.5;
            p.age = 0;
            p.life = 0.28 + Math.random() * 0.14;
            p.baseWidth = w;
            p.baseLength = len;
            p.baseOpacity = 0.95;
            this.particles.push(p);
        }
    }

    /**
     * Focused boot thruster flame sparks + soft expanding ion takeoff ring aligned to upVec.
     */
    emitJumpBoost(footPos, upVec, color = 0x38bdf8) {
        this._buildOrthoBasis(upVec, _tanA, _tanB);
        _dirTmp.copy(_normTmp);

        // Takeoff ion ring just above surface
        _posTmp.copy(footPos).addScaledVector(_dirTmp, 0.08);
        this._pushRing(_posTmp, _dirTmp, color, 0.22, 2.05, 0.34, 0.85, null, 0, 3);

        // Bright thruster ignition core flash
        _colorTmp.set(color).lerp(_whiteColor, 0.55);
        this._emitFlash(_posTmp, _colorTmp, 0.45, 1.45, 0.17, 0.8);

        // Focused jet sparks blasting down along -upVec
        const requested = Math.max(3, Math.round(12 * this.particleScale));
        const room = Math.max(0, this.maxParticles - this.particles.length);
        const count = Math.min(requested, room);
        for (let i = 0; i < count; i++) {
            const p = this._acquireParticle(false);
            p.mode = 'streak';
            const ang = Math.random() * Math.PI * 2;
            const spreadR = 0.08 + Math.random() * 0.24;
            p.mesh.position.copy(footPos)
                .addScaledVector(_tanA, Math.cos(ang) * spreadR)
                .addScaledVector(_tanB, Math.sin(ang) * spreadR);

            const radialSpread = 0.22 + Math.random() * 0.3;
            _arcTmp.copy(_dirTmp).negate()
                .addScaledVector(_tanA, Math.cos(ang) * radialSpread)
                .addScaledVector(_tanB, Math.sin(ang) * radialSpread)
                .normalize();

            const w = 0.07 + Math.random() * 0.05;
            const len = 0.38 + Math.random() * 0.34;
            p.mesh.quaternion.setFromUnitVectors(_zAxis, _arcTmp);
            p.mesh.scale.set(w, w, len);
            p.mesh.material.color.set(i < count * 0.35 ? _colorTmp : color);
            p.mesh.material.opacity = 0.96;

            const spd = 4.6 + Math.random() * 4.2;
            p.velocity.copy(_arcTmp).multiplyScalar(spd);
            p.gravity.copy(_dirTmp).multiplyScalar(-3.8);
            p.rotSpeed.set(0, 0, 0);
            p.dragRate = 2.6;
            p.age = 0;
            p.life = 0.2 + Math.random() * 0.16;
            p.baseWidth = w;
            p.baseLength = len;
            p.baseOpacity = 0.96;
            this.particles.push(p);
        }
    }

    /**
     * Gravity-aligned landing shockwave ring + radial dust/spark chips skimming along the surface.
     */
    emitLandingRing(footPos, upVec, intensity = 1.0, color = 0xe0f2fe) {
        const power = Math.max(0.35, Math.min(1.6, Number(intensity) || 1.0));
        this._buildOrthoBasis(upVec, _tanA, _tanB);
        _dirTmp.copy(_normTmp);

        _posTmp.copy(footPos).addScaledVector(_dirTmp, 0.07);
        const maxR = 1.65 + power * 1.35;
        this._pushRing(_posTmp, _dirTmp, color, 0.22, maxR, 0.36 + power * 0.1, Math.min(0.95, 0.55 + power * 0.28), null, 0, 3);
        if (power >= 0.75) {
            this._pushRing(_posTmp, _dirTmp, color, 0.18, maxR * 1.35, 0.48, 0.48, null, 0.04, 2);
        }

        const requested = Math.max(3, Math.round((7 + power * 7) * this.particleScale));
        const room = Math.max(0, this.maxParticles - this.particles.length);
        const count = Math.min(requested, room);
        for (let i = 0; i < count; i++) {
            const p = this._acquireParticle((i & 1) === 0);
            const ang = (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
            const startR = 0.16 + Math.random() * 0.16;
            p.mesh.position.copy(_posTmp)
                .addScaledVector(_tanA, Math.cos(ang) * startR)
                .addScaledVector(_tanB, Math.sin(ang) * startR);
            const s = (0.075 + Math.random() * 0.065) * (0.75 + power * 0.25);
            p.mesh.scale.setScalar(s);
            p.mesh.material.color.set(color);
            p.mesh.material.opacity = 0.85;

            const horizSpd = (2.6 + Math.random() * 2.8) * (0.7 + power * 0.35);
            p.velocity.copy(_tanA).multiplyScalar(Math.cos(ang) * horizSpd)
                .addScaledVector(_tanB, Math.sin(ang) * horizSpd)
                .addScaledVector(_dirTmp, 0.85 + Math.random() * 1.6 * power);
            p.gravity.copy(_dirTmp).multiplyScalar(-7.5);
            p.rotSpeed.set(
                (Math.random() - 0.5) * 10,
                (Math.random() - 0.5) * 10,
                (Math.random() - 0.5) * 10
            );
            p.dragRate = 2.8;
            p.age = 0;
            p.life = 0.28 + Math.random() * 0.18;
            p.baseScale = s;
            p.baseOpacity = 0.85;
            this.particles.push(p);
        }
    }

    /**
     * Curved golden spark particles arcing smoothly from a pulled coin toward the player.
     */
    emitMagnetArc(fromPos, toPos, color = 0xfacc15) {
        const requested = Math.max(1, Math.round(2 * this.particleScale));
        const room = Math.max(0, this.maxParticles - this.particles.length);
        const count = Math.min(requested, room);
        if (count <= 0) return;

        _dirTmp.copy(toPos).sub(fromPos);
        const dist = _dirTmp.length();
        if (dist < 0.12) return;
        this._buildOrthoBasis(_dirTmp, _tanA, _tanB);

        _colorTmp.set(color).lerp(_whiteColor, 0.45);
        for (let i = 0; i < count; i++) {
            const p = this._acquireParticle(false);
            p.mode = 'arc';
            p.arcStart.copy(fromPos);
            p.arcEnd.copy(toPos);

            const swirl = Math.random() * Math.PI * 2;
            const bow = Math.min(2.4, Math.max(0.55, dist * 0.34)) * (0.6 + Math.random() * 0.65);
            p.arcCtrl.copy(fromPos).lerp(toPos, 0.45 + (Math.random() - 0.5) * 0.18)
                .addScaledVector(_tanA, Math.cos(swirl) * bow)
                .addScaledVector(_tanB, Math.sin(swirl) * bow);

            p.mesh.position.copy(fromPos);
            p.mesh.material.color.set(i === 0 ? color : _colorTmp);
            p.mesh.material.opacity = 0.96;
            const w = 0.065 + Math.random() * 0.035;
            const len = 0.36 + Math.random() * 0.28;
            p.baseWidth = w;
            p.baseLength = len;
            p.mesh.scale.set(w, w, len);
            p.age = 0;
            p.life = 0.24 + Math.random() * 0.12;
            p.baseOpacity = 0.96;
            this.particles.push(p);
        }
    }

    /**
     * Expanding translucent energy pulse ring/burst for shield absorb, damage, or respawn.
     */
    emitSuitPulse(centerPos, color = 0x38bdf8, radius = 1.6) {
        const r = Math.max(0.6, Number(radius) || 1.6);
        _colorTmp.set(color).lerp(_whiteColor, 0.4);

        // Equatorial + tilted crossed pulse rings for 3D volumetric read
        this._pushRing(centerPos, _yAxis, color, r * 0.22, r * 1.25, 0.42, 0.9, null, 0, 3);
        _normTmp.set(0.45, 0.85, 0.25).normalize();
        this._pushRing(centerPos, _normTmp, _colorTmp, r * 0.18, r * 1.05, 0.34, 0.72, null, 0.03, 2);

        this._emitFlash(centerPos, _colorTmp, r * 0.55, r * 1.9, 0.28, 0.85);
        this.emitBurst(centerPos, color, 14, r * 3.4, 0.11, 0.36, null);
    }

    update(dt) {
        if (dt <= 0) return;

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.age += dt;
            if (p.age >= p.life) {
                p.mesh.visible = false;
                this.particlePool.push(p);
                const last = this.particles.pop();
                if (i < this.particles.length) this.particles[i] = last;
                continue;
            }
            const t = p.age / p.life;

            if (p.mode === 'arc') {
                const inv = 1 - t;
                const inv2 = inv * inv;
                const t2 = t * t;
                const twoInvT = 2 * inv * t;
                _arcTmp.set(
                    inv2 * p.arcStart.x + twoInvT * p.arcCtrl.x + t2 * p.arcEnd.x,
                    inv2 * p.arcStart.y + twoInvT * p.arcCtrl.y + t2 * p.arcEnd.y,
                    inv2 * p.arcStart.z + twoInvT * p.arcCtrl.z + t2 * p.arcEnd.z
                );
                // Instantaneous quadratic Bezier derivative for tangent alignment
                _arcNext.set(
                    2 * inv * (p.arcCtrl.x - p.arcStart.x) + 2 * t * (p.arcEnd.x - p.arcCtrl.x),
                    2 * inv * (p.arcCtrl.y - p.arcStart.y) + 2 * t * (p.arcEnd.y - p.arcCtrl.y),
                    2 * inv * (p.arcCtrl.z - p.arcStart.z) + 2 * t * (p.arcEnd.z - p.arcCtrl.z)
                );
                p.mesh.position.copy(_arcTmp);
                if (_arcNext.lengthSq() > 1e-6) {
                    _arcNext.normalize();
                    p.mesh.quaternion.setFromUnitVectors(_zAxis, _arcNext);
                }
                const fade = Math.sin(t * Math.PI);
                p.mesh.scale.set(
                    p.baseWidth * (0.4 + fade * 0.75),
                    p.baseWidth * (0.4 + fade * 0.75),
                    p.baseLength * (0.55 + fade * 0.65)
                );
                p.mesh.material.opacity = fade * p.baseOpacity;
                continue;
            }

            const drag = 1 - Math.min(0.92, p.dragRate * dt);
            p.velocity.addScaledVector(p.gravity, dt);
            p.velocity.multiplyScalar(drag);
            p.mesh.position.addScaledVector(p.velocity, dt);

            if (p.mode === 'streak') {
                const shrink = 1 - t;
                p.mesh.scale.set(
                    p.baseWidth * (0.25 + shrink * 0.85),
                    p.baseWidth * (0.25 + shrink * 0.85),
                    p.baseLength * (0.35 + shrink * 0.75)
                );
                p.mesh.material.opacity = shrink * shrink * p.baseOpacity;
            } else {
                p.mesh.rotation.x += p.rotSpeed.x * dt;
                p.mesh.rotation.y += p.rotSpeed.y * dt;
                p.mesh.rotation.z += p.rotSpeed.z * dt;
                p.mesh.scale.setScalar(p.baseScale * (1 - t * 0.85));
                p.mesh.material.opacity = (1 - t) * p.baseOpacity;
            }
        }

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            if (r.delay > 0) {
                r.delay -= dt;
                continue;
            }
            r.age += dt;
            if (r.age >= r.life) {
                r.mesh.visible = false;
                this.ringPool.push(r);
                const last = this.rings.pop();
                if (i < this.rings.length) this.rings[i] = last;
                continue;
            }
            const t = r.age / r.life;
            const ease = 1 - Math.pow(1 - t, r.easePower);
            r.mesh.position.addScaledVector(r.drift, dt);
            const curRadius = r.startRadius + ease * (r.maxRadius - r.startRadius);
            r.mesh.scale.setScalar(Math.max(0.05, curRadius));
            r.mesh.material.opacity = (1 - t) * (1 - t * 0.3) * r.baseOpacity;
        }

        for (let i = this.flashes.length - 1; i >= 0; i--) {
            const f = this.flashes[i];
            f.age += dt;
            if (f.age >= f.life) {
                f.sprite.visible = false;
                this.flashPool.push(f);
                const last = this.flashes.pop();
                if (i < this.flashes.length) this.flashes[i] = last;
                continue;
            }
            const t = f.age / f.life;
            const ease = 1 - Math.pow(1 - t, 2);
            const sz = f.startSize + ease * (f.endSize - f.startSize);
            f.sprite.scale.set(sz, sz, 1);
            f.sprite.material.opacity = (1 - t) * (1 - t) * f.baseOpacity;
        }
    }

    getActiveCount() {
        return this.particles.length + this.rings.length + this.flashes.length;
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
        for (const f of this.flashes) {
            f.sprite.visible = false;
            this.flashPool.push(f);
        }
        this.particles.length = 0;
        this.rings.length = 0;
        this.flashes.length = 0;
    }
}
