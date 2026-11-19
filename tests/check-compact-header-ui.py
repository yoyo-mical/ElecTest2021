"""Compact header, default theme and appearance menu; test-only native host."""
from pathlib import Path
exec((Path(__file__).parent/'check-web-ui.py').read_text().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);q=b.new_page(viewport={'width':1600,'height':980});errors=[];q.on('pageerror',lambda e:errors.append(e.stack))
 def route(r):
  path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
  if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
  else:r.abort()
 q.route('https://electest.local/**',route);q.add_init_script(bootstrap);q.goto('https://electest.local/index.html');q.wait_for_timeout(180)
 assert q.locator('html').get_attribute('data-theme')=='dark' and q.locator('#theme').input_value()=='dark'
 assert q.locator('#app-exit').count()==0 and q.locator('.top-right>.row').count()==0
 assert not q.locator('#theme').is_visible();assert not q.locator('#font-scale').is_visible();assert not q.locator('#interface-scale').is_visible()
 q.click('#appearance-settings>summary');assert q.locator('#theme').is_visible() and q.locator('#font-scale').is_visible() and q.locator('#interface-scale').is_visible();q.keyboard.press('Escape');assert not q.locator('#theme').is_visible()
 for width in [1280,1536,1920]:
  q.set_viewport_size({'width':width,'height':980});q.wait_for_timeout(80)
  brand=q.locator('.brand').bounding_box();credit=q.locator('.brand span').bounding_box()
  assert brand['y']<=credit['y']<brand['y']+brand['height'] and credit['x']>brand['x']
  assert q.locator('.topbar').bounding_box()['height']<=46
  assert credit['x']+credit['width']<=q.locator('.top-right').bounding_box()['x']
 select_setting(q,'#theme','warm');q.reload();q.wait_for_timeout(120);assert q.locator('#theme').input_value()=='warm'
 select_setting(q,'#theme','dark');select_setting(q,'#font-scale','large');assert q.locator('#app').get_attribute('data-ui-font')=='large'
 q.click('#appearance-settings>summary');q.click('.brand');assert not q.locator('#theme').is_visible()
 assert not errors,errors;b.close()
print('PASS compact 44px header, same-line studio credit, dark default and remembered preference, removed status/exit, grouped appearance controls, Escape/outside close')
