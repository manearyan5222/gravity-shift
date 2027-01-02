import * as THREE from '../../vendor/three.module.min.js';
import { intersectCapsuleOBB } from '../core/Collision.js';

export const OBSTACLE_TYPES = {
    THORN_SWEEPER: 'THORN_SWEEPER',
    SPIN_BLADE: 'SPIN_BLADE',
    PULSING_BARRIER: 'PULSING_BARRIER',
    BUMPER_IDOL: 'BUMPER_IDOL',
    CRUSHER: 'CRUSHER',
    GRAVITY_WELL: 'GRAVITY_WELL',
};

const BARRIER_VERT = /* glsl */ `
    varying vec2 vUv;
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
    }
`;

const BARRIER_FRAG = /* glsl */ `
    uniform float uTime;
    uniform float uHorizontal;
    varying vec2 vUv;
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    void main() {
        float across = mix(vUv.x, vUv.y, uHorizontal);
        float along = mix(vUv.y, vUv.x, uHorizontal);

        float scrollA = sin(across * 28.0 - uTime * 16.0) * 0.5 + 0.5;
        float scrollB = sin(across * 13.0 + uTime * 9.5 + sin(along * 18.0 + uTime * 6.0) * 1.4) * 0.5 + 0.5;
        float arc = sin(along * 34.0 - uTime * 11.0 + scrollA * 2.5) * 0.5 + 0.5;

        float edgeBoost = smoothstep(0.32, 0.5, abs(across - 0.5));
        float endBoost = smoothstep(0.36, 0.5, abs(along - 0.5));
        float core = pow(scrollA * 0.6 + scrollB * 0.4, 1.35);

        vec3 baseCrimson = vec3(0.95, 0.14, 0.24);
        vec3 hotPink = vec3(1.0, 0.46, 0.58);
        vec3 whiteHot = vec3(1.0, 0.93, 0.9);

        vec3 col = mix(baseCrimson, hotPink, core * 0.72 + arc * 0.28);
        col = mix(col, whiteHot, clamp(edgeBoost * 0.8 + endBoost * 0.45 + core * 0.22, 0.0, 0.9));

        float flicker = 0.86 + 0.14 * sin(uTime * 38.0 + along * 8.0);
        float alpha = clamp((0.68 + core * 0.28 + edgeBoost * 0.25) * flicker, 0.58, 0.96);
        gl_FragColor = vec4(col, alpha);
    }
`;

const SINGULARITY_VERT = /* glsl */ `
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    varying vec3 vLocalPos;
    void main() {
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
    }
`;

const SINGULARITY_HALO_FRAG = /* glsl */ `
    uniform float uTime;
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    varying vec3 vLocalPos;
    void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float fresnel = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 1.9);
        float swirl = sin(atan(vLocalPos.z, vLocalPos.x) * 4.0 + vLocalPos.y * 5.0 - uTime * 4.8) * 0.5 + 0.5;
        vec3 col = mix(vec3(0.38, 0.14, 0.82), vec3(0.84, 0.46, 1.0), fresnel * 0.7 + swirl * 0.3);
        col += vec3(0.95, 0.72, 1.0) * pow(fresnel, 3.0) * 0.65;
        float alpha = clamp(fresnel * (0.72 + swirl * 0.36), 0.0, 0.95);
        gl_FragColor = vec4(col, alpha);
    }
`;

const ACCRETION_DISK_VERT = /* glsl */ `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const ACCRETION_DISK_FRAG = /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r < 0.24 || r > 1.0) discard;
        float a = atan(p.y, p.x);
        float spiralA = sin(a * 3.0 - r * 14.0 + uTime * 4.2) * 0.5 + 0.5;
        float spiralB = sin(a * 6.0 + r * 22.0 - uTime * 6.0) * 0.5 + 0.5;
        float innerRim = (1.0 - smoothstep(0.24, 0.44, r));
        float outerFade = 1.0 - smoothstep(0.68, 1.0, r);
        float innerFade = smoothstep(0.24, 0.30, r);
        float band = mix(spiralA, spiralB, 0.38);

        vec3 indigo = vec3(0.32, 0.26, 0.94);
        vec3 violet = vec3(0.76, 0.36, 1.0);
        vec3 photon = vec3(1.0, 0.85, 1.0);

        vec3 col = mix(indigo, violet, band);
        col = mix(col, photon, innerRim * 0.85);
        float alpha = clamp((0.28 + band * 0.56 + innerRim * 0.65) * innerFade * outerFade, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
    }
`;

const WELL_SHELL_FRAG = /* glsl */ `
    uniform float uTime;
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    varying vec3 vLocalPos;
    void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float fresnel = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 2.5);
        float pulse = 0.72 + 0.28 * sin(uTime * 3.4 - length(vLocalPos) * 0.6);
        vec3 col = mix(vec3(0.42, 0.18, 0.88), vec3(0.78, 0.52, 1.0), fresnel);
        float alpha = fresnel * 0.36 * pulse;
        gl_FragColor = vec4(col, alpha);
    }
`;

/**
 * Generates a subtle procedural diagonal hazard canvas texture when materialLib.textures.hazardMap is absent.
 */
function createFallbackHazardMaterial(colorA = 0x1e1b24, colorB = 0xf59e0b) {
    return new THREE.MeshStandardMaterial({
        color: colorB,
        emissive: colorB,
        emissiveIntensity: 0.32,
        metalness: 0.62,
        roughness: 0.36,
    });
}

/**
 * Individual obstacle supporting:
 * - Moving Plasma Sweepers (armored rail carriage, hazard collars, rotating spikes, glow fin)
 * - Rotating Laser Gates (geared turbine hub, beveled plasma blades, perimeter sweep ring)
 * - Timed Energy Beams (3-stage cycle: IDLE -> 0.65s WARNING telegraph -> ACTIVE GLSL plasma sheet)
 * - Repulsor Cores (kinetic turret plinth, chevron collar, gyro rings, shockwave hit recoil)
 * - Solid Armor Crushers (hydraulic piston block, hazard faces, louvers, strobes)
 * - Gravity Wells (event horizon, GLSL accretion disk, gimbals, inward-spiraling pull rings)
 */
export class Obstacle {
    constructor(scene, config, materialLib = null) {
        this.scene = scene;
        this.config = config;
        this.materialLib = materialLib;
        this.type = config.type || OBSTACLE_TYPES.THORN_SWEEPER;

        const size = config.size || [1.2, 1.2, 4.0];
        this.size = new THREE.Vector3(size[0], size[1], size[2]);
        this.halfExtents = this.size.clone().multiplyScalar(0.5);

        this.basePosition = new THREE.Vector3(...(config.pos || [0, 0, 0]));
        this.position = this.basePosition.clone();
        this.prevPosition = this.basePosition.clone();
        this.deltaPosition = new THREE.Vector3();

        this.baseQuaternion = new THREE.Quaternion();
        if (config.rot) {
            this.baseQuaternion.setFromEuler(
                new THREE.Euler(config.rot[0] || 0, config.rot[1] || 0, config.rot[2] || 0)
            );
        }
        this.quaternion = this.baseQuaternion.clone();

        // Moving obstacles
        this.waypoints = (config.waypoints || []).map((w) => new THREE.Vector3(...w));
        this.speed = config.speed ?? 1.2;
        this.phase = config.phase ?? 0;
        this.moveTimer = this.phase;

        // Spin blade config
        this.rotAxis = new THREE.Vector3(...(config.axis || [0, 1, 0])).normalize();
        this.rotSpeed = config.rotSpeed ?? 1.8;
        this.rotAngle = this.phase;

        // Pulsing barrier 3-stage cycle: IDLE -> WARNING -> ACTIVE
        this.activeDuration = config.activeDuration ?? 1.5;
        this.idleDuration = config.idleDuration ?? 1.4;
        this.warningDuration = config.warningDuration ?? 0.65;
        this.pulseTimer = this.phase;
        this.beamState = 'IDLE'; // 'IDLE' | 'WARNING' | 'ACTIVE'
        this.isBeamActive = false;
        this.justEnteredWarning = false;

        // Bumper / Gravity Well config
        this.radius = config.radius ?? 1.15;
        this.knockbackForce = config.knockback ?? 14.5;
        this.wellRadius = config.wellRadius ?? 4.5;
        this.coreRadius = config.coreRadius ?? 0.78;
        this.pullStrength = config.pullStrength ?? 13.5;
        this.bumperCooldown = 0;
        this.hitAnim = 0;
        this.elapsed = 0;

        // Owned cloned textures (never dispose materialLib.textures.*)
        this._ownedTextures = [];

        // Reusable scratch math objects (zero per-frame allocations)
        this._tmpQuat = new THREE.Quaternion();
        this._tmpFoot = new THREE.Vector3();
        this._tmpHead = new THREE.Vector3();
        this._tmpCenter = new THREE.Vector3();
        this._tmpDelta = new THREE.Vector3();
        this._tmpPush = new THREE.Vector3();

        this.group = new THREE.Group();
        this._buildVisuals();
        this.scene.add(this.group);
        this.syncTransform();
    }

    _makeHazardMaterial(tint = 0xffffff, emissive = 0x991b1b, emissiveIntensity = 0.45) {
        const hazardMap = this.materialLib?.textures?.hazardMap || null;
        if (hazardMap) {
            return new THREE.MeshStandardMaterial({
                color: tint,
                map: hazardMap,
                emissive,
                emissiveIntensity,
                metalness: 0.64,
                roughness: 0.34,
            });
        }
        return createFallbackHazardMaterial(0x1f2937, emissive);
    }

    _trackHullMaterial(opts) {
        if (this.materialLib?.createHullMaterial) {
            const mat = this.materialLib.createHullMaterial(opts);
            if (mat.map) this._ownedTextures.push(mat.map);
            if (mat.bumpMap) this._ownedTextures.push(mat.bumpMap);
            if (mat.roughnessMap) this._ownedTextures.push(mat.roughnessMap);
            return mat;
        }
        return new THREE.MeshStandardMaterial({
            color: opts?.color ?? 0x334155,
            emissive: opts?.emissive ?? 0x000000,
            emissiveIntensity: opts?.emissiveIntensity ?? 0.1,
            metalness: opts?.metalness ?? 0.72,
            roughness: opts?.roughness ?? 0.32,
        });
    }

    _buildVisuals() {
        switch (this.type) {
            case OBSTACLE_TYPES.THORN_SWEEPER:
                this._buildThornSweeper();
                break;
            case OBSTACLE_TYPES.SPIN_BLADE:
                this._buildSpinBlade();
                break;
            case OBSTACLE_TYPES.PULSING_BARRIER:
                this._buildPulsingBarrier();
                break;
            case OBSTACLE_TYPES.BUMPER_IDOL:
                this._buildBumperIdol();
                break;
            case OBSTACLE_TYPES.CRUSHER:
                this._buildCrusher();
                break;
            case OBSTACLE_TYPES.GRAVITY_WELL:
                this._buildGravityWell();
                break;
            default:
                this._buildThornSweeper();
                break;
        }
    }

    _buildThornSweeper() {
        const axis = this.size.z >= this.size.x ? 'z' : 'x';
        const span = axis === 'z' ? this.size.z : this.size.x;
        const thick = axis === 'z' ? this.size.x : this.size.z;
        const endOffset = span * 0.5;

        const darkHullMat = this._trackHullMaterial({
            color: 0x262936,
            emissive: 0x450a0a,
            emissiveIntensity: 0.28,
            metalness: 0.78,
            roughness: 0.34,
            repeatX: axis === 'x' ? Math.max(1, Math.round(span / 1.5)) : 1,
            repeatY: axis === 'z' ? Math.max(1, Math.round(span / 1.5)) : 1,
        });
        const hazardMat = this._makeHazardMaterial(0xffffff, 0x991b1b, 0.35);
        const pylonMat = new THREE.MeshStandardMaterial({
            color: 0x1e2430,
            metalness: 0.85,
            roughness: 0.25,
        });

        // Armored rail carriage core matching exact collision box
        const beam = new THREE.Mesh(
            new THREE.BoxGeometry(this.size.x, this.size.y, this.size.z),
            darkHullMat
        );
        beam.castShadow = true;
        beam.receiveShadow = true;
        this.group.add(beam);

        // Reinforced upper & lower rail flange ribs
        const flangeH = Math.min(0.14, this.size.y * 0.2);
        const flangeGeo = new THREE.BoxGeometry(this.size.x * 1.04, flangeH, this.size.z * 1.04);
        [-1, 1].forEach((sy) => {
            const flange = new THREE.Mesh(flangeGeo, pylonMat);
            flange.position.y = sy * (this.size.y * 0.5 - flangeH * 0.4);
            this.group.add(flange);
        });

        // High-contrast hazard stripe collar trims near both ends
        const collarThickness = Math.min(0.32, span * 0.2);
        const collarGeo = axis === 'z'
            ? new THREE.BoxGeometry(this.size.x * 1.09, this.size.y * 1.08, collarThickness)
            : new THREE.BoxGeometry(collarThickness, this.size.y * 1.08, this.size.z * 1.09);
        const collarPos = Math.max(0.01, endOffset - collarThickness * 0.85);
        [-1, 1].forEach((dir) => {
            const collar = new THREE.Mesh(collarGeo, hazardMat);
            collar.position[axis] = dir * collarPos;
            this.group.add(collar);
        });

        // End-cap emitter pylons with strobe beacon domes
        const capRad = Math.min(thick, this.size.y) * 0.42;
        const capCylGeo = new THREE.CylinderGeometry(capRad * 0.88, capRad, 0.28, 8);
        const domeGeo = new THREE.SphereGeometry(capRad * 0.58, 10, 8);
        const ringGeo = new THREE.TorusGeometry(capRad * 0.94, 0.04, 6, 16);
        this.sweeperCapMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        [-1, 1].forEach((dir) => {
            const pylon = new THREE.Group();
            pylon.position[axis] = dir * (endOffset + 0.08);
            if (axis === 'z') pylon.rotation.x = dir * Math.PI * 0.5;
            else pylon.rotation.z = -dir * Math.PI * 0.5;

            pylon.add(new THREE.Mesh(capCylGeo, pylonMat));
            const ring = new THREE.Mesh(ringGeo, this.sweeperCapMat);
            ring.rotation.x = Math.PI * 0.5;
            ring.position.y = 0.08;
            pylon.add(ring);

            const dome = new THREE.Mesh(domeGeo, this.sweeperCapMat);
            dome.position.y = 0.14;
            pylon.add(dome);
            this.group.add(pylon);
        });

        // Illuminated plasma sweep edges along both sides
        this.sweeperEdgeMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
        const sideBarGeo = axis === 'z'
            ? new THREE.BoxGeometry(0.08, Math.min(0.18, this.size.y * 0.26), this.size.z * 0.98)
            : new THREE.BoxGeometry(this.size.x * 0.98, Math.min(0.18, this.size.y * 0.26), 0.08);
        [-1, 1].forEach((side) => {
            const bar = new THREE.Mesh(sideBarGeo, this.sweeperEdgeMat);
            if (axis === 'z') bar.position.x = side * (this.size.x * 0.5 + 0.03);
            else bar.position.z = side * (this.size.z * 0.5 + 0.03);
            this.group.add(bar);
        });

        // Subtle trailing plasma glow fin
        this.sweeperFinMat = new THREE.MeshBasicMaterial({
            color: 0xf43f5e,
            transparent: true,
            opacity: 0.26,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        const finGeo = axis === 'z'
            ? new THREE.PlaneGeometry(this.size.x + 0.55, this.size.z * 0.94)
            : new THREE.PlaneGeometry(this.size.x * 0.94, this.size.z + 0.55);
        const fin = new THREE.Mesh(finGeo, this.sweeperFinMat);
        fin.rotation.x = -Math.PI * 0.5;
        this.group.add(fin);

        // Glowing rotating energy spikes along the bar
        this.sweeperSpikes = [];
        const socketGeo = new THREE.CylinderGeometry(0.22, 0.26, 0.12, 6);
        const spikeGeo = new THREE.ConeGeometry(0.16, 0.48, 4);
        const spikeMat = new THREE.MeshStandardMaterial({
            color: 0xf43f5e,
            emissive: 0xe11d48,
            emissiveIntensity: 0.95,
            metalness: 0.55,
            roughness: 0.2,
            flatShading: true,
        });
        const count = Math.max(2, Math.floor(span / 1.05));
        for (let i = 0; i < count; i++) {
            const t = count === 1 ? 0 : (i / (count - 1)) - 0.5;
            const mount = new THREE.Group();
            const offset = t * (span * 0.68);
            if (axis === 'z') mount.position.set(0, this.size.y * 0.5, offset);
            else mount.position.set(offset, this.size.y * 0.5, 0);

            mount.add(new THREE.Mesh(socketGeo, pylonMat));
            const spike = new THREE.Mesh(spikeGeo, spikeMat);
            spike.position.y = 0.26;
            mount.add(spike);

            this.group.add(mount);
            this.sweeperSpikes.push(spike);
        }
    }

    _buildSpinBlade() {
        // Align hub & sweep ring with rotAxis (works for horizontal AND wall-mounted blades!)
        const hubAlignQuat = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            this.rotAxis
        );
        const hubFrame = new THREE.Group();
        hubFrame.quaternion.copy(hubAlignQuat);

        const isVerticalBlade = Math.abs(this.size.y) >= Math.max(this.size.x, this.size.z);
        const sweepRadius = Math.max(this.size.x, this.size.y, this.size.z) * 0.5;
        const hubThick = isVerticalBlade
            ? Math.max(0.55, Math.min(this.size.x, this.size.z) * 1.4)
            : Math.max(0.55, this.size.y * 1.55);

        const darkMetal = new THREE.MeshStandardMaterial({
            color: 0x111827,
            metalness: 0.88,
            roughness: 0.24,
        });
        const titaniumMat = new THREE.MeshStandardMaterial({
            color: 0x334155,
            metalness: 0.82,
            roughness: 0.3,
        });
        const amberGlow = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
        const hotEdgeMat = new THREE.MeshBasicMaterial({ color: 0xfecaca });

        // Central geared turbine hub
        const hubCore = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.64, hubThick, 14), darkMetal);
        hubCore.castShadow = true;
        hubFrame.add(hubCore);

        // Gear teeth collar around turbine midsection
        const cogGeo = new THREE.BoxGeometry(0.2, hubThick * 0.35, 0.14);
        const cogCount = 10;
        for (let i = 0; i < cogCount; i++) {
            const a = (i / cogCount) * Math.PI * 2;
            const cog = new THREE.Mesh(cogGeo, titaniumMat);
            cog.position.set(Math.cos(a) * 0.64, 0, Math.sin(a) * 0.64);
            cog.rotation.y = -a;
            hubFrame.add(cog);
        }

        // Cooling vent louvers + glowing reactor rings
        const ventRing = new THREE.Mesh(new THREE.TorusGeometry(0.59, 0.045, 6, 20), amberGlow);
        ventRing.rotation.x = Math.PI * 0.5;
        ventRing.position.y = hubThick * 0.48;
        hubFrame.add(ventRing);

        const ventRingBot = ventRing.clone();
        ventRingBot.position.y = -hubThick * 0.48;
        hubFrame.add(ventRingBot);

        // Rotating beacon cap atop hub
        this.spinBeaconCap = new THREE.Group();
        this.spinBeaconCap.position.y = hubThick * 0.58;
        const capDome = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.2, 8), darkMetal);
        this.spinBeaconCap.add(capDome);
        this.spinBeaconMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
        const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.12), this.spinBeaconMat);
        lightBar.position.y = 0.08;
        this.spinBeaconCap.add(lightBar);
        hubFrame.add(this.spinBeaconCap);

        // Perimeter floor/reach warning ring with segmented tick marks
        const haloOuter = new THREE.Mesh(
            new THREE.TorusGeometry(sweepRadius, 0.045, 6, 48),
            new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.48 })
        );
        haloOuter.rotation.x = Math.PI * 0.5;
        hubFrame.add(haloOuter);

        const tickGeo = new THREE.BoxGeometry(0.08, 0.02, 0.26);
        const tickMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.62 });
        const tickCount = 16;
        for (let i = 0; i < tickCount; i++) {
            const a = (i / tickCount) * Math.PI * 2;
            const tick = new THREE.Mesh(tickGeo, tickMat);
            tick.position.set(Math.cos(a) * (sweepRadius - 0.16), 0, Math.sin(a) * (sweepRadius - 0.16));
            tick.rotation.y = -a + Math.PI * 0.5;
            hubFrame.add(tick);
        }
        this.group.add(hubFrame);

        // Beveled armored blade arms strictly matching this.size OBB bounds
        const bladeBodyMat = new THREE.MeshStandardMaterial({
            color: 0x3b1218,
            emissive: 0xdc2626,
            emissiveIntensity: 0.58,
            metalness: 0.78,
            roughness: 0.24,
        });
        const bladeMain = new THREE.Mesh(
            new THREE.BoxGeometry(this.size.x * 0.96, this.size.y * 0.96, this.size.z * 0.96),
            bladeBodyMat
        );
        bladeMain.castShadow = true;
        this.group.add(bladeMain);

        // Superheated plasma cutting edge strips flanking the blade arms
        const bladeEdgeMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
        const bladeCore = new THREE.Mesh(
            new THREE.BoxGeometry(this.size.x * 1.01, this.size.y * 0.34, this.size.z * 1.01),
            hotEdgeMat
        );
        this.group.add(bladeCore);

        const conduitStrip = new THREE.Mesh(
            new THREE.BoxGeometry(this.size.x * 0.92, this.size.y * 1.05, this.size.z * 0.28),
            bladeEdgeMat
        );
        this.group.add(conduitStrip);

        // Armored tip clamps along dominant blade axis
        const maxAxis = this.size.x >= this.size.y && this.size.x >= this.size.z
            ? 'x'
            : (this.size.y >= this.size.z ? 'y' : 'z');
        const tipOffset = this.size[maxAxis] * 0.46;
        const tipGeo = maxAxis === 'x'
            ? new THREE.BoxGeometry(0.24, this.size.y * 1.15, this.size.z * 1.15)
            : (maxAxis === 'y'
                ? new THREE.BoxGeometry(this.size.x * 1.15, 0.24, this.size.z * 1.15)
                : new THREE.BoxGeometry(this.size.x * 1.15, this.size.y * 1.15, 0.24));
        [-1, 1].forEach((dir) => {
            const tip = new THREE.Mesh(tipGeo, darkMetal);
            tip.position[maxAxis] = dir * tipOffset;
            this.group.add(tip);
        });
    }

    _buildPulsingBarrier() {
        const span = Math.max(this.size.x, this.size.y, this.size.z);
        const axis = this.size.x >= this.size.y && this.size.x >= this.size.z
            ? 'x'
            : (this.size.y >= this.size.z ? 'y' : 'z');

        const stanchionMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.85,
            roughness: 0.26,
        });
        const trimMat = new THREE.MeshStandardMaterial({
            color: 0x475569,
            metalness: 0.8,
            roughness: 0.3,
        });
        this.emitterMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        this.coilMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0ea5e9,
            emissiveIntensity: 0.55,
            metalness: 0.45,
            roughness: 0.25,
        });

        // Heavy emitter stanchions with capacitor coils & focusing lens rings on both ends
        const postHeight = axis === 'y' ? 0.65 : Math.max(1.05, this.size.y * 0.92);
        const baseGeo = new THREE.CylinderGeometry(0.42, 0.5, 0.22, 8);
        const coreGeo = new THREE.CylinderGeometry(0.26, 0.32, postHeight, 8);
        const coilGeo = new THREE.TorusGeometry(0.32, 0.045, 8, 16);
        const lensRingGeo = new THREE.TorusGeometry(0.24, 0.04, 8, 18);
        const lensCoreGeo = new THREE.SphereGeometry(0.14, 10, 8);

        [-0.5, 0.5].forEach((side) => {
            const st = new THREE.Group();
            st.position[axis] = side * (span + 0.14);

            const base = new THREE.Mesh(baseGeo, stanchionMat);
            base.position.y = axis === 'y' ? side * 0.26 : -postHeight * 0.46;
            st.add(base);

            const core = new THREE.Mesh(coreGeo, stanchionMat);
            core.castShadow = true;
            st.add(core);

            // 3 stacked capacitor coils
            for (let c = -1; c <= 1; c++) {
                const coil = new THREE.Mesh(coilGeo, this.coilMat);
                coil.rotation.x = Math.PI * 0.5;
                coil.position.y = c * (postHeight * 0.26);
                st.add(coil);
            }

            // Focusing lens collar oriented inward toward the beam span
            const lensGroup = new THREE.Group();
            lensGroup.position[axis] = -side * 0.56;
            if (axis === 'x') lensGroup.rotation.y = Math.PI * 0.5;
            else if (axis === 'y') lensGroup.rotation.x = Math.PI * 0.5;

            const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.16, 10), trimMat);
            collar.rotation.x = Math.PI * 0.5;
            lensGroup.add(collar);
            lensGroup.add(new THREE.Mesh(lensRingGeo, this.emitterMat));
            lensGroup.add(new THREE.Mesh(lensCoreGeo, this.emitterMat));
            st.add(lensGroup);

            this.group.add(st);
        });

        // Dual amber warning laser sightlines (telegraphs firing 0.65s early!)
        this.guideMat = new THREE.MeshBasicMaterial({
            color: 0xf59e0b,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const guideGeo = new THREE.BoxGeometry(
            axis === 'x' ? this.size.x : 0.06,
            axis === 'y' ? this.size.y : 0.06,
            axis === 'z' ? this.size.z : 0.06
        );
        this.guideMesh = new THREE.Group();
        const offAxis = axis === 'y' ? 'x' : 'y';
        const offAmt = Math.min(0.42, (axis === 'y' ? this.size.x : this.size.y) * 0.3);
        [-offAmt, 0, offAmt].forEach((offset, idx) => {
            const line = new THREE.Mesh(guideGeo, this.guideMat);
            line.position[offAxis] = offset;
            if (idx === 1) line.scale.setScalar(1.0);
            else line.scale.set(
                axis === 'x' ? 1 : 0.6,
                axis === 'y' ? 1 : 0.6,
                axis === 'z' ? 1 : 0.6
            );
            this.guideMesh.add(line);
        });
        this.guideMesh.visible = false;
        this.group.add(this.guideMesh);

        // Roaring high-energy crimson plasma sheet with custom GLSL shader
        const beamGeo = new THREE.BoxGeometry(this.size.x, this.size.y, this.size.z);
        this.beamMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uHorizontal: { value: axis === 'y' ? 0.0 : 1.0 },
            },
            vertexShader: BARRIER_VERT,
            fragmentShader: BARRIER_FRAG,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        this.beamMesh = new THREE.Mesh(beamGeo, this.beamMat);
        this.group.add(this.beamMesh);

        this.beamEdgeMat = new THREE.LineBasicMaterial({
            color: 0xfda4af,
            transparent: true,
            opacity: 0.9,
        });
        this.group.add(new THREE.LineSegments(new THREE.EdgesGeometry(beamGeo), this.beamEdgeMat));
    }

    _buildBumperIdol() {
        const darkTitanium = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.86,
            roughness: 0.25,
        });
        const goldMat = new THREE.MeshStandardMaterial({
            color: 0xd97706,
            emissive: 0xb45309,
            emissiveIntensity: 0.45,
            metalness: 0.84,
            roughness: 0.22,
        });
        this.bumperMat = new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.85,
            metalness: 0.72,
            roughness: 0.18,
            flatShading: true,
        });
        this.chevronGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

        // Octagonal stepped base plinth
        const plinth = new THREE.Mesh(
            new THREE.CylinderGeometry(this.radius * 0.88, this.radius * 1.12, this.radius * 0.26, 8),
            darkTitanium
        );
        plinth.position.y = -this.radius * 0.78;
        plinth.castShadow = true;
        this.group.add(plinth);

        const baseTrim = new THREE.Mesh(
            new THREE.TorusGeometry(this.radius * 0.96, 0.045, 6, 8),
            this.chevronGlowMat
        );
        baseTrim.rotation.x = Math.PI * 0.5;
        baseTrim.position.y = -this.radius * 0.65;
        this.group.add(baseTrim);

        // Faceted repulsor core
        this.bumperMesh = new THREE.Mesh(new THREE.OctahedronGeometry(this.radius * 0.78, 1), this.bumperMat);
        this.bumperMesh.castShadow = true;
        this.group.add(this.bumperMesh);

        // Spring-loaded outer bumper collar with 8 radial chevron glow panels
        this.bumperCollar = new THREE.Group();
        const collarRing = new THREE.Mesh(
            new THREE.TorusGeometry(this.radius * 1.04, 0.075, 8, 24),
            goldMat
        );
        collarRing.rotation.x = Math.PI * 0.5;
        this.bumperCollar.add(collarRing);

        const padGeo = new THREE.BoxGeometry(this.radius * 0.36, this.radius * 0.42, 0.12);
        const stripGeo = new THREE.BoxGeometry(this.radius * 0.28, this.radius * 0.12, 0.15);
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const padGroup = new THREE.Group();
            padGroup.position.set(Math.cos(a) * this.radius * 1.05, 0, Math.sin(a) * this.radius * 1.05);
            padGroup.rotation.y = -a + Math.PI * 0.5;
            padGroup.add(new THREE.Mesh(padGeo, darkTitanium));
            const strip = new THREE.Mesh(stripGeo, this.chevronGlowMat);
            strip.position.y = 0.06;
            padGroup.add(strip);
            const strip2 = new THREE.Mesh(stripGeo, this.chevronGlowMat);
            strip2.scale.set(0.65, 0.75, 1);
            strip2.position.y = -0.09;
            padGroup.add(strip2);
            this.bumperCollar.add(padGroup);
        }
        this.group.add(this.bumperCollar);

        // Dual spinning gyro stabilization rings
        this.bumperRing = new THREE.Mesh(
            new THREE.TorusGeometry(this.radius * 1.24, 0.055, 8, 28),
            new THREE.MeshBasicMaterial({ color: 0xfde047 })
        );
        this.bumperRing.rotation.x = Math.PI * 0.35;
        this.group.add(this.bumperRing);

        this.bumperRing2 = new THREE.Mesh(
            new THREE.TorusGeometry(this.radius * 1.44, 0.038, 6, 28),
            new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.72 })
        );
        this.bumperRing2.rotation.y = Math.PI * 0.3;
        this.group.add(this.bumperRing2);

        // Impact shockwave ring (bursts outward on triggerHit!)
        this.bumperShockMat = new THREE.MeshBasicMaterial({
            color: 0xfef08a,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        this.bumperShockRing = new THREE.Mesh(
            new THREE.TorusGeometry(this.radius * 1.1, 0.08, 8, 32),
            this.bumperShockMat
        );
        this.bumperShockRing.rotation.x = Math.PI * 0.5;
        this.bumperShockRing.visible = false;
        this.group.add(this.bumperShockRing);
    }

    _buildCrusher() {
        const stoneMat = this._trackHullMaterial({
            color: 0x3b475a,
            emissive: 0x0ea5e9,
            emissiveIntensity: 0.12,
            metalness: 0.72,
            roughness: 0.34,
        });
        const darkArmor = new THREE.MeshStandardMaterial({
            color: 0x161d29,
            metalness: 0.86,
            roughness: 0.28,
        });
        const chromeMat = new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            metalness: 0.94,
            roughness: 0.14,
        });
        const hazardMat = this._makeHazardMaterial(0xfef08a, 0xd97706, 0.38);

        // Solid chamfered armored piston block matching exact collision OBB
        const crusherMesh = new THREE.Mesh(
            new THREE.BoxGeometry(this.size.x, this.size.y, this.size.z),
            stoneMat
        );
        crusherMesh.castShadow = true;
        crusherMesh.receiveShadow = true;
        this.group.add(crusherMesh);

        // Heavy corner bumper armor brackets (8 low-profile reinforcing corners)
        const ribMat = darkArmor;
        const cornerW = Math.min(0.26, this.size.x * 0.24);
        const cornerH = Math.min(0.26, this.size.y * 0.24);
        const cornerD = Math.min(0.26, this.size.z * 0.24);
        const cornerGeo = new THREE.BoxGeometry(cornerW, cornerH, cornerD);
        for (const sx of [-1, 1]) {
            for (const sy of [-1, 1]) {
                for (const sz of [-1, 1]) {
                    const brk = new THREE.Mesh(cornerGeo, ribMat);
                    brk.position.set(
                        sx * (this.size.x * 0.5 - cornerW * 0.35),
                        sy * (this.size.y * 0.5 - cornerH * 0.35),
                        sz * (this.size.z * 0.5 - cornerD * 0.35)
                    );
                    this.group.add(brk);
                }
            }
        }

        // Hazard chevron impact bands wrapping upper & lower faces
        const bandH = Math.min(0.24, this.size.y * 0.2);
        const bandGeo = new THREE.BoxGeometry(this.size.x + 0.05, bandH, this.size.z + 0.05);
        [-1, 1].forEach((sy) => {
            const band = new THREE.Mesh(bandGeo, hazardMat);
            band.position.y = sy * (this.size.y * 0.34);
            this.group.add(band);
        });

        // Side cooling louvers (recessed vents on +/-X and +/-Z faces)
        const louverGeo = new THREE.BoxGeometry(0.05, 0.07, this.size.z * 0.52);
        const louverGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 });
        for (let i = -1; i <= 1; i++) {
            [-1, 1].forEach((sx) => {
                const slot = new THREE.Mesh(louverGeo, i === 0 ? louverGlowMat : darkArmor);
                slot.position.set(sx * (this.size.x * 0.5 + 0.015), i * 0.14, 0);
                this.group.add(slot);
            });
        }

        // Corner strobe warning beacons
        this.crusherStrobeMatA = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
        this.crusherStrobeMatB = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        const strobeGeo = new THREE.SphereGeometry(0.085, 8, 6);
        const strobePositions = [
            [-1, 1, -1], [1, 1, 1], [1, 1, -1], [-1, 1, 1],
        ];
        strobePositions.forEach(([sx, sy, sz], i) => {
            const bulb = new THREE.Mesh(strobeGeo, i % 2 === 0 ? this.crusherStrobeMatA : this.crusherStrobeMatB);
            bulb.position.set(sx * (this.size.x * 0.44), sy * (this.size.y * 0.5 + 0.04), sz * (this.size.z * 0.44));
            this.group.add(bulb);
        });

        // Compact hydraulic guide rods aligned along motion direction (or vertical default)
        let travelAxis = 'y';
        if (this.waypoints.length >= 2) {
            const dx = Math.abs(this.waypoints[1].x - this.waypoints[0].x);
            const dy = Math.abs(this.waypoints[1].y - this.waypoints[0].y);
            const dz = Math.abs(this.waypoints[1].z - this.waypoints[0].z);
            if (dx >= dy && dx >= dz) travelAxis = 'x';
            else if (dz >= dx && dz >= dy) travelAxis = 'z';
        }
        const rodLen = Math.min(0.65, this.size[travelAxis] * 0.45);
        const rodGeo = new THREE.CylinderGeometry(0.11, 0.11, rodLen, 10);
        const mountGeo = new THREE.CylinderGeometry(0.19, 0.21, 0.14, 10);
        [-1, 1].forEach((dir) => {
            const piston = new THREE.Group();
            piston.position[travelAxis] = dir * (this.size[travelAxis] * 0.5 + rodLen * 0.25);
            if (travelAxis === 'x') piston.rotation.z = Math.PI * 0.5;
            else if (travelAxis === 'z') piston.rotation.x = Math.PI * 0.5;
            piston.add(new THREE.Mesh(rodGeo, chromeMat));
            const flange = new THREE.Mesh(mountGeo, darkArmor);
            flange.position.y = dir * (-rodLen * 0.25);
            piston.add(flange);
            this.group.add(piston);
        });
    }

    _buildGravityWell() {
        const gimbalMat = new THREE.MeshStandardMaterial({
            color: 0x1e1b2e,
            emissive: 0x4c1d95,
            emissiveIntensity: 0.35,
            metalness: 0.9,
            roughness: 0.2,
        });
        const nodeMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });

        // Pitch-black event horizon inner sphere
        this.wellCore = new THREE.Mesh(
            new THREE.SphereGeometry(this.coreRadius * 0.86, 20, 16),
            new THREE.MeshBasicMaterial({ color: 0x05000d })
        );
        this.group.add(this.wellCore);

        // Glowing gravitational lensing Fresnel aura around the event horizon
        this.wellHaloMat = new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 } },
            vertexShader: SINGULARITY_VERT,
            fragmentShader: SINGULARITY_HALO_FRAG,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.FrontSide,
        });
        const wellHalo = new THREE.Mesh(new THREE.SphereGeometry(this.coreRadius * 1.18, 22, 16), this.wellHaloMat);
        this.group.add(wellHalo);

        // Custom GLSL swirling accretion disk plane
        this.accretionMat = new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 } },
            vertexShader: ACCRETION_DISK_VERT,
            fragmentShader: ACCRETION_DISK_FRAG,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
        });
        this.accretionDisk = new THREE.Mesh(
            new THREE.PlaneGeometry(this.coreRadius * 5.2, this.coreRadius * 5.2),
            this.accretionMat
        );
        this.accretionDisk.rotation.x = Math.PI * 0.38;
        this.group.add(this.accretionDisk);

        // Nested counter-rotating dark-titanium containment gimbals with emitter clamps
        const clampGeo = new THREE.BoxGeometry(0.18, 0.14, 0.18);
        this.wellRing1 = new THREE.Group();
        this.wellRing1.rotation.x = Math.PI * 0.38;
        this.wellRing1.add(new THREE.Mesh(new THREE.TorusGeometry(this.coreRadius * 1.72, 0.068, 8, 32), gimbalMat));
        this.wellRing1.add(new THREE.Mesh(new THREE.TorusGeometry(this.coreRadius * 1.66, 0.02, 6, 32), nodeMat));
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            const clamp = new THREE.Mesh(clampGeo, gimbalMat);
            clamp.position.set(Math.cos(a) * this.coreRadius * 1.72, Math.sin(a) * this.coreRadius * 1.72, 0);
            clamp.rotation.z = a;
            this.wellRing1.add(clamp);
        }
        this.group.add(this.wellRing1);

        this.wellRing2 = new THREE.Group();
        this.wellRing2.rotation.y = Math.PI * 0.35;
        this.wellRing2.add(new THREE.Mesh(new THREE.TorusGeometry(this.coreRadius * 2.28, 0.052, 8, 32), gimbalMat));
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
            const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), nodeMat);
            pip.position.set(Math.cos(a) * this.coreRadius * 2.28, Math.sin(a) * this.coreRadius * 2.28, 0);
            this.wellRing2.add(pip);
        }
        this.group.add(this.wellRing2);

        // Translucent Fresnel pull boundary sphere matching exact wellRadius
        this.wellShellMat = new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 } },
            vertexShader: SINGULARITY_VERT,
            fragmentShader: WELL_SHELL_FRAG,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.FrontSide,
        });
        this.wellField = new THREE.Mesh(new THREE.SphereGeometry(this.wellRadius, 24, 18), this.wellShellMat);
        const eqRing = new THREE.Mesh(
            new THREE.TorusGeometry(this.wellRadius, 0.045, 6, 48),
            new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.4 })
        );
        eqRing.rotation.x = Math.PI * 0.5;
        this.wellField.add(eqRing);
        this.group.add(this.wellField);

        // 3 animated inward-spiraling pull indicator rings
        this.pullRings = [];
        const pullGeo = new THREE.TorusGeometry(1.0, 0.024, 6, 36);
        for (let i = 0; i < 3; i++) {
            const mat = new THREE.MeshBasicMaterial({
                color: i % 2 === 0 ? 0xa855f7 : 0x818cf8,
                transparent: true,
                opacity: 0.35,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const ring = new THREE.Mesh(pullGeo, mat);
            ring.rotation.x = Math.PI * 0.5;
            this.group.add(ring);
            this.pullRings.push({ mesh: ring, mat, offset: i / 3 });
        }
    }

    /**
     * Optional hook: triggers bumper recoil animation, impact flash, and shockwave burst.
     */
    triggerHit() {
        if (this.type !== OBSTACLE_TYPES.BUMPER_IDOL) return;
        this.bumperCooldown = 0.35;
        this.hitAnim = 1.0;
        if (this.bumperShockRing) {
            this.bumperShockRing.visible = true;
            this.bumperShockRing.scale.setScalar(1.0);
        }
    }

    isSolidObstacle() {
        return this.type === OBSTACLE_TYPES.CRUSHER;
    }

    getOBB() {
        return {
            position: this.position,
            halfExtents: this.halfExtents,
            quaternion: this.quaternion,
        };
    }

    reset() {
        this.position.copy(this.basePosition);
        this.prevPosition.copy(this.basePosition);
        this.deltaPosition.set(0, 0, 0);
        this.quaternion.copy(this.baseQuaternion);
        this.moveTimer = this.phase;
        this.rotAngle = this.phase;
        this.pulseTimer = this.phase;
        this.beamState = 'IDLE';
        this.isBeamActive = false;
        this.justEnteredWarning = false;
        this.bumperCooldown = 0;
        this.hitAnim = 0;
        this.group.scale.setScalar(1);
        if (this.beamMesh) this.beamMesh.visible = false;
        if (this.guideMesh) this.guideMesh.visible = false;
        if (this.bumperShockRing) this.bumperShockRing.visible = false;
        if (this.bumperCollar) this.bumperCollar.scale.setScalar(1);
        this.syncTransform();
    }

    update(dt) {
        this.elapsed += dt;
        this.prevPosition.copy(this.position);
        this.justEnteredWarning = false;

        if (this.waypoints.length >= 2) {
            this.moveTimer += dt * this.speed;
            const segCount = this.waypoints.length - 1;
            const totalCycle = segCount * 2;
            let pingPong = (this.moveTimer % totalCycle + totalCycle) % totalCycle;
            if (pingPong > segCount) pingPong = totalCycle - pingPong;
            const segIdx = Math.min(segCount - 1, Math.floor(pingPong));
            const localT = pingPong - segIdx;
            const smoothT = localT * localT * (3 - 2 * localT);
            this.position.lerpVectors(this.waypoints[segIdx], this.waypoints[segIdx + 1], smoothT);
        }

        if (this.type === OBSTACLE_TYPES.THORN_SWEEPER) {
            if (this.sweeperCapMat) {
                const p = 0.5 + 0.5 * Math.sin(this.elapsed * 9);
                this.sweeperCapMat.color.setHex(p > 0.5 ? 0xfef08a : 0xf87171);
            }
            if (this.sweeperFinMat) {
                this.sweeperFinMat.opacity = 0.18 + 0.14 * Math.sin(this.elapsed * 8.0);
            }
            if (this.sweeperSpikes) {
                for (let i = 0; i < this.sweeperSpikes.length; i++) {
                    this.sweeperSpikes[i].rotation.y += dt * (i % 2 === 0 ? 5.5 : -5.5);
                }
            }
        }

        if (this.type === OBSTACLE_TYPES.SPIN_BLADE) {
            this.rotAngle += this.rotSpeed * dt;
            this._tmpQuat.setFromAxisAngle(this.rotAxis, this.rotAngle);
            this.quaternion.copy(this._tmpQuat).multiply(this.baseQuaternion);
            if (this.spinBeaconCap) this.spinBeaconCap.rotation.y += dt * 4.5;
            if (this.spinBeaconMat) {
                this.spinBeaconMat.color.setHex(Math.sin(this.elapsed * 12) > 0 ? 0xfbbf24 : 0xef4444);
            }
        }

        if (this.type === OBSTACLE_TYPES.PULSING_BARRIER) {
            const prevState = this.beamState;
            this.pulseTimer += dt;
            const cycle = this.idleDuration + this.warningDuration + this.activeDuration;
            const mod = (this.pulseTimer % cycle + cycle) % cycle;

            if (mod < this.idleDuration) {
                this.beamState = 'IDLE';
                this.isBeamActive = false;
                this.beamMesh.visible = false;
                this.guideMesh.visible = false;
                this.beamEdgeMat.opacity = 0.14;
                this.beamEdgeMat.color.setHex(0x64748b);
                this.emitterMat.color.setHex(0x38bdf8);
                if (this.coilMat) {
                    this.coilMat.color.setHex(0x38bdf8);
                    this.coilMat.emissive.setHex(0x0284c7);
                    this.coilMat.emissiveIntensity = 0.3;
                }
            } else if (mod < this.idleDuration + this.warningDuration) {
                this.beamState = 'WARNING';
                this.isBeamActive = false;
                const blink = 0.45 + 0.55 * Math.abs(Math.sin(this.elapsed * 26));
                this.beamMesh.visible = false;
                this.guideMesh.visible = true;
                this.guideMat.opacity = blink;
                this.beamEdgeMat.opacity = 0.48 * blink;
                this.beamEdgeMat.color.setHex(0xfbbf24);
                this.emitterMat.color.setHex(0xf59e0b);
                if (this.coilMat) {
                    this.coilMat.color.setHex(0xfbbf24);
                    this.coilMat.emissive.setHex(0xf59e0b);
                    this.coilMat.emissiveIntensity = 0.7 + blink * 0.9;
                }
                if (prevState !== 'WARNING') {
                    this.justEnteredWarning = true;
                }
            } else {
                this.beamState = 'ACTIVE';
                this.isBeamActive = true;
                this.beamMesh.visible = true;
                this.guideMesh.visible = false;
                this.beamMat.uniforms.uTime.value = this.elapsed;
                this.beamEdgeMat.opacity = 0.92;
                this.beamEdgeMat.color.setHex(0xfda4af);
                this.emitterMat.color.setHex(0xf43f5e);
                if (this.coilMat) {
                    this.coilMat.color.setHex(0xfb7185);
                    this.coilMat.emissive.setHex(0xe11d48);
                    this.coilMat.emissiveIntensity = 1.45;
                }
            }
        }

        if (this.type === OBSTACLE_TYPES.BUMPER_IDOL) {
            if (this.bumperCooldown > 0) this.bumperCooldown = Math.max(0, this.bumperCooldown - dt);
            this.bumperMesh.rotation.y += dt * 1.9;
            this.bumperCollar.rotation.y -= dt * 0.85;
            this.bumperRing.rotation.z += dt * 2.2;
            if (this.bumperRing2) this.bumperRing2.rotation.x += dt * 1.65;
            if (this.hitAnim > 0) {
                this.hitAnim = Math.max(0, this.hitAnim - dt * 3.2);
                const bounce = Math.sin(this.hitAnim * Math.PI);
                this.group.scale.setScalar(1 + bounce * 0.24);
                this.bumperCollar.scale.setScalar(1 + bounce * 0.34);
                this.bumperMat.emissiveIntensity = 0.85 + this.hitAnim * 2.2;
                if (this.bumperShockRing) {
                    const t = 1 - this.hitAnim;
                    this.bumperShockRing.visible = true;
                    this.bumperShockRing.scale.setScalar(1.0 + t * 2.2);
                    this.bumperShockMat.opacity = this.hitAnim * 0.88;
                }
            } else {
                this.group.scale.setScalar(1);
                this.bumperCollar.scale.setScalar(1);
                this.bumperMat.emissiveIntensity = 0.82 + Math.sin(this.elapsed * 4) * 0.14;
                if (this.bumperShockRing && this.bumperShockRing.visible) {
                    this.bumperShockRing.visible = false;
                }
            }
        }

        if (this.type === OBSTACLE_TYPES.CRUSHER) {
            if (this.crusherStrobeMatA && this.crusherStrobeMatB) {
                const phase = Math.sin(this.elapsed * 8.0) > 0;
                this.crusherStrobeMatA.color.setHex(phase ? 0xfef08a : 0x78350f);
                this.crusherStrobeMatB.color.setHex(phase ? 0x7f1d1d : 0xf87171);
            }
        }

        if (this.type === OBSTACLE_TYPES.GRAVITY_WELL) {
            this.wellHaloMat.uniforms.uTime.value = this.elapsed;
            this.accretionMat.uniforms.uTime.value = this.elapsed;
            this.wellShellMat.uniforms.uTime.value = this.elapsed;
            this.wellRing1.rotation.z += dt * 2.9;
            this.wellRing2.rotation.z -= dt * 2.1;
            this.wellRing2.rotation.x += dt * 0.45;
            this.wellField.rotation.y -= dt * 0.6;
            if (this.pullRings) {
                for (let i = 0; i < this.pullRings.length; i++) {
                    const pr = this.pullRings[i];
                    const cycle = (this.elapsed * 0.62 + pr.offset) % 1;
                    const inv = 1 - cycle;
                    const rad = this.coreRadius * 1.15 + inv * (this.wellRadius - this.coreRadius * 1.15);
                    pr.mesh.scale.setScalar(rad);
                    pr.mesh.rotation.z += dt * (1.2 + cycle * 2.4);
                    pr.mat.opacity = Math.sin(cycle * Math.PI) * 0.42;
                }
            }
        }

        this.deltaPosition.copy(this.position).sub(this.prevPosition);
        this.syncTransform();
    }

    checkPlayerCollision(player, callbacks = {}, dt = 1 / 120) {
        if (this.type === OBSTACLE_TYPES.CRUSHER) return;

        const up = player.gravity.getTargetUp();
        this._tmpFoot.copy(player.position).addScaledVector(up, player.radius);
        this._tmpHead.copy(player.position).addScaledVector(up, player.height - player.radius);

        if (this.type === OBSTACLE_TYPES.GRAVITY_WELL) {
            const center = player.getCenter();
            this._tmpDelta.copy(this.position).sub(center);
            const dist = this._tmpDelta.length();
            if (dist <= this.coreRadius + player.radius * 0.85) {
                if (callbacks.onHazardHit) callbacks.onHazardHit('SINGULARITY CORE IMPACT');
                return;
            }
            if (dist < this.wellRadius && dist > 0.05) {
                const factor = 1 - dist / this.wellRadius;
                this._tmpDelta.divideScalar(dist);
                player.velocity.addScaledVector(this._tmpDelta, this.pullStrength * (0.45 + factor) * dt);
            }
            return;
        }

        if (this.type === OBSTACLE_TYPES.BUMPER_IDOL) {
            if (this.bumperCooldown > 0) return;
            const center = player.getCenter();
            const dist = center.distanceTo(this.position);
            if (dist <= this.radius + player.radius + 0.15) {
                this.triggerHit();
                this._tmpPush.copy(center).sub(this.position);
                if (this._tmpPush.lengthSq() < 0.001) this._tmpPush.copy(up);
                this._tmpPush.normalize();
                const impulse = this._tmpPush.multiplyScalar(this.knockbackForce).addScaledVector(up, 5.5);
                player.applyKnockback(impulse);
                if (callbacks.onBumperHit) {
                    callbacks.onBumperHit(this.position.clone());
                }
            }
            return;
        }

        if (this.type === OBSTACLE_TYPES.PULSING_BARRIER) {
            if (this.justEnteredWarning && callbacks.onHazardWarning) {
                const dist = player.getCenter().distanceTo(this.position);
                if (dist < 14) {
                    callbacks.onHazardWarning(this.position.clone(), this.type);
                }
            }
            if (!this.isBeamActive) {
                return;
            }
        }

        const hit = intersectCapsuleOBB(this._tmpFoot, this._tmpHead, player.radius * 0.9, this.getOBB());
        if (hit && callbacks.onHazardHit) {
            const label = this.type === OBSTACLE_TYPES.SPIN_BLADE
                ? 'LASER GATE IMPACT'
                : (this.type === OBSTACLE_TYPES.PULSING_BARRIER ? 'ENERGY BEAM IMPACT' : 'PLASMA SWEEPER IMPACT');
            callbacks.onHazardHit(label);
        }
    }

    syncTransform() {
        this.group.position.copy(this.position);
        this.group.quaternion.copy(this.quaternion);
    }

    dispose() {
        this.scene.remove(this.group);
        const geos = new Set();
        const mats = new Set();
        this.group.traverse((child) => {
            if (child.geometry) geos.add(child.geometry);
            if (child.material) {
                if (Array.isArray(child.material)) child.material.forEach((m) => mats.add(m));
                else mats.add(child.material);
            }
        });
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
        for (const t of this._ownedTextures) {
            t?.dispose();
        }
        this._ownedTextures.length = 0;
    }
}

/**
 * Manages all obstacles in the active level.
 */
export class ObstacleController {
    constructor(scene, callbacks = {}) {
        this.scene = scene;
        this.callbacks = callbacks;
        this.obstacles = [];
        this._zeroQuat = new THREE.Quaternion();
    }

    load(configs = []) {
        this.clear();
        for (const cfg of configs) {
            this.obstacles.push(new Obstacle(this.scene, cfg, this.callbacks.materialLib || null));
        }
    }

    resetAll() {
        for (const o of this.obstacles) o.reset();
    }

    getSolidObstacles() {
        return this.obstacles
            .filter((o) => o.isSolidObstacle())
            .map((o) => ({
                isSolid: () => true,
                getOBB: () => o.getOBB(),
                deltaPosition: o.deltaPosition,
                deltaQuaternion: this._zeroQuat,
                onPlayerContact: () => {},
            }));
    }

    update(dt) {
        for (const o of this.obstacles) {
            o.update(dt);
        }
    }

    checkCollisions(player, dt = 1 / 120) {
        for (const o of this.obstacles) {
            o.checkPlayerCollision(player, this.callbacks, dt);
        }
    }

    clear() {
        for (const o of this.obstacles) o.dispose();
        this.obstacles.length = 0;
    }
}
