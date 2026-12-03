import sys, time, hmac, hashlib, struct, base64
from playwright.sync_api import sync_playwright
out = sys.argv[1]; errors = []
def totp(secret):
    key = base64.b32decode(secret + '=' * (-len(secret) % 8))
    mac = hmac.new(key, struct.pack('>Q', int(time.time() // 30)), hashlib.sha1).digest()
    o = mac[-1] & 15
    return '%06d' % ((struct.unpack('>I', mac[o:o+4])[0] & 0x7fffffff) % 1000000)
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' and '401' not in m.text else None)
    pg.goto('http://localhost:8787/'); pg.wait_for_selector('.login')
    pg.click('text=Ainda não tem conta? Criar agora')
    pg.fill('input[name=username]', 'Mfa_Teste'); pg.fill('input[name=password]', '12345678')
    pg.click('button[type=submit]'); time.sleep(0.6)
    pg.screenshot(path=f'{out}/0-senha-fraca.png')
    pg.fill('input[name=password]', 'umaSenhaBoa9'); pg.click('button[type=submit]'); pg.wait_for_selector('.topbar')
    pg.request.get('http://localhost:8787/__dev/admin'); pg.reload(); pg.wait_for_selector('.topbar')
    pg.click('text=Painel ADM'); pg.wait_for_selector('text=Gerar minha chave')
    pg.screenshot(path=f'{out}/1-mfa-intro.png')
    pg.click('text=Gerar minha chave'); pg.wait_for_selector('.qr svg')
    pg.screenshot(path=f'{out}/2-mfa-qr.png', full_page=True)
    import cv2
    img = cv2.imread(f'{out}/2-mfa-qr.png')
    val = cv2.QRCodeDetector().detectAndDecode(img)[0]
    print('QR lido do print:', val)
    import urllib.parse
    secret = urllib.parse.parse_qs(urllib.parse.urlparse(val).query)['secret'][0]
    pg.screenshot(path=f'{out}/2-mfa-chave.png', full_page=True)
    pg.fill('input[name=code]', totp(secret)); pg.click('text=Confirmar')
    pg.wait_for_selector('text=Modo livre', timeout=8000)
    pg.screenshot(path=f'{out}/3-painel.png')
    b.close()
print('ERRORS:', errors)
