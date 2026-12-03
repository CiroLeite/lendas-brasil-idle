import sys, time
from playwright.sync_api import sync_playwright
out = sys.argv[1]; errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8787/'); pg.wait_for_selector('.login')
    pg.click('text=Ainda não tem conta? Criar agora')
    pg.fill('input[name=username]', 'Adm_Teste'); pg.fill('input[name=password]', 'senhaforte1')
    pg.click('button[type=submit]'); pg.wait_for_selector('.topbar')
    pg.request.get('http://localhost:8787/__dev/admin'); pg.reload(); pg.wait_for_selector('.topbar')
    pg.click('text=Painel ADM'); time.sleep(0.6)
    pg.fill('input[name=patacas]', '5000'); pg.click('text=Adicionar'); time.sleep(0.6)
    pg.click('text=Aplicar'); time.sleep(0.8)
    pg.screenshot(path=f'{out}/adm.png', full_page=True)
    b.close()
print('ERRORS:', errors)
