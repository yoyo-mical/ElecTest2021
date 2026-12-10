"""Browser checks of generated desktop assets with a test-only native message fixture.
No WebView2/Windows or physical devices are available here. Fixture is never shipped.
"""
from pathlib import Path
from ui_settings import select_setting
import json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];assets=root/'Testplan/Web';out=root/'artifacts/desktop-html35-review-20261116';out.mkdir(exist_ok=True)
fixture={'authorized':True,'busy':False,'account':'UI-TEST','edition':'Standard','administrator':'Wuhao Studio','contact':'请飞书联系吴浩开通权限','error':'','configuredPath':'','serialConnected':True,'meterConnected':True,'serialState':'串口已连接','meterState':'仪器已连接','serialRxHex':'52 65 61 64 20 4F 4B 0D 0A','serialRxTotal':9,'serialRxDropped':0,'serialJournal':[],'script':'//VGH\nA 0 VGH\n//ENDVGH\n\n//VCOM\nA 0 VCOM\n//ENDVCOM','recipe':'DelayMs 100\nPattern 00 00 FF FF FF\nVCOM 78 88 1 100 false\nSave D:\\Measurements','currentLine':0,'fields':{},'enabled':{},'choices':{},'readings':{'lv':'301.25','sx':'0.3128','sy':'0.3291','x':'286.31','y':'301.25','z':'327.82','jeita':'-42.18','fma':'0.38'},'test':'VCOM','metric':'JEITA','unit':'dB','points':[],'groups':[],'allGroups':[],'currentRunId':3,'meterRevision':1,'resultUndoCount':0,'runningRecipe':False,'paused':False,'pauseRequested':False}
choices={'serial.port':['COM1','COM3'],'serial.baud':['115200','9600'],'serial.bits':['8','7'],'serial.stop':['1','2'],'serial.parity':['无','偶校验'],'recipe.item':['Delay','Pattern','Gamma','VCOM','VGH','VGL','CKH','CKV','Flicker','DownLoad','Goto','Position','Lv','Read','Save'],'recipe.preset':['NA','White','Black','Gray','Red','Green','Blue']}
for k,v in choices.items():fixture['choices'][k]=v;fixture['fields'][k]=v[0]
for name in ['vgh','vgl','vcom','ckv','ckh','eq']:fixture['fields']['arm.'+name]='06'
fixture['fields'].update({'serial.send':'52 65 61 64','meter.mode':'JEITA','recipe.start':'0','recipe.end':'255','recipe.step':'1','recipe.delay':'100','recipe.time':'100','recipe.goto':'1','recipe.pattern':'00 00 FF FF FF','recipe.download':'','recipe.path':'','recipe.downcom':'false','pattern.red':'255','pattern.green':'255','pattern.blue':'255','pattern.gray':'127','pattern.back':'0','pattern.selected':'pictureBox10'})
values=[-28.1,-29.8,-31.6,-34.2,-36.7,-39.2,-42.3,-45.1,-46.4,-44.8,-42.8,-40.1,-36.5,-33.3,-31.2,-29.7,-28.4]
for run,offset in [(1,1.1),(2,-.6),(3,0)]:
 g={'runId':run,'testKey':'VCOM','title':'VCOM · 第 '+str(run)+' 次测量','metric':'JEITA','unit':'dB','axisX':'VCOM 参数码值（HEX）','axisY':'JEITA / dB','hex':True,'decimals':2,'expectedCount':17,'sourcePointCount':17,'deleted':False,'points':[{'index':i+1,'x':format(120+i,'02X'),'y':y+offset} for i,y in enumerate(values)]};fixture['groups'].append(g)
fixture['allGroups']=fixture['groups'];fixture['points']=fixture['groups'][-1]['points']
bootstrap='''(()=>{const listeners=[];window.testRequests=[];window.testState=FIXTURE;window.chrome={webview:{addEventListener:(n,fn)=>listeners.push(fn),postMessage:raw=>{const m=JSON.parse(raw);testRequests.push(m);if(m.operation==='pause'){testState.pauseRequested=true;testState.paused=true;}if(m.operation==='resume'){testState.pauseRequested=false;testState.paused=false;}if(m.operation==='stop'){testState.runningRecipe=false;testState.busy=false;}queueMicrotask(()=>listeners.forEach(fn=>fn({data:{type:'reply',id:m.id,ok:true,state:structuredClone(testState)}})));}}};window.testPush=next=>{Object.assign(testState,next);listeners.forEach(fn=>fn({data:{type:'state',ok:true,state:structuredClone(testState)}}));};})();'''.replace('FIXTURE',json.dumps(fixture,ensure_ascii=False))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);q=b.new_page(viewport={'width':1600,'height':980});errors=[];q.on('pageerror',lambda e:errors.append(e.stack))
 def route(r):
  path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
  if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
  else:r.abort()
 q.route('https://electest.local/**',route);n=b.new_page();n.route('https://electest.local/**',route);n.goto('https://electest.local/index.html');n.wait_for_timeout(100);assert not n.locator('#app').is_visible();assert n.locator('#auth-screen').is_visible();assert '请从 ElecTest2026' in n.locator('#auth-error').inner_text();n.close();q.add_init_script(bootstrap);q.goto('https://electest.local/index.html');q.wait_for_timeout(500);assert not errors,errors;assert q.locator('#app').is_visible();assert not q.locator('#auth-screen').is_visible();assert q.locator('.pattern-card').count()==44;assert q.locator('#native-lock').count()==0;assert q.locator('#theme option').all_text_contents()==['经典深蓝','时尚暗黑','柔和暖白','中性浅灰','幽夜星蓝']
 assert q.locator('#port').input_value()=='COM1';assert q.locator('#plot .plot-point').count()==17;assert q.locator('#recipe-rows').inner_text().find('100 ms')>=0
 q.screenshot(path=str(out/'01-main.png'))
 for i,panel in enumerate(['uart','ca','code','chart','recipe','patterns'],2):
  q.click('#'+panel+' [data-expand]');q.wait_for_timeout(150);assert q.locator('#'+panel).evaluate('(e)=>e.classList.contains("expanded")');q.screenshot(path=str(out/(str(i).zfill(2)+'-'+panel+'-fullscreen.png')));q.click('#'+panel+' [data-expand]')
 # Navigation state is separate from acquisition; a historical single group has its own export scope.
 q.click('#chart [data-expand]');q.select_option('#result-single-group','1');q.click('#chart-combined-tab');assert q.locator('#measurement-table tbody tr').count()==17;q.locator('#measurement-table tbody tr').nth(4).click();assert q.evaluate('ElecMeasurements.snapshot().selectedIndex')==4;q.click('#measurement-export');q.click('#results-export-selected');q.wait_for_timeout(50);assert q.evaluate('testRequests.at(-1).operation')=='results.export';assert q.evaluate('testRequests.at(-1).args.groupIds')==[1];q.screenshot(path=str(out/'08-chart-and-sheet.png'))
 q.click('[data-chart-view=gallery]');q.select_option('#result-layout','overlay');q.wait_for_timeout(100);assert q.locator('.result-overlay polyline').count()==3;q.screenshot(path=str(out/'09-same-type-overlay.png'));q.click('#chart [data-expand]')
 # Multiline input is checked locally; malformed text never emits a serial.send request.
 q.click('#uart [data-expand]');q.fill('#send-data','AA G0');before=q.evaluate('testRequests.length');q.click('#uart [data-action=send]');q.wait_for_timeout(100);assert not q.evaluate('testRequests.slice('+str(before)+').some(m=>m.operation==="serial.send")');q.fill('#send-data','52 65\n61 64');q.click('#uart [data-action=send]');q.wait_for_timeout(60);assert q.evaluate('testRequests.at(-1).operation')=='serial.send';q.click('#uart [data-expand]')
 q.click('#code [data-expand]');q.fill('#script-param-vcom','07');q.click('#code [data-action=download]');q.wait_for_timeout(60);q.click('#script-run-send');q.wait_for_timeout(60);assert q.evaluate('testRequests.at(-1).operation')=='arm.download';assert q.evaluate('testRequests.at(-1).args.fields["arm.vcom"]')=='07';q.fill('#script-param-vcom','');before=q.evaluate('testRequests.length');q.click('#code [data-action=download]');assert q.evaluate('testRequests.length')==before;q.fill('#script-param-vcom','06');q.click('#code [data-expand]')
 # Recipe execution must synchronize the visible script without sending arm.download first.
 fresh='//VGL\nA 0 VGL\n//ENDVGL'
 q.fill('#editor',fresh)
 before=q.evaluate('testRequests.length')
 for operation in ['recipe.run','recipe.current','recipe.step']:
  q.fill('#editor',fresh)
  q.evaluate('(op)=>command(op)',operation)
  request=q.evaluate('testRequests.at(-1)')
  assert request['operation']==operation
  assert request['args']['fields']['arm.script']==fresh
  assert request['args']['fields']['arm.vcom']=='06'
 assert not q.evaluate('testRequests.slice('+str(before)+').some(m=>m.operation==="arm.download")')
 q.evaluate("command('recipe.format')")
 assert not any(k.startswith('arm.') for k in q.evaluate('testRequests.at(-1).args.fields'))
 # Pause is a single native operation; same button becomes resume, not a second button.
 q.evaluate('testPush({busy:true,runningRecipe:true})');q.click('#recipe-pause-toggle');q.wait_for_timeout(70);assert q.evaluate('testRequests.at(-1).operation')=='pause';assert '继续' in q.locator('#recipe-pause-toggle').inner_text();q.click('#recipe-pause-toggle');q.wait_for_timeout(70);assert q.evaluate('testRequests.at(-1).operation')=='resume';q.evaluate('testPush({busy:false,runningRecipe:false,pauseRequested:false,paused:false})')
 # Pattern controls unlock only after the recipe acknowledges its pause checkpoint.
 q.evaluate('testPush({busy:true,runningRecipe:true,pauseRequested:true,paused:false})');assert q.locator('#apply-gray').is_disabled();assert q.locator('#patterns .pattern-card').first.is_disabled()
 q.evaluate('testPush({paused:true})');assert not q.locator('#apply-rgb').is_disabled();assert not q.locator('#gray').is_disabled();assert not q.locator('#patterns .pattern-card').first.is_disabled();assert q.locator('#code [data-action=download]').is_disabled()
 q.evaluate('recipeDirty=true');q.fill('#red','12');q.fill('#green','34');q.fill('#blue','56');q.click('#apply-rgb');q.wait_for_timeout(50)
 assert q.evaluate('testRequests.at(-1).operation')=='pattern.rgb';assert set(q.evaluate('Object.keys(testRequests.at(-1).args.fields)'))=={'pattern.red','pattern.green','pattern.blue'}
 assert q.evaluate('testRequests.at(-1).args.recipeRuns===undefined && recipeDirty && state.paused && state.pauseRequested && state.runningRecipe && state.busy')
 q.locator('#patterns .pattern-card').first.click();q.wait_for_timeout(50);assert q.evaluate('testRequests.at(-1).operation')=='pattern.select'
 q.evaluate('recipeDirty=false;testPush({busy:true,runningRecipe:true,pauseRequested:false,paused:false})');assert q.locator('#apply-rgb').is_disabled()
 q.evaluate('testPush({busy:false,runningRecipe:false})')
 for theme in ['dark','warm','graphite']:
  select_setting(q,'#theme',theme);q.wait_for_timeout(200);q.screenshot(path=str(out/('main-'+theme+'.png')))
 select_setting(q,'#theme','blue');select_setting(q,'#font-scale','large');assert q.locator('#app').get_attribute('data-ui-font')=='large';select_setting(q,'#font-scale','standard')
 assert not errors,errors;b.close()
print('PASS generated native Main + six full panels, 44 presets, independent history/Sheet/overlay/export, malformed send/script rejection, latest parameters, single native pause/resume, four themes; screenshot fixtures are not hardware readings')
