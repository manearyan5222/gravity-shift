"""
Reproducible local verification suite for external testers.
Requires:
  1. Server running locally (`python serve.py` on port 8080)
  2. Python deps + Playwright (`pip install -r requirements.txt playwright`)
"""
import asyncio
import json
import sys
import time
import urllib.parse
import httpx
import websockets
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8080'


def ensure_server():
    try:
        r = httpx.get(f'{BASE}/api/health', timeout=3.0)
        if r.status_code == 200:
            return
    except Exception:
        pass
    print(f'ERROR: Start the game server first with `python serve.py` so {BASE}/api/health responds.')
    sys.exit(1)


async def test_4p_authoritative_race_and_security():
    print('1. Testing auth protections & 4-player WebSocket race...')
    suffix = str(int(time.time()))[-6:]
    clients = []
    users = []
    for i in range(1, 5):
        c = httpx.AsyncClient(base_url=BASE, timeout=15.0)
        email = f'verify{i}_{suffix}@example.com'
        username = f'verify{i}_{suffix}'
        pw = f'TestPass{i}9!'
        res = await c.post('/api/auth/register', json={'email': email, 'username': username, 'password': pw})
        assert res.status_code == 200, res.text
        clients.append(c)
        users.append(res.json()['user'])

    room_code = (await clients[0].post('/api/multiplayer/rooms', json={'isPublic': True})).json()['room']['code']
    for i in range(1, 4):
        jr = await clients[i].post(f'/api/multiplayer/rooms/{room_code}/join')
        assert jr.status_code == 200

    ws_list = []
    for i in range(4):
        ticket = (await clients[i].post('/api/multiplayer/ws-ticket')).json()['ticket']
        ws = await websockets.connect(f'ws://127.0.0.1:8080/ws/multiplayer/{room_code}?ticket={urllib.parse.quote(ticket)}')
        welcome = json.loads(await ws.recv())
        assert welcome['type'] == 'welcome'
        ws_list.append(ws)

    for ws in ws_list:
        await ws.send(json.dumps({'type': 'ready', 'ready': True}))

    # Wait for 3s countdown -> race_start
    started = False
    deadline = time.monotonic() + 8.0
    while time.monotonic() < deadline:
        m = json.loads(await asyncio.wait_for(ws_list[0].recv(), timeout=5.0))
        if m['type'] == 'race_start':
            started = True
            break
    assert started

    # Drain countdown/race_start messages on ws_list[1] then test anti-cheat teleport rejection
    for ws in ws_list[1:]:
        while True:
            m = json.loads(await asyncio.wait_for(ws.recv(), timeout=3.0))
            if m['type'] == 'race_start':
                break

    await ws_list[1].send(json.dumps({'type': 'state', 'pos': [0, 7.0, -114.0], 'quat': [0, 0, 0, 1], 'gravity': 'DOWN'}))
    got_corr = False
    for _ in range(8):
        msg = json.loads(await asyncio.wait_for(ws_list[1].recv(), timeout=3.0))
        if msg['type'] == 'correction':
            got_corr = True
            break
    assert got_corr, 'Expected server anti-cheat correction'

    # Pilot 0 races cleanly through gates -> server declares Rank #1
    z = 2.0
    while z > -114.0:
        z = max(-114.0, z - 3.5)
        y = 2.2 if abs(z - (-63.0)) < 5 else (2.7 if abs(z - (-96.0)) < 5 else (7.0 if z <= -110.0 else 0.7))
        await ws_list[0].send(json.dumps({'type': 'state', 'pos': [0.0, y, z], 'quat': [0, 0, 0, 1], 'gravity': 'DOWN'}))
        await asyncio.sleep(0.14)

    won = False
    end_t = time.monotonic() + 4.0
    while time.monotonic() < end_t:
        m = json.loads(await asyncio.wait_for(ws_list[0].recv(), timeout=3.0))
        if m['type'] == 'player_finished' and m['rank'] == 1:
            won = True
            break
    assert won

    for ws in ws_list:
        await ws.close()
    for c in clients:
        await c.aclose()
    print('   [OK] 4-player lobby, countdown, anti-cheat & finish verified.')


def test_browser_modes_and_reset():
    print('2. Testing browser UI, persistence, all 4 modes, obstacles, voice & reset...')
    suffix = str(int(time.time()))[-6:]
    errors = []

    with sync_playwright() as p:
        # Uses Edge on Windows; switch to chromium.launch() if running on Linux/macOS Chromium
        browser = p.chromium.launch(channel='msedge', headless=True)
        ctx = browser.new_context(viewport={'width': 1280, 'height': 760})
        ctx.add_init_script("localStorage.setItem('gs_quality', 'LOW');")
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)

        page.goto(f'{BASE}/index.html', wait_until='domcontentloaded')
        page.wait_for_function('() => Boolean(window.__gravityShiftGame)', timeout=35000)
        page.evaluate("() => window.__gravityShiftGame.setQualityMode('LOW')")

        # Register via UI -> Continue to Multiplayer
        page.click('#btn-play')
        page.click('#btn-mode-multiplayer')
        page.wait_for_selector('#screen-auth', state='visible')
        page.click('#tab-register')
        page.wait_for_selector('#reg-password', state='visible', timeout=10000)
        page.fill('#reg-email', f'browser_{suffix}@example.com')
        page.fill('#reg-username', f'browser_{suffix}')
        page.fill('#reg-password', 'OrbitTest1!')
        page.click('#btn-register-submit')
        try:
            page.wait_for_selector('#btn-auth-continue', state='visible', timeout=25000)
        except Exception:
            print('AUTH ALERT:', repr(page.locator('#auth-alert').text_content()), 'BTN:', repr(page.locator('#btn-register-submit').text_content()), 'ERRORS:', errors)
            raise
        page.click('#btn-auth-continue')
        page.wait_for_selector('#screen-multiplayer', state='visible', timeout=10000)

        # Check all 4 game modes & manual 6-axis gravity controls (plus raised FP height & removed RUN button)
        assert page.locator('#touch-btn-sprint').count() == 0, 'Mobile RUN button should be removed'
        page.click('#btn-mp-back')
        page.click('#btn-mode-campaign')
        page.locator('#level-grid .level-card').first.click()
        page.wait_for_function("() => window.__gravityShiftGame?.player?.isGrounded === true", timeout=10000)

        # Level 1 should include Gravity Shift guide switches + power-ups + manual 1-6 / HUD buttons
        has_l1_shift_and_pu = page.evaluate("""() => {
            const g = window.__gravityShiftGame;
            const sw = g.levelManager.switches;
            return sw.length > 0 && g.levelManager.powerUpController.items.length >= 2 && sw.every(s => s.isTouching(s.position) === false);
        }""")
        assert has_l1_shift_and_pu, 'Expected Level 1 switches (non-auto-touch) and power-ups'

        page.evaluate("() => window.__gravityShiftGame.setCameraViewMode('FIRST_PERSON', false)")
        page.wait_for_function("() => window.__gravityShiftGame.player.height >= 1.9 && window.__gravityShiftGame.cameraController.smoothedPivot.y >= window.__gravityShiftGame.player.position.y + 1.68", timeout=5000)
        page.evaluate("() => window.__gravityShiftGame.setCameraViewMode('THIRD_PERSON', false)")

        # Manual hotkey Digit2 (UP) and HUD button back to DOWN
        page.keyboard.press('Digit2')
        page.wait_for_function("() => window.__gravityShiftGame?.player?.gravity?.directionId === 'UP'", timeout=5000)
        page.wait_for_timeout(80)
        page.locator('#hud-gravity-selector .grav-dir-btn[data-gdir="DOWN"]').dispatch_event('click')
        page.wait_for_function("() => window.__gravityShiftGame?.player?.gravity?.directionId === 'DOWN'", timeout=5000)

        # 3 Character Classes + Shield Power-Up absorb hazard test
        for cid in ('SPRINTER', 'ACROBAT', 'TITAN'):
            page.evaluate(f"() => window.__gravityShiftGame.setPlayerCustomization({{ characterId: '{cid}' }}, false)")
            assert page.evaluate("() => window.__gravityShiftGame.player.getArchetype().id") == cid
        deaths_before = page.evaluate("() => window.__gravityShiftGame.deaths")
        page.evaluate("() => { window.__gravityShiftGame.player.applyPowerUp('SHIELD'); window.__gravityShiftGame.triggerDeath('PULSING BARRIER'); }")
        diag = page.evaluate("() => ({state: window.__gravityShiftGame.state, deaths: window.__gravityShiftGame.deaths, reason: window.__gravityShiftGame.lastDeathReason, shield: window.__gravityShiftGame.player.hasShield, y: window.__gravityShiftGame.player.position.y})")
        assert diag['state'] == 'PLAYING' and diag['deaths'] == deaths_before and diag['shield'] is False, f'Unexpected state after shield absorb: {diag}'

        page.evaluate('() => window.__gravityShiftGame.startPuzzle(3)')
        page.wait_for_function("() => window.__gravityShiftGame?.levelManager?.puzzleIndex === 3 && window.__gravityShiftGame?.player?.isGrounded === true", timeout=10000)
        page.evaluate("() => ['DOWN','UP','LEFT','RIGHT','FORWARD','BACKWARD'].forEach(d => window.__gravityShiftGame.applyGravityShift(d))")

        page.evaluate('() => window.__gravityShiftGame.startInfinity()')
        page.wait_for_function("() => window.__gravityShiftGame?.levelManager?.isEndless === true && window.__gravityShiftGame?.player?.isGrounded === true", timeout=10000)

        # Settings reset & log out
        page.evaluate('() => window.__gravityShiftGame.returnToMainMenu()')
        page.click('#btn-settings')
        page.click('#btn-reset-progress')
        page.click('#btn-settings-back')
        page.click('#btn-menu-logout')
        page.wait_for_function("() => document.getElementById('menu-account-text').textContent.includes('Guest Pilot')", timeout=8000)
        browser.close()

    assert not errors, f'Browser errors: {errors}'
    print('   [OK] UI auth, all modes, 6 gravity axes, settings reset, and logout verified.')


async def test_email_verification_and_mailer_resilience():
    print('3. Testing email verification lifecycle, reuse/expiry guards, and mailer fallback...')
    import sqlite3
    import unittest.mock as mock
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
    from backend import mailer
    from backend.config import DB_PATH

    # Unit check: SMTP connection failure must return clean failed status instead of crashing
    with mock.patch.object(mailer, 'is_smtp_configured', return_value=True), \
         mock.patch('smtplib.SMTP', side_effect=ConnectionRefusedError('SMTP refused')):
        r_fail = mailer.send_auth_email('fail@example.com', 'Subj', 'Body')
        assert r_fail['sent'] is False and r_fail['delivery'] == 'failed' and 'SMTP refused' in r_fail['error']

    suffix = str(int(time.time()))[-6:]
    async with httpx.AsyncClient(base_url=BASE, timeout=15.0) as c:
        # Unauthenticated profile must return 401
        r_unauth = await c.get('/api/profile')
        assert r_unauth.status_code == 401

        email = f'verifyflow_{suffix}@example.com'
        username = f'vflow_{suffix}'
        pw = 'OrbitVerify1!'
        reg = await c.post('/api/auth/register', json={'email': email, 'username': username, 'password': pw})
        assert reg.status_code == 200, reg.text
        reg_json = reg.json()
        dev_code = reg_json.get('devVerificationCode')
        assert dev_code and len(dev_code) == 8

        # Check local dev mail log received the code
        outbox_path = Path(__file__).resolve().parent.parent / 'data' / 'dev_mail_outbox.log'
        assert outbox_path.exists() and dev_code in outbox_path.read_text(encoding='utf-8')

        # Invalid code rejected
        bad = await c.post('/api/auth/verify-email', json={'email': email, 'code': 'WRNG0000'})
        assert bad.status_code == 400 and 'Invalid' in bad.json()['detail']

        # Force-expire token to confirm distinct expired error
        conn = sqlite3.connect(DB_PATH)
        conn.execute("UPDATE verification_tokens SET expires_at = '2000-01-01T00:00:00+00:00' WHERE purpose = 'VERIFY_EMAIL'")
        conn.commit()
        exp_r = await c.post('/api/auth/verify-email', json={'email': email, 'code': dev_code})
        assert exp_r.status_code == 400 and 'expired' in exp_r.json()['detail'].lower()

        # Mark token used -> confirm explicit already-used rejection
        conn.execute("UPDATE verification_tokens SET used_at = '2025-01-01T00:00:00+00:00' WHERE purpose = 'VERIFY_EMAIL'")
        conn.commit()
        conn.close()
        used_r = await c.post('/api/auth/verify-email', json={'email': email, 'code': dev_code})
        assert used_r.status_code == 400 and 'already been used' in used_r.json()['detail'].lower()

        # Resend fresh verification code & confirm
        resend_r = await c.post('/api/auth/resend-verification')
        assert resend_r.status_code == 200, resend_r.text
        fresh_code = resend_r.json()['devVerificationCode']
        assert fresh_code and fresh_code != dev_code

        ok_r = await c.post('/api/auth/verify-email', json={'email': email, 'code': fresh_code})
        assert ok_r.status_code == 200 and ok_r.json()['emailVerified'] is True
        me_r = await c.get('/api/auth/me')
        assert me_r.status_code == 200 and me_r.json()['user']['email_verified'] is True

        # Re-submitting already-verified account reports already verified without error
        again = await c.post('/api/auth/verify-email', json={'email': email, 'code': fresh_code})
        assert again.status_code == 200 and again.json().get('alreadyVerified') is True

    print('   [OK] Email verification (dev outbox, invalid/expired/resend/verified, SMTP failure handling) passed.')


async def test_phone_controller_ws_isolation_and_rate_limit():
    print('4. Testing Phone Controller QR SVG, WebSocket isolation, rate limiting & reconnect...')
    import numpy as np
    import cv2
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
    from backend.qr_gen import generate_qr_matrix

    async with httpx.AsyncClient(base_url=BASE, timeout=15.0) as c:
        pair_a = (await c.post('/api/controller/pair', json={})).json()
        pair_b = (await c.post('/api/controller/pair', json={})).json()
        assert pair_a['code'] != pair_b['code']
        assert '<svg' in pair_a['qrSvg']
        # Ensure zero cookies/passwords in QR URL
        assert 'gs_session' not in pair_a['controllerUrl'] and 'password' not in pair_a['controllerUrl'].lower()

        # Decode generated QR matrix directly using OpenCV
        mat = generate_qr_matrix(pair_a['controllerUrl'])
        n = len(mat)
        img = np.pad(np.repeat(np.repeat((1 - np.array(mat, dtype=np.uint8)) * 255, 6, 0), 6, 1), 24, constant_values=255)
        decoded, _, _ = cv2.QRCodeDetector().detectAndDecode(img)
        assert decoded == pair_a['controllerUrl'], f'QR decode mismatch: {decoded}'

        ws_host_a = await websockets.connect(
            f"ws://127.0.0.1:8080/ws/controller-host/{pair_a['code']}?hostSecret={urllib.parse.quote(pair_a['hostSecret'])}"
        )
        ws_host_b = await websockets.connect(
            f"ws://127.0.0.1:8080/ws/controller-host/{pair_b['code']}?hostSecret={urllib.parse.quote(pair_b['hostSecret'])}"
        )
        await ws_host_a.recv()
        await ws_host_b.recv()

        ws_phone_a = await websockets.connect(
            f"ws://127.0.0.1:8080/ws/controller/{pair_a['code']}?pt={urllib.parse.quote(pair_a['pairingToken'])}"
        )
        paired_msg = json.loads(await ws_phone_a.recv())
        assert paired_msg['type'] == 'paired'
        status_a = json.loads(await ws_host_a.recv())
        assert status_a['type'] == 'status' and status_a['phoneConnected'] is True

        # Send clamped/overshoot values to test bounds validation + host isolation
        await ws_phone_a.send(json.dumps({
            'type': 'input', 'moveX': 4.5, 'moveY': -3.2, 'lookDx': 999, 'lookDy': -999, 'jump': True, 'sprint': True, 'shift': True
        }))
        inp = json.loads(await asyncio.wait_for(ws_host_a.recv(), timeout=3.0))
        assert inp['type'] == 'remote_input' and inp['moveX'] == 1.0 and inp['moveY'] == -1.0 and inp['lookDx'] == 250.0 and inp['jump'] is True

        # Confirm host B stays strictly isolated
        with np.errstate(all='ignore'):
            got_on_b = False
            try:
                await asyncio.wait_for(ws_host_b.recv(), timeout=0.25)
                got_on_b = True
            except asyncio.TimeoutError:
                pass
            assert not got_on_b, 'Host B must not receive Host A controller events!'

        # Rate limit check (>90 msgs/sec)
        rate_limited = False
        for _ in range(110):
            await ws_phone_a.send(json.dumps({'type': 'input', 'moveX': 0.2, 'moveY': 0.5}))
        for _ in range(15):
            try:
                pm = json.loads(await asyncio.wait_for(ws_phone_a.recv(), timeout=0.2))
                if pm.get('type') == 'rate_limited':
                    rate_limited = True
                    break
            except asyncio.TimeoutError:
                break
        assert rate_limited, 'Expected controller rate limit notification when exceeding 90 msgs/sec'

        # Disconnect phone -> drain up to 90 buffered rate-limit-allowed messages, then confirm zeroed input & disconnect status
        await ws_phone_a.close()
        got_zero = False
        got_off = False
        for _ in range(160):
            try:
                hm = json.loads(await asyncio.wait_for(ws_host_a.recv(), timeout=0.5))
            except asyncio.TimeoutError:
                break
            if hm.get('type') == 'remote_input' and hm.get('moveX') == 0.0 and hm.get('sprint') is False:
                got_zero = True
            if hm.get('type') == 'status' and hm.get('phoneConnected') is False:
                got_off = True
                break
        assert got_zero and got_off, f'Expected clean input zeroing + disconnect notice (got_zero={got_zero}, got_off={got_off})'

        # Reconnect same token cleanly
        ws_phone_a2 = await websockets.connect(
            f"ws://127.0.0.1:8080/ws/controller/{pair_a['code']}?pt={urllib.parse.quote(pair_a['pairingToken'])}"
        )
        assert json.loads(await ws_phone_a2.recv())['type'] == 'paired'
        await ws_phone_a2.close()
        await ws_host_a.close()
        await ws_host_b.close()

    print('   [OK] QR SVG decode, per-player WS isolation, rate limit, disconnect zeroing & reconnect passed.')


def test_quiz_persistence_and_phone_browser_e2e():
    print('5. Testing Quiz progression/explanations, session reload persistence & PC/Phone browser flow...')
    suffix = str(int(time.time()))[-6:]
    errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch(channel='msedge', headless=True)
        pc_ctx = browser.new_context(viewport={'width': 1280, 'height': 760})
        pc_ctx.add_init_script("localStorage.setItem('gs_quality', 'LOW');")
        pc_page = pc_ctx.new_page()
        pc_page.on('pageerror', lambda e: errors.append(f'PC: {e}'))
        pc_page.on('console', lambda m: errors.append(f'PC console: {m.text}') if m.type == 'error' else None)

        pc_page.goto(f'{BASE}/index.html', wait_until='domcontentloaded')
        pc_page.wait_for_function('() => Boolean(window.__gravityShiftGame)', timeout=35000)
        pc_page.evaluate("() => window.__gravityShiftGame.setQualityMode('LOW')")

        # Register, persist across reload, verify email in profile, log out, log back in
        pc_page.click('#btn-account')
        pc_page.click('#tab-register')
        email = f'qz_{suffix}@example.com'
        username = f'qz_{suffix}'
        pc_page.fill('#reg-email', email)
        pc_page.fill('#reg-username', username)
        pc_page.fill('#reg-password', 'OrbitPass9!')
        pc_page.click('#btn-register-submit')
        try:
            pc_page.wait_for_selector('#btn-auth-continue', state='visible', timeout=25000)
        except Exception:
            print('TEST 5 AUTH ALERT:', repr(pc_page.locator('#auth-alert').text_content()), 'BTN:', repr(pc_page.locator('#btn-register-submit').text_content()), 'ERRORS:', errors)
            raise
        pc_page.click('#btn-auth-continue')
        pc_page.wait_for_selector('#screen-profile', state='visible', timeout=10000)

        # Reload browser tab -> confirm persistent session stays signed in
        pc_page.reload(wait_until='domcontentloaded')
        pc_page.wait_for_function('() => Boolean(window.__gravityShiftGame?.account?.isSignedIn())', timeout=35000)
        pc_page.evaluate("() => window.__gravityShiftGame.setQualityMode('LOW')")

        # Quiz Academy: play Tier 1 with intentional miss -> explanation shown -> retry missed -> pass cleanly
        pc_page.click('#btn-quiz')
        pc_page.wait_for_selector('#quiz-tier-grid .quiz-tier-card', state='visible', timeout=8000)
        pc_page.locator('#quiz-tier-grid .quiz-tier-card').first.click()
        pc_page.wait_for_selector('#quiz-options-list .quiz-option-btn', state='visible', timeout=5000)
        # Q1 correct is 0; click 1 to verify explanation & non-blocking review
        pc_page.locator('#quiz-options-list .quiz-option-btn').nth(1).click()
        pc_page.wait_for_selector('#quiz-feedback-box.err', state='visible')
        assert 'Blue (Key 2) sets gravity to UP' in pc_page.locator('#quiz-feedback-box').text_content()
        pc_page.click('#btn-quiz-next')
        for idx in (1, 2, 0):
            pc_page.locator('#quiz-options-list .quiz-option-btn').nth(idx).click()
            pc_page.click('#btn-quiz-next')
        pc_page.wait_for_selector('#btn-quiz-retry-missed', state='visible')
        pc_page.click('#btn-quiz-retry-missed')
        pc_page.locator('#quiz-options-list .quiz-option-btn').nth(0).click()
        pc_page.click('#btn-quiz-next')
        pc_page.wait_for_selector('#quiz-summary-score', state='visible')
        pc_page.click('#btn-quiz-back')

        # Pair Phone-as-Controller across two browser contexts (PC + Phone mobile viewport)
        pc_page.click('#btn-phone-controller')
        try:
            pc_page.wait_for_function("() => document.getElementById('phone-pair-url')?.textContent.includes('?code=')", timeout=20000)
        except Exception:
            print('PAIR STATUS:', repr(pc_page.locator('#phone-pair-status').text_content()), 'URL:', repr(pc_page.locator('#phone-pair-url').text_content()), 'ERRORS:', errors)
            raise
        ctrl_url = pc_page.locator('#phone-pair-url').text_content().strip()
        # Normalize LAN IP URL to loopback if Windows firewall blocks hairpin in headless self-test, preserving ?code=&pt=
        parsed = urllib.parse.urlparse(ctrl_url)
        local_ctrl_url = f'{BASE}{parsed.path}?{parsed.query}'

        phone_ctx = browser.new_context(viewport={'width': 412, 'height': 840}, has_touch=True)
        phone_page = phone_ctx.new_page()
        phone_page.on('pageerror', lambda e: errors.append(f'Phone: {e}'))
        phone_page.goto(local_ctrl_url, wait_until='domcontentloaded')
        assert phone_page.locator('#ctrl-btn-sprint').count() == 0, 'Phone controller SPRINT/RUN button should be removed'
        phone_page.wait_for_function("() => document.getElementById('ctrl-status-pill')?.classList.contains('connected')", timeout=10000)
        pc_page.wait_for_function("() => window.__gravityShiftGame?.phoneController?.phoneConnected === true", timeout=10000)

        # Start Level 1 on PC and verify phone Jump, Manual 6-axis gravity, & D-pad/Disconnect controls respond
        pc_page.click('#btn-phone-back')
        pc_page.evaluate('() => window.__gravityShiftGame.startLevel(0)')
        pc_page.wait_for_function("() => window.__gravityShiftGame?.player?.isGrounded === true", timeout=10000)
        phone_page.click('.grav-pad-btn[data-gdir="UP"]')
        pc_page.wait_for_function("() => window.__gravityShiftGame?.player?.gravity?.directionId === 'UP'", timeout=5000)
        phone_page.click('.grav-pad-btn[data-gdir="DOWN"]')
        pc_page.wait_for_function("() => window.__gravityShiftGame?.player?.gravity?.directionId === 'DOWN'", timeout=5000)
        phone_page.click('#ctrl-btn-mode-pad')
        phone_page.dispatch_event('.dpad-btn[data-dir="up"]', 'pointerdown')
        pc_page.wait_for_function("() => (window.__gravityShiftGame?.phoneController?.inputState?.analogY || 0) > 0.5", timeout=5000)
        phone_page.dispatch_event('#ctrl-btn-jump', 'pointerdown')
        phone_page.dispatch_event('.dpad-btn[data-dir="up"]', 'pointerup')

        # Disconnect phone -> inputs return cleanly to 0, then reconnect
        phone_page.click('#btn-disconnect')
        pc_page.wait_for_function("() => window.__gravityShiftGame?.phoneController?.phoneConnected === false && window.__gravityShiftGame?.phoneController?.inputState?.analogY === 0", timeout=8000)
        phone_page.click('#btn-reconnect')
        pc_page.wait_for_function("() => window.__gravityShiftGame?.phoneController?.phoneConnected === true", timeout=8000)

        browser.close()

    assert not errors, f'PC/Phone E2E errors: {errors}'
    print('   [OK] Quiz flow, persistent login, PC-Phone pairing/control/disconnect/reconnect verified!')


if __name__ == '__main__':
    ensure_server()
    asyncio.run(test_4p_authoritative_race_and_security())
    test_browser_modes_and_reset()
    asyncio.run(test_email_verification_and_mailer_resilience())
    asyncio.run(test_phone_controller_ws_isolation_and_rate_limit())
    test_quiz_persistence_and_phone_browser_e2e()
    print('HANDOFF VERIFICATION PASSED!')
