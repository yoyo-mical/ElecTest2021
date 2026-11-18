"""Regenerate the approved Windows ICO/PNGs from the flat SVG. Requires Playwright, Chromium and Pillow; not a packaging step."""
from pathlib import Path
import io
from PIL import Image
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];branding=root/'Testplan/Branding';svg=(branding/'ElecTest2026.svg').read_text()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=browser.new_page(viewport={'width':512,'height':512},device_scale_factor=1)
 page.set_content('<html><style>html,body{margin:0;background:transparent}svg{display:block;width:512px;height:512px}</style>'+svg+'</html>');page.screenshot(path=str(branding/'ElecTest2026-master.png'),omit_background=True);browser.close()
master=Image.open(branding/'ElecTest2026-master.png').convert('RGBA');master.resize((256,256),Image.Resampling.LANCZOS).save(branding/'ElecTest2026.png');master.save(branding/'ElecTest2026.ico',sizes=[(n,n) for n in [16,20,24,32,40,48,64,96,128,256]])
icon=Image.open(branding/'ElecTest2026.ico');print('ICO frames:',sorted(icon.ico.sizes()))
