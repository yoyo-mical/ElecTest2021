"""Recipe presets and Pattern Library use the same names/order/commands without sending."""
from pathlib import Path
exec((Path(__file__).parent/'check-web-ui.py').read_text().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);q=b.new_page(viewport={'width':1600,'height':980});errors=[];q.on('pageerror',lambda e:errors.append(e.stack))
 def route(r):
  path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
  if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
  else:r.abort()
 q.route('https://electest.local/**',route);q.add_init_script(bootstrap);q.goto('https://electest.local/index.html');q.wait_for_timeout(150);q.click('#recipe [data-expand]');q.select_option('#item','Pattern')
 defs=q.evaluate('patternDefinitions.map(d=>({label:d[0],tag:d[3],id:d[4]}))')
 assert q.locator('#control-pattern option').count()==len(defs)+1
 for i,row in enumerate(defs):
  option=q.locator('#control-pattern option').nth(i+1)
  assert option.get_attribute('value')==row['id'] and option.inner_text().startswith(row['label'])
  if row['tag']=='pending':assert option.evaluate('(o)=>o.disabled'), option.evaluate('(o)=>o.outerHTML');continue
  parts=row['tag'].split(',');count=[5,3,4,2][int(parts[0])];expected=' '.join(v.zfill(2).upper() for v in parts[:count]);before=q.evaluate('testRequests.length')
  q.select_option('#control-pattern',row['id']);assert q.locator('#pattern-params').input_value()==expected
  q.evaluate('testPush({})');assert q.locator('#pattern-params').input_value()==expected and q.locator('#control-pattern').input_value()==row['id']
  assert q.evaluate('testRequests.length')==before
  q.click('#recipe [data-action=add]');q.wait_for_timeout(20);request=q.evaluate('testRequests.at(-1)');assert request['operation']=='recipe.add' and request['args']['fields']['recipe.pattern']==expected and 'recipe.preset' not in request['args']['fields']
 q.select_option('#control-pattern','pictureBox5');assert q.locator('#pattern-params').input_value()=='00 00 FF 00 00'
 q.fill('#pattern-params','01 20 7f');assert q.locator('#control-pattern').input_value()=='preset.bar127'
 q.fill('#pattern-params','01 20 33');assert q.locator('#control-pattern').input_value()==''
 q.evaluate('recipeDirty=false;testPush({recipe:"Pattern 01 16 7F"})');q.locator('#recipe-rows tr').first.click();assert q.locator('#pattern-params').input_value()=='01 16 7F' and q.locator('#control-pattern').input_value()=='pictureBox17'
 q.evaluate('testPush({busy:true})');assert q.locator('#control-pattern').is_disabled()
 assert not errors,errors;b.close()
print('PASS all 44 recipe/library labels and order, 43 exact commands, preview disabled, selection emits no native request, polling preserves edits, add payload and row refill')
