import { PLATFORM_TYPES } from '../world/PlatformController.js';
import { ZONE_TYPES } from '../world/SpecialZone.js';
import { OBSTACLE_TYPES } from '../world/ObstacleController.js';

export const LEVELS = [
    {
        id: 1,
        name: 'The Beginning',
        subtitle: 'Traverse joined orbital ruins, learn manual Gravity Shift (Keys 1–6) from Level 1, and gather all 3 relic coins.',
        hint: 'Keys 1–6 or HUD Arrows: Manual Gravity Shift • WASD Move • SPACE Jump • Grab Power-Ups & 3 Coins',
        spawn: [0, 0.7, 1.5],
        initialGravity: 'DOWN',
        bounds: { min: [-24, -14, -120], max: [26, 30, 18] },
        platforms: [
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [8, 1.2, 8] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, -9], size: [6, 1.2, 6] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0.8, -17.5], size: [5.5, 1.2, 6] },
            { type: PLATFORM_TYPES.NORMAL, pos: [5.5, 1.5, -24.5], size: [6, 1.2, 6] },
            { type: PLATFORM_TYPES.BOUNCING, pos: [5.5, 1.5, -32], size: [4.5, 1.2, 4.5], bounceForce: 18 },
            { type: PLATFORM_TYPES.NORMAL, pos: [5.5, 6.2, -41], size: [6.8, 1.2, 7.2] },
            // Joined Level-1 Gravity Shift Canopy Loop (Floor <-> Vertical Pillar <-> Ceiling Skybridge <-> Return Pillar)
            { type: PLATFORM_TYPES.NORMAL, pos: [8.8, 9.8, -41], size: [1.2, 8.2, 7.2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [3.2, 13.6, -45.5], size: [12.4, 1.2, 16.0] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-3.5, 9.8, -50.0], size: [1.2, 8.2, 6.8] },
            // Coin 1 difficult side perch
            { type: PLATFORM_TYPES.NORMAL, pos: [12.2, 7.6, -41], size: [2.8, 1.0, 2.8] },
            // Extended Section B (joined cleanly under ceiling return!)
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 6.2, -50], size: [7.2, 1.2, 7.2] },
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [0, 6.2, -58],
                size: [4.4, 1.2, 4.4],
                waypoints: [[0, 6.2, -58], [0, 6.2, -66]],
                speed: 0.75,
            },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 6.2, -74.5], size: [5.5, 1.2, 6] },
            // Coin 2 breakable risk side stone
            { type: PLATFORM_TYPES.BREAKABLE, pos: [-6.5, 6.2, -74.5], size: [2.8, 1.0, 2.8], delay: 0.9, respawn: 3.0 },
            { type: PLATFORM_TYPES.ROTATING, pos: [0, 6.2, -83.5], size: [7.6, 1.0, 2.8], axis: [0, 1, 0], rotSpeed: 0.7 },
            { type: PLATFORM_TYPES.BOUNCING, pos: [0, 6.2, -91.5], size: [4.2, 1.2, 4.2], bounceForce: 19.2 },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 10.5, -101.5], size: [7, 1.2, 7] },
        ],
        switches: [
            { pos: [5.5, 8.0, -41.0], dir: 'UP' },
            { pos: [0, 11.8, -50.0], dir: 'DOWN' },
        ],
        powerups: [
            { type: 'AERO', pos: [3.2, 11.8, -45.5] },
            { type: 'MAGNET', pos: [0, 7.9, -74.5] },
        ],
        checkpoints: [
            { pos: [5.5, 2.2, -24.5], gravity: 'DOWN' },
            { pos: [0, 6.9, -50], gravity: 'DOWN' },
        ],
        goal: { pos: [0, 11.2, -101.5], gravity: 'DOWN' },
        cubes: [
            { pos: [1.5, 1.8, -9], size: 1.15, gravity: 'DOWN' },
        ],
        coins: [
            { pos: [12.2, 9.2, -41] },
            { pos: [-6.5, 7.9, -74.5] },
            { pos: [0, 12.6, -96.0] },
        ],
        zones: [
            { type: ZONE_TYPES.FAST, pos: [0, 2.5, -17.5], size: [5.0, 2.4, 5.4] },
            { type: ZONE_TYPES.SLOW, pos: [5.5, 7.9, -41], size: [6.0, 2.4, 6.4] },
        ],
        obstacles: [
            { type: OBSTACLE_TYPES.BUMPER_IDOL, pos: [3.6, 2.9, -23.0], radius: 0.9, knockback: 11 },
            {
                type: OBSTACLE_TYPES.CRUSHER,
                pos: [3.0, 7.6, -41.0],
                size: [1.4, 1.6, 2.2],
                waypoints: [[3.0, 7.6, -41.0], [8.0, 7.6, -41.0]],
                speed: 0.65,
            },
            {
                type: OBSTACLE_TYPES.PULSING_BARRIER,
                pos: [0, 7.5, -74.5],
                size: [5.2, 1.4, 0.45],
                activeDuration: 1.5,
                idleDuration: 1.7,
            },
        ],
        route: [
            [0, 0.6, -9],
            [0, 1.4, -17.5],
            [5.5, 2.2, -24.5],
            [5.5, 2.1, -32],
            [5.5, 6.8, -41],
            [0, 6.9, -50],
            [0, 6.8, -62],
            [0, 6.8, -74.5],
            [0, 6.8, -83.5],
            [0, 6.8, -91.5],
            [0, 11.2, -101.5],
        ],
    },
    {
        id: 2,
        name: 'First Shift',
        subtitle: 'Walk on jungle canopies and sheer stone walls across an extended multi-shift temple.',
        hint: 'Use Keys 1–6 or HUD Arrows to shift gravity manually across connected ceilings & walls',
        spawn: [0, 0.7, 1.5],
        initialGravity: 'DOWN',
        bounds: { min: [-24, -18, -124], max: [26, 26, 16] },
        platforms: [
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [7, 1.2, 8] },
            // Joined Floor-to-Ceiling Vertical Column at Start
            { type: PLATFORM_TYPES.NORMAL, pos: [-3.8, 4.5, -1.5], size: [1.2, 9.8, 6.5] },
            // Ceiling platforms
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 9.0, -6], size: [7.6, 1.2, 16] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 9.0, -20], size: [8.0, 1.2, 8.0] },
            // Joined Ceiling-to-Left-Wall Corner Connector
            { type: PLATFORM_TYPES.NORMAL, pos: [-4.5, 9.0, -21], size: [8.0, 1.2, 6.5] },
            // Coin 1 ceiling side alcove
            { type: PLATFORM_TYPES.NORMAL, pos: [6.5, 9.0, -16], size: [3.2, 1.2, 3.2] },
            // Left wall platforms
            { type: PLATFORM_TYPES.NORMAL, pos: [-8, 5.0, -26], size: [1.2, 9.0, 14] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-8, 5.0, -39], size: [1.2, 8.0, 7.6] },
            // Coin 2 high wall ledge
            { type: PLATFORM_TYPES.NORMAL, pos: [-8, 11.5, -39], size: [1.2, 3.2, 3.2] },
            // Return floor joined cleanly to Left Wall base & extended Right Wall stage
            { type: PLATFORM_TYPES.NORMAL, pos: [-4, -2.0, -45], size: [9.0, 1.2, 12] },
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [-4, -2.0, -55],
                size: [4.4, 1.2, 4.4],
                waypoints: [[-4, -2.0, -55], [3, -2.0, -60]],
                speed: 0.75,
            },
            { type: PLATFORM_TYPES.NORMAL, pos: [3, -2.0, -68], size: [8.5, 1.2, 7.5] },
            // Joined Floor-to-Right-Wall Connector Apron
            { type: PLATFORM_TYPES.NORMAL, pos: [7.2, -2.0, -70], size: [8.4, 1.2, 6.8] },
            { type: PLATFORM_TYPES.NORMAL, pos: [11, 2.0, -76], size: [1.2, 9.0, 13] },
            // Coin 3 disappearing wall pad
            { type: PLATFORM_TYPES.DISAPPEARING, pos: [11, 2.0, -86.5], size: [1.2, 3.4, 3.4], delay: 1.15, respawn: 2.6 },
            { type: PLATFORM_TYPES.NORMAL, pos: [11, 2.0, -93.5], size: [1.2, 8.0, 7.0] },
            // Joined Right Wall-to-Goal Floor Bridge
            { type: PLATFORM_TYPES.NORMAL, pos: [5, -5.0, -98], size: [13.0, 1.2, 14] },
            { type: PLATFORM_TYPES.NORMAL, pos: [5, -5.0, -102], size: [7.5, 1.2, 8] },
        ],
        powerups: [
            { type: 'SHIELD', pos: [0, 7.3, -12.0] },
            { type: 'AERO', pos: [3, -0.3, -68] },
        ],
        switches: [
            { pos: [0, 2.0, -2.5], dir: 'UP' },
            { pos: [0, 7.1, -21.5], dir: 'LEFT' },
            { pos: [-6.1, 5.0, -40.5], dir: 'DOWN' },
            { pos: [3, -0.1, -69.5], dir: 'RIGHT' },
            { pos: [9.2, 2.0, -95.0], dir: 'DOWN' },
        ],
        checkpoints: [
            { pos: [0, 8.3, -19.5], gravity: 'UP' },
            { pos: [-7.3, 5.0, -38.5], gravity: 'LEFT' },
            { pos: [3, -1.3, -68], gravity: 'DOWN' },
        ],
        goal: { pos: [5, -4.3, -102], gravity: 'DOWN' },
        cubes: [
            { pos: [-1.8, 1.5, -1.5], size: 1.2, gravity: 'DOWN' },
        ],
        coins: [
            { pos: [6.5, 7.2, -16] },
            { pos: [-6.3, 11.5, -39] },
            { pos: [9.2, 2.0, -86.5] },
        ],
        zones: [
            { type: ZONE_TYPES.FAST, pos: [0, 7.2, -7.5], size: [6.2, 2.4, 8.0] },
            { type: ZONE_TYPES.SLOW, pos: [-6.3, 5.0, -30], size: [2.4, 7.2, 5.0] },
        ],
        obstacles: [
            {
                type: OBSTACLE_TYPES.SPIN_BLADE,
                pos: [0, 7.4, -12.5],
                size: [5.4, 0.45, 0.6],
                axis: [0, 1, 0],
                rotSpeed: 1.35,
            },
            {
                type: OBSTACLE_TYPES.BUMPER_IDOL,
                pos: [4.8, 7.4, -16],
                radius: 0.75,
                knockback: 10,
            },
            {
                type: OBSTACLE_TYPES.PULSING_BARRIER,
                pos: [-6.6, 5.0, -28.0],
                size: [1.4, 7.0, 0.5],
                activeDuration: 1.5,
                idleDuration: 1.6,
            },
            {
                type: OBSTACLE_TYPES.THORN_SWEEPER,
                pos: [9.7, -0.5, -76.0],
                size: [1.1, 1.1, 3.6],
                waypoints: [[9.7, -0.5, -76.0], [9.7, 4.5, -76.0]],
                speed: 0.85,
            },
        ],
        route: [
            [0, 2.0, -2.5],
            [0, 8.4, -13],
            [0, 7.1, -21.5],
            [-7.4, 5.0, -32],
            [-6.1, 5.0, -40.5],
            [-4, -1.4, -45],
            [3, -0.1, -69.5],
            [9.7, 2.0, -78],
            [9.2, 2.0, -95.0],
            [5, -4.3, -102],
        ],
    },
    {
        id: 3,
        name: 'Wall Walker',
        subtitle: 'Cross vertical canyon walls, forward ascents, and suspended canopy ceilings.',
        hint: 'Sideways & Forward gravity paths • Watch for Thorn Sweepers and Bumper Idols',
        spawn: [0, 0.7, 1.0],
        initialGravity: 'DOWN',
        bounds: { min: [-24, -18, -138], max: [24, 26, 16] },
        platforms: [
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [9.0, 1.2, 7] },
            // Joined Start-to-Right-Wall Connector Bridge
            { type: PLATFORM_TYPES.NORMAL, pos: [4.5, 0, -2.0], size: [8.0, 1.2, 6.5] },
            // Right wall track
            { type: PLATFORM_TYPES.NORMAL, pos: [8, 4, -8], size: [1.2, 9.0, 16] },
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [8, 4, -18],
                size: [1.2, 5.5, 5.5],
                waypoints: [[8, 4, -18], [8, 4, -28]],
                speed: 0.75,
            },
            { type: PLATFORM_TYPES.NORMAL, pos: [8, 4, -34], size: [1.2, 8.0, 7] },
            // Joined Skybridge between Right Wall & Left Wall
            { type: PLATFORM_TYPES.NORMAL, pos: [1.5, 1.2, -36.5], size: [14.2, 1.2, 6.2] },
            // Left wall track
            { type: PLATFORM_TYPES.NORMAL, pos: [-5, 4, -40], size: [1.2, 8.0, 14] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-5, 4, -52.5], size: [1.2, 3.4, 7] },
            // Coin 1 upper narrow wall ledge
            { type: PLATFORM_TYPES.NORMAL, pos: [-5, 7.9, -52.5], size: [1.2, 2.4, 2.8] },
            // Floor-joined replacement for removed auto floor gravity pad
            { type: PLATFORM_TYPES.NORMAL, pos: [-5, 4, -58.5], size: [1.4, 12.0, 4.6] },
            // Mid Floor joined cleanly -> Forward Wall -> Ceiling Extension
            { type: PLATFORM_TYPES.NORMAL, pos: [-3, -2, -62], size: [7, 1.2, 12] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-3, -2, -74.5], size: [7.5, 1.2, 14.5] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-3, 5.6, -82], size: [8, 15.2, 1.2] },
            // Coin 2 breakable side wall tile
            { type: PLATFORM_TYPES.BREAKABLE, pos: [-9.5, 3, -82], size: [3.2, 3.2, 1.2], delay: 0.9, respawn: 3.2 },
            // Ceiling stretch joined right onto Forward Wall top
            { type: PLATFORM_TYPES.NORMAL, pos: [-3, 12.5, -89], size: [6.5, 1.2, 15] },
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [-3, 12.5, -99],
                size: [4.2, 1.2, 4.2],
                waypoints: [[-3, 12.5, -99], [3, 12.5, -104]],
                speed: 0.75,
            },
            // Coin 3 side ceiling ledge
            { type: PLATFORM_TYPES.NORMAL, pos: [3, 12.5, -110.5], size: [3.2, 1.2, 3.2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-3, 12.5, -109], size: [6.5, 1.2, 7.5] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-1.5, 7.8, -113], size: [1.4, 10.6, 5.5] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 3, -118], size: [7.5, 1.2, 9.5] },
        ],
        powerups: [
            { type: 'MAGNET', pos: [6.5, 4.0, -34] },
            { type: 'SHIELD', pos: [-3, -0.3, -73] },
        ],
        switches: [
            { pos: [0, 2.0, -2.0], dir: 'RIGHT' },
            { pos: [6.2, 4.0, -35.5], dir: 'LEFT' },
            { pos: [-3, -0.1, -74.5], dir: 'FORWARD' },
            { pos: [-3, 6.0, -80.3], dir: 'UP' },
            { pos: [-3, 10.6, -109], dir: 'DOWN' },
        ],
        checkpoints: [
            { pos: [7.3, 4.0, -34], gravity: 'RIGHT' },
            { pos: [-4.3, 4.0, -45], gravity: 'LEFT' },
            { pos: [-3, -1.3, -73], gravity: 'DOWN' },
        ],
        goal: { pos: [0, 3.7, -118], gravity: 'DOWN' },
        cubes: [
            { pos: [6.5, 4.5, -8], size: 1.1, gravity: 'RIGHT' },
        ],
        coins: [
            { pos: [-3.4, 7.9, -52.5] },
            { pos: [-9.5, 3, -80.4] },
            { pos: [3, 10.7, -110.5] },
        ],
        zones: [
            { type: ZONE_TYPES.FAST, pos: [6.3, 4.0, -9.5], size: [2.4, 7.0, 9.0] },
            { type: ZONE_TYPES.SLOW, pos: [-3.3, 4.0, -52.5], size: [2.4, 2.8, 6.8] },
        ],
        obstacles: [
            {
                type: OBSTACLE_TYPES.THORN_SWEEPER,
                pos: [6.7, 1.5, -12.0],
                size: [1.1, 1.1, 3.6],
                waypoints: [[6.7, 1.5, -12.0], [6.7, 6.5, -12.0]],
                speed: 0.85,
            },
            {
                type: OBSTACLE_TYPES.BUMPER_IDOL,
                pos: [-3.6, 5.2, -41.5],
                radius: 0.95,
                knockback: 13,
            },
            {
                type: OBSTACLE_TYPES.SPIN_BLADE,
                pos: [-3.0, -0.6, -65.0],
                size: [5.0, 0.45, 0.6],
                axis: [0, 1, 0],
                rotSpeed: 1.55,
            },
            {
                type: OBSTACLE_TYPES.PULSING_BARRIER,
                pos: [-3.0, 10.9, -91.0],
                size: [5.4, 1.4, 0.45],
                activeDuration: 1.5,
                idleDuration: 1.6,
            },
        ],
        route: [
            [0, 2.0, -2.0],
            [7.4, 4.0, -15],
            [7.4, 4.0, -25],
            [6.2, 4.0, -35.5],
            [-4.4, 4.0, -45],
            [-4.4, 4.0, -52.5],
            [-4.3, 4.0, -58.5],
            [-3, -0.1, -74.5],
            [-3, 6.0, -80.3],
            [-3, 11.8, -94],
            [-3, 10.6, -109],
            [0, 3.7, -118],
        ],
    },
    {
        id: 4,
        name: 'Zero Stability',
        subtitle: 'Outlast vanishing spirit stones, crumbling clay ruins, and rotating temple wheels.',
        hint: 'Keep moving on Violet & Coral blocks • Grab all 3 Coins on side hazards',
        spawn: [0, 0.7, 1.0],
        initialGravity: 'DOWN',
        bounds: { min: [-24, -16, -130], max: [24, 42, 16] },
        platforms: [
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [6.5, 1.2, 6.5] },
            { type: PLATFORM_TYPES.DISAPPEARING, pos: [0, 0, -7], size: [4.0, 1.0, 4.0], delay: 1.05, respawn: 2.5 },
            { type: PLATFORM_TYPES.DISAPPEARING, pos: [0, 0, -13.5], size: [4.0, 1.0, 4.0], delay: 1.05, respawn: 2.5 },
            { type: PLATFORM_TYPES.ROTATING, pos: [0, 0, -22], size: [8.0, 1.0, 3.2], axis: [0, 1, 0], rotSpeed: 0.7 },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, -34.5], size: [6.5, 1.2, 14] },
            // Forward-gravity vertical ascent joined seamlessly at bottom and top
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 5, -40], size: [9, 10.6, 1.2] },
            { type: PLATFORM_TYPES.BREAKABLE, pos: [0, 12.5, -40], size: [4.4, 4.2, 1.2], delay: 0.85, respawn: 3.4 },
            // Coin 1 side wall ledge
            { type: PLATFORM_TYPES.NORMAL, pos: [6.2, 12.5, -40], size: [3.0, 3.0, 1.2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 21.0, -40], size: [7.0, 12.5, 1.2] },
            // Ceiling exit joined directly to Forward Wall
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 27, -43], size: [7.2, 1.2, 14.5] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-3.8, 22.5, -48.5], size: [1.2, 9.8, 5.5] },
            // Drop onto breakable & Mid Checkpoint
            { type: PLATFORM_TYPES.BREAKABLE, pos: [0, 18, -51], size: [5, 1.2, 9], delay: 0.9, respawn: 3.4 },
            // Coin 2 side disappearing platform
            { type: PLATFORM_TYPES.DISAPPEARING, pos: [-6.0, 18, -56], size: [3.0, 1.0, 3.0], delay: 1.05, respawn: 2.6 },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 18, -61], size: [6.5, 1.2, 6.5] },
            // Extended Section B
            { type: PLATFORM_TYPES.ROTATING, pos: [0, 18, -70], size: [8.5, 1.0, 2.8], axis: [0, 1, 0], rotSpeed: -0.85 },
            { type: PLATFORM_TYPES.DISAPPEARING, pos: [0, 18, -78.5], size: [3.8, 1.0, 3.8], delay: 1.05, respawn: 2.5 },
            { type: PLATFORM_TYPES.DISAPPEARING, pos: [0, 18, -85], size: [3.8, 1.0, 3.8], delay: 1.05, respawn: 2.5 },
            // Coin 3 guarded side stone
            { type: PLATFORM_TYPES.NORMAL, pos: [6.5, 18, -85], size: [3.2, 1.0, 3.2] },
            { type: PLATFORM_TYPES.BOUNCING, pos: [0, 18, -92], size: [4.2, 1.2, 4.2], bounceForce: 19 },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 23, -102], size: [6.5, 1.2, 6.5] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 23, -112], size: [7, 1.2, 7] },
        ],
        switches: [
            { pos: [0, 1.9, -32.0], dir: 'FORWARD' },
            { pos: [0, 20.0, -38.1], dir: 'UP' },
            { pos: [0, 25.1, -48.0], dir: 'DOWN' },
        ],
        checkpoints: [
            { pos: [0, 0.7, -30.5], gravity: 'DOWN' },
            { pos: [0, 19.0, -39.3], gravity: 'FORWARD' },
            { pos: [0, 18.7, -61], gravity: 'DOWN' },
        ],
        goal: { pos: [0, 23.7, -112], gravity: 'DOWN' },
        cubes: [
            { pos: [1.5, 1.6, -30.5], size: 1.1, gravity: 'DOWN' },
        ],
        powerups: [
            { type: 'AERO', pos: [0, 1.8, -30.5] },
            { type: 'SHIELD', pos: [0, 20.4, -61] },
        ],
        coins: [
            { pos: [6.2, 12.5, -38.4] },
            { pos: [-6.0, 19.6, -56] },
            { pos: [6.5, 19.6, -85] },
        ],
        zones: [
            { type: ZONE_TYPES.SLOW, pos: [0, 1.6, -22], size: [7.6, 2.4, 4.0] },
            { type: ZONE_TYPES.FAST, pos: [0, 25.2, -42], size: [6.2, 2.4, 8.0] },
        ],
        obstacles: [
            {
                type: OBSTACLE_TYPES.PULSING_BARRIER,
                pos: [0, 1.3, -26.5],
                size: [5.2, 1.4, 0.45],
                activeDuration: 1.5,
                idleDuration: 1.6,
            },
            {
                type: OBSTACLE_TYPES.THORN_SWEEPER,
                pos: [-3.2, 6.5, -38.7],
                size: [1.1, 1.1, 1.2],
                waypoints: [[-3.2, 6.5, -38.7], [3.2, 6.5, -38.7]],
                speed: 0.95,
            },
            {
                type: OBSTACLE_TYPES.BUMPER_IDOL,
                pos: [1.9, 25.4, -44.0],
                radius: 0.95,
                knockback: 12,
            },
            {
                type: OBSTACLE_TYPES.SPIN_BLADE,
                pos: [6.5, 19.2, -85],
                size: [3.6, 0.45, 0.55],
                axis: [0, 1, 0],
                rotSpeed: 1.5,
            },
            {
                type: OBSTACLE_TYPES.CRUSHER,
                pos: [-2.2, 24.4, -102],
                size: [1.5, 1.5, 2.2],
                waypoints: [[-2.2, 24.4, -102], [2.2, 24.4, -102]],
                speed: 0.75,
            },
        ],
        route: [
            [0, 0.5, -7],
            [0, 0.5, -13.5],
            [0, 0.5, -22],
            [0, 1.9, -32.0],
            [0, 8.5, -39.4],
            [0, 12.5, -39.4],
            [0, 20.0, -38.1],
            [0, 25.1, -48.0],
            [0, 18.7, -61],
            [0, 18.6, -70],
            [0, 18.6, -85],
            [0, 18.6, -92],
            [0, 23.6, -102],
            [0, 23.7, -112],
        ],
    },
    {
        id: 5,
        name: 'The Final Shift',
        subtitle: 'Conquer all six gravity directions, every platform and obstacle type, and claim the final 3 coins.',
        hint: 'Master all 6 Gravity Shifts • Collect all 3 Golden Coins to open the Grand Canopy Portal',
        spawn: [0, 0.7, 1.0],
        initialGravity: 'DOWN',
        bounds: { min: [-30, -14, -146], max: [26, 34, 16] },
        platforms: [
            // Stage 1: Breakable -> Bounce -> Rotating -> Checkpoint 1
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 0, 0], size: [6, 1.2, 6] },
            { type: PLATFORM_TYPES.BREAKABLE, pos: [0, 0, -6.5], size: [3.6, 1.0, 3.6], delay: 0.75, respawn: 3.2 },
            { type: PLATFORM_TYPES.BOUNCING, pos: [0, 0, -13], size: [3.8, 1.0, 3.8], bounceForce: 19.2 },
            { type: PLATFORM_TYPES.ROTATING, pos: [0, 5.5, -21], size: [8.4, 1.0, 3.0], axis: [0, 1, 0], rotSpeed: 0.85 },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 5.5, -29.5], size: [7.0, 1.2, 7.2] },
            // Joined Checkpoint 1 Floor-to-Right-Wall Connector
            { type: PLATFORM_TYPES.NORMAL, pos: [4.4, 5.5, -33.5], size: [8.4, 1.2, 8.0] },

            // Stage 2: RIGHT -> Disappearing Wall -> FORWARD -> BACKWARD flip (walls joined top-to-bottom)
            { type: PLATFORM_TYPES.NORMAL, pos: [8, 7, -37], size: [1.2, 8.5, 14] },
            { type: PLATFORM_TYPES.DISAPPEARING, pos: [8, 7, -48], size: [1.2, 4.8, 4.8], delay: 1.0, respawn: 2.8 },
            { type: PLATFORM_TYPES.NORMAL, pos: [4.5, 7, -54], size: [9.0, 8.5, 1.2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 7, -54], size: [11, 8.5, 1.2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 10.6, -42], size: [9.4, 12.2, 1.2] },
            // Coin 1 off Backward wall
            { type: PLATFORM_TYPES.NORMAL, pos: [-7.0, 7.0, -42], size: [3.0, 3.0, 1.2] },

            // Stage 3: UP ceiling -> Moving ceiling -> Joined Left Wall Connector -> Mid Sanctuary
            { type: PLATFORM_TYPES.NORMAL, pos: [0, 16, -47], size: [7.0, 1.2, 13.5] },
            {
                type: PLATFORM_TYPES.MOVING,
                pos: [0, 16, -56],
                size: [4.4, 1.2, 4.4],
                waypoints: [[0, 16, -56], [-5, 16, -63]],
                speed: 0.7,
            },
            { type: PLATFORM_TYPES.NORMAL, pos: [-8.8, 16, -65], size: [8.2, 1.2, 7.5] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-12.5, 12.0, -67], size: [1.2, 12.6, 13] },
            // Coin 2 upper Left Wall perch
            { type: PLATFORM_TYPES.NORMAL, pos: [-12.5, 20.0, -67], size: [1.2, 3.2, 3.2] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-8, 6, -74], size: [9.6, 1.4, 11.5] },

            // Stage 4 (Extended Final Gauntlet): Breakable -> Rotating -> Forward Wall Climb -> Grand Temple
            { type: PLATFORM_TYPES.BREAKABLE, pos: [-8, 6, -83], size: [3.8, 1.0, 3.8], delay: 0.85, respawn: 3.2 },
            { type: PLATFORM_TYPES.BREAKABLE, pos: [-8, 6, -89.5], size: [3.8, 1.0, 3.8], delay: 0.85, respawn: 3.2 },
            { type: PLATFORM_TYPES.ROTATING, pos: [-8, 6, -98], size: [8.5, 1.0, 2.8], axis: [0, 1, 0], rotSpeed: 0.95 },
            { type: PLATFORM_TYPES.NORMAL, pos: [-8, 6, -110.5], size: [6.8, 1.2, 11.5] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-8, 11, -116], size: [9, 11.0, 1.2] },
            // Coin 3 disappearing forward wall tile
            { type: PLATFORM_TYPES.DISAPPEARING, pos: [-15.5, 11, -116], size: [3.2, 3.2, 1.2], delay: 1.05, respawn: 2.8 },
            { type: PLATFORM_TYPES.NORMAL, pos: [-8, 8, -121], size: [8, 1.4, 10.5] },
            { type: PLATFORM_TYPES.NORMAL, pos: [-8, 8, -125], size: [8, 1.4, 8] },
        ],
        switches: [
            { pos: [0, 7.3, -31.2], dir: 'RIGHT' },
            { pos: [6.2, 7.0, -48.0], dir: 'FORWARD' },
            { pos: [0, 7.0, -52.1], dir: 'BACKWARD' },
            { pos: [0, 8.5, -43.6], dir: 'UP' },
            { pos: [-5, 14.3, -63.0], dir: 'LEFT' },
            { pos: [-10.8, 14.0, -71.0], dir: 'DOWN' },
            { pos: [-8, 7.9, -108.5], dir: 'FORWARD' },
            { pos: [-8, 14.5, -114.4], dir: 'DOWN' },
        ],
        checkpoints: [
            { pos: [0, 6.2, -29.5], gravity: 'DOWN' },
            { pos: [0, 7.0, -53.3], gravity: 'FORWARD' },
            { pos: [0, 15.3, -47.0], gravity: 'UP' },
            { pos: [-8, 6.7, -74], gravity: 'DOWN' },
        ],
        goal: { pos: [-8, 8.7, -125], gravity: 'DOWN' },
        cubes: [
            { pos: [-6.5, 7.6, -71.5], size: 1.2, gravity: 'DOWN' },
            { pos: [-9.5, 7.6, -71.5], size: 1.2, gravity: 'DOWN' },
        ],
        powerups: [
            { type: 'SHIELD', pos: [0, 7.4, -29.5] },
            { type: 'MAGNET', pos: [-8, 7.8, -74] },
            { type: 'AERO', pos: [-8, 7.8, -107] },
        ],
        coins: [
            { pos: [-7.0, 7.0, -40.4] },
            { pos: [-10.8, 20.0, -67] },
            { pos: [-15.5, 11, -114.4] },
        ],
        zones: [
            { type: ZONE_TYPES.FAST, pos: [0, 1.6, -9.5], size: [3.6, 2.4, 4.6] },
            { type: ZONE_TYPES.SLOW, pos: [0, 14.2, -48.5], size: [5.4, 2.4, 7.0] },
            { type: ZONE_TYPES.FAST, pos: [-8, 7.6, -107], size: [5.0, 2.4, 5.0] },
        ],
        obstacles: [
            {
                type: OBSTACLE_TYPES.THORN_SWEEPER,
                pos: [-3.5, 6.9, -21],
                size: [1.1, 1.1, 5.0],
                waypoints: [[-3.8, 6.9, -21], [3.8, 6.9, -21]],
                speed: 0.9,
            },
            {
                type: OBSTACLE_TYPES.SPIN_BLADE,
                pos: [6.7, 7.0, -37.0],
                size: [0.55, 5.2, 0.65],
                axis: [1, 0, 0],
                rotSpeed: 1.65,
            },
            {
                type: OBSTACLE_TYPES.PULSING_BARRIER,
                pos: [0, 7.0, -48.5],
                size: [8.5, 1.4, 0.5],
                activeDuration: 1.5,
                idleDuration: 1.5,
            },
            {
                type: OBSTACLE_TYPES.CRUSHER,
                pos: [-2.0, 14.6, -47.0],
                size: [1.6, 1.5, 2.0],
                waypoints: [[-2.0, 14.6, -47.0], [2.0, 14.6, -47.0]],
                speed: 0.9,
            },
            {
                type: OBSTACLE_TYPES.BUMPER_IDOL,
                pos: [-11.1, 14.0, -66.5],
                radius: 1.05,
                knockback: 14,
            },
            {
                type: OBSTACLE_TYPES.PULSING_BARRIER,
                pos: [-8, 7.4, -98],
                size: [6.0, 1.4, 0.5],
                activeDuration: 1.4,
                idleDuration: 1.6,
            },
            {
                type: OBSTACLE_TYPES.THORN_SWEEPER,
                pos: [-11.2, 11, -114.7],
                size: [1.1, 1.1, 1.2],
                waypoints: [[-11.2, 11, -114.7], [-4.8, 11, -114.7]],
                speed: 1.0,
            },
        ],
        route: [
            [0, 0.5, -6.5],
            [0, 0.5, -13],
            [0, 6.0, -21],
            [0, 7.3, -31.2],
            [7.4, 7.0, -42],
            [6.2, 7.0, -48.0],
            [0, 7.0, -52.1],
            [0, 8.5, -43.6],
            [0, 15.4, -52],
            [-5, 14.3, -63.0],
            [-10.8, 14.0, -71.0],
            [-8, 6.7, -74],
            [-8, 6.6, -89.5],
            [-8, 6.6, -98],
            [-8, 7.9, -108.5],
            [-8, 14.5, -114.4],
            [-8, 8.7, -125],
        ],
    },
];
