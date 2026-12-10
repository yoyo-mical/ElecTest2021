"""Check template Code matching and saved references across project names."""
import json
from pathlib import Path
from playwright.sync_api import expect

fixture = Path(__file__).with_name('check-web-ui.py').resolve()
scope = {'__file__': str(fixture)}
exec(fixture.read_text().split('with sync_playwright() as p:', 1)[0], scope)
root = fixture.parents[1]
target = 'G6_STD_21.5_4IC'
source = 'G5.5_AEBU-STLA_14.46_Tpmux'
bundled = json.loads((root / 'Testplan/project-config.json').read_text(encoding='utf-8-sig'))['tables']
codes = [row for row in bundled[1] if row[0] == target]
tables = [[[target], [source]], [
    *codes,
    [source, 'vcom调整', '', '//VCOM\n100 VCOM\n//ENDVCOM'],
    [source, 'CKH调整', '', '//CKH\n101 CKH\n//ENDCKH'],
    [source, 'CKV调整', '', '//CKV\n102 CKV\n//ENDCKV'],
], [
    [target, 'Gamma', 'VCOM', 'VCOM 01 03 01 1'],
    [source, 'Gamma', 'vcom调整', 'VCOM 01 03 01 1\nGamma 01 1'],
    [source, '15vcom', 'vcom调整', 'VCOM 01 03 01 1'],
    [source, 'chargtime', 'vcom调整; CKH调整', 'VCOM 01 03 01 1\nCKH 01 03 01 1'],
    [source, '缺少 CKV', 'CKV调整', 'CKV 01 03 01 1'],
    [source, '内嵌扫描', 'vcom调整', 'ScopedScan 300 Flicker e30='],
]]

with scope['sync_playwright']() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page()
    page.route('https://electest.local/**', lambda route: route.fulfill(
        path=scope['assets'] / route.request.url.removeprefix('https://electest.local/').split('?')[0]))
    page.add_init_script(scope['bootstrap'])
    page.goto('https://electest.local/index.html')
    page.wait_for_function('testRequests.some(r => r.operation === "project.load")')

    def open_templates(config):
        page.evaluate(r"""([selected, tables]) => openProjectEditor({
          selected, tables, path:'project-config.json',
          combine: rows=>rows.map(row=>ElecCode.projectSource(row[1],row[3])).join('\n'),
          save: next=>{window.savedTables=next;}
        })""", [target, config])
        editor = page.locator('.project-editor:not(.pe-template-dialog)')
        editor.get_by_role('button', name='测试 Recipe').click()
        editor.get_by_role('button', name='从模板添加').click()
        dialog = page.get_by_role('dialog').filter(has=page.get_by_role('heading', name='从模板添加 Recipe'))
        dialog.get_by_role('combobox').select_option(source)
        return editor, dialog

    editor, dialog = open_templates(tables)
    expect(dialog.get_by_text('匹配 Code：vcom调整 → VCOM、CKH调整 → CKH', exact=True)).to_be_visible()
    expect(dialog.get_by_role('checkbox', name='缺少 CKV')).to_be_disabled()
    expect(dialog.get_by_role('checkbox', name='内嵌扫描')).to_be_disabled()
    dialog.get_by_role('textbox', name='Gamma 添加名称').fill('Gamma 模板')
    dialog.get_by_role('button', name='全选可添加项').click()
    assert dialog.get_by_role('checkbox', checked=True).count() == 3
    dialog.get_by_role('button', name='添加到当前项目').click()
    page.wait_for_function('!!window.savedTables')
    saved = page.evaluate('window.savedTables')
    assert saved[1] == tables[1]
    assert [(row[1], row[2]) for row in saved[2] if row[0] == target] == [
        ('Gamma', 'VCOM'), ('Gamma 模板', 'VCOM'), ('15vcom', 'VCOM'), ('chargtime', 'VCOM; CKH')
    ]

    editor.get_by_role('button', name='关闭', exact=True).click()
    duplicate = next(row for row in codes if row[1] == 'VCOM').copy()
    duplicate[1] = 'VCOM 第二版'
    tables[1].append(duplicate)
    _, dialog = open_templates(tables)
    expect(dialog.get_by_text('有多个匹配 Code：vcom调整（VCOM、VCOM 第二版）', exact=True)).to_have_count(3)
    expect(dialog.get_by_role('checkbox', name='15vcom')).to_be_disabled()
    print('PASS cross-project code aliases use target references, with missing, ambiguous, and embedded codes blocked')
