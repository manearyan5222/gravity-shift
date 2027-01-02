import * as THREE from '../../vendor/three.module.min.js';

/**
 * Shared vertex shader for view-space Fresnel zone domes.
 */
const ZONE_VERT = /* glsl */ `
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

const HUNTER_ZONE_FRAG = /* glsl */ `
    uniform float uTime;
    uniform float uAlert;
    uniform float uOpacity;
    uniform vec3 uColor;
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    varying vec3 vLocalPos;
    void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float ndotv = abs(dot(n, v));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.35);
        float scan = sin(vLocalPos.y * 9.0 - uTime * mix(3.2, 11.0, uAlert)) * 0.5 + 0.5;
        float scanBand = smoothstep(0.72, 0.99, scan) * mix(0.28, 0.72, uAlert);
        float pulse = mix(1.0, 0.78 + 0.22 * sin(uTime * 14.0), uAlert);
        float alpha = clamp((fresnel * 0.95 + scanBand * 0.45 + 0.05) * uOpacity * pulse, 0.0, 0.85);
        vec3 col = mix(uColor, vec3(1.0, 0.55, 0.42), fresnel * 0.45 * uAlert + scanBand * 0.25);
        gl_FragColor = vec4(col, alpha);
    }
`;

const HELPER_ZONE_FRAG = /* glsl */ `
    uniform float uTime;
    uniform float uReady;
    uniform float uOpacity;
    uniform vec3 uColor;
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    varying vec3 vLocalPos;
    void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float ndotv = abs(dot(n, v));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.2);
        float wave = sin(vLocalPos.y * 5.0 - uTime * 3.0) * 0.5 + 0.5;
        float waveLine = smoothstep(0.65, 0.98, wave) * mix(0.15, 0.42, uReady);
        float alpha = clamp((fresnel * 0.9 + waveLine * 0.4 + 0.04) * uOpacity, 0.0, 0.7);
        vec3 col = mix(uColor, vec3(0.65, 1.0, 0.92), fresnel * 0.35 + waveLine * 0.25);
        gl_FragColor = vec4(col, alpha);
    }
`;

const RING_VERT = /* glsl */ `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const HUNTER_RING_FRAG = /* glsl */ `
    uniform float uTime;
    uniform float uAlert;
    uniform float uOpacity;
    uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float ang = atan(p.y, p.x);
        float speed = mix(1.1, 4.2, uAlert);
        float seg = fract((ang + uTime * speed) / 6.2831853 * 12.0);
        float dash = smoothstep(0.08, 0.14, seg) * (1.0 - smoothstep(0.68, 0.74, seg));
        float flash = mix(0.85 + 0.15 * sin(uTime * 3.2), 0.55 + 0.45 * sin(uTime * 16.0), uAlert);
        float alpha = dash * uOpacity * flash;
        if (alpha < 0.02) discard;
        vec3 col = mix(uColor, vec3(1.0, 0.85, 0.45), uAlert * 0.35 * step(0.5, sin(uTime * 16.0)));
        gl_FragColor = vec4(col, alpha);
    }
`;

const HELPER_RING_FRAG = /* glsl */ `
    uniform float uTime;
    uniform float uProgress;
    uniform float uReady;
    uniform float uOpacity;
    uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float ang = atan(p.y, p.x);
        float normAng = fract((ang + 1.5707963) / 6.2831853);
        float arcMask = uReady > 0.5 ? 1.0 : (1.0 - smoothstep(uProgress - 0.02, uProgress + 0.02, normAng));
        float seg = fract((ang - uTime * 0.8) / 6.2831853 * 16.0);
        float dash = uReady > 0.5
            ? (0.65 + 0.35 * smoothstep(0.12, 0.2, seg) * (1.0 - smoothstep(0.8, 0.88, seg)))
            : (0.28 + 0.72 * arcMask);
        float pulse = uReady > 0.5 ? (0.82 + 0.18 * sin(uTime * 4.5)) : 0.75;
        float alpha = dash * uOpacity * pulse;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(uColor, alpha);
    }
`;

const CONE_VERT = /* glsl */ `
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

const CONE_FRAG = /* glsl */ `
    uniform float uTime;
    uniform float uOpacity;
    uniform vec3 uColor;
    varying vec2 vUv;
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float edge = pow(abs(dot(n, v)), 0.9);
        float axial = smoothstep(0.0, 0.32, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
        float sweep = 0.78 + 0.22 * sin(vUv.y * 18.0 - uTime * 7.5);
        float alpha = edge * axial * sweep * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uColor, alpha);
    }
`;

/**
 * Dual-role AI bot system:
 * 1. HUNTER (hostile crimson predator drone): patrols near platforms, chases the player inside detection range,
 *    and triggers death if the player enters its crimson danger zone.
 * 2. HELPER (friendly emerald companion drone): flies ahead toward the route target to guide the player
 *    and grants periodic assist boosts (Aero + Magnet or Shield recharge) when approached.
 */
export class BotEntity {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.type = config.type === 'HELPER' ? 'HELPER' : 'HUNTER';
        this.anchor = new THREE.Vector3(...(config.pos || [0, 3, -10]));
        this.position = this.anchor.clone();
        this.patrolRadius = config.patrolRadius ?? (this.type === 'HUNTER' ? 3.8 : 2.2);
        this.detectRadius = config.detectRadius ?? (this.type === 'HUNTER' ? 11.5 : 18.0);
        this.zoneRadius = config.zoneRadius ?? (this.type === 'HUNTER' ? 1.75 : 3.2);
        this.chaseSpeed = config.chaseSpeed ?? (this.type === 'HUNTER' ? 3.4 : 6.0);
        this.assistCooldown = 0;
        this.assistCooldownMax = 14.0;
        this.phase = Math.random() * Math.PI * 2;
        this.chasing = false;
        this.followPlayer = Boolean(config.followPlayer);

        // Reusable scratch vectors (avoid per-frame allocations)
        this._tmpDir = new THREE.Vector3();
        this._tmpDest = new THREE.Vector3();
        this._tmpTarget = new THREE.Vector3();
        this._alertBlend = 0;

        this._buildMesh();
    }

    _buildMesh() {
        this.group = new THREE.Group();
        this.group.position.copy(this.position);

        // Visual body sub-group lets the drone pitch/bank while keeping zone rings centered
        this.chassis = new THREE.Group();
        this.group.add(this.chassis);

        if (this.type === 'HUNTER') {
            this._buildHunterChassis();
        } else {
            this._buildHelperChassis();
        }

        this._buildZoneIndicators();
        this.scene.add(this.group);
    }

    _buildHunterChassis() {
        const carbonMat = new THREE.MeshStandardMaterial({
            color: 0x151722,
            metalness: 0.86,
            roughness: 0.28,
        });
        const crimsonArmorMat = new THREE.MeshStandardMaterial({
            color: 0x6f111f,
            emissive: 0x991b1b,
            emissiveIntensity: 0.36,
            metalness: 0.72,
            roughness: 0.26,
            flatShading: true,
        });
        this.reactorMat = new THREE.MeshStandardMaterial({
            color: 0xff5a5a,
            emissive: 0xef4444,
            emissiveIntensity: 1.5,
            metalness: 0.2,
            roughness: 0.15,
        });
        this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xff8080 });
        const bladeMat = new THREE.MeshStandardMaterial({
            color: 0x262936,
            emissive: 0xb91c1c,
            emissiveIntensity: 0.3,
            metalness: 0.9,
            roughness: 0.2,
        });
        this.bladeEdgeMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });

        // Faceted central predator core + recessed glowing reactor
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 1), carbonMat);
        core.scale.set(1.06, 0.78, 1.24);
        this.chassis.add(core);

        const reactor = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), this.reactorMat);
        reactor.position.set(0, -0.02, 0.04);
        this.chassis.add(reactor);

        // Lower armored keel & mandible plates (facing +Z for lookAt!)
        const keel = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.88), carbonMat);
        keel.position.set(0, -0.26, 0.02);
        this.chassis.add(keel);

        [-0.24, 0.24].forEach((cx) => {
            const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.56), crimsonArmorMat);
            cheek.position.set(cx * 1.48, -0.06, 0.22);
            cheek.rotation.y = cx < 0 ? 0.28 : -0.28;
            this.chassis.add(cheek);
        });

        // Hinged upper optic hood (pivots subtly when chasing!)
        this.opticHood = new THREE.Group();
        this.opticHood.position.set(0, 0.16, -0.18);
        const hoodPlate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.84), crimsonArmorMat);
        hoodPlate.position.set(0, 0.08, 0.28);
        hoodPlate.rotation.x = 0.14;
        this.opticHood.add(hoodPlate);

        const crest = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.52, 4), carbonMat);
        crest.rotation.x = -Math.PI * 0.52;
        crest.position.set(0, 0.2, 0.12);
        this.opticHood.add(crest);
        this.chassis.add(this.opticHood);

        // Bright scanning crimson cyclops lens (+Z front face)
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.036, 8, 18), carbonMat);
        bezel.position.set(0, 0.02, 0.53);
        this.chassis.add(bezel);

        this.eye = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), this.eyeMat);
        this.eye.position.set(0, 0.02, 0.51);
        this.eye.scale.set(1.0, 0.88, 0.65);
        this.chassis.add(this.eye);

        const glint = new THREE.Mesh(
            new THREE.SphereGeometry(0.048, 8, 6),
            new THREE.MeshBasicMaterial({ color: 0xfff1f2 })
        );
        glint.position.set(0, 0.02, 0.61);
        this.chassis.add(glint);

        // Volumetric forward/downward laser scan cone (custom GLSL)
        const scanGeo = new THREE.ConeGeometry(0.88, 2.15, 20, 1, true);
        scanGeo.translate(0, -1.075, 0);
        scanGeo.rotateX(-Math.PI * 0.5);
        this.scanConeMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: 0.22 },
                uColor: { value: new THREE.Color(0xf43f5e) },
            },
            vertexShader: CONE_VERT,
            fragmentShader: CONE_FRAG,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
        });
        this.scanCone = new THREE.Mesh(scanGeo, this.scanConeMat);
        this.scanCone.position.set(0, 0.0, 0.56);
        this.scanCone.rotation.x = 0.2;
        this.chassis.add(this.scanCone);

        // Twin articulated armored claw/blade arms (sweep forward when chasing!)
        this.clawArms = [];
        [-1, 1].forEach((side) => {
            const pivot = new THREE.Group();
            pivot.position.set(side * 0.52, -0.05, 0.02);

            const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.18, 8), carbonMat);
            shoulder.rotation.z = Math.PI * 0.5;
            pivot.add(shoulder);

            const strut = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.16), crimsonArmorMat);
            strut.position.set(side * 0.16, 0, 0.08);
            pivot.add(strut);

            const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.62), bladeMat);
            forearm.position.set(side * 0.26, -0.02, 0.36);
            forearm.rotation.y = -side * 0.18;
            pivot.add(forearm);

            const edge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.64), this.bladeEdgeMat);
            edge.position.set(side * 0.2, -0.02, 0.38);
            edge.rotation.y = -side * 0.18;
            pivot.add(edge);

            const tip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 4), this.bladeEdgeMat);
            tip.rotation.x = Math.PI * 0.5;
            tip.position.set(side * 0.21, -0.02, 0.78);
            pivot.add(tip);

            this.chassis.add(pivot);
            this.clawArms.push({ pivot, side });
        });

        // Rear twin tilted plasma thruster pods (-Z)
        this.exhaustCones = [];
        const nozzleMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
        const exhaustGeo = new THREE.ConeGeometry(0.13, 0.52, 8, 1, true);
        exhaustGeo.translate(0, -0.26, 0);
        exhaustGeo.rotateX(Math.PI * 0.5);
        this.exhaustMat = new THREE.MeshBasicMaterial({
            color: 0xff6b2b,
            transparent: true,
            opacity: 0.62,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        [-0.32, 0.32].forEach((tx) => {
            const pod = new THREE.Group();
            pod.position.set(tx, 0.06, -0.52);
            pod.rotation.x = -0.18;
            pod.rotation.y = tx < 0 ? -0.14 : 0.14;

            const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.36, 8), carbonMat);
            cowl.rotation.x = Math.PI * 0.5;
            pod.add(cowl);

            const nozzle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 6, 12), nozzleMat);
            nozzle.position.z = -0.18;
            pod.add(nozzle);

            const flame = new THREE.Mesh(exhaustGeo, this.exhaustMat);
            flame.position.z = -0.18;
            pod.add(flame);
            this.exhaustCones.push(flame);

            this.chassis.add(pod);
        });

        // Spinning razor halo collar around midsection
        this.ring = new THREE.Group();
        this.ring.rotation.x = Math.PI * 0.5;
        const collarMat = new THREE.MeshStandardMaterial({
            color: 0x262936,
            emissive: 0x991b1b,
            emissiveIntensity: 0.45,
            metalness: 0.88,
            roughness: 0.22,
        });
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.044, 8, 24), collarMat);
        this.ring.add(collar);

        const toothGeo = new THREE.ConeGeometry(0.085, 0.28, 4);
        const toothCount = 6;
        for (let i = 0; i < toothCount; i++) {
            const a = (i / toothCount) * Math.PI * 2;
            const tooth = new THREE.Mesh(toothGeo, this.bladeEdgeMat);
            tooth.position.set(Math.cos(a) * 0.84, Math.sin(a) * 0.84, 0);
            tooth.rotation.z = a - Math.PI * 0.5 + 0.38;
            this.ring.add(tooth);
        }
        this.chassis.add(this.ring);
    }

    _buildHelperChassis() {
        const whiteTitanium = new THREE.MeshStandardMaterial({
            color: 0xeaf2fb,
            metalness: 0.5,
            roughness: 0.22,
        });
        const tealHull = new THREE.MeshStandardMaterial({
            color: 0x0f766e,
            emissive: 0x0d9488,
            emissiveIntensity: 0.28,
            metalness: 0.65,
            roughness: 0.28,
        });
        const darkTrim = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.78,
            roughness: 0.3,
        });
        this.helperCoreMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
        this.helperVisorMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });

        // Sleek rounded fuselage
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), whiteTitanium);
        body.scale.set(1.06, 0.82, 1.18);
        this.chassis.add(body);

        // Lower teal cradle & belly lens housing
        const cradle = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.16, 14), tealHull);
        cradle.position.y = -0.22;
        this.chassis.add(cradle);

        const bellyEmitter = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), this.helperCoreMat);
        bellyEmitter.rotation.x = Math.PI * 0.5;
        bellyEmitter.position.y = -0.305;
        this.chassis.add(bellyEmitter);

        // Side teal cheek trim band
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.038, 8, 20), tealHull);
        band.rotation.x = Math.PI * 0.5;
        band.scale.set(1.06, 1.18, 1);
        this.chassis.add(band);

        // Curved glowing cyan/emerald panoramic eye visor (+Z front face)
        const visorFrame = new THREE.Mesh(
            new THREE.CylinderGeometry(0.36, 0.36, 0.2, 16, 1, true, -0.78, 1.56),
            darkTrim
        );
        visorFrame.scale.set(1.04, 1.0, 1.18);
        visorFrame.position.set(0, 0.06, 0.04);
        this.chassis.add(visorFrame);

        const visorGlow = new THREE.Mesh(
            new THREE.CylinderGeometry(0.368, 0.368, 0.12, 16, 1, true, -0.68, 1.36),
            this.helperVisorMat
        );
        visorGlow.scale.set(1.04, 1.0, 1.18);
        visorGlow.position.set(0, 0.06, 0.045);
        this.chassis.add(visorGlow);

        // Friendly dual optical eye pips
        const pipGeo = new THREE.BoxGeometry(0.11, 0.055, 0.04);
        const pipMat = new THREE.MeshBasicMaterial({ color: 0xf0fdfa });
        [-0.12, 0.12].forEach((px) => {
            const pip = new THREE.Mesh(pipGeo, pipMat);
            pip.position.set(px, 0.06, 0.48);
            pip.rotation.y = px < 0 ? -0.22 : 0.22;
            this.chassis.add(pip);
        });

        // Articulated dual hovering wing-pods with micro-stabilizers & downwash rings
        this.wingPods = [];
        this.downwashRings = [];
        const downwashMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        this.downwashMat = downwashMat;
        const microConeGeo = new THREE.ConeGeometry(0.08, 0.24, 8, 1, true);
        [-1, 1].forEach((side) => {
            const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.12), darkTrim);
            pylon.position.set(side * 0.42, 0.04, -0.02);
            pylon.rotation.z = side * 0.12;
            this.chassis.add(pylon);

            const pod = new THREE.Group();
            pod.position.set(side * 0.62, 0.06, -0.02);

            const podShell = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), whiteTitanium);
            podShell.scale.set(0.75, 0.72, 1.55);
            pod.add(podShell);

            const podStrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.36), this.helperCoreMat);
            podStrip.position.set(side * 0.11, 0, 0);
            pod.add(podStrip);

            const stab = new THREE.Mesh(microConeGeo, downwashMat);
            stab.rotation.x = Math.PI;
            stab.position.set(0, -0.18, 0);
            pod.add(stab);

            const washRing = new THREE.Mesh(new THREE.RingGeometry(0.09, 0.14, 16), downwashMat);
            washRing.rotation.x = -Math.PI * 0.5;
            washRing.position.set(0, -0.26, 0);
            pod.add(washRing);
            this.downwashRings.push(washRing);

            this.chassis.add(pod);
            this.wingPods.push({ pod, side });
        });

        // Spinning dorsal medical/boost halo dish
        this.ring = new THREE.Group();
        this.ring.position.set(0, 0.48, -0.04);
        this.ring.rotation.x = Math.PI * 0.5;
        const dishRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.036, 8, 24), whiteTitanium);
        this.ring.add(dishRing);
        const dishGlow = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.02, 6, 24), this.helperCoreMat);
        this.ring.add(dishGlow);
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.035), tealHull);
            spoke.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0);
            spoke.rotation.z = a;
            this.ring.add(spoke);
        }
        this.chassis.add(this.ring);

        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.24, 6), darkTrim);
        mast.position.set(0, 0.36, -0.04);
        this.chassis.add(mast);

        // Glowing underside assist beam cone (custom GLSL)
        const beamGeo = new THREE.ConeGeometry(0.95, 1.85, 20, 1, true);
        beamGeo.translate(0, -0.925, 0);
        this.assistBeamMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: 0.28 },
                uColor: { value: new THREE.Color(0x34d399) },
            },
            vertexShader: CONE_VERT,
            fragmentShader: CONE_FRAG,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
        });
        this.assistBeam = new THREE.Mesh(beamGeo, this.assistBeamMat);
        this.assistBeam.position.set(0, -0.28, 0);
        this.chassis.add(this.assistBeam);
    }

    _buildZoneIndicators() {
        const isHunter = this.type === 'HUNTER';

        // Fresnel danger/assist boundary sphere
        this.zoneMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: isHunter ? 0.28 : 0.24 },
                uColor: { value: new THREE.Color(isHunter ? 0xef4444 : 0x10b981) },
                ...(isHunter ? { uAlert: { value: 0 } } : { uReady: { value: 1 } }),
            },
            vertexShader: ZONE_VERT,
            fragmentShader: isHunter ? HUNTER_ZONE_FRAG : HELPER_ZONE_FRAG,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.FrontSide,
        });
        this.zoneSphere = new THREE.Mesh(new THREE.SphereGeometry(this.zoneRadius, 22, 16), this.zoneMat);
        this.group.add(this.zoneSphere);

        // Crisp segmented perimeter ring matching exact zoneRadius
        this.zoneOutlineMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: isHunter ? 0.56 : 0.55 },
                uColor: { value: new THREE.Color(isHunter ? 0xf87171 : 0x34d399) },
                ...(isHunter ? { uAlert: { value: 0 } } : { uReady: { value: 1 }, uProgress: { value: 1 } }),
            },
            vertexShader: RING_VERT,
            fragmentShader: isHunter ? HUNTER_RING_FRAG : HELPER_RING_FRAG,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        this.zoneOutline = new THREE.Mesh(
            new THREE.RingGeometry(this.zoneRadius - 0.14, this.zoneRadius + 0.02, 48),
            this.zoneOutlineMat
        );
        this.zoneOutline.rotation.x = -Math.PI * 0.5;
        this.group.add(this.zoneOutline);
    }

    update(dt, elapsed, playerCenter = null, guideTarget = null, callbacks = {}) {
        this.phase += dt * (this.type === 'HUNTER' ? 2.2 : 1.7);
        if (this.assistCooldown > 0) this.assistCooldown = Math.max(0, this.assistCooldown - dt);

        if (this.type === 'HUNTER') {
            const distToPlayer = playerCenter ? this.position.distanceTo(playerCenter) : Infinity;
            const anchorDist = playerCenter ? this.anchor.distanceTo(playerCenter) : Infinity;
            this.chasing = Boolean(playerCenter && distToPlayer < this.detectRadius && anchorDist < this.detectRadius + 7.0);

            this._alertBlend += ((this.chasing ? 1 : 0) - this._alertBlend) * Math.min(1, dt * 6.5);

            if (this.chasing) {
                this._tmpDir.copy(playerCenter).sub(this.position);
                const len = this._tmpDir.length();
                if (len > 0.01) {
                    this._tmpDir.divideScalar(len);
                    this.position.addScaledVector(this._tmpDir, this.chaseSpeed * dt);
                }
                this.chassis.lookAt(playerCenter);
            } else {
                this._tmpDest.set(
                    this.anchor.x + Math.sin(this.phase * 0.7) * this.patrolRadius,
                    this.anchor.y + Math.sin(this.phase * 1.1) * 0.65,
                    this.anchor.z + Math.cos(this.phase * 0.55) * (this.patrolRadius * 0.7)
                );
                this.position.lerp(this._tmpDest, Math.min(1, dt * 3.0));
                this.chassis.rotation.x *= Math.max(0, 1 - dt * 4);
                this.chassis.rotation.z *= Math.max(0, 1 - dt * 4);
                this.chassis.rotation.y += dt * 1.1;
            }

            // Razor collar & articulated predator animations
            this.ring.rotation.z += dt * (this.chasing ? 6.8 : 2.5);

            if (this.opticHood) {
                this.opticHood.rotation.x = this._alertBlend * 0.22;
            }
            if (this.clawArms) {
                const twitch = Math.sin(elapsed * (this.chasing ? 18 : 3.2)) * (this.chasing ? 0.08 : 0.03);
                for (let i = 0; i < this.clawArms.length; i++) {
                    const arm = this.clawArms[i];
                    // Idle = splayed slightly out; chasing = swept aggressively forward
                    arm.pivot.rotation.y = arm.side * (-0.36 + this._alertBlend * 0.52) + arm.side * twitch;
                    arm.pivot.rotation.x = -0.14 + this._alertBlend * 0.16;
                }
            }
            if (this.exhaustCones) {
                const flameScale = 0.85 + this._alertBlend * 0.65 + Math.sin(elapsed * 28) * 0.18;
                for (let i = 0; i < this.exhaustCones.length; i++) {
                    this.exhaustCones[i].scale.set(1, 1, flameScale);
                }
            }
            if (this.reactorMat) {
                this.reactorMat.emissiveIntensity = 1.2 + this._alertBlend * 0.9 + Math.sin(elapsed * (this.chasing ? 18 : 5)) * 0.25;
            }
            if (this.scanConeMat) {
                this.scanConeMat.uniforms.uTime.value = elapsed;
                this.scanConeMat.uniforms.uOpacity.value = 0.18 + this._alertBlend * 0.24;
            }

            // Zone dome + ground perimeter ring
            this.zoneMat.uniforms.uTime.value = elapsed;
            this.zoneMat.uniforms.uAlert.value = this._alertBlend;
            this.zoneMat.uniforms.uOpacity.value = 0.24 + this._alertBlend * 0.34;

            this.zoneOutlineMat.uniforms.uTime.value = elapsed;
            this.zoneOutlineMat.uniforms.uAlert.value = this._alertBlend;
            this.zoneOutlineMat.uniforms.uOpacity.value = 0.48 + this._alertBlend * 0.44;

            if (playerCenter && this.position.distanceTo(playerCenter) <= this.zoneRadius) {
                callbacks.onHazardHit?.('CAUGHT BY HUNTER BOT');
            }
        } else {
            // HELPER bot hovers gently between anchor and upcoming route guide target
            if (guideTarget) {
                this._tmpTarget.copy(guideTarget);
                this._tmpTarget.y += 1.8;
            } else {
                this._tmpTarget.copy(this.anchor);
            }
            const hoverX = Math.sin(this.phase * 0.9) * this.patrolRadius * 0.55;
            const hoverY = Math.sin(this.phase * 1.8) * 0.45 + 1.4;
            this._tmpDest.set(
                this._tmpTarget.x + hoverX,
                this._tmpTarget.y + hoverY * 0.4,
                this._tmpTarget.z + Math.cos(this.phase * 0.7) * 1.2
            );
            if (this.followPlayer && playerCenter) {
                this._tmpDest.copy(playerCenter);
                if (guideTarget) {
                    this._tmpDest.lerp(guideTarget, 0.48);
                    this._tmpDest.x += Math.sin(this.phase) * 1.5;
                    this._tmpDest.y += 1.9 + Math.sin(this.phase * 2) * 0.35;
                } else {
                    this._tmpDest.x += 1.8;
                    this._tmpDest.y += 2.0;
                    this._tmpDest.z -= 3.5;
                }
                this.position.lerp(this._tmpDest, Math.min(1, dt * 3.2));
            } else {
                this.position.lerp(this._tmpDest, Math.min(1, dt * 1.8));
            }

            if (guideTarget) {
                this.chassis.lookAt(guideTarget);
            } else {
                this.chassis.rotation.y += dt * 0.45;
            }

            const ready = this.assistCooldown <= 0;
            const progress = ready ? 1 : Math.max(0, 1 - this.assistCooldown / this.assistCooldownMax);

            this.ring.rotation.z -= dt * (ready ? 2.4 : 0.9);
            if (this.wingPods) {
                for (let i = 0; i < this.wingPods.length; i++) {
                    const wp = this.wingPods[i];
                    wp.pod.position.y = 0.06 + Math.sin(elapsed * 3.4 + wp.side * 0.8) * 0.045;
                }
            }
            if (this.downwashRings) {
                for (let i = 0; i < this.downwashRings.length; i++) {
                    const cycle = (elapsed * 1.6 + i * 0.5) % 1;
                    this.downwashRings[i].position.y = -0.22 - cycle * 0.24;
                    this.downwashRings[i].scale.setScalar(0.85 + cycle * 0.65);
                }
            }
            if (this.downwashMat) {
                this.downwashMat.color.setHex(ready ? 0x34d399 : 0x38bdf8);
                this.downwashMat.opacity = ready ? 0.55 : 0.28;
            }
            if (this.helperCoreMat) {
                this.helperCoreMat.color.setHex(ready ? 0x34d399 : 0x38bdf8);
            }
            if (this.helperVisorMat) {
                this.helperVisorMat.color.setHex(ready ? 0x5eead4 : 0x7dd3fc);
            }
            if (this.assistBeamMat) {
                this.assistBeamMat.uniforms.uTime.value = elapsed;
                this.assistBeamMat.uniforms.uColor.value.setHex(ready ? 0x34d399 : 0x38bdf8);
                this.assistBeamMat.uniforms.uOpacity.value = ready ? 0.34 : 0.11;
            }

            // Zone dome + recharge ring
            this.zoneMat.uniforms.uTime.value = elapsed;
            this.zoneMat.uniforms.uReady.value = ready ? 1 : 0;
            this.zoneMat.uniforms.uColor.value.setHex(ready ? 0x10b981 : 0x38bdf8);
            this.zoneMat.uniforms.uOpacity.value = ready ? 0.25 + Math.sin(elapsed * 4) * 0.06 : 0.09;

            this.zoneOutlineMat.uniforms.uTime.value = elapsed;
            this.zoneOutlineMat.uniforms.uReady.value = ready ? 1 : 0;
            this.zoneOutlineMat.uniforms.uProgress.value = progress;
            this.zoneOutlineMat.uniforms.uColor.value.setHex(ready ? 0x34d399 : 0x38bdf8);
            this.zoneOutlineMat.uniforms.uOpacity.value = ready ? 0.68 : 0.36;

            if (ready && playerCenter && this.position.distanceTo(playerCenter) <= this.zoneRadius) {
                this.assistCooldown = this.assistCooldownMax;
                callbacks.onHelperAssist?.(this.position.clone());
            }
        }

        this.group.position.copy(this.position);
    }

    reset() {
        this.position.copy(this.anchor);
        this.assistCooldown = 0;
        this.chasing = false;
        this._alertBlend = 0;
        this.group.position.copy(this.anchor);
        this.chassis.rotation.set(0, 0, 0);
    }

    dispose() {
        this.scene.remove(this.group);
        const geos = new Set();
        const mats = new Set();
        this.group.traverse((obj) => {
            if (obj.geometry) geos.add(obj.geometry);
            if (obj.material) {
                if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
                else mats.add(obj.material);
            }
        });
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
    }
}

export class BotController {
    constructor(scene, callbacks = {}) {
        this.scene = scene;
        this.callbacks = callbacks;
        this.bots = [];
    }

    load(configs = []) {
        this.clear();
        for (const cfg of configs) {
            const bot = new BotEntity(this.scene, cfg);
            bot.followPlayer = Boolean(cfg.followPlayer);
            this.bots.push(bot);
        }
    }

    update(dt, elapsed, playerCenter = null, guideTarget = null) {
        for (const b of this.bots) {
            b.update(dt, elapsed, playerCenter, guideTarget, this.callbacks);
        }
    }

    resetAll() {
        for (const b of this.bots) b.reset();
    }

    clear() {
        for (const b of this.bots) b.dispose();
        this.bots.length = 0;
    }
}
