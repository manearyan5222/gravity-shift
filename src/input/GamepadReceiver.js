/**
 * Polls the browser Gamepad API (navigator.getGamepads()) with zero extra timers or dependencies.
 * Supports:
 *   1. Native GRAVITY SHIFT Android Bluetooth HID Gamepad (BtGamepadBridge.java, Report ID 1)
 *      - Axes: [0]=MoveX, [1]=MoveY, [2]=LookX, [3]=LookY
 *      - Buttons: 0=Jump, 1=DOWN, 2=View, 3=UP, 4=LEFT, 5=RIGHT, 6=FWD, 7=BACK,
 *                 8=Sprint, 9=Pause, 10=Action
 *   2. Standard W3C Xbox/PS/Bluetooth controllers (mapping === 'standard')
 *      - Left stick Move, Right stick Look, A=Jump, B=DOWN, Y=UP, X=View,
 *        D-Pad=LEFT/RIGHT/FWD/BACK, LB/RB=Sprint, Start=Pause
 */
const DEADZONE = 0.16;

function dz(val) {
    if (!Number.isFinite(val)) return 0;
    const a = Math.abs(val);
    if (a < DEADZONE) return 0;
    return Math.sign(val) * Math.min(1, (a - DEADZONE) / (1 - DEADZONE));
}

export class GamepadReceiver {
    constructor(handlers = {}) {
        this.handlers = handlers;
        this._prevButtons = new Uint8Array(24);
        this._activeIndex = -1;
        this._moveX = 0;
        this._moveY = 0;
        this._sprint = false;
        this._jumpHeld = false;
        this._stateOut = { analogX: 0, analogY: 0, sprint: false };

        window.addEventListener('gamepadconnected', (e) => {
            const gp = e.gamepad;
            if (this._activeIndex === -1 && gp) {
                this._activeIndex = gp.index;
                this._prevButtons.fill(0);
                this.handlers.onConnect?.(gp.id || 'Gamepad');
            }
        });
        window.addEventListener('gamepaddisconnected', (e) => {
            if (e.gamepad && e.gamepad.index === this._activeIndex) {
                this._activeIndex = -1;
                this.resetState();
                this.handlers.onDisconnect?.();
            }
        });
    }

    resetState() {
        this._moveX = 0;
        this._moveY = 0;
        this._sprint = false;
        if (this._jumpHeld) {
            this._jumpHeld = false;
            this.handlers.onJumpEnd?.();
        }
        this._prevButtons.fill(0);
    }

    getMovementState() {
        this._stateOut.analogX = this._moveX;
        this._stateOut.analogY = this._moveY;
        this._stateOut.sprint = this._sprint;
        return this._stateOut;
    }

    _pickGamepad() {
        if (typeof navigator.getGamepads !== 'function') return null;
        const pads = navigator.getGamepads();
        if (!pads) return null;
        if (this._activeIndex >= 0 && pads[this._activeIndex]?.connected) {
            return pads[this._activeIndex];
        }
        for (let i = 0; i < pads.length; i++) {
            if (pads[i] && pads[i].connected) {
                this._activeIndex = pads[i].index;
                this._prevButtons.fill(0);
                this.handlers.onConnect?.(pads[i].id || 'Gamepad');
                return pads[i];
            }
        }
        return null;
    }

    _pressed(gp, idx) {
        const b = gp.buttons && gp.buttons[idx];
        return Boolean(b && (b.pressed || b.value > 0.5));
    }

    poll(dt) {
        const gp = this._pickGamepad();
        if (!gp) {
            this._moveX = 0;
            this._moveY = 0;
            this._sprint = false;
            return;
        }

        const isStandard = gp.mapping === 'standard' && !String(gp.id || '').toLowerCase().includes('gravity shift');
        const mx = dz(gp.axes?.[0] ?? 0);
        const my = dz(gp.axes?.[1] ?? 0);
        const lx = dz(gp.axes?.[2] ?? 0);
        const ly = dz(gp.axes?.[3] ?? 0);

        this._moveX = mx;
        // Standard HID / Gamepad Y axis is negative-up; negate so stick UP = +1 forward across all 6 gravity axes
        this._moveY = -my;

        if (lx !== 0 || ly !== 0) {
            const scale = 280 * Math.min(0.05, Math.max(0.004, dt || 0.016));
            this.handlers.onLook?.(lx * scale, ly * scale);
        }

        // Edge helper
        const justPressed = (idx) => {
            const cur = this._pressed(gp, idx) ? 1 : 0;
            const prev = this._prevButtons[idx] || 0;
            return cur === 1 && prev === 0;
        };

        // Jump (bit 0 / A / Cross)
        const jumpNow = this._pressed(gp, 0);
        if (jumpNow && !this._jumpHeld) {
            this._jumpHeld = true;
            this.handlers.onJumpStart?.();
        } else if (!jumpNow && this._jumpHeld) {
            this._jumpHeld = false;
            this.handlers.onJumpEnd?.();
        }

        if (isStandard) {
            this._sprint = this._pressed(gp, 4) || this._pressed(gp, 5) || Math.hypot(mx, my) > 0.88;
            if (justPressed(1)) this.handlers.onManualGravity?.('DOWN');
            if (justPressed(3)) this.handlers.onManualGravity?.('UP');
            if (justPressed(14)) this.handlers.onManualGravity?.('LEFT');
            if (justPressed(15)) this.handlers.onManualGravity?.('RIGHT');
            if (justPressed(12)) this.handlers.onManualGravity?.('FORWARD');
            if (justPressed(13)) this.handlers.onManualGravity?.('BACKWARD');
            if (justPressed(2)) this.handlers.onView?.();
            if (justPressed(9)) this.handlers.onPause?.();
        } else {
            // Native Gravity Shift Bluetooth HID Gamepad layout (BtGamepadBridge.java)
            this._sprint = this._pressed(gp, 8) || Math.hypot(mx, my) > 0.88;
            if (justPressed(1)) this.handlers.onManualGravity?.('DOWN');
            if (justPressed(3)) this.handlers.onManualGravity?.('UP');
            if (justPressed(4)) this.handlers.onManualGravity?.('LEFT');
            if (justPressed(5)) this.handlers.onManualGravity?.('RIGHT');
            if (justPressed(6)) this.handlers.onManualGravity?.('FORWARD');
            if (justPressed(7)) this.handlers.onManualGravity?.('BACKWARD');
            if (justPressed(2)) this.handlers.onView?.();
            if (justPressed(9)) this.handlers.onPause?.();
            if (justPressed(10)) this.handlers.onRestart?.();
            if (justPressed(11)) this.handlers.onNextLevel?.();
            if (justPressed(12)) this.handlers.onRetry?.();
            if (justPressed(13)) this.handlers.onMenu?.();
        }

        const len = Math.min(this._prevButtons.length, gp.buttons ? gp.buttons.length : 0);
        for (let i = 0; i < len; i++) {
            this._prevButtons[i] = this._pressed(gp, i) ? 1 : 0;
        }
    }
}
