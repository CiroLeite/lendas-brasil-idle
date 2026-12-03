import sys, time
from playwright.sync_api import sync_playwright
errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8787/'); pg.wait_for_selector('.login')
    pg.click('text=Ainda não tem conta? Criar agora')
    pg.fill('input[name=username]', 'Vel_Teste2'); pg.fill('input[name=password]', 'senhaforte1')
    pg.click('button[type=submit]'); pg.wait_for_selector('.topbar')
    def battle():
        pg.click('nav.tabs >> text=Lutar'); pg.click('.stage.next', force=True); pg.wait_for_selector('.enemy-list')
        pg.click('button.btn.red:has-text("Lutar")'); pg.wait_for_selector('.battle')
    battle()
    btn = pg.locator('.battle .controls button').first
    seen = [btn.text_content()]
    btn.click(); seen.append(btn.text_content()); btn.click(); seen.append(btn.text_content())
    print('ciclo:', seen)
    pg.click('text=Pular'); pg.wait_for_selector('.battle .result'); pg.click('text=Continuar')
    time.sleep(3); pg.reload(); pg.wait_for_selector('.topbar'); battle()
    print('depois de recarregar:', pg.locator('.battle .controls button').first.text_content())
    b.close()
print('ERRORS:', errors)
