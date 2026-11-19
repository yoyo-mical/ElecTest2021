"""Step table and free text agree on one-based Goto numbering."""
from pathlib import Path
exec((Path(__file__).parent/'check-web-ui.py').read_text().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);q=b.new_page(viewport={'width':1600,'height':980});errors=[];q.on('pageerror',lambda e:errors.append(e.stack))
 def route(r):
  path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
  if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
  else:r.abort()
 q.route('https://electest.local/**',route);q.add_init_script(bootstrap);q.goto('https://electest.local/index.html');q.wait_for_timeout(120);q.click('#recipe [data-expand]')
 recipe='DelayMs 300\nDelayMs 300\nDelayMs 300\nGoto 1 10';q.evaluate('r=>testPush({recipe:r})',recipe)
 assert q.locator('#recipe-rows tr').nth(3).locator('td').nth(2).inner_text()=='第 1 步'
 q.locator('#recipe-rows tr').nth(3).click();assert q.locator('#recipe-goto-step').input_value()=='1' and q.locator('#recipe-goto-count').input_value()=='10'
 q.click('#text-mode');assert q.locator('#raw-recipe').inner_text().endswith('Goto 1 10');q.click('#table-mode')
 q.select_option('#item','Goto');q.fill('#recipe-goto-step','1');q.fill('#recipe-goto-count','10');q.click('#recipe [data-action=add]');q.wait_for_timeout(40)
 assert q.evaluate('testRequests.at(-1).args.fields["recipe.start"]')=='0' and q.evaluate('testRequests.at(-1).args.fields["recipe.goto"]')=='10'
 assert not errors,errors;b.close()
print('PASS Goto 1 shows first step in table/raw text/parameter edit; add request retains internal zero-based numeric field for one-based generator')
