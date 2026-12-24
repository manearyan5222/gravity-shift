import asyncio
import json
import math
import secrets
import time
from dataclasses import dataclass, field
from typing import Optional

from fastapi import APIRouter, HTTPException, Request, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field

from .auth_utils import check_csrf_origin, enforce_rate_limit, get_client_ip, get_session_user, require_user
from .db import get_connection, utc_now_iso
from .race_course import (
    VALID_GRAVITIES,
    compute_course_progress,
    dist3,
    get_track_spec,
    is_in_bounds,
    normalize_track_mode,
)
from .security import SlidingWindowRateLimiter, sign_ws_ticket, verify_ws_ticket

router = APIRouter(prefix='/api/multiplayer', tags=['multiplayer'])
ws_router = APIRouter(tags=['multiplayer-ws'])

MIN_PLAYERS = 2
MAX_PLAYERS = 4
MAX_ACTIVE_ROOMS = 200
MAX_WS_MESSAGE_BYTES = 2048
MAX_MP_MSGS_PER_SEC = 45
COUNTDOWN_SECONDS = 3
RECONNECT_GRACE_SECONDS = 20.0
RACE_TIMEOUT_SECONDS = 240.0
MAX_VALID_SPEED_MPS = 34.0
TELEPORT_GRACE_DIST = 11.5


def _gen_room_code() -> str:
    alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    return ''.join(secrets.choice(alphabet) for _ in range(6))


@dataclass
class RaceParticipant:
    user_id: int
    username: str
    explorer_name: str
    suit_color: str
    visor_finish: str
    trim_color: str
    slot_index: int
    ready: bool = False
    connected: bool = False
    disconnected_at: Optional[float] = None
    forfeited: bool = False
    eliminated: bool = False
    respawning: bool = False
    deaths: int = 0
    ws: Optional[WebSocket] = None
    pos: list[float] = field(default_factory=lambda: [0.0, 0.7, 2.0])
    quat: list[float] = field(default_factory=lambda: [0.0, 0.0, 0.0, 1.0])
    gravity: str = 'DOWN'
    next_gate: int = 0
    progress: float = 0.0
    distance: float = 0.0
    finished: bool = False
    finish_time_ms: Optional[int] = None
    finish_rank: Optional[int] = None
    last_state_ts: float = 0.0
    violations: int = 0

    def to_public_dict(self, host_user_id: int) -> dict:
        return {
            'userId': self.user_id,
            'username': self.username,
            'explorerName': self.explorer_name,
            'suitColor': self.suit_color,
            'visorFinish': self.visor_finish,
            'trimColor': self.trim_color,
            'slot': self.slot_index,
            'isHost': self.user_id == host_user_id,
            'ready': self.ready,
            'connected': self.connected,
            'forfeited': self.forfeited,
            'eliminated': self.eliminated,
            'respawning': self.respawning,
            'deaths': self.deaths,
            'pos': self.pos,
            'quat': self.quat,
            'gravity': self.gravity,
            'nextGate': self.next_gate,
            'progress': self.progress,
            'distance': self.distance,
            'finished': self.finished,
            'finishTimeMs': self.finish_time_ms,
            'finishRank': self.finish_rank,
        }


@dataclass
class RaceRoom:
    code: str
    host_user_id: int
    is_public: bool = True
    track_mode: str = 'SPEEDWAY'  # SPEEDWAY | BASIC | INFINITY
    match_type: str = 'FRIENDLY'  # RANDOM | FRIENDLY
    max_players: int = MAX_PLAYERS
    track_seed: int = field(default_factory=lambda: secrets.randbelow(2_000_000_000) + 1)
    course_id: str = 'orbital_speedway_1'
    status: str = 'LOBBY'  # LOBBY | COUNTDOWN | RACING | FINISHED | CANCELLED
    players: dict[int, RaceParticipant] = field(default_factory=dict)
    created_at: float = field(default_factory=time.monotonic)
    countdown_remaining: int = COUNTDOWN_SECONDS
    race_started_at: Optional[float] = None
    winner_user_id: Optional[int] = None
    cancel_reason: Optional[str] = None
    finish_counter: int = 0
    results_persisted: bool = False
    countdown_task: Optional[asyncio.Task] = None
    watchdog_task: Optional[asyncio.Task] = None

    def spec(self) -> dict:
        return get_track_spec(self.track_mode)

    def is_finite(self) -> bool:
        return bool(self.spec()['is_finite'])

    def active_ordered_players(self) -> list[RaceParticipant]:
        return sorted(self.players.values(), key=lambda p: p.slot_index)

    def stand_sorted_players(self) -> list[RaceParticipant]:
        if not self.is_finite():
            # Infinity Duel: rank by furthest distance reached (tie-break: still alive first)
            def inf_key(p: RaceParticipant):
                if p.forfeited:
                    return (2, -p.distance, p.slot_index)
                return (0 if not p.eliminated else 1, -p.distance, p.slot_index)

            return sorted(self.players.values(), key=inf_key)

        def sort_key(p: RaceParticipant):
            if p.finished:
                return (0, p.finish_rank or 999, p.finish_time_ms or 99999999)
            if p.forfeited:
                return (2, 0, -p.progress)
            return (1, -p.progress, p.slot_index)

        return sorted(self.players.values(), key=sort_key)

    def next_free_slot(self) -> int:
        used = {p.slot_index for p in self.players.values()}
        for idx in range(self.max_players):
            if idx not in used:
                return idx
        return -1

    def to_snapshot(self) -> dict:
        spec = self.spec()
        ranked = self.stand_sorted_players()
        return {
            'code': self.code,
            'hostUserId': self.host_user_id,
            'isPublic': self.is_public,
            'trackMode': self.track_mode,
            'matchType': self.match_type,
            'trackName': spec['name'],
            'isFinite': spec['is_finite'],
            'trackSeed': self.track_seed,
            'courseId': self.course_id,
            'status': self.status,
            'minPlayers': MIN_PLAYERS,
            'maxPlayers': self.max_players,
            'countdown': self.countdown_remaining,
            'winnerUserId': self.winner_user_id,
            'cancelReason': self.cancel_reason,
            'players': [p.to_public_dict(self.host_user_id) for p in ranked],
        }


class MultiplayerManager:
    def __init__(self):
        self.rooms: dict[str, RaceRoom] = {}
        self.lock = asyncio.Lock()
        self.ws_rate_limiter = SlidingWindowRateLimiter()

    def _load_user_profile(self, user_id: int, username: str) -> dict:
        conn = get_connection()
        try:
            row = conn.execute(
                'SELECT explorer_name, suit_color, visor_finish, trim_color FROM player_profiles WHERE user_id = ?',
                (user_id,),
            ).fetchone()
            if not row:
                now = utc_now_iso()
                conn.execute(
                    '''
                    INSERT OR IGNORE INTO player_profiles (user_id, explorer_name, suit_color, visor_finish, trim_color, settings_json, updated_at)
                    VALUES (?, ?, '#e2e8f0', 'CYAN_CHROME', '#38bdf8', '{}', ?)
                    ''',
                    (user_id, username[:16], now),
                )
                conn.commit()
                return {
                    'explorer_name': username[:16],
                    'suit_color': '#e2e8f0',
                    'visor_finish': 'CYAN_CHROME',
                    'trim_color': '#38bdf8',
                }
            return {
                'explorer_name': row['explorer_name'],
                'suit_color': row['suit_color'],
                'visor_finish': row['visor_finish'],
                'trim_color': row['trim_color'],
            }
        finally:
            conn.close()

    async def broadcast(self, room: RaceRoom, payload: dict, exclude_user_id: Optional[int] = None) -> None:
        msg = json.dumps(payload)
        dead: list[int] = []
        for uid, p in list(room.players.items()):
            if exclude_user_id is not None and uid == exclude_user_id:
                continue
            if p.ws is not None and p.connected:
                try:
                    await p.ws.send_text(msg)
                except Exception:
                    dead.append(uid)
        for uid in dead:
            p = room.players.get(uid)
            if p:
                p.connected = False
                p.ws = None

    async def send_personal(self, ws: WebSocket, payload: dict) -> None:
        try:
            await ws.send_text(json.dumps(payload))
        except Exception:
            pass

    async def create_room(
        self,
        user: dict,
        is_public: bool = True,
        track_mode: str = 'SPEEDWAY',
        match_type: str = 'FRIENDLY',
        max_players: int = MAX_PLAYERS,
    ) -> RaceRoom:
        mode = normalize_track_mode(track_mode)
        spec = get_track_spec(mode)
        capped = max(MIN_PLAYERS, min(MAX_PLAYERS, int(max_players)))
        async with self.lock:
            if len(self.rooms) >= MAX_ACTIVE_ROOMS:
                raise HTTPException(status_code=503, detail='Server room capacity reached. Try again shortly.')
            code = _gen_room_code()
            while code in self.rooms:
                code = _gen_room_code()
            room = RaceRoom(
                code=code,
                host_user_id=user['id'],
                is_public=is_public,
                track_mode=mode,
                match_type=match_type,
                max_players=capped,
                course_id=spec['course_id'],
            )
            self._add_participant_locked(room, user)
            self.rooms[code] = room
            return room

    def _add_participant_locked(self, room: RaceRoom, user: dict) -> RaceParticipant:
        if user['id'] in room.players:
            return room.players[user['id']]
        slot = room.next_free_slot()
        if slot < 0:
            raise HTTPException(status_code=409, detail=f'Room is full ({room.max_players}/{room.max_players} players).')
        spec = room.spec()
        prof = self._load_user_profile(user['id'], user['username'])
        part = RaceParticipant(
            user_id=user['id'],
            username=user['username'],
            explorer_name=prof['explorer_name'],
            suit_color=prof['suit_color'],
            visor_finish=prof['visor_finish'],
            trim_color=prof['trim_color'],
            slot_index=slot,
            pos=list(spec['spawn_slots'][slot % len(spec['spawn_slots'])]),
        )
        room.players[user['id']] = part
        return part

    async def join_room(self, room_code: str, user: dict) -> RaceRoom:
        code = room_code.strip().upper()
        async with self.lock:
            room = self.rooms.get(code)
            if not room:
                raise HTTPException(status_code=404, detail='Race room not found.')
            if user['id'] in room.players:
                return room
            if room.status != 'LOBBY':
                raise HTTPException(status_code=409, detail='Race already started — late join is closed.')
            if len(room.players) >= room.max_players:
                raise HTTPException(status_code=409, detail=f'Race room is full ({room.max_players}/{room.max_players}).')
            self._add_participant_locked(room, user)
            await self.broadcast(room, {'type': 'room_state', 'room': room.to_snapshot()})
            return room

    async def quick_match(self, user: dict, track_mode: str = 'BASIC') -> RaceRoom:
        mode = normalize_track_mode(track_mode)
        async with self.lock:
            for room in self.rooms.values():
                if (
                    room.is_public
                    and room.match_type == 'RANDOM'
                    and room.track_mode == mode
                    and room.status == 'LOBBY'
                    and len(room.players) < room.max_players
                ):
                    self._add_participant_locked(room, user)
                    await self.broadcast(room, {'type': 'room_state', 'room': room.to_snapshot()})
                    return room
        # Random matchmaking pairs 2 players head-to-head on the same track with ghost reflections
        return await self.create_room(
            user,
            is_public=True,
            track_mode=mode,
            match_type='RANDOM',
            max_players=2,
        )

    async def list_public_rooms(self) -> list[dict]:
        async with self.lock:
            items = []
            for room in list(self.rooms.values()):
                if room.status in ('FINISHED', 'CANCELLED') and all(not p.connected for p in room.players.values()):
                    continue
                if room.is_public and room.status == 'LOBBY':
                    spec = room.spec()
                    items.append({
                        'code': room.code,
                        'players': len(room.players),
                        'maxPlayers': room.max_players,
                        'trackMode': room.track_mode,
                        'trackName': spec['name'],
                        'matchType': room.match_type,
                        'status': room.status,
                    })
            return items

    async def attach_ws(self, room_code: str, user: dict, ws: WebSocket) -> Optional[RaceRoom]:
        code = room_code.strip().upper()
        async with self.lock:
            room = self.rooms.get(code)
            if not room:
                return None
            uid = user['id']
            if uid not in room.players:
                if room.status != 'LOBBY' or len(room.players) >= room.max_players:
                    return None
                self._add_participant_locked(room, user)

            part = room.players[uid]
            part.ws = ws
            part.connected = True
            part.disconnected_at = None
            part.forfeited = False
            # Refresh profile appearance from DB on connect
            prof = self._load_user_profile(uid, user['username'])
            part.explorer_name = prof['explorer_name']
            part.suit_color = prof['suit_color']
            part.visor_finish = prof['visor_finish']
            part.trim_color = prof['trim_color']

            await self.send_personal(
                ws,
                {
                    'type': 'welcome',
                    'youUserId': uid,
                    'room': room.to_snapshot(),
                },
            )
            await self.broadcast(room, {'type': 'room_state', 'room': room.to_snapshot()}, exclude_user_id=uid)
            return room

    async def handle_ws_message(self, room_code: str, user_id: int, raw: str) -> None:
        if not isinstance(raw, str) or len(raw) > MAX_WS_MESSAGE_BYTES:
            return
        allowed, _ = self.ws_rate_limiter.check_and_record(f'mp:{user_id}', MAX_MP_MSGS_PER_SEC, 1)
        if not allowed:
            return
        try:
            data = json.loads(raw)
        except Exception:
            return
        if not isinstance(data, dict):
            return
        msg_type = data.get('type')
        code = room_code.strip().upper()

        async with self.lock:
            room = self.rooms.get(code)
            if not room or user_id not in room.players:
                return
            part = room.players[user_id]

            if msg_type == 'ready' and room.status in ('LOBBY', 'COUNTDOWN'):
                part.ready = bool(data.get('ready', True))
                if not part.ready and room.status == 'COUNTDOWN':
                    await self._abort_countdown_locked(room, 'A player unreadied.')
                else:
                    await self._maybe_start_countdown_locked(room)
                await self.broadcast(room, {'type': 'room_state', 'room': room.to_snapshot()})

            elif msg_type == 'start_race' and room.status == 'LOBBY':
                if user_id == room.host_user_id:
                    connected_players = [p for p in room.players.values() if p.connected]
                    if len(connected_players) >= MIN_PLAYERS and all(p.ready for p in connected_players):
                        await self._begin_countdown_locked(room)
                    else:
                        if part.ws:
                            await self.send_personal(
                                part.ws,
                                {'type': 'notice', 'level': 'warn', 'message': 'Need 2–4 connected ready players to start.'},
                            )

            elif msg_type == 'leave':
                await self._remove_or_forfeit_locked(room, user_id, explicit_leave=True)

            elif msg_type == 'state' and room.status == 'RACING':
                await self._process_player_state_locked(room, part, data)

            elif msg_type == 'player_died' and room.status == 'RACING':
                await self._process_player_died_locked(room, part, data)

            elif msg_type == 'ping':
                if part.ws:
                    await self.send_personal(part.ws, {'type': 'pong', 't': data.get('t')})

    async def handle_disconnect(self, room_code: str, user_id: int) -> None:
        code = room_code.strip().upper()
        async with self.lock:
            room = self.rooms.get(code)
            if not room or user_id not in room.players:
                return
            await self._remove_or_forfeit_locked(room, user_id, explicit_leave=False)

    async def _remove_or_forfeit_locked(self, room: RaceRoom, user_id: int, explicit_leave: bool) -> None:
        part = room.players.get(user_id)
        if not part:
            return
        part.ws = None
        part.connected = False

        if room.status in ('LOBBY', 'COUNTDOWN'):
            del room.players[user_id]
            if not room.players:
                self._cancel_tasks_locked(room)
                self.rooms.pop(room.code, None)
                return
            if room.host_user_id == user_id:
                next_host = min(room.players.values(), key=lambda p: p.slot_index)
                room.host_user_id = next_host.user_id
            if room.status == 'COUNTDOWN' and len(room.players) < MIN_PLAYERS:
                await self._abort_countdown_locked(room, 'Player left — waiting for 2+ players.')
            await self.broadcast(room, {'type': 'room_state', 'room': room.to_snapshot()})
            return

        if room.status == 'RACING':
            if explicit_leave:
                part.forfeited = True
                part.disconnected_at = time.monotonic()
            else:
                part.disconnected_at = time.monotonic()
            await self.broadcast(room, {'type': 'room_state', 'room': room.to_snapshot()})
            if all(not p.connected for p in room.players.values()):
                # Wait briefly in watchdog for reconnect before cancelling empty race
                return

        if room.status in ('FINISHED', 'CANCELLED') and all(not p.connected for p in room.players.values()):
            self._cancel_tasks_locked(room)
            self.rooms.pop(room.code, None)

    async def _maybe_start_countdown_locked(self, room: RaceRoom) -> None:
        if room.status != 'LOBBY':
            return
        connected = [p for p in room.players.values() if p.connected]
        if len(connected) >= MIN_PLAYERS and all(p.ready for p in connected):
            await self._begin_countdown_locked(room)

    async def _begin_countdown_locked(self, room: RaceRoom) -> None:
        room.status = 'COUNTDOWN'
        room.countdown_remaining = COUNTDOWN_SECONDS
        if room.countdown_task and not room.countdown_task.done():
            room.countdown_task.cancel()
        room.countdown_task = asyncio.create_task(self._countdown_runner(room.code))

    async def _abort_countdown_locked(self, room: RaceRoom, reason: str) -> None:
        if room.countdown_task and not room.countdown_task.done():
            room.countdown_task.cancel()
        room.countdown_task = None
        room.status = 'LOBBY'
        room.countdown_remaining = COUNTDOWN_SECONDS
        await self.broadcast(room, {'type': 'notice', 'level': 'warn', 'message': reason})

    def _cancel_tasks_locked(self, room: RaceRoom) -> None:
        if room.countdown_task and not room.countdown_task.done():
            room.countdown_task.cancel()
        if room.watchdog_task and not room.watchdog_task.done():
            room.watchdog_task.cancel()

    async def _countdown_runner(self, code: str) -> None:
        try:
            for remaining in range(COUNTDOWN_SECONDS, 0, -1):
                async with self.lock:
                    room = self.rooms.get(code)
                    if not room or room.status != 'COUNTDOWN':
                        return
                    room.countdown_remaining = remaining
                    await self.broadcast(room, {'type': 'countdown', 'seconds': remaining, 'room': room.to_snapshot()})
                await asyncio.sleep(1.0)

            async with self.lock:
                room = self.rooms.get(code)
                if not room or room.status != 'COUNTDOWN':
                    return
                connected = [p for p in room.players.values() if p.connected]
                if len(connected) < MIN_PLAYERS:
                    await self._abort_countdown_locked(room, 'Race start aborted — fewer than 2 connected players.')
                    await self.broadcast(room, {'type': 'room_state', 'room': room.to_snapshot()})
                    return

                room.status = 'RACING'
                room.countdown_remaining = 0
                room.race_started_at = time.monotonic()
                spec = room.spec()
                for p in room.players.values():
                    p.pos = list(spec['spawn_slots'][p.slot_index % len(spec['spawn_slots'])])
                    p.quat = [0.0, 0.0, 0.0, 1.0]
                    p.gravity = 'DOWN'
                    p.next_gate = 0
                    p.progress = 0.0
                    p.distance = 0.0
                    p.deaths = 0
                    p.respawning = False
                    p.eliminated = False
                    p.finished = False
                    p.finish_time_ms = None
                    p.finish_rank = None
                    p.last_state_ts = room.race_started_at
                    p.violations = 0

                await self.broadcast(room, {'type': 'race_start', 'room': room.to_snapshot()})
                if room.watchdog_task and not room.watchdog_task.done():
                    room.watchdog_task.cancel()
                room.watchdog_task = asyncio.create_task(self._race_watchdog(code))
        except asyncio.CancelledError:
            return

    async def _race_watchdog(self, code: str) -> None:
        try:
            while True:
                await asyncio.sleep(1.0)
                async with self.lock:
                    room = self.rooms.get(code)
                    if not room or room.status != 'RACING':
                        return

                    now = time.monotonic()
                    changed = False

                    # Check disconnect grace expirations
                    for p in room.players.values():
                        if not p.connected and not p.forfeited and p.disconnected_at is not None:
                            if now - p.disconnected_at >= RECONNECT_GRACE_SECONDS:
                                p.forfeited = True
                                changed = True

                    # Cancel if all players disconnected cleanly past grace or empty
                    active_or_grace = [
                        p for p in room.players.values() if p.connected or (not p.forfeited)
                    ]
                    connected_racers = [p for p in room.players.values() if p.connected]

                    if not connected_racers and all(p.forfeited for p in room.players.values()):
                        room.status = 'CANCELLED'
                        room.cancel_reason = 'All players disconnected.'
                        self.rooms.pop(code, None)
                        return

                    # If everyone else forfeited and 1 connected racer remains, let them win by forfeit
                    if len(connected_racers) == 1 and len(room.players) >= 2:
                        others = [p for p in room.players.values() if p.user_id != connected_racers[0].user_id]
                        if all(o.forfeited for o in others):
                            solo = connected_racers[0]
                            if not solo.finished:
                                room.finish_counter += 1
                                solo.finished = True
                                solo.finish_rank = room.finish_counter
                                solo.finish_time_ms = int((now - (room.race_started_at or now)) * 1000)
                                solo.progress = 100.0
                                if room.winner_user_id is None:
                                    room.winner_user_id = solo.user_id
                            await self._finalize_race_locked(room, reason='OPPONENTS_FORFEITED')
                            return

                    # Race global timeout
                    if room.race_started_at and (now - room.race_started_at >= RACE_TIMEOUT_SECONDS):
                        await self._finalize_race_locked(room, reason='RACE_TIMEOUT')
                        return

                    if changed:
                        await self.broadcast(room, {'type': 'room_state', 'room': room.to_snapshot()})
        except asyncio.CancelledError:
            return

    async def _process_player_died_locked(self, room: RaceRoom, part: RaceParticipant, data: dict) -> None:
        if part.finished or part.forfeited or part.eliminated:
            return
        part.deaths += 1
        reason = str(data.get('reason') or 'OUT OF BOUNDS')[:48]
        if room.is_finite():
            # Finite races respawn the player at the same or nearby safe spot after a brief delay
            part.respawning = True
            await self.broadcast(
                room,
                {
                    'type': 'player_respawning',
                    'userId': part.user_id,
                    'deaths': part.deaths,
                    'reason': reason,
                    'room': room.to_snapshot(),
                },
            )
            return

        # Infinity Duel: 1 life — record final distance and eliminate
        part.eliminated = True
        part.respawning = False
        await self.broadcast(
            room,
            {
                'type': 'player_eliminated',
                'userId': part.user_id,
                'distance': part.distance,
                'reason': reason,
                'room': room.to_snapshot(),
            },
        )
        await self._check_infinity_winner_locked(room)

    async def _check_infinity_winner_locked(self, room: RaceRoom) -> None:
        if room.is_finite() or room.status != 'RACING':
            return
        alive = [p for p in room.players.values() if not p.forfeited and not p.eliminated]
        eliminated = [p for p in room.players.values() if p.eliminated]
        if len(alive) == 0:
            ranked = room.stand_sorted_players()
            if ranked:
                room.winner_user_id = ranked[0].user_id
            await self._finalize_race_locked(room, reason='ALL_ELIMINATED')
        elif len(alive) == 1 and eliminated:
            leader = alive[0]
            max_elim_dist = max(p.distance for p in eliminated)
            if leader.distance >= max_elim_dist:
                room.winner_user_id = leader.user_id
                await self._finalize_race_locked(room, reason='LAST_SURVIVOR_PASSED')

    async def _process_player_state_locked(self, room: RaceRoom, part: RaceParticipant, data: dict) -> None:
        if part.finished or part.forfeited or part.eliminated:
            return
        raw_pos = data.get('pos')
        raw_quat = data.get('quat')
        grav = data.get('gravity', 'DOWN')
        is_respawn_flag = bool(data.get('respawn', False))

        if (
            not isinstance(raw_pos, list)
            or len(raw_pos) != 3
            or not all(isinstance(v, (int, float)) and math.isfinite(v) for v in raw_pos)
        ):
            return
        if grav not in VALID_GRAVITIES:
            grav = part.gravity

        new_pos = [float(raw_pos[0]), float(raw_pos[1]), float(raw_pos[2])]
        if (
            not isinstance(raw_quat, list)
            or len(raw_quat) != 4
            or not all(isinstance(v, (int, float)) and math.isfinite(v) for v in raw_quat)
        ):
            new_quat = part.quat
        else:
            new_quat = [float(v) for v in raw_quat]

        spec = room.spec()
        now = time.monotonic()
        dt = max(0.016, now - (part.last_state_ts or now))
        moved = dist3(part.pos, new_pos)
        max_allowed = MAX_VALID_SPEED_MPS * dt + TELEPORT_GRACE_DIST

        # Reject teleport / out-of-bounds spoofing (allow finite safe-spot respawns behind current progress)
        spawn_slot = spec['spawn_slots'][part.slot_index % len(spec['spawn_slots'])]
        checkpoints = spec['checkpoints']
        is_respawn_reset = (
            dist3(new_pos, spawn_slot) < 3.5
            or any(dist3(new_pos, cp['pos']) < 4.5 for cp in checkpoints[: max(1, part.next_gate)])
            or (room.is_finite() and is_respawn_flag and new_pos[2] >= part.pos[2] - 2.5)
        )
        if not is_in_bounds(new_pos, room.track_mode) or (moved > max_allowed and not is_respawn_reset):
            part.violations += 1
            if part.ws:
                await self.send_personal(
                    part.ws,
                    {
                        'type': 'correction',
                        'pos': part.pos,
                        'reason': 'Movement validation reset',
                    },
                )
            return

        part.pos = new_pos
        part.quat = new_quat
        part.gravity = grav
        part.last_state_ts = now
        if part.respawning:
            part.respawning = False

        if not room.is_finite():
            # Infinity Duel: update max distance reached and check if survivor passed eliminated player(s)
            cur_dist = max(0.0, spec['start_z'] - part.pos[2])
            if cur_dist > part.distance:
                part.distance = round(cur_dist, 1)
            part.progress = part.distance
            await self._check_infinity_winner_locked(room)
            if room.status == 'RACING':
                await self.broadcast(
                    room,
                    {
                        'type': 'race_positions',
                        'players': [p.to_public_dict(room.host_user_id) for p in room.stand_sorted_players()],
                    },
                )
            return

        # Finite Race: server-authoritative sequential gate progression
        if part.next_gate < len(checkpoints):
            cp = checkpoints[part.next_gate]
            if dist3(part.pos, cp['pos']) <= cp['radius']:
                part.next_gate += 1
                if part.ws:
                    await self.send_personal(
                        part.ws,
                        {'type': 'gate_validated', 'gate': part.next_gate},
                    )

        # Server-authoritative finish validation
        goal_pos = spec['goal_pos']
        goal_radius = spec['goal_radius']
        if part.next_gate >= len(checkpoints) and goal_pos is not None and dist3(part.pos, goal_pos) <= goal_radius:
            room.finish_counter += 1
            part.finished = True
            part.finish_rank = room.finish_counter
            part.finish_time_ms = max(100, int((now - (room.race_started_at or now)) * 1000))
            part.progress = 100.0
            if room.winner_user_id is None:
                room.winner_user_id = part.user_id

            await self.broadcast(
                room,
                {
                    'type': 'player_finished',
                    'userId': part.user_id,
                    'rank': part.finish_rank,
                    'finishTimeMs': part.finish_time_ms,
                    'room': room.to_snapshot(),
                },
            )

            active_unfinished = [
                p for p in room.players.values() if p.connected and not p.forfeited and not p.finished
            ]
            if len(active_unfinished) == 0:
                await self._finalize_race_locked(room, reason='ALL_FINISHED')
            else:
                if room.finish_counter == 1:
                    asyncio.create_task(self._post_winner_grace(room.code, delay=10.0))
            return

        part.progress = compute_course_progress(part.pos, part.next_gate, part.finished, room.track_mode)
        part.distance = round(max(0.0, spec['start_z'] - part.pos[2]), 1)
        await self.broadcast(
            room,
            {
                'type': 'race_positions',
                'players': [p.to_public_dict(room.host_user_id) for p in room.stand_sorted_players()],
            },
        )

    async def _post_winner_grace(self, code: str, delay: float = 10.0) -> None:
        await asyncio.sleep(delay)
        async with self.lock:
            room = self.rooms.get(code)
            if room and room.status == 'RACING':
                await self._finalize_race_locked(room, reason='WINNER_DECIDED')

    async def _finalize_race_locked(self, room: RaceRoom, reason: str) -> None:
        if room.status in ('FINISHED', 'CANCELLED'):
            return
        room.status = 'FINISHED'
        room.cancel_reason = reason

        ranked = room.stand_sorted_players()
        if room.winner_user_id is None and ranked:
            first_valid = next((p for p in ranked if not p.forfeited), None)
            if first_valid:
                room.winner_user_id = first_valid.user_id

        if not room.results_persisted:
            room.results_persisted = True
            self._persist_match_results(room, ranked)

        await self.broadcast(
            room,
            {
                'type': 'race_finished',
                'reason': reason,
                'winnerUserId': room.winner_user_id,
                'room': room.to_snapshot(),
            },
        )

    def _persist_match_results(self, room: RaceRoom, ranked: list[RaceParticipant]) -> None:
        results = [
            {
                'userId': p.user_id,
                'username': p.username,
                'explorerName': p.explorer_name,
                'rank': idx + 1,
                'finished': p.finished,
                'finishTimeMs': p.finish_time_ms,
                'progress': p.progress,
                'forfeited': p.forfeited,
            }
            for idx, p in enumerate(ranked)
        ]
        now = utc_now_iso()
        conn = get_connection()
        try:
            conn.execute(
                'INSERT INTO match_history (room_code, course_id, winner_user_id, results_json, created_at) VALUES (?, ?, ?, ?, ?)',
                (room.code, room.course_id, room.winner_user_id, json.dumps(results), now),
            )
            for p in ranked:
                is_win = 1 if (room.winner_user_id == p.user_id) else 0
                existing = conn.execute(
                    'SELECT best_time_ms, wins, matches_played FROM game_records WHERE user_id = ? AND mode = ? AND level_key = ?',
                    (p.user_id, 'MULTIPLAYER', room.course_id),
                ).fetchone()
                if existing:
                    best_time = existing['best_time_ms']
                    if p.finish_time_ms is not None:
                        best_time = p.finish_time_ms if best_time is None else min(best_time, p.finish_time_ms)
                    conn.execute(
                        '''
                        UPDATE game_records
                        SET best_time_ms = ?, wins = ?, matches_played = ?, updated_at = ?
                        WHERE user_id = ? AND mode = ? AND level_key = ?
                        ''',
                        (
                            best_time,
                            existing['wins'] + is_win,
                            existing['matches_played'] + 1,
                            now,
                            p.user_id,
                            'MULTIPLAYER',
                            room.course_id,
                        ),
                    )
                else:
                    conn.execute(
                        '''
                        INSERT INTO game_records (user_id, mode, level_key, best_time_ms, best_score, best_coins, wins, matches_played, updated_at)
                        VALUES (?, ?, ?, ?, 0, 0, ?, 1, ?)
                        ''',
                        (p.user_id, 'MULTIPLAYER', room.course_id, p.finish_time_ms, is_win, now),
                    )
            conn.commit()
        finally:
            conn.close()


mp_manager = MultiplayerManager()


class CreateRoomPayload(BaseModel):
    isPublic: bool = False
    trackMode: str = Field(default='SPEEDWAY', max_length=24)
    maxPlayers: int = Field(default=4, ge=2, le=4)


class MatchmakePayload(BaseModel):
    trackMode: str = Field(default='BASIC', max_length=24)


@router.get('/rooms')
async def list_rooms(request: Request):
    require_user(request)
    enforce_rate_limit(f'mp_list:{get_client_ip(request)}', max_requests=40, window_seconds=60)
    return {'rooms': await mp_manager.list_public_rooms()}


@router.post('/rooms')
async def create_room(payload: CreateRoomPayload, request: Request):
    check_csrf_origin(request)
    user = require_user(request)
    enforce_rate_limit(f'mp_create:{user["id"]}', max_requests=10, window_seconds=60)
    room = await mp_manager.create_room(
        user,
        is_public=payload.isPublic,
        track_mode=payload.trackMode,
        match_type='FRIENDLY',
        max_players=payload.maxPlayers,
    )
    return {'room': room.to_snapshot()}


@router.post('/rooms/{code}/join')
async def join_room(code: str, request: Request):
    check_csrf_origin(request)
    user = require_user(request)
    enforce_rate_limit(f'mp_join:{user["id"]}', max_requests=20, window_seconds=60)
    room = await mp_manager.join_room(code, user)
    return {'room': room.to_snapshot()}


@router.post('/matchmake')
async def matchmake(request: Request, payload: Optional[MatchmakePayload] = None):
    check_csrf_origin(request)
    user = require_user(request)
    enforce_rate_limit(f'mp_mm:{user["id"]}', max_requests=15, window_seconds=60)
    track_mode = payload.trackMode if payload else 'BASIC'
    room = await mp_manager.quick_match(user, track_mode=track_mode)
    return {'room': room.to_snapshot()}


@router.post('/ws-ticket')
async def issue_ws_ticket(request: Request):
    check_csrf_origin(request)
    user = require_user(request)
    enforce_rate_limit(f'mp_ticket:{user["id"]}', max_requests=30, window_seconds=60)
    ticket = sign_ws_ticket(user['id'], user['username'], ttl_seconds=60)
    return {'ticket': ticket, 'userId': user['id']}


@ws_router.websocket('/ws/multiplayer/{code}')
async def websocket_race(websocket: WebSocket, code: str):
    # Authenticate via HttpOnly session cookie OR signed short-lived ticket query param
    user = None
    ticket = websocket.query_params.get('ticket', '')
    if ticket:
        payload = verify_ws_ticket(ticket)
        if payload:
            user = {'id': int(payload['uid']), 'username': str(payload['usr'])}

    if user is None:
        # Fallback to HttpOnly cookie on WebSocket upgrade
        from datetime import datetime, timezone
        from .auth_utils import SESSION_COOKIE_NAME
        from .security import hash_token

        raw_token = websocket.cookies.get(SESSION_COOKIE_NAME)
        if raw_token:
            conn = get_connection()
            try:
                row = conn.execute(
                    'SELECT u.id, u.username, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?',
                    (hash_token(raw_token),),
                ).fetchone()
                if row and datetime.fromisoformat(row['expires_at']) > datetime.now(timezone.utc):
                    user = {'id': row['id'], 'username': row['username']}
            finally:
                conn.close()

    if user is None:
        await websocket.close(code=4401, reason='Authentication required')
        return

    await websocket.accept()
    room = await mp_manager.attach_ws(code, user, websocket)
    if room is None:
        await websocket.send_text(json.dumps({'type': 'error', 'message': 'Room unavailable or race already in progress.'}))
        await websocket.close(code=4404)
        return

    try:
        while True:
            raw = await websocket.receive_text()
            await mp_manager.handle_ws_message(code, user['id'], raw)
    except WebSocketDisconnect:
        await mp_manager.handle_disconnect(code, user['id'])
    except Exception:
        await mp_manager.handle_disconnect(code, user['id'])
