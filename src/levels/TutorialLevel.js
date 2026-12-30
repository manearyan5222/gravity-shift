/**
 * Complete self-contained interactive Training Bay covering 100% of Field Manual mechanics:
 *   Bay 1: Move, Jump (coyote/buffer + visual jetpack) & Coins
 *   Bay 2: 6-Axis Relative Gravity Chamber (DOWN/UP/LEFT/RIGHT/FWD/BACK)
 *   Bay 3: Camera / 1st-3rd Person View & FAST / SLOW Zones
 *   Bay 4: All Platform Types (Moving, Rotating, Disappearing, Breakable, Bouncing) + Safety Catch Deck
 *   Bay 5: All 6 Obstacles (Bumper Idol, Pulsing Barrier, Thorn Sweeper, Spin Blade, Crusher, Gravity Well)
 *   Bay 6: All 3 Power-Ups (Shield, Aero, Magnet), Helper & Hunter Bots, Explorer Classes & Exit Portal
 */
export const TUTORIAL_LEVEL = {
    id: 0,
    isTutorial: true,
    name: 'Training Bay',
    biome: 'solar_dawn',
    accentColor: 0x38bdf8,
    spawn: [0, 1.0, 4],
    initialGravity: 'DOWN',
    hint: 'Complete all 6 training bays to master every mechanic — skip anytime!',
    bounds: {
        min: [-22, -12, -172],
        max: [22, 24, 16],
    },
    platforms: [
        // ─── BAY 1: Move, Jump & Coins ───────────────────────────────────
        { type: 'NORMAL', pos: [0, 0, 2], size: [14, 1.2, 12], color: 0x334155 },
        { type: 'NORMAL', pos: [0, 0, -9.5], size: [12, 1.2, 8], color: 0x334155 },

        // ─── BAY 2: 6-Axis Relative Gravity Chamber ──────────────────────
        { type: 'NORMAL', pos: [0, 0, -21], size: [14, 1.2, 12], color: 0x1e3a5f },
        // Purple LEFT wall (press 3 / ← once to walk here, twice for ceiling!)
        { type: 'NORMAL', pos: [-7.6, 5.6, -21], size: [1.2, 11.2, 12], color: 0x4c1d95 },
        // Red RIGHT wall (press 4 / → once)
        { type: 'NORMAL', pos: [7.6, 5.6, -21], size: [1.2, 11.2, 12], color: 0x7f1d1d },
        // Blue UP ceiling cap (press 2 / ↑ to flip 180°)
        { type: 'NORMAL', pos: [0, 11.2, -21], size: [14, 1.2, 12], color: 0x0c4a6e },

        // ─── BAY 3: Camera / View & Speed Zones ──────────────────────────
        { type: 'NORMAL', pos: [0, 0, -39.5], size: [14, 1.2, 22], color: 0x334155 },

        // ─── BAY 4: Platform Showcase (all 5 non-normal types) ───────────
        { type: 'NORMAL', pos: [0, 0, -54], size: [14, 1.2, 7], color: 0x1e293b },
        // Moving platform (teal) sliding gently sideways
        {
            type: 'MOVING',
            pos: [0, 0, -62.5],
            size: [6.0, 1.2, 5.5],
            waypoints: [[-3.2, 0, -62.5], [3.2, 0, -62.5]],
            speed: 1.65,
        },
        // Rotating platform (gold)
        {
            type: 'ROTATING',
            pos: [0, 0, -70],
            size: [6.2, 1.2, 6.2],
            axis: [0, 1, 0],
            rotSpeed: 0.62,
        },
        // Disappearing (purple) & Breakable (crimson) side-by-side
        { type: 'DISAPPEARING', pos: [-3.6, 0, -77.5], size: [5.4, 1.2, 5.4], delay: 1.25, respawn: 2.2 },
        { type: 'BREAKABLE', pos: [3.6, 0, -77.5], size: [5.4, 1.2, 5.4], delay: 0.95, respawn: 2.4 },
        // Green Bouncing Pad (launches toward aerial coin, easy exit straight ahead too!)
        { type: 'BOUNCING', pos: [0, 0, -84.5], size: [6.6, 1.2, 5.2], bounceForce: 15.2 },
        // Continuous wide safety catch deck below Bay 4 so falling never punishes learners
        { type: 'NORMAL', pos: [0, -3.6, -70.5], size: [18, 1.2, 34], color: 0x1e293b },
        // Recovery bounce pads back up to Bay 4/5 from the safety catch deck
        { type: 'BOUNCING', pos: [-6.6, -2.9, -56.5], size: [3.6, 0.8, 3.6], bounceForce: 13.8 },
        { type: 'BOUNCING', pos: [6.6, -2.9, -84.5], size: [3.6, 0.8, 3.6], bounceForce: 13.8 },

        // ─── BAY 5: Obstacles Playground (all 6 Field Manual hazards) ────
        { type: 'NORMAL', pos: [0, 0, -108], size: [18, 1.2, 36], color: 0x263245 },

        // ─── BAY 6: Power-Ups, Bots, Explorer Class & Exit Portal ────────
        { type: 'NORMAL', pos: [0, 0, -145], size: [18, 1.2, 32], color: 0x064e3b },
    ],
    zones: [
        // Orange FAST lane (left) & Indigo SLOW lane (right) in Bay 3
        { type: 'FAST', pos: [-3.4, 2.0, -39.5], size: [5.0, 2.6, 14.0], speedMultiplier: 1.7 },
        { type: 'SLOW', pos: [3.4, 2.0, -39.5], size: [5.0, 2.6, 14.0], speedMultiplier: 0.45 },
    ],
    obstacles: [
        // 1. Bumper Idol (amber non-lethal repulsor knockback)
        { type: 'BUMPER_IDOL', pos: [-5.0, 1.8, -96], radius: 1.05, knockback: 10.5 },
        // 2. Pulsing Barrier (0.75s amber warning line before lethal laser fires)
        {
            type: 'PULSING_BARRIER',
            pos: [4.2, 2.0, -96],
            size: [5.2, 2.5, 0.45],
            idleDuration: 2.1,
            warningDuration: 0.75,
            activeDuration: 1.15,
        },
        // 3. Thorn Sweeper (moving spiked hazard bar on short lane)
        {
            type: 'THORN_SWEEPER',
            pos: [-4.5, 1.5, -106],
            size: [0.95, 0.95, 4.0],
            waypoints: [[-6.5, 1.5, -106], [-1.8, 1.5, -106]],
            speed: 1.5,
        },
        // 4. Spin Blade (rotating hazard bar with floor reach halo)
        {
            type: 'SPIN_BLADE',
            pos: [4.4, 1.4, -106.5],
            size: [4.6, 0.65, 0.62],
            axis: [0, 1, 0],
            rotSpeed: 1.15,
        },
        // 5. Crusher (solid moving armored block piston)
        {
            type: 'CRUSHER',
            pos: [-4.5, 2.2, -117],
            size: [3.0, 3.0, 2.6],
            waypoints: [[-4.5, 2.2, -117], [-4.5, 5.4, -117]],
            speed: 1.5,
        },
        // 6. Gravity Well (purple singularity pull sphere)
        {
            type: 'GRAVITY_WELL',
            pos: [4.6, 2.0, -117],
            wellRadius: 4.0,
            coreRadius: 0.68,
            pullStrength: 8.2,
        },
    ],
    coins: [
        // Bay 1 jump reward
        { pos: [0, 2.0, -9.5] },
        // Bay 4 bounce reward (high above green pad!)
        { pos: [0, 5.6, -84.5] },
        // Bay 6 Magnet demo coins (get pulled straight to you when you grab Magnet Orb!)
        { pos: [-6.4, 2.0, -138.5] },
        { pos: [6.4, 2.0, -138.5] },
    ],
    powerups: [
        { type: 'SHIELD', pos: [-4.8, 1.9, -134.5] },
        { type: 'AERO', pos: [0, 1.9, -134.5] },
        { type: 'MAGNET', pos: [4.8, 1.9, -134.5] },
    ],
    bots: [
        // Friendly Helper Bot (emerald aura grants Aero + Magnet boost)
        {
            type: 'HELPER',
            pos: [-4.8, 2.5, -145],
            followPlayer: false,
            patrolRadius: 1.2,
            zoneRadius: 3.1,
        },
        // Hostile Hunter Bot (short tether so learners can safely test Shield vs Hunter!)
        {
            type: 'HUNTER',
            pos: [5.0, 2.3, -145],
            patrolRadius: 1.2,
            detectRadius: 5.2,
            zoneRadius: 1.55,
            chaseSpeed: 2.0,
        },
    ],
    checkpoints: [
        { pos: [0, 0.7, -17.5], gravity: 'DOWN' },
        { pos: [0, 0.7, -53.5], gravity: 'DOWN' },
        { pos: [0, 0.7, -92.5], gravity: 'DOWN' },
        { pos: [0, 0.7, -131.0], gravity: 'DOWN' },
    ],
    goal: {
        pos: [0, 0.7, -155.5],
        radius: 2.6,
    },
    labels: [
        // Bay 1
        { pos: [0, 4.1, -9.5], title: 'JUMP & COINS', subtitle: 'In real sectors, all coins unlock the Exit Portal', color: '#facc15' },
        // Bay 2
        { pos: [-5.6, 5.2, -21], title: 'LEFT WALL', subtitle: '3 / ← rolls 90° left (2× = UP!)', color: '#c084fc' },
        { pos: [5.6, 5.2, -21], title: 'RIGHT WALL', subtitle: '4 / → rolls 90° right • 1 / ↓ resets', color: '#f87171' },
        { pos: [0, 8.8, -21], title: 'CEILING (UP)', subtitle: '2 / ↑ flips 180° • 5/6 pitch Fwd/Back', color: '#38bdf8' },
        // Bay 3
        { pos: [-3.4, 4.6, -39.5], title: 'FAST ZONE', subtitle: '1.7× speed boost', color: '#fb923c' },
        { pos: [3.4, 4.6, -39.5], title: 'SLOW ZONE', subtitle: '0.45× precision control', color: '#818cf8' },
        // Bay 4
        { pos: [0, 3.4, -62.5], title: 'MOVING', subtitle: 'Carries you across gaps', color: '#5eead4' },
        { pos: [0, 3.4, -70], title: 'ROTATING', subtitle: 'Move with the spin', color: '#fde68a' },
        { pos: [-3.6, 3.4, -77.5], title: 'DISAPPEARING', subtitle: 'Fades after stepping (respawns)', color: '#c084fc' },
        { pos: [3.6, 3.4, -77.5], title: 'BREAKABLE', subtitle: 'Shatters quickly (respawns)', color: '#fda4af' },
        { pos: [0, 3.8, -84.5], title: 'BOUNCE PAD', subtitle: 'Launches along current gravity UP', color: '#4ade80' },
        // Bay 5
        { pos: [-5.0, 4.4, -96], title: 'BUMPER IDOL', subtitle: 'Non-lethal knockback core', color: '#fbbf24' },
        { pos: [4.2, 4.8, -96], title: 'PULSING BARRIER', subtitle: 'Amber warning → lethal beam', color: '#f87171' },
        { pos: [-4.2, 4.2, -106], title: 'THORN SWEEPER', subtitle: 'Watch track & jump over', color: '#fb7185' },
        { pos: [4.4, 4.2, -106.5], title: 'SPIN BLADE', subtitle: 'Floor ring marks exact reach', color: '#f43f5e' },
        { pos: [-4.5, 6.4, -117], title: 'CRUSHER', subtitle: 'Solid moving piston block', color: '#f59e0b' },
        { pos: [4.6, 5.8, -117], title: 'GRAVITY WELL', subtitle: 'Purple core pulls you in', color: '#a855f7' },
        // Bay 6
        { pos: [-4.8, 4.0, -134.5], title: 'SHIELD ORB', subtitle: 'Blocks 1 hazard / Hunter hit', color: '#38bdf8' },
        { pos: [0, 4.0, -134.5], title: 'AERO BOOST', subtitle: '+22% jump & air (8s)', color: '#4ade80' },
        { pos: [4.8, 4.0, -134.5], title: 'COIN MAGNET', subtitle: 'Pulls nearby coins (10s)', color: '#facc15' },
        { pos: [-4.8, 5.4, -145], title: 'HELPER BOT', subtitle: 'Emerald aura = Aero + Magnet', color: '#34d399' },
        { pos: [5.0, 5.4, -145], title: 'HUNTER BOT', subtitle: 'Red zone kills • Rare in hard lvls', color: '#f87171' },
        { pos: [0, 4.6, -155.5], title: 'EXIT PORTAL', subtitle: 'Tutorial complete! Go ahead!', color: '#4ade80' },
    ],
    route: [
        [0, 1.5, -9.5],
        [0, 1.5, -21],
        [0, 1.5, -39.5],
        [0, 1.5, -54],
        [0, 1.5, -70],
        [0, 1.5, -84.5],
        [0, 1.5, -96],
        [0, 1.5, -112],
        [0, 1.5, -134.5],
        [0, 1.5, -155.5],
    ],
};

export function getTutorialSteps(isTouch) {
    return [
        {
            id: 'MOVE',
            title: '1 / 8 • Move & Coins',
            text: isTouch
                ? 'Drag the LEFT joystick to walk forward. Real levels require collecting all coins to unlock the Exit Portal!'
                : 'Use W A S D (or Arrow keys) to walk forward. Real levels require collecting all coins to unlock the Exit Portal!',
            action: 'MOVE',
            chips: [
                { label: isTouch ? 'Joystick Move' : 'WASD / Arrows', color: '#38bdf8' },
                { label: 'Coins Unlock Portal', color: '#facc15' },
            ],
        },
        {
            id: 'JUMP',
            title: '2 / 8 • Jump & Jetpack',
            text: isTouch
                ? 'Tap JUMP across the gap (hold slightly for height). Your jetpack flame is visual-only — no extra boost!'
                : 'Press SPACE across the gap (hold slightly for height). Your jetpack flame is visual-only — no extra boost!',
            action: 'JUMP',
            chips: [
                { label: isTouch ? 'Hold JUMP = Higher' : 'Hold SPACE = Higher', color: '#7dd3fc' },
                { label: 'Coyote + Buffer Assist', color: '#4ade80' },
            ],
        },
        {
            id: 'GRAVITY',
            title: '3 / 8 • 6-Axis Gravity (90° Rolls)',
            text: isTouch
                ? 'Every tap rotates gravity 90° relative to you. Tap ← twice to hit the ceiling, or ↓ anytime to reset safely!'
                : 'Every key rotates gravity 90° relative to you. Press 3 twice to reach the ceiling, or 1 anytime to reset safely!',
            action: 'GRAVITY',
            chips: [
                { label: '1 ↓ Reset', color: '#facc15' },
                { label: '2 ↑ Flip 180°', color: '#38bdf8' },
                { label: '3 ← Left 90°', color: '#c084fc' },
                { label: '4 → Right 90°', color: '#f87171' },
                { label: '5 ▲ Fwd', color: '#4ade80' },
                { label: '6 ▼ Back', color: '#f8fafc' },
            ],
        },
        {
            id: 'CAMERA',
            title: '4 / 8 • Camera & View',
            text: isTouch
                ? 'Swipe open space to look around. Tap VIEW in the corner anytime to toggle 1st / 3rd person.'
                : 'Move/drag mouse to look around. Press V anytime to toggle 1st / 3rd person view.',
            action: 'CAMERA',
            chips: [
                { label: isTouch ? 'Swipe = Look' : 'Mouse = Look', color: '#38bdf8' },
                { label: isTouch ? 'VIEW = 1st / 3rd' : 'V = 1st / 3rd', color: '#34d399' },
            ],
        },
        {
            id: 'ZONES',
            title: '5 / 8 • Fast & Slow Zones',
            text: 'Run through the lanes ahead to feel both zones! Orange launches you faster; Indigo slows you for precision jumps.',
            action: 'ZONES',
            chips: [
                { label: 'Orange • Fast (1.7×)', color: '#fb923c' },
                { label: 'Indigo • Slow (0.45×)', color: '#818cf8' },
            ],
        },
        {
            id: 'PLATFORMS',
            title: '6 / 8 • All Platform Types',
            text: 'Try every pad ahead — a safety deck catches you below with green recovery bounce pads back up!',
            action: 'PLATFORMS',
            chips: [
                { label: 'Moving', color: '#5eead4' },
                { label: 'Rotating', color: '#fde68a' },
                { label: 'Disappearing', color: '#c084fc' },
                { label: 'Breakable', color: '#fda4af' },
                { label: 'Bounce Pad', color: '#4ade80' },
            ],
        },
        {
            id: 'OBSTACLES',
            title: '7 / 8 • Obstacles & Telegraphs',
            text: 'Every hazard warns you first! Amber guide = beam firing soon; floor ring = Spin Blade reach; purple sphere = pull.',
            action: 'OBSTACLES',
            chips: [
                { label: 'Bumper', color: '#fbbf24' },
                { label: 'Beam (Warn→Fire)', color: '#f87171' },
                { label: 'Sweeper', color: '#fb7185' },
                { label: 'Spin Blade', color: '#f43f5e' },
                { label: 'Crusher', color: '#f59e0b' },
                { label: 'Gravity Well', color: '#a855f7' },
            ],
        },
        {
            id: 'GOAL',
            title: '8 / 8 • Power-Ups, Bots & Classes',
            text: 'Test Shield, Aero & Magnet orbs, Helper (green boost) & Hunter (red danger — rare in hard lvls), pick your class below, then enter the Exit Portal!',
            action: 'GOAL',
            showClassPicker: true,
            chips: [
                { label: 'Shield • 1 Hit', color: '#38bdf8' },
                { label: 'Aero • 8s Jump', color: '#4ade80' },
                { label: 'Magnet • 10s Coins', color: '#facc15' },
                { label: 'Helper Drone', color: '#34d399' },
                { label: 'Hunter Drone', color: '#f87171' },
            ],
        },
    ];
}
