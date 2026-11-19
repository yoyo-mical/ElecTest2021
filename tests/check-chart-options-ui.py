"""Chart options remain inside their popover at large fonts and narrow panel widths."""
from pathlib import Path
exec((Path(__file__).parent/'check-web-ui.py').read_text().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);q=b.new_page(viewport={'width':1600,'height':980});errors=[];q.on('pageerror',lambda e:errors.append(e.stack))
 def route(r):
  path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
  if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
  else:r.abort()
 q.route('https://electest.local/**',route);q.add_init_script(bootstrap);q.goto('https://electest.local/index.html');q.wait_for_timeout(150);q.click('#chart .workspace-more')
 requests=q.evaluate('testRequests.length')
 for full in [False,True]:
  if full:q.click('#chart [data-expand]')
  q.locator('#chart .chart-options').evaluate('(e)=>e.open=true')
  for width in [1280,1600]:
   q.set_viewport_size({'width':width,'height':980})
   for font in ['standard','large']:
    select_setting(q,'#font-scale',font);q.wait_for_timeout(70)
    assert q.locator('.chart-options-menu').evaluate('(e)=>e.scrollWidth<=e.clientWidth+1')
    for selector in ['#curve-style','#zoom-in','#zoom-out','#result-axis-order']:
     assert q.locator(selector).is_visible()
     assert q.locator(selector).evaluate('(e)=>{const r=e.getBoundingClientRect(),box=e.closest(".chart-options-menu").getBoundingClientRect();return r.left>=box.left&&r.right<=box.right+1&&r.top>=box.top&&r.bottom<=box.bottom+1}')
    assert not q.locator('#interpolation-note').is_visible() and not q.locator('#chart-live-state').is_visible()
 before=q.locator('#plot .plot-point').count();q.click('#zoom-in');assert q.locator('#plot .plot-point').count()<before;q.click('#zoom-out');assert q.locator('#plot .plot-point').count()==before
 q.select_option('#curve-style','points');q.select_option('#result-axis-order','ascending');assert q.locator('#plot .plot-point').count()==before
 assert q.evaluate('testRequests.length')==requests
 assert not errors,errors;b.close()
print('PASS chart options main/expanded at 1280/1600 widths and 100%/130% font, no clipped controls/footer text, curve/zoom/order actions without device requests')
