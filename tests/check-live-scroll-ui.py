"""Native UI live receive/results scroll checks using test-only host state."""
from pathlib import Path
from ui_settings import select_setting
exec((Path(__file__).parent/'check-web-ui.py').read_text().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);q=b.new_page(viewport={'width':1600,'height':980});errors=[];q.on('pageerror',lambda e:errors.append(e.stack))
 def route(r):
  path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
  if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
  else:r.abort()
 q.route('https://electest.local/**',route);q.add_init_script(bootstrap.replace('ok:true,state:structuredClone(testState)',"ok:true,path:m.operation==='recipe.browse'?'D:\\\\Measurements':null,state:structuredClone(testState)",1));q.goto('https://electest.local/index.html');q.wait_for_timeout(200)
 def bottom(selector):
  q.wait_for_timeout(100)
  assert q.locator(selector).evaluate('(e)=>e.clientHeight>0 && e.scrollHeight-e.clientHeight-e.scrollTop<3'),selector
 q.click('#uart [data-expand]')
 for width in [1280,1600]:
  q.set_viewport_size({'width':width,'height':980})
  for scale in ['standard','large']:
   select_setting(q,'#font-scale',scale);q.wait_for_timeout(80)
   assert q.locator('#uart [data-expand]').evaluate('(e)=>e.scrollWidth<=e.clientWidth+1'), 'restore label must fit button'
   assert q.locator('#serial-dot').bounding_box()['x']+q.locator('#serial-dot').bounding_box()['width']<=q.locator('#uart [data-expand]').bounding_box()['x'], 'status dot must not overlap restore button'
 select_setting(q,'#font-scale','standard')
 q.evaluate('testPush({serialRxHex:Array(2000).fill("41 0D 0A").join(" "),serialRxTotal:6000})');bottom('#serial-log')
 q.locator('#serial-log').evaluate('(e)=>e.scrollTop=0');q.evaluate('testPush({serialRxTotal:6003})');bottom('#serial-log');q.click('#uart [data-expand]')
 q.click('#measurement-sheet-tab')
 q.evaluate('''(()=>{const g=testState.groups.at(-1);g.points=Array.from({length:150},(_,i)=>({index:i+1,x:String(i),y:i/10}));testPush({groups:testState.groups,allGroups:testState.groups,points:g.points})})()''')
 bottom('#measurement-sheet .measurement-scroll')
 q.click('#chart [data-expand]');bottom('#measurement-sheet .measurement-scroll')
 q.locator('#measurement-sheet .measurement-scroll').evaluate('(e)=>e.scrollTop=0')
 q.evaluate('''(()=>{const g=testState.groups.at(-1);g.points.push({index:151,x:"150",y:15});testPush({groups:testState.groups,allGroups:testState.groups,points:g.points})})()''');bottom('#measurement-sheet .measurement-scroll')
 q.locator('#measurement-sheet .measurement-scroll').evaluate('(e)=>e.scrollTop=0');q.evaluate('testPush({})');q.wait_for_timeout(80);assert q.locator('#measurement-sheet .measurement-scroll').evaluate('(e)=>e.scrollTop')==0
 q.click('#chart-combined-tab');bottom('#measurement-sheet .measurement-scroll')
 q.click('#measurement-all-tab');bottom('#measurement-all-view .measurement-scroll')
 q.click('#chart [data-expand]');q.click('#recipe [data-expand]');q.select_option('#item','Save');q.click('#choose-save-folder');q.wait_for_timeout(80)
 assert q.evaluate('testRequests.at(-1).operation')=='recipe.browse' and q.evaluate('testRequests.at(-1).args.scope')=='save'
 assert q.locator('#recipe-save-path').input_value().endswith('Measurements')
 q.evaluate('testPush({recipe:Array(80).fill("DelayMs 100").join("\\n"),busy:true,runningRecipe:true,currentLine:65})');q.wait_for_timeout(100)
 assert q.locator('#choose-save-folder').is_disabled()
 assert q.locator('#recipe-rows tr').nth(65).evaluate('(e)=>{const r=e.getBoundingClientRect(),b=document.getElementById("recipe-table").getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom+2}')
 q.evaluate('testPush({currentLine:2})');q.wait_for_timeout(100)
 assert q.locator('#recipe-rows tr').nth(2).evaluate('(e)=>{const r=e.getBoundingClientRect(),b=document.getElementById("recipe-table").getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom+2}')
 assert not errors,errors;b.close()
print('PASS live serial receive including identical payload/new total, current sheet in main/fullscreen, new samples and all-group sheet follow latest data')
