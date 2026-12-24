"""
Exhaustive play-through & diagnostic suite for GRAVITY SHIFT.
Tests every game mode, level, puzzle arena, gravity axis, platform type, obstacle,
power-up, character class, camera mode, touch/controller option, quiz tier,
account/recovery/security path, and multiplayer edge case.
"""
import asyncio
import json
import math
import sqlite3
import sys
import time
import urllib.parse
from pathlib import Path
from unittest import mock

import cv2
import httpx
import numpy as np
import websockets
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from backend import mailer
from backend.config import DB_PATH
from backend.qr_gen import generate_qr_matrix

BASE = 'http://127.0.0.1:8080'
RESULTS = []


def record(section: str, name: str, ok: bool, detail: str = ''):
    status = 'PASS' if ok else 'FAIL'
    RESULTS.append((section, name, ok, detail))
    suffix = f' -- {detail}' if detail else ''
    print(f'[{status}] {section} :: {name}{suffix}', flush=True)


def check(section: str, name: str, fn):
    try:
        detail = fn()
        record(section, name, True, detail or '')
    except Exception as e:
        record(section, name, False, f'{type(e).__name__}: {e}')


async def acheck(section: str, name: str, coro):
    try:
        detail = await coro
        record(section, name, True, detail or '')
    except Exception as e:
        record(section, name, False, f'{type(e).__name__}: {e}')


def wait_for_server():
    for _ in range(30):
        try:
            r = httpx.get(f'{BASE}/api/health', timeout=2.0)
            if r.status_code == 200:
                return r.json()
        except Exception:
            time.sleep(0.5)
    raise RuntimeError('Server did not start on port 8080')


async def suite_server_and_auth():
    sec = 'AUTH_SECURITY'
    suffix = str(int(time.time()))[-6:]

    # 1. Core HTTP routes
    async with httpx.AsyncClient(base_url=BASE, timeout=15.0) as c:
        async def routes():
            for path in ('/api/health', '/', '/index.html', '/controller', '/gravity-shift.apk'):
                r = await c.get(path)
                assert r.status_code == 200, f'{path} -> {r.status_code}'
            return '5 core routes returned 200'
        await acheck(sec, 'Core routes serve 200', routes())

        # 2. Protected routes block unauthenticated users
        async def guards():
            assert (await c.get('/api/profile')).status_code == 401
            assert (await c.post('/api/records', json={'mode': 'CAMPAIGN', 'levelKey': 'level_1', 'score': 10})).status_code == 401
            assert (await c.post('/api/multiplayer/rooms', json={'isPublic': True})).status_code == 401
            assert (await c.post('/api/multiplayer/ws-ticket')).status_code == 401
            return '4 protected endpoints returned 401'
        await acheck(sec, 'Unauthenticated 401 guards', guards())

        # 3. CSRF bad origin blocked
        async def csrf():
            r = await c.post('/api/auth/login', json={'identifier': 'x', 'password': 'y'}, headers={'Origin': 'https://evil.example'})
            assert r.status_code == 403, f'Expected 403, got {r.status_code}'
            return 'evil origin rejected 403'
        await acheck(sec, 'CSRF origin check', csrf())

        # 4. Registration input validation
        async def reg_val():
            bad_email = await c.post('/api/auth/register', json={'email': 'not-an-email', 'username': f'u{suffix}', 'password': 'ValidPass1!'})
            assert bad_email.status_code == 400
            weak_pw = await c.post('/api/auth/register', json={'email': f'w_{suffix}@example.com', 'username': f'w_{suffix}', 'password': 'short'})
            assert weak_pw.status_code == 400
            no_num = await c.post('/api/auth/register', json={'email': f'nn_{suffix}@example.com', 'username': f'nn_{suffix}', 'password': 'OnlyLettersPassword'})
            assert no_num.status_code == 400
            bad_user = await c.post('/api/auth/register', json={'email': f'bu_{suffix}@example.com', 'username': 'a!', 'password': 'ValidPass1!'})
            assert bad_user.status_code == 400
            return 'invalid email, weak pw, no-digit pw, bad username rejected 400'
        await acheck(sec, 'Registration validation', reg_val())

        # 5. Valid register + duplicate rejection
        email = f'playall_{suffix}@example.com'
        username = f'playall_{suffix}'
        pw = 'OrbitPlay1!'
        new_pw = 'OrbitNewPass2!'
        dev_code = None

        async def reg_ok():
            nonlocal dev_code
            r = await c.post('/api/auth/register', json={'email': email, 'username': username, 'password': pw})
            assert r.status_code == 200, r.text
            j = r.json()
            dev_code = j.get('devVerificationCode')
            assert dev_code and len(dev_code) == 8
            outbox = ROOT / 'data' / 'dev_mail_outbox.log'
            assert outbox.exists() and dev_code in outbox.read_text(encoding='utf-8')
            dup = await c.post('/api/auth/register', json={'email': email, 'username': f'dup_{suffix}', 'password': pw})
            assert dup.status_code == 409
            dup_u = await c.post('/api/auth/register', json={'email': f'd2_{suffix}@example.com', 'username': username, 'password': pw})
            assert dup_u.status_code == 409
            return f'registered {username}, dev outbox logged, duplicate email/username 409'
        await acheck(sec, 'Register + dev outbox + duplicate 409', reg_ok())

        # 6. Email verification lifecycle (invalid, expired, already used, resend, valid, already verified)
        async def verify_life():
            bad = await c.post('/api/auth/verify-email', json={'email': email, 'code': 'WRNG0000'})
            assert bad.status_code == 400 and 'invalid' in bad.json()['detail'].lower()

            conn = sqlite3.connect(DB_PATH)
            conn.execute("UPDATE verification_tokens SET expires_at = '2000-01-01T00:00:00+00:00' WHERE purpose = 'VERIFY_EMAIL'")
            conn.commit()
            exp = await c.post('/api/auth/verify-email', json={'email': email, 'code': dev_code})
            assert exp.status_code == 400 and 'expired' in exp.json()['detail'].lower()

            conn.execute("UPDATE verification_tokens SET used_at = '2025-01-01T00:00:00+00:00' WHERE purpose = 'VERIFY_EMAIL'")
            conn.commit()
            conn.close()
            used = await c.post('/api/auth/verify-email', json={'email': email, 'code': dev_code})
            assert used.status_code == 400 and 'already been used' in used.json()['detail'].lower()

            resend = await c.post('/api/auth/resend-verification')
            assert resend.status_code == 200, resend.text
            fresh = resend.json()['devVerificationCode']
            assert fresh and fresh != dev_code

            ok = await c.post('/api/auth/verify-email', json={'email': email, 'code': fresh})
            assert ok.status_code == 200 and ok.json()['emailVerified'] is True
            me = await c.get('/api/auth/me')
            assert me.json()['user']['email_verified'] is True

            already = await c.post('/api/auth/verify-email', json={'email': email, 'code': fresh})
            assert already.status_code == 200 and already.json().get('alreadyVerified') is True
            return 'invalid/expired/used/resend/verify/alreadyVerified all clean'
        await acheck(sec, 'Email verification lifecycle', verify_life())

        # 7. SMTP transport failure handling
        async def smtp_fail():
            with mock.patch.object(mailer, 'is_smtp_configured', return_value=True), \
                 mock.patch('smtplib.SMTP', side_effect=ConnectionRefusedError('SMTP refused')):
                res = mailer.send_auth_email('x@example.com', 'S', 'B')
                assert res['sent'] is False and res['delivery'] == 'failed' and 'SMTP refused' in res['error']
            return 'graceful failure dict returned'
        await acheck(sec, 'SMTP failure fallback', smtp_fail())

        # 8. Profile update & QUIZ record save
        async def profile_sync():
            up = await c.put('/api/profile', json={
                'explorerName': 'PlayTester',
                'suitColor': '#1d4ed8',
                'visorFinish': 'GOLD_MIRROR',
                'trimColor': '#facc15',
                'settings': {'characterId': 'TITAN', 'quality': 'HIGH'},
            })
            assert up.status_code == 200, up.text
            rec = await c.post('/api/records', json={'mode': 'QUIZ', 'levelKey': 'tier_1', 'score': 100, 'coins': 4})
            assert rec.status_code == 200, rec.text
            prof = (await c.get('/api/profile')).json()
            assert prof['profile']['explorerName'] == 'PlayTester'
            assert prof['profile']['settings']['characterId'] == 'TITAN'
            assert any(r['mode'] == 'QUIZ' and r['levelKey'] == 'tier_1' and r['bestScore'] == 100 for r in prof['records'])
            return 'characterId, visuals & QUIZ record persisted'
        await acheck(sec, 'Profile customization & QUIZ save', profile_sync())

        # 9. Forgot password -> reset password -> old session invalidated -> login by email & username
        async def pw_recovery():
            fp = await c.post('/api/auth/forgot-password', json={'email': email})
            assert fp.status_code == 200, fp.text
            rc = fp.json().get('devResetCode')
            assert rc
            rp = await c.post('/api/auth/reset-password', json={'email': email, 'code': rc, 'newPassword': new_pw})
            assert rp.status_code == 200, rp.text
            # Old session should now be rejected
            me_old = await c.get('/api/auth/me')
            assert me_old.json()['authenticated'] is False
            # Wrong password fails 401
            bad_l = await c.post('/api/auth/login', json={'identifier': email, 'password': pw})
            assert bad_l.status_code == 401
            # Login with username + new password works
            ok_u = await c.post('/api/auth/login', json={'identifier': username, 'password': new_pw})
            assert ok_u.status_code == 200 and ok_u.json()['authenticated'] is True
            # Logout clears session
            lo = await c.post('/api/auth/logout')
            assert lo.status_code == 200
            assert (await c.get('/api/auth/me')).json()['authenticated'] is False
            # Login with email + new password works
            ok_e = await c.post('/api/auth/login', json={'identifier': email, 'password': new_pw})
            assert ok_e.status_code == 200 and ok_e.json()['authenticated'] is True
            return 'forgot->reset invalidated old session; login by username/email & logout OK'
        await acheck(sec, 'Password recovery, login variants & logout', pw_recovery())


async def suite_multiplayer_edge_cases():
    sec = 'MULTIPLAYER'
    suffix = str(int(time.time()))[-6:]
    clients = []
    try:
        for i in range(1, 6):
            c = httpx.AsyncClient(base_url=BASE, timeout=15.0)
            r = await c.post('/api/auth/register', json={
                'email': f'mp{i}_{suffix}@example.com',
                'username': f'mp{i}_{suffix}',
                'password': f'MpPass{i}9!',
            })
            assert r.status_code == 200, r.text
            clients.append(c)

        # Create private room, test quick match doesn't expose private room, test 5th player blocked
        async def room_rules():
            priv = (await clients[0].post('/api/multiplayer/rooms', json={'isPublic': False})).json()['room']
            pcode = priv['code']
            pub_list = (await clients[1].get('/api/multiplayer/rooms')).json()['rooms']
            assert not any(r['code'] == pcode for r in pub_list), 'Private room leaked in public list!'
            for i in range(1, 4):
                jr = await clients[i].post(f'/api/multiplayer/rooms/{pcode}/join')
                assert jr.status_code == 200, jr.text
            full = await clients[4].post(f'/api/multiplayer/rooms/{pcode}/join')
            assert full.status_code in (400, 409), f'Expected 5th player rejected, got {full.status_code}'
            return f'private room {pcode} hidden, 4 joined, 5th rejected ({full.status_code})'
        await acheck(sec, 'Private room visibility & 4-player cap', room_rules())

        # Full 4-player race with disconnect, reconnect, anti-cheat, authoritative Rank #1, late-join block
        room_code = (await clients[0].post('/api/multiplayer/rooms', json={'isPublic': True})).json()['room']['code']
        for i in range(1, 4):
            assert (await clients[i].post(f'/api/multiplayer/rooms/{room_code}/join')).status_code == 200

        async def full_race():
            ws_list = []
            tickets = []
            for i in range(4):
                tk = (await clients[i].post('/api/multiplayer/ws-ticket')).json()['ticket']
                tickets.append(tk)
                ws = await websockets.connect(f'ws://127.0.0.1:8080/ws/multiplayer/{room_code}?ticket={urllib.parse.quote(tk)}')
                wel = json.loads(await ws.recv())
                assert wel['type'] == 'welcome'
                ws_list.append(ws)

            # Ready -> unready -> ready
            await ws_list[0].send(json.dumps({'type': 'ready', 'ready': True}))
            await ws_list[0].send(json.dumps({'type': 'ready', 'ready': False}))
            for ws in ws_list:
                await ws.send(json.dumps({'type': 'ready', 'ready': True}))

            # Wait for race_start on all 4 sockets
            for ws in ws_list:
                got_start = False
                deadline = time.monotonic() + 9.0
                while time.monotonic() < deadline:
                    m = json.loads(await asyncio.wait_for(ws.recv(), timeout=5.0))
                    if m['type'] == 'race_start':
                        got_start = True
                        break
                assert got_start

            # Late join blocked once racing
            late = await clients[4].post(f'/api/multiplayer/rooms/{room_code}/join')
            assert late.status_code in (400, 409), f'Late join should fail, got {late.status_code}'

            # Disconnect & reconnect player 2 mid-race
            await ws_list[2].close()
            await asyncio.sleep(0.35)
            tk2 = (await clients[2].post('/api/multiplayer/ws-ticket')).json()['ticket']
            ws_list[2] = await websockets.connect(f'ws://127.0.0.1:8080/ws/multiplayer/{room_code}?ticket={urllib.parse.quote(tk2)}')
            wel2 = json.loads(await ws_list[2].recv())
            assert wel2['type'] == 'welcome'

            # Anti-cheat teleport check on player 1
            await ws_list[1].send(json.dumps({'type': 'state', 'pos': [0, 7.0, -114.0], 'quat': [0, 0, 0, 1], 'gravity': 'DOWN'}))
            got_corr = False
            for _ in range(12):
                m = json.loads(await asyncio.wait_for(ws_list[1].recv(), timeout=3.0))
                if m['type'] == 'correction':
                    got_corr = True
                    break
            assert got_corr, 'Missing server anti-cheat correction'

            # Player 0 races legitimately through checkpoints -> Rank #1
            z = 2.0
            while z > -114.0:
                z = max(-114.0, z - 3.5)
                y = 2.2 if abs(z - (-63.0)) < 5 else (2.7 if abs(z - (-96.0)) < 5 else (7.0 if z <= -110.0 else 0.7))
                await ws_list[0].send(json.dumps({'type': 'state', 'pos': [0.0, y, z], 'quat': [0, 0, 0, 1], 'gravity': 'DOWN'}))
                await asyncio.sleep(0.14)

            won = False
            deadline = time.monotonic() + 5.0
            while time.monotonic() < deadline:
                m = json.loads(await asyncio.wait_for(ws_list[0].recv(), timeout=3.0))
                if m['type'] == 'player_finished' and m['rank'] == 1:
                    won = True
                    break
            assert won

            for ws in ws_list:
                await ws.close()
            # Match history recorded in player 0 profile
            prof = (await clients[0].get('/api/profile')).json()
            assert any(m['roomCode'] == room_code for m in prof.get('recentMatches', []))
            return 'ready toggle, 4P countdown, late-join blocked, disconnect/reconnect, anti-cheat, Rank #1 & history OK'
        await acheck(sec, 'Full 4P race + edge cases', full_race())
    finally:
        for c in clients:
            await c.aclose()


async def suite_controller_backend():
    sec = 'PHONE_CONTROLLER_API'
    async with httpx.AsyncClient(base_url=BASE, timeout=15.0) as c:
        async def api_and_ws():
            pa = (await c.post('/api/controller/pair', json={})).json()
            pb = (await c.post('/api/controller/pair', json={})).json()
            assert pa['code'] != pb['code']
            assert 'gs_session' not in pa['controllerUrl'] and 'password' not in pa['controllerUrl'].lower()

            # QR decode with OpenCV
            mat = generate_qr_matrix(pa['controllerUrl'])
            img = np.pad(np.repeat(np.repeat((1 - np.array(mat, dtype=np.uint8)) * 255, 6, 0), 6, 1), 24, constant_values=255)
            decoded, _, _ = cv2.QRCodeDetector().detectAndDecode(img)
            assert decoded == pa['controllerUrl']

            # Manual claim single-use hijack prevention on pb
            c1 = await c.post('/api/controller/claim', json={'code': pb['code']})
            assert c1.status_code == 200
            fresh_pt = c1.json()['pairingToken']
            c2 = await c.post('/api/controller/claim', json={'code': pb['code']})
            assert c2.status_code == 409, f'Expected hijack block 409, got {c2.status_code}'

            # Invalid token rejected on WS (pre-accept close surfaces as HTTP 403 or close 4401)
            bad_rejected = False
            try:
                ws_bad = await websockets.connect(f"ws://127.0.0.1:8080/ws/controller/{pa['code']}?pt=WRONG")
                await ws_bad.recv()
            except websockets.exceptions.ConnectionClosedError as ex:
                bad_rejected = ex.code == 4401
            except websockets.exceptions.InvalidStatus as ex:
                bad_rejected = ex.response.status_code == 403
            assert bad_rejected, 'Expected 403/4401 rejection for invalid pairing token'

            # Isolation + invalid gravityDir sanitization + clamping + valid gravityDir
            ha = await websockets.connect(f"ws://127.0.0.1:8080/ws/controller-host/{pa['code']}?hostSecret={urllib.parse.quote(pa['hostSecret'])}")
            hb = await websockets.connect(f"ws://127.0.0.1:8080/ws/controller-host/{pb['code']}?hostSecret={urllib.parse.quote(pb['hostSecret'])}")
            await ha.recv()
            await hb.recv()

            ph_a = await websockets.connect(f"ws://127.0.0.1:8080/ws/controller/{pa['code']}?pt={urllib.parse.quote(pa['pairingToken'])}")
            await ph_a.recv()
            st_a = json.loads(await ha.recv())
            assert st_a['phoneConnected'] is True

            await ph_a.send(json.dumps({
                'type': 'input', 'moveX': 9.9, 'moveY': -9.9, 'lookDx': 999, 'lookDy': -999,
                'jump': True, 'gravityDir': 'BOGUS_DIR'
            }))
            m1 = json.loads(await asyncio.wait_for(ha.recv(), timeout=3.0))
            assert m1['moveX'] == 1.0 and m1['moveY'] == -1.0 and m1['lookDx'] == 250.0 and m1['gravityDir'] is None

            await ph_a.send(json.dumps({'type': 'input', 'gravityDir': 'FORWARD'}))
            m2 = json.loads(await asyncio.wait_for(ha.recv(), timeout=3.0))
            assert m2['gravityDir'] == 'FORWARD'

            # Host B stays silent
            got_b = False
            try:
                await asyncio.wait_for(hb.recv(), timeout=0.25)
                got_b = True
            except asyncio.TimeoutError:
                pass
            assert not got_b

            # Rate limit (>90/s)
            rl = False
            for _ in range(110):
                await ph_a.send(json.dumps({'type': 'input', 'moveX': 0.1, 'moveY': 0.2}))
            for _ in range(20):
                try:
                    pm = json.loads(await asyncio.wait_for(ph_a.recv(), timeout=0.2))
                    if pm.get('type') == 'rate_limited':
                        rl = True
                        break
                except asyncio.TimeoutError:
                    break
            assert rl

            # Disconnect zeroes inputs cleanly, reconnect resumes, manual claim token connects on B
            await ph_a.close()
            zeroed, off = False, False
            for _ in range(160):
                try:
                    hm = json.loads(await asyncio.wait_for(ha.recv(), timeout=0.5))
                except asyncio.TimeoutError:
                    break
                if hm.get('type') == 'remote_input' and hm.get('moveX') == 0.0 and hm.get('sprint') is False:
                    zeroed = True
                if hm.get('type') == 'status' and hm.get('phoneConnected') is False:
                    off = True
                    break
            assert zeroed and off

            ph_b = await websockets.connect(f"ws://127.0.0.1:8080/ws/controller/{pb['code']}?pt={urllib.parse.quote(fresh_pt)}")
            assert json.loads(await ph_b.recv())['type'] == 'paired'
            await ph_b.close()
            await ha.close()
            await hb.close()
            return 'QR decode, single-claim 409, bad pt 4401, clamping, gravityDir filter, isolation, RL, zeroing & reconnect OK'
        await acheck(sec, 'Pairing, isolation, sanitization & rate limits', api_and_ws())


def suite_browser_playthrough():
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='msedge', headless=True)
        ctx = browser.new_context(viewport={'width': 1280, 'height': 760})
        ctx.add_init_script("localStorage.setItem('gs_quality', 'LOW');")
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(f'PAGEERR: {e}'))
        page.on('console', lambda m: errors.append(f'CONSOLE: {m.text}') if m.type == 'error' else None)

        page.goto(f'{BASE}/index.html', wait_until='domcontentloaded')
        page.wait_for_function('() => Boolean(window.__gravityShiftGame)', timeout=35000)

        # ---- CAMPAIGN LEVELS 1 TO 5 + GEOMETRY & MECHANICS ----
        def test_all_levels():
            summaries = []
            for idx in range(5):
                page.evaluate(f'() => window.__gravityShiftGame.startLevel({idx})')
                page.wait_for_function(
                    f"() => window.__gravityShiftGame.levelManager.currentIndex === {idx} && window.__gravityShiftGame.player.isGrounded === true",
                    timeout=12000,
                )
                info = page.evaluate("""() => {
                    const g = window.__gravityShiftGame;
                    const lm = g.levelManager;
                    const plats = lm.platformController.platforms;
                    const gravPads = plats.filter(p => p.type === 'GRAVITY').length;
                    const sw = lm.switches;
                    const swAuto = sw.some(s => s.isTouching(s.position));
                    const coins = lm.coinController.coins.length;
                    const pus = lm.powerUpController.items.length;
                    const cps = g.checkpointManager.checkpoints.length;
                    const obsTypes = [...new Set(lm.obstacleController.obstacles.map(o => o.type))];
                    const platTypes = [...new Set(plats.map(p => p.type))];
                    const badRoutes = [];
                    const solids = lm.getCollidableSolids();
                    for (const pt of lm.routeTargets) {
                        let minDist = Infinity;
                        for (const s of plats) {
                            const h = s.halfExtents;
                            const dx = Math.max(0, Math.abs(pt.x - s.position.x) - h.x);
                            const dy = Math.max(0, Math.abs(pt.y - s.position.y) - h.y);
                            const dz = Math.max(0, Math.abs(pt.z - s.position.z) - h.z);
                            const d = Math.hypot(dx, dy, dz);
                            if (d < minDist) minDist = d;
                        }
                        if (minDist > 5.0) badRoutes.push({ x: +pt.x.toFixed(1), y: +pt.y.toFixed(1), z: +pt.z.toFixed(1), d: +minDist.toFixed(2) });
                    }
                    // Verify coins/powerups inside playable bounds
                    const outOfBounds = [];
                    const b = lm.bounds;
                    for (const c of lm.coinController.coins) {
                        const q = c.position;
                        if (q.x < b.min.x || q.x > b.max.x || q.y < b.min.y || q.y > b.max.y || q.z < b.min.z || q.z > b.max.z) outOfBounds.push('coin');
                    }
                    for (const pu of lm.powerUpController.items) {
                        const q = pu.position;
                        if (q.x < b.min.x || q.x > b.max.x || q.y < b.min.y || q.y > b.max.y || q.z < b.min.z || q.z > b.max.z) outOfBounds.push('powerup');
                    }
                    return {
                        id: lm.currentLevel.id, name: lm.currentLevel.name,
                        plats: plats.length, gravPads, sw: sw.length, swAuto,
                        coins, pus, cps, obsTypes, platTypes, badRoutes, outOfBounds,
                        cubes: lm.cubes.length
                    };
                }""")
                assert info['gravPads'] == 0, f"Level {info['id']} still has GRAVITY floor pads!"
                assert not info['swAuto'], f"Level {info['id']} still has auto-touch switches!"
                assert info['sw'] > 0, f"Level {info['id']} missing gravity shift guides!"
                assert info['coins'] == 3, f"Level {info['id']} coin count {info['coins']} != 3"
                assert info['pus'] >= 2, f"Level {info['id']} powerups {info['pus']} < 2"
                assert not info['outOfBounds'], f"Level {info['id']} OOB: {info['outOfBounds']}"
                assert not info['badRoutes'], f"Level {info['id']} disconnected route nodes: {info['badRoutes']}"
                summaries.append(f"L{info['id']}(p={info['plats']},sw={info['sw']},pu={info['pus']},cp={info['cps']})")
            return ', '.join(summaries)
        check('CAMPAIGN', 'All 5 levels load grounded, zero auto-pads, joined routes, coins & powerups in bounds', test_all_levels)

        # ---- MOVEMENT, JUMP, LOCKED/UNLOCKED GOAL, POWER-UPS, PHYSICS CUBES, PAUSE, RESTART ----
        def test_campaign_mechanics():
            page.evaluate('() => window.__gravityShiftGame.startLevel(0)')
            page.wait_for_function("() => window.__gravityShiftGame.player.isGrounded === true", timeout=10000)

            # Move forward & jump
            z0 = page.evaluate('() => window.__gravityShiftGame.player.position.z')
            page.keyboard.down('KeyW')
            page.wait_for_timeout(450)
            page.keyboard.press('Space')
            page.wait_for_timeout(250)
            page.keyboard.up('KeyW')
            z1 = page.evaluate('() => window.__gravityShiftGame.player.position.z')
            assert z1 < z0 - 0.5, f'Expected forward movement along -Z ({z0:.2f} -> {z1:.2f})'

            # Portal locked before collecting 3 coins; unlocked after collecting all 3
            page.evaluate("""() => {
                const g = window.__gravityShiftGame;
                g.startLevel(0);
            }""")
            page.wait_for_function("() => window.__gravityShiftGame.player.isGrounded === true", timeout=8000)
            locked_state = page.evaluate("""() => {
                const g = window.__gravityShiftGame;
                const goalPos = g.checkpointManager.goal.pos;
                g.player.position.copy(goalPos);
                g.checkpointManager.update(0.016, 1.0, g.player.getCenter(), ()=>{}, ()=>g._completeLevel(), g.levelManager.coinController.areAllCollected(), ()=>{});
                return g.state;
            }""")
            assert locked_state == 'PLAYING', 'Goal should stay locked before all 3 coins!'

            # Test MAGNET power-up actually pulls a nearby coin and collects all 3 -> Goal unlocks & completes!
            comp = page.evaluate("""() => {
                const g = window.__gravityShiftGame;
                g.player.applyPowerUp('MAGNET');
                const c0 = g.levelManager.coinController.coins[0];
                const startDist = c0.position.distanceTo(g.player.getCenter());
                c0.position.copy(g.player.getCenter()).add({x: 6, y: 0, z: 0});
                const beforePull = c0.position.distanceTo(g.player.getCenter());
                g.levelManager.coinController.update(0.2, 1.0, g.player.getCenter(), ()=>{}, 11.5);
                const afterPull = c0.position.distanceTo(g.player.getCenter());
                for (const c of g.levelManager.coinController.coins) {
                    c.collected = true;
                    c.group.visible = false;
                }
                const unlocked = g.levelManager.coinController.areAllCollected();
                g.player.position.copy(g.checkpointManager.goal.pos);
                g.checkpointManager.update(0.016, 2.0, g.player.getCenter(), ()=>{}, ()=>g._completeLevel(), unlocked, ()=>{});
                return { beforePull, afterPull, unlocked, state: g.state };
            }""")
            assert comp['afterPull'] < comp['beforePull'] - 1.0, f'Magnet did not pull coin: {comp}'
            assert comp['unlocked'] and comp['state'] == 'COMPLETE', f'Level did not complete: {comp}'

            # Test AERO power-up timer & physics cube gravity sync & Pause/Resume/Restart
            mech2 = page.evaluate("""() => {
                const g = window.__gravityShiftGame;
                g.startLevel(0);
                g.player.applyPowerUp('AERO');
                const aero0 = g.player.aeroTimer;
                g.applyGravityShift('RIGHT');
                const cubeGrav = g.levelManager.cubes[0]?.gravity?.directionId;
                g.pauseGame();
                const pausedState = g.state;
                g.resumeGame();
                const resumedState = g.state;
                g.restartLevel();
                const restartGrav = g.player.gravity.directionId;
                return { aero0, cubeGrav, pausedState, resumedState, restartGrav };
            }""")
            assert mech2['aero0'] == 8.0 and mech2['cubeGrav'] == 'RIGHT'
            assert mech2['pausedState'] == 'PAUSED' and mech2['resumedState'] == 'PLAYING' and mech2['restartGrav'] == 'DOWN'

            # Test ALL 6 manual keys (1-6) on Level 1 (re-centering between axes so SwiftShader timing doesn't drift OOB)
            for key, expected in [('Digit2', 'UP'), ('Digit3', 'LEFT'), ('Digit4', 'RIGHT'), ('Digit5', 'FORWARD'), ('Digit6', 'BACKWARD'), ('Digit1', 'DOWN')]:
                page.evaluate("() => { const g = window.__gravityShiftGame; g.manualShiftCooldown = 0; g.player.position.set(0, 4.0, 0); g.player.velocity.set(0, 0, 0); }")
                page.keyboard.press(key)
                page.wait_for_function(f"() => window.__gravityShiftGame.player.gravity.directionId === '{expected}'", timeout=8000)
            # Also test E key cycles manually
            page.evaluate("() => { const g = window.__gravityShiftGame; g.manualShiftCooldown = 0; g.player.position.set(0, 0.7, 1.5); g.player.velocity.set(0, 0, 0); }")
            page.keyboard.press('KeyE')
            page.wait_for_function("() => window.__gravityShiftGame.player.gravity.directionId !== 'DOWN'", timeout=8000)
            return 'move/jump, locked->unlocked goal, magnet pull, aero, cube gravity, pause/resume/restart, keys 1-6 & E OK'
        check('MECHANICS', 'Movement, goal lock, power-ups, cube gravity, pause/restart & manual keys 1-6/E', test_campaign_mechanics)

        # ---- CHECKPOINT RESPAWN & ALL 3 ARCHETYPES & TITAN GUARD ----
        def test_archetypes_and_guard():
            page.evaluate('() => window.__gravityShiftGame.returnToMainMenu()')
            page.click('#btn-customize')
            page.wait_for_selector('#screen-customize', state='visible')
            stats = {}
            for cid in ('SPRINTER', 'ACROBAT', 'TITAN'):
                page.click(f'#custom-archetype-grid .archetype-card[data-archetype="{cid}"]')
                st = page.evaluate("""() => {
                    const p = window.__gravityShiftGame.player;
                    const a = p.getArchetype();
                    return { id: a.id, speed: a.speedMult, jump: a.jumpMult, air: a.airMult, coyote: a.coyoteBonus, visible: p.classMeshes[a.id].visible };
                }""")
                assert st['id'] == cid and st['visible'] is True
                stats[cid] = st
            assert stats['SPRINTER']['speed'] > 1.05
            assert stats['ACROBAT']['jump'] > 1.05 and stats['ACROBAT']['air'] > 1.1
            assert stats['TITAN']['coyote'] > 0.1
            page.fill('#custom-name', 'AceBot')
            page.click('#btn-customize-back')

            # Test TITAN_GUARD deflects non-void hit, then second hit within cooldown kills & respawns at checkpoint
            page.evaluate('() => window.__gravityShiftGame.startLevel(0)')
            page.wait_for_function("() => window.__gravityShiftGame.player.isGrounded === true", timeout=8000)
            guard_res = page.evaluate("""() => {
                const g = window.__gravityShiftGame;
                g.player.resetPowerUps();
                g.player.titanGuardCooldown = 0;
                const d0 = g.deaths;
                g.triggerDeath('SPIN BLADE'); // TITAN guard absorbs
                const after1 = { state: g.state, deaths: g.deaths, cd: g.player.titanGuardCooldown };
                g.player.hazardInvulnTimer = 0;
                g.triggerDeath('SPIN BLADE'); // cooldown active -> kills
                const after2 = { state: g.state, deaths: g.deaths };
                // Shield absorbs even during TITAN cooldown
                g.state = 'PLAYING';
                g.player.applyPowerUp('SHIELD');
                g.triggerDeath('THORN SWEEPER');
                const after3 = { state: g.state, deaths: g.deaths, shield: g.player.hasShield };
                return { d0, after1, after2, after3 };
            }""")
            assert guard_res['after1']['state'] == 'PLAYING' and guard_res['after1']['deaths'] == guard_res['d0']
            assert guard_res['after2']['state'] == 'DEAD' and guard_res['after2']['deaths'] == guard_res['d0'] + 1
            assert guard_res['after3']['state'] == 'PLAYING' and guard_res['after3']['shield'] is False
            return '3 archetypes UI/physics/mesh crests + Titan Guard + Shield absorb verified'
        check('CHARACTERS', '3 Explorer Archetypes, customization & hazard guard', test_archetypes_and_guard)

        # ---- ALL 4 PUZZLE ARENAS (3s SHIFT, PHASES, GHOST PREVIEWS, ROUTES) ----
        def test_all_puzzles():
            summary = []
            for idx in range(4):
                page.evaluate(f'() => window.__gravityShiftGame.startPuzzle({idx})')
                page.wait_for_function(
                    f"() => window.__gravityShiftGame.levelManager.puzzleIndex === {idx} && window.__gravityShiftGame.player.isGrounded === true",
                    timeout=10000,
                )
                pinfo = page.evaluate("""() => {
                    const g = window.__gravityShiftGame;
                    const lm = g.levelManager;
                    const pm = lm.puzzleManager;
                    const s0 = lm.puzzleStatus?.phase ?? 0;
                    const badRoutes = [];
                    for (const pt of lm.routeTargets) {
                        let minD = Infinity;
                        for (const s of lm.platformController.platforms) {
                            const h = s.halfExtents;
                            const d = Math.hypot(
                                Math.max(0, Math.abs(pt.x - s.position.x) - h.x),
                                Math.max(0, Math.abs(pt.y - s.position.y) - h.y),
                                Math.max(0, Math.abs(pt.z - s.position.z) - h.z)
                            );
                            if (d < minD) minD = d;
                        }
                        if (minD > 5.5) badRoutes.push({ d: +minD.toFixed(2), z: pt.z });
                    }
                    // Advance puzzle manager past 3.0s to verify warning & phase transition
                    const stWarn = pm.update(1.9, 1.9, g.player);
                    const stShift = pm.update(1.2, 3.1, g.player);
                    return {
                        num: lm.currentLevel.num, phaseCount: lm.currentLevel.phaseCount,
                        s0, warnPhase: stWarn?.isWarning, s1: stShift?.phase,
                        badRoutes, ghosts: pm.ghosts?.length || 0
                    };
                }""")
                assert pinfo['warnPhase'] is True, f"Puzzle {pinfo['num']} did not trigger warning lead!"
                assert pinfo['s1'] != pinfo['s0'], f"Puzzle {pinfo['num']} did not shift phase after 3.0s!"
                assert not pinfo['badRoutes'], f"Puzzle {pinfo['num']} disconnected routes: {pinfo['badRoutes']}"
                summary.append(f"P{pinfo['num']}({pinfo['s0']}->{pinfo['s1']}/{pinfo['phaseCount']})")
            return ', '.join(summary)
        check('PUZZLES', 'All 4 morphing arenas (3s shift, warning lead, joined routes)', test_all_puzzles)

        # ---- INFINITY RUN (STREAMING, POWERUPS, SINGLE-LIFE GAME OVER) ----
        def test_infinity():
            page.evaluate('() => window.__gravityShiftGame.startInfinity()')
            page.wait_for_function("() => window.__gravityShiftGame.levelManager.isEndless === true && window.__gravityShiftGame.player.isGrounded === true", timeout=10000)
            inf = page.evaluate("""() => {
                const g = window.__gravityShiftGame;
                const eg = g.levelManager.endlessGenerator;
                const segs0 = eg.segments.length;
                g.player.position.z = -55;
                eg.update(g.player.position);
                const segs1 = eg.segments.length;
                const hasGravConn = eg.segments.some(s => s.platforms.length >= 2);
                const hasPU = eg.segments.some(s => (s.powerups || []).length > 0);
                // Force 1-life out-of-bounds death -> endless game over
                g.endlessDistance = 77;
                g.triggerDeath('OUT OF PLAYABLE SPACE');
                return { segs0, segs1, hasGravConn, hasPU, stateAfterDeath: g.state };
            }""")
            assert inf['segs1'] >= inf['segs0'] and inf['hasGravConn'] and inf['hasPU'] and inf['stateAfterDeath'] == 'DEAD'
            page.wait_for_selector('#screen-endless-over', state='visible', timeout=6000)
            best_txt = page.locator('#endless-best').text_content()
            page.click('#btn-endless-menu')
            return f"streamed segs={inf['segs0']}->{inf['segs1']}, powerups={inf['hasPU']}, 1-life Game Over best={best_txt}"
        check('INFINITY', 'Procedural streaming, powerups, joined transitions & 1-life Game Over', test_infinity)

        # ---- CAMERA (1ST/3RD, AUTO-ALIGN), TOUCH CONTROLS, AUDIO, QUALITY ----
        def test_camera_touch_audio():
            page.evaluate('() => window.__gravityShiftGame.startLevel(0)')
            page.wait_for_function("() => window.__gravityShiftGame.player.isGrounded === true", timeout=8000)
            assert page.locator('#touch-btn-sprint').count() == 0, 'touch-btn-sprint must be removed'

            page.keyboard.press('KeyV')
            page.wait_for_function("() => window.__gravityShiftGame.cameraController.mode === 'FIRST_PERSON'", timeout=5000)
            page.wait_for_function("() => window.__gravityShiftGame.cameraController.smoothedPivot.y >= window.__gravityShiftGame.player.position.y + 1.68", timeout=5000)
            fp_vis = page.evaluate('() => window.__gravityShiftGame.player.visualRoot.visible')
            assert fp_vis is False, 'Player mesh should be hidden in first-person'

            page.keyboard.press('KeyV')
            page.wait_for_function("() => window.__gravityShiftGame.cameraController.mode === 'THIRD_PERSON'", timeout=5000)
            tp_vis = page.evaluate('() => window.__gravityShiftGame.player.visualRoot.visible')
            assert tp_vis is True

            misc = page.evaluate("""() => {
                const g = window.__gravityShiftGame;
                g.setMouseControlsEnabled(false);
                const autoOn = g.cameraController.autoAlign;
                g.setMouseControlsEnabled(true);
                g.setTouchControlsMode('ON');
                const touchVis = !document.getElementById('touch-controls').classList.contains('hidden');
                g.setTouchControlsMode('OFF');
                g.audio.setMusicMuted(true);
                g.audio.setSfxMuted(true);
                g.audio.setVoiceMuted(true);
                const mutes = [g.audio.musicMuted, g.audio.sfxMuted, g.audio.voice.muted];
                g.audio.setMusicMuted(false);
                g.audio.setSfxMuted(false);
                g.audio.setVoiceMuted(false);
                g.setQualityMode('HIGH');
                g.setQualityMode('MEDIUM');
                g.setQualityMode('LOW');
                return { autoOn, touchVis, mutes };
            }""")
            assert misc['autoOn'] is True and misc['touchVis'] is True and all(misc['mutes'])
            page.evaluate('() => window.__gravityShiftGame.returnToMainMenu()')
            return 'FP raised eye height, mesh toggle, auto-align, touch ON (no RUN btn), audio mutes & H/M/L quality OK'
        check('CONTROLS_AUDIO', 'Camera views, auto-align, touch controls, audio mutes & quality scaling', test_camera_touch_audio)

        # ---- ALL 4 QUIZ TIERS (ALL 16 QUESTIONS) ----
        def test_all_4_quiz_tiers():
            page.click('#btn-quiz')
            page.wait_for_selector('#quiz-tier-grid .quiz-tier-card', state='visible', timeout=8000)
            tier_answers = [
                [0, 1, 2, 0],
                [2, 1, 0, 1],
                [1, 0, 1, 1],
                [0, 0, 0, 2],
            ]
            # Deliberately miss Q1 on Tier 1 first, check explanation, retry missed, then ace all 4 tiers!
            scores = []
            for t_idx, ans_list in enumerate(tier_answers):
                page.locator('#quiz-tier-grid .quiz-tier-card').nth(t_idx).click()
                for q_idx, correct_idx in enumerate(ans_list):
                    page.wait_for_selector('#quiz-options-list .quiz-option-btn', state='visible', timeout=5000)
                    pick = (correct_idx + 1) % 4 if (t_idx == 0 and q_idx == 0) else correct_idx
                    page.locator('#quiz-options-list .quiz-option-btn').nth(pick).click()
                    if t_idx == 0 and q_idx == 0:
                        page.wait_for_selector('#quiz-feedback-box.err', state='visible')
                    else:
                        page.wait_for_selector('#quiz-feedback-box.ok', state='visible')
                    page.click('#btn-quiz-next')
                page.wait_for_selector('#quiz-summary-score', state='visible')
                scores.append(page.locator('#quiz-summary-score').text_content().strip())
                if t_idx == 0:
                    page.click('#btn-quiz-retry-missed')
                    page.locator('#quiz-options-list .quiz-option-btn').nth(0).click()
                    page.click('#btn-quiz-next')
                    page.wait_for_selector('#quiz-summary-score', state='visible')
                page.click('#btn-quiz-back')
                if t_idx < 3:
                    page.click('#btn-quiz')
                    page.wait_for_selector('#quiz-tier-grid .quiz-tier-card', state='visible')
            return f'4 tiers / 16 questions completed: {scores}'
        check('QUIZ', 'All 4 tiers (16 questions), explanations & retry missed', test_all_4_quiz_tiers)

        # ---- PHONE CONTROLLER UI OPTIONS + LIVE PC CONTROL ----
        def test_phone_ui_all_options():
            page.click('#btn-phone-controller')
            page.wait_for_function("() => document.getElementById('phone-pair-url')?.textContent.includes('?code=')", timeout=20000)
            ctrl_url = page.locator('#phone-pair-url').text_content().strip()
            parsed = urllib.parse.urlparse(ctrl_url)
            local_url = f'{BASE}{parsed.path}?{parsed.query}'

            phone_ctx = browser.new_context(viewport={'width': 412, 'height': 840}, has_touch=True)
            ph = phone_ctx.new_page()
            ph.on('pageerror', lambda e: errors.append(f'PHONE: {e}'))
            ph.goto(local_url, wait_until='domcontentloaded')
            assert ph.locator('#ctrl-btn-sprint').count() == 0, 'ctrl-btn-sprint must be removed'
            ph.wait_for_function("() => document.getElementById('ctrl-status-pill')?.classList.contains('connected')", timeout=10000)

            # Toggle controller UI options: options drawer, stick/dpad, left-handed, look pad, vibrate, SM/MD/LG
            ph.click('#btn-toggle-settings')
            ph.click('#opt-left-handed')
            assert 'left-handed' in (ph.locator('#pad-deck').get_attribute('class') or '')
            ph.click('#opt-input-mode')
            assert not ph.locator('#dpad-wrap').evaluate("el => el.classList.contains('hidden')")
            ph.click('#opt-look-pad')
            assert ph.locator('#look-pad').evaluate("el => el.classList.contains('hidden')")
            ph.click('#opt-look-pad')
            ph.click('#opt-vibrate')
            ph.click('.size-opt[data-size="1.2"]')
            ph.click('#btn-toggle-settings')

            # Drive PC game from phone: all 6 gravity axes, D-pad, Jump, Disconnect & Reconnect
            page.click('#btn-phone-back')
            page.evaluate('() => window.__gravityShiftGame.startLevel(0)')
            page.wait_for_function("() => window.__gravityShiftGame.player.isGrounded === true", timeout=8000)
            for gdir in ('UP', 'LEFT', 'RIGHT', 'FORWARD', 'BACKWARD', 'DOWN'):
                ph.click(f'.grav-pad-btn[data-gdir="{gdir}"]')
                page.wait_for_function(f"() => window.__gravityShiftGame.player.gravity.directionId === '{gdir}'", timeout=5000)
                page.wait_for_timeout(80)
            ph.dispatch_event('.dpad-btn[data-dir="up"]', 'pointerdown')
            page.wait_for_function("() => (window.__gravityShiftGame.phoneController.inputState.analogY || 0) > 0.5", timeout=5000)
            ph.dispatch_event('#ctrl-btn-jump', 'pointerdown')
            ph.dispatch_event('.dpad-btn[data-dir="up"]', 'pointerup')
            ph.click('#btn-disconnect')
            page.wait_for_function("() => window.__gravityShiftGame.phoneController.phoneConnected === false && window.__gravityShiftGame.phoneController.inputState.analogY === 0", timeout=8000)
            ph.click('#btn-reconnect')
            page.wait_for_function("() => window.__gravityShiftGame.phoneController.phoneConnected === true", timeout=8000)
            phone_ctx.close()
            return 'no SPRINT btn, options drawer, 6-axis gravity, D-pad, jump, disconnect zeroing & reconnect OK'
        check('PHONE_CONTROLLER_UI', 'Mobile controller UI options & live PC control', test_phone_ui_all_options)

        # ---- RESET LOCAL PROGRESS ----
        def test_reset_progress():
            page.evaluate('() => window.__gravityShiftGame.returnToMainMenu()')
            page.click('#btn-settings')
            page.click('#btn-reset-progress')
            page.click('#btn-settings-back')
            left = page.evaluate("""() => ({
                p: localStorage.getItem('gs_progress'),
                pz: localStorage.getItem('gs_puzzle_progress'),
                inf: localStorage.getItem('gs_endless_best'),
            })""")
            assert all(v is None for v in left.values()), f'Not cleared: {left}'
            return 'local progress wiped cleanly'
        check('SETTINGS', 'Reset Local Progress', test_reset_progress)

        browser.close()

    record('RUNTIME', 'Zero browser console/page errors', len(errors) == 0, '; '.join(errors[:5]))


if __name__ == '__main__':
    health = wait_for_server()
    print('Server ready:', health, flush=True)
    asyncio.run(suite_server_and_auth())
    asyncio.run(suite_multiplayer_edge_cases())
    asyncio.run(suite_controller_backend())
    suite_browser_playthrough()

    passed = sum(1 for r in RESULTS if r[2])
    failed = [r for r in RESULTS if not r[2]]
    print(f'\n=== SUMMARY: {passed}/{len(RESULTS)} PASSED, {len(failed)} FAILED ===', flush=True)
    if failed:
        for sec, name, _, detail in failed:
            print(f'FAILED: {sec} :: {name} -> {detail}', flush=True)
        sys.exit(1)
