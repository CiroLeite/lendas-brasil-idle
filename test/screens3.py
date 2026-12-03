import sys, time
from playwright.sync_api import sync_playwright
out = sys.argv[1]; errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8787/'); pg.wait_for_selector('.login')
    pg.click('text=Ainda não tem conta? Criar agora')
    pg.fill('input[name=username]', 'Teste_Poder'); pg.fill('input[name=password]', 'senhaforte1')
    pg.click('button[type=submit]'); pg.wait_for_selector('.topbar')
    pg.request.get('http://localhost:8787/__dev/boost'); pg.reload(); pg.wait_for_selector('.topbar')
    pg.screenshot(path=f'{out}/1-base.png')
    pg.click('nav.tabs >> text=Lutar')
    pg.click('.stage.next', force=True); pg.wait_for_selector('.enemy-list'); time.sleep(0.5)
    pg.screenshot(path=f'{out}/2-campanha.png', full_page=True)
    pg.click('.seg >> text=Masmorras'); time.sleep(1)
    pg.screenshot(path=f'{out}/3-masmorras.png')
    pg.click('nav.tabs >> text=Heróis')
    pg.screenshot(path=f'{out}/4-herois.png')
    b.close()
print('ERRORS:', errors)
