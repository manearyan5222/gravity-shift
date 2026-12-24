/**
 * Real-time WebSocket + REST client for authoritative 2-4 player online races.
 */
export class MultiplayerClient {
    constructor(handlers = {}, accountClient = null) {
        this.handlers = handlers;
        this.accountClient = accountClient;
        this.ws = null;
        this.room = null;
        this.youUserId = null;
        this.intentionalClose = false;
        this.reconnectTimer = null;
        this.lastSendTime = 0;
    }

    _hasRemoteEndpoint() {
        if (this.accountClient && typeof this.accountClient._hasRemoteEndpoint === 'function') {
            return this.accountClient._hasRemoteEndpoint();
        }
        const host = (window.location.hostname || '').toLowerCase();
        return !(
            window.location.protocol === 'file:'
            || host === 'gravityshift.local'
            || host.endsWith('.itch.zone')
            || host.endsWith('.itch.io')
            || host.endsWith('.github.io')
            || host.endsWith('.netlify.app')
            || host.endsWith('.pages.dev')
        );
    }

    async _api(path, options = {}) {
        const base = this.accountClient ? this.accountClient.baseUrl : '';
        if (!this._hasRemoteEndpoint()) {
            const err = new Error(
                'Online multiplayer server is not connected on this host. Play Offline Ghost Rival right below, or set your Server URL in Settings.'
            );
            err.offlineHost = true;
            throw err;
        }
        const headers = this.accountClient
            ? this.accountClient.getAuthHeaders()
            : { 'Content-Type': 'application/json', 'X-Requested-With': 'gravity-shift-client' };
        let res;
        try {
            res = await fetch(`${base}${path}`, {
                credentials: base ? 'include' : 'same-origin',
                headers: {
                    ...headers,
                    ...(options.headers || {}),
                },
                ...options,
            });
        } catch {
            throw new Error(
                `Cannot reach multiplayer server (${base || window.location.origin}). Make sure "python serve.py" is running and both devices are on the same Wi-Fi.`
            );
        }
        let data = {};
        try {
            data = await res.json();
        } catch {
            data = {};
        }
        if (!res.ok) {
            if (res.status === 401) {
                throw new Error('Please sign in with an online account (not Offline Local Pilot) to join online races.');
            }
            if (res.status === 404 || res.status === 405 || res.status === 403) {
                throw new Error(data.detail || 'Online server endpoint unavailable here. Use Offline Ghost Rival below or set your Server URL in Settings.');
            }
            throw new Error(data.detail || `Multiplayer error (${res.status})`);
        }
        return data;
    }

    async listRooms() {
        const data = await this._api('/api/multiplayer/rooms', { method: 'GET' });
        return data.rooms || [];
    }

    async createRoom(isPublic = false, trackMode = 'SPEEDWAY', maxPlayers = 4) {
        const data = await this._api('/api/multiplayer/rooms', {
            method: 'POST',
            body: JSON.stringify({ isPublic, trackMode, maxPlayers }),
        });
        await this.connectToRoom(data.room.code);
        return data.room;
    }

    async joinRoom(code) {
        const clean = String(code || '').trim().toUpperCase();
        const data = await this._api(`/api/multiplayer/rooms/${encodeURIComponent(clean)}/join`, {
            method: 'POST',
        });
        await this.connectToRoom(data.room.code);
        return data.room;
    }

    async quickMatch(trackMode = 'BASIC') {
        const data = await this._api('/api/multiplayer/matchmake', {
            method: 'POST',
            body: JSON.stringify({ trackMode }),
        });
        await this.connectToRoom(data.room.code);
        return data.room;
    }

    async connectToRoom(code) {
        this.disconnect(false);
        this.intentionalClose = false;
        clearTimeout(this.reconnectTimer);

        const ticketData = await this._api('/api/multiplayer/ws-ticket', { method: 'POST' });
        this.youUserId = ticketData.userId;

        const base = this.accountClient && this.accountClient.baseUrl
            ? new URL(this.accountClient.baseUrl)
            : window.location;
        const proto = base.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${proto}//${base.host}/ws/multiplayer/${encodeURIComponent(code)}?ticket=${encodeURIComponent(ticketData.ticket)}`;

        return new Promise((resolve, reject) => {
            const ws = new WebSocket(wsUrl);
            this.ws = ws;
            let settled = false;

            ws.onopen = () => {
                // Welcome message carries full authoritative snapshot
            };

            ws.onmessage = (ev) => {
                let msg;
                try {
                    msg = JSON.parse(ev.data);
                } catch {
                    return;
                }
                if (msg.type === 'welcome') {
                    this.youUserId = msg.youUserId;
                    this.room = msg.room;
                    if (!settled) {
                        settled = true;
                        resolve(msg.room);
                    }
                    if (this.handlers.onRoomUpdate) this.handlers.onRoomUpdate(msg.room);
                    return;
                }
                if (msg.type === 'room_state') {
                    this.room = msg.room;
                    if (this.handlers.onRoomUpdate) this.handlers.onRoomUpdate(msg.room);
                    return;
                }
                if (msg.type === 'countdown') {
                    this.room = msg.room;
                    if (this.handlers.onCountdown) this.handlers.onCountdown(msg.seconds, msg.room);
                    return;
                }
                if (msg.type === 'race_start') {
                    this.room = msg.room;
                    if (this.handlers.onRaceStart) this.handlers.onRaceStart(msg.room);
                    return;
                }
                if (msg.type === 'race_positions') {
                    if (this.room) this.room.players = msg.players;
                    if (this.handlers.onPositions) this.handlers.onPositions(msg.players);
                    return;
                }
                if (msg.type === 'player_finished') {
                    this.room = msg.room;
                    if (this.handlers.onPlayerFinished) this.handlers.onPlayerFinished(msg);
                    return;
                }
                if (msg.type === 'player_respawning') {
                    this.room = msg.room;
                    if (this.handlers.onPlayerRespawning) this.handlers.onPlayerRespawning(msg);
                    return;
                }
                if (msg.type === 'player_eliminated') {
                    this.room = msg.room;
                    if (this.handlers.onPlayerEliminated) this.handlers.onPlayerEliminated(msg);
                    return;
                }
                if (msg.type === 'race_finished') {
                    this.room = msg.room;
                    if (this.handlers.onRaceFinished) this.handlers.onRaceFinished(msg);
                    return;
                }
                if (msg.type === 'correction') {
                    if (this.handlers.onCorrection) this.handlers.onCorrection(msg);
                    return;
                }
                if (msg.type === 'notice') {
                    if (this.handlers.onNotice) this.handlers.onNotice(msg);
                    return;
                }
                if (msg.type === 'error') {
                    const err = new Error(msg.message || 'Multiplayer connection error');
                    if (!settled) {
                        settled = true;
                        reject(err);
                    } else if (this.handlers.onError) {
                        this.handlers.onError(err);
                    }
                }
            };

            ws.onerror = () => {
                if (!settled) {
                    settled = true;
                    reject(new Error('WebSocket connection failed.'));
                }
            };

            ws.onclose = () => {
                const activeCode = this.room?.code;
                const status = this.room?.status;
                this.ws = null;
                if (!this.intentionalClose && activeCode && (status === 'RACING' || status === 'COUNTDOWN')) {
                    if (this.handlers.onNotice) {
                        this.handlers.onNotice({ level: 'warn', message: 'Connection lost — attempting reconnect...' });
                    }
                    this.reconnectTimer = setTimeout(() => {
                        this.connectToRoom(activeCode).catch(() => {});
                    }, 1800);
                }
            };
        });
    }

    setReady(ready) {
        this._send({ type: 'ready', ready: Boolean(ready) });
    }

    startRace() {
        this._send({ type: 'start_race' });
    }

    sendPlayerState({ pos, quat, gravity, respawn = false }) {
        const now = performance.now();
        if (!respawn && now - this.lastSendTime < 50) return; // Cap at ~20Hz (always flush respawn immediately)
        this.lastSendTime = now;
        this._send({
            type: 'state',
            pos: [Number(pos.x.toFixed(3)), Number(pos.y.toFixed(3)), Number(pos.z.toFixed(3))],
            quat: [
                Number(quat.x.toFixed(4)),
                Number(quat.y.toFixed(4)),
                Number(quat.z.toFixed(4)),
                Number(quat.w.toFixed(4)),
            ],
            gravity,
            respawn: Boolean(respawn),
        });
    }

    sendPlayerDied(reason = 'OUT OF BOUNDS') {
        this._send({
            type: 'player_died',
            reason: String(reason || 'OUT OF BOUNDS').slice(0, 48),
        });
    }

    leaveRoom() {
        this._send({ type: 'leave' });
        this.disconnect(true);
    }

    disconnect(clearRoom = true) {
        this.intentionalClose = true;
        clearTimeout(this.reconnectTimer);
        if (this.ws) {
            try {
                this.ws.close();
            } catch {
                // Ignore
            }
            this.ws = null;
        }
        if (clearRoom) {
            this.room = null;
        }
    }

    _send(obj) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            try {
                this.ws.send(JSON.stringify(obj));
            } catch {
                // Ignore
            }
        }
    }
}
