import sys, time
from playwright.sync_api import sync_playwright
out = sys.argv[1]; errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8787/'); pg.wait_for_selector('.login')
    pg.click('text=Ainda não tem conta? Criar agora')
    pg.fill('input[name=username]', 'Cena_' + str(int(time.time()) % 100000)); pg.fill('input[name=password]', 'umaSenhaBoa9')
    pg.click('button[type=submit]'); pg.wait_for_selector('.topbar')
    pg.request.get('http://localhost:8787/__dev/late'); pg.reload(); pg.wait_for_selector('.topbar')
    pg.click('nav.tabs >> text=Mochila'); time.sleep(0.4)
    pg.screenshot(path=f'{out}/1-mochila.png')
    pg.click('nav.tabs >> text=Lutar'); time.sleep(0.6)
    pg.locator('button.stage.next').click(force=True); time.sleep(0.8)
    pg.click('button.btn.red.grow >> text=Lutar'); pg.wait_for_selector('.battle')
    for i in range(6):
        time.sleep(0.45); pg.screenshot(path=f'{out}/2-luta-{i}.png')
    b.close()
    # galeria dos cenários
    b = p.chromium.launch(); g = b.new_page(viewport={'width': 1300, 'height': 560})
    cells = ''.join(f'<div class="battle sc-{r} {m}" style="position:relative;inset:auto;width:250px;height:260px;display:inline-flex;margin:2px"><div class="arena"><div class="caption">{r} · {m}</div></div></div>'
                    for m in ['day', 'night', 'dark'] for r in ['sertao', 'cerrado', 'rios', 'metropole', 'pampa'])
    g.set_content(f'<html><head><base href="http://localhost:8787/"><link rel="stylesheet" href="style.css"></head><body style="background:#000;width:1300px">{cells}</body></html>')
    time.sleep(1); g.screenshot(path=f'{out}/3-cenarios.png', full_page=True)
    b.close()
print('ERRORS:', errors)
