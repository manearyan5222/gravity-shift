import { PLATFORM_TYPES } from '../world/PlatformController.js';
import { ZONE_TYPES } from '../world/SpecialZone.js';
import { OBSTACLE_TYPES } from '../world/ObstacleController.js';

/**
 * Shared 4-player online race course.
 * Checkpoints, spawn slots, bounds, and Goal position mirror backend/race_course.py 1:1
 * so server-side gate & anti-cheat movement validation stays synchronized.
 */
export const MULTIPLAYER_COURSE = {
    id: 'orbital_speedway_1',
    name: 'Orbital Speedway',
    subtitle: 'First explorer to cross both checkpoints and enter the Orbital Finish Gate wins.',
    hint: '4-Player Race • Manual Gravity Shifts (Keys 1–6 or HUD Arrows) • Reach Finish Gate first!',
    isMultiplayer: true,
    spawn: [0, 0.7, 2.0],
    spawnSlots: [
        [-3.0, 0.7, 2.0],
        [-1.0, 0.7, 2.0],
        [1.0, 0.7, 2.0],
        [3.0, 0.7, 2.0],
    ],
    initialGravity: 'DOWN',
    bounds: { min: [-28, -22, -132], max: [28, 28, 18] },
    platforms: [
        // Start Grid (4 lanes wide)
        { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [10, 1.2, 10] },
        // Twin Speed Lane
        { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, -12], size: [7.5, 1.2, 11] },
        // Joined Lower Launch + Side Ascent Walls -> Ceiling Flip Highway
        { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, -24], size: [7.5, 1.2, 8.0] },
        { type: PLATFORM_TYPES.NORMAL, pos: [-4.6, 4.5, -24], size: [1.4, 9.6, 5.5] },
        { type: PLATFORM_TYPES.NORMAL, pos: [4.6, 4.5, -24], size: [1.4, 9.6, 5.5] },
        // Ceiling Highway (UP gravity — overlaps z=-24 cleanly)
        { type: PLATFORM_TYPES.NORMAL, pos: [0, 9.0, -32], size: [9.0, 1.2, 22.0] },
        // Moving Ceiling Bridge
        {
            type: PLATFORM_TYPES.MOVING,
            pos: [0, 9.0, -47],
            size: [6.0, 1.2, 6.0],
            waypoints: [[-2.8, 9.0, -47], [2.8, 9.0, -47]],
            speed: 0.85,
        },
        // Ceiling Drop Sanctuary + Joined Drop Walls -> Checkpoint 1 Floor
        { type: PLATFORM_TYPES.NORMAL, pos: [0, 9.0, -54], size: [8.0, 1.2, 6.0] },
        { type: PLATFORM_TYPES.NORMAL, pos: [-4.8, 5.2, -54], size: [1.4, 8.2, 5.5] },
        { type: PLATFORM_TYPES.NORMAL, pos: [4.8, 5.2, -54], size: [1.4, 8.2, 5.5] },
        // Checkpoint 1 Sanctuary (DOWN — extends under z=-54 drop!)
        { type: PLATFORM_TYPES.NORMAL, pos: [0, 1.5, -60], size: [9.0, 1.2, 16.0] },
        // Joined Floor-to-Right-Wall Corner Connector
        { type: PLATFORM_TYPES.NORMAL, pos: [4.5, 1.5, -70], size: [10.0, 1.2, 6.5] },
        // Right Orbital Wall (RIGHT gravity — overlaps floor edge seamlessly)
        { type: PLATFORM_TYPES.NORMAL, pos: [9.0, 4.5, -78], size: [1.2, 8.5, 22.0] },
        // Joined Wall-to-Floor Bridge -> Checkpoint 2
        { type: PLATFORM_TYPES.NORMAL, pos: [4.5, 2.0, -90], size: [10.0, 1.2, 6.5] },
        // Checkpoint 2 Final Deck
        { type: PLATFORM_TYPES.NORMAL, pos: [0, 2.0, -96], size: [9.0, 1.2, 8.0] },
        // Final Bounce Launch
        { type: PLATFORM_TYPES.BOUNCING, pos: [0, 2.0, -104], size: [5.5, 1.2, 5.5], bounceForce: 17.8 },
        // Finish Sanctuary
        { type: PLATFORM_TYPES.NORMAL, pos: [0, 6.2, -114], size: [10, 1.2, 10] },
    ],
    switches: [
        { pos: [0, 1.6, -24], dir: 'UP', cooldown: 0.5, touchRadius: 2.5 },
        { pos: [0, 7.2, -54], dir: 'DOWN', cooldown: 0.5, touchRadius: 2.5 },
        { pos: [0, 3.1, -70], dir: 'RIGHT', cooldown: 0.5, touchRadius: 2.6 },
        { pos: [7.4, 4.5, -90], dir: 'DOWN', cooldown: 0.5, touchRadius: 2.6 },
    ],
    checkpoints: [
        { pos: [0, 2.2, -63], gravity: 'DOWN' },
        { pos: [0, 2.7, -96], gravity: 'DOWN' },
    ],
    goal: { pos: [0, 7.0, -114], gravity: 'DOWN' },
    zones: [
        { type: ZONE_TYPES.FAST, pos: [0, 1.8, -12], size: [7.0, 2.4, 10.0] },
    ],
    obstacles: [
        {
            type: OBSTACLE_TYPES.BUMPER_IDOL,
            pos: [0, 7.6, -34],
            radius: 0.9,
            knockback: 10.0,
        },
        {
            type: OBSTACLE_TYPES.PULSING_BARRIER,
            pos: [7.8, 4.5, -80],
            size: [1.4, 3.6, 0.45],
            activeDuration: 1.3,
            idleDuration: 1.8,
        },
        {
            type: OBSTACLE_TYPES.GRAVITY_WELL,
            pos: [-2.8, 1.8, -14],
            wellRadius: 4.2,
            coreRadius: 0.75,
            pullStrength: 13.0,
        },
    ],
    coins: [],
    route: [
        [0, 0.7, -12],
        [0, 0.7, -24],
        [0, 7.8, -34],
        [0, 7.8, -47],
        [0, 2.2, -63],
        [7.8, 4.5, -80],
        [0, 2.7, -96],
        [0, 2.7, -104],
        [0, 7.0, -114],
    ],
};
