"""Real pointer gestures extend copied selections beyond the visible table viewport."""
from pathlib import Path
exec((Path(__file__).parent/'check-web-ui.py').read_text().split('with sync_playwright() as p:')[0])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);q=b.new_page(viewport={'width':1600,'height':980});errors=[];q.on('pageerror',lambda e:errors.append(e.stack))
 def route(r):
  path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
  if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
  else:r.abort()
 q.route('https://electest.local/**',route);q.add_init_script(bootstrap);q.goto('https://electest.local/index.html');q.wait_for_timeout(120)
 q.evaluate('''(()=>{const g=testState.groups.at(-1);g.completed=true;g.decimals=4;g.points=Array.from({length:160},(_,i)=>({index:i+1,x:String(i),y:1.125+i}));testPush({groups:testState.groups,allGroups:testState.groups,points:g.points})})()''')
 q.click('#chart [data-expand]');q.click('#measurement-sheet-tab');q.wait_for_timeout(120)
 table=q.locator('#measurement-table');scroll=q.locator('#measurement-sheet .measurement-scroll');scroll.evaluate('(e)=>e.scrollTop=0')
 row_height=table.locator('tbody tr').first.bounding_box()['height'];box=scroll.bounding_box();visible=int(box['height']/row_height)+2
 cell=table.locator('tbody tr').nth(3).locator('td').nth(2).bounding_box();q.mouse.move(cell['x']+cell['width']/2,cell['y']+cell['height']/2);q.mouse.down();q.mouse.move(cell['x']+cell['width']/2,box['y']+box['height']+10,steps=5);q.wait_for_timeout(450)
 assert scroll.evaluate('(e)=>e.scrollTop')>100
 selected=table.locator('td.copy-selected').evaluate_all('cells=>cells.map(c=>c.parentElement.sectionRowIndex)');assert min(selected)==3 and max(selected)>visible
 # A live result refresh must not force the scroll container back to the final sample during drag.
 before=scroll.evaluate('(e)=>e.scrollTop');q.evaluate('''(()=>{const g=testState.groups.at(-1);g.points.push({index:161,x:"160",y:161.125});testPush({groups:testState.groups,allGroups:testState.groups,points:g.points})})()''');q.wait_for_timeout(40);assert scroll.evaluate('(e)=>e.scrollTop')<scroll.evaluate('(e)=>e.scrollHeight-e.clientHeight')
 q.mouse.up();stopped=scroll.evaluate('(e)=>e.scrollTop');q.wait_for_timeout(100);assert abs(scroll.evaluate('(e)=>e.scrollTop')-stopped)<2
 q.keyboard.press('Control+c');q.wait_for_timeout(40);text=q.evaluate('testRequests.at(-1).args.text');assert text.splitlines()[0]=='4.1250' and len(text.splitlines())>visible-3 and 'JEITA' not in text and '\t' not in text
 # Drag upwards across the top edge and retain the same anchor.
 cell=table.locator('tbody tr').nth(max(selected)-2).locator('td').nth(2).bounding_box();q.mouse.move(cell['x']+cell['width']/2,cell['y']+cell['height']/2);q.mouse.down();before=scroll.evaluate('(e)=>e.scrollTop');q.mouse.move(cell['x']+cell['width']/2,box['y']+25);q.wait_for_timeout(300);assert scroll.evaluate('(e)=>e.scrollTop')<before;q.mouse.up()
 # All-groups view also supports dragging horizontally to groups outside the viewport.
 q.evaluate('''(()=>{const base=testState.groups.at(-1);testPush({groups:Array.from({length:12},(_,i)=>({...base,runId:i+1,title:'Measurement '+(i+1)}))});})()''');q.click('#measurement-all-tab');q.wait_for_timeout(150)
 all_table=q.locator('#measurement-all-table');all_scroll=q.locator('#measurement-all-view .measurement-scroll');all_scroll.evaluate('(e)=>{e.scrollTop=0;e.scrollLeft=0}')
 initial_column=all_table.locator('tbody tr').nth(2).locator('td').evaluate_all('(cells)=>{const r=cells[0].closest(".measurement-scroll").getBoundingClientRect();return Math.max(...cells.filter(c=>c.getBoundingClientRect().left<r.right-16).map(c=>c.cellIndex))}')
 cell=all_table.locator('tbody tr').nth(2).locator('td').nth(1).bounding_box();box=all_scroll.bounding_box();q.mouse.move(cell['x']+cell['width']/2,cell['y']+cell['height']/2);q.mouse.down();q.mouse.move(box['x']+box['width']+8,cell['y']+cell['height']/2);q.wait_for_timeout(350);assert all_scroll.evaluate('(e)=>e.scrollLeft')>100;assert all_table.locator('td.copy-selected').evaluate_all('(cells)=>Math.max(...cells.map(c=>c.cellIndex))')>initial_column;q.mouse.up()
 q.keyboard.press('Control+c');q.wait_for_timeout(40);assert '\t' in q.evaluate('testRequests.at(-1).args.text') and 'Measurement' not in q.evaluate('testRequests.at(-1).args.text')
 assert not errors,errors;b.close()
print('PASS vertical down/up and horizontal drag autoscroll, selections beyond viewport, refresh stability, release stops scrolling and Ctrl+C copies exact cells without headers')
