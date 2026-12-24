import json
from typing import Any, Optional
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from .auth_utils import (
    HEX_COLOR_RE,
    VALID_VISORS,
    check_csrf_origin,
    fetch_user_bundle,
    require_user,
)
from .db import get_connection, utc_now_iso

router = APIRouter(prefix='/api', tags=['profile'])

ALLOWED_SAVE_MODES = {'CAMPAIGN', 'INFINITY', 'GRAVITY_SHIFT', 'QUIZ'}


class ProfileUpdatePayload(BaseModel):
    explorerName: Optional[str] = Field(default=None, max_length=16)
    suitColor: Optional[str] = Field(default=None, max_length=12)
    visorFinish: Optional[str] = Field(default=None, max_length=32)
    trimColor: Optional[str] = Field(default=None, max_length=12)
    settings: Optional[dict[str, Any]] = None


class RecordSavePayload(BaseModel):
    mode: str = Field(..., max_length=32)
    levelKey: str = Field(..., max_length=32)
    timeMs: Optional[int] = Field(default=None, ge=0, le=36000000)
    score: int = Field(default=0, ge=0, le=10000000)
    coins: int = Field(default=0, ge=0, le=10000)


@router.get('/profile')
def get_profile(request: Request):
    user = require_user(request)
    conn = get_connection()
    try:
        bundle = fetch_user_bundle(conn, user['id'])
        matches = conn.execute(
            '''
            SELECT room_code, course_id, winner_user_id, results_json, created_at
            FROM match_history
            ORDER BY id DESC
            LIMIT 10
            '''
        ).fetchall()
        recent_matches = []
        for m in matches:
            try:
                results = json.loads(m['results_json'] or '[]')
            except Exception:
                results = []
            if any(r.get('userId') == user['id'] for r in results):
                recent_matches.append({
                    'roomCode': m['room_code'],
                    'courseId': m['course_id'],
                    'winnerUserId': m['winner_user_id'],
                    'results': results,
                    'createdAt': m['created_at'],
                })
        return {'user': user, **bundle, 'recentMatches': recent_matches}
    finally:
        conn.close()


@router.put('/profile')
def update_profile(payload: ProfileUpdatePayload, request: Request):
    check_csrf_origin(request)
    user = require_user(request)
    conn = get_connection()
    try:
        existing = conn.execute(
            'SELECT explorer_name, suit_color, visor_finish, trim_color, settings_json FROM player_profiles WHERE user_id = ?',
            (user['id'],),
        ).fetchone()

        explorer_name = existing['explorer_name'] if existing else user['username'][:16]
        suit_color = existing['suit_color'] if existing else '#e2e8f0'
        visor_finish = existing['visor_finish'] if existing else 'CYAN_CHROME'
        trim_color = existing['trim_color'] if existing else '#38bdf8'
        settings = json.loads(existing['settings_json'] or '{}') if existing else {}

        if payload.explorerName is not None:
            clean_name = ''.join(ch for ch in payload.explorerName.strip() if ord(ch) >= 32 and ch not in '<>"\'')[:16]
            if clean_name:
                explorer_name = clean_name
        if payload.suitColor is not None:
            if not HEX_COLOR_RE.match(payload.suitColor.strip()):
                raise HTTPException(status_code=400, detail='Invalid suit color.')
            suit_color = payload.suitColor.strip()
        if payload.trimColor is not None:
            if not HEX_COLOR_RE.match(payload.trimColor.strip()):
                raise HTTPException(status_code=400, detail='Invalid trim color.')
            trim_color = payload.trimColor.strip()
        if payload.visorFinish is not None:
            v = payload.visorFinish.strip()
            if v not in VALID_VISORS:
                raise HTTPException(status_code=400, detail='Invalid visor finish.')
            visor_finish = v
        if payload.settings is not None:
            # Whitelist safe client preference keys only
            allowed_keys = {
                'characterId',
                'quality',
                'musicVol',
                'sfxVol',
                'voiceVol',
                'musicMuted',
                'sfxMuted',
                'voiceMuted',
                'sensScale',
                'viewMode',
                'mouseEnabled',
                'touchMode',
                'orientationMode',
            }
            valid_chars = {'SPRINTER', 'ACROBAT', 'TITAN'}
            for k, v in payload.settings.items():
                if k not in allowed_keys:
                    continue
                if k == 'characterId' and v not in valid_chars:
                    raise HTTPException(status_code=400, detail='Invalid character class.')
                if not isinstance(v, (bool, int, float, str)):
                    continue
                if isinstance(v, str) and len(v) > 32:
                    continue
                settings[k] = v

        now = utc_now_iso()
        conn.execute(
            '''
            INSERT INTO player_profiles (user_id, explorer_name, suit_color, visor_finish, trim_color, settings_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                explorer_name = excluded.explorer_name,
                suit_color = excluded.suit_color,
                visor_finish = excluded.visor_finish,
                trim_color = excluded.trim_color,
                settings_json = excluded.settings_json,
                updated_at = excluded.updated_at
            ''',
            (user['id'], explorer_name, suit_color, visor_finish, trim_color, json.dumps(settings), now),
        )
        conn.commit()
        return {'ok': True, **fetch_user_bundle(conn, user['id'])}
    finally:
        conn.close()


@router.post('/records')
def save_record(payload: RecordSavePayload, request: Request):
    check_csrf_origin(request)
    user = require_user(request)
    mode = payload.mode.strip().upper()
    if mode not in ALLOWED_SAVE_MODES:
        raise HTTPException(status_code=400, detail='Unsupported or server-authoritative mode.')

    level_key = payload.levelKey.strip()[:32]
    if not level_key:
        raise HTTPException(status_code=400, detail='Invalid level key.')

    conn = get_connection()
    try:
        existing = conn.execute(
            'SELECT best_time_ms, best_score, best_coins, wins, matches_played FROM game_records WHERE user_id = ? AND mode = ? AND level_key = ?',
            (user['id'], mode, level_key),
        ).fetchone()

        now = utc_now_iso()
        if existing:
            best_time = existing['best_time_ms']
            if payload.timeMs is not None and payload.timeMs > 0:
                best_time = payload.timeMs if best_time is None else min(best_time, payload.timeMs)
            best_score = max(existing['best_score'], payload.score)
            best_coins = max(existing['best_coins'], payload.coins)
            wins = existing['wins'] + 1
            matches_played = existing['matches_played'] + 1
            conn.execute(
                '''
                UPDATE game_records
                SET best_time_ms = ?, best_score = ?, best_coins = ?, wins = ?, matches_played = ?, updated_at = ?
                WHERE user_id = ? AND mode = ? AND level_key = ?
                ''',
                (best_time, best_score, best_coins, wins, matches_played, now, user['id'], mode, level_key),
            )
        else:
            conn.execute(
                '''
                INSERT INTO game_records (user_id, mode, level_key, best_time_ms, best_score, best_coins, wins, matches_played, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?)
                ''',
                (user['id'], mode, level_key, payload.timeMs, payload.score, payload.coins, now),
            )
        conn.commit()
        return {'ok': True, **fetch_user_bundle(conn, user['id'])}
    finally:
        conn.close()
