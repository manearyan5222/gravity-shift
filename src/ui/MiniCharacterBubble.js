/**
 * Interactive Mini-Character Speech Bubble Companion.
 *
 * Mirrors the exact articulated 3D sci-fi astronaut silhouette from PlayerController.js:
 *  - Sculpted multi-piece helmet + crown spine ridge + chin guard w/ breather vents
 *  - Curved glossy reflective visor (5 finishes) + side ear comms pods + flexible micro-antenna beacon
 *  - Ribbed neck seal collar w/ latches + layered V-taper chest cuirass + harness straps
 *  - Glowing multi-ring arc-reactor telemetry core + armored abdomen ribs + belt energy cells
 *  - Contoured pauldrons + dark ribbed joints + armored forearm gauntlets w/ wrist HUD display
 *  - Dorsal life-support backpack w/ heat-sink louver fins & status bar
 *  - Distinct class silhouettes matching exact 3D gameplay gear:
 *      SPRINTER (cyan #22d3ee swept dorsal aero fins + visor brow crest)
 *      ACROBAT  (violet #a855f7 articulated split wing-vanes + hip halo arcs + twin micro-crests)
 *      TITAN    (amber #f59e0b heavy angular pauldrons + chest shield + mohawk crest + hip emitters)
 *  - All 6 customizable Visor Face styles + 15 dynamic emotion reactions + wave-poke!
 */

const VISOR_GRADIENTS = {
    CYAN_CHROME: ['#ecfeff', '#22d3ee', '#0e7490'],
    GOLD_MIRROR: ['#fef9c3', '#facc15', '#a16207'],
    EMERALD_HUD: ['#d1fae5', '#34d399', '#047857'],
    OBSIDIAN_STEALTH: ['#475569', '#0f172a', '#020617'],
    AMETHYST_PRISM: ['#f3e8ff', '#c084fc', '#6b21a8'],
};

const CLASS_ACCENTS = {
    SPRINTER: '#22d3ee',
    ACROBAT: '#a855f7',
    TITAN: '#f59e0b',
};

const VALID_ARCHETYPES = new Set(['SPRINTER', 'ACROBAT', 'TITAN']);
const VALID_FACES = new Set(['CLASSIC_BOT', 'HAPPY', 'FIERCE', 'COOL_SHADES', 'KAWAII', 'PIXEL_RETRO']);

function safeHex(val, fallback) {
    return /^#[0-9a-fA-F]{6}$/.test(String(val || '')) ? String(val) : fallback;
}

function shadeHex(hex, factor = 0.72) {
    const clean = safeHex(hex, '#e2e8f0').slice(1);
    const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
    const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
    const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
    return `rgb(${r}, ${g}, ${b})`;
}

function normalizeEmotion(tone) {
    const t = String(tone || 'SARCASTIC').toUpperCase().replace(/[^A-Z_]/g, '');
    switch (t) {
        case 'SHOUTING':
        case 'LOUD':
            return 'shouting';
        case 'ANGRY':
            return 'angry';
        case 'FRUSTRATED':
            return 'frustrated';
        case 'EXCITED':
        case 'CELEBRATORY':
            return 'excited';
        case 'GENUINELY_IMPRESSED':
            return 'impressed';
        case 'LAUGHING':
            return 'laughing';
        case 'DISAPPOINTED':
            return 'disappointed';
        case 'EMOTIONALLY_EXHAUSTED':
            return 'exhausted';
        case 'SURPRISED':
            return 'surprised';
        case 'CONFUSED':
            return 'confused';
        case 'CURIOUS':
            return 'curious';
        case 'WHISPERING':
            return 'whispering';
        case 'DIRECT':
            return 'direct';
        case 'BORED':
            return 'bored';
        default:
            return 'sarcastic';
    }
}

function buildSignatureFaceMarkup(faceStyle) {
    const glow = '#ffffff';
    switch (faceStyle) {
        case 'HAPPY':
            return `
                <path d="M26 37.5 Q30.5 31.8 35 37.5" stroke="${glow}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
                <path d="M45 37.5 Q49.5 31.8 54 37.5" stroke="${glow}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
                <path class="mini-talk-mouth" d="M33 43 Q40 48.6 47 43" stroke="${glow}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
            `;
        case 'FIERCE':
            return `
                <path d="M25.5 32 L34.5 35.6 M54.5 32 L45.5 35.6" stroke="${glow}" stroke-width="2.5" stroke-linecap="round"/>
                <circle cx="30.8" cy="37.8" r="2.2" fill="${glow}"/>
                <circle cx="49.2" cy="37.8" r="2.2" fill="${glow}"/>
                <path class="mini-talk-mouth" d="M32.5 45.2 Q40 41.6 47.5 45.2" stroke="${glow}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
            `;
        case 'COOL_SHADES':
            return `
                <rect x="23.5" y="32.2" width="14.2" height="8.2" rx="2.6" fill="#020617" stroke="${glow}" stroke-width="1.25"/>
                <rect x="42.3" y="32.2" width="14.2" height="8.2" rx="2.6" fill="#020617" stroke="${glow}" stroke-width="1.25"/>
                <rect x="37.2" y="34.8" width="5.6" height="2.2" fill="#020617"/>
                <line x1="25.8" y1="34.4" x2="30.5" y2="34.4" stroke="#ffffff" stroke-width="1.2" opacity="0.68"/>
                <line x1="44.8" y1="34.4" x2="49.5" y2="34.4" stroke="#ffffff" stroke-width="1.2" opacity="0.68"/>
                <path class="mini-talk-mouth" d="M34.5 44.5 Q41 46.5 46.8 43" stroke="${glow}" stroke-width="2" fill="none" stroke-linecap="round"/>
            `;
        case 'KAWAII':
            return `
                <circle cx="31" cy="36.5" r="4.0" fill="${glow}"/>
                <circle cx="32.2" cy="35.1" r="1.4" fill="#0f172a"/>
                <circle cx="29.8" cy="34.6" r="0.8" fill="#ffffff"/>
                <circle cx="49" cy="36.5" r="4.0" fill="${glow}"/>
                <circle cx="50.2" cy="35.1" r="1.4" fill="#0f172a"/>
                <circle cx="47.8" cy="34.6" r="0.8" fill="#ffffff"/>
                <path class="mini-talk-mouth" d="M35 43.4 Q37.5 46.5 40 43.8 Q42.5 46.5 45 43.4" stroke="${glow}" stroke-width="1.9" fill="none" stroke-linecap="round"/>
            `;
        case 'PIXEL_RETRO':
            return `
                <rect x="27.2" y="33" width="6.8" height="6.8" fill="${glow}"/>
                <rect x="46" y="33" width="6.8" height="6.8" fill="${glow}"/>
                <rect class="mini-talk-mouth" x="33" y="42.8" width="3.2" height="2.4" fill="${glow}"/>
                <rect class="mini-talk-mouth" x="36.2" y="44.8" width="7.6" height="2.2" fill="${glow}"/>
                <rect class="mini-talk-mouth" x="43.8" y="42.8" width="3.2" height="2.4" fill="${glow}"/>
            `;
        default: // CLASSIC_BOT
            return `
                <rect x="28" y="32.4" width="5.8" height="8.4" rx="2.9" fill="${glow}"/>
                <rect x="46.2" y="32.4" width="5.8" height="8.4" rx="2.9" fill="${glow}"/>
                <path class="mini-talk-mouth" d="M34 44.5 Q40.5 46.8 46.8 43.2" stroke="${glow}" stroke-width="2" fill="none" stroke-linecap="round"/>
            `;
    }
}

function buildFaceMarkup(emotion, faceStyle) {
    const glow = '#ffffff';
    if (emotion === 'sarcastic' || emotion === 'direct' || emotion === 'curious' || emotion === 'impressed') {
        return buildSignatureFaceMarkup(faceStyle);
    }
    switch (emotion) {
        case 'shouting':
            return `
                <path d="M26 31 L34.5 34.2 M54 31 L45.5 34.2" stroke="${glow}" stroke-width="2.6" stroke-linecap="round"/>
                <circle cx="30.5" cy="37" r="2.2" fill="${glow}"/>
                <circle cx="49.5" cy="37" r="2.2" fill="${glow}"/>
                <ellipse class="mini-talk-mouth" cx="40" cy="44.8" rx="6.4" ry="3.7" fill="#0f172a" stroke="${glow}" stroke-width="1.6"/>
            `;
        case 'angry':
            return `
                <path d="M25 32 L34.5 35.6 M55 32 L45.5 35.6" stroke="${glow}" stroke-width="2.6" stroke-linecap="round"/>
                <circle cx="31" cy="38" r="2" fill="#fee2e2"/>
                <circle cx="49" cy="38" r="2" fill="#fee2e2"/>
                <path class="mini-talk-mouth" d="M32.5 45.2 Q40 41.6 47.5 45.2" stroke="#fee2e2" stroke-width="2.2" fill="none" stroke-linecap="round"/>
            `;
        case 'frustrated':
            return `
                <path d="M26 34 L32.5 37 L26 40" stroke="${glow}" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M54 34 L47.5 37 L54 40" stroke="${glow}" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
                <path class="mini-talk-mouth" d="M33.5 44.8 L37.8 43.2 L42.2 45.2 L46.5 43.6" stroke="${glow}" stroke-width="2" fill="none" stroke-linecap="round"/>
            `;
        case 'excited':
            return `
                <path d="M26 38 Q30.5 31.8 35 38" stroke="${glow}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
                <path d="M45 38 Q49.5 31.8 54 38" stroke="${glow}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
                <path class="mini-talk-mouth" d="M32.5 43.2 Q40 48.8 47.5 43.2" stroke="${glow}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
            `;
        case 'laughing':
            return `
                <path d="M25.5 36 L34 38 L25.5 40" stroke="${glow}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M54.5 36 L46 38 L54.5 40" stroke="${glow}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
                <path class="mini-talk-mouth" d="M32.5 42.8 Q40 49.8 47.5 42.8 Z" fill="${glow}" opacity="0.92"/>
            `;
        case 'disappointed':
            return `
                <path d="M26 37.5 Q30.8 40 35 37.5" stroke="${glow}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
                <path d="M45 37.5 Q49.2 40 54 37.5" stroke="${glow}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
                <path class="mini-talk-mouth" d="M34.5 45.8 Q40 42.6 45.5 45.8" stroke="${glow}" stroke-width="2" fill="none" stroke-linecap="round"/>
            `;
        case 'exhausted':
            return `
                <line x1="26" y1="37.5" x2="34.5" y2="38.6" stroke="${glow}" stroke-width="2.3" stroke-linecap="round"/>
                <line x1="45.5" y1="38.6" x2="54" y2="37.5" stroke="${glow}" stroke-width="2.3" stroke-linecap="round"/>
                <ellipse class="mini-talk-mouth" cx="40" cy="44.8" rx="3.5" ry="2.1" fill="none" stroke="${glow}" stroke-width="1.8"/>
            `;
        case 'surprised':
            return `
                <circle cx="30.5" cy="36.5" r="3.5" fill="none" stroke="${glow}" stroke-width="2.2"/>
                <circle cx="30.5" cy="36.5" r="1.25" fill="${glow}"/>
                <circle cx="49.5" cy="36.5" r="3.5" fill="none" stroke="${glow}" stroke-width="2.2"/>
                <circle cx="49.5" cy="36.5" r="1.25" fill="${glow}"/>
                <circle class="mini-talk-mouth" cx="40" cy="44.8" r="3.2" fill="#0f172a" stroke="${glow}" stroke-width="1.8"/>
            `;
        case 'confused':
            return `
                <circle cx="30.5" cy="37" r="3.2" fill="none" stroke="${glow}" stroke-width="2.1"/>
                <circle cx="31.2" cy="37" r="1.15" fill="${glow}"/>
                <circle cx="49.5" cy="37.5" r="2.0" fill="${glow}"/>
                <path class="mini-talk-mouth" d="M34.5 44.8 Q37.5 42.6 40.2 44.8 Q43 46.2 45.5 44.2" stroke="${glow}" stroke-width="1.9" fill="none" stroke-linecap="round"/>
            `;
        case 'whispering':
            return `
                <rect x="26" y="35.5" width="9" height="3.2" rx="1.6" fill="${glow}"/>
                <rect x="45" y="35.5" width="9" height="3.2" rx="1.6" fill="${glow}"/>
                <line class="mini-talk-mouth" x1="36" y1="44.2" x2="44" y2="44.2" stroke="${glow}" stroke-width="2" stroke-linecap="round"/>
            `;
        case 'bored':
            return `
                <line x1="26.5" y1="37.5" x2="34.5" y2="37.5" stroke="${glow}" stroke-width="2.2" stroke-linecap="round"/>
                <line x1="45.5" y1="37.5" x2="53.5" y2="37.5" stroke="${glow}" stroke-width="2.2" stroke-linecap="round"/>
                <line class="mini-talk-mouth" x1="36.5" y1="44.2" x2="43.5" y2="44.2" stroke="${glow}" stroke-width="1.9" stroke-linecap="round"/>
            `;
        default:
            return buildSignatureFaceMarkup(faceStyle);
    }
}

function buildFxGlyph(emotion) {
    switch (emotion) {
        case 'shouting':
        case 'surprised':
            return '<text x="64" y="18" class="mini-fx-glyph" fill="#f87171" font-size="16" font-weight="900">!</text>';
        case 'angry':
            return '<path class="mini-fx-glyph" d="M61 12 l4 4 m0 -4 l-4 4 M63 10 v8" stroke="#f87171" stroke-width="2.2" stroke-linecap="round"/>';
        case 'frustrated':
            return '<circle class="mini-fx-glyph" cx="65" cy="18" r="3" fill="#fca5a5" opacity="0.9"/><circle class="mini-fx-glyph" cx="71" cy="12" r="2.2" fill="#fee2e2" opacity="0.75"/>';
        case 'excited':
        case 'impressed':
            return '<path class="mini-fx-glyph" d="M65 9 l1.9 4.4 l4.4 1.9 l-4.4 1.9 l-1.9 4.4 l-1.9 -4.4 l-4.4 -1.9 l4.4 -1.9 Z" fill="#fde047"/>';
        case 'laughing':
            return '<text x="58" y="17" class="mini-fx-glyph" fill="#fde047" font-size="10.5" font-weight="900">HA!</text>';
        case 'disappointed':
        case 'exhausted':
            return '<path class="mini-fx-glyph" d="M64 17 C61 22 61 25 64 25 C67 25 67 22 64 17 Z" fill="#7dd3fc"/>';
        case 'confused':
        case 'curious':
            return '<text x="62" y="19" class="mini-fx-glyph" fill="#7dd3fc" font-size="15.5" font-weight="900">?</text>';
        default:
            return '';
    }
}

export class MiniCharacterBubble {
    constructor(rootEl) {
        this.root = rootEl;
        this.avatarWrap = rootEl?.querySelector('#mini-char-avatar') || null;
        this.nameEl = rootEl?.querySelector('#mini-char-name') || null;
        this.textEl = rootEl?.querySelector('#mini-char-text') || null;
        this.emotionBadgeEl = rootEl?.querySelector('#mini-char-emotion') || null;
        this.customization = {
            name: 'Aryan',
            characterId: 'SPRINTER',
            suitColor: '#e2e8f0',
            visorFinish: 'CYAN_CHROME',
            faceStyle: 'CLASSIC_BOT',
            trimColor: '#38bdf8',
        };
        this.currentEmotion = 'sarcastic';
        this.hideTimer = 0;

        if (this.avatarWrap) {
            this.avatarWrap.addEventListener('click', () => {
                this.avatarWrap.classList.remove('wave-poke');
                void this.avatarWrap.offsetWidth;
                this.avatarWrap.classList.add('wave-poke');
            });
        }
        this._renderAvatar('sarcastic');
    }

    setCustomization(custom = {}) {
        const nextArch = VALID_ARCHETYPES.has(custom.characterId) ? custom.characterId : this.customization.characterId;
        const nextFace = VALID_FACES.has(custom.faceStyle) ? custom.faceStyle : this.customization.faceStyle;
        this.customization = {
            name: String(custom.name || this.customization.name || 'Pilot').trim().slice(0, 16) || 'Pilot',
            characterId: nextArch || 'SPRINTER',
            suitColor: safeHex(custom.suitColor, this.customization.suitColor || '#e2e8f0'),
            visorFinish: VISOR_GRADIENTS[custom.visorFinish] ? custom.visorFinish : (this.customization.visorFinish || 'CYAN_CHROME'),
            faceStyle: nextFace || 'CLASSIC_BOT',
            trimColor: safeHex(custom.trimColor, this.customization.trimColor || '#38bdf8'),
        };
        if (this.nameEl) {
            this.nameEl.textContent = this.customization.name;
        }
        if (this.root) {
            this.root.style.setProperty('--mini-trim', this.customization.trimColor);
        }
        this._renderAvatar(this.currentEmotion);
    }

    _renderAvatar(emotion) {
        if (!this.avatarWrap) return;
        const { suitColor, trimColor, visorFinish, characterId, faceStyle } = this.customization;
        const suitShade = shadeHex(suitColor, 0.70);
        const classAccent = CLASS_ACCENTS[characterId] || '#22d3ee';
        const [v0, v1, v2] = VISOR_GRADIENTS[visorFinish] || VISOR_GRADIENTS.CYAN_CHROME;

        // Exact class gear silhouettes matching PlayerController.js 1-to-1
        let backGear = '';
        let headGear = '';
        let frontGear = '';
        let hipGear = '';

        if (characterId === 'TITAN') {
            backGear = `
                <rect x="16" y="54" width="48" height="20" rx="5" fill="#0d1526" stroke="${classAccent}" stroke-width="1.3"/>
            `;
            headGear = `
                <path d="M35 8 L45 8 L47 19 L33 19 Z" fill="#162032" stroke="#0f172a" stroke-width="1.3"/>
                <rect x="37" y="6.5" width="6" height="4.5" rx="1.2" fill="${classAccent}"/>
            `;
            frontGear = `
                <!-- Heavy layered angular Titan pauldrons -->
                <path d="M5 55 L19 52 L21 67 L7 67 Z" fill="#162032" stroke="#0f172a" stroke-width="1.4"/>
                <path d="M6 55 L19 52.5 L19 56 L6 58 Z" fill="${classAccent}"/>
                <path d="M75 55 L61 52 L59 67 L73 67 Z" fill="#162032" stroke="#0f172a" stroke-width="1.4"/>
                <path d="M74 55 L61 52.5 L61 56 L74 58 Z" fill="${classAccent}"/>
                <!-- Reinforced chest shield plate -->
                <rect x="27" y="57.5" width="26" height="5" rx="1.5" fill="#0f172a" stroke="${classAccent}" stroke-width="1"/>
            `;
            hipGear = `
                <rect x="14" y="75" width="6" height="9.5" rx="2" fill="#162032" stroke="#0f172a" stroke-width="1"/>
                <circle cx="17" cy="79.5" r="2" fill="${classAccent}"/>
                <rect x="60" y="75" width="6" height="9.5" rx="2" fill="#162032" stroke="#0f172a" stroke-width="1"/>
                <circle cx="63" cy="79.5" r="2" fill="${classAccent}"/>
            `;
        } else if (characterId === 'ACROBAT') {
            backGear = `
                <!-- Articulated split violet wing-vanes -->
                <polygon points="21,55 3,42 7,52 21,60" fill="#162032" stroke="#0f172a" stroke-width="1.2"/>
                <line x1="20" y1="55" x2="4" y2="43.5" stroke="${classAccent}" stroke-width="2.1" stroke-linecap="round"/>
                <polygon points="21,61 7,59 9,67 21,66" fill="#162032" stroke="#0f172a" stroke-width="1.1"/>
                <line x1="20" y1="62" x2="8" y2="61" stroke="${classAccent}" stroke-width="1.7" stroke-linecap="round"/>

                <polygon points="59,55 77,42 73,52 59,60" fill="#162032" stroke="#0f172a" stroke-width="1.2"/>
                <line x1="60" y1="55" x2="76" y2="43.5" stroke="${classAccent}" stroke-width="2.1" stroke-linecap="round"/>
                <polygon points="59,61 73,59 71,67 59,66" fill="#162032" stroke="#0f172a" stroke-width="1.1"/>
                <line x1="60" y1="62" x2="72" y2="61" stroke="${classAccent}" stroke-width="1.7" stroke-linecap="round"/>
            `;
            headGear = `
                <polygon points="31,15 27,8 34,13" fill="${classAccent}" stroke="#0f172a" stroke-width="0.9"/>
                <polygon points="49,15 53,8 46,13" fill="${classAccent}" stroke="#0f172a" stroke-width="0.9"/>
            `;
            hipGear = `
                <path d="M19 75 Q11 80 18 85" fill="none" stroke="${classAccent}" stroke-width="1.8" stroke-linecap="round"/>
                <path d="M61 75 Q69 80 62 85" fill="none" stroke="${classAccent}" stroke-width="1.8" stroke-linecap="round"/>
            `;
        } else {
            // SPRINTER: swept twin cyan dorsal aero fins + angled brow crest
            backGear = `
                <polygon points="24,55 13,32 23,36 29,52" fill="#162032" stroke="#0f172a" stroke-width="1.2"/>
                <line x1="14.5" y1="33.5" x2="24" y2="53" stroke="${classAccent}" stroke-width="2.1" stroke-linecap="round"/>
                <polygon points="56,55 67,32 57,36 51,52" fill="#162032" stroke="#0f172a" stroke-width="1.2"/>
                <line x1="65.5" y1="33.5" x2="56" y2="53" stroke="${classAccent}" stroke-width="2.1" stroke-linecap="round"/>
            `;
            headGear = `
                <path d="M25 22.5 L40 19 L55 22.5 L53 26 L40 23 L27 26 Z" fill="${classAccent}" stroke="#0f172a" stroke-width="1.1"/>
            `;
        }

        this.avatarWrap.innerHTML = `
            <svg viewBox="0 0 80 88" class="mini-astro-svg" aria-hidden="true">
                <defs>
                    <linearGradient id="miniVisorGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stop-color="${v0}"/>
                        <stop offset="48%" stop-color="${v1}"/>
                        <stop offset="100%" stop-color="${v2}"/>
                    </linearGradient>
                    <linearGradient id="miniSuitGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="${suitColor}"/>
                        <stop offset="100%" stop-color="${suitShade}"/>
                    </linearGradient>
                </defs>
                <!-- Rear class gear matching 3D astronaut -->
                ${backGear}
                <!-- Dorsal EVA life-support backpack w/ heat-sink louver vents -->
                <rect x="18" y="53" width="44" height="25" rx="6" fill="#0d1526" stroke="${trimColor}" stroke-width="1.15"/>
                <line x1="20" y1="60" x2="24" y2="60" stroke="#334155" stroke-width="1.5"/>
                <line x1="20" y1="65" x2="24" y2="65" stroke="#334155" stroke-width="1.5"/>
                <line x1="56" y1="60" x2="60" y2="60" stroke="#334155" stroke-width="1.5"/>
                <line x1="56" y1="65" x2="60" y2="65" stroke="#334155" stroke-width="1.5"/>
                <!-- Armored V-taper chest cuirass -->
                <path d="M20 57 Q40 53 60 57 L56 79 L24 79 Z" fill="url(#miniSuitGrad)" stroke="#0f172a" stroke-width="1.5"/>
                <!-- Dark upper pectoral yoke & shoulder harness straps -->
                <path d="M22 57 Q40 54 58 57 L57 65 L23 65 Z" fill="#162032" stroke="#0f172a" stroke-width="1.1"/>
                <line x1="29" y1="55.5" x2="32" y2="73" stroke="${trimColor}" stroke-width="2.2" opacity="0.9"/>
                <line x1="51" y1="55.5" x2="48" y2="73" stroke="${trimColor}" stroke-width="2.2" opacity="0.9"/>
                <!-- Abdominal carbon-ribbed armor plates -->
                <rect x="29" y="72.5" width="22" height="3.2" rx="1.2" fill="#0f172a" opacity="0.8"/>
                <!-- Glowing multi-ring chest arc-reactor telemetry core -->
                <circle cx="40" cy="66.5" r="6.4" fill="#0d1526" stroke="${trimColor}" stroke-width="1.4"/>
                <circle cx="40" cy="66.5" r="4.1" fill="${classAccent}" opacity="0.92"/>
                <circle cx="40" cy="66.5" r="1.9" fill="#f0f9ff"/>
                <!-- Utility belt w/ mini energy cells -->
                <rect x="21" y="77" width="38" height="6.5" rx="2.5" fill="#162032" stroke="#0f172a" stroke-width="1.2"/>
                <rect x="35.5" y="78" width="9" height="4.5" rx="1.2" fill="${trimColor}"/>
                <rect x="24" y="78.3" width="3.5" height="4" rx="1" fill="${classAccent}"/>
                <rect x="52.5" y="78.3" width="3.5" height="4" rx="1" fill="${classAccent}"/>
                <!-- Hip gear (Acrobat rings / Titan shield emitters) -->
                ${hipGear}
                <!-- Ribbed Neck Seal Collar w/ locking latches -->
                <rect x="26" y="51" width="28" height="5.8" rx="2.9" fill="${trimColor}" stroke="#0f172a" stroke-width="1.2"/>
                <rect x="29" y="52.2" width="3.2" height="3.4" rx="0.8" fill="#162032"/>
                <rect x="47.8" y="52.2" width="3.2" height="3.4" rx="0.8" fill="#162032"/>
                <!-- Arms w/ contoured pauldrons, elbow joints, forearm gauntlets & wrist HUD -->
                <g class="mini-arm-wave">
                    <circle cx="62" cy="59" r="5.2" fill="url(#miniSuitGrad)" stroke="#0f172a" stroke-width="1.2"/>
                    <rect x="57.8" y="59" width="8.6" height="17" rx="4" fill="url(#miniSuitGrad)" stroke="#0f172a" stroke-width="1.3"/>
                    <rect x="57.2" y="71.5" width="9.8" height="6" rx="2.2" fill="${trimColor}" stroke="#0f172a" stroke-width="1.1"/>
                    <rect x="58.4" y="65" width="2.2" height="4.2" rx="0.8" fill="${classAccent}"/>
                </g>
                <circle cx="18" cy="59" r="5.2" fill="url(#miniSuitGrad)" stroke="#0f172a" stroke-width="1.2"/>
                <rect x="13.6" y="59" width="8.6" height="17" rx="4" fill="url(#miniSuitGrad)" stroke="#0f172a" stroke-width="1.3"/>
                <rect x="13" y="71.5" width="9.8" height="6" rx="2.2" fill="${trimColor}" stroke="#0f172a" stroke-width="1.1"/>
                <rect x="14.2" y="64.5" width="3.0" height="4.8" rx="0.9" fill="#38bdf8" stroke="#0f172a" stroke-width="0.6"/>
                <!-- Front class armor (Titan heavy pauldrons & chest shield) -->
                ${frontGear}
                <!-- Multi-piece Sculpted Helmet + Ear Comms + Micro-Antenna + Curved Reflective Visor -->
                <g class="mini-head">
                    <!-- Flexible micro-antenna & glowing beacon tip -->
                    <line x1="61.8" y1="30" x2="65.2" y2="11" stroke="#334155" stroke-width="1.8" stroke-linecap="round"/>
                    <circle cx="65.5" cy="10.2" r="2.6" fill="${classAccent}" stroke="#0f172a" stroke-width="0.8"/>
                    <!-- Outer helmet shell + crown ridge -->
                    <circle cx="40" cy="34.5" r="20.5" fill="url(#miniSuitGrad)" stroke="#0f172a" stroke-width="1.8"/>
                    <rect x="37" y="13.5" width="6" height="8" rx="2" fill="#162032" stroke="#0f172a" stroke-width="1"/>
                    <!-- Side ear comms pods -->
                    <rect x="15" y="29" width="5.8" height="12" rx="2.5" fill="#162032" stroke="#0f172a" stroke-width="1.2"/>
                    <rect x="16.2" y="31.8" width="3.2" height="6.4" rx="1.4" fill="${trimColor}"/>
                    <rect x="59.2" y="29" width="5.8" height="12" rx="2.5" fill="#162032" stroke="#0f172a" stroke-width="1.2"/>
                    <rect x="60.6" y="31.8" width="3.2" height="6.4" rx="1.4" fill="${trimColor}"/>
                    <!-- Lower chin guard w/ micro-breather vents -->
                    <path d="M27 46 L53 46 L50 53.5 Q40 56 30 53.5 Z" fill="#162032" stroke="#0f172a" stroke-width="1.2"/>
                    <line x1="36" y1="50.5" x2="36" y2="52.6" stroke="${classAccent}" stroke-width="1.3" stroke-linecap="round"/>
                    <line x1="40" y1="50.5" x2="40" y2="52.6" stroke="${classAccent}" stroke-width="1.3" stroke-linecap="round"/>
                    <line x1="44" y1="50.5" x2="44" y2="52.6" stroke="${classAccent}" stroke-width="1.3" stroke-linecap="round"/>
                    <!-- Recessed visor bezel + curved glossy tinted visor -->
                    <rect x="21" y="23.5" width="38" height="24.5" rx="12" fill="#0d1526" stroke="#0f172a" stroke-width="1.2"/>
                    <rect x="22.8" y="25.2" width="34.4" height="21.2" rx="10.5" fill="url(#miniVisorGrad)" stroke="#0f172a" stroke-width="1.4"/>
                    <path d="M27 29.2 Q38 26.8 50.5 29.8" stroke="#ffffff" stroke-width="1.8" opacity="0.48" fill="none" stroke-linecap="round"/>
                    <!-- Class helmet crest (Sprinter brow / Acrobat micro-fins / Titan mohawk) -->
                    ${headGear}
                    ${buildFaceMarkup(emotion, faceStyle)}
                </g>
                ${buildFxGlyph(emotion)}
            </svg>
        `;
    }

    show(text, tone = 'SARCASTIC', duration = 6.0) {
        if (!this.root || !text) return;
        const emotion = normalizeEmotion(tone);
        this.currentEmotion = emotion;
        this._renderAvatar(emotion);

        this.root.className = `voice-caption mini-char-bubble tone-${emotion} emotion-${emotion}`;
        if (this.nameEl) this.nameEl.textContent = this.customization.name;
        if (this.emotionBadgeEl) {
            this.emotionBadgeEl.textContent = emotion.toUpperCase().replace('_', ' ');
        }
        if (this.textEl) this.textEl.textContent = text;
        this.root.style.setProperty('--mini-trim', this.customization.trimColor);
        this.root.classList.remove('hidden');

        // Re-trigger pop-in animation cleanly on preempted messages
        this.root.classList.remove('pop-in');
        void this.root.offsetWidth;
        this.root.classList.add('pop-in');

        this.hideTimer = Math.max(5.5, duration);
    }

    hide() {
        this.hideTimer = 0;
        if (this.root) this.root.classList.add('hidden');
    }

    update(dt) {
        if (this.hideTimer > 0) {
            this.hideTimer -= dt;
            if (this.hideTimer <= 0) {
                this.hide();
            }
        }
    }
}
