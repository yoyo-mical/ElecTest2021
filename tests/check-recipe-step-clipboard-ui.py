"""Verify step-table copy and paste, including scan configuration and Goto targets."""
import argparse
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--screenshots', type=Path)
args = parser.parse_args()
fixture = Path(__file__).with_name('check-web-ui.py').resolve()
scope = {'__file__': str(fixture)}
(fixture.parents[1] / 'artifacts').mkdir(exist_ok=True)
exec(fixture.read_text().split('with sync_playwright() as p:', 1)[0], scope)

with scope['sync_playwright']() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 1600, 'height': 1000})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('https://electest.local/**', lambda route: route.fulfill(
        path=scope['assets'] / route.request.url.removeprefix('https://electest.local/').split('?')[0]))
    page.add_init_script(scope['bootstrap'])
    page.goto('https://electest.local/index.html')
    page.wait_for_function('testRequests.some(r => r.operation === "project.load")')
    page.evaluate("""() => {
      const script='//VCOM\\n102 Vcom1\\n103 Vcom2\\n//ENDVCOM';
      const axes=['Vcom1','Vcom2'].map(name=>({block:'VCOM',name,selected:true,kind:'扫描',start:'01',end:'02',step:'01',gray:false}));
      const scan=ElecCode.scanStep({axes,rows:[[1,1],[2,2]],time:300,metric:'Flicker',applyBest:true,
        settings:{kind:'multi',mode:'分段扫描',script,axes,segments:[{mode:'同步步进',axes}],pattern:'纯色灰'}},ElecCode.parse(script),{});
      const recipe=['Pattern 00 00 7F 7F 7F',scan,'Goto 2 2','Lv','Flicker','Goto 5 1','Save D:\\\\Measurements'].join('\\n');
      openProjectEditor({selected:'Vcom 示例',path:'project-config.json',
        tables:[[['Vcom 示例']],[['Vcom 示例','VCOM','',script]],[['Vcom 示例','步骤复制示例','VCOM',recipe],['Vcom 示例','另一份 Recipe','','Lv']]],
        combine:codes=>codes.map(code=>code[3]).join('\\n'),save:tables=>{window.savedTables=tables;}});
    }""")
    editor = page.locator('.project-editor')
    editor.get_by_role('button', name='测试 Recipe').click()
    sheet = editor.get_by_role('table', name='配方步骤', exact=True)
    rows = sheet.locator('tbody tr')
    body = editor.locator('textarea[aria-label="原文"]')
    menu = editor.get_by_role('menu', name='步骤操作')

    rows.nth(1).click()
    rows.nth(2).click(modifiers=['Shift'])
    assert sheet.locator('tr.selected').count() == 2
    rows.nth(1).click(button='right')
    assert menu.get_by_role('menuitem', name='复制步骤').is_enabled()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
        editor.screenshot(path=str(args.screenshots / 'recipe-step-copy-menu.png'))
    menu.get_by_role('menuitem', name='复制步骤').click()

    rows.nth(3).click(button='right')
    menu.get_by_role('menuitem', name='粘贴步骤').click()
    assert rows.count() == 9
    assert sheet.locator('tr.selected').count() == 2
    lines = body.input_value().splitlines()
    assert lines[1] == lines[4]
    assert lines[2] == 'Goto 2 2' and lines[5] == 'Goto 5 2' and lines[7] == 'Goto 7 1'
    if args.screenshots:
        editor.screenshot(path=str(args.screenshots / 'recipe-step-copy-result.png'))

    rows.nth(4).dblclick()
    scan_editor = page.locator('.variable-scan')
    scan_editor.get_by_label('Step Time · ms', exact=True).fill('500')
    scan_editor.get_by_role('button', name='保存修改').click()
    configs = body.evaluate("(el)=>[1,4].map(i=>ElecCode.readStep(el.value.split('\\n')[i]))")
    assert [scan['time'] for scan in configs] == [300, 500]
    assert configs[1]['values'] == configs[0]['values'] and configs[1]['applyBest']

    rows.nth(7).click()
    rows.nth(7).press('Control+c')
    rows.nth(0).click()
    rows.nth(0).press('Control+v')
    assert rows.count() == 9
    assert 'Goto' in editor.locator('output').inner_text()
    rows.nth(3).click()
    rows.nth(3).press('Control+c')
    rows.last.click()
    rows.last.press('Control+v')
    assert rows.count() == 10 and body.input_value().splitlines()[-1] == 'Lv'

    editor.get_by_role('button', name='保存 Recipe', exact=True).click()
    page.wait_for_function('!!window.savedTables')
    editor.get_by_role('button', name='另一份 Recipe', exact=True).click()
    assert rows.count() == 1
    rows.first.click(button='right')
    assert menu.get_by_role('menuitem', name='粘贴步骤').is_disabled()
    menu.press('Escape')
    assert editor.is_visible() and not menu.is_visible()
    assert not errors, errors
    print('PASS multi-step paste, independent scan editing, Goto remapping, keyboard shortcuts, and Recipe-local clipboard')
