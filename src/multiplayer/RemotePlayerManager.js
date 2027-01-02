import * as THREE from '../../vendor/three.module.min.js';
import { VISOR_FINISHES, buildExplorerRig } from '../core/PlayerController.js';

function createHoloGhostMaterial(colorHex, baseAlpha = 0.14, rimBoost = 0.82, scanFreq = 26.0) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(colorHex) },
            uRimColor: { value: new THREE.Color(0xe0f2fe) },
            uTime: { value: 0 },
            uOpacity: { value: 1.0 },
            uBaseAlpha: { value: baseAlpha },
            uRimBoost: { value: rimBoost },
            uScanFreq: { value: scanFreq },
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
            uniform vec3 uColor;
            uniform vec3 uRimColor;
            uniform float uTime;
            uniform float uOpacity;
            uniform float uBaseAlpha;
            uniform float uRimBoost;
            uniform float uScanFreq;
            varying vec3 vNormalView;
            varying vec3 vViewPos;
            varying vec3 vLocalPos;

            void main() {
                vec3 n = normalize(vNormalView);
                vec3 v = normalize(vViewPos + vec3(1e-5));
                float ndv = abs(dot(n, v));
                float fresnel = pow(max(0.0, 1.0 - ndv), 1.85);

                float scanWave = 0.72 + 0.28 * sin(vLocalPos.y * uScanFreq - uTime * 7.5);
                float sweep = pow(max(0.0, 0.5 + 0.5 * sin(vLocalPos.y * 3.8 - uTime * 2.6)), 8.0);

                float alpha = (uBaseAlpha + fresnel * uRimBoost + sweep * 0.26) * scanWave * uOpacity;
                alpha = clamp(alpha, 0.0, 0.92);

                vec3 col = mix(uColor, uRimColor, clamp(fresnel * 0.6 + sweep * 0.45, 0.0, 1.0));
                gl_FragColor = vec4(col * (1.05 + sweep * 0.35), alpha);
            }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
    });
}

/**
 * Renders interpolated, translucent pass-through holographic reflections (ghosts)
 * mirroring the exact Sprinter / Acrobat / Titan articulated astronaut silhouettes
 * and crisp sci-fi overhead progress nameplates for remote racers/duel rivals.
 * Ghosts NEVER collide physically with the local player.
 */
export class RemotePlayerManager {
    constructor(scene) {
        this.scene = scene;
        this.avatars = new Map(); // userId -> entry
        this._pulseClock = 0;
        this._prevPosTmp = new THREE.Vector3();
    }

    _drawNameplate(canvas, label, trimColor, statusText = '', characterId = 'SPRINTER') {
        const ctx = canvas.getContext('2d');
        const W = canvas.width;
        const H = canvas.height;
        ctx.clearRect(0, 0, W, H);

        const accent = trimColor || '#38bdf8';

        // Chamfered sci-fi HUD plate background
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(22, 10);
        ctx.lineTo(W - 14, 10);
        ctx.lineTo(W - 6, 22);
        ctx.lineTo(W - 22, H - 10);
        ctx.lineTo(14, H - 10);
        ctx.lineTo(6, H - 22);
        ctx.closePath();
        ctx.fillStyle = 'rgba(5, 11, 24, 0.84)';
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Corner accent brackets
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(16, 26); ctx.lineTo(22, 10); ctx.lineTo(42, 10);
        ctx.moveTo(W - 16, H - 26); ctx.lineTo(W - 22, H - 10); ctx.lineTo(W - 42, H - 10);
        ctx.stroke();

        // Subtle class micro-pill badge
        const clsTag = String(characterId || 'SPRINTER').toUpperCase().slice(0, 3);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(24, 22, 48, 22, 5);
        ctx.fill();
        ctx.fillStyle = '#020617';
        ctx.font = 'bold 12px Inter, Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(clsTag, 48, 33.5);

        // Explorer name
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 21px Inter, Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(label || 'RIVAL').toUpperCase().slice(0, 14), W * 0.56, statusText ? 30 : 41);

        // Status readout
        if (statusText) {
            ctx.fillStyle = accent;
            ctx.font = 'bold 14px Inter, Segoe UI, sans-serif';
            ctx.fillText(statusText, W * 0.56, 52);
        }
        ctx.restore();
    }

    _createNameSprite(label, trimColor, statusText = '', characterId = 'SPRINTER') {
        const canvas = document.createElement('canvas');
        canvas.width = 320;
        canvas.height = 82;
        this._drawNameplate(canvas, label, trimColor, statusText, characterId);

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthTest: false,
            opacity: 0.94,
        });
        const sprite = new THREE.Sprite(mat);
        sprite.scale.set(2.35, 0.60, 1);
        sprite.position.set(0, 2.42, 0);
        return { sprite, canvas, tex };
    }

    _createAvatar(playerInfo) {
        const group = new THREE.Group();
        const bodyRoot = new THREE.Group();
        group.add(bodyRoot);

        const accentHex = playerInfo.trimColor || '#38bdf8';
        const suitHex = playerInfo.suitColor || '#7dd3fc';
        const characterId = playerInfo.characterId || 'SPRINTER';
        const visorPreset = VISOR_FINISHES[playerInfo.visorFinish] || VISOR_FINISHES.CYAN_CHROME;

        const suitMat = createHoloGhostMaterial(suitHex, 0.14, 0.78, 24.0);
        const trimMat = createHoloGhostMaterial(accentHex, 0.28, 0.88, 30.0);
        const darkMat = createHoloGhostMaterial('#1e3a5f', 0.10, 0.52, 18.0);
        const visorMat = createHoloGhostMaterial(visorPreset.color, 0.34, 0.92, 34.0);
        const coreMat = new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
        });
        const classAccentMat = createHoloGhostMaterial(accentHex, 0.30, 0.95, 22.0);

        const rig = buildExplorerRig(
            {
                characterId,
                suitColor: suitHex,
                trimColor: accentHex,
                visorFinish: playerInfo.visorFinish || 'CYAN_CHROME',
                faceStyle: playerInfo.faceStyle || 'CLASSIC_BOT',
            },
            {
                mode: 'GHOST',
                materials: { suitMat, trimMat, darkMat, visorMat, coreMat, classAccentMat },
            }
        );
        bodyRoot.add(rig.root);

        // Grounded holographic projection ring at feet (y = 0.04)
        const haloMat = new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.45,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        const haloRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.62, 24), haloMat);
        haloRing.rotation.x = -Math.PI * 0.5;
        haloRing.position.y = 0.04;
        bodyRoot.add(haloRing);

        const outerTickMat = new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.72, 6), outerTickMat);
        outerRing.rotation.x = -Math.PI * 0.5;
        outerRing.position.y = 0.045;
        bodyRoot.add(outerRing);

        const labelObj = this._createNameSprite(
            playerInfo.explorerName || playerInfo.username,
            accentHex,
            'GHOST',
            characterId
        );
        group.add(labelObj.sprite);

        const startPos = Array.isArray(playerInfo.pos) && playerInfo.pos.length === 3
            ? playerInfo.pos
            : [0, 0, 2];
        group.position.set(startPos[0], startPos[1], startPos[2]);
        group.userData.isGhost = true;
        group.userData.passThrough = true;
        this.scene.add(group);

        return {
            group,
            bodyRoot,
            rig,
            haloRing,
            outerRing,
            holoMats: [suitMat, trimMat, darkMat, visorMat, classAccentMat],
            basicMats: [coreMat, haloMat, outerTickMat],
            baseBasicOpacities: [0.78, 0.45, 0.28],
            labelName: playerInfo.explorerName || playerInfo.username,
            trimColor: accentHex,
            characterId,
            labelObj,
            lastStatusText: 'GHOST',
            respawning: false,
            eliminated: false,
            targetPos: new THREE.Vector3(startPos[0], startPos[1], startPos[2]),
            targetQuat: new THREE.Quaternion(...(playerInfo.quat || [0, 0, 0, 1])),
            connected: Boolean(playerInfo.connected),
            walkCycle: Math.random() * Math.PI * 2,
            wingFlare: 0.08,
        };
    }

    syncPlayers(players = [], localUserId, isFinite = true) {
        const seen = new Set();
        for (const p of players) {
            if (p.userId === localUserId) continue;
            seen.add(p.userId);
            let entry = this.avatars.get(p.userId);
            if (!entry) {
                entry = this._createAvatar(p);
                this.avatars.set(p.userId, entry);
            } else if (p.characterId && p.characterId !== entry.characterId) {
                entry.characterId = p.characterId;
                entry.rig.syncArchetype(p.characterId);
                this._drawNameplate(entry.labelObj.canvas, entry.labelName, entry.trimColor, entry.lastStatusText, entry.characterId);
                entry.labelObj.tex.needsUpdate = true;
            }
            if (Array.isArray(p.pos) && p.pos.length === 3) {
                entry.targetPos.set(p.pos[0], p.pos[1], p.pos[2]);
            }
            if (Array.isArray(p.quat) && p.quat.length === 4) {
                entry.targetQuat.set(p.quat[0], p.quat[1], p.quat[2], p.quat[3]);
            }
            entry.connected = Boolean(p.connected);
            entry.respawning = Boolean(p.respawning);
            entry.eliminated = Boolean(p.eliminated);
            entry.group.visible = !p.forfeited;

            let statusText = 'GHOST';
            if (p.finished) statusText = `FINISH #${p.finishRank || '?'}`;
            else if (p.eliminated) statusText = `OUT • ${Math.round(p.distance || p.progress || 0)}m`;
            else if (p.respawning) statusText = 'RESPAWNING...';
            else if (!isFinite) statusText = `${Math.round(p.distance || p.progress || 0)}m`;
            else statusText = `${Math.round(p.progress || 0)}%`;

            if (statusText !== entry.lastStatusText) {
                entry.lastStatusText = statusText;
                this._drawNameplate(entry.labelObj.canvas, entry.labelName, entry.trimColor, statusText, entry.characterId);
                entry.labelObj.tex.needsUpdate = true;
            }
        }

        for (const [uid, entry] of this.avatars.entries()) {
            if (!seen.has(uid)) {
                this.disposeAvatar(entry);
                this.avatars.delete(uid);
            }
        }
    }

    update(dt) {
        const safeDt = Math.max(0.0001, Math.min(dt || 0.016, 0.1));
        this._pulseClock += safeDt;
        const alpha = Math.min(1, safeDt * 16);
        const pulse = 0.88 + Math.sin(this._pulseClock * 4.2) * 0.12;
        const blend = Math.min(1, safeDt * 12);

        for (const entry of this.avatars.values()) {
            this._prevPosTmp.copy(entry.group.position);
            entry.group.position.lerp(entry.targetPos, alpha);
            entry.bodyRoot.quaternion.slerp(entry.targetQuat, alpha);

            const dx = entry.group.position.x - this._prevPosTmp.x;
            const dy = entry.group.position.y - this._prevPosTmp.y;
            const dz = entry.group.position.z - this._prevPosTmp.z;
            const horizSpeed = Math.sqrt(dx * dx + dz * dz) / safeDt;
            const vertSpeed = dy / safeDt;

            const stateScale = entry.eliminated
                ? 0.28
                : (entry.respawning ? 0.38 + Math.sin(this._pulseClock * 18) * 0.24 : pulse);

            for (let i = 0; i < entry.holoMats.length; i++) {
                entry.holoMats[i].uniforms.uTime.value = this._pulseClock;
                entry.holoMats[i].uniforms.uOpacity.value = Math.max(0.12, Math.min(1.0, stateScale));
            }
            for (let i = 0; i < entry.basicMats.length; i++) {
                entry.basicMats[i].opacity = Math.max(0.08, Math.min(0.9, entry.baseBasicOpacities[i] * stateScale));
            }

            if (entry.haloRing) {
                const s = 0.94 + Math.sin(this._pulseClock * 3.8) * 0.1;
                entry.haloRing.scale.set(s, s, 1);
            }
            if (entry.outerRing) {
                entry.outerRing.rotation.z = this._pulseClock * 1.1;
            }

            // Procedural running / idle / airborne animation on the articulated ghost rig
            const rig = entry.rig;
            const isAirborne = Math.abs(vertSpeed) > 2.2 && Math.abs(vertSpeed) < 40;
            let pelvisY = 0.78;
            let torsoPitch = 0, torsoTwist = 0;
            let legLX = 0, legRX = 0, kneeL = 0, kneeR = 0;
            let armLX = 0, armRX = 0, elbowL = 0.22, elbowR = 0.22;
            let wingTarget = 0.08;

            if (isAirborne) {
                legLX = 0.45; legRX = -0.3;
                kneeL = -0.68; kneeR = -0.45;
                armLX = 0.9; armRX = -0.5;
                elbowL = 0.55; elbowR = 0.55;
                torsoPitch = -0.14;
                wingTarget = 0.92;
            } else if (horizSpeed > 0.65) {
                const sprinting = horizSpeed > 8.2;
                entry.walkCycle += safeDt * (sprinting ? 14.5 : 10.2);
                const s = Math.sin(entry.walkCycle);
                const c = Math.cos(entry.walkCycle);
                const stride = sprinting ? 0.80 : 0.56;
                legLX = s * stride;
                legRX = -s * stride;
                kneeL = -Math.max(0.06, -c * (sprinting ? 0.95 : 0.62) + 0.16);
                kneeR = -Math.max(0.06, c * (sprinting ? 0.95 : 0.62) + 0.16);
                armLX = -s * (sprinting ? 0.85 : 0.58);
                armRX = s * (sprinting ? 0.85 : 0.58);
                elbowL = sprinting ? 0.95 : 0.48;
                elbowR = sprinting ? 0.95 : 0.48;
                torsoPitch = sprinting ? -0.24 : -0.10;
                torsoTwist = -s * 0.16;
                pelvisY = 0.78 + Math.abs(s) * 0.045;
                wingTarget = sprinting ? 0.42 : 0.18;
            } else {
                const breath = Math.sin(this._pulseClock * 2.3);
                pelvisY = 0.78 + breath * 0.012;
                torsoPitch = -breath * 0.02;
                wingTarget = 0.10;
            }

            rig.pelvisGroup.position.y = THREE.MathUtils.lerp(rig.pelvisGroup.position.y, pelvisY, blend);
            rig.upperBodyPivot.rotation.x = THREE.MathUtils.lerp(rig.upperBodyPivot.rotation.x, torsoPitch, blend);
            rig.upperBodyPivot.rotation.y = THREE.MathUtils.lerp(rig.upperBodyPivot.rotation.y, torsoTwist, blend);
            rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, legLX, blend);
            rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, legRX, blend);
            rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, kneeL, blend);
            rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, kneeR, blend);
            rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, armLX, blend);
            rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, armRX, blend);
            rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, elbowL, blend);
            rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, elbowR, blend);

            entry.wingFlare = THREE.MathUtils.lerp(entry.wingFlare, wingTarget, blend);
            if (rig.acrobatWings?.leftUpper) {
                const wf = entry.wingFlare;
                rig.acrobatWings.leftUpper.rotation.y = 0.62 - wf * 0.50;
                rig.acrobatWings.rightUpper.rotation.y = -0.62 + wf * 0.50;
                rig.acrobatWings.leftLower.rotation.y = 0.56 - wf * 0.44;
                rig.acrobatWings.rightLower.rotation.y = -0.56 + wf * 0.44;
            }
        }
    }

    disposeAvatar(entry) {
        this.scene.remove(entry.group);
        if (entry.rig) entry.rig.dispose();
        entry.holoMats.forEach((m) => m.dispose());
        entry.basicMats.forEach((m) => m.dispose());
        if (entry.haloRing?.geometry) entry.haloRing.geometry.dispose();
        if (entry.outerRing?.geometry) entry.outerRing.geometry.dispose();
        if (entry.labelObj?.sprite) {
            if (entry.labelObj.tex) entry.labelObj.tex.dispose();
            if (entry.labelObj.sprite.material) entry.labelObj.sprite.material.dispose();
        }
    }

    clear() {
        for (const entry of this.avatars.values()) {
            this.disposeAvatar(entry);
        }
        this.avatars.clear();
    }
}
