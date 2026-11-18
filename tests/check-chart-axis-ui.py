"""Display-only axis readability checks with test-host measurement fixtures."""
from pathlib import Path
exec((Path(__file__).parent/'check-web-ui.py').read_text().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);q=b.new_page(viewport={'width':1280,'height':900});errors=[];q.on('pageerror',lambda e:errors.append(e.stack))
 def route(r):
  path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
  if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
  else:r.abort()
 q.route('https://electest.local/**',route);q.add_init_script(bootstrap);q.goto('https://electest.local/index.html');q.wait_for_timeout(200)
 assert q.evaluate('axisTickLabels(1400,1500,4)')==['1500','1475','1450','1425','1400']
 assert len(set(q.evaluate('axisTickLabels(1709.82,1709.96,3)')))==4
 q.evaluate('''(()=>{for(const g of testState.groups){g.metric='Lv';g.unit='cd/m²';g.testKey='VGH';g.decimals=4;g.points=Array.from({length:5},(_,i)=>({index:i+1,x:String(i),y:g.runId===2?1709.83+i*.023:1422.47+i*6.4}));}testPush({allGroups:testState.groups,groups:testState.groups,points:testState.groups.at(-1).points})})()''')
 original=q.evaluate('JSON.stringify(testState.groups)')
 q.click('#chart [data-expand]');q.click('#chart [data-chart-view=gallery]');q.select_option('#result-layout','grid3');q.wait_for_timeout(200)
 assert q.locator('.result-chart-plot svg').count()==3
 def fits(selector):
  assert q.locator(selector).evaluate_all('nodes=>nodes.every(s=>[...s.querySelectorAll("text[text-anchor=end]")].every(t=>{const r=t.getBBox();return r.x>=0 && r.x+r.width<=s.viewBox.baseVal.width+1}))'), 'axis label clipped'
 fits('.result-chart-plot svg')
 q.select_option('#result-layout','grid2');q.wait_for_timeout(100);fits('.result-chart-plot svg')
 q.click('#chart [data-chart-view=current]');q.wait_for_timeout(100);fits('#plot')
 assert q.evaluate('JSON.stringify(testState.groups)')==original
 q.evaluate('''(()=>{for(const g of testState.groups){g.completed=true;g.hex=true;g.points=Array.from({length:5},(_,i)=>({index:i+1,x:(20-i*4).toString(16).toUpperCase().padStart(2,'0'),y:1400+i}));}testPush({allGroups:testState.groups,groups:testState.groups,points:testState.groups.at(-1).points})})()''')
 raw=q.evaluate('JSON.stringify(testState.groups)')
 def direction(selector,descending):
  q.wait_for_timeout(100)
  assert q.locator(selector).first.evaluate('(e)=>{const c=[...e.querySelectorAll("circle")];return Number(c[0].getAttribute("cx"))<Number(c.at(-1).getAttribute("cx"))}')==descending
 direction('#plot',True)
 q.locator('#chart .chart-options').evaluate('(e)=>e.open=true');q.select_option('#result-axis-order','ascending');direction('#plot',False)
 q.select_option('#result-axis-order','recipe');direction('#plot',True)
 q.locator('#chart .chart-options').evaluate('(e)=>e.open=false');q.click('#chart [data-chart-view=gallery]');direction('.result-chart-plot svg',True)
 q.locator('#chart .chart-options').evaluate('(e)=>e.open=true');q.select_option('#result-axis-order','ascending');direction('.result-chart-plot svg',False)
 q.locator('#chart .chart-options').evaluate('(e)=>e.open=false');q.select_option('#result-layout','overlay');direction('.result-overlay svg',False)
 q.locator('#chart .chart-options').evaluate('(e)=>e.open=true');q.select_option('#result-axis-order','recipe');direction('.result-overlay svg',True)
 assert q.evaluate('JSON.stringify(testState.groups)')==raw
 q.evaluate('testPush({busy:true,runningRecipe:true})');assert q.locator('#result-axis-order').is_disabled()
 assert not errors,errors;b.close()
print('PASS integer-first ticks, distinct sub-unit ticks, complete multi/single-chart Y labels at narrow widths, unchanged source precision')
