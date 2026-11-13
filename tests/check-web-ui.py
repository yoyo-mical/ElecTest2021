from pathlib import Path
import json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];assets=root/'Testplan/Web'
fixture={
 'authorized':False,'busy':False,'configuredPath':'','account':'BRIDGE-TEST（非硬件运行）','edition':'Standard','administrator':'TEST ADMIN','contact':'联系管理员 <b>plain text</b>','error':'','serialConnected':False,'meterConnected':False,'serialState':'串口未连接','meterState':'仪器未连接','serialLog':'','script':'','recipe':'','currentLine':0,'fields':{},'enabled':{},'choices':{},'readings':{},'test':'','metric':'Lv','unit':'cd/m²','points':[],'sheetColumns':[],'sheet':[],'groups':[],'serialRxHex':'','serialRxTotal':0,'serialRxDropped':0,'runningRecipe':False,'paused':False,'pauseRequested':False
}
for key,values in {'serial.port':['COM1'],'serial.baud':['115200'],'serial.bits':['8'],'serial.stop':['1'],'serial.parity':['无'],'recipe.item':['Delay','Pattern','Gamma','VCOM','VGH','VGL','CKH','CKV','Crosstalk','Flicker','DownLoad','Goto','Position','Lv','Read','Save'],'recipe.preset':['NA','White','Black','Gray','Red','Green','Blue','Flicker','PixelCheck','DotCheck','Crosstalk-W','Crosstalk-B']}.items():
 fixture['choices'][key]=values;fixture['fields'][key]=values[0]
for prefix,names in [('arm',['vgh','vgl','vcom','ckv','ckh','eq']),('recipe',['start','end','step','delay','time','goto']),('pattern',['red','green','blue','back','gray'])]:
 for name in names:fixture['fields'][prefix+'.'+name]='0'
fixture['fields'].update({'serial.send':'','serial.hex':'true','meter.mode':'JEITA','recipe.pattern':'','recipe.download':'','recipe.path':'','recipe.downcom':'false','pattern.width':'','pattern.height':''})
bootstrap='''(()=>{const listeners=[];window.testRequests=[];window.testState=FIXTURE;window.chrome=window.chrome||{};window.chrome.webview={addEventListener:(name,fn)=>listeners.push(fn),postMessage:raw=>{const m=JSON.parse(raw);window.testRequests.push(m);const denied=m.operation==='authorize'&&!m.args.path?.trim();if(m.operation==='authorize'&&!denied)window.testState.authorized=true;if(m.operation==='pause'){window.testState.paused=true;window.testState.pauseRequested=true;}if(m.operation==='resume'){window.testState.paused=false;window.testState.pauseRequested=false;}if(m.operation==='stop'){window.testState.busy=false;window.testState.runningRecipe=false;window.testState.paused=false;window.testState.pauseRequested=false;}if(m.operation!=='stop')Object.assign(window.testState.fields,m.args.fields||{});const reply={type:'reply',id:m.id,ok:!denied,error:denied?'请配置授权名单路径':'',state:JSON.parse(JSON.stringify(window.testState))};queueMicrotask(()=>listeners.forEach(fn=>fn({data:reply})));}};window.testPush=next=>{Object.assign(window.testState,next);listeners.forEach(fn=>fn({data:{type:'state',ok:true,state:JSON.parse(JSON.stringify(window.testState))}}));};})();'''.replace('FIXTURE',json.dumps(fixture,ensure_ascii=False))
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 def route_page(page):
  def serve(route):
   path=route.request.url.split('https://electest.local/',1)[-1].split('?')[0]
   file=assets/path
   if file.is_file() and file.resolve().parent==assets.resolve():route.fulfill(path=str(file))
   else:route.abort()
  page.route('https://electest.local/**',serve)
 page=browser.new_page(viewport={'width':1600,'height':980});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));route_page(page)
 page.goto('https://electest.local/index.html');page.wait_for_timeout(150)
 assert page.locator('#auth-screen').is_visible()
 assert not page.locator('#app').is_visible()
 assert page.locator('#plot .plot-point').count()==0
 assert '请从 ElecTest2026' in page.locator('#auth-error').inner_text()
 page.add_init_script(bootstrap);page.reload();page.wait_for_timeout(100)
 assert page.locator('#auth-administrator').inner_text()=='联系人：TEST ADMIN'
 assert page.locator('#auth-contact').inner_text()=='联系管理员 <b>plain text</b>'
 assert page.locator('#auth-contact b').count()==0
 assert 'BRIDGE-TEST' in page.locator('#auth-current-account').inner_text()
 page.fill('#license-path',r'C:\test\ElecTest2026.license.json');page.click('#authorize');page.wait_for_timeout(100)
 assert page.locator('#app').is_visible();assert not page.locator('#auth-screen').is_visible()
 assert page.locator('.panel').count()==6;assert page.locator('.pattern-card').count()==32
 assert page.locator('#patterns .resolution').count()==0
 expected_order=json.loads((root/'tools/pattern-library-order.json').read_text())
 assert page.locator('.pattern-card').evaluate_all('(els)=>els.map(e=>e.dataset.source)')==[row['id'] for row in expected_order]
 assert page.locator('#pattern-disclosure').evaluate('(e)=>!e.open')
 assert page.locator('#plot .plot-point').count()==0
 assert page.locator('#editor').input_value()==''
 assert page.locator('#recipe-rows tr').count()==0
 assert page.locator('[data-chart-view=gallery]').is_enabled();assert page.locator('.commandbar').count()==0;assert page.locator('#chart h2').inner_text()=='测量结果'
 page.click('[data-action=send]');page.wait_for_timeout(50)
 assert page.evaluate('testRequests.at(-1).operation')=='serial.send'
 page.click('[data-action=measure]');page.wait_for_timeout(50)
 assert page.evaluate('testRequests.at(-1).operation')=='meter.measure'
 assert page.locator('#lv').inner_text()=='— —'
 page.click('[data-source=pictureBox10]');page.wait_for_timeout(50)
 assert page.evaluate('testRequests.at(-1).args.pattern')=='pictureBox10'
 assert page.evaluate('testRequests.at(-1).operation')=='pattern.select'
 page.click('#run-current');page.wait_for_timeout(50)
 assert page.evaluate('testRequests.at(-1).operation')=='recipe.current'
 page.click('#text-mode');page.locator('#raw-recipe').fill('Delay 1\nPattern 00 00 FF FF FF');page.click('#recipe-format');page.wait_for_timeout(50)
 request=page.evaluate('testRequests.at(-1)');assert request['operation']=='recipe.format';assert '\n' in ''.join(run['text'] for run in request['args']['recipeRuns'])
 page.click('#table-mode')
 page.evaluate('testPush({points:[{x:"10",y:5},{x:"11",y:3},{x:"12",y:4}],test:"VCOM",metric:"JEITA",unit:"dB"})')
 assert page.locator('#plot .plot-point').count()==3
 page.locator('#plot .plot-point').nth(1).click();assert '3 dB' in page.locator('#chart-reading').inner_text()
 page.locator('.chart-options').evaluate('(e)=>e.open=true');page.select_option('#curve-style','smooth');assert '插值' in page.locator('#interpolation-note').inner_text()
 page.locator('.chart-options').evaluate('(e)=>e.open=false')
 # Approved desktop feature parity: test native page, not the public demo.
 assert page.locator('.pattern-color-groups fieldset').count()==2
 page.fill('#red','128');page.fill('#green','0');page.fill('#blue','0');page.fill('#gray','255')
 page.evaluate('testPush({})');assert page.locator('#red').input_value()=='128'
 page.click('#apply-rgb');page.wait_for_timeout(50)
 request=page.evaluate('testRequests.at(-1)');assert request['operation']=='pattern.rgb';assert request['args']['fields']=={'pattern.red':'128','pattern.green':'0','pattern.blue':'0'}
 page.click('#apply-gray');page.wait_for_timeout(50)
 request=page.evaluate('testRequests.at(-1)');assert request['operation']=='pattern.gray';assert request['args']['fields']=={'pattern.gray':'255'}
 assert page.locator('#red').input_value()=='128'
 page.click('#apply-rgb');page.wait_for_timeout(50);assert page.evaluate('testRequests.at(-1).args.fields["pattern.red"]')=='128'
 for handle,panel,axis,delta in [('#code-chart-split','#code','width',45),('#upper-recipe-split','.upper','height',30),('#uart-ca-split','#uart','height',25)]:
  before=page.locator(panel).bounding_box()[axis];box=page.locator(handle).bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
  page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+(delta if axis=='width' else 0),y+(delta if axis=='height' else 0),steps=6);page.mouse.up()
  assert page.locator(panel).bounding_box()[axis]>before+15
  page.locator(handle).focus();page.keyboard.press('Home');assert page.locator(panel).bounding_box()[axis]<before
  page.locator(handle).dblclick()
 page.click('#serial-ascii summary');page.click('#ascii-example')
 assert page.locator('#ascii-result').input_value()=='Read Slave IC-Page[10H] REG[08H] = 0x18\n'
 assert page.evaluate('ElecSerialAscii.decode(document.getElementById("ascii-source").value).text')=='Read Slave IC-Page[10H] REG[08H] = 0x18\r\n'
 requests=page.evaluate('testRequests.length');page.fill('#ascii-source','41 0D 0A 42');assert page.locator('#ascii-result').input_value()=='A\nB'
 page.fill('#ascii-source','GG');assert page.locator('#ascii-source').get_attribute('aria-invalid')=='true';assert page.evaluate('testRequests.length')==requests
 page.click('#serial-ascii summary')
 page.click('#measurement-sheet-tab');assert page.locator('#measurement-table tbody tr').count()==3
 assert page.locator('#measurement-table tbody tr').nth(1).inner_text().endswith('3')
 page.locator('#measurement-table tbody tr').nth(1).click();assert page.locator('#measurement-table tbody tr.selected').count()==1
 page.click('#measurement-export');page.wait_for_timeout(50);assert page.evaluate('testRequests.at(-1).operation')=='chart.export'
 page.evaluate('testPush({sheetColumns:["码值","测量值"],sheet:[["10","5"],["11","3"]]})');page.click('#measurement-open-original');assert page.locator('#native-sheet').is_visible();assert page.locator('#native-sheet tbody tr').count()==2
 page.click('#sheet-export-all');page.wait_for_timeout(50);assert page.evaluate('testRequests.at(-1).operation')=='sheet.export'
 page.click('#sheet-clear-records');page.wait_for_timeout(50);assert page.evaluate('testRequests.at(-1).operation')=='sheet.clear'
 page.click('[data-code-tab=code-view]')
 page.click('[data-chart-view=current]')
 page.evaluate('testPush({busy:true,runningRecipe:true})');assert page.locator('#raw-recipe').get_attribute('contenteditable')=='false'
 assert page.locator('#run-head').is_disabled();assert page.locator('#apply-rgb').is_disabled()
 page.select_option('#desktop-theme','warm');assert page.locator('html').get_attribute('data-theme')=='warm'
 page.click('#measurement-sheet-tab');assert page.locator('#measurement-sheet').is_visible()
 page.click('[data-chart-view=current]');page.click('[data-action=pause]');page.wait_for_timeout(50);assert page.evaluate('testRequests.at(-1).operation')=='pause'
 page.click('#native-resume');page.wait_for_timeout(50);assert page.evaluate('testRequests.at(-1).operation')=='resume'
 page.click('#native-stop');page.wait_for_timeout(50);assert page.evaluate('testRequests.at(-1).operation')=='stop'
 # Newly ported native views and independent real-byte rendering.
 page.evaluate('testPush({serialRxHex:"52 65 61 64 0D 0A",serialRxTotal:6})');assert page.locator('#serial-log').inner_text().startswith('Read')
 page.evaluate('testPush({})');assert page.locator('#serial-log').inner_text().startswith('Read')
 page.click('#rx-hex');assert page.locator('#serial-log').inner_text()=='52 65 61 64 0D 0A';page.click('#rx-ascii')
 page.check('input[name=encoding][value="字符串"]');page.select_option('#send-ending','crlf');page.fill('#send-data','Read');page.click('[data-action=send]');page.wait_for_timeout(40)
 request=page.evaluate('testRequests.at(-1)');assert request['operation']=='serial.send';assert request['args']['fields']=={'serial.send':'Read','serial.sendMode':'ASCII','serial.ending':'crlf'}
 page.evaluate('(s)=>testPush(s)',{'meterConnected':True,'meterState':'仪器已连接','script':'// test\n 01 VGH\n'});assert 'is-connected' in page.locator('#ca-connect').get_attribute('class')
 for theme in ['blue','graphite','warm']:
  page.select_option('#desktop-theme',theme)
  page.wait_for_timeout(250)
  assert page.locator('#ca-connect').evaluate('(e)=>getComputedStyle(e).backgroundColor')==page.locator('#connect').evaluate('(e)=>getComputedStyle(e).backgroundColor'),page.evaluate('({theme:document.documentElement.dataset.theme,ca:getComputedStyle(document.querySelector("#ca-connect")).backgroundColor,uart:getComputedStyle(document.querySelector("#connect")).backgroundColor})')
 page.click('[data-code-tab=sheet-view]');assert page.locator('#script-instruction-table tbody tr').count()==3;page.locator('#script-instruction-table tbody tr').nth(1).dblclick();assert page.locator('#editor').is_visible()
 assert page.locator('#native-sheet').evaluate('(e)=>!!e.closest("#chart")&&!e.closest("#code")')
 page.click('#chart-combined-tab');assert page.locator('.chart-body').is_visible() and page.locator('#measurement-sheet').is_visible();page.keyboard.press('Escape')
 fixture_groups=[{'runId':i+1,'testKey':name,'title':name,'metric':'JEITA' if name=='VCOM' else 'Lv','unit':'dB' if name=='VCOM' else 'cd/m²','axisX':'原始码值','hex':True,'decimals':3,'points':[{'x':'10','y':i+1},{'x':'11','y':i+2}]} for i,name in enumerate(['VGH','VCOM','Gamma','VGL','Gray','CKV'])]
 page.evaluate('(groups)=>testPush({groups})',fixture_groups);page.click('[data-chart-view=gallery]');assert page.locator('.result-chart-card').count()==6;assert 'dB' in page.locator('.result-chart-card[data-test-key=VCOM]').inner_text();page.keyboard.press('Escape')
 for panel in ['uart','ca','code','chart','recipe','patterns']:
  page.click('[data-expand='+panel+']');assert page.locator('.panel.expanded').count()==1;assert page.locator('#'+panel).evaluate('(e)=>e.scrollWidth<=e.clientWidth+2');page.keyboard.press('Escape')
 page.click('#app-exit');page.wait_for_timeout(40);assert page.evaluate('testRequests.at(-1).operation')=='exit'
 page.evaluate('testPush({authorized:false,busy:false,error:"授权已到期"})');assert page.locator('#auth-screen').is_visible();assert page.locator('#plot .plot-point').count()==0
 page.evaluate('testPush({authorized:true,error:"",points:[],recipe:"",script:"",test:""})');page.wait_for_timeout(100)
 page.evaluate('document.querySelector(".top-right>.badge").textContent="桥接测试 · 无硬件"')
 page.wait_for_timeout(3600)
 for theme in ['blue','graphite','warm']:
  page.select_option('#desktop-theme',theme);page.wait_for_timeout(300);page.screenshot(path=str(root/'web-preview'/('workspace-'+theme+'.png')))
 for width,height in [(1366,768),(1920,1080),(1280,720)]:
  page.set_viewport_size({'width':width,'height':height});assert page.locator('.panel').count()==6
  assert page.locator('#app').evaluate('(e)=>getComputedStyle(e).transform')=='none'
  assert page.locator('#app').evaluate('(e)=>e.scrollWidth<=e.clientWidth')
  page.screenshot(path=str(root/'web-preview'/('workspace-'+str(width)+'.png')))
 assert not errors,errors
 print('PASS internal mouse/keyboard splitters, strict ASCII/CRLF, independent native RGB/Gray arguments and pending edits, real-point Sheet/exports, busy theme/table/stop and device locks')
 print('PASS browser has no native access without host; 6 panels; 32 original patterns; real-operation dispatch; no seeded measurements/curves/recipe; rich-text newline request; real-sample plot; interpolation label; busy/stop; expiration locks; 3 themes; 3 sizes; no JS errors')
 browser.close()
