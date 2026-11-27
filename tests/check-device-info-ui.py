"""Generated native UI against actual native parser JSON fixtures; no hardware or WebView2 claim."""
from pathlib import Path
from ui_settings import select_setting
import json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
namespace={'__file__':str(root/'tests/check-web-ui.py')}
exec((root/'tests/check-web-ui.py').read_text().split('with sync_playwright() as p:')[0],namespace)
assets=root/'Testplan/Web';out=root/'artifacts/boot-info-source-review-20261117';out.mkdir(exist_ok=True)
a=json.loads((out/'board-a.json').read_text());binfo=json.loads((out/'board-b.json').read_text())
a.update(connected=True,session=1,revision=1,port='COM1');binfo.update(connected=True,session=1,revision=2,port='COM1')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=browser.new_page(viewport={'width':1600,'height':980});errors=[];page.on('pageerror',lambda e:errors.append(e.stack))
 def route(r):
  path=assets/r.request.url.split('https://electest.local/')[1].split('?')[0]
  if path.is_file() and path.resolve().is_relative_to(assets.resolve()):r.fulfill(path=str(path))
  else:r.abort()
 page.route('https://electest.local/**',route);page.add_init_script(namespace['bootstrap']);page.goto('https://electest.local/index.html');page.wait_for_timeout(200)
 select_setting(page,'#theme','dark');assert page.locator('.brand-app-icon').is_visible();assert page.locator('.brand').evaluate('(e)=>getComputedStyle(e).fontSize')=='22px';initial=page.evaluate('JSON.stringify([...fields].map(([k,e])=>[k,e.type==="checkbox"?e.checked:e.value]))');requests=page.evaluate('testRequests.length')
 assert not page.locator('.boot-device-meta').is_visible();page.click('#device-info');assert page.locator('.device-info-dialog').is_visible()
 assert page.locator('.device-info-empty-title').inner_text()=='未读到设备信息';assert page.locator('.device-info-empty-message').inner_text()=='建议重启屏幕后再次读取。'
 page.screenshot(path=str(out/'01-empty-dark.png'));page.keyboard.press('Escape');assert page.locator('.device-info-dialog').count()==0;assert page.locator('#device-info').evaluate('(e)=>e===document.activeElement')
 assert page.evaluate('testRequests.length')==requests
 page.evaluate('data=>testPush({bootInfo:data})',a);page.wait_for_timeout(50)
 assert page.locator('.boot-device-label').all_text_contents()==['Project','IC'];assert page.locator('.boot-device-value').all_text_contents()==['TL093EFKP04-00','HX82128B']
 assert page.locator('.boot-device-value').first.evaluate('(e)=>parseFloat(getComputedStyle(e).fontSize)')>=13
 page.screenshot(path=str(out/'02-main-complete-metadata.png'));page.click('#device-info');content=page.locator('.device-info-content').inner_text()
 assert 'ARM 驱动程序 FW' in content and 'DBGWO100_210826' in content
 assert 'MCU 主频' in content and '120 MHz' in content and '未读取到视频时序信息' in content
 assert '0x00D1' in content and '-0.09' in content and '启动诊断' not in content and '信息来源' not in content and '开机串口' not in content and '2880' not in content
 assert page.locator('.device-info-reading').nth(3).inner_text()=='OTP 次数\n未读取'
 assert page.locator('.device-info-state').is_hidden();page.screenshot(path=str(out/'03-board-a-partial-fields.png'))
 # A new native snapshot updates the open read-only dialog, not script fields or devices.
 page.evaluate('data=>testPush({bootInfo:data})',binfo);page.wait_for_timeout(50)
 assert page.locator('.boot-device-label').count()==0;assert not page.locator('.boot-device-meta').is_visible();assert page.locator('.device-info-field').nth(2).inner_text()=='ARM 驱动程序 FW\nTE291XVKS01-00_V1P0'
 assert page.locator('.device-info-field').nth(0).inner_text()=='产品型号\n未读取';assert page.locator('.device-info-field').nth(1).inner_text()=='IC 型号\n未读取'
 assert page.locator('.device-info-timing-cards').inner_text().find('303.71')>=0
 assert '≈ 60' in page.locator('.device-info-timing-cards').inner_text() and '59' in page.locator('.device-info-timing-cards').inner_text()
 assert page.locator('.device-info-timing tbody tr').nth(0).locator('td').all_text_contents()==['水平 · H','2880','20','114','28','3042']
 assert page.locator('.device-info-timing tbody tr').nth(1).locator('td').all_text_contents()==['垂直 · V','1620','2','22','20','1664']
 assert '0x0000' in page.locator('.device-info-reading').nth(0).inner_text();assert '0 次' in page.locator('.device-info-reading').nth(3).inner_text()
 page.screenshot(path=str(out/'04-board-b-full-dialog.png'))
 page.evaluate("window.savedBootSection=document.querySelector('.device-info-section');window.savedBootHeader=document.querySelector('.boot-device-value')")
 page.evaluate('data=>testPush({bootInfo:data})',{**binfo,'revision':100,'receivedUtc':'later'})
 assert page.evaluate("savedBootSection===document.querySelector('.device-info-section') && savedBootHeader===document.querySelector('.boot-device-value')"), 'identical metadata must not rebuild the header or modal'
 page.locator('.device-info-content').evaluate('(e)=>{e.style.maxHeight="180px";e.scrollTop=100}')
 page.evaluate('data=>testPush({bootInfo:data})',{**binfo,'revision':101,'fields':{**binfo['fields'],'vcom':'0x0001'}})
 assert page.locator('.device-info-content').evaluate('(e)=>e.scrollTop')==100, 'live readback must preserve dialog scroll position'
 assert page.evaluate("savedBootHeader===document.querySelector('.boot-device-value')"), 'VCOM updates must not rebuild identity header'

 # Only the modal receives focus; Escape doesn't alter a focused panel underneath it.
 assert page.locator('#workspace').evaluate('(e)=>e.inert');page.locator('.device-info-footer button:last-child').focus();page.keyboard.press('Tab');assert page.locator('.device-info-close').evaluate('(e)=>e===document.activeElement')
 page.locator('.device-info-footer button:last-child').click();assert not page.locator('#workspace').evaluate('(e)=>e.inert')
 page.screenshot(path=str(out/'05-main-fw-only.png'))
 partial={**binfo,'revision':3,'bootStartSeen':False,'incomplete':True};page.evaluate('data=>testPush({bootInfo:data,busy:true,runningRecipe:true})',partial);page.click('#device-info');assert page.locator('.device-info-state').inner_text()=='信息不完整';assert page.locator('#run-state').inner_text()=='正在执行';page.keyboard.press('Escape')
 assert page.evaluate('JSON.stringify([...fields].map(([k,e])=>[k,e.type==="checkbox"?e.checked:e.value]))')==initial
 # Session reset ignores stale dictionaries even if a malformed late snapshot retains fields.
 disconnected={**a,'revision':4,'session':2,'connected':False};page.evaluate('data=>testPush({bootInfo:data})',disconnected);assert not page.locator('.boot-device-meta').is_visible();page.click('#device-info');assert page.locator('.device-info-empty-title').is_visible();page.keyboard.press('Escape')
 page.evaluate('data=>testPush({bootInfo:data,busy:false,runningRecipe:false})',{**a,'revision':5,'session':3})
 for theme in ['blue','dark','warm','graphite']:
  select_setting(page,'#theme',theme);page.click('#device-info');assert page.locator('.device-info-dialog').is_visible();page.screenshot(path=str(out/('dialog-'+theme+'.png')));page.keyboard.press('Escape')
 select_setting(page,'#theme','dark');select_setting(page,'#font-scale','large');page.set_viewport_size({'width':1280,'height':900});page.wait_for_timeout(150)
 assert page.locator('.boot-device-meta').evaluate('(e)=>{const r=e.getBoundingClientRect(),bar=e.closest(".topbar"),right=bar.querySelector(".top-right").getBoundingClientRect();return bar.classList.contains("boot-meta-wrapped")?r.top>=right.top:r.right<=right.left+1;}')
 assert page.locator('.boot-device-value').evaluate_all('(nodes)=>nodes.every(e=>e.scrollWidth<=e.clientWidth+1)')
 assert page.locator('.boot-device-meta').bounding_box()['y']>=page.locator('#device-info').bounding_box()['y']
 page.screenshot(path=str(out/'06-narrow-large-font.png'));page.click('#device-info');assert page.locator('.device-info-dialog').bounding_box()['width']<=1280;page.keyboard.press('Escape')
 assert page.evaluate('testRequests.length')==requests, page.evaluate('testRequests')
 for width in [1280,1536,1920]:
  page.set_viewport_size({'width':width,'height':980});page.wait_for_timeout(80)
  credit=page.locator('.topbar .brand span');assert credit.is_visible() and credit.inner_text()=='Design by Wuhao Studio'
  assert credit.evaluate('(e)=>e.getBoundingClientRect().right<=document.querySelector(".top-right").getBoundingClientRect().left'), 'studio credit must not overlap right controls'
 page.evaluate('testPush({serialConnected:true})')
 page.click('#device-info')
 page.click('.device-info-read')
 assert page.locator('.device-info-read-status').inner_text()=='读取中…'
 assert page.evaluate('testRequests.at(-1).operation')=='serial.readDeviceInfo'
 page.evaluate('data=>testPush({bootInfo:data})',{**a,'session':3,'configReads':1,'fields':{**a['fields'],'fw':'READBACK_FW'}})
 assert page.locator('.device-info-read-status').inner_text()=='已更新设备信息。'
 assert 'READBACK_FW' in page.locator('.device-info-content').inner_text()
 assert not errors,errors;browser.close()
print('PASS native parser JSON -> metadata/dialog, missing fields and zeros, no-info guidance, live updates, no device requests or parameter changes, busy viewing, focus/escape, four themes and narrow/large-font wrapping')
