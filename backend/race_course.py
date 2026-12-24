import math

COURSE_ID = 'orbital_speedway_1'

SPAWN_BASE = [0.0, 0.7, 2.0]
SPAWN_SLOTS = [
    [-3.0, 0.7, 2.0],
    [-1.0, 0.7, 2.0],
    [1.0, 0.7, 2.0],
    [3.0, 0.7, 2.0],
]

BOUNDS_MIN = [-28.0, -22.0, -132.0]
BOUNDS_MAX = [28.0, 28.0, 18.0]

# Sequential server-verified race gates (Orbital Speedway)
CHECKPOINTS = [
    {'index': 0, 'pos': [0.0, 2.2, -63.0], 'radius': 6.0, 'gravity': 'DOWN'},
    {'index': 1, 'pos': [0.0, 2.7, -96.0], 'radius': 6.0, 'gravity': 'DOWN'},
]

GOAL_POS = [0.0, 7.0, -114.0]
GOAL_RADIUS = 3.8

ROUTE_WAYPOINTS = [
    [0.0, 0.7, 2.0],
    [0.0, 0.7, -12.0],
    [0.0, 0.7, -23.0],
    [0.0, 7.8, -34.0],
    [0.0, 7.8, -48.0],
    [0.0, 2.2, -63.0],
    [7.8, 4.5, -80.0],
    [0.0, 2.7, -96.0],
    [0.0, 2.7, -104.0],
    [0.0, 7.0, -114.0],
]

VALID_GRAVITIES = {'DOWN', 'UP', 'LEFT', 'RIGHT', 'FORWARD', 'BACKWARD'}

# Authoritative track definitions for SPEEDWAY, BASIC (Level 1), and INFINITY (seeded duel)
TRACK_MODES = {
    'SPEEDWAY': {
        'course_id': 'orbital_speedway_1',
        'name': 'Orbital Speedway',
        'is_finite': True,
        'spawn_slots': SPAWN_SLOTS,
        'bounds_min': BOUNDS_MIN,
        'bounds_max': BOUNDS_MAX,
        'checkpoints': CHECKPOINTS,
        'goal_pos': GOAL_POS,
        'goal_radius': GOAL_RADIUS,
        'start_z': 2.0,
        'goal_z': -114.0,
    },
    'BASIC': {
        'course_id': 'basic_level_1',
        'name': 'Basic Sector 1',
        'is_finite': True,
        'spawn_slots': [
            [-2.4, 0.7, 1.5],
            [-0.8, 0.7, 1.5],
            [0.8, 0.7, 1.5],
            [2.4, 0.7, 1.5],
        ],
        'bounds_min': [-24.0, -14.0, -120.0],
        'bounds_max': [26.0, 30.0, 18.0],
        'checkpoints': [
            {'index': 0, 'pos': [5.5, 2.2, -24.5], 'radius': 6.5, 'gravity': 'DOWN'},
            {'index': 1, 'pos': [0.0, 6.9, -50.0], 'radius': 6.5, 'gravity': 'DOWN'},
        ],
        'goal_pos': [0.0, 11.2, -101.5],
        'goal_radius': 4.2,
        'start_z': 1.5,
        'goal_z': -101.5,
    },
    'INFINITY': {
        'course_id': 'infinity_duel',
        'name': 'Infinity Duel',
        'is_finite': False,
        'spawn_slots': [
            [-2.4, 0.7, 1.5],
            [-0.8, 0.7, 1.5],
            [0.8, 0.7, 1.5],
            [2.4, 0.7, 1.5],
        ],
        'bounds_min': [-28.0, -24.0, -100000.0],
        'bounds_max': [28.0, 36.0, 38.0],
        'checkpoints': [],
        'goal_pos': None,
        'goal_radius': 0.0,
        'start_z': 1.5,
        'goal_z': None,
    },
}


def normalize_track_mode(raw: str | None) -> str:
    clean = str(raw or 'SPEEDWAY').strip().upper()
    if clean in ('BASIC', 'LEVEL1', 'LEVEL_1'):
        return 'BASIC'
    if clean in ('INFINITY', 'ENDLESS', 'INFINITE'):
        return 'INFINITY'
    return 'SPEEDWAY'


def get_track_spec(track_mode: str) -> dict:
    return TRACK_MODES[normalize_track_mode(track_mode)]


def dist3(a, b) -> float:
    return math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)


def is_in_bounds(pos, track_mode: str = 'SPEEDWAY') -> bool:
    spec = get_track_spec(track_mode)
    bmin = spec['bounds_min']
    bmax = spec['bounds_max']
    return (
        bmin[0] <= pos[0] <= bmax[0]
        and bmin[1] <= pos[1] <= bmax[1]
        and bmin[2] <= pos[2] <= bmax[2]
    )


def compute_course_progress(pos, next_gate_idx: int, finished: bool, track_mode: str = 'SPEEDWAY') -> float:
    """Computes monotonic progress percentage (0..100 for finite) or distance (meters for INFINITY)."""
    spec = get_track_spec(track_mode)
    if not spec['is_finite']:
        return round(max(0.0, spec['start_z'] - pos[2]), 1)
    if finished:
        return 100.0
    span = max(1.0, spec['start_z'] - spec['goal_z'])
    z_frac = max(0.0, min(0.99, (spec['start_z'] - pos[2]) / span))
    # Cap progress behind passed gate to prevent shortcutting spoofs
    if next_gate_idx == 0:
        z_frac = min(z_frac, 0.56)
    elif next_gate_idx == 1:
        z_frac = min(z_frac, 0.85)
    return round(z_frac * 100.0, 1)
