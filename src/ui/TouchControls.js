/**
 * Multi-touch mobile controls:
 * - Left-side virtual analog joystick (analog X/Y + outer-ring auto-sprint)
 * - Right-side Jump button + easy 6-direction Gravity D-pad (replaces single Shift button)
 * - Corner Camera View toggle
 * - Open-area touch-drag to rotate camera simultaneously with movement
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
        this.isTouchDevice =
            'ontouchstart' in window ||
            (navigator.maxTouchPoints && navigator.maxTouchPoints > 0);

        this.analogX = 0;
        this.analogY = 0;

        this._joyTouchId = null;
        this._lookTouchId = null;
        this._lastLook = { x: 0, y: 0 };
        this._joyCenter = { x: 0, y: 0 };
        this._joyMaxRadius = 46;

        this._bindEvents();
        this.updateVisibility(false);
    }

    setMode(mode) {
        this.mode = mode === 'ON' || mode === 'OFF' ? mode : 'AUTO';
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
        // Legacy no-op: gravity is now controlled directly via the 6-way Gravity D-pad
    }

    resetState() {
        this._joyTouchId = null;
        this._lookTouchId = null;
        this.analogX = 0;
        this.analogY = 0;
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
                    this._joyCenter = {
                        x: rect.left + rect.width * 0.5,
                        y: rect.top + rect.height * 0.5,
                    };
                    this._joyMaxRadius = Math.max(30, rect.width * 0.38);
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
                        if (this.handlers.onLook) {
                            this.handlers.onLook(dx * 1.35, dy * 1.35);
                        }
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
                    if (this.joyKnob) {
                        this.joyKnob.style.transform = 'translate(-50%, -50%)';
                    }
                } else if (t.identifier === this._lookTouchId) {
                    this._lookTouchId = null;
                }
            }
        };
        window.addEventListener('touchend', endTouch);
        window.addEventListener('touchcancel', endTouch);

        // Touch drag on open viewport to look around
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
                    this.handlers.onJumpStart?.();
                },
                { passive: false }
            );
            this.btnJump.addEventListener('touchend', (e) => {
                e.preventDefault();
                this.handlers.onJumpEnd?.();
            });
            this.btnJump.addEventListener('mousedown', (e) => {
                e.stopPropagation();
                this.handlers.onJumpStart?.();
            });
            this.btnJump.addEventListener('mouseup', () => this.handlers.onJumpEnd?.());
        }

        if (this.gravPad) {
            this.gravPad.querySelectorAll('.touch-gbtn').forEach((btn) => {
                const trigger = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const dir = btn.dataset.gdir;
                    if (dir) {
                        // Active highlight is synced by GameManager after resolving relative 90° rotation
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
        this.analogY = -dy / this._joyMaxRadius; // Up on joystick = +forward

        if (this.joyKnob) {
            this.joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        }
    }

    getMovementState() {
        const mag = Math.hypot(this.analogX, this.analogY);
        return {
            analogX: Math.abs(this.analogX) > 0.08 ? this.analogX : 0,
            analogY: Math.abs(this.analogY) > 0.08 ? this.analogY : 0,
            sprint: mag > 0.88,
        };
    }
}
