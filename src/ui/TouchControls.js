/**
 * Multi-touch mobile controls:
 * - Left-side virtual analog joystick (analog X/Y + outer-ring auto-sprint glow)
 * - Right-side enlarged primary JUMP button with instant press/touchcancel handling
 * - Clear labeled 6-direction Gravity Pad (preserves relative 90° gravity rotation)
 * - Corner Camera View toggle + open-area touch-drag look
 */
export class TouchControls {
    constructor(handlers) {
        this.handlers = handlers;

        this.root = document.getElementById('touch-controls');
        this.joyBase = document.getElementById('touch-joystick');
        this.joyKnob = document.getElementById('touch-joystick-knob');
        this.gravPad = document.getElementById('touch-grav-pad');
        this.btnJump = document.getElementById('touch-btn-jump');
        this.btnView = document.getElementById('touch-btn-view');

        this.mode = 'AUTO'; // 'AUTO' | 'ON' | 'OFF'
        this.swipeGravityEnabled = false;
        this.isTouchDevice =
            'ontouchstart' in window ||
            (navigator.maxTouchPoints && navigator.maxTouchPoints > 0);

        this.analogX = 0;
        this.analogY = 0;

        this._joyTouchId = null;
        this._lookTouchId = null;
        this._jumpTouchId = null;
        this._lastLook = { x: 0, y: 0 };
        this._swipeStart = null;
        this._joyCenter = { x: 0, y: 0 };
        this._joyMaxRadius = 48;

        this._bindEvents();
        this.updateVisibility(false);
    }

    setMode(mode) {
        this.mode = mode === 'ON' || mode === 'OFF' ? mode : 'AUTO';
    }

    setSwipeGravityEnabled(enabled) {
        this.swipeGravityEnabled = Boolean(enabled);
        if (!this.swipeGravityEnabled) this._swipeStart = null;
    }

    isActive() {
        if (this.mode === 'ON') return true;
        if (this.mode === 'OFF') return false;
        return Boolean(this.isTouchDevice);
    }

    updateVisibility(isPlaying) {
        const show = Boolean(isPlaying) && this.isActive();
        if (this.root) {
            this.root.classList.toggle('hidden', !show);
        }
        document.body.classList.toggle('touch-active', show);
        if (!show) {
            this.resetState();
        }
    }

    setActiveGravity(directionId = 'DOWN') {
        if (!this.gravPad) return;
        this.gravPad.querySelectorAll('.touch-gbtn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.gdir === directionId);
        });
    }

    setShiftAvailable() {
        // Legacy no-op: gravity is controlled directly via the 6-way Gravity Pad
    }

    resetState() {
        this._joyTouchId = null;
        this._lookTouchId = null;
        this._jumpTouchId = null;
        this.analogX = 0;
        this.analogY = 0;
        this.joyBase?.classList.remove('active', 'sprinting');
        this.btnJump?.classList.remove('pressed');
        if (this.joyKnob) {
            this.joyKnob.style.transform = 'translate(-50%, -50%)';
        }
    }

    _bindEvents() {
        if (this.joyBase) {
            this.joyBase.addEventListener(
                'touchstart',
                (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (this._joyTouchId !== null) return;
                    const t = e.changedTouches[0];
                    if (!t) return;
                    this._joyTouchId = t.identifier;
                    const rect = this.joyBase.getBoundingClientRect();
                    this._joyCenter.x = rect.left + rect.width * 0.5;
                    this._joyCenter.y = rect.top + rect.height * 0.5;
                    this._joyMaxRadius = Math.max(32, rect.width * 0.40);
                    this.joyBase.classList.add('active');
                    this._updateJoystick(t.clientX, t.clientY);
                },
                { passive: false }
            );
        }

        window.addEventListener(
            'touchmove',
            (e) => {
                if (!this.root || this.root.classList.contains('hidden')) return;
                for (const t of e.changedTouches) {
                    if (t.identifier === this._joyTouchId) {
                        e.preventDefault();
                        this._updateJoystick(t.clientX, t.clientY);
                    } else if (t.identifier === this._lookTouchId) {
                        e.preventDefault();
                        const dx = t.clientX - this._lastLook.x;
                        const dy = t.clientY - this._lastLook.y;
                        this._lastLook.x = t.clientX;
                        this._lastLook.y = t.clientY;
                        this.handlers.onLook?.(dx * 1.35, dy * 1.35);
                    }
                }
            },
            { passive: false }
        );

        const endTouch = (e) => {
            for (const t of e.changedTouches) {
                if (t.identifier === this._joyTouchId) {
                    this._joyTouchId = null;
                    this.analogX = 0;
                    this.analogY = 0;
                    this.joyBase?.classList.remove('active', 'sprinting');
                    if (this.joyKnob) {
                        this.joyKnob.style.transform = 'translate(-50%, -50%)';
                    }
                } else if (t.identifier === this._lookTouchId) {
                    if (this.swipeGravityEnabled && this._swipeStart && this._swipeStart.id === t.identifier) {
                        const dx = t.clientX - this._swipeStart.x;
                        const dy = t.clientY - this._swipeStart.y;
                        const elapsed = performance.now() - this._swipeStart.t;
                        const dist = Math.hypot(dx, dy);
                        if (dist >= 48 && elapsed <= 360) {
                            const dir = Math.abs(dx) >= Math.abs(dy)
                                ? (dx > 0 ? 'RIGHT' : 'LEFT')
                                : (dy < 0 ? 'UP' : 'DOWN');
                            this.handlers.onManualGravity?.(dir);
                        }
                        this._swipeStart = null;
                    }
                    this._lookTouchId = null;
                } else if (t.identifier === this._jumpTouchId) {
                    this._jumpTouchId = null;
                    this.btnJump?.classList.remove('pressed');
                    this.handlers.onJumpEnd?.();
                }
            }
        };
        window.addEventListener('touchend', endTouch);
        window.addEventListener('touchcancel', endTouch);

        const canvas = document.getElementById('game-canvas');
        if (canvas) {
            canvas.addEventListener(
                'touchstart',
                (e) => {
                    if (!this.root || this.root.classList.contains('hidden')) return;
                    if (this._lookTouchId !== null) return;
                    const t = e.changedTouches[0];
                    if (!t) return;
                    this._lookTouchId = t.identifier;
                    this._lastLook.x = t.clientX;
                    this._lastLook.y = t.clientY;
                    if (this.swipeGravityEnabled) {
                        this._swipeStart = { id: t.identifier, x: t.clientX, y: t.clientY, t: performance.now() };
                    }
                },
                { passive: true }
            );
        }

        if (this.btnJump) {
            this.btnJump.addEventListener(
                'touchstart',
                (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const t = e.changedTouches[0];
                    if (t) this._jumpTouchId = t.identifier;
                    this.btnJump.classList.add('pressed');
                    this.handlers.onJumpStart?.();
                },
                { passive: false }
            );
            const endJumpTouch = (e) => {
                e.preventDefault();
                this._jumpTouchId = null;
                this.btnJump.classList.remove('pressed');
                this.handlers.onJumpEnd?.();
            };
            this.btnJump.addEventListener('touchend', endJumpTouch, { passive: false });
            this.btnJump.addEventListener('touchcancel', endJumpTouch, { passive: false });
            this.btnJump.addEventListener('mousedown', (e) => {
                e.stopPropagation();
                this.btnJump.classList.add('pressed');
                this.handlers.onJumpStart?.();
            });
            const endJumpMouse = () => {
                this.btnJump.classList.remove('pressed');
                this.handlers.onJumpEnd?.();
            };
            this.btnJump.addEventListener('mouseup', endJumpMouse);
            this.btnJump.addEventListener('mouseleave', endJumpMouse);
        }

        if (this.gravPad) {
            this.gravPad.querySelectorAll('.touch-gbtn').forEach((btn) => {
                const trigger = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const dir = btn.dataset.gdir;
                    if (dir) {
                        btn.classList.add('tap-flash');
                        setTimeout(() => btn.classList.remove('tap-flash'), 120);
                        this.handlers.onManualGravity?.(dir);
                    }
                };
                btn.addEventListener('touchstart', trigger, { passive: false });
                btn.addEventListener('mousedown', trigger);
            });
        }

        if (this.btnView) {
            this.btnView.addEventListener(
                'touchstart',
                (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.handlers.onToggleView?.();
                },
                { passive: false }
            );
        }
    }

    _updateJoystick(clientX, clientY) {
        let dx = clientX - this._joyCenter.x;
        let dy = clientY - this._joyCenter.y;
        const dist = Math.hypot(dx, dy);
        if (dist > this._joyMaxRadius) {
            dx = (dx / dist) * this._joyMaxRadius;
            dy = (dy / dist) * this._joyMaxRadius;
        }
        this.analogX = dx / this._joyMaxRadius;
        this.analogY = -dy / this._joyMaxRadius;
        const mag = Math.hypot(this.analogX, this.analogY);
        this.joyBase?.classList.toggle('sprinting', mag > 0.86);

        if (this.joyKnob) {
            this.joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        }
    }

    getMovementState() {
        const mag = Math.hypot(this.analogX, this.analogY);
        return {
            analogX: Math.abs(this.analogX) > 0.08 ? this.analogX : 0,
            analogY: Math.abs(this.analogY) > 0.08 ? this.analogY : 0,
            sprint: mag > 0.86,
        };
    }
}
