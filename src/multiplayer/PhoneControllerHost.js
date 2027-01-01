/**
 * PC-side host client for Phone-as-Controller pairing & live WebSocket input ingestion.
 * Pairs a single short-lived QR session directly to this browser instance, enforcing
 * per-player isolation in multiplayer and clean fallback to keyboard + mouse.
 */
export class PhoneControllerHost {
    constructor({ baseUrl = '', onStatusChange, onJumpStart, onJumpEnd, onShift, onManualGravity, onView, onPause, onLook }) {
        this.baseUrl = baseUrl.replace(/\/$/, '');
        this.onStatusChange = onStatusChange;
        this.onJumpStart = onJumpStart;
        this.onJumpEnd = onJumpEnd;
        this.onShift = onShift;
        this.onManualGravity = onManualGravity;
        this.onView = onView;
        this.onPause = onPause;
        this.onLook = onLook;

        this.ws = null;
        this.session = null;
        this.phoneConnected = false;

        this.inputState = {
            analogX: 0,
            analogY: 0,
            sprint: false,
        };
    }

    setBaseUrl(url) {
        this.baseUrl = String(url || '').replace(/\/$/, '');
    }

    _hasServerEndpoint() {
        if (this.baseUrl) return true;
        const host = (window.location.hostname || '').toLowerCase();
        if (
            window.location.protocol === 'file:'
            || host === 'gravityshift.local'
            || host.endsWith('.github.io')
            || host.endsWith('.vercel.app')
            || host.endsWith('.is-a.dev')
            || host.endsWith('.amplifyapp.com')
            || host.endsWith('.netlify.app')
            || host.endsWith('.pages.dev')
        ) {
            return false;
        }
        return true;
    }

    _wsOrigin() {
        const origin = this.baseUrl || window.location.origin;
        return origin.replace(/^http/i, 'ws');
    }

    async createPairingSession() {
        this.closeSession();
        if (!this._hasServerEndpoint()) {
            throw new Error(
                'Wi-Fi QR requires the local PC server (static sites like Vercel/GitHub Pages have no WebSocket relay). Use Bluetooth Controller from the APK directly with Vercel, or open http://127.0.0.1:8080 for Wi-Fi QR.'
            );
        }
        let res;
        try {
            res = await fetch(`${this.baseUrl}/api/controller/pair`, {
                method: 'POST',
                credentials: this.baseUrl ? 'include' : 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'gravity-shift-client',
                },
                body: '{}',
            });
        } catch {
            throw new Error(
                `Cannot reach pairing server (${this.baseUrl || window.location.origin}). Start "python serve.py" on your PC and check Wi-Fi.`
            );
        }
        let data = {};
        try {
            data = await res.json();
        } catch {
            data = {};
        }
        if (!res.ok) {
            if (res.status === 404 || res.status === 405 || res.status === 403) {
                throw new Error(
                    data.detail || 'Pairing API unavailable on this host. Run "python serve.py" on PC and enter its http://<LAN-IP>:8080 URL in Settings.'
                );
            }
            throw new Error(data.detail || `Could not create phone pairing session (${res.status}).`);
        }
        this.session = data;
        this.phoneConnected = false;
        this._openHostWs();
        return data;
    }

    _openHostWs() {
        if (!this.session) return;
        const url = `${this._wsOrigin()}/ws/controller-host/${encodeURIComponent(this.session.code)}?hostSecret=${encodeURIComponent(this.session.hostSecret)}`;
        try {
            this.ws = new WebSocket(url);
        } catch {
            this.onStatusChange?.({
                phoneConnected: false,
                code: this.session?.code || '',
                error: 'Could not open pairing WebSocket.',
            });
            return;
        }

        this.ws.onmessage = (evt) => {
            let msg;
            try {
                msg = JSON.parse(evt.data);
            } catch {
                return;
            }
            if (msg.type === 'host_ready' || msg.type === 'status') {
                this.phoneConnected = Boolean(msg.phoneConnected);
                if (!this.phoneConnected) this._zeroInputs();
                this.onStatusChange?.({
                    phoneConnected: this.phoneConnected,
                    code: this.session?.code || '',
                });
            } else if (msg.type === 'remote_input') {
                this.inputState.analogX = Number(msg.moveX) || 0;
                this.inputState.analogY = Number(msg.moveY) || 0;
                this.inputState.sprint = Boolean(msg.sprint);

                const dx = Number(msg.lookDx) || 0;
                const dy = Number(msg.lookDy) || 0;
                if (dx !== 0 || dy !== 0) this.onLook?.(dx, dy);
                if (msg.jump) this.onJumpStart?.();
                if (msg.jumpRelease) this.onJumpEnd?.();
                if (msg.gravityDir) this.onManualGravity?.(msg.gravityDir);
                if (msg.shift || msg.action) this.onShift?.();
                if (msg.view) this.onView?.();
                if (msg.pause) this.onPause?.();
            }
        };

        this.ws.onerror = () => {
            this.phoneConnected = false;
            this._zeroInputs();
            this.onStatusChange?.({
                phoneConnected: false,
                code: this.session?.code || '',
                error: 'Pairing WebSocket connection failed. Check Wi-Fi / firewall on port 8080.',
            });
        };

        this.ws.onclose = () => {
            this.phoneConnected = false;
            this._zeroInputs();
            this.onStatusChange?.({ phoneConnected: false, code: this.session?.code || '' });
        };
    }

    disconnectPhone() {
        this._zeroInputs();
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'disconnect_phone' }));
        }
        this.phoneConnected = false;
        this.onStatusChange?.({ phoneConnected: false, code: this.session?.code || '' });
    }

    closeSession() {
        this._zeroInputs();
        this.phoneConnected = false;
        if (this.ws) {
            try {
                this.ws.close(1000, 'Host closed pairing');
            } catch {
                // Ignore
            }
            this.ws = null;
        }
        this.session = null;
    }

    _zeroInputs() {
        this.inputState.analogX = 0;
        this.inputState.analogY = 0;
        this.inputState.sprint = false;
    }

    getMovementState() {
        if (!this.phoneConnected) {
            return { analogX: 0, analogY: 0, sprint: false };
        }
        return this.inputState;
    }
}
