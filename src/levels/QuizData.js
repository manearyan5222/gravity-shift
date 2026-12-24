/**
 * Progressive, reasoning-based gameplay quizzes for GRAVITY SHIFT.
 * Organized into 4 difficulty tiers spanning Campaign mechanics, hazards,
 * 3-second puzzle spatial reasoning, Infinity Run, and Multiplayer race strategy.
 * Wrong answers provide clear tactical explanations and never lock gameplay modes.
 */
export const QUIZ_TIERS = [
    {
        id: 'tier_1',
        num: 1,
        title: 'Recruit • Gravity & Platform Basics',
        badge: 'TIER 1 • CAMPAIGN 1–2',
        description: 'Core 6-direction color coding, camera orientation, and basic platform behavior.',
        questions: [
            {
                id: 't1_q1',
                prompt: 'You see a BLUE gravity beacon (or press Key 2 / HUD ↑) while standing on a Yellow-gravity floor. Where will gravity pull you when activated?',
                options: [
                    'Toward the ceiling (+Y / UP), turning overhead surfaces into floors',
                    'Toward the right (+X / RIGHT), pulling you onto vertical walls',
                    'Straight forward (-Z / FORWARD) along the track',
                    'Downward (-Y / DOWN) with double strength',
                ],
                answerIndex: 0,
                explanation: 'Blue (Key 2) sets gravity to UP (+Y), so your feet align with overhead surfaces. Yellow (1) is DOWN, Purple (3) is LEFT, Red (4) is RIGHT, Green (5) is FORWARD, and White (6) is BACKWARD — all triggerable manually anytime.',
            },
            {
                id: 't1_q2',
                prompt: 'Which platform category launches your explorer upward relative to your CURRENT gravity orientation — even if you are walking upside-down or on a wall?',
                options: [
                    'Rotating Platform (Amber)',
                    'Bouncing Platform (Green)',
                    'Disappearing Platform (Violet)',
                    'Breakable Platform (Crimson)',
                ],
                answerIndex: 1,
                explanation: 'Green Bouncing Platforms impulse you opposite your active gravity vector (your local "up"), whether gravity is pointing Down, Up, Sideways, Forward, or Backward.',
            },
            {
                id: 't1_q3',
                prompt: 'You touch a glowing Checkpoint pad halfway through a tricky gravity transition and later fall past the outer boundary. What happens?',
                options: [
                    'Campaign restarts from Level 1 immediately',
                    'All collected coins reset and the current level resets to spawn',
                    'You respawn at the last activated checkpoint with aligned gravity orientation',
                    'You float forever in deep space until you press R',
                ],
                answerIndex: 2,
                explanation: 'Checkpoints preserve safe recovery in Campaign and Puzzle modes: falling outside the boundary respawns you at the latest checkpoint instead of resetting the entire run.',
            },
            {
                id: 't1_q4',
                prompt: 'When switching directly from Yellow (DOWN) gravity to Blue (UP) gravity while facing downrange toward the finish, how should your movement feel once aligned?',
                options: [
                    'Pressing W continues pushing you downrange along your view direction',
                    'Pressing W suddenly reverses you back toward spawn',
                    'WASD stops working until you land on a new surface',
                    'Only Left/Right movement works on ceilings',
                ],
                answerIndex: 0,
                explanation: 'Movement stays camera- and alignment-consistent across 180-degree flips (Down ↔ Up), keeping W intuitive without reversing your forward heading.',
            },
        ],
    },
    {
        id: 'tier_2',
        num: 2,
        title: 'Specialist • Wall Walking & Hazard Timing',
        badge: 'TIER 2 • CAMPAIGN 3–4',
        description: 'Reason through sideways gravity, timed obstacle telegraphs, and collapsing surfaces.',
        questions: [
            {
                id: 't2_q1',
                prompt: 'A Timed Energy Beam (Pulsing Barrier) shifts from dark standby into a bright flickering telegraph glow. What does that 0.65s warning phase tell you?',
                options: [
                    'The beam just finished firing and is now completely safe for 5 seconds',
                    'Touch the beam during the flicker for a free speed boost',
                    'The barrier is about to go lethal — stop short or sprint cleanly past before it locks active',
                    'It will permanently invert your gravity if you stand near it',
                ],
                answerIndex: 2,
                explanation: 'Pulsing Barriers follow a 3-stage cycle: IDLE -> 0.65s WARNING telegraph -> ACTIVE lethal beam. Wait behind the warning halo or clear the gap before activation.',
            },
            {
                id: 't2_q2',
                prompt: 'Gravity shifts to PURPLE (LEFT). A crimson Breakable platform sits in front of you alongside a violet Disappearing platform. Why should you keep moving across both instead of waiting on either to aim?',
                options: [
                    'Neither supports gravity when pointing Left',
                    'Both collapse shortly after contact (Breakable fractures under weight; Disappearing fades on a timer)',
                    'Both launch you sideways off the wall like Repulsor Cores',
                    'Standing still switches gravity back to Yellow',
                ],
                answerIndex: 1,
                explanation: 'Breakable and Disappearing platforms temporarily hold you, then vanish/shatter before regenerating. Line up your jump angle before stepping on, then chain smoothly to solid ground.',
            },
            {
                id: 't2_q3',
                prompt: 'While running sideways under RED (RIGHT) gravity, you notice a translucent violet-ringed Gravity Well humming near the inside edge of a narrow path. How does it alter your jump arc?',
                options: [
                    'It pulls your trajectory smoothly toward its central core, bending mid-air jumps inward',
                    'It freezes your stamina and disables sprinting',
                    'It teleports you back to the last checkpoint on sight',
                    'It acts identically to a Bouncing pad',
                ],
                answerIndex: 0,
                explanation: 'Gravity Wells exert radial attraction inside their visible pull radius. Aim your jump slightly wide of the core or sprint past the outer rim so your arc does not curve into void.',
            },
            {
                id: 't2_q4',
                prompt: 'An optional Golden Coin sits on a narrow side spur next to a Repulsor Core (Bumper Idol). What happens if you clip the Repulsor Core?',
                options: [
                    'Instant death and forced level restart',
                    'Non-lethal kinetic knockback pushes you away, so approach from an angle with platform behind you',
                    'Your camera locks into First-Person permanently',
                    'The coin disappears for the rest of the run',
                ],
                answerIndex: 1,
                explanation: 'Repulsor Cores apply knockback rather than instant death. Keeping solid runway behind your back turns an accidental bump into a recoverable slide instead of a ring-out.',
            },
        ],
    },
    {
        id: 'tier_3',
        num: 3,
        title: 'Tactician • 3s Puzzles, Speed Zones & Infinity',
        badge: 'TIER 3 • SECTOR 5 / INFINITY / PUZZLES',
        description: 'Plan ahead for 3-second deterministic vault shifts, zone physics, and single-life survival.',
        questions: [
            {
                id: 't3_q1',
                prompt: 'In Gravity Shift Puzzle mode, the countdown widget enters its final 1.2 seconds and translucent Cyan/Green holographic silhouettes appear beside the main track. What do those silhouettes show?',
                options: [
                    'Hidden bonus coins only visible in First-Person mode',
                    'Platforms about to become SOLID in the next phase — move toward anchors or incoming ghosts before the shift',
                    'Deadly laser sweepers that cannot be touched',
                    'Other players racing inside the same instance',
                ],
                answerIndex: 1,
                explanation: 'At 1.2s remaining before each 3.0s shift, holographic ghosts telegraph incoming platform poses. Permanent Anchor pads always remain solid during transitions.',
            },
            {
                id: 't3_q2',
                prompt: 'You enter a glowing Speed Zone right before a long gap that ends near an Amber Slow Zone. Which tactical sequence gives you the cleanest landing?',
                options: [
                    'Trigger Sprint + Jump inside the Speed Zone to maximize horizontal carry, then use the Slow Zone after landing to brake before edges',
                    'Jump BEFORE reaching the Speed Zone so it slows you down mid-air',
                    'Avoid all Speed Zones because they disable jumping',
                    'Switch gravity backward mid-jump to cancel Speed Zone momentum',
                ],
                answerIndex: 0,
                explanation: 'Speed Zones amplify horizontal speed to clear wide gaps, while Slow Zones dampen speed — making them natural braking pads after high-velocity jumps.',
            },
            {
                id: 't3_q3',
                prompt: 'Infinity Run gives you ONLY ONE LIFE while segments speed up and narrow further downrange. When should you skip a risky off-center coin or side pad?',
                options: [
                    'Never — skipping one coin ends Infinity Run immediately',
                    'When grabbing it forces a blind landing without an anchor or pulls you close to rotating blades as speed scales up',
                    'Only during the first 50 meters before obstacles spawn',
                    'Whenever Auto-Steer is disabled',
                ],
                answerIndex: 1,
                explanation: 'Infinity Run tracks distance survived on a single life plus bonus coins. Prioritizing clean centerline landings and readable safe arcs beats greedy high-risk detours at high speed.',
            },
            {
                id: 't3_q4',
                prompt: 'You stand on a Sliding Ceiling Glider in a Gravity Shift puzzle at 0.3s before phase swap. Why does the mode include a brief transition grace window?',
                options: [
                    'To freeze all controls for 3 seconds after every swap',
                    'To avoid unfair instant clipping/falls during the exact moment surfaces slide or swap phases',
                    'To double the speed of Rotating Laser Gates every tick',
                    'To hide the finish portal until Phase B ends',
                ],
                answerIndex: 1,
                explanation: 'Each 3.0s puzzle cycle includes a brief transition grace window plus steady Anchor pads along switch rays so deterministic phase timing remains fair and learnable.',
            },
        ],
    },
    {
        id: 'tier_4',
        num: 4,
        title: 'Ace Pilot • 6-Axis Routes & Multiplayer Race',
        badge: 'TIER 4 • MULTIPLAYER STRATEGY',
        description: 'Master Forward/Backward depth switches, authoritative race timing, and recovery under pressure.',
        questions: [
            {
                id: 't4_q1',
                prompt: 'In Sector 5 or an advanced vertical shaft, you touch a GREEN switch (FORWARD gravity, -Z). Which surface becomes your new walkable floor?',
                options: [
                    'The front-facing vertical wall perpendicular to -Z, turning upward climbs into forward wall sprints',
                    'The ceiling directly above your helmet (+Y)',
                    'The rear wall behind spawn (+Z)',
                    'Only Moving Platforms remain walkable',
                ],
                answerIndex: 0,
                explanation: 'Green switches point gravity toward -Z (FORWARD). Front vertical towers become your floor, turning height (+Y) into uphill/horizontal climbing relative to your wall.',
            },
            {
                id: 't4_q2',
                prompt: 'During an online 4-player Multiplayer Race, an opponent hits a checkpoint slightly ahead of you. Why should you stay disciplined around rotating hazards instead of spamming jump off-rhythm?',
                options: [
                    'Falling forces an instant respawn penalty and loses pace, while consistent clean lines let you overtake when rivals mistime a gravity switch or hazard',
                    'Touching a checkpoint kicks second-place players out of the room',
                    'In Multiplayer, only the host is allowed to jump twice in a row',
                    'The server awards victory to whoever reaches the lowest altitude first',
                ],
                answerIndex: 0,
                explanation: 'The server authoritatively verifies checkpoints, movement bounds, and finish goal crossings. Staying alive through clean hazard windows consistently beats reckless blind rushes that cause respawn delays.',
            },
            {
                id: 't4_q3',
                prompt: 'Right after hitting a WHITE switch (BACKWARD, +Z), a rotating Laser Gate sweeps across your landing pad. What gives you the best visibility and control?',
                options: [
                    'Turn Auto-Look or drag camera smoothly toward your new local forward horizon, or toggle View (V) if third-person geometry blocks a tight corridor',
                    'Close the browser tab and reconnect mid-air',
                    'Hold S blindly without adjusting camera orientation',
                    'Hold Shift while standing completely still',
                ],
                answerIndex: 0,
                explanation: 'In tight 6-axis shafts, letting the camera align cleanly (or toggling 1st/3rd person with V, or using Phone Controller camera swipe) keeps rotating blade sweep planes clearly readable.',
            },
            {
                id: 't4_q4',
                prompt: 'Suppose you miss an answer in Gravity Quiz Academy. What impact does that have on Campaign, Infinity Run, Puzzles, or Multiplayer?',
                options: [
                    'Locks Multiplayer until you score 100%',
                    'Deletes your Campaign coin totals',
                    'None — quizzes explain the mechanic immediately and allow instant retries without blocking any game mode',
                    'Resets your Explorer suit customization back to default',
                ],
                answerIndex: 2,
                explanation: 'Quizzes are designed for skill mastery and strategy feedback: you always see why the right answer works, can retry immediately, and never get locked out of playing.',
            },
        ],
    },
];
