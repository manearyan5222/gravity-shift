import * as THREE from '../../vendor/three.module.min.js';
import { GravityController } from './GravityController.js';
import { intersectCapsuleOBB, raycastOBB } from './Collision.js';

export const VISOR_FINISHES = {
    CYAN_CHROME: { label: 'Cyan Chrome', color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.78, metalness: 0.92, roughness: 0.06 },
    GOLD_MIRROR: { label: 'Solar Gold Mirror', color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.58, metalness: 0.96, roughness: 0.05 },
    EMERALD_HUD: { label: 'Emerald HUD', color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.78, metalness: 0.90, roughness: 0.08 },
    OBSIDIAN_STEALTH: { label: 'Obsidian Stealth', color: 0x1e293b, emissive: 0x38bdf8, emissiveIntensity: 0.30, metalness: 0.94, roughness: 0.06 },
    AMETHYST_PRISM: { label: 'Amethyst Prism', color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 0.74, metalness: 0.91, roughness: 0.07 },
};

export const FACE_STYLES = {
    CLASSIC_BOT: { id: 'CLASSIC_BOT', label: 'Classic Bot' },
    HAPPY: { id: 'HAPPY', label: 'Cheerful (^ ^)' },
    FIERCE: { id: 'FIERCE', label: 'Fierce (>_<)' },
    COOL_SHADES: { id: 'COOL_SHADES', label: 'Cyber Shades' },
    KAWAII: { id: 'KAWAII', label: 'Cute Bot (o w o)' },
    PIXEL_RETRO: { id: 'PIXEL_RETRO', label: 'Retro 8-Bit' },
};

export const CHARACTER_ARCHETYPES = {
    SPRINTER: {
        id: 'SPRINTER',
        label: 'Sprinter',
        ability: '+10% Move Speed',
        speedMult: 1.1,
        jumpMult: 1.0,
        airMult: 1.0,
        coyoteBonus: 0,
        knockbackScale: 1.0,
        guardCooldown: 0,
    },
    ACROBAT: {
        id: 'ACROBAT',
        label: 'Acrobat',
        ability: '+10% Jump & Air Control',
        speedMult: 1.0,
        jumpMult: 1.1,
        airMult: 1.24,
        coyoteBonus: 0.04,
        knockbackScale: 1.0,
        guardCooldown: 0,
    },
    TITAN: {
        id: 'TITAN',
        label: 'Titan',
        ability: '50% Hazard Guard & Extra Coyote',
        speedMult: 0.98,
        jumpMult: 1.0,
        airMult: 1.0,
        coyoteBonus: 0.14,
        knockbackScale: 0.5,
        guardCooldown: 6.0,
    },
};

const CLASS_ACCENTS = {
    SPRINTER: 0x22d3ee,
    ACROBAT: 0xa855f7,
    TITAN: 0xf59e0b,
};

// Lightweight shared procedural carbon-weave textures for undersuit joints (created lazily once)
let _carbonTexCache = null;
function getCarbonTextures() {
    if (_carbonTexCache) return _carbonTexCache;
    const size = 128;
    const bCan = document.createElement('canvas');
    bCan.width = size;
    bCan.height = size;
    const bCtx = bCan.getContext('2d');
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, size, size);
    // Horizontal ribbed fabric bands + diagonal micro-weave
    for (let y = 0; y < size; y += 8) {
        bCtx.fillStyle = '#404040';
        bCtx.fillRect(0, y, size, 3);
        bCtx.fillStyle = '#a8a8a8';
        bCtx.fillRect(0, y + 3, size, 2);
    }
    for (let i = -size; i < size * 2; i += 8) {
        bCtx.strokeStyle = 'rgba(255,255,255,0.08)';
        bCtx.lineWidth = 2;
        bCtx.beginPath();
        bCtx.moveTo(i, 0);
        bCtx.lineTo(i + size, size);
        bCtx.stroke();
    }
    const bump = new THREE.CanvasTexture(bCan);
    bump.wrapS = THREE.RepeatWrapping;
    bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(2, 2);
    bump.needsUpdate = true;

    // Soft feathered vertical gradient for thruster plasma cones
    const fCan = document.createElement('canvas');
    fCan.width = 64;
    fCan.height = 128;
    const fCtx = fCan.getContext('2d');
    const grad = fCtx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    grad.addColorStop(0.75, 'rgba(255,255,255,0.92)');
    grad.addColorStop(1.0, 'rgba(255,255,255,1.0)');
    fCtx.fillStyle = grad;
    fCtx.fillRect(0, 0, 64, 128);
    const flameTex = new THREE.CanvasTexture(fCan);
    flameTex.needsUpdate = true;

    _carbonTexCache = { bump, flameTex };
    return _carbonTexCache;
}

function createShieldShaderMaterial(colorHex = 0x38bdf8) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color(colorHex) },
            uIntensity: { value: 1.0 },
        },
        vertexShader: `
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
        `,
        fragmentShader: `
            uniform float uTime;
            uniform vec3 uColor;
            uniform float uIntensity;
            varying vec3 vNormalView;
            varying vec3 vViewPos;
            varying vec3 vLocalPos;

            float hexPattern(vec2 p) {
                p *= vec2(1.0, 1.73205);
                vec2 h = vec2(1.0, 1.73205);
                vec2 a = mod(p, h) - h * 0.5;
                vec2 b = mod(p - h * 0.5, h) - h * 0.5;
                vec2 g = dot(a, a) < dot(b, b) ? a : b;
                float d = max(abs(g.x), dot(abs(g), vec2(0.5, 0.866025)));
                return smoothstep(0.41, 0.49, d);
            }

            void main() {
                vec3 n = normalize(vNormalView);
                vec3 v = normalize(vViewPos + vec3(1e-5));
                float ndv = abs(dot(n, v));
                float fresnel = pow(max(0.0, 1.0 - ndv), 2.15);

                // Cylindrical projection around body for seamless hex armor bands
                float ang = atan(vLocalPos.x, vLocalPos.z);
                vec2 uv = vec2(ang * 2.55, vLocalPos.y * 3.8);
                float hexEdge = hexPattern(uv + vec2(0.0, uTime * 0.14));

                float scan = 0.5 + 0.5 * sin(vLocalPos.y * 14.0 - uTime * 5.2);
                float band = pow(scan, 6.0);

                float alpha = (fresnel * 0.72 + hexEdge * (0.14 + fresnel * 0.42) + band * 0.16) * uIntensity;
                alpha = clamp(alpha, 0.0, 0.92);

                vec3 col = mix(uColor, vec3(0.92, 0.98, 1.0), clamp(fresnel * 0.55 + band * 0.35, 0.0, 1.0));
                gl_FragColor = vec4(col * (1.05 + band * 0.35), alpha);
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
    });
}

function drawVisorFaceCanvas(canvas, tex, faceStyle = 'CLASSIC_BOT') {
    if (!canvas || !tex) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const style = FACE_STYLES[faceStyle] ? faceStyle : 'CLASSIC_BOT';

    // Subtle crisp HUD micro-scanlines inside visor area
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    for (let y = 8; y < H - 8; y += 8) {
        ctx.fillRect(0, y, W, 2);
    }

    // Corner telemetry reticle brackets for futuristic visor polish
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(46, 36); ctx.lineTo(46, 22); ctx.lineTo(66, 22);
    ctx.moveTo(W - 46, 36); ctx.lineTo(W - 46, 22); ctx.lineTo(W - 66, 22);
    ctx.moveTo(46, H - 36); ctx.lineTo(46, H - 22); ctx.lineTo(66, H - 22);
    ctx.moveTo(W - 46, H - 36); ctx.lineTo(W - 46, H - 22); ctx.lineTo(W - 66, H - 22);
    ctx.stroke();

    // Scale coordinates cleanly from 256x128 reference space
    ctx.scale(W / 256, H / 128);

    const strokeGlow = (drawFn, width = 10) => {
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.78)';
        ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
        ctx.lineWidth = width + 8;
        drawFn(true);
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.42)';
        ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
        ctx.lineWidth = width + 3.5;
        drawFn(false);
        ctx.strokeStyle = '#ffffff';
        ctx.fillStyle = '#ffffff';
        ctx.lineWidth = width;
        drawFn(false);
    };

    if (style === 'HAPPY') {
        strokeGlow(() => {
            ctx.beginPath();
            ctx.arc(82, 58, 21, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(174, 58, 21, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(128, 72, 26, Math.PI * 0.16, Math.PI * 0.84);
            ctx.stroke();
        }, 9);
    } else if (style === 'FIERCE') {
        strokeGlow(() => {
            ctx.beginPath();
            ctx.moveTo(54, 34); ctx.lineTo(106, 54);
            ctx.moveTo(202, 34); ctx.lineTo(150, 54);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(84, 64, 11.5, 0, Math.PI * 2);
            ctx.arc(172, 64, 11.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(96, 95); ctx.quadraticCurveTo(128, 78, 160, 95);
            ctx.stroke();
        }, 9);
    } else if (style === 'COOL_SHADES') {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.94)';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        const rr = (x, y, w, h, r) => {
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, r);
            ctx.fill();
            ctx.stroke();
        };
        rr(40, 32, 78, 42, 10);
        rr(138, 32, 78, 42, 10);
        ctx.fillRect(114, 46, 28, 11);
        ctx.strokeStyle = 'rgba(255,255,255,0.68)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(52, 43); ctx.lineTo(78, 43);
        ctx.moveTo(150, 43); ctx.lineTo(176, 43);
        ctx.stroke();
        strokeGlow(() => {
            ctx.beginPath();
            ctx.moveTo(98, 92); ctx.quadraticCurveTo(132, 104, 158, 86);
            ctx.stroke();
        }, 8);
    } else if (style === 'KAWAII') {
        strokeGlow(() => {
            ctx.beginPath();
            ctx.arc(84, 56, 22, 0, Math.PI * 2);
            ctx.arc(172, 56, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(106, 86);
            ctx.quadraticCurveTo(117, 102, 128, 88);
            ctx.quadraticCurveTo(139, 102, 150, 86);
            ctx.stroke();
        }, 8);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(90, 49, 7, 0, Math.PI * 2);
        ctx.arc(178, 49, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(80, 46, 3.2, 0, Math.PI * 2);
        ctx.arc(168, 46, 3.2, 0, Math.PI * 2);
        ctx.fill();
    } else if (style === 'PIXEL_RETRO') {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
        ctx.fillRect(58, 30, 46, 46);
        ctx.fillRect(152, 30, 46, 46);
        ctx.fillRect(90, 82, 76, 24);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(66, 38, 30, 30);
        ctx.fillRect(160, 38, 30, 30);
        ctx.fillRect(98, 86, 12, 12);
        ctx.fillRect(110, 94, 36, 10);
        ctx.fillRect(146, 86, 12, 12);
    } else {
        // CLASSIC_BOT: sleek glowing pill eyes + confident smirk
        strokeGlow(() => {
            ctx.beginPath();
            ctx.roundRect(66, 36, 30, 42, 15);
            ctx.roundRect(160, 36, 30, 42, 15);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(96, 94); ctx.quadraticCurveTo(128, 106, 160, 88);
            ctx.stroke();
        }, 8);
    }

    ctx.restore();
    tex.needsUpdate = true;
}

/**
 * Builds the curved front-facing extruded torso cuirass (sculpted V-taper athletic silhouette).
 */
function createCuirassGeometry() {
    const shape = new THREE.Shape();
    shape.moveTo(-0.185, 0.00);
    shape.lineTo(0.185, 0.00);
    shape.lineTo(0.265, 0.16);
    shape.lineTo(0.295, 0.34);
    shape.lineTo(0.215, 0.44);
    shape.lineTo(-0.215, 0.44);
    shape.lineTo(-0.295, 0.34);
    shape.lineTo(-0.265, 0.16);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.25,
        bevelEnabled: true,
        bevelThickness: 0.045,
        bevelSize: 0.025,
        bevelSegments: 2,
        curveSegments: 4,
    });
    geo.translate(0, 0, -0.125);
    return geo;
}

/**
 * Builds a sleek swept wing-vane or aero fin shape.
 */
function createFinGeometry(points, depth = 0.032) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
        shape.lineTo(points[i][0], points[i][1]);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 1,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
}

/**
 * Builds a curved spherical patch for the inner visor face HUD so it hugs the visor smoothly with zero Z-fighting.
 */
function createCurvedFaceGeometry(radius = 0.237, height = 0.19, arcAngle = 1.32) {
    const geo = new THREE.CylinderGeometry(radius, radius, height, 18, 5, true, Math.PI - arcAngle * 0.5, arcAngle);
    const pos = geo.attributes.position;
    const halfH = height * 0.5;
    for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const ny = y / halfH; // -1..1
        // Gentle spherical taper top & bottom so overlay hugs dome curvature
        const bulge = Math.cos(ny * 0.44);
        pos.setX(i, pos.getX(i) * bulge);
        pos.setZ(i, pos.getZ(i) * bulge);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

/**
 * Shared procedural articulated sci-fi astronaut rig builder.
 * Feet rest at local y = 0.00, helmet crown reaches y = 1.92, forward faces -Z.
 * Reused identically by PlayerController (solid PBR + effects) and RemotePlayerManager (holographic ghosts).
 *
 * @param {object} customization
 * @param {object} [opts]
 * @param {'SOLID'|'GHOST'} [opts.mode='SOLID']
 * @param {object|null} [opts.materialLib=null]
 * @param {object|null} [opts.materials=null] Optional material overrides ({ suitMat, trimMat, darkMat, visorMat, coreMat, classAccentMat })
 */
export function buildExplorerRig(customization = {}, opts = {}) {
    const mode = opts.mode === 'GHOST' ? 'GHOST' : 'SOLID';
    const isGhost = mode === 'GHOST';
    const custom = {
        characterId: 'SPRINTER',
        suitColor: '#e2e8f0',
        trimColor: '#38bdf8',
        visorFinish: 'CYAN_CHROME',
        faceStyle: 'CLASSIC_BOT',
        ...customization,
    };
    const cid = CHARACTER_ARCHETYPES[custom.characterId] ? custom.characterId : 'SPRINTER';
    const classAccentHex = CLASS_ACCENTS[cid] || 0x22d3ee;
    const vPreset = VISOR_FINISHES[custom.visorFinish] || VISOR_FINISHES.CYAN_CHROME;
    const { bump: carbonBump, flameTex } = getCarbonTextures();

    const ext = opts.materials || {};
    const suitMat = ext.suitMat || new THREE.MeshStandardMaterial({
        color: custom.suitColor,
        roughness: 0.34,
        metalness: 0.28,
    });
    const trimMat = ext.trimMat || new THREE.MeshStandardMaterial({
        color: custom.trimColor,
        emissive: custom.trimColor,
        emissiveIntensity: 0.42,
        roughness: 0.24,
        metalness: 0.72,
    });
    const darkMat = ext.darkMat || new THREE.MeshStandardMaterial({
        color: 0x111a2e,
        roughness: 0.46,
        metalness: 0.62,
    });
    const fabricMat = ext.darkMat || new THREE.MeshStandardMaterial({
        color: 0x0b1222,
        roughness: 0.78,
        metalness: 0.22,
        bumpMap: carbonBump,
        bumpScale: 0.015,
    });
    const visorMat = ext.visorMat || new THREE.MeshPhysicalMaterial({
        color: vPreset.color,
        emissive: vPreset.emissive,
        emissiveIntensity: vPreset.emissiveIntensity,
        roughness: vPreset.roughness,
        metalness: vPreset.metalness,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
    });
    const coreMat = ext.coreMat || new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
    });
    const classAccentMat = ext.classAccentMat || new THREE.MeshStandardMaterial({
        color: classAccentHex,
        emissive: classAccentHex,
        emissiveIntensity: isGhost ? 0.9 : 0.72,
        roughness: 0.22,
        metalness: 0.68,
    });
    const classGlowMat = ext.classAccentMat || new THREE.MeshBasicMaterial({
        color: classAccentHex,
        transparent: true,
        opacity: 0.88,
    });
    const soleGlowMat = ext.coreMat || new THREE.MeshBasicMaterial({
        color: custom.trimColor,
    });
    const beaconMat = ext.classAccentMat || new THREE.MeshBasicMaterial({
        color: classAccentHex,
    });

    const castShadow = !isGhost;
    // Only major silhouette meshes cast shadows (~20 instead of 122) to slash shadow-pass cost
    const addMesh = (mesh, parent, shadow = false, receive = castShadow) => {
        mesh.castShadow = castShadow && shadow;
        mesh.receiveShadow = receive;
        parent.add(mesh);
        return mesh;
    };

    const root = new THREE.Group();
    const pelvisGroup = new THREE.Group();
    pelvisGroup.position.set(0, 0.78, 0);
    root.add(pelvisGroup);

    // ─── PELVIS & UTILITY BELT (feet = 0, hips = 0.78) ───
    const pelvisCore = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.165, 0.16, 12), fabricMat);
    pelvisCore.scale.set(1.18, 1.0, 0.88);
    pelvisCore.position.set(0, 0.0, 0);
    addMesh(pelvisCore, pelvisGroup, true);

    const codPlate = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.16, 0.28), suitMat);
    codPlate.position.set(0, -0.02, -0.03);
    addMesh(codPlate, pelvisGroup);

    [-0.20, 0.20].forEach((tx) => {
        const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.24), darkMat);
        tasset.position.set(tx, -0.01, 0);
        tasset.rotation.z = tx < 0 ? 0.18 : -0.18;
        addMesh(tasset, pelvisGroup);
    });

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.22, 0.10, 14), darkMat);
    belt.scale.set(1.15, 1.0, 0.86);
    belt.position.set(0, 0.09, 0);
    addMesh(belt, pelvisGroup);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.05), trimMat);
    buckle.position.set(0, 0.09, -0.195);
    addMesh(buckle, pelvisGroup);
    const buckleLed = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.028, 0.02), coreMat);
    buckleLed.position.set(0, 0.09, -0.218);
    addMesh(buckleLed, pelvisGroup, false);

    // Belt energy cells (side + rear)
    [
        [-0.24, 0.09, -0.05, 0], [0.24, 0.09, -0.05, 0],
        [-0.14, 0.09, 0.18, 1.57], [0.14, 0.09, 0.18, 1.57],
    ].forEach(([cx, cy, cz, ry]) => {
        const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.09, 8), trimMat);
        cell.position.set(cx, cy, cz);
        cell.rotation.y = ry;
        addMesh(cell, pelvisGroup);
    });

    // ─── UPPER BODY PIVOT (breathing, lean, twist, recoil) ───
    const upperBodyPivot = new THREE.Group();
    upperBodyPivot.position.set(0, 0.10, 0); // world y = 0.88
    pelvisGroup.add(upperBodyPivot);

    // Dark ribbed carbon-fabric waist / abdomen
    const waistUndersuit = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.18, 0.22, 12), fabricMat);
    waistUndersuit.scale.set(1.12, 1.0, 0.84);
    waistUndersuit.position.set(0, 0.09, 0);
    addMesh(waistUndersuit, upperBodyPivot);

    // Articulated front abdominal armor ribs
    [0.05, 0.12].forEach((ay, idx) => {
        const abPlate = new THREE.Mesh(new THREE.BoxGeometry(0.26 + idx * 0.04, 0.055, 0.08), idx === 0 ? darkMat : suitMat);
        abPlate.position.set(0, ay, -0.14 - idx * 0.01);
        addMesh(abPlate, upperBodyPivot);
    });

    // Sculpted layered chest cuirass (beveled V-taper)
    const cuirass = new THREE.Mesh(createCuirassGeometry(), suitMat);
    cuirass.position.set(0, 0.11, 0);
    addMesh(cuirass, upperBodyPivot, true);

    // Upper pectoral armor yoke & trim harness straps
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.20, 0.34), darkMat);
    yoke.position.set(0, 0.42, 0.0);
    addMesh(yoke, upperBodyPivot, true);

    [-0.14, 0.14].forEach((sx) => {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.365), trimMat);
        strap.position.set(sx, 0.36, -0.005);
        strap.rotation.z = sx < 0 ? 0.14 : -0.14;
        addMesh(strap, upperBodyPivot);
    });

    // Glowing Circular Chest Arc-Reactor / Telemetry Core
    const coreHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.118, 0.05, 16), darkMat);
    coreHousing.rotation.x = Math.PI * 0.5;
    coreHousing.position.set(0, 0.34, -0.18);
    addMesh(coreHousing, upperBodyPivot);

    const coreBezel = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 18), trimMat);
    coreBezel.position.set(0, 0.34, -0.205);
    addMesh(coreBezel, upperBodyPivot, false);

    const coreDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.02, 16), coreMat);
    coreDisc.rotation.x = Math.PI * 0.5;
    coreDisc.position.set(0, 0.34, -0.20);
    addMesh(coreDisc, upperBodyPivot, false);

    // Inner bright chest LED pip
    const coreCenterPip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.026, 12),
        ext.coreMat || new THREE.MeshBasicMaterial({ color: 0xf0f9ff })
    );
    coreCenterPip.rotation.x = Math.PI * 0.5;
    coreCenterPip.position.set(0, 0.34, -0.204);
    addMesh(coreCenterPip, upperBodyPivot, false);

    // Ribbed Neck Seal Collar (world y ~ 1.42)
    const neckSock = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.14, 14), fabricMat);
    neckSock.position.set(0, 0.56, 0);
    addMesh(neckSock, upperBodyPivot);

    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.044, 8, 20), trimMat);
    collarRing.rotation.x = Math.PI * 0.5;
    collarRing.position.set(0, 0.53, 0);
    addMesh(collarRing, upperBodyPivot);

    // Collar locking latches
    for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) * 0.5 + Math.PI * 0.25;
        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.05), darkMat);
        latch.position.set(Math.sin(ang) * 0.215, 0.535, Math.cos(ang) * 0.215);
        latch.rotation.y = ang;
        addMesh(latch, upperBodyPivot);
    }

    // ─── SCULPTED HEAD & MULTI-PIECE HELMET (crown = y 1.92) ───
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.56, 0); // world y = 1.44
    upperBodyPivot.add(headPivot);

    const helmCenterY = 0.23; // world y = 1.67; radius 0.25 -> crown at 1.92!
    const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.248, 20, 16), suitMat);
    helmetShell.scale.set(1.0, 0.99, 1.07);
    helmetShell.position.set(0, helmCenterY, 0.01);
    addMesh(helmetShell, headPivot, true);

    // Raised crown helmet spine ridge
    const crownRidge = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.36), darkMat);
    crownRidge.position.set(0, helmCenterY + 0.228, 0.03);
    crownRidge.rotation.x = 0.14;
    addMesh(crownRidge, headPivot);

    // Lower jaw / chin guard armor wrapping beneath visor
    const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.125, 0.20), darkMat);
    chinGuard.position.set(0, helmCenterY - 0.16, -0.115);
    chinGuard.rotation.x = -0.18;
    addMesh(chinGuard, headPivot);

    const chinTrim = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.032, 0.05), trimMat);
    chinTrim.position.set(0, helmCenterY - 0.17, -0.215);
    addMesh(chinTrim, headPivot);

    // Subtle micro-breather vent slits on chin
    [-0.06, 0, 0.06].forEach((vx) => {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.02), coreMat);
        vent.position.set(vx, helmCenterY - 0.128, -0.212);
        addMesh(vent, headPivot, false);
    });

    // Recessed beveled visor frame ring (hugs exact dome seam at angle 0.96 rad)
    const visorBezel = new THREE.Mesh(new THREE.TorusGeometry(0.194, 0.021, 8, 22), darkMat);
    visorBezel.position.set(0, helmCenterY + 0.005, -0.162);
    addMesh(visorBezel, headPivot);

    // Curved reflective tinted visor dome (faces -Z)
    const visorMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.228, 20, 14, 0, Math.PI * 2, 0, 0.96),
        visorMat
    );
    visorMesh.rotation.x = -Math.PI * 0.5;
    visorMesh.position.set(0, helmCenterY + 0.005, -0.042);
    headPivot.add(visorMesh);

    // Inner emissive curved visor face overlay (rendered via crisp 512x256 canvas)
    let faceCanvas = null;
    let faceTex = null;
    let faceMat = null;
    let faceMesh = null;
    if (!isGhost) {
        faceCanvas = document.createElement('canvas');
        faceCanvas.width = 512;
        faceCanvas.height = 256;
        faceTex = new THREE.CanvasTexture(faceCanvas);
        faceTex.colorSpace = THREE.SRGBColorSpace;
        faceMat = new THREE.MeshBasicMaterial({
            map: faceTex,
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            side: THREE.FrontSide,
        });
        faceMesh = new THREE.Mesh(createCurvedFaceGeometry(0.240, 0.185, 1.32), faceMat);
        faceMesh.position.set(0, helmCenterY + 0.01, -0.045);
        headPivot.add(faceMesh);
        drawVisorFaceCanvas(faceCanvas, faceTex, custom.faceStyle);
    }

    // Side Ear Comms Pods
    [-0.25, 0.25].forEach((ex) => {
        const podBase = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.06, 12), darkMat);
        podBase.rotation.z = Math.PI * 0.5;
        podBase.position.set(ex, helmCenterY, 0.015);
        addMesh(podBase, headPivot);

        const podRing = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.075, 12), trimMat);
        podRing.rotation.z = Math.PI * 0.5;
        podRing.position.set(ex + Math.sign(ex) * 0.012, helmCenterY, 0.015);
        addMesh(podRing, headPivot);
    });

    // Flexible Micro-Antenna + Glowing Beacon Tip (right side ear comms)
    const antennaGroup = new THREE.Group();
    antennaGroup.position.set(0.275, helmCenterY + 0.055, 0.05);
    antennaGroup.rotation.x = -0.18;
    antennaGroup.rotation.z = -0.08;
    headPivot.add(antennaGroup);
    const antWhip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.24, 6), darkMat);
    antWhip.position.y = 0.12;
    addMesh(antWhip, antennaGroup, false);
    const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), beaconMat);
    antennaTip.position.y = 0.245;
    addMesh(antennaTip, antennaGroup, false);

    // ─── ARTICULATED ARMS (Shoulders -> Elbows -> Forearm Gauntlets -> Gloves) ───
    const buildArm = (side) => {
        const armPivot = new THREE.Group();
        armPivot.position.set(side * 0.345, 0.425, 0); // world y = 1.305

        // Dark ribbed shoulder joint sphere
        const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8), fabricMat);
        addMesh(shoulderJoint, armPivot);

        // Sculpted curved shoulder pauldron
        const pauldron = new THREE.Mesh(
            new THREE.SphereGeometry(0.145, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
            suitMat
        );
        pauldron.position.set(side * 0.032, 0.01, 0);
        pauldron.rotation.z = -side * 0.52;
        addMesh(pauldron, armPivot, true);

        const pauldronTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.036, 0.20), trimMat);
        pauldronTrim.position.set(side * 0.068, 0.045, 0);
        pauldronTrim.rotation.z = -side * 0.52;
        addMesh(pauldronTrim, armPivot);

        // Upper arm bicep sleeve + cuff
        const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.22, 10), fabricMat);
        bicep.position.set(side * 0.012, -0.13, 0);
        addMesh(bicep, armPivot);

        const bicepArmor = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.078, 0.12, 10), suitMat);
        bicepArmor.position.set(side * 0.012, -0.11, 0);
        addMesh(bicepArmor, armPivot, true);

        // Articulated Elbow Pivot
        const elbowPivot = new THREE.Group();
        elbowPivot.position.set(side * 0.012, -0.25, 0);
        armPivot.add(elbowPivot);

        const elbowDrum = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), fabricMat);
        addMesh(elbowDrum, elbowPivot);

        const elbowCap = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.08, 0.06), darkMat);
        elbowCap.position.set(side * 0.02, 0, 0.055);
        addMesh(elbowCap, elbowPivot);

        // Forearm gauntlet + outer vambrace
        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.070, 0.060, 0.23, 10), suitMat);
        forearm.position.set(0, -0.12, 0);
        addMesh(forearm, elbowPivot, true);

        const vambrace = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.19, 0.11), darkMat);
        vambrace.position.set(side * 0.058, -0.12, 0);
        addMesh(vambrace, elbowPivot);

        const cuffRing = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.070, 0.04, 10), trimMat);
        cuffRing.position.set(0, -0.215, 0);
        addMesh(cuffRing, elbowPivot);

        // Glowing wrist telemetry display on left forearm (comms pip on right)
        if (side < 0) {
            const wristHud = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.085, 0.062), coreMat);
            wristHud.position.set(-0.084, -0.125, -0.005);
            addMesh(wristHud, elbowPivot, false);
        } else {
            const wristPip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.055, 0.032), trimMat);
            wristPip.position.set(0.084, -0.135, -0.01);
            addMesh(wristPip, elbowPivot, false);
        }

        // Armored Glove / Hand
        const hand = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.11, 0.11), darkMat);
        hand.position.set(0, -0.295, -0.008);
        addMesh(hand, elbowPivot, true);

        const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.045, 0.042), trimMat);
        knuckle.position.set(0, -0.29, -0.056);
        addMesh(knuckle, elbowPivot);

        const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.055, 0.042), darkMat);
        thumb.position.set(-side * 0.048, -0.275, -0.045);
        addMesh(thumb, elbowPivot);

        // Slight natural relaxed out-cant (left=-X swings outward with -Z, right=+X with +Z; elbow bends forward with +X)
        armPivot.rotation.z = side * 0.09;
        elbowPivot.rotation.x = 0.22;

        upperBodyPivot.add(armPivot);
        return { armPivot, elbowPivot };
    };
    const leftArmRig = buildArm(-1);
    const rightArmRig = buildArm(1);

    // ─── ARTICULATED LEGS (Hips -> Knees -> Shin Greaves -> Mag-Boots touching y = 0) ───
    const buildLeg = (side) => {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 0.16, 0.0, 0); // world y = 0.78

        const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), fabricMat);
        addMesh(hipJoint, legPivot);

        // Thigh undersuit + outer thigh armor shell
        const thighCore = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.082, 0.34, 10), fabricMat);
        thighCore.position.set(0, -0.18, 0);
        addMesh(thighCore, legPivot);

        const thighPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.090, 0.24, 10), suitMat);
        thighPlate.position.set(0, -0.16, -0.008);
        addMesh(thighPlate, legPivot, true);

        const thighStripe = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.19, 0.08), trimMat);
        thighStripe.position.set(side * 0.096, -0.17, 0);
        addMesh(thighStripe, legPivot);

        // Articulated Knee Pivot (world y = 0.41)
        const kneePivot = new THREE.Group();
        kneePivot.position.set(0, -0.37, 0);
        legPivot.add(kneePivot);

        const kneeDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 10), fabricMat);
        kneeDrum.rotation.z = Math.PI * 0.5;
        addMesh(kneeDrum, kneePivot);

        const kneeCap = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.12, 0.115), darkMat);
        kneeCap.position.set(0, 0.0, -0.055);
        kneeCap.rotation.x = 0.12;
        addMesh(kneeCap, kneePivot);

        const kneeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.032, 0.03), trimMat);
        kneeTrim.position.set(0, 0.015, -0.11);
        addMesh(kneeTrim, kneePivot, false);

        // Sculpted Shin Greave & Calf Actuator
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.074, 0.26, 10), suitMat);
        shin.position.set(0, -0.145, 0);
        addMesh(shin, kneePivot, true);

        const frontGreave = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.22, 0.07), darkMat);
        frontGreave.position.set(0, -0.145, -0.062);
        addMesh(frontGreave, kneePivot);

        const calfRidge = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.18, 0.075), darkMat);
        calfRidge.position.set(0, -0.135, 0.068);
        addMesh(calfRidge, kneePivot);

        // Magnetic Armored Boot (sole bottom sits at local y = -0.41 -> world y = 0.00!)
        const ankleRing = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.092, 0.05, 10), trimMat);
        ankleRing.position.set(0, -0.27, 0);
        addMesh(ankleRing, kneePivot);

        const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.105, 0.28), suitMat);
        bootUpper.position.set(0, -0.335, -0.045);
        addMesh(bootUpper, kneePivot, true);

        const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.082, 0.11), darkMat);
        toeCap.position.set(0, -0.348, -0.17);
        addMesh(toeCap, kneePivot);

        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.044, 0.34), darkMat);
        sole.position.set(0, -0.388, -0.055);
        addMesh(sole, kneePivot);

        // Glowing Magnetic Boot Sole Strip
        const soleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.214, 0.018, 0.31), soleGlowMat);
        soleGlow.position.set(0, -0.394, -0.055);
        addMesh(soleGlow, kneePivot, false);

        pelvisGroup.add(legPivot);
        return { legPivot, kneePivot };
    };
    const leftLegRig = buildLeg(-1);
    const rightLegRig = buildLeg(1);

    // ─── LIFE-SUPPORT BACKPACK + HEAT-SINK FINS + DUAL GIMBALED THRUSTERS ───
    const backpackGroup = new THREE.Group();
    backpackGroup.position.set(0, 0.30, 0.235);
    upperBodyPivot.add(backpackGroup);

    const packChassis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.20), darkMat);
    addMesh(packChassis, backpackGroup, true);

    const packClamshell = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.08), suitMat);
    packClamshell.position.set(0, 0.03, 0.09);
    addMesh(packClamshell, backpackGroup, true);

    // Core pressurized canister + retaining rings
    const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.34, 12), trimMat);
    canister.position.set(0, 0.02, 0.13);
    addMesh(canister, backpackGroup);
    [-0.10, 0.14].forEach((ry) => {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.03, 12), darkMat);
        band.position.set(0, ry, 0.13);
        addMesh(band, backpackGroup);
    });

    // Vertical glowing fuel / telemetry status bar down canister spine
    const fuelBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.26, 0.032), coreMat);
    fuelBar.position.set(0, 0.02, 0.198);
    addMesh(fuelBar, backpackGroup, false);

    // Stacked side heat-sink radiator fins
    [-0.225, 0.225].forEach((hx) => {
        [-0.08, 0.02, 0.12].forEach((hy) => {
            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.026, 0.17), darkMat);
            fin.position.set(hx, hy, 0.01);
            addMesh(fin, backpackGroup);
        });
    });

    // Top handle / roll bar
    const rollBar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 12, Math.PI), trimMat);
    rollBar.position.set(0, 0.24, 0.04);
    addMesh(rollBar, backpackGroup);

    // Dual gimbaled thruster nozzles
    const buildNozzle = (nx) => {
        const nozPivot = new THREE.Group();
        nozPivot.position.set(nx, -0.255, 0.035);
        nozPivot.rotation.z = nx < 0 ? -0.10 : 0.10;
        nozPivot.rotation.x = 0.08;
        const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.092, 0.15, 12), darkMat);
        bell.position.y = -0.05;
        addMesh(bell, nozPivot);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.012, 6, 12), trimMat);
        rim.rotation.x = Math.PI * 0.5;
        rim.position.y = -0.12;
        addMesh(rim, nozPivot, false);
        backpackGroup.add(nozPivot);
        return nozPivot;
    };
    const leftNozzle = buildNozzle(-0.14);
    const rightNozzle = buildNozzle(0.14);

    // Layered translucent plasma exhaust cones (solid mode only)
    let flameMat = null;
    let coreFlameMat = null;
    let leftFlame = null;
    let rightFlame = null;
    let leftCoreFlame = null;
    let rightCoreFlame = null;
    let jetpackGlowRing = null;

    if (!isGhost) {
        flameMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            map: flameTex,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
        });
        coreFlameMat = new THREE.MeshBasicMaterial({
            color: 0xe0f2fe,
            map: flameTex,
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        const outerGeo = new THREE.ConeGeometry(0.105, 0.46, 12, 1, true);
        outerGeo.rotateX(Math.PI);
        outerGeo.translate(0, -0.23, 0);
        const innerGeo = new THREE.ConeGeometry(0.055, 0.30, 10, 1, true);
        innerGeo.rotateX(Math.PI);
        innerGeo.translate(0, -0.15, 0);

        leftFlame = new THREE.Mesh(outerGeo, flameMat);
        leftFlame.position.set(0, -0.11, 0);
        leftNozzle.add(leftFlame);

        rightFlame = new THREE.Mesh(outerGeo, flameMat);
        rightFlame.position.set(0, -0.11, 0);
        rightNozzle.add(rightFlame);

        leftCoreFlame = new THREE.Mesh(innerGeo, coreFlameMat);
        leftCoreFlame.position.set(0, -0.11, 0);
        leftNozzle.add(leftCoreFlame);

        rightCoreFlame = new THREE.Mesh(innerGeo, coreFlameMat);
        rightCoreFlame.position.set(0, -0.11, 0);
        rightNozzle.add(rightCoreFlame);

        jetpackGlowRing = new THREE.Mesh(
            new THREE.RingGeometry(0.09, 0.25, 18),
            new THREE.MeshBasicMaterial({
                color: 0x7dd3fc,
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            })
        );
        jetpackGlowRing.rotation.x = Math.PI * 0.5;
        jetpackGlowRing.position.set(0, -0.39, 0.04);
        backpackGroup.add(jetpackGlowRing);
    }

    // ─── DISTINCT CLASS SILHOUETTE GEAR (matching exact class stats & visual identity) ───
    const classMeshes = {};

    // 1. SPRINTER (#22d3ee cyan): Swept twin dorsal aero fins + forearm blades + angled brow crest
    const sprinterGrp = new THREE.Group();
    const sprinterFinGlows = [];
    const sprinterFinGeoR = createFinGeometry([[0, 0], [0.11, 0.06], [0.22, 0.52], [0.06, 0.44], [-0.04, 0.08]], 0.03);
    const sprinterFinGeoL = createFinGeometry([[0, 0], [0.04, 0.08], [-0.06, 0.44], [-0.22, 0.52], [-0.11, 0.06]], 0.03);
    [-1, 1].forEach((s) => {
        const finPivot = new THREE.Group();
        finPivot.position.set(s * 0.19, 0.14, 0.11);
        finPivot.rotation.set(0.24, s * 0.35, -s * 0.28);
        const finMesh = new THREE.Mesh(s < 0 ? sprinterFinGeoL : sprinterFinGeoR, darkMat);
        addMesh(finMesh, finPivot, true);

        const edgeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.42, 0.042), classGlowMat);
        edgeStrip.position.set(s * 0.125, 0.28, 0.0);
        edgeStrip.rotation.z = -s * 0.22;
        addMesh(edgeStrip, finPivot, false);
        sprinterFinGlows.push(edgeStrip);
        sprinterGrp.add(finPivot);
    });
    backpackGroup.add(sprinterGrp);

    // Forearm aero blades (attached to elbows so they animate with arms!)
    const sprinterBlades = [];
    const bladeGeoR = createFinGeometry([[0, 0], [0.045, 0.02], [0.015, 0.24], [-0.01, 0.18]], 0.016);
    const bladeGeoL = createFinGeometry([[0, 0], [0.01, 0.18], [-0.015, 0.24], [-0.045, 0.02]], 0.016);
    [[-1, leftArmRig.elbowPivot], [1, rightArmRig.elbowPivot]].forEach(([s, el]) => {
        const blade = new THREE.Mesh(s < 0 ? bladeGeoL : bladeGeoR, classAccentMat);
        blade.position.set(s * 0.078, -0.02, 0.03);
        blade.rotation.set(Math.PI, 0, s < 0 ? 0.12 : -0.12);
        addMesh(blade, el);
        sprinterBlades.push(blade);
    });

    // Angled aerodynamic visor brow crest
    const sprinterBrow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.12), classAccentMat);
    sprinterBrow.position.set(0, helmCenterY + 0.165, -0.18);
    sprinterBrow.rotation.x = -0.28;
    addMesh(sprinterBrow, headPivot);
    classMeshes.SPRINTER = [sprinterGrp, ...sprinterBlades, sprinterBrow];

    // 2. ACROBAT (#a855f7 violet): Articulated split wing-vanes + twin hip halo rings + twin micro-crests
    const acrobatWingGrp = new THREE.Group();
    const upperWingGeoR = createFinGeometry([[0, 0], [0.46, 0.18], [0.54, 0.04], [0.16, -0.08]], 0.024);
    const upperWingGeoL = createFinGeometry([[0, 0], [-0.16, -0.08], [-0.54, 0.04], [-0.46, 0.18]], 0.024);
    const lowerWingGeoR = createFinGeometry([[0, 0], [0.34, -0.02], [0.38, -0.14], [0.10, -0.12]], 0.02);
    const lowerWingGeoL = createFinGeometry([[0, 0], [-0.10, -0.12], [-0.38, -0.14], [-0.34, -0.02]], 0.02);
    const acrobatWings = {};
    [-1, 1].forEach((s) => {
        const uPivot = new THREE.Group();
        uPivot.position.set(s * 0.20, 0.14, 0.08);
        const uFrame = new THREE.Mesh(s < 0 ? upperWingGeoL : upperWingGeoR, darkMat);
        addMesh(uFrame, uPivot, true);
        const uEdge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.028, 0.034), classGlowMat);
        uEdge.position.set(s * 0.24, 0.08, 0);
        uEdge.rotation.z = s * 0.36;
        addMesh(uEdge, uPivot, false);
        acrobatWingGrp.add(uPivot);

        const lPivot = new THREE.Group();
        lPivot.position.set(s * 0.18, 0.02, 0.08);
        const lFrame = new THREE.Mesh(s < 0 ? lowerWingGeoL : lowerWingGeoR, darkMat);
        addMesh(lFrame, lPivot);
        const lEdge = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.024, 0.032), classGlowMat);
        lEdge.position.set(s * 0.17, -0.02, 0);
        lEdge.rotation.z = -s * 0.08;
        addMesh(lEdge, lPivot, false);
        acrobatWingGrp.add(lPivot);

        if (s < 0) {
            acrobatWings.leftUpper = uPivot;
            acrobatWings.leftLower = lPivot;
        } else {
            acrobatWings.rightUpper = uPivot;
            acrobatWings.rightLower = lPivot;
        }
    });
    backpackGroup.add(acrobatWingGrp);

    // Double glowing flexible hip rings
    const acrobatHipRings = new THREE.Group();
    [-1, 1].forEach((s) => {
        const hipRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 6, 18, Math.PI * 1.15), classGlowMat);
        hipRing.position.set(s * 0.26, 0.03, 0.02);
        hipRing.rotation.set(0.35, s * 0.55, s < 0 ? 1.1 : -1.1);
        addMesh(hipRing, acrobatHipRings, false);
    });
    pelvisGroup.add(acrobatHipRings);

    // Agile twin micro helmet fins
    const acrobatHelmFins = new THREE.Group();
    [-0.10, 0.10].forEach((fx) => {
        const earFin = new THREE.Mesh(createFinGeometry([[0, 0], [0.02, 0.13], [0.06, 0.15], [0.05, 0]], 0.016), classAccentMat);
        earFin.position.set(fx, helmCenterY + 0.19, 0.04);
        earFin.rotation.set(-0.35, Math.PI * 0.5, fx < 0 ? 0.18 : -0.18);
        addMesh(earFin, acrobatHelmFins);
    });
    headPivot.add(acrobatHelmFins);
    classMeshes.ACROBAT = [acrobatWingGrp, acrobatHipRings, acrobatHelmFins];

    // 3. TITAN (#f59e0b amber): Massive angular pauldrons + chest shield plate + mohawk crest + hip shield emitters
    const titanPauldrons = [];
    [[-1, leftArmRig.armPivot], [1, rightArmRig.armPivot]].forEach(([s, arm]) => {
        const heavyGrp = new THREE.Group();
        heavyGrp.position.set(s * 0.085, 0.065, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.30), darkMat);
        cap.rotation.z = -s * 0.22;
        addMesh(cap, heavyGrp, true);
        const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.048, 0.32), classAccentMat);
        shieldRim.position.set(s * 0.02, 0.082, 0);
        shieldRim.rotation.z = -s * 0.22;
        addMesh(shieldRim, heavyGrp);
        const sideBumper = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.24), trimMat);
        sideBumper.position.set(s * 0.125, -0.02, 0);
        addMesh(sideBumper, heavyGrp);
        arm.add(heavyGrp);
        titanPauldrons.push(heavyGrp);
    });

    // Heavy reinforced chest shield plate
    const titanChest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.07), darkMat);
    titanChest.position.set(0, 0.45, -0.168);
    addMesh(titanChest, upperBodyPivot, true);
    const titanChestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.036, 0.082), classAccentMat);
    titanChestTrim.position.set(0, 0.465, -0.17);
    addMesh(titanChestTrim, upperBodyPivot, false);

    // Armored dorsal helmet mohawk crest
    const titanCrestGrp = new THREE.Group();
    const mohawk = new THREE.Mesh(
        createFinGeometry([[-0.18, 0], [0.16, 0], [0.22, 0.13], [-0.10, 0.15]], 0.085),
        darkMat
    );
    mohawk.rotation.y = Math.PI * 0.5;
    mohawk.position.set(0, helmCenterY + 0.19, 0.01);
    addMesh(mohawk, titanCrestGrp, true);
    const mohawkStrip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.04, 0.32), classAccentMat);
    mohawkStrip.position.set(0, helmCenterY + 0.31, 0.01);
    addMesh(mohawkStrip, titanCrestGrp, false);
    headPivot.add(titanCrestGrp);

    // Twin hip shield-emitter pylons with pulsing amber emitter cores
    const titanHipGrp = new THREE.Group();
    const titanEmitters = [];
    [-1, 1].forEach((s) => {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.18), darkMat);
        pylon.position.set(s * 0.295, 0.04, 0.0);
        pylon.rotation.z = s * 0.16;
        addMesh(pylon, titanHipGrp);
        const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.125, 10), classGlowMat);
        emitter.rotation.z = Math.PI * 0.5;
        emitter.position.set(s * 0.30, 0.08, 0.0);
        addMesh(emitter, titanHipGrp, false);
        titanEmitters.push(emitter);
    });
    pelvisGroup.add(titanHipGrp);

    // Heavy braced shin ankle armor guards
    const titanBoots = [];
    [leftLegRig.kneePivot, rightLegRig.kneePivot].forEach((kp) => {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.20), darkMat);
        brace.position.set(0, -0.25, -0.02);
        addMesh(brace, kp);
        const braceStrip = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.03, 0.16), classAccentMat);
        braceStrip.position.set(0, -0.21, -0.02);
        addMesh(braceStrip, kp, false);
        titanBoots.push(brace, braceStrip);
    });

    classMeshes.TITAN = [...titanPauldrons, titanChest, titanChestTrim, titanCrestGrp, titanHipGrp, ...titanBoots];

    // ─── POWER-UP & STATUS VISUAL ARMOR (solid mode only) ───
    let shieldGroup = null;
    let shieldMesh = null;
    let shieldMat = null;
    let aeroGroup = null;
    let magnetGroup = null;
    let slowRing = null;
    let respawnRing = null;
    let guideArrow = null;
    let guideMat = null;

    if (!isGhost) {
        // 1. Geodesic Fresnel hex-rimmed Shield Orb
        shieldGroup = new THREE.Group();
        shieldGroup.position.set(0, 0.98, 0);
        shieldGroup.visible = false;
        shieldMat = createShieldShaderMaterial(0x38bdf8);
        shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.12, 2), shieldMat);
        shieldGroup.add(shieldMesh);
        const shieldRim = new THREE.Mesh(
            new THREE.IcosahedronGeometry(1.14, 1),
            new THREE.MeshBasicMaterial({
                color: 0x7dd3fc,
                wireframe: true,
                transparent: true,
                opacity: 0.16,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            })
        );
        shieldGroup.add(shieldRim);
        root.add(shieldGroup);

        // 2. Aero Boost emerald propulsion slipstream rings
        aeroGroup = new THREE.Group();
        aeroGroup.visible = false;
        const aeroMat = new THREE.MeshBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
        });
        [0.45, 0.95, 1.45].forEach((ry, idx) => {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68 - idx * 0.06, 0.018, 6, 28), aeroMat);
            ring.rotation.x = Math.PI * 0.5;
            ring.position.y = ry;
            aeroGroup.add(ring);
        });
        root.add(aeroGroup);

        // 3. Coin Magnet golden-amber orbiting electromagnetic halo
        magnetGroup = new THREE.Group();
        magnetGroup.position.set(0, 1.02, 0);
        magnetGroup.visible = false;
        const magRingMat = new THREE.MeshBasicMaterial({
            color: 0xfacc15,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        const magRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.022, 8, 32), magRingMat);
        magRing.rotation.x = Math.PI * 0.5 + 0.34;
        magnetGroup.add(magRing);
        [0, Math.PI].forEach((ang) => {
            const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
            node.position.set(Math.cos(ang) * 0.88, Math.sin(ang) * 0.88, 0);
            magRing.add(node);
        });
        root.add(magnetGroup);

        // 4. SLOW Zone indigo dampening tether ring
        slowRing = new THREE.Mesh(
            new THREE.RingGeometry(0.56, 0.76, 24),
            new THREE.MeshBasicMaterial({
                color: 0x818cf8,
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.55,
                depthWrite: false,
            })
        );
        slowRing.rotation.x = Math.PI * 0.5;
        slowRing.position.set(0, 0.22, 0);
        slowRing.visible = false;
        root.add(slowRing);

        // 5. Orbital hologram respawn materialization scan ring
        respawnRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.72, 0.036, 8, 28),
            new THREE.MeshBasicMaterial({
                color: 0x38bdf8,
                transparent: true,
                opacity: 0,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            })
        );
        respawnRing.rotation.x = Math.PI * 0.5;
        respawnRing.visible = false;
        root.add(respawnRing);

        // Subtle forward directional chevron at feet so facing heading stays obvious
        const guideGeo = new THREE.ConeGeometry(0.14, 0.32, 4);
        guideGeo.rotateX(-Math.PI * 0.5);
        guideMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.82,
        });
        guideArrow = new THREE.Mesh(guideGeo, guideMat);
        guideArrow.position.set(0, 0.07, -0.74);
        root.add(guideArrow);
    }

    const syncArchetype = (nextId) => {
        const activeId = CHARACTER_ARCHETYPES[nextId] ? nextId : 'SPRINTER';
        for (const [k, objs] of Object.entries(classMeshes)) {
            const vis = k === activeId;
            for (let i = 0; i < objs.length; i++) objs[i].visible = vis;
        }
        const accentHex = CLASS_ACCENTS[activeId] || 0x22d3ee;
        if (!ext.classAccentMat) {
            if (classAccentMat.color) classAccentMat.color.setHex(accentHex);
            if (classAccentMat.emissive) classAccentMat.emissive.setHex(accentHex);
            if (classGlowMat.color) classGlowMat.color.setHex(accentHex);
            if (beaconMat.color) beaconMat.color.setHex(accentHex);
        }
    };

    const drawVisorFace = (styleId) => {
        if (faceCanvas && faceTex) {
            drawVisorFaceCanvas(faceCanvas, faceTex, styleId);
        }
    };

    const applyCustomization = (cfg = {}) => {
        if (cfg.suitColor && !ext.suitMat && suitMat.color) {
            suitMat.color.set(cfg.suitColor);
        }
        if (cfg.trimColor && !ext.trimMat && trimMat.color) {
            trimMat.color.set(cfg.trimColor);
            if (trimMat.emissive) trimMat.emissive.set(cfg.trimColor);
            if (!ext.coreMat && soleGlowMat.color) soleGlowMat.color.set(cfg.trimColor);
        }
        if (cfg.visorFinish && !ext.visorMat && visorMat.color) {
            const vp = VISOR_FINISHES[cfg.visorFinish] || VISOR_FINISHES.CYAN_CHROME;
            visorMat.color.setHex(vp.color);
            if (visorMat.emissive) visorMat.emissive.setHex(vp.emissive);
            visorMat.emissiveIntensity = vp.emissiveIntensity;
            visorMat.metalness = vp.metalness;
            visorMat.roughness = vp.roughness;
        }
        if (cfg.characterId) syncArchetype(cfg.characterId);
        if (cfg.faceStyle) drawVisorFace(cfg.faceStyle);
    };

    const setMaterialLib = (materialLib) => {
        if (!materialLib?.textures) return;
        if (!ext.suitMat && suitMat.isMeshStandardMaterial) {
            if (materialLib.textures.hullRoughness) {
                suitMat.roughnessMap = materialLib.textures.hullRoughness;
            }
            if (materialLib.textures.hullBump) {
                suitMat.bumpMap = materialLib.textures.hullBump;
                suitMat.bumpScale = 0.01;
            }
            suitMat.needsUpdate = true;
        }
    };

    syncArchetype(cid);
    if (opts.materialLib) setMaterialLib(opts.materialLib);

    // Batch direct static meshes inside each articulated bone pivot to cut draw calls (~172 -> ~55)
    // while keeping every joint, class swap, armor overlay, and animation 100% identical.
    {
        const excludeObjs = new Set([
            visorMesh, faceMesh, leftFlame, rightFlame, leftCoreFlame, rightCoreFlame,
            jetpackGlowRing, antennaTip, shieldGroup, aeroGroup, magnetGroup, slowRing,
            respawnRing, guideArrow, ...sprinterFinGlows, ...titanEmitters,
        ].filter(Boolean));
        for (const arr of Object.values(classMeshes)) {
            for (const o of arr) excludeObjs.add(o);
        }
        const bonePivots = [
            pelvisGroup, upperBodyPivot, headPivot, backpackGroup,
            leftArmRig.armPivot, rightArmRig.armPivot,
            leftArmRig.elbowPivot, rightArmRig.elbowPivot,
            leftLegRig.legPivot, rightLegRig.legPivot,
            leftLegRig.kneePivot, rightLegRig.kneePivot,
        ];
        const vp = new THREE.Vector3();
        const vn = new THREE.Vector3();
        const nm = new THREE.Matrix3();
        const disposedGeos = new Set();

        for (const pivot of bonePivots) {
            if (!pivot) continue;
            const buckets = new Map();
            for (const ch of pivot.children) {
                if (!ch.isMesh || excludeObjs.has(ch) || !ch.material || Array.isArray(ch.material)) continue;
                const g = ch.geometry;
                if (!g?.attributes?.position || !g?.attributes?.normal) continue;
                const k = `${ch.material.uuid}_${ch.castShadow ? 1 : 0}_${ch.receiveShadow ? 1 : 0}`;
                if (!buckets.has(k)) buckets.set(k, { mat: ch.material, cast: ch.castShadow, recv: ch.receiveShadow, list: [] });
                buckets.get(k).list.push(ch);
            }
            const toRemove = [];
            for (const b of buckets.values()) {
                if (b.list.length < 2) continue;
                let total = 0;
                for (const m of b.list) total += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count;
                const pos = new Float32Array(total * 3);
                const nor = new Float32Array(total * 3);
                const uvs = new Float32Array(total * 2);
                let off = 0;
                for (const m of b.list) {
                    m.updateMatrix();
                    nm.getNormalMatrix(m.matrix);
                    const g = m.geometry;
                    const pA = g.attributes.position;
                    const nA = g.attributes.normal;
                    const uA = g.attributes.uv;
                    const idx = g.index;
                    const count = idx ? idx.count : pA.count;
                    for (let i = 0; i < count; i++) {
                        const vi = idx ? idx.getX(i) : i;
                        vp.fromBufferAttribute(pA, vi).applyMatrix4(m.matrix);
                        vn.fromBufferAttribute(nA, vi).applyMatrix3(nm).normalize();
                        const o3 = (off + i) * 3;
                        pos[o3] = vp.x; pos[o3 + 1] = vp.y; pos[o3 + 2] = vp.z;
                        nor[o3] = vn.x; nor[o3 + 1] = vn.y; nor[o3 + 2] = vn.z;
                        if (uA) {
                            const o2 = (off + i) * 2;
                            uvs[o2] = uA.getX(vi); uvs[o2 + 1] = uA.getY(vi);
                        }
                    }
                    off += count;
                    toRemove.push(m);
                }
                const mg = new THREE.BufferGeometry();
                mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
                mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
                mg.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
                const mm = new THREE.Mesh(mg, b.mat);
                mm.castShadow = b.cast;
                mm.receiveShadow = b.recv;
                pivot.add(mm);
            }
            for (const m of toRemove) {
                disposedGeos.add(m.geometry);
                pivot.remove(m);
            }
        }
        // Only dispose geometries no longer referenced by any live mesh
        const stillUsed = new Set();
        root.traverse((o) => { if (o.geometry) stillUsed.add(o.geometry); });
        disposedGeos.forEach((g) => { if (!stillUsed.has(g)) g.dispose(); });
    }

    const dispose = () => {
        const geos = new Set();
        const mats = new Set();
        root.traverse((obj) => {
            if (obj.geometry) geos.add(obj.geometry);
            if (obj.material) {
                if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
                else mats.add(obj.material);
            }
        });
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => {
            if (ext.suitMat === m || ext.trimMat === m || ext.darkMat === m || ext.visorMat === m || ext.coreMat === m || ext.classAccentMat === m) return;
            if (m.map && m.map !== flameTex) m.map.dispose();
            m.dispose();
        });
    };

    return {
        root,
        pelvisGroup,
        upperBodyPivot,
        headPivot,
        leftArm: leftArmRig.armPivot,
        rightArm: rightArmRig.armPivot,
        leftElbow: leftArmRig.elbowPivot,
        rightElbow: rightArmRig.elbowPivot,
        leftLeg: leftLegRig.legPivot,
        rightLeg: rightLegRig.legPivot,
        leftKnee: leftLegRig.kneePivot,
        rightKnee: rightLegRig.kneePivot,
        backpackGroup,
        leftNozzle,
        rightNozzle,
        leftFlame,
        rightFlame,
        leftCoreFlame,
        rightCoreFlame,
        jetpackGlowRing,
        acrobatWings,
        sprinterFinGlows,
        titanEmitters,
        antennaTip,
        classMeshes,
        visorMesh,
        faceMesh,
        faceCanvas,
        faceTex,
        faceMat,
        shieldGroup,
        shieldMesh,
        shieldMat,
        aeroGroup,
        magnetGroup,
        slowRing,
        respawnRing,
        guideArrow,
        materials: {
            suitMat,
            trimMat,
            darkMat,
            fabricMat,
            visorMat,
            coreMat,
            classAccentMat,
            classGlowMat,
            soleGlowMat,
            beaconMat,
            flameMat,
            coreFlameMat,
            guideMat,
        },
        syncArchetype,
        drawVisorFace,
        applyCustomization,
        setMaterialLibrary: setMaterialLib,
        dispose,
    };
}

/**
 * Third-person 6-directional gravity player controller with customizable explorer archetypes,
 * articulated sci-fi astronaut rig, power-up VFX armor, 9-state procedural animation,
 * capsule-vs-OBB collision, coyote time, jump buffering, and platform carry.
 */
export class PlayerController {
    constructor(scene, callbacks = {}) {
        this.scene = scene;
        this.callbacks = callbacks;

        this.gravity = new GravityController({
            initialDirection: 'DOWN',
            strength: 25.0,
            alignSpeed: 10.0,
        });

        // Capsule geometry parameters (position = feet contact point)
        this.radius = 0.4;
        this.height = 1.92;
        this.halfHeight = this.height * 0.5;

        this.position = new THREE.Vector3(0, 2, 0);
        this.velocity = new THREE.Vector3();

        // Movement tuning (preserved 100%)
        this.walkSpeed = 7.4;
        this.sprintSpeed = 11.0;
        this.groundAccel = 60.0;
        this.groundFriction = 18.0;
        this.airAccel = 28.0;
        this.jumpSpeed = 11.6;

        // Reusable scratch math (zero per-tick heap allocations)
        this._up = new THREE.Vector3();
        this._gAcc = new THREE.Vector3();
        this._camFwd = new THREE.Vector3();
        this._camRight = new THREE.Vector3();
        this._wish = new THREE.Vector3();
        this._vUp = new THREE.Vector3();
        this._vTan = new THREE.Vector3();
        this._targetTan = new THREE.Vector3();
        this._diff = new THREE.Vector3();
        this._foot = new THREE.Vector3();
        this._head = new THREE.Vector3();
        this._offset = new THREE.Vector3();
        this._centerTmp = new THREE.Vector3();
        this._toTarget = new THREE.Vector3();
        this._localDir = new THREE.Vector3();
        this._nudgeVec = new THREE.Vector3();
        this._jetpackTmp = new THREE.Vector3();
        this._blobRayDir = new THREE.Vector3();
        this._blobHitPos = new THREE.Vector3();
        this._zAxis = new THREE.Vector3(0, 0, 1);
        this._invQ = new THREE.Quaternion();
        this._tmpColor = new THREE.Color();
        this._flashColorRed = new THREE.Color(0xef4444);
        this._flashColorCyan = new THREE.Color(0x38bdf8);
        this._flashColorAmber = new THREE.Color(0xf59e0b);

        // Grounding & jump feel
        this.isGrounded = false;
        this.wasGrounded = false;
        this.groundPlatform = null;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.jumpHeld = false;
        this.coyoteDuration = 0.15;
        this.jumpBufferDuration = 0.16;

        // Visual orientation & 9-state procedural animation scalars
        this.localYaw = 0;
        this.walkCycle = 0;
        this.landingSquash = 0;
        this.respawnAnim = 0;
        this.jumpBoostAnim = 0;
        this.previewMode = false;
        this._animClock = 0;
        this._gravityShiftPulse = 0;
        this._damageRecoil = 0;
        this._damageFlash = 0;
        this._damageKind = 'DAMAGE';
        this._shieldFlare = 0;
        this._victoryTimer = 0;
        this._victoryActive = false;
        this._wingFlare = 0;
        this._curCoreHex = 0x38bdf8;
        this._baseSuitColor = new THREE.Color('#e2e8f0');
        this._baseTrimColor = new THREE.Color('#38bdf8');
        this._baseEmissiveZero = new THREE.Color(0x000000);

        // Power-up & Archetype perk states
        this.hasShield = false;
        this.aeroTimer = 0;
        this.magnetTimer = 0;
        this.hazardInvulnTimer = 0;
        this.titanGuardCooldown = 0;

        // Customization defaults
        this.customization = {
            name: 'Aryan',
            characterId: 'SPRINTER',
            suitColor: '#e2e8f0',
            visorFinish: 'CYAN_CHROME',
            faceStyle: 'CLASSIC_BOT',
            trimColor: '#38bdf8',
        };

        this.group = new THREE.Group();
        this.visualRoot = new THREE.Group();
        this.group.add(this.visualRoot);
        this._buildCharacterMesh();
        this.scene.add(this.group);

        // Lightweight contact drop-shadow disc
        this._blobShadowMat = new THREE.MeshBasicMaterial({
            color: 0x020617,
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        this._blobShadow = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), this._blobShadowMat);
        this._blobShadow.visible = false;
        this.scene.add(this._blobShadow);
    }

    _buildCharacterMesh() {
        const rig = buildExplorerRig(this.customization, { mode: 'SOLID' });
        this.rig = rig;
        this.visualRoot.add(rig.root);

        // Preserve backwards-compatible properties
        this.suitMat = rig.materials.suitMat;
        this.trimMat = rig.materials.trimMat;
        this.darkMat = rig.materials.darkMat;
        this.visorMat = rig.materials.visorMat;
        this.coreMat = rig.materials.coreMat;
        this.guideMat = rig.materials.guideMat;
        this.flameMat = rig.materials.flameMat;
        this.coreFlameMat = rig.materials.coreFlameMat;

        this.leftArm = rig.leftArm;
        this.rightArm = rig.rightArm;
        this.leftLeg = rig.leftLeg;
        this.rightLeg = rig.rightLeg;
        this.leftFlame = rig.leftFlame;
        this.rightFlame = rig.rightFlame;
        this.leftCoreFlame = rig.leftCoreFlame;
        this.rightCoreFlame = rig.rightCoreFlame;
        this.jetpackGlowRing = rig.jetpackGlowRing;
        this.guideArrow = rig.guideArrow;
        this.classMeshes = rig.classMeshes;
        this.shieldMesh = rig.shieldGroup;
        this.faceCanvas = rig.faceCanvas;
        this.faceTex = rig.faceTex;
        this.faceMat = rig.faceMat;
        this.faceMesh = rig.faceMesh;

        this._baseSuitColor.set(this.customization.suitColor);
        this._baseTrimColor.set(this.customization.trimColor);
    }

    setMaterialLibrary(materialLib) {
        if (this.rig) this.rig.setMaterialLibrary(materialLib);
    }

    setPreviewMode(enabled) {
        this.previewMode = Boolean(enabled);
        if (this.guideArrow) this.guideArrow.visible = !this.previewMode;
    }

    getArchetype() {
        return CHARACTER_ARCHETYPES[this.customization?.characterId] || CHARACTER_ARCHETYPES.SPRINTER;
    }

    resetPowerUps() {
        this.hasShield = false;
        this.aeroTimer = 0;
        this.magnetTimer = 0;
        this.hazardInvulnTimer = 0;
        this.titanGuardCooldown = 0;
        if (this.shieldMesh) this.shieldMesh.visible = false;
        if (this.rig?.aeroGroup) this.rig.aeroGroup.visible = false;
        if (this.rig?.magnetGroup) this.rig.magnetGroup.visible = false;
        if (this.rig?.slowRing) this.rig.slowRing.visible = false;
    }

    applyPowerUp(type) {
        if (type === 'SHIELD') {
            this.hasShield = true;
            this._shieldFlare = 0.85;
        } else if (type === 'AERO') {
            this.aeroTimer = 8.0;
        } else if (type === 'MAGNET') {
            this.magnetTimer = 10.0;
        }
    }

    tryAbsorbHazardHit(reason = 'HAZARD IMPACT') {
        if (
            reason === 'OUT OF PLAYABLE SPACE'
            || reason.includes('DRIFTED')
            || reason.includes('LOST CONTACT')
        ) {
            return false;
        }
        if (this.hazardInvulnTimer > 0) return true;
        if (this.hasShield) {
            this.hasShield = false;
            this.hazardInvulnTimer = 1.4;
            this.applyBounce(9.2);
            this.triggerDamageAnim('SHIELD');
            return 'SHIELD';
        }
        const arch = this.getArchetype();
        if (arch.id === 'TITAN' && this.titanGuardCooldown <= 0) {
            this.titanGuardCooldown = arch.guardCooldown;
            this.hazardInvulnTimer = 1.25;
            this.applyBounce(8.0);
            this.triggerDamageAnim('TITAN_GUARD');
            return 'TITAN_GUARD';
        }
        return false;
    }

    triggerDamageAnim(kind = 'DAMAGE') {
        this._damageKind = kind;
        this._damageRecoil = kind === 'DAMAGE' ? 1.0 : 0.6;
        this._damageFlash = 1.0;
        if (kind === 'SHIELD' || kind === 'TITAN_GUARD') {
            this._shieldFlare = 1.0;
        }
    }

    triggerRespawnAnim() {
        this.respawnAnim = 1.0;
    }

    triggerVictoryAnim() {
        this._victoryActive = true;
        this._victoryTimer = 0;
    }

    stopVictoryAnim() {
        this._victoryActive = false;
        this._victoryTimer = 0;
    }

    applyCustomization(cfg = {}) {
        this.customization = {
            ...this.customization,
            ...cfg,
        };
        if (this.customization.suitColor) this._baseSuitColor.set(this.customization.suitColor);
        if (this.customization.trimColor) this._baseTrimColor.set(this.customization.trimColor);
        if (this.rig) {
            this.rig.applyCustomization(this.customization);
        }
    }

    faceTarget(targetPos, dt = null, turnRate = 10) {
        if (!targetPos) return;
        const up = this.gravity.getTargetUp(this._up);
        this.getTargetCenter(this._centerTmp);
        const toTarget = this._toTarget.copy(targetPos).sub(this._centerTmp);
        toTarget.addScaledVector(up, -toTarget.dot(up));
        if (toTarget.lengthSq() < 0.04) return;
        toTarget.normalize();

        this._invQ.copy(this.gravity.targetQuat).invert();
        const localDir = this._localDir.copy(toTarget).applyQuaternion(this._invQ);
        const targetLocalYaw = Math.atan2(-localDir.x, -localDir.z);

        if (dt === null) {
            this.localYaw = targetLocalYaw;
            return;
        }
        let delta = targetLocalYaw - this.localYaw;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        this.localYaw += delta * Math.min(1, turnRate * dt);
    }

    spawn(positionVec, directionId = 'DOWN', faceTargetPos = null) {
        this.position.copy(positionVec);
        this.velocity.set(0, 0, 0);
        this.gravity.reset(directionId);
        this.isGrounded = false;
        this.wasGrounded = false;
        this.groundPlatform = null;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.localYaw = 0;
        this._victoryActive = false;
        this._victoryTimer = 0;
        this._damageFlash = 0;
        this._damageRecoil = 0;
        this._gravityShiftPulse = 0;
        this.triggerRespawnAnim();
        this.resetPowerUps();

        if (faceTargetPos) {
            this.faceTarget(faceTargetPos, null);
        }

        const meta = this.gravity.getMetadata();
        this._curCoreHex = meta.color;
        if (this.coreMat) this.coreMat.color.setHex(meta.color);
        if (this.guideMat) this.guideMat.color.setHex(meta.color);
        this.syncVisuals(0);
    }

    setGravityDirection(directionId, flipAxis = null) {
        const oldUp = this.gravity.getTargetUp();
        const oldCenter = this.getCenter();

        const changed = this.gravity.setDirection(directionId, flipAxis);
        if (!changed) return false;

        const newUp = this.gravity.getTargetUp();
        this.position.copy(oldCenter).addScaledVector(newUp, -this.halfHeight);

        if (oldUp.dot(newUp) < 0.9) {
            this.isGrounded = false;
            this.groundPlatform = null;
            this.coyoteTimer = 0;
        }

        const meta = this.gravity.getMetadata();
        this._curCoreHex = meta.color;
        if (this.coreMat) this.coreMat.color.setHex(meta.color);
        if (this.guideMat) this.guideMat.color.setHex(meta.color);
        this._gravityShiftPulse = 1.0;
        return true;
    }

    applyBounce(bounceSpeed) {
        const up = this.gravity.getTargetUp();
        const verticalSpeed = this.velocity.dot(up);
        this.velocity.addScaledVector(up, bounceSpeed - verticalSpeed);
        this.isGrounded = false;
        this.groundPlatform = null;
        this.coyoteTimer = 0;
        this.landingSquash = -0.35;
    }

    applyKnockback(impulse) {
        this.velocity.copy(impulse);
        this.isGrounded = false;
        this.groundPlatform = null;
        this.coyoteTimer = 0;
    }

    queueJump() {
        this.jumpBufferTimer = this.jumpBufferDuration;
        this.jumpHeld = true;
    }

    releaseJump() {
        this.jumpHeld = false;
        const up = this.gravity.getTargetUp(this._up);
        const vUp = this.velocity.dot(up);
        if (vUp > 5.0) {
            this.velocity.addScaledVector(up, -(vUp - 5.0) * 0.46);
        }
    }

    getCenter(out = new THREE.Vector3()) {
        return out.copy(this.position).addScaledVector(this.gravity.getCurrentUp(this._up), this.halfHeight);
    }

    getTargetCenter(out = new THREE.Vector3()) {
        return out.copy(this.position).addScaledVector(this.gravity.getTargetUp(this._up), this.halfHeight);
    }

    stepPhysics(dt, input, cameraBasis, platforms, physicsCubes, guideTarget = null, activeZone = null) {
        this.gravity.update(dt);
        this.wasGrounded = this.isGrounded;

        if (this.isGrounded && this.groundPlatform && this.groundPlatform.isSolid()) {
            const gp = this.groundPlatform;
            this.position.add(gp.deltaPosition);
            if (Math.abs(gp.deltaQuaternion.w) < 0.999999) {
                this._offset.copy(this.position).sub(gp.position);
                this._offset.applyQuaternion(gp.deltaQuaternion);
                this.position.copy(gp.position).add(this._offset);
            }
        }

        const up = this.gravity.getTargetUp(this._up);
        const gAcc = this.gravity.getGravityAcceleration(this._gAcc);

        const camForward = this._camFwd.copy(cameraBasis.forward);
        const fwdDotUp = camForward.dot(up);
        camForward.addScaledVector(up, -fwdDotUp);
        if (camForward.lengthSq() < 1e-4) {
            if (cameraBasis.up) {
                camForward.copy(cameraBasis.up);
                camForward.addScaledVector(up, -camForward.dot(up));
                if (fwdDotUp > 0) camForward.negate();
            }
            if (camForward.lengthSq() < 1e-4) {
                camForward.set(0, 0, -1).applyQuaternion(this.gravity.targetQuat);
            }
        }
        camForward.normalize();

        const camRight = this._camRight;
        if (cameraBasis.right) {
            camRight.copy(cameraBasis.right).addScaledVector(up, -cameraBasis.right.dot(up));
        } else {
            camRight.set(0, 0, 0);
        }
        if (camRight.lengthSq() < 1e-4) {
            camRight.crossVectors(camForward, up);
        }
        camRight.normalize();

        const keyX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        const keyZ = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
        const moveX = Math.max(-1, Math.min(1, keyX + (input.analogX || 0)));
        const moveZ = Math.max(-1, Math.min(1, keyZ + (input.analogY || 0)));
        const wishDir = this._wish
            .set(0, 0, 0)
            .addScaledVector(camRight, moveX)
            .addScaledVector(camForward, moveZ);

        const inputMag = Math.min(1, wishDir.length());
        const hasMoveInput = inputMag > 0.05;
        if (hasMoveInput) {
            wishDir.divideScalar(wishDir.length());
        }

        if (this.aeroTimer > 0) this.aeroTimer = Math.max(0, this.aeroTimer - dt);
        if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
        if (this.hazardInvulnTimer > 0) this.hazardInvulnTimer = Math.max(0, this.hazardInvulnTimer - dt);
        if (this.titanGuardCooldown > 0) this.titanGuardCooldown = Math.max(0, this.titanGuardCooldown - dt);

        const arch = this.getArchetype();
        const aeroJumpMult = this.aeroTimer > 0 ? 1.22 : 1.0;
        const aeroAirMult = this.aeroTimer > 0 ? 1.35 : 1.0;

        const speedMult = (activeZone ? activeZone.speedMultiplier : 1.0) * arch.speedMult;
        const accelMult = activeZone && activeZone.type === 'FAST' ? 1.85 : 1.0;
        const maxSpeed = (input.sprint ? this.sprintSpeed : this.walkSpeed) * speedMult * (hasMoveInput ? Math.max(0.35, inputMag) : 1);

        const vUpScalar = this.velocity.dot(up);
        const vUp = this._vUp.copy(up).multiplyScalar(vUpScalar);
        const vTan = this._vTan.copy(this.velocity).sub(vUp);

        if (hasMoveInput) {
            const reversing = this.isGrounded && vTan.dot(wishDir) < -0.1;
            const baseAccel = this.isGrounded
                ? this.groundAccel * (reversing ? 1.65 : 1.0)
                : this.airAccel * arch.airMult * aeroAirMult;
            const accel = baseAccel * accelMult;
            this._targetTan.copy(wishDir).multiplyScalar(maxSpeed);
            this._diff.copy(this._targetTan).sub(vTan);
            const diffLen = this._diff.length();
            const step = accel * dt;
            if (diffLen <= step) {
                vTan.add(this._diff);
            } else if (diffLen > 1e-6) {
                vTan.addScaledVector(this._diff, step / diffLen);
            }
        } else if (this.isGrounded) {
            vTan.multiplyScalar(Math.exp(-this.groundFriction * dt));
            if (vTan.lengthSq() < 0.0025) vTan.set(0, 0, 0);
        } else {
            vTan.multiplyScalar(Math.exp(-1.5 * dt));
        }

        if (speedMult < 1.0 && vTan.lengthSq() > maxSpeed * maxSpeed) {
            const curLen = vTan.length();
            const newLen = THREE.MathUtils.lerp(curLen, maxSpeed, 1 - Math.exp(-10 * dt));
            vTan.multiplyScalar(newLen / curLen);
        }

        this.velocity.copy(vTan).add(vUp);
        let gravScale = 1.0;
        if (!this.isGrounded) {
            if (vUpScalar < -0.5) gravScale = 1.22;
            else if (this.jumpHeld && Math.abs(vUpScalar) < 2.2) gravScale = 0.86;
        }
        this.velocity.addScaledVector(gAcc, dt * gravScale);

        const fallSpeed = -this.velocity.dot(up);
        if (fallSpeed > 28) {
            this.velocity.addScaledVector(up, fallSpeed - 28);
        }

        if (this.isGrounded) {
            this.coyoteTimer = this.coyoteDuration + arch.coyoteBonus;
        } else {
            this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
        }

        if (this.jumpBufferTimer > 0) {
            this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
        }

        const executeJump = () => {
            const currentUpVel = this.velocity.dot(up);
            const effectiveJump = this.jumpSpeed * arch.jumpMult * aeroJumpMult;
            this.velocity.addScaledVector(up, effectiveJump - currentUpVel);
            this.isGrounded = false;
            this.groundPlatform = null;
            this.coyoteTimer = 0;
            this.jumpBufferTimer = 0;
            this.landingSquash = -0.26;
            if (this.callbacks.onJump) {
                this.callbacks.onJump(this.position, up);
            }
        };

        if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
            executeJump();
        }

        this.position.addScaledVector(this.velocity, dt);
        const preLandingSpeed = -this.velocity.dot(up);
        const groundDotThresh = this.wasGrounded ? 0.48 : 0.58;

        this.isGrounded = false;
        this.groundPlatform = null;

        for (let iter = 0; iter < 3; iter++) {
            this._foot.copy(this.position).addScaledVector(up, this.radius);
            this._head.copy(this.position).addScaledVector(up, this.height - this.radius);

            for (let i = 0; i < platforms.length; i++) {
                const plat = platforms[i];
                if (!plat.isSolid()) continue;
                const hit = intersectCapsuleOBB(this._foot, this._head, this.radius, plat.getOBB());
                if (hit) {
                    this.position.addScaledVector(hit.normal, hit.depth);
                    this._foot.addScaledVector(hit.normal, hit.depth);
                    this._head.addScaledVector(hit.normal, hit.depth);

                    const vn = this.velocity.dot(hit.normal);
                    if (vn < 0) {
                        this.velocity.addScaledVector(hit.normal, -vn);
                    }

                    if (hit.normal.dot(up) > groundDotThresh) {
                        this.isGrounded = true;
                        this.groundPlatform = plat;
                    }

                    if (iter === 0) {
                        plat.onPlayerContact(this, hit.normal);
                    }
                }
            }

            for (let i = 0; i < physicsCubes.length; i++) {
                const cube = physicsCubes[i];
                const hit = intersectCapsuleOBB(this._foot, this._head, this.radius, cube.getOBB());
                if (hit) {
                    this.position.addScaledVector(hit.normal, hit.depth * 0.7);
                    this._foot.addScaledVector(hit.normal, hit.depth * 0.7);
                    this._head.addScaledVector(hit.normal, hit.depth * 0.7);

                    this._nudgeVec.copy(hit.normal).multiplyScalar(-Math.max(2, this.velocity.length()));
                    cube.nudge(this._nudgeVec);
                    const vn = this.velocity.dot(hit.normal);
                    if (vn < 0) {
                        this.velocity.addScaledVector(hit.normal, -vn * 0.85);
                    }
                    if (hit.normal.dot(up) > groundDotThresh) {
                        this.isGrounded = true;
                    }
                }
            }
        }

        if (this.isGrounded && this.jumpBufferTimer > 0) {
            executeJump();
        }

        if (this.isGrounded && !this.wasGrounded && preLandingSpeed > 2.8) {
            this.landingSquash = Math.min(0.32, preLandingSpeed * 0.021);
            if (this.callbacks.onLand) {
                this.callbacks.onLand(this.position, up, preLandingSpeed);
            }
        }

        if (this._blobShadow) {
            this._blobRayDir.copy(up).negate();
            this._centerTmp.copy(this.position).addScaledVector(up, 0.35);
            let bestDist = 14.0;
            let found = false;
            for (let i = 0; i < platforms.length; i++) {
                const plat = platforms[i];
                if (!plat.isSolid()) continue;
                const d = raycastOBB(this._centerTmp, this._blobRayDir, bestDist, plat.getOBB());
                if (d !== null && d < bestDist) {
                    bestDist = d;
                    found = true;
                }
            }
            if (found) {
                const heightAbove = Math.max(0, bestDist - 0.35);
                this._blobHitPos.copy(this._centerTmp).addScaledVector(this._blobRayDir, bestDist).addScaledVector(up, 0.04);
                this._blobShadow.position.copy(this._blobHitPos);
                this._blobShadow.quaternion.setFromUnitVectors(this._zAxis, up);
                const t = Math.min(1, heightAbove / 12.0);
                this._blobShadow.scale.setScalar(1.0 + t * 0.55);
                this._blobShadowMat.opacity = (1 - t) * 0.44;
                this._blobShadow.visible = true;
            } else {
                this._blobShadow.visible = false;
            }
        }

        if (hasMoveInput) {
            this._invQ.copy(this.gravity.targetQuat).invert();
            this._localDir.copy(wishDir).applyQuaternion(this._invQ);
            const targetLocalYaw = Math.atan2(-this._localDir.x, -this._localDir.z);
            let delta = targetLocalYaw - this.localYaw;
            while (delta > Math.PI) delta -= Math.PI * 2;
            while (delta < -Math.PI) delta += Math.PI * 2;
            this.localYaw += delta * Math.min(1, 14 * dt);
        } else if (guideTarget) {
            this.faceTarget(guideTarget, dt, 9);
        }

        this.syncVisuals(dt, hasMoveInput, input.sprint, activeZone);
    }

    setFirstPersonMode(enabled) {
        this.visualRoot.visible = !enabled;
    }

    syncVisuals(dt, isMoving = false, isSprinting = false, activeZone = null) {
        const safeDt = Math.max(0, Math.min(dt || 0, 0.1));
        this._animClock += safeDt;

        // Align group to gravity quaternion
        this.group.position.copy(this.position);
        this.group.quaternion.copy(this.gravity.currentQuat);

        // Apply character local yaw inside gravity space
        this.visualRoot.rotation.set(0, this.localYaw, 0);

        // Landing squash & stretch recovery
        if (Math.abs(this.landingSquash) > 0.004) {
            this.landingSquash *= Math.exp(-12 * safeDt);
        } else {
            this.landingSquash = 0;
        }
        const sy = 1 - this.landingSquash * 0.72;
        const sxz = 1 + this.landingSquash * 0.34;
        this.visualRoot.scale.set(sxz, sy, sxz);

        // Decay event animation timers
        if (this.respawnAnim > 0) this.respawnAnim = Math.max(0, this.respawnAnim - safeDt / 0.65);
        if (this._gravityShiftPulse > 0) this._gravityShiftPulse = Math.max(0, this._gravityShiftPulse - safeDt * 2.1);
        if (this._damageFlash > 0) this._damageFlash = Math.max(0, this._damageFlash - safeDt * 2.6);
        if (this._damageRecoil > 0) this._damageRecoil = Math.max(0, this._damageRecoil - safeDt * 3.8);
        if (this._shieldFlare > 0) this._shieldFlare = Math.max(0, this._shieldFlare - safeDt * 2.2);
        if (this.jumpBoostAnim > 0) this.jumpBoostAnim = Math.max(0, this.jumpBoostAnim - safeDt * 1.9);
        if (this._victoryActive) this._victoryTimer += safeDt;

        // 8. Respawning orbital hologram scale/ring pulse (~0.65s)
        if (this.respawnAnim > 0) {
            const p = 1 - this.respawnAnim;
            const easeOut = 1 - Math.pow(1 - p, 3);
            this.group.scale.setScalar(0.55 + easeOut * 0.45);
            if (this.rig?.respawnRing) {
                this.rig.respawnRing.visible = true;
                this.rig.respawnRing.position.y = 0.06 + easeOut * 2.02;
                this.rig.respawnRing.material.opacity = Math.sin(p * Math.PI) * 0.92;
                const rs = 0.8 + Math.sin(p * Math.PI) * 0.38;
                this.rig.respawnRing.scale.set(rs, rs, 1);
            }
        } else {
            this.group.scale.setScalar(1);
            if (this.rig?.respawnRing) this.rig.respawnRing.visible = false;
        }

        const rig = this.rig;
        if (!rig) return;

        const cid = this.customization?.characterId || 'SPRINTER';
        const inFast = Boolean(activeZone && activeZone.type === 'FAST');
        const inSlow = Boolean(activeZone && activeZone.type === 'SLOW');
        const blend = safeDt > 0 ? Math.min(1, safeDt * 12) : 1;
        const t = this._animClock;

        // Pose targets for the 9-state procedural animation state machine
        // Right-hand rule (-Z forward, +Y up):
        //   hanging limb (0,-1,0): +X swings FORWARD (-Z), -X swings BACKWARD (+Z)
        //   torso/head (0,+1,0):   -X leans FORWARD (-Z),  +X leans BACKWARD (+Z)
        //   head nose (0,0,-1):    +X looks UP (+Y),       -X looks DOWN (-Y)
        //   left arm (-X side):    -Z raises OUTWARD,      right arm (+X side): +Z raises OUTWARD
        let pelvisY = 0.78;
        let pelvisPitch = 0;
        let torsoPitch = 0;
        let torsoTwist = 0;
        let torsoRoll = 0;
        let headYaw = 0;
        let headPitch = 0;
        let legLX = 0, legRX = 0, kneeL = 0, kneeR = 0;
        let armLX = 0, armRX = 0, armLZ = -0.09, armRZ = 0.09;
        let elbowL = 0.22, elbowR = 0.22;
        let wingTarget = 0.06;

        if (this._victoryActive) {
            // 9. Victory celebratory double arm raise & hero fist pump
            const v = this._victoryTimer;
            const pump = Math.sin(v * 6.5);
            pelvisY = 0.78 + Math.abs(Math.sin(v * 3.25)) * 0.045;
            torsoPitch = 0.09 + Math.sin(v * 3.25) * 0.03;
            torsoTwist = Math.sin(v * 3.25) * 0.14;
            headPitch = 0.18 + Math.sin(v * 3.25) * 0.05;
            armLX = 2.65 - Math.max(0, pump) * 0.35;
            armRX = 2.65 - Math.max(0, -pump) * 0.35;
            armLZ = -0.34;
            armRZ = 0.34;
            elbowL = 0.25 + Math.max(0, pump) * 0.42;
            elbowR = 0.25 + Math.max(0, -pump) * 0.42;
            legLX = 0.12;
            legRX = -0.10;
            kneeL = -0.14;
            kneeR = -0.10;
            wingTarget = 0.85 + Math.sin(v * 6.5) * 0.15;
        } else if (this._gravityShiftPulse > 0.35) {
            // 6. Gravity shifting mid-flip brace / tuck
            const brace = this._gravityShiftPulse;
            pelvisY = 0.78 + brace * 0.04;
            torsoPitch = -0.32 * brace;
            headPitch = -0.22 * brace;
            legLX = 0.58 * brace;
            legRX = 0.45 * brace;
            kneeL = -0.92 * brace;
            kneeR = -0.82 * brace;
            armLX = 0.88 * brace;
            armRX = 0.88 * brace;
            armLZ = -0.38;
            armRZ = 0.38;
            elbowL = 1.15 * brace;
            elbowR = 1.15 * brace;
            wingTarget = 0.95;
        } else if (!this.isGrounded && !this.previewMode) {
            // 4. Jumping / airborne pose (distinct per archetype!)
            const vUp = this.velocity.dot(this.gravity.getTargetUp(this._up));
            const rising = vUp > 0.5;
            if (cid === 'ACROBAT') {
                legLX = rising ? 0.72 : 0.38;
                legRX = rising ? -0.32 : 0.22;
                kneeL = rising ? -1.05 : -0.62;
                kneeR = rising ? -0.65 : -0.45;
                armLX = 1.22;
                armRX = 1.22;
                armLZ = -0.58;
                armRZ = 0.58;
                elbowL = 0.45;
                elbowR = 0.45;
                torsoPitch = rising ? -0.18 : -0.08;
                wingTarget = 1.0;
            } else if (cid === 'TITAN') {
                legLX = 0.34;
                legRX = -0.22;
                kneeL = -0.58;
                kneeR = -0.42;
                armLX = 0.65;
                armRX = 0.55;
                armLZ = -0.34;
                armRZ = 0.34;
                elbowL = 0.82;
                elbowR = 0.75;
                torsoPitch = -0.10;
                wingTarget = 0.55;
            } else {
                // SPRINTER agile knee-drive airborne pose
                legLX = rising ? 0.62 : 0.28;
                legRX = rising ? -0.46 : -0.28;
                kneeL = rising ? -0.88 : -0.52;
                kneeR = rising ? -0.34 : -0.42;
                armLX = -0.45;
                armRX = 0.85;
                armLZ = -0.22;
                armRZ = 0.22;
                elbowL = 0.65;
                elbowR = 0.75;
                torsoPitch = -0.20;
                wingTarget = 0.72;
            }
            headPitch = rising ? 0.10 : -0.14;
        } else if (this.isGrounded && isMoving) {
            // 2. Running / 3. Sprinting
            const sprinting = isSprinting || inFast;
            const rate = sprinting ? 15.5 : 10.8;
            this.walkCycle += safeDt * rate;
            const ph = this.walkCycle;
            const s = Math.sin(ph);
            const c = Math.cos(ph);

            const stride = sprinting ? 0.86 : 0.58;
            legLX = s * stride;
            legRX = -s * stride;
            kneeL = -Math.max(0.06, -c * (sprinting ? 1.05 : 0.65) + 0.18);
            kneeR = -Math.max(0.06, c * (sprinting ? 1.05 : 0.65) + 0.18);

            const armSwing = sprinting ? 0.92 : 0.62;
            armLX = -s * armSwing;
            armRX = s * armSwing;
            armLZ = -0.14;
            armRZ = 0.14;
            elbowL = sprinting ? 1.02 + Math.max(0, -s) * 0.24 : 0.45 + Math.max(0, -s) * 0.2;
            elbowR = sprinting ? 1.02 + Math.max(0, s) * 0.24 : 0.45 + Math.max(0, s) * 0.2;

            torsoPitch = sprinting ? -0.28 : -0.11;
            torsoTwist = -s * (sprinting ? 0.22 : 0.14);
            headPitch = -torsoPitch * 0.65;
            pelvisY = 0.78 + Math.abs(Math.sin(ph)) * (sprinting ? 0.068 : 0.044) - 0.015;
            pelvisPitch = sprinting ? -0.08 : -0.02;
            wingTarget = sprinting ? 0.42 : 0.18;
        } else {
            // 1. Idle breathing + weight shift + subtle head glance
            const breath = Math.sin(t * 2.3);
            const sway = Math.sin(t * 1.15);
            pelvisY = 0.78 + breath * 0.012;
            torsoPitch = -breath * 0.022;
            torsoRoll = sway * 0.028;
            headYaw = Math.sin(t * 0.8) * 0.16;
            headPitch = Math.sin(t * 1.4) * 0.045;
            armLX = -breath * 0.03;
            armRX = breath * 0.03;
            armLZ = -0.11 - breath * 0.015;
            armRZ = 0.11 + breath * 0.015;
            elbowL = 0.22;
            elbowR = 0.22;
            legLX = 0.02;
            legRX = -0.02;
            kneeL = -0.04;
            kneeR = -0.04;
            wingTarget = 0.08 + breath * 0.03;
        }

        // 5. Landing compression overlays smoothly on legs/pelvis/torso
        if (this.landingSquash > 0.01) {
            const sq = this.landingSquash;
            pelvisY -= sq * 0.24;
            torsoPitch -= sq * 0.36;
            kneeL -= sq * 0.85;
            kneeR -= sq * 0.85;
            legLX += sq * 0.42;
            legRX += sq * 0.42;
            armLZ -= sq * 0.35;
            armRZ += sq * 0.35;
        }

        // 7. Damage recoil stagger overlay (knocks upper body backward toward +Z)
        if (this._damageRecoil > 0.01) {
            const rec = this._damageRecoil;
            torsoPitch += rec * (this._damageKind === 'DAMAGE' ? 0.38 : 0.16);
            torsoTwist += Math.sin(rec * 18) * 0.12 * rec;
            armLZ -= rec * 0.35;
            armRZ += rec * 0.35;
            headPitch += rec * 0.20;
        }

        // Smoothly interpolate all articulated joints (zero heap allocations)
        rig.pelvisGroup.position.y = THREE.MathUtils.lerp(rig.pelvisGroup.position.y, pelvisY, blend);
        rig.pelvisGroup.rotation.x = THREE.MathUtils.lerp(rig.pelvisGroup.rotation.x, pelvisPitch, blend);
        rig.upperBodyPivot.rotation.x = THREE.MathUtils.lerp(rig.upperBodyPivot.rotation.x, torsoPitch, blend);
        rig.upperBodyPivot.rotation.y = THREE.MathUtils.lerp(rig.upperBodyPivot.rotation.y, torsoTwist, blend);
        rig.upperBodyPivot.rotation.z = THREE.MathUtils.lerp(rig.upperBodyPivot.rotation.z, torsoRoll, blend);
        rig.headPivot.rotation.y = THREE.MathUtils.lerp(rig.headPivot.rotation.y, headYaw, blend);
        rig.headPivot.rotation.x = THREE.MathUtils.lerp(rig.headPivot.rotation.x, headPitch, blend);

        rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, legLX, blend);
        rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, legRX, blend);
        rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, kneeL, blend);
        rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, kneeR, blend);

        rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, armLX, blend);
        rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, armRX, blend);
        rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, armLZ, blend);
        rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, armRZ, blend);
        rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, elbowL, blend);
        rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, elbowR, blend);

        // Acrobat articulated split wing-vanes fold sleekly back on ground & flare wide airborne/shift/victory
        this._wingFlare = THREE.MathUtils.lerp(this._wingFlare, wingTarget, Math.min(1, safeDt * 10 || 1));
        if (rig.acrobatWings.leftUpper) {
            const wf = this._wingFlare;
            rig.acrobatWings.leftUpper.rotation.y = 0.62 - wf * 0.50;
            rig.acrobatWings.leftUpper.rotation.z = -0.22 + wf * 0.36;
            rig.acrobatWings.rightUpper.rotation.y = -0.62 + wf * 0.50;
            rig.acrobatWings.rightUpper.rotation.z = 0.22 - wf * 0.36;
            rig.acrobatWings.leftLower.rotation.y = 0.56 - wf * 0.44;
            rig.acrobatWings.rightLower.rotation.y = -0.56 + wf * 0.44;
        }

        // Suit & trim emissive flashes (damage crimson, shield cyan, titan amber, gravity shift pulse)
        const baseTrimEm = 0.42 + this._gravityShiftPulse * 1.45 + (this._victoryActive ? 0.45 + Math.sin(t * 10) * 0.25 : 0);
        if (this._damageFlash > 0.02) {
            const flashCol = this._damageKind === 'SHIELD'
                ? this._flashColorCyan
                : (this._damageKind === 'TITAN_GUARD' ? this._flashColorAmber : this._flashColorRed);
            this.suitMat.emissive.copy(flashCol);
            this.suitMat.emissiveIntensity = this._damageFlash * (this._damageKind === 'DAMAGE' ? 0.85 : 0.45);
            this.trimMat.emissive.copy(flashCol);
            this.trimMat.emissiveIntensity = baseTrimEm + this._damageFlash * 1.3;
            if (this.visorMat && this._damageKind === 'DAMAGE') {
                this.visorMat.emissiveIntensity = (Math.sin(t * 55) > 0 ? 1.25 : 0.12);
            }
        } else {
            this.suitMat.emissive.copy(this._baseEmissiveZero);
            this.suitMat.emissiveIntensity = this._gravityShiftPulse * 0.18;
            this.trimMat.emissive.copy(this._baseTrimColor);
            this.trimMat.emissiveIntensity = baseTrimEm;
            if (this.visorMat) {
                const vp = VISOR_FINISHES[this.customization?.visorFinish] || VISOR_FINISHES.CYAN_CHROME;
                this.visorMat.emissiveIntensity = vp.emissiveIntensity + this._gravityShiftPulse * 0.7;
            }
        }

        // Chest core & fuel bar color tracks gravity / zone / victory / damage
        if (this.coreMat) {
            if (inSlow) this.coreMat.color.setHex(0x818cf8);
            else if (inFast) this.coreMat.color.setHex(0xfb923c);
            else if (this.aeroTimer > 0) this.coreMat.color.setHex(0x34d399);
            else if (this._damageFlash > 0.1 && this._damageKind === 'DAMAGE') this.coreMat.color.setHex(0xef4444);
            else this.coreMat.color.setHex(this._curCoreHex);
        }

        // Class accent pulse (Sprinter sprint glow, Titan guard ready pulse)
        if (rig.materials.classAccentMat) {
            const sprinterGlow = cid === 'SPRINTER' && isMoving && (isSprinting || inFast) ? 0.95 + Math.sin(t * 18) * 0.25 : 0;
            const titanReady = cid === 'TITAN' && this.titanGuardCooldown <= 0 ? 0.22 + Math.sin(t * 4.0) * 0.18 : -0.35;
            const classBoost = this._gravityShiftPulse * 0.9 + sprinterGlow + (cid === 'TITAN' ? titanReady : 0);
            if (rig.materials.classAccentMat.emissiveIntensity !== undefined) {
                rig.materials.classAccentMat.emissiveIntensity = Math.max(0.18, 0.72 + classBoost);
            }
            if (rig.antennaTip && rig.materials.beaconMat?.color) {
                const blink = Math.sin(t * 5.2) > 0.65 ? 1.0 : 0.72;
                this._tmpColor.setHex(CLASS_ACCENTS[cid] || 0x22d3ee).multiplyScalar(blink);
                rig.materials.beaconMat.color.copy(this._tmpColor);
            }
        }

        // Shield Orb Fresnel Shader Armor + flare
        const showShield = Boolean(this.hasShield) || this._shieldFlare > 0.04;
        if (rig.shieldGroup && rig.shieldMat) {
            rig.shieldGroup.visible = showShield;
            if (showShield) {
                rig.shieldMat.uniforms.uTime.value = t;
                rig.shieldMat.uniforms.uColor.value.setHex(
                    this._damageKind === 'TITAN_GUARD' && this._shieldFlare > 0.1 ? 0xf59e0b : 0x38bdf8
                );
                const baseInt = this.hasShield ? 1.0 : 0.0;
                rig.shieldMat.uniforms.uIntensity.value = baseInt + this._shieldFlare * 0.95;
                rig.shieldGroup.rotation.y += safeDt * 0.75;
            }
        }

        // Aero Boost emerald slipstream rings
        if (rig.aeroGroup) {
            const activeAero = this.aeroTimer > 0;
            rig.aeroGroup.visible = activeAero;
            if (activeAero) {
                const children = rig.aeroGroup.children;
                for (let i = 0; i < children.length; i++) {
                    const ring = children[i];
                    const phase = ((t * 2.8 + i * 0.33) % 1);
                    ring.position.y = 0.15 + phase * 1.65;
                    const rs = 0.85 + Math.sin(phase * Math.PI) * 0.25;
                    ring.scale.set(rs, rs, 1);
                }
            }
        }

        // Coin Magnet golden electromagnetic halo
        if (rig.magnetGroup) {
            const activeMag = this.magnetTimer > 0;
            rig.magnetGroup.visible = activeMag;
            if (activeMag) {
                rig.magnetGroup.rotation.y = t * 2.6;
                rig.magnetGroup.rotation.z = Math.sin(t * 1.8) * 0.14;
            }
        }

        // SLOW zone dampening ring
        if (rig.slowRing) {
            rig.slowRing.visible = inSlow;
            if (inSlow) {
                const rs = 0.9 + Math.sin(t * 5.0) * 0.14;
                rig.slowRing.scale.set(rs, rs, 1);
            }
        }

        // Dual thruster plasma plumes (idle simmer, sprint, jump, Aero, FAST, SLOW, victory)
        const boostPulse = this.jumpBoostAnim;
        const aeroActive = this.aeroTimer > 0;
        if (this.flameMat) {
            this.flameMat.color.setHex(
                aeroActive
                    ? 0x10b981
                    : (boostPulse > 0.12
                        ? 0x38bdf8
                        : (inFast ? 0xfb923c : (inSlow ? 0x818cf8 : 0x38bdf8)))
            );
            const flicker = Math.sin(t * 48) * 0.12 + Math.random() * 0.22;
            const thrustScale = this._victoryActive
                ? 1.25 + flicker
                : (boostPulse > 0.05
                    ? 1.9 + boostPulse * 1.25 + flicker
                    : (aeroActive
                        ? 1.45 + flicker
                        : (inFast
                            ? 1.5 + flicker
                            : (!this.isGrounded ? 1.15 + flicker : (isMoving && isSprinting ? 0.85 + flicker * 0.6 : 0.28 + Math.sin(t * 14) * 0.06)))));
            const widthScale = boostPulse > 0.05 ? 1.18 + boostPulse * 0.28 : (aeroActive || inFast ? 1.12 : 1.0);
            this.leftFlame.scale.set(widthScale, thrustScale, widthScale);
            this.rightFlame.scale.set(widthScale, thrustScale, widthScale);
            this.flameMat.opacity = boostPulse > 0.05
                ? 0.96
                : (aeroActive || inFast || !this.isGrounded || this._victoryActive ? 0.86 : (isSprinting ? 0.68 : 0.28));

            if (this.leftCoreFlame && this.rightCoreFlame) {
                const coreScale = thrustScale * 0.86;
                this.leftCoreFlame.scale.set(widthScale * 0.92, coreScale, widthScale * 0.92);
                this.rightCoreFlame.scale.set(widthScale * 0.92, coreScale, widthScale * 0.92);
                this.coreFlameMat.opacity = boostPulse > 0.05
                    ? 0.98
                    : (aeroActive || !this.isGrounded || this._victoryActive ? 0.78 : (isSprinting ? 0.55 : 0.2));
            }
        }
        if (this.jetpackGlowRing) {
            this.jetpackGlowRing.material.opacity = boostPulse * 0.68;
            const rs = 0.85 + (1 - boostPulse) * 1.45;
            this.jetpackGlowRing.scale.set(rs, rs, 1);
        }
    }

    triggerJumpBoostVisual() {
        this.jumpBoostAnim = 1.0;
    }

    getJetpackWorldPos() {
        this._jetpackTmp.set(0, 0.72, 0.34);
        return this.visualRoot.localToWorld(this._jetpackTmp);
    }

    dispose() {
        this.scene.remove(this.group);
        if (this._blobShadow) {
            this.scene.remove(this._blobShadow);
            this._blobShadow.geometry.dispose();
            this._blobShadow.material.dispose();
        }
        if (this.rig) {
            this.rig.dispose();
        }
    }
}
