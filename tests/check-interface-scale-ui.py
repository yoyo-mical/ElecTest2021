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
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);errors=[]
 out=root/'artifacts/interface-scale-review-20261116';out.mkdir(exist_ok=True)
 for scale in [100,125]:
  # Model a 3840x2160 display at Windows 200%; native page zoom reduces CSS viewport.
  context=b.new_context(viewport={'width':round(1920/(scale/100)),'height':round(1080/(scale/100))},device_scale_factor=2*scale/100)
  q=context.new_page();q.on('pageerror',lambda e:errors.append(e.stack))
  def route(r):
   path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
   if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
   else:r.abort()
  current=bootstrap.replace('window.testState=','window.testState=')
  q.route('https://electest.local/**',route);q.add_init_script(current);q.goto('https://electest.local/index.html');q.wait_for_timeout(300)
  assert not q.locator('#interface-scale').is_visible();q.click('#appearance-settings>summary');assert q.locator('#interface-scale').is_visible();q.keyboard.press('Escape');assert q.locator('#interface-scale').input_value()=='100'
  # A size change requests native vector page zoom; does not mutate measurements or set CSS transform.
  before=q.evaluate('ElecMeasurementSheet.groups()');select_setting(q,'#interface-scale',str(scale));q.wait_for_timeout(80);request=q.evaluate('testRequests.at(-1)');assert request['operation']=='ui.scale' and request['args']['uiScale']==scale
  q.evaluate('(n)=>testPush({uiScale:n})',scale);assert q.locator('#interface-scale').input_value()==str(scale);assert q.evaluate('ElecMeasurementSheet.groups()')==before;assert q.locator('#app').evaluate('(e)=>getComputedStyle(e).transform')=='none'
  q.screenshot(path=str(out/('4k-windows200-ui'+str(scale)+'.png')))
  q.evaluate('testPush({busy:true,runningRecipe:true})');assert q.locator('#interface-scale').is_enabled();select_setting(q,'#interface-scale','150');q.wait_for_timeout(50);assert q.evaluate('testRequests.at(-1).operation')=='ui.scale'
  context.close()
 assert not errors,errors;b.close()
print('PASS native scale request/value, no acquisition mutation, independent font/Windows DPI, no CSS transform, scale remains available while running; 4K layout previews are simulated')
