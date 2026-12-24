import * as THREE from '../../vendor/three.module.min.js';
import { VISOR_FINISHES } from '../core/PlayerController.js';

/**
 * Renders interpolated, translucent pass-through holographic reflections (ghosts)
 * and overhead progress nameplates for remote racers/duel rivals.
 * Ghosts NEVER collide physically with the local player.
 */
export class RemotePlayerManager {
    constructor(scene) {
        this.scene = scene;
        this.avatars = new Map(); // userId -> entry
        this._pulseClock = 0;
    }

    _drawNameplate(canvas, label, trimColor, statusText = '') {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, 288, 72);

        ctx.fillStyle = 'rgba(7, 13, 28, 0.78)';
        ctx.beginPath();
        ctx.roundRect(10, 10, 268, 52, 14);
        ctx.fill();

        ctx.strokeStyle = trimColor || '#38bdf8';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 21px Inter, Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(label).toUpperCase().slice(0, 16), 144, statusText ? 28 : 37);

        if (statusText) {
            ctx.fillStyle = trimColor || '#7dd3fc';
            ctx.font = 'bold 14px Inter, Segoe UI, sans-serif';
            ctx.fillText(statusText, 144, 48);
        }
    }

    _createNameSprite(label, trimColor, statusText = '') {
        const canvas = document.createElement('canvas');
        canvas.width = 288;
        canvas.height = 72;
        this._drawNameplate(canvas, label, trimColor, statusText);

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthTest: false,
            opacity: 0.92,
        });
        const sprite = new THREE.Sprite(mat);
        sprite.scale.set(2.15, 0.54, 1);
        sprite.position.set(0, 1.55, 0);
        return { sprite, canvas, tex };
    }

    _createAvatar(playerInfo) {
        const group = new THREE.Group();
        const bodyRoot = new THREE.Group();
        group.add(bodyRoot);

        const accentHex = playerInfo.trimColor || '#38bdf8';
        const suitMat = new THREE.MeshStandardMaterial({
            color: playerInfo.suitColor || '#7dd3fc',
            emissive: accentHex,
            emissiveIntensity: 0.42,
            metalness: 0.2,
            roughness: 0.35,
            transparent: true,
            opacity: 0.44,
            depthWrite: false,
        });
        const trimMat = new THREE.MeshStandardMaterial({
            color: accentHex,
            emissive: accentHex,
            emissiveIntensity: 0.95,
            metalness: 0.3,
            roughness: 0.2,
            transparent: true,
            opacity: 0.56,
            depthWrite: false,
        });
        const visorPreset = VISOR_FINISHES[playerInfo.visorFinish] || VISOR_FINISHES.CYAN_CHROME;
        const visorMat = new THREE.MeshPhysicalMaterial({
            color: visorPreset.color,
            emissive: visorPreset.emissive,
            emissiveIntensity: 0.65,
            metalness: 0.8,
            roughness: 0.1,
            transparent: true,
            opacity: 0.58,
            depthWrite: false,
        });

        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.28), suitMat);
        torso.position.y = 0.12;

        const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.16), trimMat);
        backpack.position.set(0, 0.14, 0.19);

        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), suitMat);
        helmet.position.y = 0.58;

        const visor = new THREE.Mesh(
            new THREE.SphereGeometry(0.19, 14, 12, Math.PI * 0.65, Math.PI * 0.7, Math.PI * 0.25, Math.PI * 0.45),
            visorMat
        );
        visor.position.set(0, 0.58, -0.05);

        const legGeo = new THREE.BoxGeometry(0.15, 0.52, 0.17);
        const legL = new THREE.Mesh(legGeo, suitMat);
        legL.position.set(-0.12, -0.34, 0);
        const legR = new THREE.Mesh(legGeo, suitMat);
        legR.position.set(0.12, -0.34, 0);

        // Translucent glowing halo ring so the ghost reflection stands out at any distance
        const haloMat = new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.42,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        const haloRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 24), haloMat);
        haloRing.rotation.x = -Math.PI / 2;
        haloRing.position.y = -0.58;

        bodyRoot.add(torso, backpack, helmet, visor, legL, legR, haloRing);

        const labelObj = this._createNameSprite(
            playerInfo.explorerName || playerInfo.username,
            accentHex,
            'GHOST'
        );
        group.add(labelObj.sprite);

        if (playerInfo.pos) {
            group.position.set(...playerInfo.pos);
        }
        group.userData.isGhost = true;
        group.userData.passThrough = true;
        this.scene.add(group);

        return {
            group,
            bodyRoot,
            haloRing,
            ghostMats: [suitMat, trimMat, visorMat, haloMat],
            baseOpacities: [0.44, 0.56, 0.58, 0.42],
            labelName: playerInfo.explorerName || playerInfo.username,
            trimColor: accentHex,
            labelObj,
            lastStatusText: 'GHOST',
            respawning: false,
            eliminated: false,
            targetPos: new THREE.Vector3(...(playerInfo.pos || [0, 0.7, 2])),
            targetQuat: new THREE.Quaternion(...(playerInfo.quat || [0, 0, 0, 1])),
            connected: playerInfo.connected,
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
                this._drawNameplate(entry.labelObj.canvas, entry.labelName, entry.trimColor, statusText);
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
        this._pulseClock += dt;
        const alpha = Math.min(1, dt * 16);
        const pulse = 0.88 + Math.sin(this._pulseClock * 4.5) * 0.12;
        for (const entry of this.avatars.values()) {
            entry.group.position.lerp(entry.targetPos, alpha);
            entry.bodyRoot.quaternion.slerp(entry.targetQuat, alpha);
            const stateScale = entry.eliminated ? 0.35 : (entry.respawning ? 0.45 + Math.sin(this._pulseClock * 16) * 0.2 : pulse);
            for (let i = 0; i < entry.ghostMats.length; i++) {
                entry.ghostMats[i].opacity = Math.max(0.12, Math.min(0.85, entry.baseOpacities[i] * stateScale));
            }
            if (entry.haloRing) {
                const s = 0.92 + Math.sin(this._pulseClock * 3.8) * 0.12;
                entry.haloRing.scale.set(s, s, 1);
            }
        }
    }

    disposeAvatar(entry) {
        this.scene.remove(entry.group);
        entry.group.traverse((obj) => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (obj.material.map) obj.material.map.dispose();
                obj.material.dispose();
            }
        });
    }

    clear() {
        for (const entry of this.avatars.values()) {
            this.disposeAvatar(entry);
        }
        this.avatars.clear();
    }
}
