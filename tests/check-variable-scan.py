"""Verify variable scan UI using the native bridge fixture; no hardware writes."""
import sys,json,base64
from pathlib import Path
repo=Path(__file__).resolve().parents[1];sys.path.insert(0,str(repo/'tests'));__file__=str(repo/'tests/check-web-ui.py')
exec(Path(__file__).read_text().split('with sync_playwright() as p:')[0])
assets=repo/'Testplan/Web'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 q=b.new_page(viewport={'width':1800,'height':1100});errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 q.route('https://electest.local/**',lambda r:r.fulfill(path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]));q.add_init_script(bootstrap);q.goto('https://electest.local/index.html');q.wait_for_timeout(400)
 script='//CKH\n132 302 CKH1_Width\n145 309 CKH1_Width\n15D 300 CKH2_Width\n15D 308 CKH3_Width\n15D 310 CKH4_Width\n//ENDCKH\n//VCOM\n102 VCOM_A\n103 VCOM_B\n//ENDVCOM'
 q.locator('#editor').fill(script);q.locator('#variable-scan-open').click();d=q.locator('.variable-scan')
 d.get_by_label('选择整个 CKH',exact=True).check();assert d.locator('#vs-params tbody tr').count()==4
 d.locator('#vs-apply').click();d.locator('#vs-generate').click();assert d.locator('#vs-points tbody tr').count()==3
 d.get_by_label('选择 CKH/CKH4_Width',exact=True).uncheck();assert d.get_by_label('选择整个 CKH',exact=True).evaluate('(e)=>e.indeterminate')
 d.get_by_label('选择整个 VCOM',exact=True).check();d.locator('#vs-apply').click();d.locator('#vs-generate').click();assert d.locator('#vs-points tbody tr').count()==3
 d.locator('#vs-bulk-mode').select_option(label='按各自基准同步增减');d.locator('#vs-start').fill('00');d.locator('#vs-end').fill('02');d.locator('#vs-apply').click();d.locator('#vs-generate').click();assert '请填写' in d.locator('#vs-status').inner_text()
 for i,name in enumerate(['CKH1_Width','CKH2_Width','CKH3_Width','VCOM_A','VCOM_B']):d.get_by_label(name+' base',exact=True).fill(format(16+i*16,'X'))
 d.locator('#vs-generate').click();assert '11' in d.locator('#vs-points tbody tr').nth(1).inner_text()
 d.locator('#vs-save').click();assert 'CKH4_Width' in d.locator('#vs-status').inner_text();assert d.is_visible()
 d.locator('#vs-bulk-mode').select_option(label='统一范围');d.locator('#vs-start').fill('10');d.locator('#vs-end').fill('12');d.locator('#vs-apply').click();d.locator('#vs-gray').check();d.locator('#vs-pattern').select_option(label='三分之一黑框');d.locator('#vs-generate').click()
 original=d.bounding_box();d.get_by_role('button',name='最大化',exact=True).click()
 assert d.bounding_box()==dict(x=0,y=0,width=1800,height=1100)
 d.locator('#vs-points tbody tr').nth(1).click();assert d.locator('#vs-points tbody tr[aria-selected=true]').count()==1
 assert d.locator('#vs-points tbody tr').nth(1).get_attribute('aria-selected')=='true'
 q.screenshot(path=str(out/'multi-variable-scan-maximized.png'))
 d.get_by_role('button',name='还原',exact=True).click();assert d.bounding_box()==original
 q.screenshot(path=str(out/'multi-variable-scan-actual.png'))
 q.evaluate("document.documentElement.dataset.theme='warm'");q.screenshot(path=str(out/'multi-variable-scan-warm.png'))
 d.locator('#vs-mode').select_option(label='自动遍历');d.locator('#vs-generate').click();assert d.locator('#vs-points tbody tr').count()==729
 d.locator('#vs-mode').select_option(label='指定组合');d.locator('#vs-combinations').fill('10 20 30 40 50 64\n11 21 31 41 51 128');d.locator('#vs-generate').click();assert d.locator('#vs-points tbody tr').count()==2
 d.locator('#vs-combinations').fill('10 20');d.locator('#vs-generate').click();assert '列数不一致' in d.locator('#vs-status').inner_text()
 d.get_by_role('button',name='取消',exact=True).click()
 # The new dialog saves scoped steps with complete templates and fixed values.
 q.locator('#editor').fill('//CKH\n109 CKH\n//ENDCKH\n//VCOM\n102 VCOM\n//ENDVCOM');q.locator('#variable-scan-open').click();d=q.locator('.variable-scan')
 d.get_by_label('选择整个 CKH',exact=True).check();d.get_by_label('选择整个 VCOM',exact=True).check();d.locator('#vs-apply').click();d.locator('#vs-save').click();assert not d.count()
 line=q.locator('#raw-recipe').text_content().splitlines()[-1]
 assert line.startswith('ScopedScan 300 Lv ')
 data=json.loads(base64.b64decode(line.split()[3]))
 assert data['labels']==['CKH/CKH','VCOM/VCOM']
 assert data['values']==['1010','1111','1212']
 assert data['template']==['109 2@0@','102 2@1@']
 assert not errors,errors
 print('PASS parent selection, partial state, cross-Code batch, relative bases, required fixed values, grey preview, scoped recipe save, themes; no JS errors')
 b.close()
