/**
 * Client-side WebSocket controller app served at /controller for phones on the same Wi-Fi.
 * Sends compact, rate-limited gamepad state (stick/D-pad, jump, sprint, shift/action,
 * optional camera drag delta, view toggle, pause) without any video streaming.
 */
const qs = new URLSearchParams(window.location.search);

const el = {
    statusPill: document.getElementById('ctrl-status-pill'),
    statusText: document.getElementById('ctrl-status-text'),
    btnReconnect: document.getElementById('btn-reconnect'),
    btnDisconnect: document.getElementById('btn-disconnect'),
    btnSettings: document.getElementById('btn-toggle-settings'),
    drawer: document.getElementById('ctrl-settings-drawer'),
    pairCard: document.getElementById('pair-entry-card'),
    tabQrScan: document.getElementById('tab-qr-scan'),
    tabManualCode: document.getElementById('tab-manual-code'),
    panelQrScan: document.getElementById('panel-qr-scan'),
    panelManualCode: document.getElementById('panel-manual-code'),
    qrVideoWrap: document.getElementById('qr-video-wrap'),
    qrVideo: document.getElementById('qr-video'),
    btnStartQrCam: document.getElementById('btn-start-qr-cam'),
    btnStopQrCam: document.getElementById('btn-stop-qr-cam'),
    inputQrFile: document.getElementById('input-qr-file'),
    formManual: document.getElementById('form-manual-pair'),
    inputCode: document.getElementById('input-pair-code'),
    pairError: document.getElementById('pair-error'),
    padDeck: document.getElementById('pad-deck'),
    stickWrap: document.getElementById('stick-wrap'),
    stickKnob: document.getElementById('stick-knob'),
    dpadWrap: document.getElementById('dpad-wrap'),
    lookPad: document.getElementById('look-pad'),
    btnJump: document.getElementById('ctrl-btn-jump'),
    btnShift: document.getElementById('ctrl-btn-shift'),
    btnView: document.getElementById('ctrl-btn-view'),
    btnPause: document.getElementById('ctrl-btn-pause'),
    btnPadMode: document.getElementById('ctrl-btn-mode-pad'),
    optInputMode: document.getElementById('opt-input-mode'),
    optLeftHanded: document.getElementById('opt-left-handed'),
    optLookPad: document.getElementById('opt-look-pad'),
    optVibrate: document.getElementById('opt-vibrate'),
};

const prefs = loadPrefs();
let code = (qs.get('code') || '').trim().toUpperCase();
let pairingToken = (qs.get('pt') || '').trim();
let ws = null;
let manualDisconnect = false;
let reconnectTimer = null;
let reconnectAttempts = 0;

const liveState = {
    moveX: 0,
    moveY: 0,
};

function loadPrefs() {
    try {
        const parsed = JSON.parse(localStorage.getItem('gs_phone_ctrl_prefs') || '{}');
        return {
            inputMode: parsed.inputMode === 'DPAD' ? 'DPAD' : 'STICK',
            leftHanded: Boolean(parsed.leftHanded),
            lookEnabled: parsed.lookEnabled !== false,
            vibrate: parsed.vibrate !== false,
            scale: typeof parsed.scale === 'number' ? parsed.scale : 1,
        };
    } catch {
        return { inputMode: 'STICK', leftHanded: false, lookEnabled: true, vibrate: true, scale: 1 };
    }
}

function savePrefs() {
    try {
        localStorage.setItem('gs_phone_ctrl_prefs', JSON.stringify(prefs));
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
        try {
            navigator.vibrate(ms);
        } catch {
            // Ignore unsupported environments
        }
    }
}

function setStatus(mode, text) {
    el.statusPill.classList.remove('connected', 'offline');
    if (mode === 'connected') el.statusPill.classList.add('connected');
    if (mode === 'offline') el.statusPill.classList.add('offline');
    el.statusText.textContent = text;
}

function showPairError(msg) {
    el.pairError.textContent = msg || '';
    el.pairError.classList.toggle('hidden', !msg);
}

function sendPayload(extra = {}) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const mag = Math.hypot(liveState.moveX, liveState.moveY);
    ws.send(JSON.stringify({
        type: 'input',
        moveX: liveState.moveX,
        moveY: liveState.moveY,
        sprint: mag > 0.88,
        lookDx: 0,
        lookDy: 0,
        jump: false,
        jumpRelease: false,
        shift: false,
        action: false,
        view: false,
        pause: false,
        gravityDir: null,
        ...extra,
    }));
}

let lastAxisSent = 0;
function sendAxesThrottled(force = false) {
    const now = performance.now();
    if (!force && now - lastAxisSent < 28) return; // ~35Hz steady analog updates
    lastAxisSent = now;
    sendPayload();
}

function connectWs() {
    if (!code || !pairingToken) return;
    stopQrCamera();
    manualDisconnect = false;
    clearTimeout(reconnectTimer);
    if (ws && ws.readyState < 2) ws.close();

    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${wsProto}//${window.location.host}/ws/controller/${encodeURIComponent(code)}?pt=${encodeURIComponent(pairingToken)}`;
    setStatus('connecting', `Connecting (${code})...`);
    ws = new WebSocket(url);

    ws.onopen = () => {
        reconnectAttempts = 0;
        el.pairCard.classList.add('hidden');
        el.padDeck.classList.remove('hidden');
        el.btnDisconnect.classList.remove('hidden');
        el.btnReconnect.classList.add('hidden');
        buzz(22);
    };

    ws.onmessage = (evt) => {
        try {
            const msg = JSON.parse(evt.data);
            if (msg.type === 'paired') {
                setStatus('connected', msg.hostOnline ? `Connected • ${code}` : `Paired (Waiting PC) • ${code}`);
            } else if (msg.type === 'host_offline') {
                setStatus('connecting', 'PC Waiting • Host paused');
            } else if (msg.type === 'host_disconnected') {
                manualDisconnect = true;
                setStatus('offline', 'Disconnected by PC');
                el.btnReconnect.classList.remove('hidden');
            } else if (msg.type === 'rate_limited') {
                // Skip back-off gracefully
            }
        } catch {
            // Ignore malformed
        }
    };

    ws.onclose = (evt) => {
        liveState.moveX = 0;
        liveState.moveY = 0;
        if (evt.code === 4401 || evt.code === 4002 || manualDisconnect) {
            setStatus('offline', evt.reason || 'Disconnected');
            el.btnReconnect.classList.remove('hidden');
            return;
        }
        reconnectAttempts += 1;
        const delayMs = Math.min(8000, 900 * Math.pow(1.4, Math.min(6, reconnectAttempts)));
        setStatus('offline', `Reconnecting (${reconnectAttempts})...`);
        el.btnReconnect.classList.remove('hidden');
        reconnectTimer = setTimeout(connectWs, delayMs);
    };
}

let qrStream = null;
let qrScanTimer = null;

function stopQrCamera() {
    if (qrScanTimer) {
        clearInterval(qrScanTimer);
        qrScanTimer = null;
    }
    if (qrStream) {
        qrStream.getTracks().forEach((t) => t.stop());
        qrStream = null;
    }
    if (el.qrVideo) el.qrVideo.srcObject = null;
    el.qrVideoWrap?.classList.add('hidden');
    el.btnStopQrCam?.classList.add('hidden');
    el.btnStartQrCam?.classList.remove('hidden');
}

function setPairTab(mode) {
    const isQr = mode === 'qr';
    el.tabQrScan?.classList.toggle('active', isQr);
    el.tabManualCode?.classList.toggle('active', !isQr);
    el.tabQrScan?.setAttribute('aria-selected', String(isQr));
    el.tabManualCode?.setAttribute('aria-selected', String(!isQr));
    el.panelQrScan?.classList.toggle('hidden', !isQr);
    el.panelManualCode?.classList.toggle('hidden', isQr);
    showPairError('');
    if (!isQr) stopQrCamera();
}

function applyDecodedQrText(rawText) {
    const txt = String(rawText || '').trim();
    if (!txt) return false;
    try {
        const parsed = new URL(txt, window.location.origin);
        const c = (parsed.searchParams.get('code') || '').trim().toUpperCase();
        const pt = (parsed.searchParams.get('pt') || '').trim();
        if (c && pt) {
            code = c;
            pairingToken = pt;
            stopQrCamera();
            connectWs();
            return true;
        }
    } catch {
        // Not a valid pairing URL
    }
    return false;
}

el.tabQrScan?.addEventListener('click', () => setPairTab('qr'));
el.tabManualCode?.addEventListener('click', () => setPairTab('manual'));
el.btnStopQrCam?.addEventListener('click', () => stopQrCamera());

el.btnStartQrCam?.addEventListener('click', async () => {
    showPairError('');
    if (!navigator.mediaDevices?.getUserMedia) {
        showPairError('Live camera needs HTTPS or localhost. Use "Take Photo / Upload QR Image" below, or scan with your phone Camera app.');
        return;
    }
    if (!('BarcodeDetector' in window)) {
        showPairError('This browser lacks live QR detection. Use "Take Photo / Upload QR Image" below instead!');
        return;
    }
    try {
        qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        el.qrVideo.srcObject = qrStream;
        el.qrVideoWrap?.classList.remove('hidden');
        el.btnStartQrCam?.classList.add('hidden');
        el.btnStopQrCam?.classList.remove('hidden');
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        qrScanTimer = setInterval(async () => {
            if (!el.qrVideo || el.qrVideo.readyState < 2) return;
            try {
                const hits = await detector.detect(el.qrVideo);
                if (hits?.length) {
                    if (applyDecodedQrText(hits[0].rawValue)) return;
                }
            } catch {
                // Keep scanning
            }
        }, 280);
    } catch {
        stopQrCamera();
        showPairError('Camera permission denied or unavailable. Use "Take Photo / Upload QR Image" or switch to Enter Code.');
    }
});

el.inputQrFile?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    showPairError('Reading QR image...');
    try {
        if ('BarcodeDetector' in window && typeof createImageBitmap === 'function') {
            try {
                const bmp = await createImageBitmap(file);
                const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
                const hits = await detector.detect(bmp);
                if (hits?.length && applyDecodedQrText(hits[0].rawValue)) {
                    showPairError('');
                    return;
                }
            } catch {
                // Fallback to server-side OpenCV decoder
            }
        }
        const res = await fetch('/api/controller/decode-qr', {
            method: 'POST',
            headers: { 'Content-Type': file.type || 'application/octet-stream' },
            body: file,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.detail || `Could not decode QR (${res.status}).`);
        }
        code = data.code;
        pairingToken = data.pairingToken;
        showPairError('');
        connectWs();
    } catch (err) {
        showPairError(err.message || 'Could not read QR image. Try Enter Code instead.');
    } finally {
        e.target.value = '';
    }
});

// Manual pairing form
el.formManual.addEventListener('submit', async (e) => {
    e.preventDefault();
    showPairError('');
    const rawCode = el.inputCode.value.trim().toUpperCase();
    if (!rawCode) return;
    try {
        const res = await fetch('/api/controller/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: rawCode }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.detail || `Could not pair with that code (${res.status}).`);
        }
        code = data.code;
        pairingToken = data.pairingToken;
        connectWs();
    } catch (err) {
        showPairError(err.message);
    }
});

// Analog Stick
let stickPointerId = null;
function updateStick(clientX, clientY) {
    const rect = el.stickWrap.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(24, rect.width * 0.36);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
    }
    el.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    const nx = dx / maxR;
    const ny = -dy / maxR; // up on stick = +1 forward
    liveState.moveX = Math.abs(nx) < 0.08 ? 0 : Number(nx.toFixed(3));
    liveState.moveY = Math.abs(ny) < 0.08 ? 0 : Number(ny.toFixed(3));
    sendAxesThrottled(false);
}

el.stickWrap.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    stickPointerId = e.pointerId;
    el.stickWrap.setPointerCapture?.(e.pointerId);
    updateStick(e.clientX, e.clientY);
});
el.stickWrap.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickPointerId) updateStick(e.clientX, e.clientY);
});
const resetStick = (e) => {
    if (e.pointerId !== stickPointerId) return;
    stickPointerId = null;
    el.stickKnob.style.transform = 'translate(0px, 0px)';
    liveState.moveX = 0;
    liveState.moveY = 0;
    sendAxesThrottled(true);
};
el.stickWrap.addEventListener('pointerup', resetStick);
el.stickWrap.addEventListener('pointercancel', resetStick);

// D-Pad fallback
const dpadHeld = new Set();
function syncDpadAxes() {
    liveState.moveX = (dpadHeld.has('right') ? 1 : 0) - (dpadHeld.has('left') ? 1 : 0);
    liveState.moveY = (dpadHeld.has('up') ? 1 : 0) - (dpadHeld.has('down') ? 1 : 0);
    sendAxesThrottled(true);
}
document.querySelectorAll('.dpad-btn').forEach((btn) => {
    const dir = btn.dataset.dir;
    const press = (e) => {
        e.preventDefault();
        btn.classList.add('active');
        dpadHeld.add(dir);
        buzz(8);
        syncDpadAxes();
    };
    const release = () => {
        btn.classList.remove('active');
        dpadHeld.delete(dir);
        syncDpadAxes();
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
});

// Camera Touch Pad
let lookPointerId = null;
let lastLook = { x: 0, y: 0 };
el.lookPad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    lookPointerId = e.pointerId;
    lastLook = { x: e.clientX, y: e.clientY };
    el.lookPad.setPointerCapture?.(e.pointerId);
});
el.lookPad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookPointerId) return;
    const dx = e.clientX - lastLook.x;
    const dy = e.clientY - lastLook.y;
    lastLook = { x: e.clientX, y: e.clientY };
    if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
        sendPayload({ lookDx: Number(dx.toFixed(2)), lookDy: Number(dy.toFixed(2)) });
    }
});
const clearLook = (e) => {
    if (e.pointerId === lookPointerId) lookPointerId = null;
};
el.lookPad.addEventListener('pointerup', clearLook);
el.lookPad.addEventListener('pointercancel', clearLook);

// Primary Action Buttons
el.btnJump.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.btnJump.classList.add('pressed');
    buzz(16);
    sendPayload({ jump: true });
});
const releaseJump = () => {
    el.btnJump.classList.remove('pressed');
    sendPayload({ jumpRelease: true });
};
el.btnJump.addEventListener('pointerup', releaseJump);
el.btnJump.addEventListener('pointercancel', releaseJump);

el.btnShift.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.btnShift.classList.add('pressed');
    buzz(22);
    sendPayload({ shift: true, action: true });
});
el.btnShift.addEventListener('pointerup', () => el.btnShift.classList.remove('pressed'));

document.querySelectorAll('.grav-pad-btn').forEach((btn) => {
    const fire = (e) => {
        e.preventDefault();
        btn.classList.add('active');
        buzz(14);
        sendPayload({ gravityDir: btn.dataset.gdir });
        setTimeout(() => btn.classList.remove('active'), 110);
    };
    btn.addEventListener('pointerdown', fire);
});

el.btnView.addEventListener('click', () => {
    buzz(10);
    sendPayload({ view: true });
});
el.btnPause.addEventListener('click', () => {
    buzz(10);
    sendPayload({ pause: true });
});

el.btnPadMode.addEventListener('click', () => {
    prefs.inputMode = prefs.inputMode === 'STICK' ? 'DPAD' : 'STICK';
    savePrefs();
    applyPrefs();
});

// Settings drawer
el.btnSettings.addEventListener('click', () => el.drawer.classList.toggle('hidden'));
el.optInputMode.addEventListener('click', () => {
    prefs.inputMode = prefs.inputMode === 'STICK' ? 'DPAD' : 'STICK';
    savePrefs();
    applyPrefs();
});
el.optLeftHanded.addEventListener('click', () => {
    prefs.leftHanded = !prefs.leftHanded;
    savePrefs();
    applyPrefs();
});
el.optLookPad.addEventListener('click', () => {
    prefs.lookEnabled = !prefs.lookEnabled;
    savePrefs();
    applyPrefs();
});
el.optVibrate.addEventListener('click', () => {
    prefs.vibrate = !prefs.vibrate;
    savePrefs();
    applyPrefs();
});
document.querySelectorAll('.size-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
        prefs.scale = Number(btn.dataset.size) || 1;
        savePrefs();
        applyPrefs();
    });
});

el.btnReconnect.addEventListener('click', () => connectWs());
el.btnDisconnect.addEventListener('click', () => {
    manualDisconnect = true;
    clearTimeout(reconnectTimer);
    if (ws) ws.close(1000, 'User disconnected');
    setStatus('offline', 'Disconnected');
    el.btnReconnect.classList.remove('hidden');
});

setInterval(() => {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping' }));
    }
}, 15000);

document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopQrCamera();
});

applyPrefs();
if (code && pairingToken) {
    connectWs();
} else if (code) {
    el.inputCode.value = code;
}
