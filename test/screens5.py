import sys, time
from playwright.sync_api import sync_playwright
out = sys.argv[1]; errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8787/'); pg.wait_for_selector('.login')
    pg.click('text=Ainda não tem conta? Criar agora')
    pg.fill('input[name=username]', 'Vel_Teste'); pg.fill('input[name=password]', 'senhaforte1')
    pg.click('button[type=submit]'); pg.wait_for_selector('.topbar')
    pg.click('nav.tabs >> text=Lutar'); pg.click('.stage.next', force=True); pg.wait_for_selector('.enemy-list')
    pg.click('button.btn.red:has-text("Lutar")'); pg.wait_for_selector('.battle')
    pg.click('.speed >> text=3×'); time.sleep(0.5)
    pg.screenshot(path=f'{out}/v1.png')
    pg.click('text=Pular'); pg.wait_for_selector('.battle .result'); pg.click('text=Continuar')
    time.sleep(3); pg.reload(); pg.wait_for_selector('.topbar')
    pg.click('nav.tabs >> text=Lutar'); pg.click('.stage.next', force=True); pg.wait_for_selector('.enemy-list')
    pg.click('button.btn.red:has-text("Lutar")'); pg.wait_for_selector('.battle')
    on = pg.eval_on_selector('.speed.on', 'e => e.textContent')
    print('selecionado após recarregar:', on)
    b.close()
print('ERRORS:', errors)
