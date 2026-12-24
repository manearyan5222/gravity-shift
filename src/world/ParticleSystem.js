import * as THREE from '../../vendor/three.module.min.js';

/**
 * Lightweight pooled particle & shockwave burst system for gameplay feedback.
 */
export class ParticleSystem {
    constructor(scene) {
        this.scene = scene;
        this.particles = [];
        this.rings = [];
        this.particleScale = 1.0;

        this._boxGeo = new THREE.BoxGeometry(1, 1, 1);
        this._octGeo = new THREE.OctahedronGeometry(0.5, 0);
        this._ringGeo = new THREE.RingGeometry(0.75, 1.0, 28);
    }

    setQuality(quality) {
        this.particleScale = quality === 'LOW' ? 0.45 : (quality === 'MEDIUM' ? 0.75 : 1.0);
    }

    emitBurst(position, color, count = 16, speed = 5.5, size = 0.14, life = 0.55, gravityVec = null) {
        const finalCount = Math.max(2, Math.round(count * this.particleScale));
        for (let i = 0; i < finalCount; i++) {
            const mat = new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0.95,
            });
            const mesh = new THREE.Mesh(i % 2 === 0 ? this._boxGeo : this._octGeo, mat);
            mesh.position.copy(position);
            const s = size * (0.6 + Math.random() * 0.8);
            mesh.scale.setScalar(s);

            // Random direction on sphere
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const spd = speed * (0.45 + Math.random() * 0.75);
            const velocity = new THREE.Vector3(
                Math.sin(phi) * Math.cos(theta) * spd,
                Math.sin(phi) * Math.sin(theta) * spd,
                Math.cos(phi) * spd
            );

            this.scene.add(mesh);
            this.particles.push({
                mesh,
                velocity,
                gravity: gravityVec ? gravityVec.clone() : new THREE.Vector3(),
                rotSpeed: new THREE.Vector3(
                    (Math.random() - 0.5) * 8,
                    (Math.random() - 0.5) * 8,
                    (Math.random() - 0.5) * 8
                ),
                age: 0,
                life: life * (0.75 + Math.random() * 0.5),
                baseScale: s,
            });
        }
    }

    emitRing(position, normal, color, maxRadius = 3.2, life = 0.45) {
        const mat = new THREE.MeshBasicMaterial({
            color,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
        });
        const mesh = new THREE.Mesh(this._ringGeo, mat);
        mesh.position.copy(position);

        const q = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            normal.clone().normalize()
        );
        mesh.quaternion.copy(q);
        mesh.scale.setScalar(0.3);

        this.scene.add(mesh);
        this.rings.push({
            mesh,
            age: 0,
            life,
            maxRadius,
        });
    }

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.age += dt;
            if (p.age >= p.life) {
                this.scene.remove(p.mesh);
                p.mesh.material.dispose();
                this.particles.splice(i, 1);
                continue;
            }
            const t = p.age / p.life;
            p.velocity.addScaledVector(p.gravity, dt);
            p.velocity.multiplyScalar(1 - Math.min(0.9, 1.8 * dt));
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
                this.scene.remove(r.mesh);
                r.mesh.material.dispose();
                this.rings.splice(i, 1);
                continue;
            }
            const t = r.age / r.life;
            const ease = 1 - Math.pow(1 - t, 3);
            r.mesh.scale.setScalar(0.3 + ease * r.maxRadius);
            r.mesh.material.opacity = (1 - t) * 0.85;
        }
    }

    clear() {
        for (const p of this.particles) {
            this.scene.remove(p.mesh);
            p.mesh.material.dispose();
        }
        for (const r of this.rings) {
            this.scene.remove(r.mesh);
            r.mesh.material.dispose();
        }
        this.particles.length = 0;
        this.rings.length = 0;
    }
}
