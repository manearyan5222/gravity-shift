import { PLATFORM_TYPES } from '../world/PlatformController.js';
import { OBSTACLE_TYPES } from '../world/ObstacleController.js';
import { EXTRA_PUZZLE_ARENAS } from './PuzzleDataExtra.js';

/**
 * Compact, deterministic spatial-gravity puzzle arenas for GRAVITY SHIFT mode.
 * Every arena reconfigures deterministically every 3.0 seconds with a 1.2s visual/audio
 * warning, holographic ghost previews of incoming geometry, and a 0.45s grace transition.
 *
 * Design invariants verified for every arena:
 * - Every GravitySwitch has a permanent anchor platform directly along its target gravity ray.
 * - Every morphing gap is <= 5.5m with alternate/grace safety so players never get stuck.
 * - Obstacles leave >= 1.8m clearance lanes and never sit directly on switches or checkpoints.
 */
export const PUZZLE_ARENAS = [
    {
        id: 'puzzle_1',
        num: 1,
        name: 'Phase Bridge',
        subtitle: 'Read the 3-second phase previews and flip between Floor and Ceiling tracks.',
        hint: 'Arena shifts every 3.0s • Cyan/Green ghosts show NEXT safe platforms • Press E or touch Switch',
        phaseCount: 2,
        shiftInterval: 3.0,
        warningLead: 1.2,
        graceWindow: 0.45,
        spawn: [0, 0.7, 1.5],
        initialGravity: 'DOWN',
        bounds: { min: [-18, -12, -54], max: [18, 18, 12] },
        platforms: [
            // Safe Spawn Anchor
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [6.5, 1.2, 6.5], anchor: true },
            // Alternating Phase 0 / Phase 1 twin bridges
            { type: PLATFORM_TYPES.NORMAL, pos: [-2.2, 0, -6.5], size: [4.5, 1.2, 6.0], phases: [0] },
            { type: PLATFORM_TYPES.NORMAL, pos: [2.4, 0, -6.5], size: [4.5, 1.2, 6.0], phases: [1] },
            // Central Safe Anchor + Overhead Catch + Joined Vertical Lift Walls
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, -13.5], size: [7.0, 1.2, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-3.6, 4.3, -13.5], size: [1.2, 9.2, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [3.6, 4.3, -13.5], size: [1.2, 9.2, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 8.6, -13.5], size: [7.0, 1.2, 6.8], anchor: true },
            // Sliding Ceiling Glider (always solid; smoothly glides between z=-18.5 and z=-23.0)
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [0, 8.6, -18.5],
                size: [5.8, 1.2, 6.2],
                phasePoses: {
                    0: [0, 8.6, -18.5],
                    1: [0, 8.6, -23.0],
                },
            },
            // Far Ceiling Anchor + Lower Drop Anchor + Joined End Pillar
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 8.6, -28.5], size: [7.0, 1.2, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-3.6, 4.5, -28.5], size: [1.2, 8.8, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0.4, -28.5], size: [7.0, 1.2, 6.8], anchor: true },
            // Lower Alternating Bridges toward Goal
            { type: PLATFORM_TYPES.NORMAL, pos: [2.3, 0.4, -35.2], size: [4.5, 1.2, 5.8], phases: [0] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-2.3, 0.4, -35.2], size: [4.5, 1.2, 5.8], phases: [1] },
            // Goal Anchor
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0.4, -42.2], size: [7.2, 1.2, 6.8], anchor: true },
        ],
        switches: [
            { pos: [0, 1.6, -13.8], dir: 'UP', cooldown: 0.4, touchRadius: 2.0 },
            { pos: [0, 6.9, -28.5], dir: 'DOWN', cooldown: 0.4, touchRadius: 2.0 },
        ],
        checkpoints: [
            { pos: [1.9, 0.7, -13.5], gravity: 'DOWN' },
            { pos: [1.9, 1.1, -28.5], gravity: 'DOWN' },
        ],
        goal: { pos: [0, 1.2, -42.2], gravity: 'DOWN' },
        coins: [
            { pos: [-2.2, 1.6, -6.5] },
            { pos: [0, 6.9, -21.0] },
        ],
        obstacles: [],
        route: [
            [0, 0.7, -6.5],
            [0, 0.7, -13.5],
            [0, 7.4, -18.5],
            [0, 7.4, -28.5],
            [0, 1.2, -35.2],
            [0, 1.2, -42.2],
        ],
    },
    {
        id: 'puzzle_2',
        num: 2,
        name: 'Prism Walls',
        subtitle: 'Navigate alternating Left and Right gravity walls with clear hazard lanes.',
        hint: 'Use LEFT (Purple) & RIGHT (Red) wall shifts • Dodge sweepers cleanly on wide lanes',
        phaseCount: 2,
        shiftInterval: 3.0,
        warningLead: 1.2,
        graceWindow: 0.45,
        spawn: [0, 0.7, 1.5],
        initialGravity: 'DOWN',
        bounds: { min: [-20, -12, -56], max: [20, 20, 12] },
        platforms: [
            // Start Deck + Joined Left Floor-Wall Bridge + Left Wall Catch Anchor
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [7.6, 1.2, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-4.2, 0, 0], size: [6.8, 1.2, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-7.2, 3.6, 0], size: [1.2, 7.6, 6.8], anchor: true },
            // Alternating Left Wall Bridge (Phase 0 & Phase 1 staggered upper/lower ledges so always passable)
            { type: PLATFORM_TYPES.NORMAL, pos: [-7.2, 4.6, -7.2], size: [1.2, 6.5, 6.5], phases: [0] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-7.2, 2.2, -7.2], size: [1.2, 6.5, 6.5], phases: [1] },
            // Left Wall End Anchor + Lower Floor Catch Joined
            { type: PLATFORM_TYPES.NORMAL, pos: [-7.2, 3.6, -14.2], size: [1.2, 7.6, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-4.0, 0, -14.2], size: [7.6, 1.2, 6.8], anchor: true },
            // Mid Floor Bridge (glides X cleanly across center)
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [-2.0, 0, -20.0],
                size: [6.2, 1.2, 5.2],
                phasePoses: {
                    0: [-2.4, 0, -20.0],
                    1: [0.0, 0, -20.0],
                },
            },
            // Mid Checkpoint Sanctuary + Joined Floor-to-Right-Wall Connector + Right Wall Catch
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, -26.0], size: [8.2, 1.2, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [4.2, 0, -26.0], size: [6.8, 1.2, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [7.4, 3.6, -26.0], size: [1.2, 7.6, 6.8], anchor: true },
            // Right Wall Alternating Steps
            { type: PLATFORM_TYPES.NORMAL, pos: [7.4, 5.0, -32.8], size: [1.2, 6.0, 6.2], phases: [0] },
            { type: PLATFORM_TYPES.NORMAL, pos: [7.4, 2.0, -32.8], size: [1.2, 6.0, 6.2], phases: [1] },
            // Right Wall End Anchor + Joined Lower Return Anchor
            { type: PLATFORM_TYPES.NORMAL, pos: [7.4, 3.6, -39.5], size: [1.2, 7.6, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [4.2, 0.8, -39.5], size: [7.6, 1.2, 6.8], anchor: true },
            // Final Goal Anchor
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0.8, -46.5], size: [7.5, 1.2, 6.8], anchor: true },
        ],
        powerups: [
            { type: 'SHIELD', pos: [-5.4, 3.6, -7.2] },
            { type: 'MAGNET', pos: [0, 1.8, -26.0] },
        ],
        switches: [
            { pos: [-2.0, 1.6, 0], dir: 'LEFT', cooldown: 0.4, touchRadius: 2.0 },
            { pos: [-5.5, 3.6, -14.2], dir: 'DOWN', cooldown: 0.4, touchRadius: 2.0 },
            { pos: [2.2, 1.6, -26.0], dir: 'RIGHT', cooldown: 0.4, touchRadius: 2.0 },
            { pos: [5.7, 3.6, -39.5], dir: 'DOWN', cooldown: 0.4, touchRadius: 2.0 },
        ],
        checkpoints: [
            { pos: [-2.6, 0.7, -24.2], gravity: 'DOWN' },
        ],
        goal: { pos: [0, 1.6, -46.5], gravity: 'DOWN' },
        coins: [
            { pos: [-5.5, 4.6, -7.2] },
            { pos: [5.5, 5.0, -32.8] },
        ],
        obstacles: [
            // Centered half-width pulsing barrier with wide 2.6m walk/jump bypass lanes on both sides!
            {
                type: OBSTACLE_TYPES.PULSING_BARRIER,
                pos: [0, 1.2, -26.8],
                size: [2.6, 1.1, 0.4],
                activeDuration: 1.2,
                idleDuration: 1.8,
            },
        ],
        route: [
            [-5.6, 3.6, 0],
            [-5.6, 3.6, -14.2],
            [0, 0.8, -26.0],
            [5.8, 3.6, -39.5],
            [0, 1.5, -46.5],
        ],
    },
    {
        id: 'puzzle_3',
        num: 3,
        name: 'Sixfold Core',
        subtitle: 'Ride a 3-phase orbital elevator across Forward and Backward wall faces.',
        hint: '3-Phase Cycle (A → B → C every 3.0s) • Master FORWARD (Green) & BACKWARD (White) walls',
        phaseCount: 3,
        shiftInterval: 3.0,
        warningLead: 1.2,
        graceWindow: 0.45,
        spawn: [0, 0.7, 1.5],
        initialGravity: 'DOWN',
        bounds: { min: [-20, -10, -44], max: [20, 26, 14] },
        platforms: [
            // Start Deck -> Joined Forward Floor Apron -> Forward Wall Catch
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [7.2, 1.2, 12.6], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 3.2, -9.5], size: [7.5, 7.4, 1.2], anchor: true },
            // 3-Phase Climbing Wall Lift
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [-3.2, 6.8, -9.5],
                size: [5.5, 5.5, 1.2],
                phasePoses: {
                    0: [-3.2, 6.8, -9.5],
                    1: [0.0, 9.8, -9.5],
                    2: [3.2, 6.8, -9.5],
                },
            },
            // Upper Forward Terrace joined right into Ceiling Catch Anchor (+Y)!
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 14.5, -9.5], size: [8.2, 7.4, 1.2], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 18.0, -9.5], size: [7.8, 1.2, 6.8], anchor: true },
            // Ceiling Stepping Tiles (UP gravity) across 3 phases
            { type: PLATFORM_TYPES.NORMAL, pos: [-2.4, 18.0, -15.6], size: [4.5, 1.2, 5.6], phases: [0, 1] },
            { type: PLATFORM_TYPES.NORMAL, pos: [2.4, 18.0, -15.6], size: [4.5, 1.2, 5.6], phases: [1, 2] },
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [0, 18.0, -21.8],
                size: [6.0, 1.2, 5.8],
                phasePoses: {
                    0: [0, 18.0, -21.8],
                    1: [0, 18.0, -21.8],
                    2: [0, 18.0, -24.0],
                },
            },
            // Far Ceiling Anchor joined cleanly to Back Wall & Lower Return Floor
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 18.0, -23.5], size: [7.6, 1.2, 11.4], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 11.4, -18.5], size: [7.6, 14.4, 1.2], anchor: true },
            // Lower Return Catch directly joined with Back Wall
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 4.2, -20.5], size: [7.2, 1.2, 7.4], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-2.2, 4.2, -27.2], size: [4.5, 1.2, 5.8], phases: [0, 1] },
            { type: PLATFORM_TYPES.NORMAL, pos: [2.2, 4.2, -27.2], size: [4.5, 1.2, 5.8], phases: [1, 2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 4.2, -34.2], size: [7.5, 1.2, 7.0], anchor: true },
        ],
        powerups: [
            { type: 'AERO', pos: [0, 16.0, -10.5] },
        ],
        switches: [
            { pos: [0, 1.6, -2.0], dir: 'FORWARD', cooldown: 0.4, touchRadius: 2.2 },
            { pos: [0, 15.2, -7.8], dir: 'UP', cooldown: 0.4, touchRadius: 2.2 },
            { pos: [0, 16.2, -28.0], dir: 'BACKWARD', cooldown: 0.4, touchRadius: 2.2 },
            { pos: [0, 11.4, -20.2], dir: 'DOWN', cooldown: 0.4, touchRadius: 2.2 },
        ],
        checkpoints: [
            { pos: [2.2, 14.0, -8.1], gravity: 'FORWARD' },
            { pos: [-2.0, 4.9, -20.5], gravity: 'DOWN' },
        ],
        goal: { pos: [0, 5.0, -34.2], gravity: 'DOWN' },
        coins: [
            { pos: [-3.2, 6.8, -7.8] },
            { pos: [2.4, 16.3, -15.6] },
        ],
        obstacles: [],
        route: [
            [0, 3.2, -8.0],
            [0, 9.8, -8.0],
            [0, 16.6, -9.5],
            [0, 16.6, -28.0],
            [0, 12.8, -20.2],
            [0, 4.9, -20.5],
            [0, 5.0, -34.2],
        ],
    },
    {
        id: 'puzzle_4',
        num: 4,
        name: 'Chrono Tesseract',
        subtitle: 'All six gravity planes unite inside a tri-phase shifting orbital vault.',
        hint: 'All 6 Gravity Directions • Clear bypass lanes around hazards across every 3.0s shift',
        phaseCount: 3,
        shiftInterval: 3.0,
        warningLead: 1.2,
        graceWindow: 0.45,
        spawn: [0, 0.7, 1.5],
        initialGravity: 'DOWN',
        bounds: { min: [-24, -14, -64], max: [24, 26, 14] },
        platforms: [
            // Anchor 1 (DOWN)
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [6.8, 1.2, 6.8], anchor: true },
            // Shifted 3-phase floor tiles leading to Left Switch Anchor
            { type: PLATFORM_TYPES.NORMAL, pos: [-2.4, 0, -6.5], size: [4.5, 1.2, 5.8], phases: [0, 2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [2.4, 0, -6.5], size: [4.5, 1.2, 5.8], phases: [1, 2] },
            // Floor Anchor -> Joined Left Floor Connector -> Left Wall Catch Anchor
            { type: PLATFORM_TYPES.NORMAL, pos: [-2.5, 0, -13.0], size: [12.0, 1.2, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-8.5, 3.5, -13.0], size: [1.2, 7.8, 6.8], anchor: true },
            // Left Wall Track & 3-Phase Lift -> Joined Left Wall to Ceiling Catch!
            { type: PLATFORM_TYPES.NORMAL, pos: [-8.5, 3.5, -20.0], size: [1.2, 7.2, 6.8], anchor: true },
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [-8.5, 5.0, -27.2],
                size: [1.2, 6.8, 6.4],
                phasePoses: {
                    0: [-8.5, 3.5, -27.2],
                    1: [-8.5, 6.5, -27.2],
                    2: [-8.5, 8.5, -27.2],
                },
            },
            { type: PLATFORM_TYPES.NORMAL, pos: [-8.5, 8.6, -27.2], size: [1.2, 8.0, 6.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-5.8, 12.2, -27.2], size: [9.2, 1.2, 7.2], anchor: true },
            // Ceiling Stepping Tiles -> Right Ceiling Anchor Joined Directly to Right Wall!
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 12.2, -29.5], size: [6.4, 1.2, 5.8], phases: [0, 1] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 12.2, -33.5], size: [6.4, 1.2, 5.8], phases: [1, 2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [6.2, 12.2, -34.5], size: [9.2, 1.2, 7.0], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [10.5, 7.5, -39.5], size: [1.2, 11.2, 12.0], anchor: true },
            // Right Wall Forward Hub joined across X and Z -> Forward Wall Catch!
            { type: PLATFORM_TYPES.NORMAL, pos: [5.5, 6.5, -45.0], size: [11.2, 8.5, 1.2], anchor: true },
            // Forward Wall Back Hub joined cleanly -> Back Wall Anchor -> Lower Drop Catch!
            { type: PLATFORM_TYPES.NORMAL, pos: [1.5, 6.5, -45.0], size: [6.4, 8.5, 1.2], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [1.5, 6.5, -38.0], size: [7.2, 12.6, 1.2], anchor: true },
            // Lower Drop Catch joined to Back Wall + shifting finish tile + Goal
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0.5, -39.5], size: [7.8, 1.2, 7.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-2.2, 0.5, -46.0], size: [4.6, 1.2, 5.8], phases: [0, 2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [2.2, 0.5, -46.0], size: [4.6, 1.2, 5.8], phases: [1, 2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0.5, -52.8], size: [8.0, 1.2, 7.8], anchor: true },
        ],
        powerups: [
            { type: 'SHIELD', pos: [-6.8, 10.6, -27.2] },
            { type: 'MAGNET', pos: [0, 2.2, -39.5] },
        ],
        switches: [
            { pos: [-2.0, 1.6, -13.0], dir: 'LEFT', cooldown: 0.4, touchRadius: 2.1 },
            { pos: [-6.8, 8.2, -27.2], dir: 'UP', cooldown: 0.4, touchRadius: 2.2 },
            { pos: [5.5, 10.4, -34.5], dir: 'RIGHT', cooldown: 0.4, touchRadius: 2.2 },
            { pos: [8.7, 6.5, -36.5], dir: 'FORWARD', cooldown: 0.4, touchRadius: 2.2 },
            { pos: [1.5, 6.5, -43.3], dir: 'BACKWARD', cooldown: 0.4, touchRadius: 2.2 },
            { pos: [1.5, 5.2, -39.7], dir: 'DOWN', cooldown: 0.4, touchRadius: 2.2 },
        ],
        checkpoints: [
            { pos: [-6.8, 3.5, -20.0], gravity: 'LEFT' },
            { pos: [8.8, 6.5, -34.5], gravity: 'RIGHT' },
            { pos: [-1.8, 1.2, -39.5], gravity: 'DOWN' },
        ],
        goal: { pos: [0, 1.4, -52.8], gravity: 'DOWN' },
        coins: [
            { pos: [2.4, 1.6, -6.5] },
            { pos: [5.5, 10.4, -32.2] },
        ],
        obstacles: [
            // Side bumper + optional off-lane gravity well so center path & edges stay cleanly navigable
            {
                type: OBSTACLE_TYPES.BUMPER_IDOL,
                pos: [2.4, 1.5, -13.0],
                radius: 0.8,
                knockback: 7.5,
            },
            {
                type: OBSTACLE_TYPES.GRAVITY_WELL,
                pos: [3.4, 1.8, -39.5],
                wellRadius: 3.6,
                coreRadius: 0.7,
                pullStrength: 11.0,
            },
        ],
        route: [
            [-6.8, 3.5, -13.0],
            [-6.8, 3.5, -20.0],
            [-6.8, 10.8, -27.2],
            [5.5, 10.8, -34.5],
            [8.8, 6.5, -34.5],
            [1.5, 6.5, -43.3],
            [0, 1.4, -39.5],
            [0, 1.4, -52.8],
        ],
    },
    ...EXTRA_PUZZLE_ARENAS,
];
