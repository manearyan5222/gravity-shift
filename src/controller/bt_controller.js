/**
 * Client UI controller for Android native Bluetooth HID Gamepad mode (bt_controller.html).
 * Styled to match the game's mobile touch interface with full-screen camera swipe look
 * and no ACTION button (kept reserved on bit 10 in BtGamepadBridge.java for future use).
 *
 * Button bitmask matches BtGamepadBridge.java & GamepadReceiver.js:
 *   0: Jump | 1: DOWN | 2: View | 3: UP | 4: LEFT | 5: RIGHT | 6: FWD | 7: BACK
 *   8: Sprint | 9: Pause/Resume | 10: Restart | 11: Next Level | 12: Try Again | 13: Main Menu
 */
const bridge = window.AndroidBtGamepad || null;

const el = {
    statusPill: document.getElementById('bt-status-pill'),
    statusText: document.getElementById('bt-status-text'),
    btnGame: document.getElementById('btn-bt-game'),
    btnSettings: document.getElementById('btn-bt-settings'),
    btnDisconnect: document.getElementById('btn-bt-disconnect'),
    drawer: document.getElementById('bt-settings-drawer'),
    pairCard: document.getElementById('bt-pair-card'),
    btnEnable: document.getElementById('btn-bt-enable'),
    btnDiscoverable: document.getElementById('btn-bt-discoverable'),
    btnRefresh: document.getElementById('btn-bt-refresh'),
    deviceList: document.getElementById('bt-device-list'),
    pairErr: document.getElementById('bt-pair-error'),
    padDeck: document.getElementById('bt-pad-deck'),
    stickWrap: document.getElementById('stick-wrap'),
    stickKnob: document.getElementById('stick-knob'),
    dpadWrap: document.getElementById('dpad-wrap'),
    lookPad: document.getElementById('look-pad'),
    lookRipple: document.getElementById('look-ripple'),
    btnJump: document.getElementById('bt-btn-jump'),
    btnView: document.getElementById('bt-btn-view'),
    btnScreen: document.getElementById('bt-btn-screen'),
    btnPause: document.getElementById('bt-btn-pause'),
    screenPanel: document.getElementById('bt-screen-panel'),
    screenState: document.getElementById('bt-screen-state'),
    actPause: document.getElementById('bt-act-pause'),
    actResume: document.getElementById('bt-act-resume'),
    actRestart: document.getElementById('bt-act-restart'),
    actTryAgain: document.getElementById('bt-act-tryagain'),
    actNext: document.getElementById('bt-act-next'),
    actMenu: document.getElementById('bt-act-menu'),
    optInputMode: document.getElementById('opt-input-mode'),
    optLeftHanded: document.getElementById('opt-left-handed'),
    optLookPad: document.getElementById('opt-look-pad'),
    optVibrate: document.getElementById('opt-vibrate'),
};

const prefs = loadPrefs();
const state = {
    buttons: 0,
    moveX: 0,
    moveY: 0,
    lookX: 0,
    lookY: 0,
};

function loadPrefs() {
    try {
        const p = JSON.parse(localStorage.getItem('gs_bt_ctrl_prefs') || '{}');
        return {
            inputMode: p.inputMode === 'DPAD' ? 'DPAD' : 'STICK',
            leftHanded: Boolean(p.leftHanded),
            lookEnabled: p.lookEnabled !== false,
            vibrate: p.vibrate !== false,
            scale: typeof p.scale === 'number' ? p.scale : 1,
        };
    } catch {
        return { inputMode: 'STICK', leftHanded: false, lookEnabled: true, vibrate: true, scale: 1 };
    }
}

function savePrefs() {
    try {
        localStorage.setItem('gs_bt_ctrl_prefs', JSON.stringify(prefs));
    } catch {
        // Ignore
    }
}

function applyPrefs() {
    const isDpad = prefs.inputMode === 'DPAD';
    el.stickWrap.classList.toggle('hidden', isDpad);
    el.dpadWrap.classList.toggle('hidden', !isDpad);
    el.optInputMode.textContent = isDpad ? 'D-Pad' : 'Analog Stick';

    el.padDeck.classList.toggle('left-handed', prefs.leftHanded);
    el.optLeftHanded.textContent = prefs.leftHanded ? 'On' : 'Off';
    el.optLeftHanded.classList.toggle('active', prefs.leftHanded);

    el.lookPad.style.pointerEvents = prefs.lookEnabled ? 'auto' : 'none';
    el.lookPad.querySelector('.look-hint')?.classList.toggle('hidden', !prefs.lookEnabled);
    el.optLookPad.textContent = prefs.lookEnabled ? 'Enabled' : 'Disabled';
    el.optLookPad.classList.toggle('active', prefs.lookEnabled);

    el.optVibrate.textContent = prefs.vibrate ? 'On' : 'Off';
    el.optVibrate.classList.toggle('active', prefs.vibrate);

    document.documentElement.style.setProperty('--btn-scale', String(prefs.scale));
    document.querySelectorAll('.size-opt').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.size) === prefs.scale);
    });
}

function buzz(ms = 14) {
    if (prefs.vibrate && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(ms); } catch { /* ignore */ }
    }
}

function clamp127(v) {
    return Math.max(-127, Math.min(127, Math.round(v * 127)));
}

let lastSent = 0;
function pushState(force = false) {
    if (!bridge) return;
    const now = performance.now();
    if (!force && now - lastSent < 16) return;
    lastSent = now;
    const sprintBit = Math.hypot(state.moveX, state.moveY) > 0.88 ? (1 << 8) : 0;
    bridge.sendState(
        state.buttons | sprintBit,
        clamp127(state.moveX),
        clamp127(state.moveY),
        clamp127(state.lookX),
        clamp127(state.lookY)
    );
}

function setBit(bit, down) {
    if (down) state.buttons |= (1 << bit);
    else state.buttons &= ~(1 << bit);
    pushState(true);
}

function pulseBit(bit, ms = 110) {
    setBit(bit, true);
    setTimeout(() => setBit(bit, false), ms);
}

function showError(msg) {
    el.pairErr.textContent = msg || '';
    el.pairErr.classList.toggle('hidden', !msg);
}

function renderDevices() {
    el.deviceList.innerHTML = '';
    if (!bridge) return;
    let devices = [];
    try {
        devices = JSON.parse(bridge.getPairedDevicesJson() || '[]');
    } catch {
        devices = [];
    }
    if (!devices.length) {
        const empty = document.createElement('div');
        empty.className = 'pair-note';
        empty.style.textAlign = 'center';
        empty.textContent = 'No paired PCs yet. Tap "Make Phone Visible" and pair in Windows Bluetooth settings.';
        el.deviceList.appendChild(empty);
        return;
    }
    devices.sort((a, b) => {
        const score = (x) => /desktop|laptop|pc|win|macbook|notebook/i.test(x.name || '') ? 0 : 1;
        return score(a) - score(b);
    });
    for (const d of devices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'device-btn';
        const nameSpan = document.createElement('span');
        nameSpan.textContent = d.name || d.address;
        const small = document.createElement('small');
        small.textContent = 'Tap to Connect';
        btn.appendChild(nameSpan);
        btn.appendChild(small);
        btn.addEventListener('click', () => {
            buzz(18);
            bridge.connectDevice(d.address);
        });
        el.deviceList.appendChild(btn);
    }
}

function applyStatus(status) {
    if (!status) return;
    el.statusPill.classList.remove('connected', 'offline');
    if (!status.supported) {
        el.statusPill.classList.add('offline');
        el.statusText.textContent = 'Android 9+ Required';
        el.btnEnable.classList.add('hidden');
        el.btnDiscoverable.classList.add('hidden');
        showError(status.lastError || 'Bluetooth Gamepad mode requires Android 9+ with Bluetooth hardware.');
        return;
    }
    const needsSetup = !status.hasPermissions || !status.enabled;
    el.btnEnable.classList.toggle('hidden', !needsSetup);

    if (status.connected) {
        el.statusPill.classList.add('connected');
        el.statusText.textContent = `Connected • ${status.hostName || 'PC'}`;
        el.pairCard.classList.add('hidden');
        el.padDeck.classList.remove('hidden');
        el.btnDisconnect.classList.remove('hidden');
        buzz(25);
    } else if (status.connecting) {
        el.statusText.textContent = `Connecting to ${status.hostName || 'PC'}...`;
        el.pairCard.classList.remove('hidden');
        el.padDeck.classList.add('hidden');
        el.btnDisconnect.classList.add('hidden');
    } else if (status.registered) {
        el.statusText.textContent = 'Ready • Pick PC';
        el.pairCard.classList.remove('hidden');
        el.padDeck.classList.add('hidden');
        el.btnDisconnect.classList.add('hidden');
    } else {
        el.statusPill.classList.add('offline');
        el.statusText.textContent = needsSetup ? 'Bluetooth Setup Needed' : 'Registering...';
        el.pairCard.classList.remove('hidden');
        el.padDeck.classList.add('hidden');
        el.btnDisconnect.classList.add('hidden');
    }
    showError(status.lastError || '');
    renderDevices();
}

window.__onBtGamepadStatus = (status) => applyStatus(status);

// Navigation & pairing actions
el.btnGame.addEventListener('click', (e) => {
    e.stopPropagation();
    try { bridge?.stop(); } catch { /* ignore */ }
    window.location.href = './index.html';
});
el.btnEnable.addEventListener('click', () => bridge?.requestEnableBluetooth());
el.btnDiscoverable.addEventListener('click', () => { buzz(12); bridge?.requestDiscoverable(); });
el.btnRefresh.addEventListener('click', () => { bridge?.start(); renderDevices(); });
el.btnDisconnect.addEventListener('click', (e) => {
    e.stopPropagation();
    state.buttons = 0; state.moveX = 0; state.moveY = 0; state.lookX = 0; state.lookY = 0;
    bridge?.disconnectHost();
});

// Analog Stick (with sprint ring glow matching mobile UI)
let stickPtr = null;
function updateStick(clientX, clientY) {
    const rect = el.stickWrap.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    el.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    state.moveX = maxR > 0 ? dx / maxR : 0;
    state.moveY = maxR > 0 ? dy / maxR : 0;
    const mag = Math.hypot(state.moveX, state.moveY);
    el.stickWrap.classList.toggle('active', mag > 0.08);
    el.stickWrap.classList.toggle('sprinting', mag > 0.88);
    pushState();
}
function resetStick() {
    stickPtr = null;
    el.stickKnob.style.transform = 'translate(0px, 0px)';
    el.stickWrap.classList.remove('active', 'sprinting');
    state.moveX = 0; state.moveY = 0;
    pushState(true);
}
el.stickWrap.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    stickPtr = e.pointerId;
    el.stickWrap.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
});
el.stickWrap.addEventListener('pointermove', (e) => { if (e.pointerId === stickPtr) updateStick(e.clientX, e.clientY); });
el.stickWrap.addEventListener('pointerup', (e) => { if (e.pointerId === stickPtr) resetStick(); });
el.stickWrap.addEventListener('pointercancel', resetStick);

// Optional D-Pad
const dpadActive = new Set();
function syncDpad() {
    state.moveX = (dpadActive.has('right') ? 1 : 0) - (dpadActive.has('left') ? 1 : 0);
    state.moveY = (dpadActive.has('down') ? 1 : 0) - (dpadActive.has('up') ? 1 : 0);
    pushState(true);
}
document.querySelectorAll('.dpad-btn').forEach((btn) => {
    const dir = btn.dataset.dir;
    btn.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        btn.classList.add('active');
        dpadActive.add(dir);
        buzz(8);
        syncDpad();
    });
    const rel = () => { btn.classList.remove('active'); dpadActive.delete(dir); syncDpad(); };
    btn.addEventListener('pointerup', rel);
    btn.addEventListener('pointercancel', rel);
});

// Full-Screen Camera Swipe Look (works anywhere across open screen!)
let lookPtr = null;
let lookLastX = 0;
let lookLastY = 0;
let lookDecayTimer = null;
function showRipple(x, y, on) {
    if (!el.lookRipple) return;
    el.lookRipple.style.left = `${x}px`;
    el.lookRipple.style.top = `${y}px`;
    el.lookRipple.classList.toggle('active', on);
}
el.lookPad.addEventListener('pointerdown', (e) => {
    if (!prefs.lookEnabled) return;
    e.preventDefault();
    lookPtr = e.pointerId;
    lookLastX = e.clientX;
    lookLastY = e.clientY;
    el.lookPad.classList.add('dragging');
    showRipple(e.clientX, e.clientY, true);
    try { el.lookPad.setPointerCapture(e.pointerId); } catch { /* ignore */ }
});
el.lookPad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookPtr) return;
    const dx = e.clientX - lookLastX;
    const dy = e.clientY - lookLastY;
    lookLastX = e.clientX;
    lookLastY = e.clientY;
    showRipple(e.clientX, e.clientY, true);
    state.lookX = Math.max(-1, Math.min(1, dx / 15));
    state.lookY = Math.max(-1, Math.min(1, dy / 15));
    pushState();
    clearTimeout(lookDecayTimer);
    lookDecayTimer = setTimeout(() => { state.lookX = 0; state.lookY = 0; pushState(true); }, 45);
});
const resetLook = () => {
    lookPtr = null;
    clearTimeout(lookDecayTimer);
    el.lookPad.classList.remove('dragging');
    showRipple(0, 0, false);
    state.lookX = 0; state.lookY = 0;
    pushState(true);
};
el.lookPad.addEventListener('pointerup', resetLook);
el.lookPad.addEventListener('pointercancel', resetLook);

// JUMP button (ACTION button removed)
el.btnJump.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    el.btnJump.classList.add('pressed'); buzz(14); setBit(0, true);
});
const relJump = () => { el.btnJump.classList.remove('pressed'); setBit(0, false); };
el.btnJump.addEventListener('pointerup', relJump);
el.btnJump.addEventListener('pointercancel', relJump);

// 6-Axis Gravity Pad (highlights active direction just like mobile UI)
const gravBtns = document.querySelectorAll('.touch-gbtn');
gravBtns.forEach((btn) => {
    const bit = Number(btn.dataset.bit);
    btn.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        gravBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active', 'tap-flash');
        buzz(14);
        pulseBit(bit, 120);
        setTimeout(() => btn.classList.remove('tap-flash'), 120);
    });
});
// Highlight default DOWN on start
document.querySelector('.touch-gbtn[data-bit="1"]')?.classList.add('active');

// Corner VIEW, MENU (screen controls), & PAUSE pills
el.btnView.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); buzz(10); pulseBit(2, 120);
});
el.btnScreen?.addEventListener('click', (e) => {
    e.stopPropagation(); buzz(10); el.screenPanel?.classList.toggle('hidden');
});
el.btnPause.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); buzz(10); pulseBit(9, 120);
    if (el.screenState) el.screenState.textContent = el.screenState.textContent === 'PAUSED' ? 'PLAYING' : 'PAUSED';
});

const bindScreenAction = (node, bit, label, closePanel = true) => {
    if (!node) return;
    node.addEventListener('click', (e) => {
        e.stopPropagation();
        buzz(14);
        pulseBit(bit, 140);
        if (el.screenState) el.screenState.textContent = label;
        if (closePanel) el.screenPanel?.classList.add('hidden');
    });
};
bindScreenAction(el.actPause, 9, 'PAUSED', false);
bindScreenAction(el.actResume, 9, 'PLAYING', true);
bindScreenAction(el.actRestart, 10, 'PLAYING', true);
bindScreenAction(el.actNext, 11, 'PLAYING', true);
bindScreenAction(el.actTryAgain, 12, 'PLAYING', true);
bindScreenAction(el.actMenu, 13, 'MENU', true);

// Options drawer
el.btnSettings.addEventListener('click', (e) => { e.stopPropagation(); el.drawer.classList.toggle('hidden'); });
el.optInputMode.addEventListener('click', () => { prefs.inputMode = prefs.inputMode === 'STICK' ? 'DPAD' : 'STICK'; savePrefs(); applyPrefs(); });
el.optLeftHanded.addEventListener('click', () => { prefs.leftHanded = !prefs.leftHanded; savePrefs(); applyPrefs(); });
el.optLookPad.addEventListener('click', () => { prefs.lookEnabled = !prefs.lookEnabled; savePrefs(); applyPrefs(); });
el.optVibrate.addEventListener('click', () => { prefs.vibrate = !prefs.vibrate; savePrefs(); applyPrefs(); });
document.querySelectorAll('.size-opt').forEach((btn) => {
    btn.addEventListener('click', () => { prefs.scale = Number(btn.dataset.size) || 1; savePrefs(); applyPrefs(); });
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        state.buttons = 0; state.moveX = 0; state.moveY = 0; state.lookX = 0; state.lookY = 0;
        pushState(true);
    }
});

// Boot
applyPrefs();
if (!bridge) {
    el.statusPill.classList.add('offline');
    el.statusText.textContent = 'APK Required';
    el.btnEnable.classList.add('hidden');
    el.btnDiscoverable.classList.add('hidden');
    showError('Bluetooth Gamepad mode runs inside the GRAVITY SHIFT Android APK (browsers block web pages from acting as Bluetooth gamepads).');
} else {
    try {
        const initial = JSON.parse(bridge.getStatusJson());
        applyStatus(initial);
        if (initial.supported && initial.hasPermissions && initial.enabled) {
            bridge.start();
        }
    } catch {
        bridge.start();
    }
}
