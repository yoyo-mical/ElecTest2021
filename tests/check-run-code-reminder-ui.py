"""Manual Run Code confirmation prevents sends until accepted; settings persist."""
from pathlib import Path
exec((Path(__file__).parent/'check-web-ui.py').read_text().split('with sync_playwright() as p:')[0])
shots=root/'artifacts/run-code-reminder-review-20261119';shots.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);context=b.new_context(viewport={'width':1600,'height':980});q=context.new_page();errors=[];q.on('pageerror',lambda e:errors.append(e.stack))
 def route(r):
  path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
  if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
  else:r.abort()
 q.route('https://electest.local/**',route);q.add_init_script(bootstrap)
 names=['VGH','VGL','VCOM','CKV','CKH','EQ'];script='\n'.join('//'+n+'\n101 '+n+'\n//END'+n for n in names)
 def setup(text=script):
  q.evaluate('testPush({serialConnected:true})');q.fill('#editor',text)
 def sends():return q.evaluate('testRequests.filter(r=>r.operation==="arm.download").length')
 def click():q.click('#code [data-action=download]');q.wait_for_timeout(60)
 q.goto('https://electest.local/index.html');q.wait_for_timeout(120);setup();click()
 assert q.locator('#script-run-confirm').is_visible() and sends()==0
 assert q.evaluate('document.activeElement.id')=='script-run-cancel'
 assert q.locator('#script-run-confirm .run-confirm-values>div').count()==6
 q.screenshot(path=str(shots/'main-run-code-confirm.png'))
 q.locator('#script-run-confirm').screenshot(path=str(shots/'run-code-confirm-detail.png'))
 q.check('#script-run-no-remind');q.click('#script-run-cancel');assert sends()==0
 click();assert q.locator('#script-run-confirm').is_visible();q.keyboard.press('Escape');assert sends()==0
 click();q.click('#script-run-send');q.wait_for_timeout(70);assert sends()==1
 click();assert q.locator('#script-run-confirm').is_visible();q.check('#script-run-no-remind');q.click('#script-run-send');q.wait_for_timeout(70);assert sends()==2
 click();assert sends()==3 and q.locator('#script-run-confirm').count()==0
 q.reload();q.wait_for_timeout(120);setup();click();assert sends()==1 and q.locator('#script-run-confirm').count()==0
 q.click('#code .workspace-more');q.click('#script-restore-run-reminder');click();assert q.locator('#script-run-confirm').is_visible();q.click('#script-run-cancel');assert sends()==1
 setup('//VCOM\n101 VCOM\n//ENDVCOM');click();assert sends()==2 and q.locator('#script-run-confirm').count()==0
 setup('/*\n//VGH\n101 VGH\n//ENDVGH\n*/\n//VCOM\n101 VCOM\n//ENDVCOM');click();assert sends()==3 and q.locator('#script-run-confirm').count()==0
 setup();q.evaluate('command("recipe.run")');q.wait_for_timeout(70);assert q.locator('#script-run-confirm').count()==0
 assert not errors,errors;b.close()
print('PASS multi-module cancel/Escape/no-send, confirm single-send, skip persistence/reload, restore, single/comment bypass, recipe unaffected; actual UI screenshots use test fixture, no hardware')
