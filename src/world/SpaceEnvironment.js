import * as THREE from '../../vendor/three.module.min.js';

export const BIOMES = {
    solar_dawn: {
        top: 0x050e24,
        mid: 0x0e254c,
        horizon: 0x224673,
        nebulaA: 0x38bdf8,
        nebulaB: 0xfbbf24,
        aurora: 0x67e8f9,
        fog: 0x0c1e3b,
        fogDensity: 0.0026,
        sunColor: 0xfff2d6,
        keyColor: 0xfff5e2,
        keyIntensity: 2.18,
        hemiSky: 0xbfe9ff,
        hemiGround: 0x1d2d4a,
        rimColor: 0x818cf8,
        fillColor: 0x38bdf8,
        planetTint: 0x7dd3fc,
        atmosColor: 0x38bdf8,
        ringColor: 0xe0f2fe,
        accent: 0x38bdf8,
        dust: 0xbae6fd,
    },
    emerald_canopy: {
        top: 0x031419,
        mid: 0x082e34,
        horizon: 0x17544c,
        nebulaA: 0x34d399,
        nebulaB: 0x2dd4bf,
        aurora: 0x6ee7b7,
        fog: 0x08282b,
        fogDensity: 0.0027,
        sunColor: 0xfef3c7,
        keyColor: 0xf2ffe6,
        keyIntensity: 2.14,
        hemiSky: 0xa7f3d0,
        hemiGround: 0x112d2a,
        rimColor: 0x22d3ee,
        fillColor: 0x10b981,
        planetTint: 0x5eead4,
        atmosColor: 0x2dd4bf,
        ringColor: 0xccfbf1,
        accent: 0x34d399,
        dust: 0x6ee7b7,
    },
    amber_canyon: {
        top: 0x150b21,
        mid: 0x331b30,
        horizon: 0x723428,
        nebulaA: 0xfb923c,
        nebulaB: 0xe879f9,
        aurora: 0xfcd34d,
        fog: 0x2f1829,
        fogDensity: 0.0027,
        sunColor: 0xfde68a,
        keyColor: 0xffebd0,
        keyIntensity: 2.2,
        hemiSky: 0xfed7aa,
        hemiGround: 0x2c1927,
        rimColor: 0xf472b6,
        fillColor: 0xf59e0b,
        planetTint: 0xfdba74,
        atmosColor: 0xfb923c,
        ringColor: 0xffedd5,
        accent: 0xfbbf24,
        dust: 0xfde68a,
    },
    amethyst_rift: {
        top: 0x0b0621,
        mid: 0x1f1045,
        horizon: 0x4b226b,
        nebulaA: 0xc084fc,
        nebulaB: 0xf472b6,
        aurora: 0x93c5fd,
        fog: 0x1b0f3b,
        fogDensity: 0.0028,
        sunColor: 0xfce7f3,
        keyColor: 0xf5e8ff,
        keyIntensity: 2.12,
        hemiSky: 0xe9d5ff,
        hemiGround: 0x211138,
        rimColor: 0x38bdf8,
        fillColor: 0xc084fc,
        planetTint: 0xd8b4fe,
        atmosColor: 0xc084fc,
        ringColor: 0xf5d0fe,
        accent: 0xc084fc,
        dust: 0xe9d5ff,
    },
    sovereign_gold: {
        top: 0x080c22,
        mid: 0x161f47,
        horizon: 0x463e5c,
        nebulaA: 0xfbbf24,
        nebulaB: 0x60a5fa,
        aurora: 0xfde68a,
        fog: 0x131938,
        fogDensity: 0.0025,
        sunColor: 0xfff8dc,
        keyColor: 0xfff5db,
        keyIntensity: 2.22,
        hemiSky: 0xfef3c7,
        hemiGround: 0x1b2142,
        rimColor: 0x60a5fa,
        fillColor: 0xf59e0b,
        planetTint: 0xfde68a,
        atmosColor: 0xfbbf24,
        ringColor: 0xfef9c3,
        accent: 0xfbbf24,
        dust: 0xfef08a,
    },
    solar_foundry: {
        top: 0x170a10,
        mid: 0x3c1616,
        horizon: 0x823719,
        nebulaA: 0xf97316,
        nebulaB: 0xfacc15,
        aurora: 0xfb923c,
        fog: 0x311414,
        fogDensity: 0.0026,
        sunColor: 0xffedd5,
        keyColor: 0xffdfb8,
        keyIntensity: 2.25,
        hemiSky: 0xfed7aa,
        hemiGround: 0x331412,
        rimColor: 0xf43f5e,
        fillColor: 0xf59e0b,
        planetTint: 0xfb923c,
        atmosColor: 0xf97316,
        ringColor: 0xfde68a,
        accent: 0xfb923c,
        dust: 0xfdba74,
    },
    crystal_mirage: {
        top: 0x041121,
        mid: 0x0a2945,
        horizon: 0x1a566e,
        nebulaA: 0x22d3ee,
        nebulaB: 0xa7f3d0,
        aurora: 0x5eead4,
        fog: 0x0a263c,
        fogDensity: 0.0026,
        sunColor: 0xf0fdfa,
        keyColor: 0xe6fcff,
        keyIntensity: 2.18,
        hemiSky: 0xcffafe,
        hemiGround: 0x0e2639,
        rimColor: 0x818cf8,
        fillColor: 0x2dd4bf,
        planetTint: 0x67e8f9,
        atmosColor: 0x22d3ee,
        ringColor: 0xcffafe,
        accent: 0x22d3ee,
        dust: 0xa5f3fc,
    },
    vortex_spire: {
        top: 0x100622,
        mid: 0x280f4c,
        horizon: 0x5f1d62,
        nebulaA: 0xe879f9,
        nebulaB: 0x6366f1,
        aurora: 0xc084fc,
        fog: 0x200d3d,
        fogDensity: 0.0027,
        sunColor: 0xfdf2f8,
        keyColor: 0xf5d0fe,
        keyIntensity: 2.14,
        hemiSky: 0xf5d0fe,
        hemiGround: 0x1c0a35,
        rimColor: 0x38bdf8,
        fillColor: 0xe879f9,
        planetTint: 0xf0abfc,
        atmosColor: 0xe879f9,
        ringColor: 0xfae8ff,
        accent: 0xe879f9,
        dust: 0xf5d0fe,
    },
    ivory_citadel: {
        top: 0x0c1938,
        mid: 0x223a64,
        horizon: 0x606e92,
        nebulaA: 0xfde68a,
        nebulaB: 0x93c5fd,
        aurora: 0xfef3c7,
        fog: 0x203357,
        fogDensity: 0.0022,
        sunColor: 0xffffff,
        keyColor: 0xfffaf0,
        keyIntensity: 2.28,
        hemiSky: 0xf1f5f9,
        hemiGround: 0x293754,
        rimColor: 0xfbbf24,
        fillColor: 0x7dd3fc,
        planetTint: 0xe2e8f0,
        atmosColor: 0x93c5fd,
        ringColor: 0xfef3c7,
        accent: 0xfde68a,
        dust: 0xffffff,
    },
    eclipse_crown: {
        top: 0x08030e,
        mid: 0x1f091a,
        horizon: 0x521420,
        nebulaA: 0xf43f5e,
        nebulaB: 0xfbbf24,
        aurora: 0xfb7185,
        fog: 0x190815,
        fogDensity: 0.0026,
        sunColor: 0xfecdd3,
        keyColor: 0xffe4d6,
        keyIntensity: 2.2,
        hemiSky: 0xfecdd3,
        hemiGround: 0x210a17,
        rimColor: 0xfbbf24,
        fillColor: 0xf43f5e,
        planetTint: 0xfb7185,
        atmosColor: 0xf43f5e,
        ringColor: 0xfde68a,
        accent: 0xfbbf24,
        dust: 0xfda4af,
    },
};

function makeRadialRingGeometry(innerR, outerR, segs = 96) {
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
 * Pure orbital space-sci-fi environment (zero mountains/terrain/trees/lakes):
 * - Domain-warped GLSL galactic sky dome (Milky Way band, dark dust rift, aurora, sun corona)
 * - Multi-scale twinkling spectral starfield shader (soft round star halos, zero square pixels)
 * - Monumental banded exoplanet + drifting cloud shell + dual-layer Rayleigh limb glow +
 *   planet-shadowed silky Cassini rings + companion moons
 * - Sculptural distant Dyson halo truss, rotating orbital relay spires with blinking aviation
 *   beacons, and floating orbital docking arches tinted softly into atmospheric fog
 * - Instanced tumbling asteroid belt, slow comet streaks & soft orbital dust motes
 * - Balanced 3-point + hemisphere orbital lighting across all 10 biome palettes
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
        this.beacons = [];
        this.accentMats = [];
        this.asteroids = null;
        this.asteroidData = [];
        this.dustPoints = null;
        this.cloudMesh = null;
        this.boundaryBox = null;
        this.sunDir = new THREE.Vector3(0.48, 0.34, -0.81).normalize();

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
        this.scene.background = new THREE.Color(0x0c1e3b);
        this.scene.fog = new THREE.FogExp2(0x0c1e3b, 0.0026);
        if (this.materialLib?.envMap) {
            this.scene.environment = this.materialLib.envMap;
        }

        // Planetary bounce hemisphere light (calibrated so undersides read clearly without washing shadows)
        this.hemiLight = new THREE.HemisphereLight(0xbfe9ff, 0x1d2d4a, 0.98);
        this.scene.add(this.hemiLight);

        // Crisp warm key DirectionalLight with soft PCF shadows
        this.keyLight = new THREE.DirectionalLight(0xfff5e2, 2.18);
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
        this.keyLight.shadow.radius = 2.5;
        this.scene.add(this.keyLight);
        this.scene.add(this.keyLight.target);

        // Vivid cool rim light carving heroic silhouettes against cosmic backdrop
        this.rimLight = new THREE.DirectionalLight(0x818cf8, 1.15);
        this.rimLight.position.set(-46, 16, -40);
        this.scene.add(this.rimLight);

        // Subtle planetary-bounce fill so flipped gravity surfaces (ceilings & walls) gleam cleanly
        this.fillLight = new THREE.DirectionalLight(0x38bdf8, 0.62);
        this.fillLight.position.set(16, -42, 22);
        this.scene.add(this.fillLight);
    }

    _setupSkyDome() {
        const domeGeo = new THREE.SphereGeometry(285, 44, 28);
        this.skyMat = new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
            uniforms: {
                uTime: { value: 0 },
                uTopColor: { value: new THREE.Color(0x050e24) },
                uMidColor: { value: new THREE.Color(0x0e254c) },
                uHorizonColor: { value: new THREE.Color(0x224673) },
                uNebulaA: { value: new THREE.Color(0x38bdf8) },
                uNebulaB: { value: new THREE.Color(0xfbbf24) },
                uAurora: { value: new THREE.Color(0x67e8f9) },
                uSunDir: { value: this.sunDir.clone() },
                uSunColor: { value: new THREE.Color(0xfff2d6) },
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

                float hash21(vec2 p) {
                    p = fract(p * vec2(123.34, 456.21));
                    p += dot(p, p + 45.32);
                    return fract(p.x * p.y);
                }

                // Multi-octave swirling domain-warped trig fBm (WebGL1/WebGL2 safe)
                float trigFbm(vec3 p) {
                    float f = 0.0;
                    f += 0.46 * sin(p.x * 2.1 + sin(p.y * 1.85 + p.z * 1.45));
                    f += 0.27 * cos(p.z * 3.7 + sin(p.x * 3.2 - p.y * 2.5));
                    f += 0.15 * sin(p.y * 6.3 + p.x * 5.1 + cos(p.z * 4.9));
                    f += 0.08 * cos(p.x * 10.8 - p.z * 9.4 + p.y * 7.6);
                    f += 0.04 * sin(p.z * 16.5 + p.x * 14.2 - p.y * 12.1);
                    return clamp(f * 0.5 + 0.5, 0.0, 1.0);
                }

                void main() {
                    vec3 d = normalize(vDir);
                    float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);

                    // Deep cosmic zenith gradient
                    vec3 col = mix(uHorizonColor * 0.68, uMidColor * 0.72, smoothstep(0.22, 0.56, h));
                    col = mix(col, uTopColor * 0.62, smoothstep(0.52, 0.96, h));

                    // Faint atmospheric orbital glow belt near equatorial plane
                    float eqGlow = exp(-abs(d.y + 0.04) * 6.2);
                    col += mix(uNebulaA, uNebulaB, 0.28) * eqGlow * 0.13;

                    // Tilted Milky Way galactic band + central core glow + dark dust rift
                    vec3 gCoord = vec3(
                        d.x * 0.85 + d.y * 0.52,
                        -d.x * 0.52 + d.y * 0.85,
                        d.z
                    );
                    float curve = 0.12 * sin(gCoord.x * 2.3 + 0.4);
                    float band = exp(-abs(gCoord.y - curve) * 4.0);
                    float coreBand = exp(-abs(gCoord.y - curve) * 8.5);

                    vec3 warp = vec3(
                        trigFbm(gCoord * 1.4 + vec3(0.0, uTime * 0.005, 1.2)),
                        trigFbm(gCoord * 1.4 + vec3(2.4, -0.8, 0.0)),
                        0.0
                    );
                    float cloudA = trigFbm(gCoord * 2.0 + warp * 0.65 + vec3(0.0, 0.0, uTime * 0.006));
                    float cloudB = trigFbm(gCoord * 4.1 - warp * 0.45 + vec3(1.9, -1.5, 0.3));

                    // Sculpted swirling nebula ribbons matched to biome palette
                    float nebulaMask = band * smoothstep(0.32, 0.92, cloudA);
                    vec3 nebCol = mix(uNebulaA, uNebulaB, smoothstep(0.25, 0.78, cloudB));
                    col += nebCol * nebulaMask * 0.42;

                    // Milky Way star-dense bright core bulge
                    float coreDir = pow(max(dot(d, normalize(vec3(-0.35, 0.18, -0.92))), 0.0), 3.4);
                    col += mix(uNebulaB, vec3(0.92, 0.95, 1.0), 0.55) * coreBand * coreDir * 0.28;
                    col += vec3(0.75, 0.84, 1.0) * coreBand * smoothstep(0.45, 0.95, cloudA) * 0.10;

                    // Dark interstellar dust rift carving contrast through the galactic plane
                    float rift = coreBand * smoothstep(0.50, 0.86, cloudB);
                    col *= 1.0 - rift * 0.28;

                    // Delicate undulating upper cosmic aurora ribbon
                    float aurWave = sin(d.x * 4.8 + d.z * 3.1 + uTime * 0.15) * 0.08
                                  + cos(d.x * 8.6 - uTime * 0.10) * 0.032;
                    float aurBand = exp(-abs(d.y - 0.24 - aurWave) * 16.0) * smoothstep(-0.25, 0.9, -d.z);
                    col += uAurora * aurBand * (0.14 + 0.09 * sin(d.x * 11.0 + uTime * 0.28));

                    // Radiant distant star/sun disc + multi-tier corona
                    float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
                    float corona = pow(sunDot, 14.0) * 0.28 + pow(sunDot, 96.0) * 0.65;
                    float disk = smoothstep(0.9968, 0.9989, sunDot) * 1.48;
                    col += uSunColor * (corona + disk);

                    // Subtle anti-banding dither on smooth cosmic gradients
                    float dither = (hash21(gl_FragCoord.xy) - 0.5) * 0.008;
                    gl_FragColor = vec4(max(col + dither, 0.0), 1.0);
                }
            `,
        });
        this.skyDome = new THREE.Mesh(domeGeo, this.skyMat);
        this.group.add(this.skyDome);
        this._skyFastTex = null;
        this.skyBasicMat = new THREE.MeshBasicMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
        });

        if (this.materialLib?.textures?.starFlare) {
            this.sunFlare = new THREE.Sprite(
                new THREE.SpriteMaterial({
                    map: this.materialLib.textures.starFlare,
                    color: 0xfff2d6,
                    transparent: true,
                    opacity: 0.72,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                    fog: false,
                })
            );
            this.sunFlare.position.copy(this.sunDir).multiplyScalar(228);
            this.sunFlare.scale.set(92, 92, 1);
            this.group.add(this.sunFlare);
        }
    }

    _setupStars() {
        // Spectral star tint distribution (O/B blue, A white, G pale gold, K warm amber, M rose)
        const palette = [
            new THREE.Color(0xffffff),
            new THREE.Color(0xbae6fd),
            new THREE.Color(0xdbeafe),
            new THREE.Color(0xfef3c7),
            new THREE.Color(0xfed7aa),
            new THREE.Color(0xe9d5ff),
            new THREE.Color(0x93c5fd),
        ];

        const configs = [
            { count: 1750, minR: 155, maxR: 262, minSize: 1.6, maxSize: 3.6, opacity: 0.86, speed: 0.0014 },
            { count: 680, minR: 108, maxR: 192, minSize: 2.8, maxSize: 6.2, opacity: 0.96, speed: 0.0032 },
            { count: 95, minR: 112, maxR: 175, minSize: 5.5, maxSize: 10.5, opacity: 1.0, speed: 0.0036 },
        ];

        const makeStarShader = (opacity) => new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            fog: false,
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: opacity },
                uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
            },
            vertexShader: /* glsl */ `
                attribute float aSize;
                attribute float aPhase;
                attribute float aTwinkle;
                attribute vec3 aColor;
                uniform float uTime;
                uniform float uPixelRatio;
                varying vec3 vColor;
                varying float vTwinkle;
                void main() {
                    vColor = aColor;
                    vTwinkle = 0.68 + 0.32 * sin(uTime * aTwinkle + aPhase);
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = aSize * uPixelRatio * (180.0 / max(40.0, -mvPosition.z));
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: /* glsl */ `
                uniform float uOpacity;
                varying vec3 vColor;
                varying float vTwinkle;
                void main() {
                    vec2 p = gl_PointCoord - 0.5;
                    float d = length(p) * 2.0;
                    if (d > 1.0) discard;
                    // Crisp bright pinpoint core + soft circular halo + tiny cross glint
                    float core = exp(-d * d * 7.5);
                    float halo = pow(max(0.0, 1.0 - d), 2.4) * 0.45;
                    float glint = (exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 6.0)
                                 + exp(-abs(p.x) * 28.0) * exp(-abs(p.y) * 6.0)) * 0.25;
                    float alpha = (core + halo + glint) * uOpacity * vTwinkle;
                    gl_FragColor = vec4(vColor * (0.9 + core * 0.5), clamp(alpha, 0.0, 1.0));
                }
            `,
        });

        for (const cfg of configs) {
            const positions = new Float32Array(cfg.count * 3);
            const colors = new Float32Array(cfg.count * 3);
            const sizes = new Float32Array(cfg.count);
            const phases = new Float32Array(cfg.count);
            const twinkles = new Float32Array(cfg.count);

            for (let i = 0; i < cfg.count; i++) {
                const r = cfg.minR + Math.random() * (cfg.maxR - cfg.minR);
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.acos(2 * Math.random() - 1);

                positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
                positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
                positions[i * 3 + 2] = r * Math.cos(phi);

                const c = palette[i % palette.length];
                const b = 0.65 + Math.random() * 0.35;
                colors[i * 3] = c.r * b;
                colors[i * 3 + 1] = c.g * b;
                colors[i * 3 + 2] = c.b * b;

                sizes[i] = cfg.minSize + Math.pow(Math.random(), 2.0) * (cfg.maxSize - cfg.minSize);
                phases[i] = Math.random() * Math.PI * 2;
                twinkles[i] = 1.1 + Math.random() * 2.8;
            }

            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
            geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
            geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
            geo.setAttribute('aTwinkle', new THREE.BufferAttribute(twinkles, 1));

            const mat = makeStarShader(cfg.opacity);
            const pts = new THREE.Points(geo, mat);
            this.group.add(pts);
            this.starLayers.push({ pts, mat, speed: cfg.speed });
        }
    }

    _setupNebulae() {
        const tex = this.materialLib?.textures?.nebulaGlow;
        if (!tex) return;

        const clouds = [
            { pos: [-102, 40, -152], scale: 142, opacity: 0.25, slot: 'A' },
            { pos: [112, -14, -168], scale: 158, opacity: 0.22, slot: 'B' },
            { pos: [-24, 74, -198], scale: 176, opacity: 0.19, slot: 'A' },
            { pos: [54, 48, 96], scale: 122, opacity: 0.15, slot: 'B' },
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
        const count = 320;
        const positions = new Float32Array(count * 3);
        const phases = new Float32Array(count);
        const sizes = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 96;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 74;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 118;
            phases[i] = Math.random() * Math.PI * 2;
            sizes[i] = 1.6 + Math.random() * 2.8;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
        geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

        this.dustMat = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            uniforms: {
                uTime: { value: 0 },
                uColor: { value: new THREE.Color(0xbae6fd) },
                uOpacity: { value: 0.44 },
                uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
            },
            vertexShader: /* glsl */ `
                attribute float aPhase;
                attribute float aSize;
                uniform float uTime;
                uniform float uPixelRatio;
                varying float vAlpha;
                void main() {
                    vAlpha = 0.45 + 0.55 * sin(uTime * 1.4 + aPhase);
                    vec4 mv = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = aSize * uPixelRatio * (48.0 / max(10.0, -mv.z));
                    gl_Position = projectionMatrix * mv;
                }
            `,
            fragmentShader: /* glsl */ `
                uniform vec3 uColor;
                uniform float uOpacity;
                varying float vAlpha;
                void main() {
                    float d = length(gl_PointCoord - 0.5) * 2.0;
                    if (d > 1.0) discard;
                    float falloff = pow(max(0.0, 1.0 - d), 2.2);
                    gl_FragColor = vec4(uColor, falloff * uOpacity * vAlpha);
                }
            `,
        });

        this.dustPoints = new THREE.Points(geo, this.dustMat);
        this.group.add(this.dustPoints);
    }

    _setupOrbitalArchitecture() {
        // Fog-blended metallic architectural materials for monumental scale & aerial depth
        const hullMat = new THREE.MeshStandardMaterial({
            color: 0x4b5c76,
            metalness: 0.76,
            roughness: 0.34,
        });
        const darkMat = new THREE.MeshStandardMaterial({
            color: 0x1a2538,
            metalness: 0.84,
            roughness: 0.28,
        });
        this.accentMats = [];

        // 1. Monumental Banded Exoplanet + Drifting Cloud Shell + Dual-Layer Rayleigh Atmos +
        //    Planet-Shadowed Silky Cassini Rings + Companion Moons
        const planetGroup = new THREE.Group();
        planetGroup.position.set(-88, 30, -148);
        const planetRadius = 24.5;

        this.planetMat = new THREE.MeshStandardMaterial({
            color: 0x7dd3fc,
            map: this.materialLib?.textures?.planetMap || null,
            roughness: 0.78,
            metalness: 0.06,
            emissive: 0x0c4a6e,
            emissiveIntensity: 0.22,
            fog: false,
        });
        this.planetMesh = new THREE.Mesh(new THREE.SphereGeometry(planetRadius, 48, 32), this.planetMat);
        planetGroup.add(this.planetMesh);

        // Drifting swirling equatorial cloud shell rotating slightly faster than surface
        if (this.materialLib?.textures?.planetClouds) {
            this.cloudMat = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                map: this.materialLib.textures.planetClouds,
                transparent: true,
                opacity: 0.78,
                roughness: 0.9,
                metalness: 0.0,
                depthWrite: false,
                fog: false,
            });
            this.cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(planetRadius + 0.36, 40, 28), this.cloudMat);
            planetGroup.add(this.cloudMesh);
        }

        // Inner FrontSide Rayleigh limb scatter rim hugging sunlit planetary horizon
        this.limbMat = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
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
                    float rim = pow(1.0 - max(dot(vNormalW, vViewDir), 0.0), 3.4);
                    float sun = smoothstep(-0.35, 0.75, dot(vNormalW, normalize(uSunDir)));
                    vec3 col = mix(uColor, vec3(1.0, 0.97, 0.92), sun * 0.25);
                    gl_FragColor = vec4(col * (0.35 + sun * 0.95), rim * (0.32 + sun * 0.62));
                }
            `,
        });
        planetGroup.add(new THREE.Mesh(new THREE.SphereGeometry(planetRadius + 0.58, 40, 28), this.limbMat));

        // Outer BackSide soft Rayleigh atmospheric corona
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
                    float viewFalloff = pow(clamp(dot(-vNormalW, vViewDir), 0.0, 1.0), 3.8);
                    float sunSide = smoothstep(-0.32, 0.88, dot(vNormalW, normalize(uSunDir)));
                    gl_FragColor = vec4(uColor * (0.48 + sunSide * 1.05), viewFalloff * 0.88);
                }
            `,
        });
        planetGroup.add(new THREE.Mesh(new THREE.SphereGeometry(planetRadius + 3.4, 36, 24), this.atmosMat));

        // Planet-shadowed silky multi-band Cassini orbital rings
        this.ringMat = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            fog: false,
            uniforms: {
                tRing: { value: this.materialLib?.textures?.ringMap || null },
                uColor: { value: new THREE.Color(0xe0f2fe) },
                uSunDir: { value: this.sunDir.clone() },
                uPlanetCenter: { value: planetGroup.position.clone() },
                uPlanetRadius: { value: planetRadius * 0.99 },
            },
            vertexShader: /* glsl */ `
                varying vec2 vUv;
                varying vec3 vWorldPos;
                void main() {
                    vUv = uv;
                    vec4 wp = modelMatrix * vec4(position, 1.0);
                    vWorldPos = wp.xyz;
                    gl_Position = projectionMatrix * viewMatrix * wp;
                }
            `,
            fragmentShader: /* glsl */ `
                uniform sampler2D tRing;
                uniform vec3 uColor;
                uniform vec3 uSunDir;
                uniform vec3 uPlanetCenter;
                uniform float uPlanetRadius;
                varying vec2 vUv;
                varying vec3 vWorldPos;
                void main() {
                    vec4 tex = texture2D(tRing, vec2(vUv.x, 0.5));
                    // Analytical ray-sphere shadow cast by exoplanet across back of its own rings
                    vec3 rel = vWorldPos - uPlanetCenter;
                    vec3 L = normalize(uSunDir);
                    float proj = dot(rel, L);
                    float shadow = 1.0;
                    if (proj < 0.0) {
                        vec3 perp = rel - L * proj;
                        float dist = length(perp);
                        shadow = mix(0.16, 1.0, smoothstep(uPlanetRadius * 0.92, uPlanetRadius * 1.08, dist));
                    }
                    vec3 col = tex.rgb * uColor * shadow;
                    gl_FragColor = vec4(col, tex.a * 0.78);
                }
            `,
        });
        const ring = new THREE.Mesh(makeRadialRingGeometry(31, 53, 96), this.ringMat);
        ring.rotation.x = Math.PI * 0.39;
        ring.rotation.y = 0.24;
        planetGroup.add(ring);

        // Distant companion moons (primary cratered + secondary shepherd moon)
        this.moonPivot = new THREE.Group();
        const moon = new THREE.Mesh(
            new THREE.SphereGeometry(3.8, 22, 18),
            new THREE.MeshStandardMaterial({
                color: 0xdbeafe,
                roughness: 0.9,
                metalness: 0.04,
                emissive: 0x1e293b,
                emissiveIntensity: 0.14,
                fog: false,
            })
        );
        moon.position.set(42, 10, 14);
        this.moonPivot.add(moon);

        const moonSmall = new THREE.Mesh(
            new THREE.SphereGeometry(1.75, 16, 12),
            new THREE.MeshStandardMaterial({
                color: 0x94a3b8,
                roughness: 0.92,
                metalness: 0.06,
                fog: false,
            })
        );
        moonSmall.position.set(-48, -8, 24);
        this.moonPivot.add(moonSmall);
        planetGroup.add(this.moonPivot);

        this.group.add(planetGroup);
        this.planetGroup = planetGroup;
        this.megastructures.push({ mesh: planetGroup, baseY: 30, phase: 0, rotSpeed: 0.005 });

        // 2. Monumental Distant Segmented Dyson Ring / Halo Truss encircling -Z horizon
        const haloGroup = new THREE.Group();
        haloGroup.position.set(0, 12, -112);
        haloGroup.rotation.x = 0.13;

        const gateGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.82 });
        this.accentMats.push(gateGlowMat);

        // Double concentric truss chord rings
        haloGroup.add(new THREE.Mesh(new THREE.TorusGeometry(68, 1.35, 10, 72), hullMat));
        haloGroup.add(new THREE.Mesh(new THREE.TorusGeometry(64.2, 0.72, 8, 72), darkMat));
        haloGroup.add(new THREE.Mesh(new THREE.TorusGeometry(65.8, 0.24, 6, 72), gateGlowMat));

        // Segmented radial armor fins, cross-truss ribs (InstancedMesh) & blinking navigation beacons
        const finGeo = new THREE.BoxGeometry(1.8, 6.2, 2.4);
        const segArcGeo = new THREE.BoxGeometry(9.5, 2.6, 3.2);
        const beaconGeo = new THREE.SphereGeometry(0.62, 8, 8);
        const finInst = new THREE.InstancedMesh(finGeo, darkMat, 16);
        const segInst = new THREE.InstancedMesh(segArcGeo, hullMat, 8);
        const instDummy = new THREE.Object3D();
        let segIdx = 0;
        for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2;
            instDummy.position.set(Math.cos(ang) * 66.2, Math.sin(ang) * 66.2, 0);
            instDummy.rotation.set(0, 0, ang + Math.PI * 0.5);
            instDummy.scale.set(1, 1, 1);
            instDummy.updateMatrix();
            finInst.setMatrixAt(i, instDummy.matrix);

            if (i % 2 === 0) {
                instDummy.position.set(Math.cos(ang + Math.PI / 16) * 68.4, Math.sin(ang + Math.PI / 16) * 68.4, 0);
                instDummy.rotation.set(0, 0, ang + Math.PI / 16 + Math.PI * 0.5);
                instDummy.updateMatrix();
                segInst.setMatrixAt(segIdx++, instDummy.matrix);

                const bMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9, fog: false });
                const beacon = new THREE.Mesh(beaconGeo, bMat);
                beacon.position.set(Math.cos(ang) * 62.6, Math.sin(ang) * 62.6, 0.8);
                haloGroup.add(beacon);
                this.beacons.push({ mat: bMat, phase: i * 0.85, speed: 2.2 + (i % 3) * 0.45 });
            }
        }
        finInst.instanceMatrix.needsUpdate = true;
        segInst.instanceMatrix.needsUpdate = true;
        haloGroup.add(finInst, segInst);
        this.group.add(haloGroup);
        this.haloGroup = haloGroup;

        // 3. Distant Floating Orbital Docking Arches flanking the arena corridor
        const archConfigs = [
            { pos: [-54, 4, -84], rotY: 0.34, scale: 1.0 },
            { pos: [54, 4, -84], rotY: -0.34, scale: 1.0 },
            { pos: [-68, 10, -28], rotY: 0.58, scale: 0.82 },
            { pos: [68, 10, -28], rotY: -0.58, scale: 0.82 },
        ];
        for (let i = 0; i < archConfigs.length; i++) {
            const ac = archConfigs[i];
            const arch = new THREE.Group();
            arch.position.set(...ac.pos);
            arch.rotation.y = ac.rotY;
            arch.scale.setScalar(ac.scale);

            const arcMain = new THREE.Mesh(new THREE.TorusGeometry(24, 1.1, 8, 36, Math.PI * 0.85), hullMat);
            arcMain.rotation.z = Math.PI * 0.57;
            arch.add(arcMain);

            const arcTrim = new THREE.Mesh(new THREE.TorusGeometry(22.6, 0.22, 6, 36, Math.PI * 0.82), gateGlowMat);
            arcTrim.rotation.z = Math.PI * 0.585;
            arch.add(arcTrim);

            // Clamped strut pylons locked flush onto exact arch start/end tips
            [Math.PI * 0.57, Math.PI * 0.57 + Math.PI * 0.85].forEach((tipAng) => {
                const clamp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.8, 3.0), darkMat);
                clamp.position.set(Math.cos(tipAng) * 24, Math.sin(tipAng) * 24, 0);
                clamp.rotation.z = tipAng + Math.PI * 0.5;
                arch.add(clamp);
            });
            this.group.add(arch);
        }

        // 4. Rotating Orbital Relay Spires with counter-rotating comms rings & aviation beacons
        const stationConfigs = [
            { pos: [92, 16, -122], scale: 1.62 },
            { pos: [-82, -20, -52], scale: 1.1 },
            { pos: [78, 36, 22], scale: 0.98 },
        ];
        for (let si = 0; si < stationConfigs.length; si++) {
            const cfg = stationConfigs[si];
            const st = new THREE.Group();
            st.position.set(...cfg.pos);
            st.scale.setScalar(cfg.scale);

            const accentMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
            this.accentMats.push(accentMat);

            // Stepped central cathedral spire & dish hub
            st.add(new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.7, 25, 8), hullMat));
            const midBand = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 1.8, 12), darkMat);
            midBand.position.y = 3.2;
            st.add(midBand);

            const crown = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), darkMat);
            crown.position.y = 14.0;
            st.add(crown);
            const coreGlow = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), accentMat);
            coreGlow.position.y = 14.0;
            st.add(coreGlow);

            // Blinking red/amber aviation beacons at top & bottom spire tips
            const tipBeaconMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.95, fog: false });
            const tipTop = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 8), tipBeaconMat);
            tipTop.position.y = 16.5;
            const tipBot = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), tipBeaconMat);
            tipBot.position.y = -13.2;
            st.add(tipTop, tipBot);
            this.beacons.push({ mat: tipBeaconMat, phase: si * 1.9, speed: 3.1 });

            // Double concentric counter-rotating comms gyro rings
            const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.72, 10, 32), darkMat);
            ringOuter.rotation.x = Math.PI * 0.42;
            st.add(ringOuter);

            const ringLit = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.16, 6, 32), accentMat);
            ringLit.rotation.copy(ringOuter.rotation);
            st.add(ringLit);

            const ringInner = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.36, 8, 24), hullMat);
            ringInner.rotation.y = Math.PI * 0.28;
            ringInner.rotation.x = -0.35;
            st.add(ringInner);

            // Angled solar sails with glowing trim strips
            [-1, 1].forEach((side) => {
                const sail = new THREE.Mesh(new THREE.BoxGeometry(11.8, 2.2, 0.35), darkMat);
                sail.position.set(side * 8.4, -1.5, 0);
                sail.rotation.z = side * 0.14;
                st.add(sail);

                const strip = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.18, 0.42), accentMat);
                strip.position.copy(sail.position);
                strip.rotation.copy(sail.rotation);
                st.add(strip);
            });

            this.group.add(st);
            this.megastructures.push({
                mesh: st,
                ringInner,
                baseY: cfg.pos[1],
                phase: Math.random() * Math.PI * 2,
                rotSpeed: 0.032,
            });
        }
    }

    _setupAsteroidBelt() {
        const count = 88;
        const geo = new THREE.DodecahedronGeometry(1.0, 0);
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
            color: 0x5c6b82,
            roughness: 0.88,
            metalness: 0.16,
            flatShading: true,
        });

        this.asteroids = new THREE.InstancedMesh(geo, mat, count);
        this.asteroids.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        const dummy = new THREE.Object3D();

        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.25;
            const radius = 62 + Math.random() * 72;
            const x = Math.cos(angle) * radius;
            const z = -58 + Math.sin(angle) * radius * 1.15;
            const y = (Math.random() - 0.5) * 68 + 8;
            const sx = 0.85 + Math.random() * 3.0;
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
                new THREE.PlaneGeometry(20, 0.7),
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
            tail.position.x = -10;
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
                head.scale.set(5.6, 5.6, 1);
                grp.add(head);
            }

            this.group.add(grp);
            this.comets.push({
                grp,
                t: i * 0.33,
                speed: 0.032 + i * 0.008,
                yBase: 28 + i * 18,
                zBase: -138 - i * 28,
            });
        }
    }

    _bakeFastSkyTexture(b) {
        if (typeof document === 'undefined') return null;
        const w = 512;
        const h = 256;
        const canvas = this._skyCanvas || document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        this._skyCanvas = canvas;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        const hex = (n) => `#${(n & 0xffffff).toString(16).padStart(6, '0')}`;
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0.0, hex(b.top));
        grad.addColorStop(0.45, hex(b.mid));
        grad.addColorStop(0.68, hex(b.horizon));
        grad.addColorStop(1.0, hex(b.top));
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Soft diagonal Milky Way nebula clouds (zero per-pixel fBM cost at runtime!)
        const drawGlow = (x, y, r, colorHex, alpha) => {
            const g = ctx.createRadialGradient(x, y, 0, x, y, r);
            const rC = (colorHex >> 16) & 255;
            const gC = (colorHex >> 8) & 255;
            const bC = colorHex & 255;
            g.addColorStop(0, `rgba(${rC},${gC},${bC},${alpha})`);
            g.addColorStop(1, `rgba(${rC},${gC},${bC},0)`);
            ctx.fillStyle = g;
            ctx.fillRect(x - r, y - r, r * 2, r * 2);
        };
        drawGlow(w * 0.25, h * 0.38, 120, b.nebulaA, 0.32);
        drawGlow(w * 0.56, h * 0.42, 140, b.nebulaB, 0.24);
        drawGlow(w * 0.78, h * 0.32, 110, b.aurora, 0.22);
        drawGlow(w * 0.14, h * 0.50, 100, b.aurora, 0.16);
        drawGlow(w * 0.65, h * 0.30, 82, b.sunColor, 0.40);

        if (this._skyFastTex) this._skyFastTex.dispose();
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        this._skyFastTex = tex;
        if (this.skyBasicMat) {
            this.skyBasicMat.map = tex;
            this.skyBasicMat.needsUpdate = true;
        }
        return tex;
    }

    setBiome(name = 'solar_dawn') {
        const b = BIOMES[name] || BIOMES.solar_dawn;
        this.biomeName = name;
        this._bakeFastSkyTexture(b);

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
        if (this.limbMat) this.limbMat.uniforms.uColor.value.setHex(b.atmosColor);
        if (this.atmosMat) this.atmosMat.uniforms.uColor.value.setHex(b.atmosColor);
        if (this.ringMat) this.ringMat.uniforms.uColor.value.setHex(b.ringColor);
        if (this.dustMat) this.dustMat.uniforms.uColor.value.setHex(b.dust);
        for (const m of this.accentMats || []) m.color.setHex(b.accent);
        for (const n of this.nebulaSprites) {
            n.sprite.material.color.setHex(n.slot === 'A' ? b.nebulaA : b.nebulaB);
        }
        return b;
    }

    setQuality(quality) {
        this.quality = quality;
        const isLow = quality === 'LOW';
        const isUltra = quality === 'ULTRA';
        const isHigh = quality === 'HIGH' || isUltra;

        if (this.keyLight) {
            this.keyLight.castShadow = !isLow;
            const targetSize = isUltra ? 2048 : (isHigh ? 1024 : 512);
            if (!isLow && this.keyLight.shadow.mapSize.x !== targetSize) {
                this.keyLight.shadow.mapSize.set(targetSize, targetSize);
                this.keyLight.shadow.map?.dispose();
                this.keyLight.shadow.map = null;
            }
            this.keyLight.shadow.radius = isUltra ? 3.2 : 2.5;
        }
        if (this.cloudMesh) {
            this.cloudMesh.visible = !isLow;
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
        if (this.dustPoints && this.dustMat) {
            this.dustPoints.visible = !isLow;
            this.dustMat.uniforms.uOpacity.value = isUltra ? 0.58 : (isHigh ? 0.44 : 0.24);
            const rawDpr = window.devicePixelRatio || 1;
            const dpr = isLow ? 1.0 : (isUltra ? Math.min(rawDpr, 2.0) : (isHigh ? Math.min(rawDpr, 1.5) : Math.min(rawDpr, 1.25)));
            this.dustMat.uniforms.uPixelRatio.value = dpr;
        }
        if (this.skyDome) {
            this.skyDome.material = isHigh ? this.skyMat : this.skyBasicMat;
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
        // Keep screenshots & gameplay clean — omit distracting wireframe cage around arena
    }

    update(dt, elapsed, playerPos = null) {
        if (this.skyMat) {
            this.skyMat.uniforms.uTime.value = elapsed;
        }
        for (const layer of this.starLayers) {
            layer.pts.rotation.y += dt * layer.speed;
            if (layer.mat) layer.mat.uniforms.uTime.value = elapsed;
        }
        if (this.dustPoints && this.dustPoints.visible) {
            this.dustPoints.rotation.y -= dt * 0.01;
            if (this.dustMat) this.dustMat.uniforms.uTime.value = elapsed;
            if (playerPos) {
                this.dustPoints.position.lerp(playerPos, 0.06);
            }
        }
        if (this.keyLight && playerPos) {
            this.keyLight.position.set(playerPos.x + 28, playerPos.y + 44, playerPos.z + 30);
            this.keyLight.target.position.copy(playerPos);
        }
        if (this.planetMesh) {
            this.planetMesh.rotation.y += dt * 0.012;
        }
        if (this.cloudMesh && this.cloudMesh.visible) {
            this.cloudMesh.rotation.y += dt * 0.022;
        }
        if (this.ringMat && this.planetGroup) {
            this.ringMat.uniforms.uPlanetCenter.value.copy(this.planetGroup.position);
        }
        if (this.moonPivot) {
            this.moonPivot.rotation.y += dt * 0.042;
        }
        if (this.haloGroup) {
            this.haloGroup.rotation.z += dt * 0.022;
        }
        for (const obj of this.megastructures) {
            obj.mesh.rotation.y += dt * obj.rotSpeed;
            obj.mesh.position.y = obj.baseY + Math.sin(elapsed * 0.35 + obj.phase) * 1.1;
            if (obj.ringInner) {
                obj.ringInner.rotation.z -= dt * 0.14;
            }
        }
        for (const b of this.beacons) {
            const pulse = Math.pow(Math.max(0, Math.sin(elapsed * b.speed + b.phase)), 6.0);
            b.mat.opacity = 0.22 + pulse * 0.78;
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

    dispose() {
        this.scene.remove(this.group);
        this.group.traverse((child) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                for (const m of mats) m?.dispose();
            }
        });
    }
}
