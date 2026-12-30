import * as THREE from '../../vendor/three.module.min.js';
import { GravityController } from './GravityController.js';
import { intersectCapsuleOBB, raycastOBB } from './Collision.js';

export const VISOR_FINISHES = {
    CYAN_CHROME: { label: 'Cyan Chrome', color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.75, metalness: 0.9, roughness: 0.08 },
    GOLD_MIRROR: { label: 'Solar Gold Mirror', color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.55, metalness: 0.95, roughness: 0.06 },
    EMERALD_HUD: { label: 'Emerald HUD', color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.75, metalness: 0.88, roughness: 0.1 },
    OBSIDIAN_STEALTH: { label: 'Obsidian Stealth', color: 0x1e293b, emissive: 0x38bdf8, emissiveIntensity: 0.25, metalness: 0.92, roughness: 0.08 },
    AMETHYST_PRISM: { label: 'Amethyst Prism', color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 0.7, metalness: 0.9, roughness: 0.08 },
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

/**
 * Third-person 6-directional gravity player controller with customizable explorer archetypes,
 * power-up effects, capsule-vs-OBB collision, coyote time, jump buffering, and platform carry.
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

        // Movement tuning (refined for crisp stops, turnaround, and predictable jump arcs)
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

        // Grounding & jump feel
        this.isGrounded = false;
        this.wasGrounded = false;
        this.groundPlatform = null;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.jumpHeld = false;
        this.coyoteDuration = 0.15;
        this.jumpBufferDuration = 0.16;

        // Visual orientation & animation
        this.localYaw = 0; // Facing angle around gravity.upDir
        this.walkCycle = 0;
        this.landingSquash = 0;
        this.respawnAnim = 0;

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

        // Lightweight contact drop-shadow disc (helps judge landings on walls/ceilings & LOW quality)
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
        this.suitMat = new THREE.MeshStandardMaterial({
            color: this.customization.suitColor,
            roughness: 0.38,
            metalness: 0.28,
        });
        this.trimMat = new THREE.MeshStandardMaterial({
            color: this.customization.trimColor,
            emissive: this.customization.trimColor,
            emissiveIntensity: 0.38,
            roughness: 0.28,
            metalness: 0.65,
        });
        this.darkMat = new THREE.MeshStandardMaterial({
            color: 0x162032,
            roughness: 0.52,
            metalness: 0.55,
        });
        const vPreset = VISOR_FINISHES[this.customization.visorFinish] || VISOR_FINISHES.CYAN_CHROME;
        this.visorMat = new THREE.MeshPhysicalMaterial({
            color: vPreset.color,
            emissive: vPreset.emissive,
            emissiveIntensity: vPreset.emissiveIntensity,
            roughness: vPreset.roughness,
            metalness: vPreset.metalness,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06,
        });

        const addShadowMesh = (mesh, parent = this.visualRoot) => {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            parent.add(mesh);
            return mesh;
        };

        // Armored Exo-Suit Torso + Utility Belt + Collar Ring
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.38), this.suitMat);
        torso.position.y = 1.08;
        addShadowMesh(torso);

        const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.38, 0.43), this.darkMat);
        chestPlate.position.set(0, 1.16, -0.02);
        addShadowMesh(chestPlate);

        const belt = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.42), this.darkMat);
        belt.position.y = 0.78;
        addShadowMesh(belt);

        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 8, 18), this.trimMat);
        collar.rotation.x = Math.PI * 0.5;
        collar.position.y = 1.43;
        addShadowMesh(collar);

        // Chest Telemetry Core (tracks active gravity color)
        this.coreMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
        const chestCore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.45, 12), this.coreMat);
        chestCore.rotation.x = Math.PI * 0.5;
        chestCore.position.set(0, 1.16, -0.03);
        this.visualRoot.add(chestCore);

        // Dorsal EVA Thruster Jetpack with dual angled nozzles
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.24), this.darkMat);
        pack.position.set(0, 1.11, 0.27);
        addShadowMesh(pack);

        const packTrim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.27), this.trimMat);
        packTrim.position.set(0, 1.29, 0.27);
        addShadowMesh(packTrim);

        const nozzleGeo = new THREE.CylinderGeometry(0.08, 0.11, 0.14, 10);
        [-0.14, 0.14].forEach((nx) => {
            const noz = new THREE.Mesh(nozzleGeo, this.darkMat);
            noz.position.set(nx, 0.80, 0.28);
            addShadowMesh(noz);
        });

        // Thruster plasma plumes (visual-only jetpack jump animation — zero extra physics/skill)
        const flameGeo = new THREE.ConeGeometry(0.11, 0.42, 10);
        const coreFlameGeo = new THREE.ConeGeometry(0.06, 0.28, 8);
        this.flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
        this.coreFlameMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.92 });
        this.leftFlame = new THREE.Mesh(flameGeo, this.flameMat);
        this.leftFlame.rotation.x = Math.PI;
        this.leftFlame.position.set(-0.14, 0.56, 0.28);
        this.rightFlame = new THREE.Mesh(flameGeo, this.flameMat);
        this.rightFlame.rotation.x = Math.PI;
        this.rightFlame.position.set(0.14, 0.56, 0.28);
        this.leftCoreFlame = new THREE.Mesh(coreFlameGeo, this.coreFlameMat);
        this.leftCoreFlame.rotation.x = Math.PI;
        this.leftCoreFlame.position.set(-0.14, 0.63, 0.28);
        this.rightCoreFlame = new THREE.Mesh(coreFlameGeo, this.coreFlameMat);
        this.rightCoreFlame.rotation.x = Math.PI;
        this.rightCoreFlame.position.set(0.14, 0.63, 0.28);
        this.jetpackGlowRing = new THREE.Mesh(
            new THREE.RingGeometry(0.08, 0.22, 16),
            new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide, transparent: true, opacity: 0 })
        );
        this.jetpackGlowRing.rotation.x = Math.PI * 0.5;
        this.jetpackGlowRing.position.set(0, 0.72, 0.28);
        this.jumpBoostAnim = 0;
        this.visualRoot.add(this.leftFlame, this.rightFlame, this.leftCoreFlame, this.rightCoreFlame, this.jetpackGlowRing);

        // Sculpted Rounded Helmet + Ear Comms + Curved Reflective Visor (-Z is forward)
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), this.suitMat);
        head.scale.set(1.0, 0.98, 1.05);
        head.position.y = 1.69;
        addShadowMesh(head);

        [-0.27, 0.27].forEach((ex) => {
            const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 10), this.trimMat);
            pod.rotation.z = Math.PI * 0.5;
            pod.position.set(ex, 1.69, 0.0);
            addShadowMesh(pod);
        });

        const visor = new THREE.Mesh(new THREE.SphereGeometry(0.245, 20, 14, 0, Math.PI * 2, 0, 0.95), this.visorMat);
        visor.rotation.x = -Math.PI * 0.5;
        visor.position.set(0, 1.70, -0.08);
        this.visualRoot.add(visor);

        // Customizable LED Visor Face decal (curved flush over front of helmet visor)
        this.faceCanvas = document.createElement('canvas');
        this.faceCanvas.width = 256;
        this.faceCanvas.height = 128;
        this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
        this.faceTex.colorSpace = THREE.SRGBColorSpace;
        this.faceMat = new THREE.MeshBasicMaterial({
            map: this.faceTex,
            transparent: true,
            depthWrite: false,
            side: THREE.FrontSide,
        });
        const faceGeo = new THREE.CylinderGeometry(0.258, 0.258, 0.19, 18, 1, true, Math.PI - 0.68, 1.36);
        this.faceMesh = new THREE.Mesh(faceGeo, this.faceMat);
        this.faceMesh.position.set(0, 1.70, -0.075);
        this.visualRoot.add(this.faceMesh);
        this._drawVisorFace();

        // Articulated Arms (Shoulder Pauldrons + Upper Sleeve + Armored Gauntlets)
        const buildArm = (side) => {
            const armPivot = new THREE.Group();
            armPivot.position.set(side * 0.42, 1.37, 0);
            const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.24), this.trimMat);
            pauldron.position.y = -0.04;
            addShadowMesh(pauldron, armPivot);

            const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.38, 10), this.suitMat);
            sleeve.position.y = -0.28;
            addShadowMesh(sleeve, armPivot);

            const glove = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.18), this.trimMat);
            glove.position.y = -0.51;
            addShadowMesh(glove, armPivot);

            this.visualRoot.add(armPivot);
            return armPivot;
        };
        this.leftArm = buildArm(-1);
        this.rightArm = buildArm(1);

        // Articulated Legs (Thigh + Knee Guard + Mag-Boots)
        const buildLeg = (side) => {
            const legPivot = new THREE.Group();
            legPivot.position.set(side * 0.18, 0.70, 0);
            const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.40, 10), this.suitMat);
            thigh.position.y = -0.22;
            addShadowMesh(thigh, legPivot);

            const knee = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.22), this.darkMat);
            knee.position.set(0, -0.38, -0.02);
            addShadowMesh(knee, legPivot);

            const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.21, 0.3), this.trimMat);
            boot.position.set(0, -0.59, -0.04);
            addShadowMesh(boot, legPivot);

            this.visualRoot.add(legPivot);
            return legPivot;
        };
        this.leftLeg = buildLeg(-1);
        this.rightLeg = buildLeg(1);

        // Subtle forward directional chevron at feet so facing heading is always clear
        const guideGeo = new THREE.ConeGeometry(0.16, 0.34, 4);
        guideGeo.rotateX(-Math.PI * 0.5);
        this.guideMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.8,
        });
        this.guideArrow = new THREE.Mesh(guideGeo, this.guideMat);
        this.guideArrow.position.set(0, 0.08, -0.78);
        this.visualRoot.add(this.guideArrow);

        // Class-specific silhouette gear (only active class group shown)
        this.classMeshes = {};
        // Sprinter twin aero fins
        const sprinterGrp = new THREE.Group();
        [-0.22, 0.22].forEach((fx) => {
            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.24), this.trimMat);
            fin.position.set(fx, 1.38, 0.32);
            fin.rotation.z = fx < 0 ? 0.28 : -0.28;
            sprinterGrp.add(fin);
        });
        this.visualRoot.add(sprinterGrp);
        this.classMeshes.SPRINTER = sprinterGrp;

        // Acrobat glider wings
        const acrobatGrp = new THREE.Group();
        [-0.36, 0.36].forEach((wx) => {
            const wing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.12), this.trimMat);
            wing.position.set(wx, 1.24, 0.3);
            wing.rotation.z = wx < 0 ? -0.35 : 0.35;
            acrobatGrp.add(wing);
        });
        this.visualRoot.add(acrobatGrp);
        this.classMeshes.ACROBAT = acrobatGrp;

        // Titan reinforced armor shoulder crest & shield core
        const titanGrp = new THREE.Group();
        [-0.44, 0.44].forEach((px) => {
            const sh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.34), this.trimMat);
            sh.position.set(px, 1.44, 0);
            titanGrp.add(sh);
        });
        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.38), this.trimMat);
        crest.position.set(0, 1.98, 0);
        titanGrp.add(crest);
        this.visualRoot.add(titanGrp);
        this.classMeshes.TITAN = titanGrp;

        // Translucent Shield Bubble mesh (visible when Shield Power-Up active)
        this.shieldMesh = new THREE.Mesh(
            new THREE.SphereGeometry(1.12, 16, 12),
            new THREE.MeshBasicMaterial({
                color: 0x38bdf8,
                wireframe: true,
                transparent: true,
                opacity: 0.35,
            })
        );
        this.shieldMesh.position.y = 0.96;
        this.shieldMesh.visible = false;
        this.visualRoot.add(this.shieldMesh);

        this._syncArchetypeVisual();
    }

    _syncArchetypeVisual() {
        const cid = this.customization?.characterId || 'SPRINTER';
        for (const [key, grp] of Object.entries(this.classMeshes || {})) {
            grp.visible = key === cid;
        }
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
    }

    applyPowerUp(type) {
        if (type === 'SHIELD') this.hasShield = true;
        else if (type === 'AERO') this.aeroTimer = 8.0;
        else if (type === 'MAGNET') this.magnetTimer = 10.0;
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
            return 'SHIELD';
        }
        const arch = this.getArchetype();
        if (arch.id === 'TITAN' && this.titanGuardCooldown <= 0) {
            this.titanGuardCooldown = arch.guardCooldown;
            this.hazardInvulnTimer = 1.25;
            this.applyBounce(8.0);
            return 'TITAN_GUARD';
        }
        return false;
    }

    applyCustomization(cfg = {}) {
        this.customization = {
            ...this.customization,
            ...cfg,
        };
        if (this.suitMat && this.customization.suitColor) {
            this.suitMat.color.set(this.customization.suitColor);
        }
        if (this.trimMat && this.customization.trimColor) {
            this.trimMat.color.set(this.customization.trimColor);
            this.trimMat.emissive.set(this.customization.trimColor);
        }
        if (this.visorMat) {
            const vPreset = VISOR_FINISHES[this.customization.visorFinish] || VISOR_FINISHES.CYAN_CHROME;
            this.visorMat.color.setHex(vPreset.color);
            this.visorMat.emissive.setHex(vPreset.emissive);
            this.visorMat.emissiveIntensity = vPreset.emissiveIntensity;
            this.visorMat.metalness = vPreset.metalness;
            this.visorMat.roughness = vPreset.roughness;
        }
        this._syncArchetypeVisual();
        this._drawVisorFace();
    }

    _drawVisorFace() {
        if (!this.faceCanvas || !this.faceTex) return;
        const ctx = this.faceCanvas.getContext('2d');
        const W = this.faceCanvas.width;
        const H = this.faceCanvas.height;
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const style = FACE_STYLES[this.customization?.faceStyle] ? this.customization.faceStyle : 'CLASSIC_BOT';

        // Crisp dark backing halo for readability on light/gold visors
        const strokeGlow = (drawFn, width = 10) => {
            ctx.strokeStyle = 'rgba(2, 6, 23, 0.72)';
            ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
            ctx.lineWidth = width + 7;
            drawFn(true);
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
                ctx.arc(128, 72, 26, Math.PI * 0.15, Math.PI * 0.85);
                ctx.stroke();
            }, 9);
        } else if (style === 'FIERCE') {
            strokeGlow(() => {
                ctx.beginPath();
                ctx.moveTo(56, 36); ctx.lineTo(104, 54);
                ctx.moveTo(200, 36); ctx.lineTo(152, 54);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(84, 62, 11, 0, Math.PI * 2);
                ctx.arc(172, 62, 11, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(96, 94); ctx.quadraticCurveTo(128, 78, 160, 94);
                ctx.stroke();
            }, 9);
        } else if (style === 'COOL_SHADES') {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4;
            const roundRect = (x, y, w, h, r) => {
                ctx.beginPath();
                ctx.roundRect(x, y, w, h, r);
                ctx.fill();
                ctx.stroke();
            };
            roundRect(42, 34, 76, 40, 10);
            roundRect(138, 34, 76, 40, 10);
            ctx.fillRect(114, 48, 28, 10);
            ctx.strokeStyle = 'rgba(255,255,255,0.6)';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(54, 44); ctx.lineTo(74, 44);
            ctx.moveTo(150, 44); ctx.lineTo(170, 44);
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
        } else if (style === 'PIXEL_RETRO') {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
            ctx.fillRect(60, 32, 42, 42);
            ctx.fillRect(154, 32, 42, 42);
            ctx.fillRect(92, 84, 72, 22);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(66, 38, 30, 30);
            ctx.fillRect(160, 38, 30, 30);
            ctx.fillRect(98, 86, 12, 12);
            ctx.fillRect(110, 94, 36, 10);
            ctx.fillRect(146, 86, 12, 12);
        } else {
            // CLASSIC_BOT: sleek glowing pill eyes + chill smirk
            strokeGlow(() => {
                ctx.beginPath();
                ctx.roundRect(68, 38, 28, 40, 14);
                ctx.roundRect(160, 38, 28, 40, 14);
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(96, 94); ctx.quadraticCurveTo(128, 106, 160, 88);
                ctx.stroke();
            }, 8);
        }
        ctx.restore();
        this.faceTex.needsUpdate = true;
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
        this.respawnAnim = 1.0;
        this.resetPowerUps();

        if (faceTargetPos) {
            this.faceTarget(faceTargetPos, null);
        }

        const meta = this.gravity.getMetadata();
        this.coreMat.color.setHex(meta.color);
        this.guideMat.color.setHex(meta.color);
        this.syncVisuals(0);
    }

    setGravityDirection(directionId, flipAxis = null) {
        const oldUp = this.gravity.getTargetUp();
        const oldCenter = this.getCenter();

        const changed = this.gravity.setDirection(directionId, flipAxis);
        if (!changed) return false;

        const newUp = this.gravity.getTargetUp();
        // Pivot around character center so feet don't clip into adjacent geometry
        this.position.copy(oldCenter).addScaledVector(newUp, -this.halfHeight);

        // If direction changed away from current floor, clear ground lock cleanly
        if (oldUp.dot(newUp) < 0.9) {
            this.isGrounded = false;
            this.groundPlatform = null;
            this.coyoteTimer = 0;
        }

        const meta = this.gravity.getMetadata();
        this.coreMat.color.setHex(meta.color);
        this.guideMat.color.setHex(meta.color);
        return true;
    }

    applyBounce(bounceSpeed) {
        const up = this.gravity.getTargetUp();
        const verticalSpeed = this.velocity.dot(up);
        this.velocity.addScaledVector(up, bounceSpeed - verticalSpeed);
        this.isGrounded = false;
        this.groundPlatform = null;
        this.coyoteTimer = 0;
        this.landingSquash = -0.35; // stretch upward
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
            // Smooth variable jump height trim for crisp short hops vs full-arc jumps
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

        // 1. Carry player with moving / rotating ground platform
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

        // 2. Compute movement wish direction on current gravity tangent plane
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

        // Split velocity into vertical (along gravity) and tangential (along floor plane)
        const vUpScalar = this.velocity.dot(up);
        const vUp = this._vUp.copy(up).multiplyScalar(vUpScalar);
        const vTan = this._vTan.copy(this.velocity).sub(vUp);

        if (hasMoveInput) {
            // Sharp direction-reversal boost eliminates icy sliding feel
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
            // Crisp ground damping so player stops tightly on small platforms
            vTan.multiplyScalar(Math.exp(-this.groundFriction * dt));
            if (vTan.lengthSq() < 0.0025) vTan.set(0, 0, 0);
        } else {
            // Balanced air drag for controllable landings
            vTan.multiplyScalar(Math.exp(-1.5 * dt));
        }

        // Slow zone gently reduces excess tangential momentum even mid-air
        if (speedMult < 1.0 && vTan.lengthSq() > maxSpeed * maxSpeed) {
            const curLen = vTan.length();
            const newLen = THREE.MathUtils.lerp(curLen, maxSpeed, 1 - Math.exp(-10 * dt));
            vTan.multiplyScalar(newLen / curLen);
        }

        // Recombine & apply asymmetric gravity (slight apex hang when holding jump + crisp descent)
        this.velocity.copy(vTan).add(vUp);
        let gravScale = 1.0;
        if (!this.isGrounded) {
            if (vUpScalar < -0.5) gravScale = 1.22;
            else if (this.jumpHeld && Math.abs(vUpScalar) < 2.2) gravScale = 0.86;
        }
        this.velocity.addScaledVector(gAcc, dt * gravScale);

        // Clamp terminal fall speed to prevent tunneling
        const fallSpeed = -this.velocity.dot(up);
        if (fallSpeed > 28) {
            this.velocity.addScaledVector(up, fallSpeed - 28);
        }

        // 3. Coyote time & Jump buffer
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

        // 4. Integrate position & resolve capsule-OBB collisions iteratively
        this.position.addScaledVector(this.velocity, dt);
        const preLandingSpeed = -this.velocity.dot(up);
        const groundDotThresh = this.wasGrounded ? 0.48 : 0.58; // hysteresis stops edge flicker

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

            // Collide with & gently push PhysicsCubes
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

        // Immediate buffered jump on landing frame (zero 1-frame delay on wall/ceiling/floor landings!)
        if (this.isGrounded && this.jumpBufferTimer > 0) {
            executeJump();
        }

        // Landing event & squash feedback
        if (this.isGrounded && !this.wasGrounded && preLandingSpeed > 2.8) {
            this.landingSquash = Math.min(0.32, preLandingSpeed * 0.021);
            if (this.callbacks.onLand) {
                this.callbacks.onLand(this.position, up, preLandingSpeed);
            }
        }

        // Update contact drop-shadow directly along -up (helps judge landings on walls/ceilings & LOW quality)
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

        // 5. Smooth character yaw facing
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
        // Align group to gravity quaternion
        this.group.position.copy(this.position);
        this.group.quaternion.copy(this.gravity.currentQuat);

        // Apply character local yaw inside gravity space
        this.visualRoot.rotation.set(0, this.localYaw, 0);

        // Landing squash & stretch recovery
        if (Math.abs(this.landingSquash) > 0.005) {
            this.landingSquash *= Math.exp(-12 * dt);
        } else {
            this.landingSquash = 0;
        }
        const sy = 1 - this.landingSquash;
        const sxz = 1 + this.landingSquash * 0.55;
        this.visualRoot.scale.set(sxz, sy, sxz);

        // Respawn scale-in pulse
        if (this.respawnAnim > 0) {
            this.respawnAnim = Math.max(0, this.respawnAnim - dt * 2.5);
            const s = 1 - this.respawnAnim * 0.45;
            this.group.scale.setScalar(s);
        } else {
            this.group.scale.setScalar(1);
        }

        if (this.shieldMesh) {
            this.shieldMesh.visible = Boolean(this.hasShield);
            if (this.hasShield) {
                this.shieldMesh.rotation.y += dt * 1.4;
                this.shieldMesh.rotation.x += dt * 0.7;
            }
        }

        // Walk / Run / Jump limb animations
        if (this.isGrounded && isMoving) {
            const speed = isSprinting ? 16 : 11;
            this.walkCycle += dt * speed;
            const swing = Math.sin(this.walkCycle) * (isSprinting ? 0.78 : 0.55);
            this.leftLeg.rotation.x = swing;
            this.rightLeg.rotation.x = -swing;
            this.leftArm.rotation.x = -swing * 0.85;
            this.rightArm.rotation.x = swing * 0.85;
            this.visualRoot.position.y = Math.abs(Math.sin(this.walkCycle)) * 0.06;
        } else if (!this.isGrounded) {
            // Airborne pose
            this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.35, 10 * dt);
            this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.25, 10 * dt);
            this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -0.8, 10 * dt);
            this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -0.8, 10 * dt);
            this.visualRoot.position.y = 0;
        } else {
            // Idle breathing
            this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, 12 * dt);
            this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, 12 * dt);
            this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, 0, 12 * dt);
            this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, 0, 12 * dt);
            this.visualRoot.position.y = 0;
        }

        // Visual-only jetpack ignition animation on jump takeoff (zero physics boost)
        if (this.jumpBoostAnim > 0) {
            this.jumpBoostAnim = Math.max(0, this.jumpBoostAnim - dt * 1.9);
        }
        const inFast = activeZone && activeZone.type === 'FAST';
        const inSlow = activeZone && activeZone.type === 'SLOW';
        const boostPulse = this.jumpBoostAnim;
        this.flameMat.color.setHex(
            boostPulse > 0.1 ? 0x38bdf8 : (inFast ? 0xfb923c : (inSlow ? 0x818cf8 : 0x38bdf8))
        );
        const flicker = Math.random() * 0.38;
        const thrustScale = boostPulse > 0.05
            ? 1.85 + boostPulse * 1.25 + flicker
            : (inFast
                ? 1.4 + flicker
                : (!this.isGrounded ? 1.05 + flicker : (isMoving && isSprinting ? 0.65 : 0.22)));
        const widthScale = boostPulse > 0.05 ? 1.15 + boostPulse * 0.3 : 1.0;
        this.leftFlame.scale.set(widthScale, thrustScale, widthScale);
        this.rightFlame.scale.set(widthScale, thrustScale, widthScale);
        this.flameMat.opacity = boostPulse > 0.05 ? 0.96 : (inFast || !this.isGrounded ? 0.85 : (isSprinting ? 0.6 : 0.22));
        if (this.leftCoreFlame && this.rightCoreFlame) {
            const coreScale = thrustScale * 0.88;
            this.leftCoreFlame.scale.set(widthScale, coreScale, widthScale);
            this.rightCoreFlame.scale.set(widthScale, coreScale, widthScale);
            this.coreFlameMat.opacity = boostPulse > 0.05 ? 0.98 : (!this.isGrounded ? 0.72 : 0.15);
        }
        if (this.jetpackGlowRing) {
            this.jetpackGlowRing.material.opacity = boostPulse * 0.65;
            const rs = 0.85 + (1 - boostPulse) * 1.4;
            this.jetpackGlowRing.scale.set(rs, rs, 1);
        }
    }

    triggerJumpBoostVisual() {
        this.jumpBoostAnim = 1.0;
    }

    getJetpackWorldPos() {
        this._jetpackTmp.set(0, 0.68, 0.32);
        return this.visualRoot.localToWorld(this._jetpackTmp);
    }

    dispose() {
        this.scene.remove(this.group);
        if (this.faceTex) this.faceTex.dispose();
        if (this._blobShadow) {
            this.scene.remove(this._blobShadow);
            this._blobShadow.geometry.dispose();
            this._blobShadow.material.dispose();
        }
        this.group.traverse((child) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) child.material.dispose();
        });
    }
}
