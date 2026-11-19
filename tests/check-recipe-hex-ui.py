"""Hex recipe fields use a decimal native bridge without changing command bytes."""
from pathlib import Path
exec((Path(__file__).parent/'check-web-ui.py').read_text().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);q=b.new_page(viewport={'width':1600,'height':980});errors=[];q.on('pageerror',lambda e:errors.append(e.stack))
 def route(r):
  path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
  if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
  else:r.abort()
 q.route('https://electest.local/**',route);q.add_init_script(bootstrap);q.goto('https://electest.local/index.html');q.wait_for_timeout(150);q.click('#recipe [data-expand]');q.select_option('#item','VCOM')
 assert q.locator('#end-value').input_value()=='FF';assert q.locator('#step-value').input_value()=='01'
 q.fill('#start-value','C5');q.fill('#end-value','dd');q.fill('#step-value','01');q.fill('#time-value','300');q.click('#recipe [data-action=add]');q.wait_for_timeout(50)
 request=q.evaluate('testRequests.at(-1)');assert request['operation']=='recipe.add';assert request['args']['fields']['recipe.start']=='197' and request['args']['fields']['recipe.end']=='221' and request['args']['fields']['recipe.step']=='1' and request['args']['fields']['recipe.time']=='300'
 q.fill('#start-value','09');q.locator('#start-value').press('ArrowUp');assert q.locator('#start-value').input_value()=='0A';q.locator('#start-value').press('ArrowDown');assert q.locator('#start-value').input_value()=='09'
 q.fill('#start-value','0xff');q.locator('#start-value').press('Tab');assert q.locator('#start-value').input_value()=='FF'
 q.fill('#start-value','00');q.fill('#end-value','FF')
 for selector,value in [('#step-value','00'),('#start-value','100'),('#start-value','GG'),('#start-value','')]:
  q.fill('#step-value','01');q.fill('#start-value','00');q.fill(selector,value);before=q.evaluate('testRequests.length');q.click('#recipe [data-action=add]');q.wait_for_timeout(30);assert q.evaluate('testRequests.length')==before
 q.fill('#start-value','00');q.fill('#step-value','01');q.click('#recipe [data-action=add]');q.wait_for_timeout(50);assert q.evaluate('testRequests.at(-1).args.fields["recipe.start"]')=='0'
 q.select_option('#item','Gamma');q.fill('#step-value','0A');q.click('#recipe [data-action=add]');q.wait_for_timeout(50);assert q.evaluate('testRequests.at(-1).args.fields["recipe.step"]')=='10'
 q.evaluate('recipeDirty=false;testPush({recipe:"VCOM 14 04 02 300 false"})');q.locator('#recipe-rows tr').first.click();q.evaluate('testPush({})');assert [q.locator('#'+id).input_value() for id in ['start-value','end-value','step-value']]==['14','04','02']
 assert 'HEX' in q.locator('#start-value').locator('xpath=ancestor::label').inner_text()
 assert not errors,errors;b.close()
print('PASS HEX start/end/step, decimal bridge values, uppercase/prefix and arrow stepping, zero start, invalid-input rejection, Gamma step and selected-row refresh stability')
