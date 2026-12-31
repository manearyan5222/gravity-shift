/**
 * Client UI controller for Android native Bluetooth HID Gamepad mode (bt_controller.html).
 * Communicates directly with window.AndroidBtGamepad (BtGamepadBridge.java) — zero Wi-Fi/servers.
 *
 * Button bitmask matches BtGamepadBridge.java & GamepadReceiver.js:
 *   0: Jump | 1: DOWN | 2: View | 3: UP | 4: LEFT | 5: RIGHT | 6: FWD | 7: BACK
 *   8: Sprint | 9: Pause | 10: Action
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
    btnJump: document.getElementById('bt-btn-jump'),
    btnAction: document.getElementById('bt-btn-action'),
    btnView: document.getElementById('bt-btn-view'),
    btnPause: document.getElementById('bt-btn-pause'),
    btnPadMode: document.getElementById('bt-btn-mode-pad'),
    optInputMode: document.getElementById('opt-input-mode'),
    optLeftHanded: document.getElementById('opt-left-handed'),
    optLookPad: document.getElementById('opt-look-pad'),
    optVibrate: document.getElementById('opt-vibrate'),
};

const prefs = loadPrefs();
const state = {
    buttons: 0,
    moveX: 0, // -1..1
    moveY: 0, // -1..1
    lookX: 0, // -1..1
    lookY: 0, // -1..1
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

    el.lookPad.classList.toggle('hidden', !prefs.lookEnabled);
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
el.btnGame.addEventListener('click', () => {
    try { bridge?.stop(); } catch { /* ignore */ }
    window.location.href = './index.html';
});
el.btnEnable.addEventListener('click', () => bridge?.requestEnableBluetooth());
el.btnDiscoverable.addEventListener('click', () => {
    buzz(12);
    bridge?.requestDiscoverable();
});
el.btnRefresh.addEventListener('click', () => {
    bridge?.start();
    renderDevices();
});
el.btnDisconnect.addEventListener('click', () => {
    state.buttons = 0; state.moveX = 0; state.moveY = 0; state.lookX = 0; state.lookY = 0;
    bridge?.disconnectHost();
});

// Analog Stick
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
    pushState();
}
function resetStick() {
    stickPtr = null;
    el.stickKnob.style.transform = 'translate(0px, 0px)';
    state.moveX = 0; state.moveY = 0;
    pushState(true);
}
el.stickWrap.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    stickPtr = e.pointerId;
    el.stickWrap.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
});
el.stickWrap.addEventListener('pointermove', (e) => { if (e.pointerId === stickPtr) updateStick(e.clientX, e.clientY); });
el.stickWrap.addEventListener('pointerup', (e) => { if (e.pointerId === stickPtr) resetStick(); });
el.stickWrap.addEventListener('pointercancel', resetStick);

// D-Pad
const dpadActive = new Set();
function syncDpad() {
    state.moveX = (dpadActive.has('right') ? 1 : 0) - (dpadActive.has('left') ? 1 : 0);
    state.moveY = (dpadActive.has('down') ? 1 : 0) - (dpadActive.has('up') ? 1 : 0);
    pushState(true);
}
document.querySelectorAll('.dpad-btn').forEach((btn) => {
    const dir = btn.dataset.dir;
    btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.classList.add('active');
        dpadActive.add(dir);
        buzz(8);
        syncDpad();
    });
    const rel = () => { btn.classList.remove('active'); dpadActive.delete(dir); syncDpad(); };
    btn.addEventListener('pointerup', rel);
    btn.addEventListener('pointercancel', rel);
});

// Camera Look Pad -> Right Stick (Z / Rz velocity)
let lookPtr = null;
let lookLastX = 0;
let lookLastY = 0;
let lookDecayTimer = null;
el.lookPad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    lookPtr = e.pointerId;
    lookLastX = e.clientX;
    lookLastY = e.clientY;
    el.lookPad.setPointerCapture(e.pointerId);
});
el.lookPad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookPtr) return;
    const dx = e.clientX - lookLastX;
    const dy = e.clientY - lookLastY;
    lookLastX = e.clientX;
    lookLastY = e.clientY;
    state.lookX = Math.max(-1, Math.min(1, dx / 18));
    state.lookY = Math.max(-1, Math.min(1, dy / 18));
    pushState();
    clearTimeout(lookDecayTimer);
    lookDecayTimer = setTimeout(() => { state.lookX = 0; state.lookY = 0; pushState(true); }, 45);
});
const resetLook = () => {
    lookPtr = null;
    clearTimeout(lookDecayTimer);
    state.lookX = 0; state.lookY = 0;
    pushState(true);
};
el.lookPad.addEventListener('pointerup', resetLook);
el.lookPad.addEventListener('pointercancel', resetLook);

// Buttons
el.btnJump.addEventListener('pointerdown', (e) => {
    e.preventDefault(); el.btnJump.classList.add('pressed'); buzz(14); setBit(0, true);
});
const relJump = () => { el.btnJump.classList.remove('pressed'); setBit(0, false); };
el.btnJump.addEventListener('pointerup', relJump);
el.btnJump.addEventListener('pointercancel', relJump);

el.btnAction.addEventListener('pointerdown', (e) => {
    e.preventDefault(); el.btnAction.classList.add('pressed'); buzz(14); setBit(10, true);
});
const relAction = () => { el.btnAction.classList.remove('pressed'); setBit(10, false); };
el.btnAction.addEventListener('pointerup', relAction);
el.btnAction.addEventListener('pointercancel', relAction);

document.querySelectorAll('.grav-pad-btn').forEach((btn) => {
    const bit = Number(btn.dataset.bit);
    btn.addEventListener('pointerdown', (e) => {
        e.preventDefault(); btn.classList.add('active'); buzz(14); pulseBit(bit, 120);
        setTimeout(() => btn.classList.remove('active'), 120);
    });
});
el.btnView.addEventListener('click', () => { buzz(10); pulseBit(2, 120); });
el.btnPause.addEventListener('click', () => { buzz(10); pulseBit(9, 120); });

// Options drawer
el.btnPadMode.addEventListener('click', () => { prefs.inputMode = prefs.inputMode === 'STICK' ? 'DPAD' : 'STICK'; savePrefs(); applyPrefs(); });
el.btnSettings.addEventListener('click', () => el.drawer.classList.toggle('hidden'));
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
