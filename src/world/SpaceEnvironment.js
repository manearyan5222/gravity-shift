import * as THREE from '../../vendor/three.module.min.js';

/**
 * High-end deep-space sci-fi environment:
 * - Layered parallax starfields & procedural soft nebula clouds
 * - Ringed exoplanet & authored orbital relay megastructures
 * - Cinematic 3-point lighting with player-tracking PCFSoftShadowMap
 * - Quality-scalable particles, shadows, and atmospheric depth
 */
export class SpaceEnvironment {
    constructor(scene, materialLib) {
        this.scene = scene;
        this.materialLib = materialLib;
        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.quality = 'HIGH';
        this.megastructures = [];
        this.nebulaSprites = [];
        this.starLayers = [];
        this.dustPoints = null;
        this.boundaryBox = null;
        this.keyLight = null;

        this._setupLighting();
        this._setupSkyDome();
        this._setupStars();
        this._setupNebulae();
        this._setupAmbientDust();
        this._setupOrbitalArchitecture();
    }

    _setupLighting() {
        this.scene.background = new THREE.Color(0x030712);
        this.scene.fog = new THREE.FogExp2(0x040918, 0.0036);
        if (this.materialLib?.envMap) {
            this.scene.environment = this.materialLib.envMap;
        }

        const hemi = new THREE.HemisphereLight(0xa5f3fc, 0x0f172a, 0.92);
        this.scene.add(hemi);

        // Key light with shadow frustum that follows player
        this.keyLight = new THREE.DirectionalLight(0xf8fafc, 2.05);
        this.keyLight.position.set(28, 44, 30);
        this.keyLight.castShadow = true;
        this.keyLight.shadow.mapSize.set(1024, 1024);
        this.keyLight.shadow.camera.near = 2;
        this.keyLight.shadow.camera.far = 140;
        const d = 34;
        this.keyLight.shadow.camera.left = -d;
        this.keyLight.shadow.camera.right = d;
        this.keyLight.shadow.camera.top = d;
        this.keyLight.shadow.camera.bottom = -d;
        this.keyLight.shadow.bias = -0.0006;
        this.keyLight.shadow.normalBias = 0.025;
        this.scene.add(this.keyLight);
        this.scene.add(this.keyLight.target);

        // Cool indigo rim light for crisp sci-fi silhouettes
        const rimLight = new THREE.DirectionalLight(0x6366f1, 0.75);
        rimLight.position.set(-42, -18, -38);
        this.scene.add(rimLight);

        // Restrained cyan bounce from below
        const fillLight = new THREE.DirectionalLight(0x22d3ee, 0.42);
        fillLight.position.set(12, -45, 20);
        this.scene.add(fillLight);
    }

    _setupSkyDome() {
        const domeGeo = new THREE.SphereGeometry(260, 28, 18);
        const domeMat = new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            uniforms: {
                uTopColor: { value: new THREE.Color(0x020612) },
                uMidColor: { value: new THREE.Color(0x071229) },
                uHorizonColor: { value: new THREE.Color(0x0c1b36) },
            },
            vertexShader: /* glsl */ `
                varying vec3 vWorldDir;
                void main() {
                    vWorldDir = normalize(position);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: /* glsl */ `
                uniform vec3 uTopColor;
                uniform vec3 uMidColor;
                uniform vec3 uHorizonColor;
                varying vec3 vWorldDir;
                void main() {
                    float h = clamp(vWorldDir.y * 0.5 + 0.5, 0.0, 1.0);
                    vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.15, 0.55, h));
                    col = mix(col, uTopColor, smoothstep(0.55, 0.95, h));
                    gl_FragColor = vec4(col, 1.0);
                }
            `,
        });
        this.group.add(new THREE.Mesh(domeGeo, domeMat));
    }

    _setupStars() {
        const configs = [
            { count: 1400, minR: 135, maxR: 230, size: 0.58, opacity: 0.82, speed: 0.002 },
            { count: 600, minR: 95, maxR: 165, size: 0.95, opacity: 0.92, speed: 0.0045 },
        ];
        const palette = [
            new THREE.Color(0xffffff),
            new THREE.Color(0xbae6fd),
            new THREE.Color(0xc7d2fe),
            new THREE.Color(0xfef08a),
            new THREE.Color(0x67e8f9),
        ];

        for (const cfg of configs) {
            const positions = new Float32Array(cfg.count * 3);
            const colors = new Float32Array(cfg.count * 3);

            for (let i = 0; i < cfg.count; i++) {
                const r = cfg.minR + Math.random() * (cfg.maxR - cfg.minR);
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.acos(2 * Math.random() - 1);

                positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
                positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
                positions[i * 3 + 2] = r * Math.cos(phi);

                const c = palette[i % palette.length];
                const b = 0.55 + Math.random() * 0.45;
                colors[i * 3] = c.r * b;
                colors[i * 3 + 1] = c.g * b;
                colors[i * 3 + 2] = c.b * b;
            }

            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

            const mat = new THREE.PointsMaterial({
                size: cfg.size,
                vertexColors: true,
                transparent: true,
                opacity: cfg.opacity,
                sizeAttenuation: true,
                depthWrite: false,
            });

            const pts = new THREE.Points(geo, mat);
            this.group.add(pts);
            this.starLayers.push({ pts, speed: cfg.speed });
        }
    }

    _setupNebulae() {
        const tex = this.materialLib?.textures?.nebulaGlow;
        if (!tex) return;

        const clouds = [
            { pos: [-85, 35, -135], scale: 110, color: 0x0284c7, opacity: 0.22 },
            { pos: [95, -20, -155], scale: 130, color: 0x4f46e5, opacity: 0.18 },
            { pos: [-30, 65, -180], scale: 145, color: 0x0e7490, opacity: 0.16 },
            { pos: [45, 45, 80], scale: 105, color: 0x7c3aed, opacity: 0.14 },
        ];

        for (const c of clouds) {
            const mat = new THREE.SpriteMaterial({
                map: tex,
                color: c.color,
                transparent: true,
                opacity: c.opacity,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const sprite = new THREE.Sprite(mat);
            sprite.position.set(...c.pos);
            sprite.scale.set(c.scale, c.scale, 1);
            this.group.add(sprite);
            this.nebulaSprites.push(sprite);
        }
    }

    _setupAmbientDust() {
        const count = 260;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 90;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 70;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 110;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const mat = new THREE.PointsMaterial({
            color: 0x67e8f9,
            size: 0.16,
            transparent: true,
            opacity: 0.32,
            depthWrite: false,
        });

        this.dustPoints = new THREE.Points(geo, mat);
        this.group.add(this.dustPoints);
    }

    _setupOrbitalArchitecture() {
        const hullMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.65,
            roughness: 0.38,
        });
        const darkMat = new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            metalness: 0.72,
            roughness: 0.45,
        });

        // 1. Distant Ringed Exoplanet + Atmospheric Limb Halo
        const planetGroup = new THREE.Group();
        planetGroup.position.set(-88, 34, -125);
        const planet = new THREE.Mesh(
            new THREE.SphereGeometry(16, 32, 22),
            new THREE.MeshStandardMaterial({
                color: 0x1d4ed8,
                emissive: 0x0284c7,
                emissiveIntensity: 0.48,
                roughness: 0.65,
                metalness: 0.16,
            })
        );
        planetGroup.add(planet);

        const atmos = new THREE.Mesh(
            new THREE.SphereGeometry(17.2, 28, 18),
            new THREE.MeshBasicMaterial({
                color: 0x38bdf8,
                transparent: true,
                opacity: 0.16,
                side: THREE.BackSide,
            })
        );
        planetGroup.add(atmos);

        const ring = new THREE.Mesh(
            new THREE.RingGeometry(21, 30, 56),
            new THREE.MeshBasicMaterial({
                color: 0x7dd3fc,
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.34,
            })
        );
        ring.rotation.x = Math.PI * 0.4;
        ring.rotation.y = 0.25;
        planetGroup.add(ring);

        const outerRing = new THREE.Mesh(
            new THREE.RingGeometry(32, 35, 56),
            new THREE.MeshBasicMaterial({
                color: 0x818cf8,
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.18,
            })
        );
        outerRing.rotation.copy(ring.rotation);
        planetGroup.add(outerRing);
        this.group.add(planetGroup);
        this.megastructures.push({ mesh: planetGroup, baseY: 34, phase: 0, rotSpeed: 0.015 });

        // Framing Distant Orbital Halo Ring encircling main approach (-Z corridor)
        const gateRing = new THREE.Mesh(
            new THREE.TorusGeometry(62, 0.75, 8, 48),
            new THREE.MeshStandardMaterial({
                color: 0x1e293b,
                emissive: 0x0284c7,
                emissiveIntensity: 0.35,
                metalness: 0.8,
                roughness: 0.3,
            })
        );
        gateRing.position.set(0, 12, -92);
        gateRing.rotation.x = 0.12;
        this.group.add(gateRing);

        // 2. Orbital Megastructure Ring Station Arcs & Monolith Relay Pylons
        const stationConfigs = [
            { pos: [78, 12, -105], scale: 1.4, accent: 0x38bdf8 },
            { pos: [-72, -26, -42], scale: 1.0, accent: 0x818cf8 },
            { pos: [68, 36, 22], scale: 0.9, accent: 0x22d3ee },
        ];

        for (const cfg of stationConfigs) {
            const st = new THREE.Group();
            st.position.set(...cfg.pos);
            st.scale.setScalar(cfg.scale);

            // Central octagonal spine
            const spine = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 18, 8), hullMat);
            st.add(spine);

            // Collar armor rings
            const collar = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.55, 8, 28), darkMat);
            collar.rotation.x = Math.PI * 0.45;
            st.add(collar);

            // Restrained neon beacon core
            const beacon = new THREE.Mesh(
                new THREE.OctahedronGeometry(1.2, 0),
                new THREE.MeshBasicMaterial({ color: cfg.accent })
            );
            beacon.position.y = 10.5;
            st.add(beacon);

            // Solar wing fins
            [-1, 1].forEach((side) => {
                const wing = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.4, 0.35), darkMat);
                wing.position.set(side * 6.5, 2.0, 0);
                st.add(wing);

                const strip = new THREE.Mesh(
                    new THREE.BoxGeometry(9.2, 0.14, 0.4),
                    new THREE.MeshBasicMaterial({ color: cfg.accent })
                );
                strip.position.set(side * 6.5, 2.0, 0);
                st.add(strip);
            });

            this.group.add(st);
            this.megastructures.push({
                mesh: st,
                baseY: cfg.pos[1],
                phase: Math.random() * Math.PI * 2,
                rotSpeed: 0.04,
            });
        }
    }

    setQuality(quality) {
        this.quality = quality;
        const isLow = quality === 'LOW';
        const isHigh = quality === 'HIGH';

        if (this.keyLight) {
            this.keyLight.castShadow = !isLow;
        }
        for (const sp of this.nebulaSprites) {
            sp.visible = !isLow;
        }
        if (this.dustPoints) {
            this.dustPoints.visible = !isLow;
            this.dustPoints.material.opacity = isHigh ? 0.36 : 0.2;
        }
    }

    setPlayableBounds(bounds) {
        if (this.boundaryBox) {
            this.group.remove(this.boundaryBox);
            this.boundaryBox.geometry.dispose();
            this.boundaryBox.material.dispose();
            this.boundaryBox = null;
        }
        if (!bounds) return;

        const sx = bounds.max.x - bounds.min.x;
        const sy = bounds.max.y - bounds.min.y;
        const sz = bounds.max.z - bounds.min.z;

        const boxGeo = new THREE.BoxGeometry(sx, sy, sz);
        const edges = new THREE.EdgesGeometry(boxGeo);
        boxGeo.dispose();

        const mat = new THREE.LineBasicMaterial({
            color: 0xef4444,
            transparent: true,
            opacity: 0.14,
        });
        this.boundaryBox = new THREE.LineSegments(edges, mat);
        this.boundaryBox.position.set(
            (bounds.min.x + bounds.max.x) * 0.5,
            (bounds.min.y + bounds.max.y) * 0.5,
            (bounds.min.z + bounds.max.z) * 0.5
        );
        this.group.add(this.boundaryBox);
    }

    update(dt, elapsed, playerPos = null) {
        for (const layer of this.starLayers) {
            layer.pts.rotation.y += dt * layer.speed;
        }
        if (this.dustPoints && this.dustPoints.visible) {
            this.dustPoints.rotation.y -= dt * 0.012;
            if (playerPos) {
                this.dustPoints.position.lerp(playerPos, 0.05);
            }
        }
        if (this.keyLight && playerPos) {
            this.keyLight.position.set(playerPos.x + 28, playerPos.y + 44, playerPos.z + 30);
            this.keyLight.target.position.copy(playerPos);
        }
        for (const obj of this.megastructures) {
            obj.mesh.rotation.y += dt * obj.rotSpeed;
            obj.mesh.position.y = obj.baseY + Math.sin(elapsed * 0.35 + obj.phase) * 1.1;
        }
    }
}
