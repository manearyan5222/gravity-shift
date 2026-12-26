import * as THREE from '../../vendor/three.module.min.js';

export const BIOMES = {
    solar_dawn: {
        top: 0x07132b,
        mid: 0x102a52,
        horizon: 0x264c7a,
        nebulaA: 0x38bdf8,
        nebulaB: 0xfbbf24,
        aurora: 0x67e8f9,
        fog: 0x0e2242,
        fogDensity: 0.0028,
        sunColor: 0xfff1d0,
        keyColor: 0xfff5e0,
        keyIntensity: 2.35,
        hemiSky: 0xbfe9ff,
        hemiGround: 0x1f2d4a,
        rimColor: 0x818cf8,
        fillColor: 0x38bdf8,
        planetTint: 0x7dd3fc,
        atmosColor: 0x38bdf8,
        ringColor: 0xe0f2fe,
        accent: 0x38bdf8,
        dust: 0xbae6fd,
    },
    emerald_canopy: {
        top: 0x041a1d,
        mid: 0x0a3438,
        horizon: 0x1b5e54,
        nebulaA: 0x34d399,
        nebulaB: 0x2dd4bf,
        aurora: 0x6ee7b7,
        fog: 0x0a2e30,
        fogDensity: 0.0029,
        sunColor: 0xfef3c7,
        keyColor: 0xf4ffe8,
        keyIntensity: 2.3,
        hemiSky: 0xa7f3d0,
        hemiGround: 0x14332f,
        rimColor: 0x22d3ee,
        fillColor: 0x10b981,
        planetTint: 0x5eead4,
        atmosColor: 0x2dd4bf,
        ringColor: 0xccfbf1,
        accent: 0x34d399,
        dust: 0x6ee7b7,
    },
    amber_canyon: {
        top: 0x180e24,
        mid: 0x3a2034,
        horizon: 0x7c3a2c,
        nebulaA: 0xfb923c,
        nebulaB: 0xe879f9,
        aurora: 0xfcd34d,
        fog: 0x361d2e,
        fogDensity: 0.0028,
        sunColor: 0xfde68a,
        keyColor: 0xffecd2,
        keyIntensity: 2.4,
        hemiSky: 0xfed7aa,
        hemiGround: 0x311d2a,
        rimColor: 0xf472b6,
        fillColor: 0xf59e0b,
        planetTint: 0xfdba74,
        atmosColor: 0xfb923c,
        ringColor: 0xffedd5,
        accent: 0xfbbf24,
        dust: 0xfde68a,
    },
    amethyst_rift: {
        top: 0x0e0826,
        mid: 0x24134d,
        horizon: 0x512673,
        nebulaA: 0xc084fc,
        nebulaB: 0xf472b6,
        aurora: 0x93c5fd,
        fog: 0x1f1242,
        fogDensity: 0.0029,
        sunColor: 0xfce7f3,
        keyColor: 0xf5e8ff,
        keyIntensity: 2.28,
        hemiSky: 0xe9d5ff,
        hemiGround: 0x25143f,
        rimColor: 0x38bdf8,
        fillColor: 0xc084fc,
        planetTint: 0xd8b4fe,
        atmosColor: 0xc084fc,
        ringColor: 0xf5d0fe,
        accent: 0xc084fc,
        dust: 0xe9d5ff,
    },
    sovereign_gold: {
        top: 0x0b1028,
        mid: 0x1b244e,
        horizon: 0x4f4664,
        nebulaA: 0xfbbf24,
        nebulaB: 0x60a5fa,
        aurora: 0xfde68a,
        fog: 0x161d3e,
        fogDensity: 0.0026,
        sunColor: 0xfff8dc,
        keyColor: 0xfff6dd,
        keyIntensity: 2.42,
        hemiSky: 0xfef3c7,
        hemiGround: 0x1e2547,
        rimColor: 0x60a5fa,
        fillColor: 0xf59e0b,
        planetTint: 0xfde68a,
        atmosColor: 0xfbbf24,
        ringColor: 0xfef9c3,
        accent: 0xfbbf24,
        dust: 0xfef08a,
    },
    solar_foundry: {
        top: 0x1c0d14,
        mid: 0x451b1a,
        horizon: 0x8f3f1d,
        nebulaA: 0xf97316,
        nebulaB: 0xfacc15,
        aurora: 0xfb923c,
        fog: 0x381918,
        fogDensity: 0.0027,
        sunColor: 0xffedd5,
        keyColor: 0xffdfba,
        keyIntensity: 2.45,
        hemiSky: 0xfed7aa,
        hemiGround: 0x3a1816,
        rimColor: 0xf43f5e,
        fillColor: 0xf59e0b,
        planetTint: 0xfb923c,
        atmosColor: 0xf97316,
        ringColor: 0xfde68a,
        accent: 0xfb923c,
        dust: 0xfdba74,
    },
    crystal_mirage: {
        top: 0x051526,
        mid: 0x0c314f,
        horizon: 0x1e607a,
        nebulaA: 0x22d3ee,
        nebulaB: 0xa7f3d0,
        aurora: 0x5eead4,
        fog: 0x0d2d45,
        fogDensity: 0.0027,
        sunColor: 0xf0fdfa,
        keyColor: 0xe6fcff,
        keyIntensity: 2.35,
        hemiSky: 0xcffafe,
        hemiGround: 0x102b40,
        rimColor: 0x818cf8,
        fillColor: 0x2dd4bf,
        planetTint: 0x67e8f9,
        atmosColor: 0x22d3ee,
        ringColor: 0xcffafe,
        accent: 0x22d3ee,
        dust: 0xa5f3fc,
    },
    vortex_spire: {
        top: 0x140829,
        mid: 0x2f1257,
        horizon: 0x6b216b,
        nebulaA: 0xe879f9,
        nebulaB: 0x6366f1,
        aurora: 0xc084fc,
        fog: 0x261047,
        fogDensity: 0.0028,
        sunColor: 0xfdf2f8,
        keyColor: 0xf5d0fe,
        keyIntensity: 2.3,
        hemiSky: 0xf5d0fe,
        hemiGround: 0x210d3c,
        rimColor: 0x38bdf8,
        fillColor: 0xe879f9,
        planetTint: 0xf0abfc,
        atmosColor: 0xe879f9,
        ringColor: 0xfae8ff,
        accent: 0xe879f9,
        dust: 0xf5d0fe,
    },
    ivory_citadel: {
        top: 0x102042,
        mid: 0x284370,
        horizon: 0x6e7ca0,
        nebulaA: 0xfde68a,
        nebulaB: 0x93c5fd,
        aurora: 0xfef3c7,
        fog: 0x263b62,
        fogDensity: 0.0023,
        sunColor: 0xffffff,
        keyColor: 0xfffaf0,
        keyIntensity: 2.5,
        hemiSky: 0xf1f5f9,
        hemiGround: 0x31405e,
        rimColor: 0xfbbf24,
        fillColor: 0x7dd3fc,
        planetTint: 0xe2e8f0,
        atmosColor: 0x93c5fd,
        ringColor: 0xfef3c7,
        accent: 0xfde68a,
        dust: 0xffffff,
    },
    eclipse_crown: {
        top: 0x0b0512,
        mid: 0x240c1f,
        horizon: 0x5c1824,
        nebulaA: 0xf43f5e,
        nebulaB: 0xfbbf24,
        aurora: 0xfb7185,
        fog: 0x1d0a19,
        fogDensity: 0.0027,
        sunColor: 0xfecdd3,
        keyColor: 0xffe4d6,
        keyIntensity: 2.38,
        hemiSky: 0xfecdd3,
        hemiGround: 0x260d1c,
        rimColor: 0xfbbf24,
        fillColor: 0xf43f5e,
        planetTint: 0xfb7185,
        atmosColor: 0xf43f5e,
        ringColor: 0xfde68a,
        accent: 0xfbbf24,
        dust: 0xfda4af,
    },
};

function makeRadialRingGeometry(innerR, outerR, segs = 72) {
    const geo = new THREE.RingGeometry(innerR, outerR, segs, 1);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const r = Math.sqrt(v.x * v.x + v.y * v.y);
        const t = Math.max(0, Math.min(1, (r - innerR) / (outerR - innerR)));
        const angle = (Math.atan2(v.y, v.x) + Math.PI) / (Math.PI * 2);
        uv.setXY(i, t, angle);
    }
    uv.needsUpdate = true;
    return geo;
}

/**
 * High-end atmospheric sci-fi environment:
 * - Procedural GLSL galactic sky dome (Milky Way nebula band, aurora, solar disk + corona)
 * - Textured banded exoplanet with Fresnel atmospheric limb-glow & radial dusty rings + moon
 * - Sculpted multi-ring Dyson/Orbital citadels & distant gateway halo
 * - Instanced tumbling asteroid belt & slow comet streaks
 * - Per-level biome palette system (10 distinct sectors!)
 */
export class SpaceEnvironment {
    constructor(scene, materialLib) {
        this.scene = scene;
        this.materialLib = materialLib;
        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.quality = 'HIGH';
        this.biomeName = 'solar_dawn';
        this.megastructures = [];
        this.nebulaSprites = [];
        this.starLayers = [];
        this.comets = [];
        this.asteroids = null;
        this.asteroidData = [];
        this.dustPoints = null;
        this.boundaryBox = null;
        this.sunDir = new THREE.Vector3(0.45, 0.36, -0.82).normalize();

        this._setupLighting();
        this._setupSkyDome();
        this._setupStars();
        this._setupNebulae();
        this._setupAmbientDust();
        this._setupOrbitalArchitecture();
        this._setupAsteroidBelt();
        this._setupComets();
        this.setBiome('solar_dawn');
    }

    _setupLighting() {
        this.scene.background = new THREE.Color(0x0a1c38);
        this.scene.fog = new THREE.FogExp2(0x0e2242, 0.0028);
        if (this.materialLib?.envMap) {
            this.scene.environment = this.materialLib.envMap;
        }

        this.hemiLight = new THREE.HemisphereLight(0xbfe9ff, 0x1f2d4a, 1.15);
        this.scene.add(this.hemiLight);

        // Warm sunlit key light tracking player
        this.keyLight = new THREE.DirectionalLight(0xfff5e0, 2.35);
        this.keyLight.position.set(28, 44, 30);
        this.keyLight.castShadow = true;
        this.keyLight.shadow.mapSize.set(1024, 1024);
        this.keyLight.shadow.camera.near = 2;
        this.keyLight.shadow.camera.far = 150;
        const d = 38;
        this.keyLight.shadow.camera.left = -d;
        this.keyLight.shadow.camera.right = d;
        this.keyLight.shadow.camera.top = d;
        this.keyLight.shadow.camera.bottom = -d;
        this.keyLight.shadow.bias = -0.0005;
        this.keyLight.shadow.normalBias = 0.025;
        this.scene.add(this.keyLight);
        this.scene.add(this.keyLight.target);

        // Vivid complementary rim light for heroic silhouettes
        this.rimLight = new THREE.DirectionalLight(0x818cf8, 1.05);
        this.rimLight.position.set(-44, 12, -38);
        this.scene.add(this.rimLight);

        // Under-bounce fill so ceiling undersides & vertical walls read richly
        this.fillLight = new THREE.DirectionalLight(0x38bdf8, 0.72);
        this.fillLight.position.set(14, -42, 22);
        this.scene.add(this.fillLight);
    }

    _setupSkyDome() {
        const domeGeo = new THREE.SphereGeometry(280, 40, 24);
        this.skyMat = new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
            uniforms: {
                uTime: { value: 0 },
                uTopColor: { value: new THREE.Color(0x07132b) },
                uMidColor: { value: new THREE.Color(0x102a52) },
                uHorizonColor: { value: new THREE.Color(0x264c7a) },
                uNebulaA: { value: new THREE.Color(0x38bdf8) },
                uNebulaB: { value: new THREE.Color(0xfbbf24) },
                uAurora: { value: new THREE.Color(0x67e8f9) },
                uSunDir: { value: this.sunDir.clone() },
                uSunColor: { value: new THREE.Color(0xfff1d0) },
            },
            vertexShader: /* glsl */ `
                varying vec3 vDir;
                void main() {
                    vDir = normalize(position);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: /* glsl */ `
                uniform float uTime;
                uniform vec3 uTopColor;
                uniform vec3 uMidColor;
                uniform vec3 uHorizonColor;
                uniform vec3 uNebulaA;
                uniform vec3 uNebulaB;
                uniform vec3 uAurora;
                uniform vec3 uSunDir;
                uniform vec3 uSunColor;
                varying vec3 vDir;

                float trigFbm(vec3 p) {
                    float f = 0.0;
                    f += 0.50 * sin(p.x * 2.1 + sin(p.y * 1.9 + p.z * 1.4));
                    f += 0.28 * cos(p.z * 3.8 + sin(p.x * 3.1 - p.y * 2.6));
                    f += 0.14 * sin(p.y * 6.4 + p.x * 5.2 + cos(p.z * 4.8));
                    f += 0.08 * cos(p.x * 10.5 - p.z * 9.3 + p.y * 7.7);
                    return clamp(f * 0.5 + 0.5, 0.0, 1.0);
                }

                void main() {
                    vec3 d = normalize(vDir);
                    float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
                    vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.24, 0.58, h)) * 0.72;
                    col = mix(col, uTopColor * 0.65, smoothstep(0.54, 0.94, h));

                    // Restrained atmospheric glow belt near horizon (keeps true outer-space contrast)
                    float horizonGlow = exp(-abs(d.y + 0.05) * 6.0);
                    col += mix(uNebulaA, uNebulaB, 0.32) * horizonGlow * 0.14;

                    // Sweeping tilted Milky Way galactic band
                    vec3 gCoord = vec3(
                        d.x * 0.86 + d.y * 0.50,
                        -d.x * 0.50 + d.y * 0.86,
                        d.z
                    );
                    float band = exp(-abs(gCoord.y - 0.12 * sin(gCoord.x * 2.4)) * 4.2);
                    float cloudA = trigFbm(gCoord * 1.9 + vec3(0.0, 0.0, uTime * 0.008));
                    float cloudB = trigFbm(gCoord * 3.6 + vec3(2.1, -1.3, 0.4));
                    float nebulaMask = band * smoothstep(0.35, 0.9, cloudA);
                    col += mix(uNebulaA, uNebulaB, cloudB) * nebulaMask * 0.38;
                    col *= 1.0 - (band * smoothstep(0.58, 0.92, cloudB) * 0.18);

                    // Delicate undulating cosmic aurora ribbon
                    float aurWave = sin(d.x * 5.0 + d.z * 3.2 + uTime * 0.18) * 0.08
                                  + cos(d.x * 9.0 - uTime * 0.11) * 0.03;
                    float aurBand = exp(-abs(d.y - 0.22 - aurWave) * 15.0) * smoothstep(-0.2, 0.9, -d.z);
                    col += uAurora * aurBand * (0.18 + 0.1 * sin(d.x * 12.0 + uTime * 0.3));

                    // Radiant distant star/sun disc + soft atmospheric corona
                    float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
                    float corona = pow(sunDot, 16.0) * 0.32 + pow(sunDot, 110.0) * 0.72;
                    float disk = smoothstep(0.9968, 0.9988, sunDot) * 1.45;
                    col += uSunColor * (corona + disk);

                    gl_FragColor = vec4(col, 1.0);
                }
            `,
        });
        this.group.add(new THREE.Mesh(domeGeo, this.skyMat));

        // Subtle photographic solar flare sprite at sun direction
        if (this.materialLib?.textures?.starFlare) {
            this.sunFlare = new THREE.Sprite(
                new THREE.SpriteMaterial({
                    map: this.materialLib.textures.starFlare,
                    color: 0xfff1d0,
                    transparent: true,
                    opacity: 0.75,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                    fog: false,
                })
            );
            this.sunFlare.position.copy(this.sunDir).multiplyScalar(225);
            this.sunFlare.scale.set(95, 95, 1);
            this.group.add(this.sunFlare);
        }
    }

    _setupStars() {
        const configs = [
            { count: 1600, minR: 150, maxR: 255, size: 0.65, opacity: 0.85, speed: 0.0018 },
            { count: 720, minR: 105, maxR: 185, size: 1.15, opacity: 0.96, speed: 0.0038 },
        ];
        const palette = [
            new THREE.Color(0xffffff),
            new THREE.Color(0xbae6fd),
            new THREE.Color(0xe9d5ff),
            new THREE.Color(0xfef08a),
            new THREE.Color(0x67e8f9),
            new THREE.Color(0xfed7aa),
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
                const b = 0.6 + Math.random() * 0.4;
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
                fog: false,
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
            { pos: [-98, 42, -148], scale: 135, opacity: 0.28, slot: 'A' },
            { pos: [108, -12, -165], scale: 155, opacity: 0.24, slot: 'B' },
            { pos: [-26, 72, -195], scale: 170, opacity: 0.20, slot: 'A' },
            { pos: [52, 50, 92], scale: 120, opacity: 0.16, slot: 'B' },
        ];

        for (const c of clouds) {
            const mat = new THREE.SpriteMaterial({
                map: tex,
                color: 0x38bdf8,
                transparent: true,
                opacity: c.opacity,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                fog: false,
            });
            const sprite = new THREE.Sprite(mat);
            sprite.position.set(...c.pos);
            sprite.scale.set(c.scale, c.scale, 1);
            this.group.add(sprite);
            this.nebulaSprites.push({ sprite, slot: c.slot });
        }
    }

    _setupAmbientDust() {
        const count = 300;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 95;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 72;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 115;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const mat = new THREE.PointsMaterial({
            color: 0xbae6fd,
            size: 0.22,
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });

        this.dustPoints = new THREE.Points(geo, mat);
        this.group.add(this.dustPoints);
    }

    _setupOrbitalArchitecture() {
        const hullMat = new THREE.MeshStandardMaterial({
            color: 0x4b5c76,
            metalness: 0.72,
            roughness: 0.34,
        });
        const darkMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.82,
            roughness: 0.3,
        });
        this.accentMats = [];

        // 1. Textured Banded Exoplanet with Fresnel Atmospheric Rim Glow & Dusty Rings
        const planetGroup = new THREE.Group();
        planetGroup.position.set(-84, 34, -142);

        this.planetMat = new THREE.MeshStandardMaterial({
            color: 0x7dd3fc,
            map: this.materialLib?.textures?.planetMap || null,
            roughness: 0.72,
            metalness: 0.08,
            emissive: 0x0c4a6e,
            emissiveIntensity: 0.24,
            fog: false,
        });
        this.planetMesh = new THREE.Mesh(new THREE.SphereGeometry(22, 40, 28), this.planetMat);
        planetGroup.add(this.planetMesh);

        // Custom Fresnel atmospheric scattering shell
        this.atmosMat = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            fog: false,
            uniforms: {
                uColor: { value: new THREE.Color(0x38bdf8) },
                uSunDir: { value: this.sunDir.clone() },
            },
            vertexShader: /* glsl */ `
                varying vec3 vNormalW;
                varying vec3 vViewDir;
                void main() {
                    vec4 wp = modelMatrix * vec4(position, 1.0);
                    vNormalW = normalize(mat3(modelMatrix) * normal);
                    vViewDir = normalize(cameraPosition - wp.xyz);
                    gl_Position = projectionMatrix * viewMatrix * wp;
                }
            `,
            fragmentShader: /* glsl */ `
                uniform vec3 uColor;
                uniform vec3 uSunDir;
                varying vec3 vNormalW;
                varying vec3 vViewDir;
                void main() {
                    // BackSide normal faces outward; dot(-N, V) is 1 at center and 0 at outer rim -> smooth cottony corona!
                    float viewFalloff = pow(clamp(dot(-vNormalW, vViewDir), 0.0, 1.0), 3.6);
                    float sunSide = smoothstep(-0.35, 0.9, dot(vNormalW, normalize(uSunDir)));
                    gl_FragColor = vec4(uColor * (0.5 + sunSide * 0.95), viewFalloff * 0.85);
                }
            `,
        });
        const atmos = new THREE.Mesh(new THREE.SphereGeometry(24.8, 36, 24), this.atmosMat);
        planetGroup.add(atmos);

        // Radial UV-mapped dusty translucent rings with Cassini division
        this.ringMat = new THREE.MeshBasicMaterial({
            color: 0xe0f2fe,
            map: this.materialLib?.textures?.ringMap || null,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            fog: false,
        });
        const ring = new THREE.Mesh(makeRadialRingGeometry(28, 47, 84), this.ringMat);
        ring.rotation.x = Math.PI * 0.39;
        ring.rotation.y = 0.24;
        planetGroup.add(ring);

        // Orbiting crescent moon
        this.moonPivot = new THREE.Group();
        const moon = new THREE.Mesh(
            new THREE.SphereGeometry(3.4, 20, 16),
            new THREE.MeshStandardMaterial({
                color: 0xdbeafe,
                roughness: 0.88,
                metalness: 0.05,
                emissive: 0x1e293b,
                emissiveIntensity: 0.16,
                fog: false,
            })
        );
        moon.position.set(36, 9, 14);
        this.moonPivot.add(moon);
        planetGroup.add(this.moonPivot);

        this.group.add(planetGroup);
        this.megastructures.push({ mesh: planetGroup, baseY: 34, phase: 0, rotSpeed: 0.008 });

        // 2. Monumental Distant Gateway Halo Ring encircling -Z horizon
        const haloGroup = new THREE.Group();
        haloGroup.position.set(0, 14, -108);
        haloGroup.rotation.x = 0.14;
        const gateRing = new THREE.Mesh(new THREE.TorusGeometry(66, 1.35, 10, 64), hullMat);
        haloGroup.add(gateRing);
        const gateGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, fog: false });
        this.accentMats.push(gateGlowMat);
        const gateInner = new THREE.Mesh(new THREE.TorusGeometry(63.4, 0.28, 6, 64), gateGlowMat);
        haloGroup.add(gateInner);

        // Radial armor fins & beacon lamps around the monumental halo
        const finGeo = new THREE.BoxGeometry(1.6, 5.2, 2.2);
        const finLightGeo = new THREE.SphereGeometry(0.65, 8, 8);
        for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * Math.PI * 2;
            const fin = new THREE.Mesh(finGeo, darkMat);
            fin.position.set(Math.cos(ang) * 66, Math.sin(ang) * 66, 0);
            fin.rotation.z = ang + Math.PI * 0.5;
            haloGroup.add(fin);

            if (i % 2 === 0) {
                const lamp = new THREE.Mesh(finLightGeo, gateGlowMat);
                lamp.position.set(Math.cos(ang) * 62.5, Math.sin(ang) * 62.5, 0);
                haloGroup.add(lamp);
            }
        }
        this.group.add(haloGroup);
        this.haloGroup = haloGroup;

        // 3. Sculpted Multi-Ring Orbital Citadel Sanctuaries
        const stationConfigs = [
            { pos: [88, 16, -118], scale: 1.55 },
            { pos: [-78, -22, -48], scale: 1.05 },
            { pos: [74, 38, 20], scale: 0.95 },
        ];
        for (const cfg of stationConfigs) {
            const st = new THREE.Group();
            st.position.set(...cfg.pos);
            st.scale.setScalar(cfg.scale);

            const accentMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, fog: false });
            this.accentMats.push(accentMat);

            // Stepped central cathedral spire
            st.add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.6, 22, 8), hullMat));
            const crown = new THREE.Mesh(new THREE.OctahedronGeometry(2.0, 0), darkMat);
            crown.position.y = 12.2;
            st.add(crown);
            const coreGlow = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), accentMat);
            coreGlow.position.y = 12.2;
            st.add(coreGlow);

            // Double concentric gyro rings
            const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.72, 10, 32), darkMat);
            ringOuter.rotation.x = Math.PI * 0.42;
            st.add(ringOuter);

            const ringLit = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.16, 6, 32), accentMat);
            ringLit.rotation.copy(ringOuter.rotation);
            st.add(ringLit);

            const ringInner = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.36, 8, 24), hullMat);
            ringInner.rotation.y = Math.PI * 0.28;
            ringInner.rotation.x = -0.35;
            st.add(ringInner);

            // Angled solar sails with glowing trim strips
            [-1, 1].forEach((side) => {
                const sail = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.2, 0.35), darkMat);
                sail.position.set(side * 8.2, -1.5, 0);
                sail.rotation.z = side * 0.14;
                st.add(sail);

                const strip = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.18, 0.42), accentMat);
                strip.position.copy(sail.position);
                strip.rotation.copy(sail.rotation);
                st.add(strip);
            });

            this.group.add(st);
            this.megastructures.push({
                mesh: st,
                baseY: cfg.pos[1],
                phase: Math.random() * Math.PI * 2,
                rotSpeed: 0.032,
            });
        }
    }

    _setupAsteroidBelt() {
        const count = 88;
        const geo = new THREE.DodecahedronGeometry(1.0, 0);
        // Deterministic vertex perturbation for authentic rocky silhouettes
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const s = 0.8 + 0.36 * Math.abs(Math.sin(x * 3.1 + y * 5.7 + z * 2.3));
            pos.setXYZ(i, x * s, y * s * 0.82, z * s);
        }
        geo.computeVertexNormals();

        const mat = new THREE.MeshStandardMaterial({
            color: 0x64748b,
            roughness: 0.86,
            metalness: 0.18,
            flatShading: true,
        });

        this.asteroids = new THREE.InstancedMesh(geo, mat, count);
        this.asteroids.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        const dummy = new THREE.Object3D();

        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.25;
            const radius = 58 + Math.random() * 68;
            const x = Math.cos(angle) * radius;
            const z = -55 + Math.sin(angle) * radius * 1.15;
            const y = (Math.random() - 0.5) * 68 + 8;
            const sx = 0.9 + Math.random() * 3.1;
            const sy = sx * (0.65 + Math.random() * 0.55);
            const sz = sx * (0.7 + Math.random() * 0.55);
            const rx = Math.random() * Math.PI;
            const ry = Math.random() * Math.PI;
            const rotSpeed = 0.08 + Math.random() * 0.22;
            const bobPhase = Math.random() * Math.PI * 2;

            dummy.position.set(x, y, z);
            dummy.rotation.set(rx, ry, 0);
            dummy.scale.set(sx, sy, sz);
            dummy.updateMatrix();
            this.asteroids.setMatrixAt(i, dummy.matrix);

            this.asteroidData.push({ x, y, z, sx, sy, sz, rx, ry, rotSpeed, bobPhase });
        }
        this.asteroids.instanceMatrix.needsUpdate = true;
        this.group.add(this.asteroids);
        this._astDummy = new THREE.Object3D();
    }

    _setupComets() {
        const tex = this.materialLib?.textures?.starFlare;
        for (let i = 0; i < 3; i++) {
            const grp = new THREE.Group();
            const tail = new THREE.Mesh(
                new THREE.PlaneGeometry(18, 0.7),
                new THREE.MeshBasicMaterial({
                    color: 0xe0f2fe,
                    transparent: true,
                    opacity: 0.34,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                    side: THREE.DoubleSide,
                    fog: false,
                })
            );
            tail.position.x = -9;
            grp.add(tail);

            if (tex) {
                const head = new THREE.Sprite(
                    new THREE.SpriteMaterial({
                        map: tex,
                        color: 0xffffff,
                        transparent: true,
                        opacity: 0.78,
                        blending: THREE.AdditiveBlending,
                        depthWrite: false,
                        fog: false,
                    })
                );
                head.scale.set(5.5, 5.5, 1);
                grp.add(head);
            }

            this.group.add(grp);
            this.comets.push({
                grp,
                t: i * 0.33,
                speed: 0.032 + i * 0.008,
                yBase: 28 + i * 18,
                zBase: -135 - i * 28,
            });
        }
    }

    setBiome(name = 'solar_dawn') {
        const b = BIOMES[name] || BIOMES.solar_dawn;
        this.biomeName = name;

        if (this.scene.background) this.scene.background.setHex(b.fog);
        if (this.scene.fog) {
            this.scene.fog.color.setHex(b.fog);
            this.scene.fog.density = b.fogDensity;
        }
        if (this.skyMat) {
            this.skyMat.uniforms.uTopColor.value.setHex(b.top);
            this.skyMat.uniforms.uMidColor.value.setHex(b.mid);
            this.skyMat.uniforms.uHorizonColor.value.setHex(b.horizon);
            this.skyMat.uniforms.uNebulaA.value.setHex(b.nebulaA);
            this.skyMat.uniforms.uNebulaB.value.setHex(b.nebulaB);
            this.skyMat.uniforms.uAurora.value.setHex(b.aurora);
            this.skyMat.uniforms.uSunColor.value.setHex(b.sunColor);
        }
        if (this.sunFlare) this.sunFlare.material.color.setHex(b.sunColor);
        if (this.keyLight) {
            this.keyLight.color.setHex(b.keyColor);
            this.keyLight.intensity = b.keyIntensity;
        }
        if (this.hemiLight) {
            this.hemiLight.color.setHex(b.hemiSky);
            this.hemiLight.groundColor.setHex(b.hemiGround);
        }
        if (this.rimLight) this.rimLight.color.setHex(b.rimColor);
        if (this.fillLight) this.fillLight.color.setHex(b.fillColor);
        if (this.planetMat) {
            this.planetMat.color.setHex(b.planetTint);
            this.planetMat.emissive.setHex(b.mid);
        }
        if (this.atmosMat) this.atmosMat.uniforms.uColor.value.setHex(b.atmosColor);
        if (this.ringMat) this.ringMat.color.setHex(b.ringColor);
        if (this.dustPoints) this.dustPoints.material.color.setHex(b.dust);
        for (const m of this.accentMats || []) m.color.setHex(b.accent);
        for (const n of this.nebulaSprites) {
            n.sprite.material.color.setHex(n.slot === 'A' ? b.nebulaA : b.nebulaB);
        }
        return b;
    }

    setQuality(quality) {
        this.quality = quality;
        const isLow = quality === 'LOW';
        const isHigh = quality === 'HIGH';

        if (this.keyLight) {
            this.keyLight.castShadow = !isLow;
            const targetSize = isHigh ? 1024 : 512;
            if (!isLow && this.keyLight.shadow.mapSize.x !== targetSize) {
                this.keyLight.shadow.mapSize.set(targetSize, targetSize);
                this.keyLight.shadow.map?.dispose();
                this.keyLight.shadow.map = null;
            }
        }
        for (const n of this.nebulaSprites) {
            n.sprite.visible = !isLow;
        }
        if (this.asteroids) {
            this.asteroids.visible = !isLow;
        }
        for (const c of this.comets) {
            c.grp.visible = isHigh;
        }
        if (this.dustPoints) {
            this.dustPoints.visible = !isLow;
            this.dustPoints.material.opacity = isHigh ? 0.44 : 0.24;
        }
        if (this.sunFlare) {
            this.sunFlare.visible = !isLow;
        }
    }

    setPlayableBounds(bounds) {
        if (this.boundaryBox) {
            this.group.remove(this.boundaryBox);
            this.boundaryBox.geometry.dispose();
            this.boundaryBox.material.dispose();
            this.boundaryBox = null;
        }
        // Keep screenshots & gameplay clean — omit distracting red wireframe cage around the arena
    }

    update(dt, elapsed, playerPos = null) {
        if (this.skyMat) {
            this.skyMat.uniforms.uTime.value = elapsed;
        }
        for (const layer of this.starLayers) {
            layer.pts.rotation.y += dt * layer.speed;
        }
        if (this.dustPoints && this.dustPoints.visible) {
            this.dustPoints.rotation.y -= dt * 0.01;
            if (playerPos) {
                this.dustPoints.position.lerp(playerPos, 0.06);
            }
        }
        if (this.keyLight && playerPos) {
            this.keyLight.position.set(playerPos.x + 28, playerPos.y + 44, playerPos.z + 30);
            this.keyLight.target.position.copy(playerPos);
        }
        if (this.planetMesh) {
            this.planetMesh.rotation.y += dt * 0.014;
        }
        if (this.moonPivot) {
            this.moonPivot.rotation.y += dt * 0.045;
        }
        if (this.haloGroup) {
            this.haloGroup.rotation.z += dt * 0.025;
        }
        for (const obj of this.megastructures) {
            obj.mesh.rotation.y += dt * obj.rotSpeed;
            obj.mesh.position.y = obj.baseY + Math.sin(elapsed * 0.35 + obj.phase) * 1.1;
        }
        if (this.asteroids && this.asteroids.visible && this._astDummy) {
            for (let i = 0; i < this.asteroidData.length; i++) {
                const a = this.asteroidData[i];
                this._astDummy.position.set(a.x, a.y + Math.sin(elapsed * 0.4 + a.bobPhase) * 0.65, a.z);
                this._astDummy.rotation.set(a.rx + elapsed * a.rotSpeed * 0.5, a.ry + elapsed * a.rotSpeed, 0);
                this._astDummy.scale.set(a.sx, a.sy, a.sz);
                this._astDummy.updateMatrix();
                this.asteroids.setMatrixAt(i, this._astDummy.matrix);
            }
            this.asteroids.instanceMatrix.needsUpdate = true;
        }
        for (const c of this.comets) {
            if (!c.grp.visible) continue;
            c.t = (c.t + dt * c.speed) % 1;
            const x = -180 + c.t * 360;
            const y = c.yBase - c.t * 28;
            c.grp.position.set(x, y, c.zBase);
            c.grp.rotation.z = -0.09;
        }
    }
}
