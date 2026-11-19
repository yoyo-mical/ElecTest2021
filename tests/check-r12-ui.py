"""Targeted r12 native UI regressions. Test-only host fixture, no Windows/hardware claim."""
from pathlib import Path
from ui_settings import select_setting
exec((Path(__file__).parent/'check-web-ui.py').read_text().split('with sync_playwright() as p:')[0])
out=root/'artifacts/desktop-r12-review-20261116';out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);q=b.new_page(viewport={'width':1600,'height':980});errors=[];q.on('pageerror',lambda e:errors.append(e.stack))
 def route(r):
  path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
  if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
  else:r.abort()
 q.route('https://electest.local/**',route);q.add_init_script(bootstrap);q.goto('https://electest.local/index.html');q.wait_for_timeout(300)
 q.evaluate('testState.groups.forEach((g,i)=>Object.assign(g,{completed:true,displayNumber:i+1,batch:1}));testPush({readings:{...testState.readings,lv:"12.3456",sx:"0.312345",sy:"0.329123"}})')
 assert q.locator('#lv').inner_text()=='12.3456';assert q.locator('[data-reading=sx]').inner_text()=='0.3123'
 fmt=q.locator('#code [data-action=format]');assert fmt.is_visible() and '格式刷' in fmt.inner_text()
 q.fill('#editor','//VCOM\n  \nA 0 VCOM\n\n//ENDVCOM');fmt.click();assert q.locator('#editor').input_value()=='//VCOM\nA 0 VCOM\n//ENDVCOM'
 gray=q.locator('#gray').bounding_box();back=q.locator('#back').bounding_box();assert abs(gray['y']-back['y'])<3
 assert not q.locator('#pattern-apply-status').is_visible();assert q.locator('#patterns .pattern-card').count()==44
 # Full header status cannot overlap its following controls, including longer ports.
 q.evaluate('testPush({fields:{...testState.fields,"serial.port":"COM123"},choices:{...testState.choices,"serial.port":["COM123"]}})')
 status=q.locator('#serial-state');assert status.inner_text()=='已连接 · COM123';assert status.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1')
 trash=q.locator('#recipe [data-action=delete-row]').bounding_box();step=q.locator('.recipe-run-controls [data-action=step]').bounding_box();assert trash['x']>step['x']+step['width']
 expected_order=['recipe-format','import','export-recipe','run-head','run-current','step','recipe-pause-toggle','native-stop','add','up','down','bold-recipe','italic-recipe','delete-row']
 def toolbar_order():return q.locator('#recipe .recipe-command-area button').evaluate_all('(nodes)=>nodes.map(e=>e.id||e.dataset.action)')
 assert toolbar_order()==expected_order
 q.click('#recipe [data-expand]');assert toolbar_order()==expected_order;q.click('#recipe [data-expand]')
 q.screenshot(path=str(out/'01-main.png'))
 # Selected table rectangle and Ctrl+C transfer data through the native clipboard operation.
 q.click('#chart [data-expand]');q.click('#measurement-sheet-tab');q.locator('#measurement-sheet button',has_text='复制全部').click();q.wait_for_timeout(30)
 request=q.evaluate('testRequests.at(-1)');assert request['operation']=='clipboard.copy';assert '\t' in request['args']['text'] and '参数' in request['args']['text']
 q.evaluate('''(()=>{const t=document.getElementById('measurement-table');t.tBodies[0].rows[1].cells[1].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}));t.tBodies[0].rows[3].cells[2].dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));document.dispatchEvent(new PointerEvent('pointerup'));})()''')
 q.locator('#measurement-sheet button',has_text='复制选中').click();q.wait_for_timeout(30);text=q.evaluate('testRequests.at(-1).args.text');assert len(text.splitlines())==3;assert '0x' not in text;assert '序号' not in text
 q.locator('#measurement-table').focus();q.keyboard.press('Control+c');q.wait_for_timeout(30);assert q.evaluate('testRequests.at(-1).args.text')==text
 q.locator('#measurement-table tbody tr').nth(1).locator('td').nth(2).click();q.keyboard.press('Control+c');q.wait_for_timeout(50)
 assert q.evaluate('testRequests.at(-1).args.text')==q.locator('#measurement-table tbody tr').nth(1).locator('td').nth(2).inner_text(), 'single clicked cell copies only its value without explicit focus or headers'

 q.click('#measurement-all-tab');q.locator('#measurement-all-view button',has_text='复制全部').click();q.wait_for_timeout(30);assert '第 1 组' in q.evaluate('testRequests.at(-1).args.text')
 q.click('#results-export');q.check('#results-export-select-all');q.uncheck('#results-export-select-all');assert q.locator('#results-export-selected').is_disabled()
 q.check('#results-export-groups input[value="1"]');q.check('#results-export-groups input[value="3"]');q.click('#results-export-selected');q.wait_for_timeout(50);assert q.evaluate('testRequests.at(-1).args.scope')=='selected';assert q.evaluate('testRequests.at(-1).args.groupIds')==[1,3]

 q.click('[data-chart-view=gallery]');q.wait_for_timeout(80);assert q.locator('.result-minimum').count()==3;assert q.locator('.result-chart-card [data-minimum=true]').count()==3
 q.screenshot(path=str(out/'02-multichart-minima.png'));q.select_option('#result-layout','overlay');q.wait_for_timeout(50);assert q.locator('.result-overlay [data-minimum=true]').count()==3
 q.click('#chart [data-expand]')
 q.click('#uart [data-expand]');q.wait_for_timeout(40);title=q.locator('.receive-title-tools .section-label').bounding_box();hexbox=q.locator('#rx-hex').bounding_box();assert abs(title['y']-hexbox['y'])<15
 q.evaluate('testPush({serialRxHex:Array(1500).fill("41 0D 0A").join(" "),serialRxTotal:4500})');q.wait_for_timeout(60);assert q.locator('#serial-log').evaluate('(e)=>e.scrollHeight-e.clientHeight-e.scrollTop<2')
 q.click('#rx-hex');q.wait_for_timeout(50);assert q.locator('#serial-log').evaluate('(e)=>e.scrollHeight-e.clientHeight-e.scrollTop<2');q.screenshot(path=str(out/'03-uart.png'));q.click('#uart [data-expand]')
 # Active group cannot be selected for deletion while finished ones remain usable.
 q.evaluate('testState.groups[2].completed=false;testState.allGroups=testState.groups;testPush({busy:true,runningRecipe:true})')
 q.click('#results-export');assert q.locator('#results-export-groups input[value="3"]').is_disabled();q.check('#results-export-select-all');assert q.locator('#results-export-groups input:checked').count()==2;q.keyboard.press('Escape')
 q.click('#results-manage-tab');assert not q.locator('#results-group-table tbody tr').nth(0).locator('input').is_disabled();assert q.locator('#results-group-table tbody tr').nth(2).locator('input').is_disabled()
 q.locator('#results-group-table tbody tr').nth(0).locator('input').check();assert not q.locator('#results-delete-groups').is_disabled()
 q.locator('#results-select-groups').check();assert q.locator('#results-select-groups').is_checked();q.locator('#results-select-groups').uncheck();assert q.locator('#results-delete-groups').is_disabled()
 q.evaluate('testPush({busy:false,runningRecipe:false})');q.click('#chart [data-expand]')
 select_setting(q,'#theme','dark');q.click('#recipe [data-expand]');q.click('#text-mode');q.locator('#raw-recipe').evaluate('(e)=>{const span=document.createElement("span");span.style.color="#000000";span.textContent="VCOM C5 DD 1 300 false";e.replaceChildren(span);}')
 assert q.locator('#raw-recipe span').evaluate('(e)=>getComputedStyle(e).color')==q.locator('#raw-recipe').evaluate('(e)=>getComputedStyle(e).color')
 q.screenshot(path=str(out/'04-dark-recipe.png'));q.click('#recipe [data-expand]')
 for theme in ['blue','dark','warm','graphite']:
  select_setting(q,'#theme',theme);q.screenshot(path=str(out/('main-'+theme+'.png')))
 select_setting(q,'#theme','blue');select_setting(q,'#font-scale','large');assert fmt.is_visible();assert q.locator('#back').is_visible();q.wait_for_timeout(50);assert q.locator('#serial-state').evaluate('(e)=>e.getBoundingClientRect().right<=e.nextElementSibling.getBoundingClientRect().left+1');select_setting(q,'#font-scale','standard')
 # Brightness uses four decimals, independent of the four-significant-digit xy display.
 q.evaluate('testPush({readings:{...testState.readings,lv:"361.712345678"}})');q.wait_for_timeout(60);assert q.locator('#lv').inner_text()=='361.7123'
 for font in ['standard','large']:
  select_setting(q,'#font-scale',font);q.wait_for_timeout(80);assert q.locator('#lv').evaluate('(e)=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect().width<=e.clientWidth+1}')
 q.click('#ca [data-expand]');q.wait_for_timeout(80);assert q.locator('#lv').inner_text()=='361.7123';q.click('#ca [data-expand]')
 q.evaluate('testPush({readings:{...testState.readings,lv:"361.7"}})');assert q.locator('#lv').inner_text()=='361.7000'
 select_setting(q,'#font-scale','standard')
 assert not errors,errors;b.close()
print('PASS r12 format/blank rows, Gray/Back, compact status, delete position, four-decimal luminance and significant-digit xy, rectangle/all/keyboard copy, grouped CSV entry, multi-chart and overlay minima, follow-latest RX, active/finished group controls, dark rich-text contrast; fixture-only screenshots')
