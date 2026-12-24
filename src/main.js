import { GameManager } from './core/GameManager.js';

function bootGame() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) {
        console.error('Missing #game-canvas element');
        return;
    }
    try {
        window.__gravityShiftGame = new GameManager(canvas);
    } catch (err) {
        console.error('Failed to initialize GRAVITY SHIFT:', err);
        const sub = document.querySelector('#screen-main-menu .subtitle');
        if (sub) {
            sub.textContent = `Initialization error: ${err?.message || err}`;
            sub.style.color = '#f87171';
        }
    }
}

if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', bootGame);
} else {
    bootGame();
}
