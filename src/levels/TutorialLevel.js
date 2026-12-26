/**
 * Compact playable Beginner Tutorial / Training Bay arena.
 * Teaches Move -> Jump -> Gravity Flip -> Camera/View -> Checkpoint & Portal
 * in a forgiving wide space with generous safety bounds and an optional practice wall.
 */
export const TUTORIAL_LEVEL = {
    id: 0,
    isTutorial: true,
    name: 'Training Bay',
    biome: 'solar_dawn',
    accentColor: 0x38bdf8,
    spawn: [0, 1.0, 4],
    initialGravity: 'DOWN',
    hint: 'Practice moving, jumping, and flipping gravity. Skip anytime!',
    bounds: {
        min: [-20, -14, -46],
        max: [20, 22, 16],
    },
    platforms: [
        // 1. Wide forgiving start deck (Move)
        { type: 'NORMAL', pos: [0, 0, 2], size: [12, 1.2, 12], color: 0x334155 },
        // 2. Gentle gap pad (Jump)
        { type: 'NORMAL', pos: [0, 0, -10.5], size: [10, 1.2, 8], color: 0x334155 },
        // 3. Checkpoint + side-wall gravity practice bay (Gravity Flip)
        { type: 'NORMAL', pos: [0, 0, -21], size: [12, 1.2, 9], color: 0x1e3a5f },
        // Left vertical wall panel aligned smoothly so rolling Left (3 / ←) lands comfortably
        { type: 'NORMAL', pos: [-6.6, 5.2, -21], size: [1.2, 10, 9], color: 0x4c1d95 },
        // High safety ceiling cap above practice bay so rolling twice onto UP stays safe
        { type: 'NORMAL', pos: [0, 10.6, -21], size: [12, 1.2, 9], color: 0x0c4a6e },
        // 4. Final bridge + Goal deck (Portal is unlocked immediately in tutorial!)
        { type: 'NORMAL', pos: [0, 0, -32.5], size: [10, 1.2, 10], color: 0x065f46 },
    ],
    zones: [],
    obstacles: [],
    coins: [
        { pos: [0, 2.0, -10.5] },
    ],
    powerups: [],
    bots: [],
    checkpoints: [
        { pos: [0, 0.7, -21], gravity: 'DOWN' },
    ],
    goal: {
        pos: [0, 0.7, -34.5],
        radius: 2.3,
    },
    route: [
        [0, 1.5, -10.5],
        [0, 1.5, -21],
        [0, 1.5, -34.5],
    ],
};

export function getTutorialSteps(isTouch) {
    return [
        {
            id: 'MOVE',
            title: '1 / 5 • Move',
            text: isTouch
                ? 'Drag the LEFT joystick to walk forward toward the glowing coin.'
                : 'Use W A S D (or Arrow keys) to walk toward the glowing coin.',
            action: 'MOVE',
        },
        {
            id: 'JUMP',
            title: '2 / 5 • Jump',
            text: isTouch
                ? 'Tap JUMP to cross the gap. Hold slightly longer for a higher jump!'
                : 'Press SPACE to cross the gap. Hold slightly longer for a higher jump!',
            action: 'JUMP',
        },
        {
            id: 'GRAVITY',
            title: '3 / 5 • Gravity Flip',
            text: isTouch
                ? 'Tap ← on the Gravity Pad to walk on the purple wall. Tap ↓ anytime to reset to the floor!'
                : 'Press 3 (← LEFT) to roll onto the purple wall! Press 1 (↓ DOWN) anytime to reset safely.',
            action: 'GRAVITY',
        },
        {
            id: 'CAMERA',
            title: '4 / 5 • Camera & View',
            text: isTouch
                ? 'Swipe open space to look around. Tap VIEW in the corner for 1st/3rd person.'
                : 'Click the viewport (or drag) to look around. Press V to toggle 1st / 3rd person view.',
            action: 'CAMERA',
        },
        {
            id: 'GOAL',
            title: '5 / 5 • Checkpoints & Portal',
            text: 'Touch the teal Checkpoint pad to save your spot, then enter the glowing Exit Portal to finish!',
            action: 'GOAL',
        },
    ];
}
