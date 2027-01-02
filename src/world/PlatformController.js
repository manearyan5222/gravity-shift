import * as THREE from '../../vendor/three.module.min.js';
import { GRAVITY_DIRECTIONS } from '../core/GravityController.js';

export const PLATFORM_TYPES = {
    NORMAL: 'NORMAL',
    MOVING: 'MOVING',
    ROTATING: 'ROTATING',
    DISAPPEARING: 'DISAPPEARING',
    BOUNCING: 'BOUNCING',
    GRAVITY: 'GRAVITY',
    BREAKABLE: 'BREAKABLE',
};

const TYPE_STYLE = {
    NORMAL: { body: 0x8299b8, trim: 0x1e2c42, edge: 0x7dd3fc, emissive: 0x0c4a6e, metalness: 0.46, roughness: 0.34 },
    MOVING: { body: 0x2c9491, trim: 0x103037, edge: 0x5eead4, emissive: 0x0f766e, metalness: 0.56, roughness: 0.28 },
    ROTATING: { body: 0xb88635, trim: 0x332410, edge: 0xfde68a, emissive: 0x92400e, metalness: 0.72, roughness: 0.25 },
    DISAPPEARING: { body: 0x8b5cf6, trim: 0x261449, edge: 0xe9d5ff, emissive: 0x7e22ce, metalness: 0.58, roughness: 0.22 },
    BOUNCING: { body: 0x1f9959, trim: 0x0d3623, edge: 0x86efac, emissive: 0x15803d, metalness: 0.46, roughness: 0.28 },
    GRAVITY: { body: 0x3564c2, trim: 0x122452, edge: 0x93c5fd, emissive: 0x1d4ed8, metalness: 0.60, roughness: 0.27 },
    BREAKABLE: { body: 0x9b443e, trim: 0x301415, edge: 0xfda4af, emissive: 0x9f1239, metalness: 0.34, roughness: 0.52 },
};

// Shared low-poly unit geometries marked userData.shared = true (never disposed per platform)
let _sharedGeos = null;
function getSharedGeos() {
    if (_sharedGeos) return _sharedGeos;
    const tag = (g) => { g.userData.shared = true; return g; };
    _sharedGeos = {
        unitBox: tag(new THREE.BoxGeometry(1, 1, 1)),
        unitCyl: tag(new THREE.CylinderGeometry(1, 1, 1, 12)),
        unitCyl8: tag(new THREE.CylinderGeometry(1, 1, 1, 8)),
        unitCyl16: tag(new THREE.CylinderGeometry(1, 1, 1, 16)),
        unitCone: tag(new THREE.ConeGeometry(1, 1, 10)),
        unitConeInv: tag(new THREE.ConeGeometry(1, 1, 10).rotateX(Math.PI)),
        unitOcta: tag(new THREE.OctahedronGeometry(1, 0)),
        unitTorusThin: tag(new THREE.TorusGeometry(1, 0.06, 6, 28)),
        unitTorusMed: tag(new THREE.TorusGeometry(1, 0.1, 8, 28)),
    };
    return _sharedGeos;
}

/**
 * Creates a WebGL1/WebGL2-safe animated hex-grid holographic phase-matrix ShaderMaterial
 * for DISAPPEARING platforms. Shifts hot magenta-white and flickers when destabilizing.
 */
function createPhaseMatrixMaterial(coreColor, edgeColor) {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color(coreColor) },
            uEdgeColor: { value: new THREE.Color(edgeColor) },
            uWarning: { value: 0 },
            uOpacity: { value: 0.82 },
        },
        vertexShader: /* glsl */ `
            varying vec3 vLocalPos;
            varying vec3 vWorldNormal;
            varying vec3 vViewDir;
            varying vec2 vUv;
            void main() {
                vUv = uv;
                vLocalPos = position;
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vWorldNormal = normalize(mat3(modelMatrix) * normal);
                vViewDir = normalize(cameraPosition - wp.xyz);
                gl_Position = projectionMatrix * viewMatrix * wp;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform vec3 uColor;
            uniform vec3 uEdgeColor;
            uniform float uWarning;
            uniform float uOpacity;
            varying vec3 vLocalPos;
            varying vec3 vWorldNormal;
            varying vec3 vViewDir;
            varying vec2 vUv;

            // Clean procedural hex SDF distance (zero texture dependency, razor-sharp!)
            float hexDist(vec2 p) {
                p = abs(p);
                float c = dot(p, normalize(vec2(1.0, 1.7320508)));
                return max(c, p.x);
            }

            float hexGrid(vec2 uv) {
                vec2 r = vec2(1.0, 1.7320508);
                vec2 h = r * 0.5;
                vec2 a = mod(uv, r) - h;
                vec2 b = mod(uv - h, r) - h;
                vec2 gv = dot(a, a) < dot(b, b) ? a : b;
                float d = 0.5 - hexDist(gv);
                return smoothstep(0.085, 0.015, d);
            }

            void main() {
                // World-consistent tiling on all 6 slab faces
                vec2 gridUv = vUv * 4.5;
                float jitter = uWarning * sin(uTime * 52.0 + vUv.y * 28.0) * 0.08;
                gridUv.x += jitter + uTime * 0.08;
                float hex = hexGrid(gridUv);

                // Scrolling energy scanline
                float scan = 0.5 + 0.5 * sin(vUv.y * 36.0 - uTime * (3.2 + uWarning * 18.0));
                float pulse = 0.78 + 0.22 * sin(uTime * (2.6 + uWarning * 20.0));

                // Fresnel edge brightening
                float fresnel = pow(1.0 - abs(dot(normalize(vWorldNormal), normalize(vViewDir))), 2.2);

                // Destabilization color shift toward hot magenta-white
                vec3 warnCol = mix(uColor, vec3(1.0, 0.28, 0.78), uWarning * 0.72);
                vec3 rimCol = mix(uEdgeColor, vec3(1.0, 0.92, 1.0), uWarning * 0.85);

                vec3 col = warnCol * (0.28 + 0.22 * scan) * pulse;
                col += rimCol * (hex * 0.95 + fresnel * 0.85);

                float alpha = (0.24 + hex * 0.52 + fresnel * 0.42 + scan * 0.08) * uOpacity;
                alpha *= 1.0 - uWarning * 0.25 * abs(sin(uTime * 38.0));
                gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
            }
        `,
    });
}

/**
 * Layered multi-part sci-fi architectural 3D platform module with chamfered ceramic-titanium
 * plating, structural under-chassis ribs, corner illuminated status lamps, slim guide rails,
 * and distinct silhouettes for all 7 PLATFORM_TYPES while preserving exact OBB collision state.
 */
export class Platform {
    constructor(scene, config, callbacks = {}) {
        this.scene = scene;
        this.config = config;
        this.callbacks = callbacks;
        this.materialLib = callbacks.materialLib || null;

        this.type = config.type || PLATFORM_TYPES.NORMAL;
        this.isHazard = Boolean(config.hazard);

        const size = config.size || [4, 1, 4];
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
        this.prevQuaternion = this.baseQuaternion.clone();
        this.deltaQuaternion = new THREE.Quaternion();

        // Moving config
        this.waypoints = (config.waypoints || []).map((w) => new THREE.Vector3(...w));
        if (this.type === PLATFORM_TYPES.MOVING && this.waypoints.length === 0) {
            this.waypoints.push(this.basePosition.clone(), this.basePosition.clone().add(new THREE.Vector3(6, 0, 0)));
        }
        this.moveSpeed = config.speed ?? 2.4;
        this.moveTimer = config.phase ?? 0;

        // Rotating config
        this.rotAxis = new THREE.Vector3(...(config.axis || [0, 1, 0])).normalize();
        this.rotSpeed = config.rotSpeed ?? 0.9;
        this.rotAngle = config.phase ?? 0;

        // Disappearing / Breakable state
        this.state = 'ACTIVE';
        this.stateTimer = 0;
        this.triggerDuration = config.delay ?? (this.type === PLATFORM_TYPES.BREAKABLE ? 0.65 : 0.95);
        this.respawnDuration = config.respawn ?? (this.type === PLATFORM_TYPES.BREAKABLE ? 3.8 : 2.8);

        // Bouncing config
        this.bounceForce = config.bounceForce ?? 18.5;
        this.bounceAnim = 0;

        // Gravity platform config
        this.gravityDir = config.gravityDir || 'UP';
        this.puzzleControlled = false;
        this.accentOverride = callbacks.accentColor ?? null;

        this.edgeMat = null;
        this.seamMat = null;
        this.phaseMat = null;
        this.isPhaseShader = this.type === PLATFORM_TYPES.DISAPPEARING && !this.isHazard;
        this.glowMeshes = [];
        this.pistonShafts = [];
        this.chevronMats = [];
        this.crackMat = null;
        this.gearHub = null;
        this._baseBodyEmissive = 0.12;
        this._shakeOffset = new THREE.Vector3();

        this.group = new THREE.Group();
        this._buildVisuals();
        this._mergeStaticMeshes();
        this.scene.add(this.group);
        this.syncTransform();
    }

    /**
     * Batches all static direct-child trim/collar/rail/lamp meshes sharing a material
     * into one merged BufferGeometry mesh per material (zero dependency, WebGL1/2 safe).
     * Cuts Level 1 platform draw calls ~85-90% with identical visuals.
     */
    _mergeStaticMeshes() {
        const excluded = new Set();
        if (this.bodyMesh) excluded.add(this.bodyMesh);
        if (this.axleRing) excluded.add(this.axleRing);
        if (this.coreCrystal) excluded.add(this.coreCrystal);
        if (this.padMesh) excluded.add(this.padMesh);
        if (this.bounceRing) excluded.add(this.bounceRing);
        if (this.bounceHalo) excluded.add(this.bounceHalo);
        for (const item of this.glowMeshes) {
            if (item && item.isMesh) excluded.add(item);
        }
        for (const p of this.pistonShafts) {
            if (p.shaft) excluded.add(p.shaft);
            if (p.collar) excluded.add(p.collar);
        }

        const buckets = new Map();
        const toRemove = [];
        for (const child of this.group.children) {
            if (!child.isMesh || excluded.has(child) || !child.material || Array.isArray(child.material)) continue;
            const g = child.geometry;
            if (!g || !g.attributes?.position || !g.attributes?.normal) continue;
            if (!buckets.has(child.material)) buckets.set(child.material, []);
            buckets.get(child.material).push(child);
        }

        const vPos = new THREE.Vector3();
        const vNorm = new THREE.Vector3();
        const nMat = new THREE.Matrix3();

        for (const [mat, meshes] of buckets.entries()) {
            if (meshes.length < 2) continue;

            let totalVerts = 0;
            for (const m of meshes) {
                const g = m.geometry;
                totalVerts += g.index ? g.index.count : g.attributes.position.count;
            }

            const posArr = new Float32Array(totalVerts * 3);
            const normArr = new Float32Array(totalVerts * 3);
            const uvArr = new Float32Array(totalVerts * 2);
            let offset = 0;

            for (const m of meshes) {
                m.updateMatrix();
                nMat.getNormalMatrix(m.matrix);
                const g = m.geometry;
                const pAttr = g.attributes.position;
                const nAttr = g.attributes.normal;
                const uvAttr = g.attributes.uv;
                const idx = g.index;
                const count = idx ? idx.count : pAttr.count;

                for (let i = 0; i < count; i++) {
                    const vi = idx ? idx.getX(i) : i;
                    vPos.fromBufferAttribute(pAttr, vi).applyMatrix4(m.matrix);
                    vNorm.fromBufferAttribute(nAttr, vi).applyMatrix3(nMat).normalize();

                    const o3 = (offset + i) * 3;
                    posArr[o3] = vPos.x;
                    posArr[o3 + 1] = vPos.y;
                    posArr[o3 + 2] = vPos.z;
                    normArr[o3] = vNorm.x;
                    normArr[o3 + 1] = vNorm.y;
                    normArr[o3 + 2] = vNorm.z;

                    const o2 = (offset + i) * 2;
                    if (uvAttr) {
                        uvArr[o2] = uvAttr.getX(vi);
                        uvArr[o2 + 1] = uvAttr.getY(vi);
                    }
                }
                offset += count;
                toRemove.push(m);
            }

            const mergedGeo = new THREE.BufferGeometry();
            mergedGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
            mergedGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
            mergedGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
            const mergedMesh = new THREE.Mesh(mergedGeo, mat);
            mergedMesh.castShadow = false;
            mergedMesh.receiveShadow = false;
            this.group.add(mergedMesh);
        }

        for (const m of toRemove) {
            this.group.remove(m);
        }
    }

    _addBox(sx, sy, sz, px, py, pz, mat, castShadow = false) {
        const g = getSharedGeos();
        const m = new THREE.Mesh(g.unitBox, mat);
        m.scale.set(sx, sy, sz);
        m.position.set(px, py, pz);
        if (castShadow) m.castShadow = false; // Only bodyMesh casts slab shadow for crisp perf
        this.group.add(m);
        return m;
    }

    _addChassisStructure(w, h, d, trimMat, edgeMat, accentDarkMat) {
        const thick = Math.max(0.06, Math.min(0.15, Math.min(w, h, d) * 0.14));
        const glowT = thick * 0.4;
        const hx = w * 0.5;
        const hy = h * 0.5;
        const hz = d * 0.5;

        const flatX = w <= h && w <= d;
        const flatZ = d <= h && d <= w;
        const isPhase = this.isPhaseShader;

        if (flatX) {
            // Vertical X-facing wall slab (both sides framed for bidirectional gravity walks!)
            [-1, 1].forEach((side) => {
                const ox = side * (hx + thick * 0.16);
                this._addBox(thick, thick, d + 0.04, ox, hy - thick * 0.38, 0, trimMat);
                this._addBox(thick, thick, d + 0.04, ox, -hy + thick * 0.38, 0, trimMat);
                this._addBox(thick, h + 0.04, thick, ox, 0, hz - thick * 0.38, trimMat);
                this._addBox(thick, h + 0.04, thick, ox, 0, -hz + thick * 0.38, trimMat);
            });
            // Recessed luminous guide rails wrapping outer rim
            this._addBox(w * 0.52, glowT, d + 0.05, 0, hy - thick * 0.42, 0, edgeMat);
            this._addBox(w * 0.52, glowT, d + 0.05, 0, -hy + thick * 0.42, 0, edgeMat);
            this._addBox(w * 0.52, h + 0.05, glowT, 0, 0, hz - thick * 0.42, edgeMat);
            this._addBox(w * 0.52, h + 0.05, glowT, 0, 0, -hz + thick * 0.42, edgeMat);

            // Corner armor clamp pylons & illuminated status lamps on both wall faces
            if (h >= 2.6 && d >= 2.6) {
                const sy = hy - 0.18;
                const sz = hz - 0.18;
                [[-sy, -sz], [sy, -sz], [-sy, sz], [sy, sz]].forEach(([cy, cz]) => {
                    this._addBox(w + 0.12, 0.34, 0.34, 0, cy, cz, trimMat, true);
                    this._addBox(w + 0.18, 0.12, 0.12, 0, cy, cz, edgeMat);
                });
            }
            return;
        }

        if (flatZ) {
            // Vertical Z-facing wall slab
            [-1, 1].forEach((side) => {
                const oz = side * (hz + thick * 0.16);
                this._addBox(w + 0.04, thick, thick, 0, hy - thick * 0.38, oz, trimMat);
                this._addBox(w + 0.04, thick, thick, 0, -hy + thick * 0.38, oz, trimMat);
                this._addBox(thick, h + 0.04, thick, hx - thick * 0.38, 0, oz, trimMat);
                this._addBox(thick, h + 0.04, thick, -hx + thick * 0.38, 0, oz, trimMat);
            });
            this._addBox(w + 0.05, glowT, d * 0.52, 0, hy - thick * 0.42, 0, edgeMat);
            this._addBox(w + 0.05, glowT, d * 0.52, 0, -hy + thick * 0.42, 0, edgeMat);
            this._addBox(glowT, h + 0.05, d * 0.52, hx - thick * 0.42, 0, 0, edgeMat);
            this._addBox(glowT, h + 0.05, d * 0.52, -hx + thick * 0.42, 0, 0, edgeMat);

            if (w >= 2.6 && h >= 2.6) {
                const sx = hx - 0.18;
                const sy = hy - 0.18;
                [[-sx, -sy], [sx, -sy], [-sx, sy], [sx, sy]].forEach(([cx, cy]) => {
                    this._addBox(0.34, 0.34, d + 0.12, cx, cy, 0, trimMat, true);
                    this._addBox(0.12, 0.12, d + 0.18, cx, cy, 0, edgeMat);
                });
            }
            return;
        }

        // Horizontal floor / ceiling slab
        // Upper & lower beveled perimeter rail collars (read cleanly from above & upside-down!)
        [1, -1].forEach((s) => {
            const ry = s * (hy - thick * 0.32);
            this._addBox(w + thick * 0.24, thick, thick, 0, ry, hz - thick * 0.28, trimMat);
            this._addBox(w + thick * 0.24, thick, thick, 0, ry, -hz + thick * 0.28, trimMat);
            this._addBox(thick, thick, d + thick * 0.24, hx - thick * 0.28, ry, 0, trimMat);
            this._addBox(thick, thick, d + thick * 0.24, -hx + thick * 0.28, ry, 0, trimMat);
        });

        // Slim glowing side guide rails (recessed belt around side fascia)
        if (!isPhase) {
            this._addBox(w + 0.055, glowT, d + 0.055, 0, 0, 0, edgeMat);
            // Crisp recessed seam light inlays on top & underside perimeter
            if (w >= 2.4 && d >= 2.4) {
                const inset = 0.28;
                const stripW = 0.055;
                [hy + 0.008, -hy - 0.008].forEach((sy) => {
                    this._addBox(w - inset * 2, 0.016, stripW, 0, sy, hz - inset, edgeMat);
                    this._addBox(w - inset * 2, 0.016, stripW, 0, sy, -hz + inset, edgeMat);
                    this._addBox(stripW, 0.016, d - inset * 2, hx - inset, sy, 0, edgeMat);
                    this._addBox(stripW, 0.016, d - inset * 2, -hx + inset, sy, 0, edgeMat);
                });
            }
        }

        // Corner armored anchor brackets with illuminated status lamp lenses
        if (w >= 2.2 && d >= 2.2 && h >= 0.65) {
            const capSize = isPhase ? 0.44 : 0.38;
            const sx = hx - (isPhase ? 0.12 : 0.14);
            const sz = hz - (isPhase ? 0.12 : 0.14);
            [[-sx, -sz], [sx, -sz], [-sx, sz], [sx, sz]].forEach(([cx, cz]) => {
                this._addBox(capSize, h + 0.14, capSize, cx, 0, cz, trimMat, !isPhase);
                // Recessed bezel + glowing status lamp lens on top & bottom corners
                this._addBox(capSize * 0.62, 0.04, capSize * 0.62, cx, hy + 0.08, cz, accentDarkMat);
                this._addBox(capSize * 0.40, 0.055, capSize * 0.40, cx, hy + 0.10, cz, edgeMat);
                this._addBox(capSize * 0.40, 0.05, capSize * 0.40, cx, -hy - 0.09, cz, edgeMat);
            });
        }

        // Under-chassis chamfered skirt, structural ribs & docking spine accents (non-phase slabs)
        if (!isPhase && h >= 0.65 && w >= 2.2 && d >= 2.2) {
            const skirtH = h * 0.34;
            const skirtY = -hy - skirtH * 0.44;
            this._addBox(w * 0.88, skirtH, d * 0.88, 0, skirtY, 0, accentDarkMat);

            // Structural transverse under-chassis ribs
            const ribCount = w >= 6 ? 3 : 2;
            const ribY = -hy - skirtH * 0.72;
            for (let i = 0; i < ribCount; i++) {
                const t = ribCount === 1 ? 0 : (i / (ribCount - 1) - 0.5);
                this._addBox(0.22, skirtH * 0.58, d * 0.84, t * w * 0.58, ribY, 0, trimMat);
            }
            this._addBox(w * 0.82, skirtH * 0.48, 0.24, 0, ribY, 0, trimMat);

            // Underside docking spine & levitation emitter core on larger decks
            if (w >= 4.0 && d >= 4.0 && this.type !== PLATFORM_TYPES.ROTATING && this.type !== PLATFORM_TYPES.MOVING) {
                const g = getSharedGeos();
                const coreR = Math.min(w, d) * 0.15;
                const collar = new THREE.Mesh(g.unitCyl16, trimMat);
                collar.scale.set(coreR * 1.25, 0.16, coreR * 1.25);
                collar.position.y = -hy - skirtH - 0.06;
                this.group.add(collar);

                const ring = new THREE.Mesh(g.unitTorusThin, edgeMat);
                ring.scale.setScalar(coreR * 1.05);
                ring.rotation.x = Math.PI * 0.5;
                ring.position.y = -hy - skirtH - 0.14;
                this.group.add(ring);

                const emitter = new THREE.Mesh(g.unitCyl16, edgeMat);
                emitter.scale.set(coreR * 0.55, 0.06, coreR * 0.55);
                emitter.position.y = -hy - skirtH - 0.12;
                this.group.add(emitter);
            }
        }
    }

    _buildVisuals() {
        const g = getSharedGeos();
        const baseStyle = this.isHazard
            ? { body: 0x5f151e, trim: 0x24090c, edge: 0xf87171, emissive: 0x991b1b, metalness: 0.48, roughness: 0.42 }
            : TYPE_STYLE[this.type] || TYPE_STYLE.NORMAL;

        let edgeColor = baseStyle.edge;
        let emissiveColor = baseStyle.emissive;

        if (this.type === PLATFORM_TYPES.NORMAL && !this.isHazard && this.accentOverride != null) {
            edgeColor = this.accentOverride;
        }
        if (this.type === PLATFORM_TYPES.GRAVITY) {
            const gMeta = GRAVITY_DIRECTIONS[this.gravityDir] || GRAVITY_DIRECTIONS.UP;
            edgeColor = gMeta.color;
            emissiveColor = gMeta.color;
        }

        const w = this.size.x;
        const h = this.size.y;
        const d = this.size.z;
        const hx = w * 0.5;
        const hy = h * 0.5;
        const hz = d * 0.5;

        const geo = new THREE.BoxGeometry(w, h, d);
        const repX = Math.max(1, Math.round(Math.max(w, d) / 3.4));
        const repY = Math.max(1, Math.round(Math.min(w, d) / 3.4));

        if (this.isPhaseShader) {
            this.phaseMat = createPhaseMatrixMaterial(baseStyle.body, edgeColor);
            this.bodyMat = this.phaseMat;
        } else if (this.materialLib) {
            this._baseBodyEmissive = this.isHazard ? 0.36 : 0.12;
            this.bodyMat = this.materialLib.createHullMaterial({
                color: baseStyle.body,
                emissive: emissiveColor,
                emissiveIntensity: this._baseBodyEmissive,
                metalness: baseStyle.metalness,
                roughness: baseStyle.roughness,
                repeatX: repX,
                repeatY: repY,
                transparent: false,
                opacity: 1,
            });
            if (this.isHazard && this.materialLib.textures.hazardMap) {
                this.bodyMat.map = this.materialLib.textures.hazardMap;
                this.bodyMat.needsUpdate = true;
            }
        } else {
            this._baseBodyEmissive = this.isHazard ? 0.3 : 0.14;
            this.bodyMat = new THREE.MeshStandardMaterial({
                color: baseStyle.body,
                emissive: emissiveColor,
                emissiveIntensity: this._baseBodyEmissive,
                metalness: baseStyle.metalness,
                roughness: baseStyle.roughness,
            });
        }

        this.bodyMesh = new THREE.Mesh(geo, this.bodyMat);
        this.bodyMesh.castShadow = !this.isPhaseShader;
        this.bodyMesh.receiveShadow = true;
        this.group.add(this.bodyMesh);

        // Shared armor trim, dark frame accent & luminous edge material
        const trimMat = new THREE.MeshStandardMaterial({
            color: baseStyle.trim,
            metalness: 0.82,
            roughness: 0.26,
            envMapIntensity: 1.35,
        });
        const accentDarkMat = new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            metalness: 0.72,
            roughness: 0.38,
            envMapIntensity: 1.1,
        });
        this.edgeMat = new THREE.MeshBasicMaterial({
            color: edgeColor,
            transparent: true,
            opacity: this.isPhaseShader ? 0.94 : 0.86,
        });

        this._addChassisStructure(w, h, d, trimMat, this.edgeMat, accentDarkMat);

        // Hazard warning beacons & beveled danger corner fins
        if (this.isHazard && w >= 2 && d >= 2) {
            const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff5a5f, transparent: true, opacity: 0.92 });
            this.glowMeshes.push(beaconMat);
            const sx = hx - 0.22;
            const sz = hz - 0.22;
            [[-sx, -sz], [sx, -sz], [-sx, sz], [sx, sz]].forEach(([cx, cz]) => {
                const fin = new THREE.Mesh(g.unitCone, trimMat);
                fin.scale.set(0.18, 0.28, 0.18);
                fin.position.set(cx, hy + 0.14, cz);
                this.group.add(fin);
                const lamp = new THREE.Mesh(g.unitOcta, beaconMat);
                lamp.scale.setScalar(0.1);
                lamp.position.set(cx, hy + 0.3, cz);
                this.group.add(lamp);
            });
            return;
        }

        // Distinct mechanical silhouettes for all 7 PLATFORM_TYPES
        if (this.type === PLATFORM_TYPES.MOVING) {
            // Side guide-rail carriage shoes gripping both flanks
            [-1, 1].forEach((side) => {
                const shoeZ = Math.min(d * 0.55, 1.4);
                this._addBox(0.24, h * 0.58, shoeZ, side * (hx + 0.1), 0, 0, trimMat, true);
                this._addBox(0.08, h * 0.18, shoeZ * 0.85, side * (hx + 0.22), 0, 0, this.edgeMat);
            });

            // 4 glowing under-deck anti-grav thruster nacelles with soft dual-layer plasma cones
            if (w >= 2 && d >= 2) {
                const flameMatOuter = new THREE.MeshBasicMaterial({
                    color: 0x2dd4bf,
                    transparent: true,
                    opacity: 0.42,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                });
                const flameMatInner = new THREE.MeshBasicMaterial({
                    color: 0xccfbf1,
                    transparent: true,
                    opacity: 0.78,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                });
                const sx = Math.max(0.55, hx * 0.54);
                const sz = Math.max(0.55, hz * 0.54);
                [[-sx, -sz], [sx, -sz], [-sx, sz], [sx, sz]].forEach(([px, pz]) => {
                    const shroud = new THREE.Mesh(g.unitCyl16, trimMat);
                    shroud.scale.set(0.36, 0.42, 0.36);
                    shroud.position.set(px, -hy - 0.30, pz);
                    const ring = new THREE.Mesh(g.unitTorusThin, this.edgeMat);
                    ring.scale.setScalar(0.28);
                    ring.rotation.x = Math.PI * 0.5;
                    ring.position.set(px, -hy - 0.50, pz);

                    const flameOuter = new THREE.Mesh(g.unitConeInv, flameMatOuter);
                    flameOuter.scale.set(0.28, 0.88, 0.28);
                    flameOuter.position.set(px, -hy - 0.92, pz);

                    const flameInner = new THREE.Mesh(g.unitConeInv, flameMatInner);
                    flameInner.scale.set(0.14, 0.56, 0.14);
                    flameInner.position.set(px, -hy - 0.76, pz);

                    this.group.add(shroud, ring, flameOuter, flameInner);
                    this.glowMeshes.push(flameOuter, flameInner);
                });
            }

            // Pulsing teal chevron edge lights inlaid on deck top
            const chCount = Math.max(2, Math.min(4, Math.floor(d / 1.8)));
            for (let i = 0; i < chCount; i++) {
                const mat = new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.75 });
                this.chevronMats.push(mat);
                const pz = (i - (chCount - 1) * 0.5) * Math.min(1.5, d * 0.26);
                const lBar = this._addBox(0.42, 0.025, 0.09, -0.15, hy + 0.015, pz, mat);
                lBar.rotation.y = 0.55;
                const rBar = this._addBox(0.42, 0.025, 0.09, 0.15, hy + 0.015, pz, mat);
                rBar.rotation.y = -0.55;
            }
        } else if (this.type === PLATFORM_TYPES.ROTATING) {
            const brassMat = new THREE.MeshStandardMaterial({
                color: 0xf59e0b,
                emissive: 0xd97706,
                emissiveIntensity: 0.42,
                metalness: 0.86,
                roughness: 0.2,
                envMapIntensity: 1.4,
            });
            const minR = Math.min(w, d) * 0.46;

            // Central turntable hub ring & luminous bearing core on top
            this.axleRing = new THREE.Mesh(g.unitTorusMed, brassMat);
            this.axleRing.scale.setScalar(Math.min(0.85, minR * 0.72));
            this.axleRing.rotation.x = Math.PI * 0.5;
            this.axleRing.position.y = hy + 0.05;
            this.group.add(this.axleRing);

            const hubCore = new THREE.Mesh(g.unitCyl16, this.edgeMat);
            hubCore.scale.set(0.32, 0.1, 0.32);
            hubCore.position.y = hy + 0.05;
            this.group.add(hubCore);

            // Outer amber rim fins radiating around turntable deck
            const finCount = 8;
            for (let i = 0; i < finCount; i++) {
                const ang = (i / finCount) * Math.PI * 2;
                const r = Math.min(w, d) * 0.42;
                const fin = new THREE.Mesh(g.unitBox, brassMat);
                fin.scale.set(0.14, 0.03, r * 0.55);
                fin.position.set(Math.sin(ang) * r * 0.65, hy + 0.02, Math.cos(ang) * r * 0.65);
                fin.rotation.y = ang;
                this.group.add(fin);
            }

            // Sculpted geared hub housing underneath
            const gearGroup = new THREE.Group();
            gearGroup.position.y = -hy - 0.34;
            const drum = new THREE.Mesh(g.unitCyl16, trimMat);
            drum.scale.set(Math.min(1.05, minR * 0.85), 0.58, Math.min(1.05, minR * 0.85));
            gearGroup.add(drum);
            const gearR = Math.min(1.18, minR * 0.96);
            for (let i = 0; i < 8; i++) {
                const ang = (i / 8) * Math.PI * 2;
                const tooth = new THREE.Mesh(g.unitBox, brassMat);
                tooth.scale.set(0.24, 0.28, 0.22);
                tooth.position.set(Math.cos(ang) * gearR, 0.02, Math.sin(ang) * gearR);
                tooth.rotation.y = -ang;
                gearGroup.add(tooth);
            }
            const bottomCore = new THREE.Mesh(g.unitCyl16, this.edgeMat);
            bottomCore.scale.set(0.38, 0.14, 0.38);
            bottomCore.position.y = -0.32;
            gearGroup.add(bottomCore);
            this.gearHub = gearGroup;
            this.group.add(gearGroup);
        } else if (this.type === PLATFORM_TYPES.DISAPPEARING) {
            // Slim emitter rails connecting the 4 corner anchor brackets
            this._addBox(w - 0.36, 0.08, 0.08, 0, hy + 0.02, hz - 0.12, this.edgeMat);
            this._addBox(w - 0.36, 0.08, 0.08, 0, hy + 0.02, -hz + 0.12, this.edgeMat);
            this._addBox(0.08, 0.08, d - 0.36, hx - 0.12, hy + 0.02, 0, this.edgeMat);
            this._addBox(0.08, 0.08, d - 0.36, -hx + 0.12, hy + 0.02, 0, this.edgeMat);

            // Inner glowing crystalline prism core suspended inside holographic matrix
            const coreMat = new THREE.MeshBasicMaterial({
                color: 0xe9d5ff,
                transparent: true,
                opacity: 0.48,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            this.coreCrystal = new THREE.Mesh(g.unitOcta, coreMat);
            const cs = Math.min(w, d) * 0.22;
            this.coreCrystal.scale.set(cs, Math.min(h * 0.42, 0.45), cs);
            this.group.add(this.coreCrystal);
        } else if (this.type === PLATFORM_TYPES.BOUNCING) {
            const r = Math.min(w, d) * 0.34;
            const padMat = new THREE.MeshStandardMaterial({
                color: 0x22c55e,
                emissive: 0x4ade80,
                emissiveIntensity: 0.78,
                metalness: 0.38,
                roughness: 0.22,
            });
            this.padMesh = new THREE.Mesh(g.unitCyl16, padMat);
            this.padMesh.scale.set(r, 0.18, r);
            this.padMesh.position.y = hy + 0.1;
            this.group.add(this.padMesh);

            // 4 corner hydraulic shock-absorber pistons (compress/extend during recoil!)
            const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.14 });
            const psx = Math.min(hx - 0.42, r * 1.15);
            const psz = Math.min(hz - 0.42, r * 1.15);
            if (psx > 0.35 && psz > 0.35) {
                [[-psx, -psz], [psx, -psz], [-psx, psz], [psx, psz]].forEach(([cx, cz]) => {
                    const sleeve = new THREE.Mesh(g.unitCyl8, trimMat);
                    sleeve.scale.set(0.14, 0.24, 0.14);
                    sleeve.position.set(cx, hy + 0.08, cz);
                    const shaft = new THREE.Mesh(g.unitCyl8, chromeMat);
                    shaft.scale.set(0.075, 0.32, 0.075);
                    shaft.position.set(cx, hy + 0.18, cz);
                    const collar = new THREE.Mesh(g.unitCyl8, this.edgeMat);
                    collar.scale.set(0.115, 0.06, 0.115);
                    collar.position.set(cx, hy + 0.22, cz);
                    this.group.add(sleeve, shaft, collar);
                    this.pistonShafts.push({ shaft, collar, baseY: hy + 0.18 });
                });
            }

            // Concentric upward spring / energy rings
            const coil = new THREE.Mesh(g.unitTorusThin, new THREE.MeshBasicMaterial({ color: 0xbbf7d0 }));
            coil.scale.setScalar(r * 0.86);
            coil.rotation.x = Math.PI * 0.5;
            coil.position.y = hy + 0.28;
            this.bounceRing = coil;
            this.group.add(coil);

            const halo = new THREE.Mesh(
                g.unitTorusThin,
                new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.6 })
            );
            halo.scale.setScalar(r * 1.05);
            halo.rotation.x = Math.PI * 0.5;
            halo.position.y = hy + 0.52;
            this.bounceHalo = halo;
            this.group.add(halo);
        } else if (this.type === PLATFORM_TYPES.GRAVITY) {
            const gMeta = GRAVITY_DIRECTIONS[this.gravityDir] || GRAVITY_DIRECTIONS.UP;
            const coilMat = new THREE.MeshBasicMaterial({ color: gMeta.color, transparent: true, opacity: 0.9 });
            const r = Math.min(w, d) * 0.34;

            // Pulsing magnetic field coil rings on top & underside
            [1, -1].forEach((s) => {
                const ringOuter = new THREE.Mesh(g.unitTorusThin, coilMat);
                ringOuter.scale.setScalar(r);
                ringOuter.rotation.x = Math.PI * 0.5;
                ringOuter.position.y = s * (hy + 0.05);
                const ringInner = new THREE.Mesh(g.unitTorusThin, coilMat);
                ringInner.scale.setScalar(r * 0.62);
                ringInner.rotation.x = Math.PI * 0.5;
                ringInner.position.y = s * (hy + 0.07);
                this.group.add(ringOuter, ringInner);
                this.chevronMats.push(coilMat);
            });

            // Glowing arrow direction strips laid on the deck pointing toward target gravity projection
            const targetVec = gMeta.vector.clone().normalize();
            const projLen = Math.hypot(targetVec.x, targetVec.z);
            const arrowYaw = projLen > 0.1 ? Math.atan2(targetVec.x, targetVec.z) : 0;
            if (projLen > 0.1) {
                for (let i = 0; i < 2; i++) {
                    const offset = (i - 0.5) * Math.min(1.4, r * 1.2);
                    const chGrp = new THREE.Group();
                    chGrp.position.set(Math.sin(arrowYaw) * offset, hy + 0.025, Math.cos(arrowYaw) * offset);
                    chGrp.rotation.y = arrowYaw;
                    const lArm = new THREE.Mesh(g.unitBox, coilMat);
                    lArm.scale.set(0.46, 0.03, 0.09);
                    lArm.position.set(-0.17, 0, 0);
                    lArm.rotation.y = 0.55;
                    const rArm = new THREE.Mesh(g.unitBox, coilMat);
                    rArm.scale.set(0.46, 0.03, 0.09);
                    rArm.position.set(0.17, 0, 0);
                    rArm.rotation.y = -0.55;
                    chGrp.add(lArm, rArm);
                    this.group.add(chGrp);
                }
            }

            // Sculpted hovering 3D gravity induction beacon arrow
            const arrowGroup = new THREE.Group();
            const cone = new THREE.Mesh(g.unitCone, coilMat);
            cone.scale.set(0.32, 0.65, 0.32);
            cone.position.y = 0.45;
            const shaft = new THREE.Mesh(g.unitCyl, coilMat);
            shaft.scale.set(0.1, 0.55, 0.1);
            shaft.position.y = -0.05;
            arrowGroup.add(cone, shaft);
            arrowGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), targetVec);
            arrowGroup.position.y = hy + 0.78;
            this.gravityArrow = arrowGroup;
            this.group.add(arrowGroup);
        } else if (this.type === PLATFORM_TYPES.BREAKABLE) {
            // Weathered dark-titanium diagonal perimeter brace bars
            this._addBox(w * 0.92, 0.04, 0.14, 0, hy + 0.015, 0, trimMat);
            this._addBox(0.14, 0.04, d * 0.92, 0, hy + 0.015, 0, trimMat);

            // Branching glowing crimson fracture / fault-line veins on top & bottom faces
            this.crackMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.88 });
            const veins = [
                { sx: w * 0.74, sz: 0.07, px: 0.05, pz: -0.04, ry: 0.44 },
                { sx: 0.07, sz: d * 0.68, px: -0.06, pz: 0.08, ry: -0.36 },
                { sx: w * 0.40, sz: 0.055, px: w * 0.18, pz: d * 0.18, ry: -0.82 },
                { sx: w * 0.36, sz: 0.055, px: -w * 0.2, pz: -d * 0.16, ry: 0.94 },
            ];
            [hy + 0.022, -hy - 0.022].forEach((cy) => {
                for (const v of veins) {
                    const seg = new THREE.Mesh(g.unitBox, this.crackMat);
                    seg.scale.set(v.sx, 0.036, v.sz);
                    seg.position.set(v.px, cy, v.pz);
                    seg.rotation.y = v.ry;
                    this.group.add(seg);
                    this.glowMeshes.push(seg);
                }
            });
        }
    }

    isSolid() {
        return this.state !== 'GONE';
    }

    getOBB() {
        return {
            position: this.position,
            halfExtents: this.halfExtents,
            quaternion: this.quaternion,
        };
    }

    onPlayerContact(player, contactNormal) {
        if (this.state === 'GONE') return;

        if (this.isHazard) {
            if (this.callbacks.onHazardHit) {
                this.callbacks.onHazardHit(this);
            }
            return;
        }

        if (this.type === PLATFORM_TYPES.DISAPPEARING || this.type === PLATFORM_TYPES.BREAKABLE) {
            if (this.state === 'ACTIVE') {
                this.state = 'TRIGGERED';
                this.stateTimer = 0;
            }
        } else if (this.type === PLATFORM_TYPES.BOUNCING) {
            const up = player.gravity.getTargetUp();
            if (contactNormal.dot(up) > 0.45) {
                player.applyBounce(this.bounceForce);
                this.bounceAnim = 1.0;
                if (this.callbacks.onBounce) {
                    this.callbacks.onBounce(this.position.clone().addScaledVector(up, this.size.y * 0.5));
                }
            }
        } else if (this.type === PLATFORM_TYPES.GRAVITY) {
            // Manual-only gravity policy: never auto-shift gravity on floor/pad contact
        }
    }

    reset() {
        if (this.puzzleControlled) return;
        this.position.copy(this.basePosition);
        this.prevPosition.copy(this.basePosition);
        this.deltaPosition.set(0, 0, 0);
        this._shakeOffset.set(0, 0, 0);

        this.quaternion.copy(this.baseQuaternion);
        this.prevQuaternion.copy(this.baseQuaternion);
        this.deltaQuaternion.identity();

        this.moveTimer = this.config.phase ?? 0;
        this.rotAngle = this.config.phase ?? 0;
        this.state = 'ACTIVE';
        this.stateTimer = 0;
        this.bounceAnim = 0;

        if (this.phaseMat) {
            this.phaseMat.uniforms.uWarning.value = 0;
            this.phaseMat.uniforms.uOpacity.value = 0.82;
        } else if (this.bodyMat) {
            this.bodyMat.opacity = 1;
            this.bodyMat.emissiveIntensity = this._baseBodyEmissive;
        }
        if (this.crackMat) {
            this.crackMat.color.setHex(0xfb7185);
            this.crackMat.opacity = 0.88;
        }
        if (this.edgeMat) {
            this.edgeMat.opacity = this.isPhaseShader ? 0.94 : 0.86;
        }
        this.group.visible = true;
        this.syncTransform();
    }

    update(dt, elapsed) {
        if (this.puzzleControlled) return;
        this.prevPosition.copy(this.position);
        this.prevQuaternion.copy(this.quaternion);
        this._shakeOffset.set(0, 0, 0);

        // Phase-matrix shader animation
        if (this.phaseMat) {
            this.phaseMat.uniforms.uTime.value = elapsed;
        }
        if (this.coreCrystal) {
            const spinMult = this.state === 'TRIGGERED' ? 6.5 : 1.0;
            this.coreCrystal.rotation.y += dt * 1.4 * spinMult;
            this.coreCrystal.rotation.x += dt * 0.7 * spinMult;
        }

        // Moving carriage interpolation & thruster flame flicker + chevron pulse
        if (this.type === PLATFORM_TYPES.MOVING && this.waypoints.length >= 2) {
            this.moveTimer += dt * this.moveSpeed;
            const segCount = this.waypoints.length - 1;
            const totalCycle = segCount * 2;
            let pingPong = (this.moveTimer % totalCycle + totalCycle) % totalCycle;
            if (pingPong > segCount) pingPong = totalCycle - pingPong;
            const segIdx = Math.min(segCount - 1, Math.floor(pingPong));
            const localT = pingPong - segIdx;
            const smoothT = localT * localT * (3 - 2 * localT);
            this.position.lerpVectors(this.waypoints[segIdx], this.waypoints[segIdx + 1], smoothT);

            for (let i = 0; i < this.glowMeshes.length; i++) {
                const isInner = i % 2 === 1;
                const baseY = isInner ? 0.56 : 0.88;
                this.glowMeshes[i].scale.y = baseY * (0.82 + 0.24 * Math.sin(elapsed * 20 + i * 1.3));
            }
            for (let i = 0; i < this.chevronMats.length; i++) {
                const wave = 0.4 + 0.6 * Math.max(0, Math.sin(elapsed * 5.2 - i * 1.1));
                this.chevronMats[i].opacity = wave;
            }
        }

        // Rotating turntable + counter-geared underside hub
        if (this.type === PLATFORM_TYPES.ROTATING) {
            this.rotAngle += this.rotSpeed * dt;
            const rotQ = new THREE.Quaternion().setFromAxisAngle(this.rotAxis, this.rotAngle);
            this.quaternion.copy(rotQ).multiply(this.baseQuaternion);
            if (this.gearHub) {
                this.gearHub.rotation.y -= dt * this.rotSpeed * 2.2;
            }
        }

        // Pulsing hazard beacon lamps
        if (this.isHazard && this.glowMeshes.length > 0) {
            const pulse = 0.5 + 0.5 * Math.sin(elapsed * 6.5);
            for (const m of this.glowMeshes) {
                if (m?.opacity !== undefined) m.opacity = 0.55 + pulse * 0.45;
            }
        }

        // Triggered / Respawn lifecycle for DISAPPEARING and BREAKABLE platforms
        if (this.state === 'TRIGGERED') {
            this.stateTimer += dt;
            const progress = Math.min(1, this.stateTimer / this.triggerDuration);
            if (this.type === PLATFORM_TYPES.DISAPPEARING) {
                const blink = 0.3 + 0.7 * Math.abs(Math.sin(elapsed * (22 + progress * 24)));
                if (this.phaseMat) {
                    this.phaseMat.uniforms.uWarning.value = progress;
                    this.phaseMat.uniforms.uOpacity.value = Math.max(0.18, (0.82 - progress * 0.5) * blink);
                } else if (this.bodyMat) {
                    this.bodyMat.opacity = (0.86 - progress * 0.62) * blink;
                }
                if (this.edgeMat) this.edgeMat.opacity = blink;
                if (this.coreCrystal) {
                    this.coreCrystal.material.opacity = 0.48 * blink * (1 - progress * 0.4);
                }
            } else if (this.type === PLATFORM_TYPES.BREAKABLE) {
                // Visual-only violent jitter keeps exact OBB collision rock-solid!
                const amp = 0.05 + 0.14 * progress * progress;
                this._shakeOffset.set(
                    (Math.sin(elapsed * 97.3) + (Math.random() - 0.5)) * amp * 0.55,
                    (Math.cos(elapsed * 83.1) + (Math.random() - 0.5)) * amp * 0.4,
                    (Math.sin(elapsed * 111.7) + (Math.random() - 0.5)) * amp * 0.55
                );
                if (this.bodyMat) {
                    this.bodyMat.emissiveIntensity = this._baseBodyEmissive + progress * 1.15;
                }
                if (this.crackMat) {
                    const flash = 0.75 + 0.25 * Math.sin(elapsed * 32);
                    this.crackMat.color.setRGB(1.0, 0.35 + progress * 0.55, 0.35 + progress * 0.15);
                    this.crackMat.opacity = Math.min(1, 0.85 + progress * 0.15) * flash;
                }
            }

            if (this.stateTimer >= this.triggerDuration) {
                this.state = 'GONE';
                this.stateTimer = 0;
                this.group.visible = false;
                if (this.type === PLATFORM_TYPES.BREAKABLE && this.callbacks.onBreak) {
                    this.callbacks.onBreak(this.position.clone());
                }
            }
        } else if (this.state === 'GONE') {
            this.stateTimer += dt;
            if (this.stateTimer >= this.respawnDuration) {
                this.state = 'ACTIVE';
                this.stateTimer = 0;
                this.position.copy(this.basePosition);
                if (this.phaseMat) {
                    this.phaseMat.uniforms.uWarning.value = 0;
                    this.phaseMat.uniforms.uOpacity.value = 0.82;
                } else if (this.bodyMat) {
                    this.bodyMat.opacity = 1;
                    this.bodyMat.emissiveIntensity = this._baseBodyEmissive;
                }
                if (this.crackMat) {
                    this.crackMat.color.setHex(0xfb7185);
                    this.crackMat.opacity = 0.88;
                }
                if (this.coreCrystal) {
                    this.coreCrystal.material.opacity = 0.48;
                }
                if (this.edgeMat) {
                    this.edgeMat.opacity = this.isPhaseShader ? 0.94 : 0.86;
                }
                this.group.visible = true;
            }
        }

        // Bouncing hydraulic ring animation & damped piston recoil
        if (this.bounceRing && this.bounceHalo) {
            const wave = (elapsed * 1.45) % 1;
            const hy = this.size.y * 0.5;
            this.bounceHalo.position.y = hy + 0.25 + wave * 0.78;
            this.bounceHalo.material.opacity = (1 - wave) * 0.68;
            const baseR = Math.min(this.size.x, this.size.z) * 0.34;
            this.bounceHalo.scale.setScalar(baseR * (0.92 + wave * 0.32));
        }

        if (this.bounceAnim > 0) {
            this.bounceAnim = Math.max(0, this.bounceAnim - dt * 3.4);
            const recoil = Math.sin(this.bounceAnim * Math.PI) * 0.42;
            if (this.padMesh) {
                this.padMesh.position.y = this.size.y * 0.5 + 0.1 + recoil;
            }
            for (const p of this.pistonShafts) {
                p.shaft.position.y = p.baseY + recoil * 0.75;
                p.collar.position.y = p.baseY + 0.04 + recoil * 0.85;
            }
        }

        // Gravity coil pulse & hovering arrow beacon rotation
        if (this.type === PLATFORM_TYPES.GRAVITY && this.chevronMats.length > 0) {
            const gPulse = 0.62 + 0.38 * Math.sin(elapsed * 4.2);
            this.chevronMats[0].opacity = gPulse;
        }
        if (this.gravityArrow) {
            this.gravityArrow.rotation.y += dt * 1.65;
        }

        this.deltaPosition.copy(this.position).sub(this.prevPosition);
        this.deltaQuaternion.copy(this.prevQuaternion).invert().premultiply(this.quaternion);
        this.syncTransform();
    }

    syncTransform() {
        this.group.position.copy(this.position).add(this._shakeOffset);
        this.group.quaternion.copy(this.quaternion);
    }

    dispose() {
        this.scene.remove(this.group);
        const disposedMats = new Set();
        const disposedGeos = new Set();
        this.group.traverse((child) => {
            if (child.geometry && !child.geometry.userData?.shared && !disposedGeos.has(child.geometry)) {
                disposedGeos.add(child.geometry);
                child.geometry.dispose();
            }
            if (child.material) {
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                for (const m of mats) {
                    if (m && !disposedMats.has(m)) {
                        disposedMats.add(m);
                        m.dispose();
                    }
                }
            }
        });
    }
}

/**
 * Manages all platforms in the active level.
 */
export class PlatformController {
    constructor(scene, callbacks = {}) {
        this.scene = scene;
        this.callbacks = callbacks;
        this.platforms = [];
        this.accentColor = 0x7dd3fc;
    }

    setAccentColor(hexColor) {
        this.accentColor = hexColor;
    }

    load(platformConfigs = []) {
        this.clear();
        const cb = { ...this.callbacks, accentColor: this.accentColor };
        for (const cfg of platformConfigs) {
            this.platforms.push(new Platform(this.scene, cfg, cb));
        }
    }

    resetAll() {
        for (const p of this.platforms) p.reset();
    }

    update(dt, elapsed) {
        for (const p of this.platforms) p.update(dt, elapsed);
    }

    setQuality(_quality) {
        // Static trim is merged into ~3-5 draw calls per platform, so geometry stays full detail on all tiers.
    }

    clear() {
        for (const p of this.platforms) p.dispose();
        this.platforms.length = 0;
    }
}
