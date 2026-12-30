/**
 * Interactive Mini-Character Speech Bubble Companion.
 *
 * Renders a customized mini SVG version of the player's selected astronaut
 * (archetype, suit color, trim color, visor finish, explorer name) on the side
 * of the screen with a speech bubble tail, talking waveform, floating emotion
 * glyphs, and CSS keyframe body motions matching all dialogue tones.
 *
 * All dynamic strings and colors are strictly sanitized (no raw HTML injection).
 */

const VISOR_GRADIENTS = {
    CYAN_CHROME: ['#ecfeff', '#22d3ee', '#0e7490'],
    GOLD_MIRROR: ['#fef9c3', '#facc15', '#a16207'],
    EMERALD_HUD: ['#d1fae5', '#34d399', '#047857'],
    OBSIDIAN_STEALTH: ['#475569', '#0f172a', '#020617'],
    AMETHYST_PRISM: ['#f3e8ff', '#c084fc', '#6b21a8'],
};

const VALID_ARCHETYPES = new Set(['SPRINTER', 'ACROBAT', 'TITAN']);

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

function buildFaceMarkup(emotion) {
    const glow = '#ffffff';
    switch (emotion) {
        case 'shouting':
            return `
                <path d="M23 30 L31 33 M49 30 L41 33" stroke="${glow}" stroke-width="2.6" stroke-linecap="round"/>
                <circle cx="27" cy="36" r="2.2" fill="${glow}"/>
                <circle cx="45" cy="36" r="2.2" fill="${glow}"/>
                <ellipse class="mini-talk-mouth" cx="36" cy="43.5" rx="6.2" ry="3.6" fill="#0f172a" stroke="${glow}" stroke-width="1.6"/>
            `;
        case 'angry':
            return `
                <path d="M22 31 L31 34.5 M50 31 L41 34.5" stroke="${glow}" stroke-width="2.6" stroke-linecap="round"/>
                <circle cx="27.5" cy="37" r="2" fill="#fee2e2"/>
                <circle cx="44.5" cy="37" r="2" fill="#fee2e2"/>
                <path class="mini-talk-mouth" d="M29 44 Q36 40.5 43 44" stroke="#fee2e2" stroke-width="2.2" fill="none" stroke-linecap="round"/>
            `;
        case 'frustrated':
            return `
                <path d="M23 33 L29 36 L23 39" stroke="${glow}" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M49 33 L43 36 L49 39" stroke="${glow}" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
                <path class="mini-talk-mouth" d="M30 43.5 L34 42 L38 44 L42 42.5" stroke="${glow}" stroke-width="2" fill="none" stroke-linecap="round"/>
            `;
        case 'excited':
        case 'impressed':
            return `
                <path d="M23 37 Q27.5 31 32 37" stroke="${glow}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
                <path d="M40 37 Q44.5 31 49 37" stroke="${glow}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
                <path class="mini-talk-mouth" d="M29 42 Q36 47.5 43 42" stroke="${glow}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
            `;
        case 'laughing':
            return `
                <path d="M22.5 35 L30.5 37 L22.5 39" stroke="${glow}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M49.5 35 L41.5 37 L49.5 39" stroke="${glow}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
                <path class="mini-talk-mouth" d="M29 41.5 Q36 48.5 43 41.5 Z" fill="${glow}" opacity="0.92"/>
            `;
        case 'disappointed':
            return `
                <path d="M23 36.5 Q27.5 38.8 31.5 36.5" stroke="${glow}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
                <path d="M40.5 36.5 Q44.5 38.8 49 36.5" stroke="${glow}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
                <path class="mini-talk-mouth" d="M31 44.5 Q36 41.5 41 44.5" stroke="${glow}" stroke-width="2" fill="none" stroke-linecap="round"/>
            `;
        case 'exhausted':
            return `
                <line x1="23" y1="36.5" x2="31" y2="37.5" stroke="${glow}" stroke-width="2.3" stroke-linecap="round"/>
                <line x1="41" y1="37.5" x2="49" y2="36.5" stroke="${glow}" stroke-width="2.3" stroke-linecap="round"/>
                <ellipse class="mini-talk-mouth" cx="36" cy="43.5" rx="3.4" ry="2" fill="none" stroke="${glow}" stroke-width="1.8"/>
            `;
        case 'surprised':
            return `
                <circle cx="27" cy="35.5" r="3.4" fill="none" stroke="${glow}" stroke-width="2.2"/>
                <circle cx="27" cy="35.5" r="1.2" fill="${glow}"/>
                <circle cx="45" cy="35.5" r="3.4" fill="none" stroke="${glow}" stroke-width="2.2"/>
                <circle cx="45" cy="35.5" r="1.2" fill="${glow}"/>
                <circle class="mini-talk-mouth" cx="36" cy="43.5" r="3.1" fill="#0f172a" stroke="${glow}" stroke-width="1.8"/>
            `;
        case 'confused':
            return `
                <circle cx="27" cy="36" r="3.1" fill="none" stroke="${glow}" stroke-width="2.1"/>
                <circle cx="27.6" cy="36" r="1.1" fill="${glow}"/>
                <circle cx="45" cy="36.5" r="1.9" fill="${glow}"/>
                <path class="mini-talk-mouth" d="M31 43.5 Q34 41.5 36.5 43.5 Q39 45 41.5 43" stroke="${glow}" stroke-width="1.9" fill="none" stroke-linecap="round"/>
            `;
        case 'curious':
            return `
                <path d="M23 32 Q27 30 31 32" stroke="${glow}" stroke-width="2" fill="none" stroke-linecap="round"/>
                <circle cx="27.5" cy="36.5" r="2.3" fill="${glow}"/>
                <circle cx="44.5" cy="36.5" r="2.3" fill="${glow}"/>
                <path class="mini-talk-mouth" d="M32 43 Q36 44.5 40 42.5" stroke="${glow}" stroke-width="1.9" fill="none" stroke-linecap="round"/>
            `;
        case 'whispering':
        case 'direct':
            return `
                <rect x="23" y="34.5" width="8.5" height="3.2" rx="1.6" fill="${glow}"/>
                <rect x="40.5" y="34.5" width="8.5" height="3.2" rx="1.6" fill="${glow}"/>
                <line class="mini-talk-mouth" x1="32.5" y1="43" x2="39.5" y2="43" stroke="${glow}" stroke-width="2" stroke-linecap="round"/>
            `;
        case 'bored':
            return `
                <line x1="23.5" y1="36.5" x2="31" y2="36.5" stroke="${glow}" stroke-width="2.2" stroke-linecap="round"/>
                <line x1="41" y1="36.5" x2="48.5" y2="36.5" stroke="${glow}" stroke-width="2.2" stroke-linecap="round"/>
                <line class="mini-talk-mouth" x1="33" y1="43.5" x2="39" y2="43.5" stroke="${glow}" stroke-width="1.9" stroke-linecap="round"/>
            `;
        default: // sarcastic
            return `
                <line x1="22.5" y1="34" x2="31.5" y2="34.8" stroke="${glow}" stroke-width="2.2" stroke-linecap="round"/>
                <circle cx="28.2" cy="37" r="1.8" fill="${glow}"/>
                <line x1="40.5" y1="34.8" x2="49.5" y2="33.5" stroke="${glow}" stroke-width="2.2" stroke-linecap="round"/>
                <circle cx="45.6" cy="36.8" r="1.8" fill="${glow}"/>
                <path class="mini-talk-mouth" d="M31 43.2 Q37 44.8 42.5 41.8" stroke="${glow}" stroke-width="2" fill="none" stroke-linecap="round"/>
            `;
    }
}

function buildFxGlyph(emotion) {
    switch (emotion) {
        case 'shouting':
        case 'surprised':
            return '<text x="58" y="18" class="mini-fx-glyph" fill="#f87171" font-size="16" font-weight="900">!</text>';
        case 'angry':
            return '<path class="mini-fx-glyph" d="M55 12 l4 4 m0 -4 l-4 4 M57 10 v8" stroke="#f87171" stroke-width="2.2" stroke-linecap="round"/>';
        case 'frustrated':
            return '<circle class="mini-fx-glyph" cx="59" cy="18" r="3" fill="#fca5a5" opacity="0.9"/><circle class="mini-fx-glyph" cx="64" cy="12" r="2.2" fill="#fee2e2" opacity="0.75"/>';
        case 'excited':
        case 'impressed':
            return '<path class="mini-fx-glyph" d="M59 10 l1.8 4.2 l4.2 1.8 l-4.2 1.8 l-1.8 4.2 l-1.8 -4.2 l-4.2 -1.8 l4.2 -1.8 Z" fill="#fde047"/>';
        case 'laughing':
            return '<text x="54" y="17" class="mini-fx-glyph" fill="#fde047" font-size="10" font-weight="900">HA!</text>';
        case 'disappointed':
        case 'exhausted':
            return '<path class="mini-fx-glyph" d="M58 17 C55 22 55 25 58 25 C61 25 61 22 58 17 Z" fill="#7dd3fc"/>';
        case 'confused':
        case 'curious':
            return '<text x="56" y="19" class="mini-fx-glyph" fill="#7dd3fc" font-size="15" font-weight="900">?</text>';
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
        this.customization = {
            name: String(custom.name || this.customization.name || 'Pilot').trim().slice(0, 16) || 'Pilot',
            characterId: nextArch || 'SPRINTER',
            suitColor: safeHex(custom.suitColor, this.customization.suitColor || '#e2e8f0'),
            visorFinish: VISOR_GRADIENTS[custom.visorFinish] ? custom.visorFinish : (this.customization.visorFinish || 'CYAN_CHROME'),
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
        const { suitColor, trimColor, visorFinish, characterId } = this.customization;
        const suitShade = shadeHex(suitColor, 0.72);
        const [v0, v1, v2] = VISOR_GRADIENTS[visorFinish] || VISOR_GRADIENTS.CYAN_CHROME;

        let archExtra = '';
        if (characterId === 'TITAN') {
            archExtra = `
                <rect x="11" y="54" width="11" height="12" rx="4" fill="${trimColor}" stroke="#0f172a" stroke-width="1.4"/>
                <rect x="50" y="54" width="11" height="12" rx="4" fill="${trimColor}" stroke="#0f172a" stroke-width="1.4"/>
                <path d="M28 11 L36 7 L44 11 L41 16 L31 16 Z" fill="${trimColor}" stroke="#0f172a" stroke-width="1.2"/>
            `;
        } else if (characterId === 'ACROBAT') {
            archExtra = `
                <line x1="22" y1="18" x2="17" y2="9" stroke="${trimColor}" stroke-width="2.6" stroke-linecap="round"/>
                <circle cx="16.5" cy="8" r="2.6" fill="${v1}"/>
                <line x1="50" y1="18" x2="55" y2="9" stroke="${trimColor}" stroke-width="2.6" stroke-linecap="round"/>
                <circle cx="55.5" cy="8" r="2.6" fill="${v1}"/>
            `;
        } else {
            // SPRINTER sleek dorsal aero fin
            archExtra = `
                <path d="M36 5 L42 15 L30 15 Z" fill="${trimColor}" stroke="#0f172a" stroke-width="1.2"/>
                <line x1="14" y1="29" x2="9" y2="29" stroke="${trimColor}" stroke-width="2.4" stroke-linecap="round"/>
            `;
        }

        this.avatarWrap.innerHTML = `
            <svg viewBox="0 0 72 80" class="mini-astro-svg" aria-hidden="true">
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
                <!-- Jetpack behind shoulders -->
                <rect x="13" y="54" width="46" height="19" rx="7" fill="#1e293b" stroke="${trimColor}" stroke-width="1.4"/>
                <!-- Shoulders & suit torso -->
                <rect x="18" y="55" width="36" height="23" rx="10" fill="url(#miniSuitGrad)" stroke="#0f172a" stroke-width="1.6"/>
                <rect x="27" y="61" width="18" height="10" rx="3" fill="${trimColor}"/>
                <rect x="31" y="63.5" width="10" height="5" rx="1.5" fill="#0f172a" opacity="0.65"/>
                ${archExtra}
                <!-- Arms (right arm gently waves) -->
                <g class="mini-arm-wave">
                    <rect x="52" y="56" width="9" height="17" rx="4.5" fill="url(#miniSuitGrad)" stroke="#0f172a" stroke-width="1.4"/>
                    <circle cx="56.5" cy="73" r="3.4" fill="${trimColor}"/>
                </g>
                <rect x="11" y="57" width="9" height="16" rx="4.5" fill="url(#miniSuitGrad)" stroke="#0f172a" stroke-width="1.4"/>
                <circle cx="15.5" cy="72.5" r="3.2" fill="${trimColor}"/>
                <!-- Helmet head -->
                <g class="mini-head">
                    <rect x="13" y="15" width="46" height="40" rx="18" fill="url(#miniSuitGrad)" stroke="#0f172a" stroke-width="1.8"/>
                    <!-- Trim ear pods -->
                    <rect x="9.5" y="30" width="5" height="12" rx="2.5" fill="${trimColor}"/>
                    <rect x="57.5" y="30" width="5" height="12" rx="2.5" fill="${trimColor}"/>
                    <!-- Reflective visor -->
                    <rect x="19" y="25" width="34" height="23" rx="10" fill="url(#miniVisorGrad)" stroke="#0f172a" stroke-width="1.6"/>
                    <path d="M23 29 Q33 26.5 47 29.5" stroke="#ffffff" stroke-width="1.8" opacity="0.45" fill="none" stroke-linecap="round"/>
                    ${buildFaceMarkup(emotion)}
                </g>
                ${buildFxGlyph(emotion)}
            </svg>
        `;
    }

    show(text, tone = 'SARCASTIC', duration = 3.0) {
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

        // Re-trigger pop-in animation cleanly
        this.root.classList.remove('pop-in');
        void this.root.offsetWidth;
        this.root.classList.add('pop-in');

        this.hideTimer = Math.max(2.0, duration);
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
