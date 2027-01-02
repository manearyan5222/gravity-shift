import * as THREE from '../../vendor/three.module.min.js';

export const POWERUP_TYPES = {
    SHIELD: {
        id: 'SHIELD',
        label: 'SHIELD ORB',
        desc: 'Absorbs 1 hazard hit',
        color: 0x38bdf8,
        cssColor: '#38bdf8',
        duration: 0, // Persistent until consumed
    },
    AERO: {
        id: 'AERO',
        label: 'AERO BOOST',
        desc: '+22% Jump & Air Control (8s)',
        color: 0x4ade80,
        cssColor: '#4ade80',
        duration: 8.0,
    },
    MAGNET: {
        id: 'MAGNET',
        label: 'COIN MAGNET',
        desc: 'Pulls nearby coins (10s)',
        color: 0xfacc15,
        cssColor: '#facc15',
        duration: 10.0,
    },
};

function _createFresnelMaterial(colorHex, opacity = 0.72, power = 2.6, hexGrid = 0.0) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(colorHex) },
            uTime: { value: 0 },
            uOpacity: { value: opacity },
            uPower: { value: power },
            uHexGrid: { value: hexGrid },
        },
        vertexShader: `
            varying vec3 vNormalView;
            varying vec3 vViewPos;
            varying vec3 vLocalPos;
            void main() {
                vLocalPos = position;
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                vViewPos = -mvPosition.xyz;
                vNormalView = normalize(normalMatrix * normal);
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform float uTime;
            uniform float uOpacity;
            uniform float uPower;
            uniform float uHexGrid;
            varying vec3 vNormalView;
            varying vec3 vViewPos;
            varying vec3 vLocalPos;
            void main() {
                vec3 n = normalize(vNormalView);
                vec3 v = normalize(vViewPos);
                float ndotv = clamp(abs(dot(n, v)), 0.0, 1.0);
                float fresnel = pow(max(0.0, 1.0 - ndotv), uPower);
                float scan = 0.85 + 0.15 * sin(vLocalPos.y * 16.0 - uTime * 4.5);
                float lat = smoothstep(0.92, 0.99, abs(sin(vLocalPos.y * 10.0 + uTime * 1.1))) * uHexGrid;
                float alpha = (fresnel * 0.9 + 0.08 + lat * 0.35) * scan * uOpacity;
                vec3 col = mix(uColor, vec3(1.0), fresnel * 0.42 + lat * 0.35);
                gl_FragColor = vec4(col, alpha);
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
    });
}

function _createBaseHaloMaterial(colorHex) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(colorHex) },
            uTime: { value: 0 },
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv * 2.0 - 1.0;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform float uTime;
            varying vec2 vUv;
            void main() {
                float r = length(vUv);
                float ringA = smoothstep(0.56, 0.66, r) * (1.0 - smoothstep(0.68, 0.80, r));
                float ringB = smoothstep(0.84, 0.89, r) * (1.0 - smoothstep(0.91, 0.98, r)) * 0.55;
                float pool = (1.0 - smoothstep(0.0, 0.82, r)) * 0.24;
                float pulse = 0.78 + 0.22 * sin(uTime * 3.4);
                float alpha = (ringA + ringB + pool) * pulse;
                if (alpha < 0.01) discard;
                gl_FragColor = vec4(mix(uColor, vec3(1.0), ringA * 0.35), alpha * 0.75);
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    });
}

/**
 * Sculptural sci-fi containment orb Power-Up (SHIELD / AERO / MAGNET).
 */
export class PowerUp {
    constructor(scene, config, index = 0, materialLib = null) {
        this.scene = scene;
        this.materialLib = materialLib;
        this.type = config.type || 'SHIELD';
        this.meta = POWERUP_TYPES[this.type] || POWERUP_TYPES.SHIELD;
        this.position = new THREE.Vector3(...(config.pos || [0, 2, 0]));
        this.collectRadius = config.radius ?? 1.75;
        this.collected = false;
        this.phase = index * 1.1;

        this._shaderMats = [];
        this._risingRings = [];
        this._helicalGroup = null;
        this._armorGroup = null;
        this._fieldRingA = null;
        this._fieldRingB = null;
        this._magnetBody = null;
        this._chevronGroup = null;

        this.group = new THREE.Group();
        this.group.position.copy(this.position);
        this._buildBaseHalo();
        this._buildMesh();
        this.scene.add(this.group);
    }

    _buildBaseHalo() {
        const mat = _createBaseHaloMaterial(this.meta.color);
        this._shaderMats.push(mat);
        this.baseHalo = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.15), mat);
        this.baseHalo.rotation.x = -Math.PI * 0.5;
        this.baseHalo.position.y = -0.92;
        this.group.add(this.baseHalo);
    }

    _buildMesh() {
        this.orbGroup = new THREE.Group();
        this.group.add(this.orbGroup);

        if (this.type === 'SHIELD') {
            this._buildShieldOrb();
        } else if (this.type === 'AERO') {
            this._buildAeroOrb();
        } else {
            this._buildMagnetOrb();
        }
    }

    _buildShieldOrb() {
        const c = this.meta.color;

        // Translucent Fresnel-glowing icosahedral energy barrier shell
        const shellMat = _createFresnelMaterial(c, 0.85, 2.2, 1.0);
        this._shaderMats.push(shellMat);
        this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 1), shellMat);
        this.orbGroup.add(this.core);

        // Subtle geodesic hex lattice overlay inside barrier
        this.cage = new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.66, 0),
            new THREE.MeshBasicMaterial({
                color: 0x7dd3fc,
                wireframe: true,
                transparent: true,
                opacity: 0.34,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        this.orbGroup.add(this.cage);

        // Bright pulsing inner reactor core
        this.coreMat = new THREE.MeshStandardMaterial({
            color: 0xe0f2fe,
            emissive: c,
            emissiveIntensity: 1.6,
            metalness: 0.2,
            roughness: 0.1,
            flatShading: true,
        });
        this.innerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), this.coreMat);
        this.orbGroup.add(this.innerCore);

        // 3 orbiting curved armored shield plates
        this._armorGroup = new THREE.Group();
        const halfAng = 0.42;
        const arcShape = new THREE.Shape();
        arcShape.absarc(0, 0, 0.84, -halfAng, halfAng, false);
        arcShape.absarc(0, 0, 0.77, halfAng, -halfAng, true);
        arcShape.closePath();

        const plateGeo = new THREE.ExtrudeGeometry(arcShape, {
            depth: 0.34,
            bevelEnabled: true,
            bevelThickness: 0.02,
            bevelSize: 0.014,
            bevelSegments: 2,
            curveSegments: 10,
        });
        plateGeo.translate(0, 0, -0.17);
        plateGeo.rotateX(Math.PI * 0.5);

        const armorMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            emissive: 0x0c4a6e,
            emissiveIntensity: 0.42,
            metalness: 0.86,
            roughness: 0.26,
        });
        const rimGeo = new THREE.TorusGeometry(0.845, 0.018, 6, 12, halfAng * 1.92);
        rimGeo.rotateX(Math.PI * 0.5);
        rimGeo.rotateY(halfAng * 0.96);
        const rimMat = new THREE.MeshBasicMaterial({
            color: 0x7dd3fc,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });

        for (let i = 0; i < 3; i++) {
            const pivot = new THREE.Group();
            pivot.rotation.y = i * ((Math.PI * 2) / 3);
            const plate = new THREE.Mesh(plateGeo, armorMat);
            const topRim = new THREE.Mesh(rimGeo, rimMat);
            topRim.position.y = 0.175;
            const botRim = new THREE.Mesh(rimGeo, rimMat);
            botRim.position.y = -0.175;
            pivot.add(plate, topRim, botRim);
            this._armorGroup.add(pivot);
        }
        this.orbGroup.add(this._armorGroup);

        // Spinning horizontal containment ring with 3 glowing cyan lock nodes
        this.ring = new THREE.Group();
        const containmentRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.97, 0.028, 8, 40),
            new THREE.MeshBasicMaterial({
                color: 0xe0f2fe,
                transparent: true,
                opacity: 0.82,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        containmentRing.rotation.x = Math.PI * 0.5;
        this.ring.add(containmentRing);

        const nodeGeo = new THREE.OctahedronGeometry(0.068, 0);
        const nodeMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
        for (let i = 0; i < 3; i++) {
            const a = i * ((Math.PI * 2) / 3);
            const node = new THREE.Mesh(nodeGeo, nodeMat);
            node.position.set(Math.cos(a) * 0.97, 0, Math.sin(a) * 0.97);
            this.ring.add(node);
        }
        this.ring.rotation.x = 0.24;
        this.orbGroup.add(this.ring);
    }

    _buildAeroOrb() {
        const c = this.meta.color;

        // Aerodynamic triple-chevron thruster core pointing upward
        this._chevronGroup = new THREE.Group();
        const chevShape = new THREE.Shape();
        chevShape.moveTo(0, 0.22);
        chevShape.lineTo(0.36, -0.09);
        chevShape.lineTo(0.24, -0.18);
        chevShape.lineTo(0, 0.04);
        chevShape.lineTo(-0.24, -0.18);
        chevShape.lineTo(-0.36, -0.09);
        chevShape.closePath();

        const chevGeo = new THREE.ExtrudeGeometry(chevShape, {
            depth: 0.1,
            bevelEnabled: true,
            bevelThickness: 0.018,
            bevelSize: 0.015,
            bevelSegments: 2,
        });
        chevGeo.translate(0, 0, -0.05);

        this.coreMat = new THREE.MeshStandardMaterial({
            color: 0xdcfce7,
            emissive: c,
            emissiveIntensity: 1.35,
            metalness: 0.32,
            roughness: 0.16,
        });

        for (let i = 0; i < 3; i++) {
            const s = 0.72 + (2 - i) * 0.16;
            const chev = new THREE.Mesh(chevGeo, this.coreMat);
            chev.position.y = (i - 1) * 0.28 + 0.02;
            chev.scale.set(s, s, s);
            const chevCross = new THREE.Mesh(chevGeo, this.coreMat);
            chevCross.position.y = chev.position.y;
            chevCross.rotation.y = Math.PI * 0.5;
            chevCross.scale.set(s, s, s);
            this._chevronGroup.add(chev, chevCross);
        }
        this.orbGroup.add(this._chevronGroup);
        this.core = this._chevronGroup;

        // Swirling emerald slipstream helical bands
        this._helicalGroup = new THREE.Group();
        const helixMat = new THREE.MeshBasicMaterial({
            color: 0x86efac,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        for (let h = 0; h < 2; h++) {
            const pts = [];
            const offset = h * Math.PI;
            const steps = 28;
            for (let i = 0; i <= steps; i++) {
                const t = i / steps;
                const ang = offset + t * Math.PI * 2.8;
                const rad = 0.56 + Math.sin(t * Math.PI) * 0.22;
                pts.push(new THREE.Vector3(Math.cos(ang) * rad, -0.58 + t * 1.16, Math.sin(ang) * rad));
            }
            const curve = new THREE.CatmullRomCurve3(pts);
            const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.028, 6, false);
            this._helicalGroup.add(new THREE.Mesh(tubeGeo, helixMat));
        }
        this.orbGroup.add(this._helicalGroup);

        // Rising ionized glow rings
        const ringGeo = new THREE.TorusGeometry(0.68, 0.024, 8, 32);
        ringGeo.rotateX(Math.PI * 0.5);
        for (let i = 0; i < 2; i++) {
            const rMat = new THREE.MeshBasicMaterial({
                color: i === 0 ? 0x4ade80 : 0xdcfce7,
                transparent: true,
                opacity: 0.78,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const ringMesh = new THREE.Mesh(ringGeo, rMat);
            this.orbGroup.add(ringMesh);
            this._risingRings.push({ mesh: ringMesh, phase: i * 0.5 });
        }
        this.ring = this._risingRings[0].mesh;
    }

    _buildMagnetOrb() {
        const c = this.meta.color;

        // Sculpted twin-pole U/torus magnetic induction coil housing
        this._magnetBody = new THREE.Group();
        const coilHousingMat = new THREE.MeshStandardMaterial({
            color: 0x334155,
            emissive: 0x713f12,
            emissiveIntensity: 0.35,
            metalness: 0.88,
            roughness: 0.26,
        });
        const copperMat = new THREE.MeshStandardMaterial({
            color: 0xfacc15,
            emissive: 0xd97706,
            emissiveIntensity: 0.78,
            metalness: 0.94,
            roughness: 0.16,
        });

        // Upper curved bridge of the U-magnet
        const arch = new THREE.Mesh(
            new THREE.TorusGeometry(0.46, 0.115, 12, 24, Math.PI),
            coilHousingMat
        );
        arch.position.y = 0.08;
        this._magnetBody.add(arch);

        // Induction coil wraps around the bridge (aligned perpendicular to arch tangent)
        const wrapGeo = new THREE.TorusGeometry(0.132, 0.024, 8, 16);
        wrapGeo.rotateY(Math.PI * 0.5);
        for (let i = 1; i <= 5; i++) {
            const a = (i / 6) * Math.PI;
            const wrap = new THREE.Mesh(wrapGeo, copperMat);
            wrap.position.set(Math.cos(a) * 0.46, 0.08 + Math.sin(a) * 0.46, 0);
            wrap.rotation.z = a - Math.PI * 0.5;
            this._magnetBody.add(wrap);
        }

        // Left & right straight pole arms + glowing cyan/gold polar tip caps
        const armGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.42, 12);
        const tipGeo = new THREE.CylinderGeometry(0.125, 0.105, 0.16, 12);
        const glowRingGeo = new THREE.TorusGeometry(0.175, 0.02, 6, 20);
        glowRingGeo.rotateX(Math.PI * 0.5);

        const poleSpecs = [
            { x: -0.46, tipColor: 0x38bdf8 }, // Cyan N-pole
            { x: 0.46, tipColor: 0xfde047 },  // Gold S-pole
        ];
        for (const p of poleSpecs) {
            const arm = new THREE.Mesh(armGeo, coilHousingMat);
            arm.position.set(p.x, -0.13, 0);
            const tipMat = new THREE.MeshStandardMaterial({
                color: p.tipColor,
                emissive: p.tipColor,
                emissiveIntensity: 1.5,
                metalness: 0.25,
                roughness: 0.15,
            });
            const tip = new THREE.Mesh(tipGeo, tipMat);
            tip.position.set(p.x, -0.4, 0);

            const tipHalo = new THREE.Mesh(
                glowRingGeo,
                new THREE.MeshBasicMaterial({
                    color: p.tipColor,
                    transparent: true,
                    opacity: 0.85,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                })
            );
            tipHalo.position.set(p.x, -0.47, 0);
            this._magnetBody.add(arm, tip, tipHalo);
        }

        // Slightly tilt the sculpted horseshoe for dynamic hero silhouette
        this._magnetBody.rotation.z = 0.24;
        this.orbGroup.add(this._magnetBody);

        // Pulsing golden inner energy diamond between the poles
        this.coreMat = new THREE.MeshStandardMaterial({
            color: 0xfefce8,
            emissive: c,
            emissiveIntensity: 1.6,
            metalness: 0.15,
            roughness: 0.1,
            flatShading: true,
        });
        this.core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), this.coreMat);
        this.core.position.y = -0.12;
        this.orbGroup.add(this.core);

        // Counter-rotating magnetic field rings
        this._fieldRingA = new THREE.Mesh(
            new THREE.TorusGeometry(0.92, 0.024, 8, 36),
            new THREE.MeshBasicMaterial({
                color: 0xfde047,
                transparent: true,
                opacity: 0.8,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        this._fieldRingA.rotation.set(0.75, 0.25, 0.2);

        this._fieldRingB = new THREE.Mesh(
            new THREE.TorusGeometry(0.81, 0.02, 8, 36),
            new THREE.MeshBasicMaterial({
                color: 0x38bdf8,
                transparent: true,
                opacity: 0.62,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        this._fieldRingB.rotation.set(-0.68, -0.4, -0.35);

        this.orbGroup.add(this._fieldRingA, this._fieldRingB);
        this.ring = this._fieldRingA;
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

    update(dt, elapsed) {
        if (this.collected) return;

        const bob = Math.sin(elapsed * 2.8 + this.phase) * 0.22;
        this.orbGroup.position.y = bob;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.2 + this.phase);

        for (let i = 0; i < this._shaderMats.length; i++) {
            this._shaderMats[i].uniforms.uTime.value = elapsed + this.phase;
        }

        if (this.type === 'SHIELD') {
            this.innerCore.rotation.y += dt * 2.8;
            this.innerCore.rotation.x += dt * 1.4;
            this.innerCore.scale.setScalar(0.9 + pulse * 0.2);
            this.coreMat.emissiveIntensity = 1.3 + pulse * 0.7;
            this.cage.rotation.y -= dt * 1.25;
            this.cage.rotation.x += dt * 0.75;
            this._armorGroup.rotation.y += dt * 1.85;
            this.ring.rotation.y -= dt * 2.4;
            this.ring.rotation.z = Math.sin(elapsed * 1.9 + this.phase) * 0.25;
        } else if (this.type === 'AERO') {
            this._chevronGroup.rotation.y += dt * 2.1;
            this.coreMat.emissiveIntensity = 1.15 + pulse * 0.55;
            this._helicalGroup.rotation.y -= dt * 4.2;
            for (let i = 0; i < this._risingRings.length; i++) {
                const entry = this._risingRings[i];
                const cycle = (elapsed * 0.95 + this.phase * 0.2 + entry.phase) % 1.0;
                entry.mesh.position.y = -0.66 + cycle * 1.32;
                const sc = 0.72 + Math.sin(cycle * Math.PI) * 0.42;
                entry.mesh.scale.set(sc, sc, sc);
                entry.mesh.material.opacity = Math.sin(cycle * Math.PI) * 0.85;
            }
        } else {
            this._magnetBody.rotation.y += dt * 1.85;
            this.core.rotation.y -= dt * 3.4;
            this.core.rotation.x += dt * 1.7;
            this.core.scale.setScalar(0.88 + pulse * 0.22);
            this.coreMat.emissiveIntensity = 1.3 + pulse * 0.75;
            this._fieldRingA.rotation.z += dt * 2.5;
            this._fieldRingA.rotation.x += dt * 0.85;
            this._fieldRingB.rotation.z -= dt * 2.1;
            this._fieldRingB.rotation.y -= dt * 1.2;
        }
    }

    dispose() {
        this.scene.remove(this.group);
        this.group.traverse((child) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) child.material.dispose();
        });
    }
}

export class PowerUpController {
    constructor(scene, materialLib = null) {
        this.scene = scene;
        this.materialLib = materialLib;
        this.items = [];
    }

    load(configs = []) {
        this.clear();
        configs.forEach((cfg, idx) => {
            this.items.push(new PowerUp(this.scene, cfg, idx, this.materialLib));
        });
    }

    resetAll() {
        for (const p of this.items) p.reset();
    }

    reset() {
        this.resetAll();
    }

    update(dt, elapsed, playerCenter, onCollect) {
        for (const p of this.items) {
            p.update(dt, elapsed);
            if (p.tryCollect(playerCenter) && onCollect) {
                onCollect(p);
            }
        }
    }

    clear() {
        for (const p of this.items) p.dispose();
        this.items.length = 0;
    }
}
