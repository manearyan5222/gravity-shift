"""
Captures live screenshots of GRAVITY SHIFT across key game views/modes and
composites them into clean labeled side-by-side comparison PNGs in the artifact directory.
"""
import io
import urllib.parse
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8080'
ART_DIR = Path(r'C:\Users\91809\.gemini\antigravity\brain\dc6c5a46-4ff4-4d90-b511-ca48fc7ef1a5')


def load_font(size=22):
    for fp in (r'C:\Windows\Fonts\segoeuib.ttf', r'C:\Windows\Fonts\arialbd.ttf', r'C:\Windows\Fonts\arial.ttf'):
        if Path(fp).exists():
            return ImageFont.truetype(fp, size)
    return ImageFont.load_default()


def shot_pil(page):
    raw = page.screenshot(type='png')
    return Image.open(io.BytesIO(raw)).convert('RGB')


def make_grid(panels, cols, out_path, panel_w=640, panel_h=380):
    rows = (len(panels) + cols - 1) // cols
    header_h = 36
    pad = 12
    canvas_w = cols * panel_w + (cols + 1) * pad
    canvas_h = rows * (panel_h + header_h) + (rows + 1) * pad
    canvas = Image.new('RGB', (canvas_w, canvas_h), (6, 12, 26))
    draw = ImageDraw.Draw(canvas)
    font = load_font(19)

    for idx, (label, im) in enumerate(panels):
        r = idx // cols
        c = idx % cols
        x = pad + c * (panel_w + pad)
        y = pad + r * (panel_h + header_h + pad)
        # Fit image keeping aspect ratio inside dark frame
        fit = im.copy()
        fit.thumbnail((panel_w, panel_h), Image.Resampling.LANCZOS)
        # Header bar
        draw.rounded_rectangle([x, y, x + panel_w, y + header_h - 4], radius=6, fill=(14, 28, 52), outline=(56, 189, 248), width=1)
        draw.text((x + 12, y + 6), label, fill=(224, 242, 254), font=font)
        # Border + centered image
        frame_y = y + header_h
        draw.rectangle([x, frame_y, x + panel_w, frame_y + panel_h], fill=(3, 7, 18), outline=(30, 58, 95), width=2)
        ox = x + (panel_w - fit.width) // 2
        oy = frame_y + (panel_h - fit.height) // 2
        canvas.paste(fit, (ox, oy))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format='PNG', optimize=True)
    print(f'Saved {out_path.name} ({canvas.size[0]}x{canvas.size[1]})', flush=True)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='msedge', headless=True)
        ctx = browser.new_context(viewport={'width': 1280, 'height': 760})
        ctx.add_init_script("localStorage.setItem('gs_quality', 'MEDIUM');")
        page = ctx.new_page()
        page.goto(f'{BASE}/index.html', wait_until='domcontentloaded')
        page.wait_for_function('() => Boolean(window.__gravityShiftGame)', timeout=40000)
        page.wait_for_timeout(450)

        # 1. Menu & Phone Pair (later) -> First capture 3 Explorer Archetypes side by side
        page.click('#btn-customize')
        page.wait_for_selector('#screen-customize', state='visible')
        arch_panels = []
        for cid, label in [
            ('SPRINTER', 'SPRINTER (+10% Speed • Aero Fins)'),
            ('ACROBAT', 'ACROBAT (+10% Jump/Air • Glider Wings)'),
            ('TITAN', 'TITAN (Hazard Guard • Armor Crest)'),
        ]:
            page.click(f'#custom-archetype-grid .archetype-card[data-archetype="{cid}"]')
            page.wait_for_timeout(350)
            arch_panels.append((label, shot_pil(page)))
        make_grid(arch_panels, cols=3, out_path=ART_DIR / 'sbs_archetypes.png', panel_w=480, panel_h=340)
        page.click('#btn-customize-back')

        # 2. Level 1: 3rd-Person vs Raised 1st-Person View
        page.evaluate('() => window.__gravityShiftGame.startLevel(0)')
        page.wait_for_function('() => window.__gravityShiftGame.player.isGrounded === true', timeout=12000)
        page.wait_for_timeout(350)
        page.evaluate("() => window.__gravityShiftGame.setCameraViewMode('THIRD_PERSON', false)")
        page.wait_for_timeout(350)
        im_3p = shot_pil(page)
        page.evaluate("() => window.__gravityShiftGame.setCameraViewMode('FIRST_PERSON', false)")
        page.wait_for_function("() => window.__gravityShiftGame.cameraController.smoothedPivot.y >= window.__gravityShiftGame.player.position.y + 1.68", timeout=5000)
        page.wait_for_timeout(350)
        im_1p = shot_pil(page)
        make_grid([
            ('3RD-PERSON VIEW (Level 1 Start + HUD 1-6)', im_3p),
            ('RAISED 1ST-PERSON VIEW (Eye Height 1.78m)', im_1p),
        ], cols=2, out_path=ART_DIR / 'sbs_camera_views.png', panel_w=640, panel_h=380)

        # 3. Level 1 Joined Gravity Shift Canopy: DOWN vs UP
        page.evaluate("""() => {
            const g = window.__gravityShiftGame;
            g.setCameraViewMode('THIRD_PERSON', false);
            g.player.position.set(5.5, 6.9, -41.0);
            g.player.velocity.set(0, 0, 0);
            g.triggerManualGravity('DOWN');
            g.cameraController.reset(g.player, true);
        }""")
        page.wait_for_timeout(450)
        im_down = shot_pil(page)
        page.evaluate("""() => {
            const g = window.__gravityShiftGame;
            g.deaths = 0;
            g.state = 'PLAYING';
            g.player.spawn(g.player.position.clone().set(3.2, 12.92, -45.5), 'UP', null);
            g.cameraController.reset(g.player, true);
        }""")
        page.wait_for_timeout(450)
        im_up = shot_pil(page)
        make_grid([
            ('LEVEL 1 GRAVITY: DOWN (Floor + Vertical Pillar)', im_down),
            ('LEVEL 1 GRAVITY: UP (Joined Overhead Canopy + Aero Orb)', im_up),
        ], cols=2, out_path=ART_DIR / 'sbs_gravity_shift.png', panel_w=640, panel_h=380)

        # 4. Modes side by side: Puzzle 4 (3s morph) + Infinity Run + Quiz Academy + Phone Controller
        page.evaluate('() => window.__gravityShiftGame.startPuzzle(3)')
        page.wait_for_function('() => window.__gravityShiftGame.levelManager.puzzleIndex === 3 && window.__gravityShiftGame.player.isGrounded === true', timeout=25000)
        page.wait_for_timeout(400)
        im_puz = shot_pil(page)

        page.evaluate('() => window.__gravityShiftGame.startInfinity()')
        page.wait_for_function('() => window.__gravityShiftGame.levelManager.isEndless === true && window.__gravityShiftGame.player.isGrounded === true', timeout=25000)
        page.wait_for_timeout(400)
        im_inf = shot_pil(page)

        page.evaluate('() => window.__gravityShiftGame.returnToMainMenu()')
        page.click('#btn-quiz')
        page.wait_for_selector('#quiz-tier-grid .quiz-tier-card', state='visible', timeout=8000)
        page.locator('#quiz-tier-grid .quiz-tier-card').first.click()
        page.wait_for_selector('#quiz-options-list .quiz-option-btn', state='visible', timeout=5000)
        page.locator('#quiz-options-list .quiz-option-btn').nth(0).click()
        page.wait_for_selector('#quiz-feedback-box.ok', state='visible')
        im_quiz = shot_pil(page)

        page.click('#btn-quiz-back')
        page.click('#btn-phone-controller')
        page.wait_for_function("() => document.getElementById('phone-pair-url')?.textContent.includes('?code=')", timeout=20000)
        ctrl_url = page.locator('#phone-pair-url').text_content().strip()
        parsed = urllib.parse.urlparse(ctrl_url)
        local_url = f'{BASE}{parsed.path}?{parsed.query}'
        im_pc_qr = shot_pil(page)

        phone_ctx = browser.new_context(viewport={'width': 460, 'height': 840}, has_touch=True)
        ph = phone_ctx.new_page()
        ph.goto(local_url, wait_until='domcontentloaded')
        ph.wait_for_function("() => document.getElementById('ctrl-status-pill')?.classList.contains('connected')", timeout=10000)
        ph.wait_for_timeout(300)
        im_phone = shot_pil(ph)
        phone_ctx.close()

        make_grid([
            ('GRAVITY SHIFT 3s PUZZLE (Chrono Tesseract)', im_puz),
            ('INFINITY RUN (1-Life Endless + Power-Ups)', im_inf),
            ('QUIZ ACADEMY (Explanation Feedback)', im_quiz),
            ('PC PAIRING QR MODAL (Zero Secrets)', im_pc_qr),
        ], cols=2, out_path=ART_DIR / 'sbs_modes.png', panel_w=640, panel_h=380)

        make_grid([
            ('PC SCREEN: QR & Manual Code Pairing', im_pc_qr),
            ('PHONE SCREEN: /controller (6-Axis + No RUN Btn)', im_phone),
        ], cols=2, out_path=ART_DIR / 'sbs_pc_vs_phone.png', panel_w=600, panel_h=480)

        browser.close()


if __name__ == '__main__':
    main()
