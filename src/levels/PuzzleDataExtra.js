import { PLATFORM_TYPES } from '../world/PlatformController.js';
import { OBSTACLE_TYPES } from '../world/ObstacleController.js';

/**
 * Advanced multi-phase 3-second shifting puzzle arenas (Puzzles 5–8).
 * Every arena preserves strict fairness invariants:
 * - Spawn, Goal, and all Checkpoints rest on permanent `anchor: true` platforms.
 * - Wall/ceiling transitions join cleanly at corners for manual 6-axis gravity rolling.
 * - Every hazard leaves clear bypass clearance lanes and >= 2.6m distance from safe anchors.
 * - Morphing geometry uses deterministic phasePoses / phaseRots / phases with 1.2s ghost previews.
 */
export const EXTRA_PUZZLE_ARENAS = [
    // ─── PUZZLE 5: TWIN HELIX (3 Phases, Solar Foundry) ─────────────────────
    {
        id: 'puzzle_5',
        num: 5,
        biome: 'solar_foundry',
        name: 'Twin Helix',
        subtitle: 'Interlocking spiral towers with rotating phase drawbridges and slow-precision beams.',
        hint: '3-Phase Cycle (A→B→C) • Combine LEFT/UP/RIGHT rolls with SLOW zones & Bounce lifts',
        phaseCount: 3,
        shiftInterval: 3.0,
        warningLead: 1.2,
        graceWindow: 0.45,
        spawn: [0, 0.7, 1.5],
        initialGravity: 'DOWN',
        bounds: { min: [-24, -14, -92], max: [24, 28, 14] },
        platforms: [
            // Anchor 0: Spawn Citadel
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [8.0, 1.2, 7.6], anchor: true },
            // Split Twin Helix Phase Bridges (alternating Left/Center/Right across 3 phases)
            { type: PLATFORM_TYPES.NORMAL, pos: [-3.4, 0, -7.2], size: [4.8, 1.2, 6.2], phases: [0, 1] },
            { type: PLATFORM_TYPES.NORMAL, pos: [3.4, 0, -7.2], size: [4.8, 1.2, 6.2], phases: [1, 2] },
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [0, 0, -13.6],
                size: [5.2, 1.2, 5.4],
                phasePoses: {
                    0: [-3.0, 0, -13.6],
                    1: [0, 0, -13.6],
                    2: [3.0, 0, -13.6],
                },
            },
            // Anchor 1: West Wall Junction (Checkpoint 1)
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, -20.5], size: [10.0, 1.2, 7.2], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-6.8, 0, -20.5], size: [6.4, 1.2, 7.2], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-9.8, 5.0, -20.5], size: [1.2, 10.6, 7.2], anchor: true },
            // Left Helix Ascending Track + Phase-Rotating Tilt Slab
            { type: PLATFORM_TYPES.NORMAL, pos: [-9.8, 5.0, -27.5], size: [1.2, 8.2, 6.6], phases: [0, 2] },
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [-9.8, 6.8, -34.0],
                size: [1.2, 6.8, 6.2],
                phasePoses: {
                    0: [-9.8, 4.4, -34.0],
                    1: [-9.8, 7.2, -34.0],
                    2: [-9.8, 9.6, -34.0],
                },
            },
            // Ceiling Corner Join (+Y) into Overhead Gallery
            { type: PLATFORM_TYPES.NORMAL, pos: [-9.8, 9.6, -40.5], size: [1.2, 9.6, 7.2], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-6.0, 14.0, -40.5], size: [8.8, 1.2, 7.6], anchor: true },
            // Overhead Drawbridge rotating flat/tilted between phases (wait-safe anchor flanks!)
            {
                type: PLATFORM_TYPES.NORMAL,
                pos: [0, 14.0, -40.5],
                size: [6.6, 1.2, 5.6],
                phaseRots: {
                    0: [0, 0, 0],
                    1: [0, 0, 0.28],
                    2: [0, 0, -0.28],
                },
            },
            // Anchor 2: East Ceiling Junction (Checkpoint 2) joined straight to Right Wall
            { type: PLATFORM_TYPES.NORMAL, pos: [6.0, 14.0, -40.5], size: [8.8, 1.2, 7.6], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [9.8, 9.6, -40.5], size: [1.2, 9.6, 7.6], anchor: true },
            // East Wall Descent Gallery with alternating upper/lower plates
            { type: PLATFORM_TYPES.NORMAL, pos: [9.8, 9.0, -47.5], size: [1.2, 7.2, 6.4], phases: [0, 1] },
            { type: PLATFORM_TYPES.NORMAL, pos: [9.8, 4.8, -47.5], size: [1.2, 7.2, 6.4], phases: [1, 2] },
            // Anchor 3: Lower East Recovery Hall (Checkpoint 3)
            { type: PLATFORM_TYPES.NORMAL, pos: [9.8, 4.8, -54.5], size: [1.2, 9.6, 7.4], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [6.2, 0.4, -54.5], size: [8.6, 1.2, 7.6], anchor: true },
            // Final Twin-Lane Run: Slow Precision Bridge + Bounce Pad + Rotating Disc
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0.4, -60.5], size: [12.0, 1.2, 8.0], anchor: true },
            { type: PLATFORM_TYPES.ROTATING, pos: [0, 0.4, -67.5], size: [6.6, 1.2, 6.6], axis: [0, 1, 0], rotSpeed: 0.72 },
            { type: PLATFORM_TYPES.BOUNCING, pos: [0, 0.4, -73.2], size: [5.4, 1.2, 4.8], bounceForce: 15.0 },
            // Safety catch deck below the rotating bridge
            { type: PLATFORM_TYPES.NORMAL, pos: [0, -3.2, -67.5], size: [12.0, 1.2, 16.0], anchor: true },
            // Elevated Goal Sanctuary
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 2.8, -79.2], size: [8.8, 1.2, 8.0], anchor: true },
        ],
        zones: [
            { type: 'SLOW', pos: [0, 15.8, -40.5], size: [5.8, 2.6, 5.4], speedMultiplier: 0.5 },
            { type: 'FAST', pos: [0, 2.2, -60.5], size: [4.2, 2.4, 7.2], speedMultiplier: 1.65 },
        ],
        obstacles: [
            {
                type: OBSTACLE_TYPES.THORN_SWEEPER,
                pos: [0, 1.4, -20.5],
                size: [1.0, 1.0, 3.8],
                waypoints: [[-3.0, 1.4, -20.5], [3.0, 1.4, -20.5]],
                speed: 1.5,
            },
            {
                type: OBSTACLE_TYPES.PULSING_BARRIER,
                pos: [-3.2, 15.8, -40.5],
                size: [0.45, 2.2, 3.2],
                idleDuration: 1.9,
                warningDuration: 0.7,
                activeDuration: 1.2,
            },
            {
                type: OBSTACLE_TYPES.SPIN_BLADE,
                pos: [0, 1.5, -60.5],
                size: [4.4, 0.65, 0.6],
                axis: [0, 1, 0],
                rotSpeed: 1.25,
            },
        ],
        powerups: [
            { type: 'SHIELD', pos: [-5.4, 15.6, -40.5] },
            { type: 'AERO', pos: [0, 2.0, -56.2] },
        ],
        checkpoints: [
            { pos: [-4.2, 1.2, -20.5], gravity: 'DOWN' },
            { pos: [6.4, 12.8, -40.5], gravity: 'UP' },
            { pos: [6.4, 1.2, -54.5], gravity: 'DOWN' },
        ],
        goal: { pos: [0, 3.7, -79.2], gravity: 'DOWN' },
        coins: [
            { pos: [3.4, 1.8, -7.2] },
            { pos: [-8.2, 7.2, -34.0] },
            { pos: [0, 6.2, -73.2] },
        ],
        route: [
            [0, 1.2, -13.6],
            [-6.8, 1.2, -20.5],
            [-8.4, 6.8, -34.0],
            [-6.0, 12.8, -40.5],
            [6.0, 12.8, -40.5],
            [8.4, 6.8, -47.5],
            [6.2, 1.2, -54.5],
            [0, 1.5, -67.5],
            [0, 3.7, -79.2],
        ],
    },

    // ─── PUZZLE 6: PENDULUM VAULT (4 Phases A-D, Emerald Canopy) ────────────
    {
        id: 'puzzle_6',
        num: 6,
        biome: 'emerald_canopy',
        name: 'Pendulum Vault',
        subtitle: 'A 4-phase clockwork vault blending Forward/Backward climbs, Breakables, and patrolling bots.',
        hint: '4-Phase Cycle (A→B→C→D) • Time your jump across swinging slabs • Shield blocks Hunter Bot!',
        phaseCount: 4,
        shiftInterval: 3.0,
        warningLead: 1.2,
        graceWindow: 0.45,
        spawn: [0, 0.7, 1.5],
        initialGravity: 'DOWN',
        bounds: { min: [-26, -14, -98], max: [26, 30, 14] },
        platforms: [
            // Anchor 0: Entry Vault Deck
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [8.4, 1.2, 7.8], anchor: true },
            // 4-Phase Sweeping Pendulum Stepping Stones
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [-3.5, 0, -7.2],
                size: [5.4, 1.2, 5.4],
                phasePoses: {
                    0: [-3.5, 0, -7.2],
                    1: [0, 0, -7.2],
                    2: [3.5, 0, -7.2],
                    3: [0, 0, -7.2],
                },
            },
            { type: PLATFORM_TYPES.NORMAL, pos: [-3.0, 0, -13.8], size: [4.8, 1.2, 5.4], phases: [0, 1, 3] },
            { type: PLATFORM_TYPES.NORMAL, pos: [3.0, 0, -13.8], size: [4.8, 1.2, 5.4], phases: [1, 2, 3] },
            // Anchor 1: Forward Gravity Wall Base (Checkpoint 1)
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, -21.0], size: [9.6, 1.2, 8.6], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 6.2, -25.2], size: [9.6, 13.0, 1.2], anchor: true },
            // Shifting Horizontal Ledge Mid-Wall (Forward gravity!)
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [-3.8, 9.0, -25.2],
                size: [5.4, 5.4, 1.2],
                phasePoses: {
                    0: [-3.8, 7.0, -25.2],
                    1: [0, 10.5, -25.2],
                    2: [3.8, 7.0, -25.2],
                    3: [0, 8.5, -25.2],
                },
            },
            // Anchor 2: High Gallery Terrace joined straight from Forward Wall (Checkpoint 2)
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 12.6, -25.2], size: [10.4, 1.2, 9.2], anchor: true },
            // Fast/Slow alternating bridge with trick Breakable & Disappearing outer rails
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 12.6, -34.5], size: [7.0, 1.2, 11.2], anchor: true },
            { type: PLATFORM_TYPES.BREAKABLE, pos: [-5.8, 12.6, -34.5], size: [4.6, 1.2, 6.0], delay: 0.9, respawn: 2.5 },
            { type: PLATFORM_TYPES.DISAPPEARING, pos: [5.8, 12.6, -34.5], size: [4.6, 1.2, 6.0], delay: 1.1, respawn: 2.5 },
            // 4-Phase Rotating Tilt Crossway
            {
                type: PLATFORM_TYPES.NORMAL,
                pos: [0, 12.6, -45.5],
                size: [6.8, 1.2, 9.2],
                phaseRots: {
                    0: [0, 0, 0],
                    1: [0.16, 0, 0.2],
                    2: [0, 0, 0],
                    3: [-0.16, 0, -0.2],
                },
            },
            // Anchor 3: Back Wall Descent Deck (Checkpoint 3)
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 12.6, -54.5], size: [10.6, 1.2, 8.4], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 6.8, -50.8], size: [9.4, 12.6, 1.2], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0.8, -54.5], size: [11.6, 1.2, 11.0], anchor: true },
            // Final Hunter Wing: 4-phase triple lane toward Goal!
            { type: PLATFORM_TYPES.NORMAL, pos: [-4.4, 0.8, -64.5], size: [4.6, 1.2, 7.6], phases: [0, 2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0.8, -64.5], size: [4.8, 1.2, 7.6], phases: [1, 3] },
            { type: PLATFORM_TYPES.NORMAL, pos: [4.4, 0.8, -64.5], size: [4.6, 1.2, 7.6], phases: [0, 1, 2] },
            // Anchor 4: Pre-Goal Sanctuary (Checkpoint 4) + final bridge
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0.8, -73.0], size: [10.4, 1.2, 8.0], anchor: true },
            { type: PLATFORM_TYPES.BOUNCING, pos: [0, 0.8, -79.2], size: [5.4, 1.2, 4.8], bounceForce: 14.5 },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 2.8, -85.8], size: [9.2, 1.2, 8.4], anchor: true },
        ],
        zones: [
            { type: 'FAST', pos: [0, 14.4, -32.0], size: [5.4, 2.4, 5.4], speedMultiplier: 1.75 },
            { type: 'SLOW', pos: [0, 14.4, -37.5], size: [5.4, 2.4, 4.6], speedMultiplier: 0.45 },
        ],
        obstacles: [
            {
                type: OBSTACLE_TYPES.SPIN_BLADE,
                pos: [0, 13.8, -34.5],
                size: [4.6, 0.65, 0.6],
                axis: [0, 1, 0],
                rotSpeed: 1.2,
            },
            {
                type: OBSTACLE_TYPES.CRUSHER,
                pos: [-3.4, 2.8, -55.0],
                size: [2.6, 2.8, 2.6],
                waypoints: [[-3.4, 2.8, -55.0], [-3.4, 6.2, -55.0]],
                speed: 1.45,
            },
            {
                type: OBSTACLE_TYPES.GRAVITY_WELL,
                pos: [4.6, 2.4, -55.0],
                wellRadius: 3.4,
                coreRadius: 0.65,
                pullStrength: 9.0,
            },
            {
                type: OBSTACLE_TYPES.PULSING_BARRIER,
                pos: [0, 2.4, -73.0],
                size: [3.2, 2.0, 0.45],
                idleDuration: 2.0,
                warningDuration: 0.75,
                activeDuration: 1.1,
            },
        ],
        powerups: [
            { type: 'SHIELD', pos: [0, 2.0, -52.5] },
            { type: 'MAGNET', pos: [-5.8, 14.4, -34.5] },
            { type: 'AERO', pos: [0, 2.4, -70.6] },
        ],
        bots: [
            { type: 'HELPER', pos: [-3.6, 14.8, -26.5], followPlayer: false, patrolRadius: 1.5, zoneRadius: 3.2 },
            { type: 'HUNTER', pos: [3.8, 2.6, -73.0], patrolRadius: 2.2, detectRadius: 7.5, zoneRadius: 1.5, chaseSpeed: 2.4 },
        ],
        checkpoints: [
            { pos: [-2.8, 0.7, -19.8], gravity: 'DOWN' },
            { pos: [3.2, 13.4, -25.2], gravity: 'DOWN' },
            { pos: [0, 1.5, -57.5], gravity: 'DOWN' },
            { pos: [-3.2, 1.5, -73.0], gravity: 'DOWN' },
        ],
        goal: { pos: [0, 3.7, -85.8], gravity: 'DOWN' },
        coins: [
            { pos: [0, 14.5, -34.5] },
            { pos: [5.8, 14.5, -34.5] },
            { pos: [0, 5.8, -79.2] },
        ],
        route: [
            [0, 1.2, -7.2],
            [0, 1.2, -21.0],
            [0, 10.5, -24.0],
            [0, 13.4, -25.2],
            [0, 13.4, -45.5],
            [0, 13.4, -54.5],
            [0, 1.6, -54.5],
            [0, 1.6, -73.0],
            [0, 3.7, -85.8],
        ],
    },

    // ─── PUZZLE 7: MOBIUS SPIRE (4 Phases A-D, Sovereign Gold) ──────────────
    {
        id: 'puzzle_7',
        num: 7,
        biome: 'sovereign_gold',
        name: 'Mobius Spire',
        subtitle: 'Ascend a soaring vertical 6-axis spire across 4-phase elevator rings and sky flippers.',
        hint: 'Climb y=0 → y=+24 • Chain DOWN → RIGHT → UP → LEFT → FORWARD → BACKWARD shifts',
        phaseCount: 4,
        shiftInterval: 3.0,
        warningLead: 1.2,
        graceWindow: 0.45,
        spawn: [0, 0.7, 1.5],
        initialGravity: 'DOWN',
        bounds: { min: [-26, -12, -94], max: [26, 40, 14] },
        platforms: [
            // Ground Sanctuary
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [8.4, 1.2, 8.0], anchor: true },
            // Bounce shaft up to Tier 1 + side anchor step
            { type: PLATFORM_TYPES.BOUNCING, pos: [0, 0, -7.5], size: [5.8, 1.2, 5.8], bounceForce: 17.5 },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 4.4, -14.0], size: [9.6, 1.2, 7.8], anchor: true },
            // Joined Right Wall Climb (RIGHT gravity)
            { type: PLATFORM_TYPES.NORMAL, pos: [5.2, 4.4, -14.0], size: [6.8, 1.2, 7.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [8.4, 9.2, -14.0], size: [1.2, 10.6, 7.8], anchor: true },
            // 4-Phase Vertical Wall Elevator
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [8.4, 11.2, -21.5],
                size: [1.2, 6.2, 6.2],
                phasePoses: {
                    0: [8.4, 8.5, -21.5],
                    1: [8.4, 11.8, -21.5],
                    2: [8.4, 14.5, -21.5],
                    3: [8.4, 11.8, -21.5],
                },
            },
            // Anchor 1: East Mid-Spire Platform (Checkpoint 1) joined right to Ceiling
            { type: PLATFORM_TYPES.NORMAL, pos: [8.4, 13.5, -28.8], size: [1.2, 9.6, 8.2], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [4.6, 17.8, -28.8], size: [8.8, 1.2, 8.4], anchor: true },
            // Inverted Ceiling Bridge (UP gravity) across 4 alternating slabs
            { type: PLATFORM_TYPES.NORMAL, pos: [-2.0, 17.8, -32.2], size: [5.4, 1.2, 6.2], phases: [0, 1, 2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [2.8, 17.8, -36.5], size: [5.4, 1.2, 6.2], phases: [1, 2, 3] },
            {
                type: PLATFORM_TYPES.NORMAL,
                pos: [-2.0, 17.8, -42.5],
                size: [6.4, 1.2, 6.0],
                phaseRots: {
                    0: [0, 0, 0],
                    1: [0, 0.25, 0],
                    2: [0, 0, 0],
                    3: [0, -0.25, 0],
                },
            },
            // Anchor 2: West Upper Spire Hub (Checkpoint 2) joined cleanly into Left Wall
            { type: PLATFORM_TYPES.NORMAL, pos: [-4.6, 17.8, -48.5], size: [9.2, 1.2, 8.4], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-8.8, 13.5, -48.5], size: [1.2, 9.8, 8.4], anchor: true },
            // Forward climb to Crown Floor (y=24)
            { type: PLATFORM_TYPES.NORMAL, pos: [-4.6, 13.5, -55.8], size: [9.2, 1.2, 8.0], anchor: true },
            { type: PLATFORM_TYPES.BOUNCING, pos: [-4.6, 13.5, -62.5], size: [5.6, 1.2, 5.4], bounceForce: 19.0 },
            // Anchor 3: Sky Crown Ring (Checkpoint 3)
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 21.5, -69.2], size: [13.2, 1.2, 10.6], anchor: true },
            // Safety recovery step below bounce shaft
            { type: PLATFORM_TYPES.NORMAL, pos: [-2.2, 10.5, -62.5], size: [8.0, 1.2, 12.0], anchor: true },
            { type: PLATFORM_TYPES.BOUNCING, pos: [-2.2, 11.2, -66.0], size: [4.2, 0.8, 4.2], bounceForce: 20.5 },
            // 4-Phase Crown Finale Bridge -> Summit Portal
            { type: PLATFORM_TYPES.NORMAL, pos: [-3.2, 21.5, -76.5], size: [4.8, 1.2, 6.2], phases: [0, 3] },
            { type: PLATFORM_TYPES.NORMAL, pos: [3.2, 21.5, -76.5], size: [4.8, 1.2, 6.2], phases: [1, 2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 21.5, -83.5], size: [9.6, 1.2, 8.6], anchor: true },
        ],
        zones: [
            { type: 'FAST', pos: [0, 6.2, -14.0], size: [4.8, 2.4, 5.0], speedMultiplier: 1.65 },
            { type: 'SLOW', pos: [0, 23.3, -69.2], size: [5.2, 2.4, 5.2], speedMultiplier: 0.48 },
        ],
        obstacles: [
            {
                type: OBSTACLE_TYPES.BUMPER_IDOL,
                pos: [-3.2, 5.8, -14.0],
                radius: 0.85,
                knockback: 8.5,
            },
            {
                type: OBSTACLE_TYPES.SPIN_BLADE,
                pos: [0, 22.8, -69.2],
                size: [4.8, 0.65, 0.62],
                axis: [0, 1, 0],
                rotSpeed: 1.3,
            },
            {
                type: OBSTACLE_TYPES.PULSING_BARRIER,
                pos: [0, 23.2, -73.0],
                size: [3.6, 2.2, 0.45],
                idleDuration: 1.9,
                warningDuration: 0.7,
                activeDuration: 1.15,
            },
            {
                type: OBSTACLE_TYPES.GRAVITY_WELL,
                pos: [4.8, 23.0, -69.2],
                wellRadius: 3.4,
                coreRadius: 0.66,
                pullStrength: 8.8,
            },
        ],
        powerups: [
            { type: 'AERO', pos: [0, 6.2, -11.5] },
            { type: 'SHIELD', pos: [-4.6, 15.2, -55.8] },
            { type: 'MAGNET', pos: [-4.8, 23.2, -69.2] },
        ],
        bots: [
            { type: 'HELPER', pos: [-2.8, 6.8, -14.0], followPlayer: false, patrolRadius: 1.5, zoneRadius: 3.1 },
            { type: 'HUNTER', pos: [3.8, 23.6, -83.5], patrolRadius: 2.0, detectRadius: 6.5, zoneRadius: 1.5, chaseSpeed: 2.3 },
        ],
        checkpoints: [
            { pos: [4.8, 16.5, -28.8], gravity: 'UP' },
            { pos: [-5.2, 16.5, -48.5], gravity: 'UP' },
            { pos: [-4.6, 14.3, -55.8], gravity: 'DOWN' },
            { pos: [-4.6, 22.3, -69.2], gravity: 'DOWN' },
        ],
        goal: { pos: [0, 22.4, -83.5], gravity: 'DOWN' },
        coins: [
            { pos: [0, 8.8, -7.5] },
            { pos: [2.8, 16.2, -36.5] },
            { pos: [0, 23.4, -76.5] },
        ],
        route: [
            [0, 5.2, -14.0],
            [7.0, 11.8, -21.5],
            [4.6, 16.6, -28.8],
            [-4.6, 16.6, -48.5],
            [-4.6, 14.3, -55.8],
            [0, 22.3, -69.2],
            [0, 22.4, -83.5],
        ],
    },

    // ─── PUZZLE 8: OMEGA CUBE (4 Phases A-D, Ivory Citadel — Grand Finale!) ─
    {
        id: 'puzzle_8',
        num: 8,
        biome: 'ivory_citadel',
        name: 'Omega Cube',
        subtitle: 'Grand Finale: all 6 gravity axes, all 6 hazards, all platform types, and 4-phase morphs.',
        hint: 'FINAL VAULT • 4-Phase Cycle • Watch ghosts, use power-ups & bots, master every axis!',
        phaseCount: 4,
        shiftInterval: 3.0,
        warningLead: 1.2,
        graceWindow: 0.45,
        spawn: [0, 0.7, 1.5],
        initialGravity: 'DOWN',
        bounds: { min: [-28, -14, -118], max: [28, 34, 14] },
        platforms: [
            // Anchor 0: Citadel Atrium
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [9.0, 1.2, 8.4], anchor: true },
            // Sector 1: Alternating 4-phase Floor Matrix
            { type: PLATFORM_TYPES.NORMAL, pos: [-3.8, 0, -7.8], size: [4.6, 1.2, 6.0], phases: [0, 1] },
            { type: PLATFORM_TYPES.NORMAL, pos: [3.8, 0, -7.8], size: [4.6, 1.2, 6.0], phases: [2, 3] },
            { type: PLATFORM_TYPES.MOVING, pos: [0, 0, -14.2], size: [5.6, 1.2, 5.8], phasePoses: { 0: [-3.5, 0, -14.2], 1: [0, 0, -14.2], 2: [3.5, 0, -14.2], 3: [0, 0, -14.2] } },
            // Anchor 1: West Wing (Checkpoint 1) -> Left Wall + Overhead Bridge
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, -21.8], size: [12.8, 1.2, 8.4], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-7.0, 0, -21.8], size: [6.4, 1.2, 8.4], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-10.0, 5.4, -21.8], size: [1.2, 11.4, 8.4], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-10.0, 5.4, -30.0], size: [1.2, 8.0, 6.6], phases: [0, 2, 3] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-10.0, 8.8, -36.8], size: [1.2, 11.0, 8.0], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [-5.6, 14.0, -36.8], size: [10.0, 1.2, 8.0], anchor: true },
            // Rotating Tilt Deck + Disappearing/Breakable flanking paths
            { type: PLATFORM_TYPES.ROTATING, pos: [0, 14.0, -45.2], size: [7.2, 1.2, 7.2], axis: [0, 1, 0], rotSpeed: 0.78 },
            { type: PLATFORM_TYPES.DISAPPEARING, pos: [-6.4, 14.0, -45.2], size: [4.6, 1.2, 5.8], delay: 1.15, respawn: 2.5 },
            { type: PLATFORM_TYPES.BREAKABLE, pos: [6.4, 14.0, -45.2], size: [4.6, 1.2, 5.8], delay: 0.9, respawn: 2.5 },
            // Safety catch deck beneath rotating/trick sector
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 9.8, -45.2], size: [16.0, 1.2, 15.0], anchor: true },
            { type: PLATFORM_TYPES.BOUNCING, pos: [-5.6, 10.6, -50.2], size: [3.8, 0.8, 3.8], bounceForce: 14.2 },
            // Anchor 2: Forward/East Hub (Checkpoint 2)
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 14.0, -54.0], size: [12.0, 1.2, 8.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [6.6, 14.0, -54.0], size: [6.0, 1.2, 8.8], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [9.6, 9.0, -54.0], size: [1.2, 11.4, 8.8], anchor: true },
            // Right Wall Drop -> Forward Wall -> Back Wall -> Lower Gauntlet
            { type: PLATFORM_TYPES.NORMAL, pos: [9.6, 4.4, -62.5], size: [1.2, 10.2, 8.4], anchor: true },
            { type: PLATFORM_TYPES.NORMAL, pos: [5.0, 0.4, -62.5], size: [10.4, 1.2, 9.0], anchor: true },
            // Anchor 3: Obstacle Gauntlet Hall (Checkpoint 3)
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0.4, -71.5], size: [16.0, 1.2, 16.0], anchor: true },
            // Phase-shifting finale drawbridges + Bounce Ascent
            {
                type: PLATFORM_TYPES.NORMAL,
                pos: [0, 0.4, -84.0],
                size: [7.2, 1.2, 6.4],
                phaseRots: {
                    0: [0, 0, 0],
                    1: [0, 0, 0.22],
                    2: [0, 0, 0],
                    3: [0, 0, -0.22],
                },
            },
            { type: PLATFORM_TYPES.NORMAL, pos: [-3.8, 0.4, -90.8], size: [4.8, 1.2, 5.8], phases: [0, 1, 2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [3.8, 0.4, -90.8], size: [4.8, 1.2, 5.8], phases: [1, 2, 3] },
            { type: PLATFORM_TYPES.BOUNCING, pos: [0, 0.4, -96.8], size: [5.8, 1.2, 5.0], bounceForce: 16.5 },
            // Safety catch deck below finale bridges
            { type: PLATFORM_TYPES.NORMAL, pos: [0, -3.4, -89.5], size: [15.0, 1.2, 20.0], anchor: true },
            { type: PLATFORM_TYPES.BOUNCING, pos: [5.6, -2.6, -96.5], size: [3.8, 0.8, 3.8], bounceForce: 17.5 },
            // Grand Throne Portal Sanctuary
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 4.2, -104.5], size: [11.2, 1.2, 9.6], anchor: true },
        ],
        zones: [
            { type: 'FAST', pos: [0, 2.2, -21.8], size: [4.6, 2.4, 5.8], speedMultiplier: 1.7 },
            { type: 'SLOW', pos: [0, 2.2, -71.5], size: [5.6, 2.4, 5.8], speedMultiplier: 0.48 },
        ],
        obstacles: [
            { type: OBSTACLE_TYPES.BUMPER_IDOL, pos: [3.6, 1.8, -21.8], radius: 0.9, knockback: 9.0 },
            {
                type: OBSTACLE_TYPES.THORN_SWEEPER,
                pos: [-4.8, 1.6, -67.8],
                size: [1.0, 1.0, 3.8],
                waypoints: [[-6.2, 1.6, -67.8], [-1.8, 1.6, -67.8]],
                speed: 1.6,
            },
            {
                type: OBSTACLE_TYPES.SPIN_BLADE,
                pos: [4.8, 1.6, -68.2],
                size: [4.4, 0.65, 0.62],
                axis: [0, 1, 0],
                rotSpeed: 1.35,
            },
            {
                type: OBSTACLE_TYPES.CRUSHER,
                pos: [-4.8, 2.4, -75.0],
                size: [2.8, 3.0, 2.6],
                waypoints: [[-4.8, 2.4, -75.0], [-4.8, 5.8, -75.0]],
                speed: 1.55,
            },
            {
                type: OBSTACLE_TYPES.GRAVITY_WELL,
                pos: [5.0, 2.2, -75.0],
                wellRadius: 3.4,
                coreRadius: 0.66,
                pullStrength: 9.2,
            },
            {
                type: OBSTACLE_TYPES.PULSING_BARRIER,
                pos: [0, 2.2, -78.2],
                size: [3.8, 2.2, 0.45],
                idleDuration: 1.9,
                warningDuration: 0.7,
                activeDuration: 1.15,
            },
        ],
        powerups: [
            { type: 'SHIELD', pos: [-5.2, 15.8, -54.0] },
            { type: 'MAGNET', pos: [0, 15.8, -54.0] },
            { type: 'AERO', pos: [0, 2.2, -64.5] },
        ],
        bots: [
            { type: 'HELPER', pos: [-5.0, 2.8, -64.8], followPlayer: false, patrolRadius: 1.6, zoneRadius: 3.2 },
            { type: 'HUNTER', pos: [4.5, 6.2, -104.5], patrolRadius: 2.2, detectRadius: 7.0, zoneRadius: 1.5, chaseSpeed: 2.4 },
        ],
        checkpoints: [
            { pos: [-4.6, 0.8, -21.8], gravity: 'DOWN' },
            { pos: [-5.6, 14.8, -36.8], gravity: 'DOWN' },
            { pos: [3.8, 14.8, -54.0], gravity: 'DOWN' },
            { pos: [0, 1.2, -65.2], gravity: 'DOWN' },
        ],
        goal: { pos: [0, 5.1, -104.5], gravity: 'DOWN' },
        coins: [
            { pos: [3.8, 1.8, -7.8] },
            { pos: [-6.4, 15.8, -45.2] },
            { pos: [6.4, 15.8, -45.2] },
            { pos: [0, 6.6, -96.8] },
        ],
        route: [
            [0, 1.2, -14.2],
            [-7.0, 1.2, -21.8],
            [-8.4, 6.8, -30.0],
            [-5.6, 14.8, -36.8],
            [0, 14.8, -45.2],
            [6.6, 14.8, -54.0],
            [5.0, 1.2, -62.5],
            [0, 1.4, -71.5],
            [0, 1.4, -84.0],
            [0, 5.1, -104.5],
        ],
    },
];
