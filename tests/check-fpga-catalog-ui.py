"""Verify user pattern groups, ordering, persistence, and production click dispatch."""
import argparse
from pathlib import Path
from playwright.sync_api import expect

parser = argparse.ArgumentParser()
parser.add_argument('--screenshots', type=Path)
args = parser.parse_args()
fixture = Path(__file__).with_name('check-web-ui.py').resolve()
scope = {'__file__': str(fixture)}
(fixture.parents[1] / 'artifacts').mkdir(exist_ok=True)
exec(fixture.read_text().split('with sync_playwright() as p:', 1)[0], scope)

def check_contrast(control):
    contrast = control.evaluate(r'''control => {
          const root = document.documentElement;
          const originalTheme = root.dataset.theme;
          const originalTransition = control.style.transition;
          control.style.transition = 'none';
          function luminance(color) {
            const channels = color.match(/\d+/g).slice(0, 3).map(value => Number(value) / 255)
              .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
            return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
          }
          const results = {};
          for (const theme of ['dark', 'ocean', 'blue', 'warm', 'graphite']) {
            root.dataset.theme = theme;
            const style = getComputedStyle(control);
            const fg = luminance(style.color), bg = luminance(style.backgroundColor);
            results[theme] = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
          }
          if (originalTheme === undefined) delete root.dataset.theme;
          else root.dataset.theme = originalTheme;
          control.style.transition = originalTransition;
          return results;
        }''')
    assert all(ratio >= 4.5 for ratio in contrast.values()), contrast


with scope['sync_playwright']() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 1600, 'height': 1000})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('https://electest.local/**', lambda r: r.fulfill(
        path=scope['assets'] / r.request.url.removeprefix('https://electest.local/').split('?')[0]))
    page.add_init_script(scope['bootstrap'])
    page.goto('https://electest.local/index.html')
    page.wait_for_function('testRequests.some(r => r.operation === "project.load")')
    panel = page.locator('#patterns')
    open_organizer = panel.get_by_role('button', name='整理图案')
    cards = panel.locator('#pattern-grid .pattern-card')
    original = cards.evaluate_all('(cards)=>cards.map(card=>card.dataset.patternId)')
    labels = cards.evaluate_all('(cards)=>cards.map(card=>card.lastElementChild.textContent)')
    assert len(original) == len(set(original)) == 44
    assert not open_organizer.is_visible()
    panel.locator('[data-expand]').click()
    open_organizer.click()
    organizer = page.get_by_role('dialog', name='整理图案')
    category = organizer.get_by_label('整理分类')
    listing = organizer.get_by_role('list', name='图案顺序')

    listing.get_by_role('button', name=labels[1], exact=True).click()
    organizer.get_by_role('button', name='上移', exact=True).click()
    assert listing.get_by_role('button').all_text_contents()[:2] == [labels[1], labels[0]]
    organizer.get_by_role('button', name='新增分类').click()
    page.get_by_role('textbox', name='新增图案分类').fill('色度校准')
    page.locator('.pe-discard-dialog').get_by_role('button', name='确认').click()
    expect(category).to_have_value('色度校准')
    category.select_option('常用')

    moved = ['pictureBox10', original[1]]
    assert moved[0] != moved[1]
    for pattern_id in moved:
        name = labels[original.index(pattern_id)]
        listing.get_by_role('button', name=name, exact=True).click()
        organizer.get_by_label('目标分类').select_option('色度校准')
        organizer.get_by_role('button', name='移动', exact=True).click()
        assert category.input_value() == '色度校准'
        if pattern_id != moved[-1]:
            category.select_option('常用')
    organizer.get_by_role('button', name='上移', exact=True).click()
    organizer.get_by_role('button', name='重命名', exact=True).click()
    page.get_by_role('textbox', name='重命名分类').fill('实测常用')
    page.locator('.pe-discard-dialog').get_by_role('button', name='确认').click()
    expect(category).to_have_value('实测常用')
    check_contrast(organizer.get_by_role('button', name='保存', exact=True))
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
        organizer.screenshot(path=str(args.screenshots / 'pattern-library-organizer.png'))
    organizer.get_by_role('button', name='保存', exact=True).click()
    assert cards.evaluate_all('(cards)=>cards.map(card=>card.dataset.patternId)') == moved[::-1]
    panel.locator('[data-expand]').click()
    assert not open_organizer.is_visible()
    assert cards.evaluate_all('(cards)=>cards.map(card=>card.dataset.patternId)') == moved[::-1]
    rgb_inputs = panel.locator('.fpga-solid-params input').all()[:3]
    assert len(rgb_inputs) == 3
    for field in rgb_inputs:
        assert field.evaluate('''input => {
          const style = getComputedStyle(input);
          const text = document.createElement('canvas').getContext('2d');
          text.font = [style.fontSize, style.fontFamily].join(' ');
          return style.appearance === 'textfield' && input.clientWidth -
            parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) >= text.measureText('255').width;
        }''')
    if args.screenshots:
        panel.screenshot(path=str(args.screenshots / 'pattern-library-custom-main.png'))

    page.reload()
    page.wait_for_function('testRequests.some(r => r.operation === "project.load")')
    panel.get_by_role('button', name='实测常用', exact=True).click()
    assert cards.evaluate_all('(cards)=>cards.map(card=>card.dataset.patternId)') == moved[::-1]
    writes = 'testRequests.filter(r=>r.operation.startsWith("pattern.")||r.operation==="serial.send")'
    assert page.evaluate(writes) == []
    panel.locator('[data-pattern-id=pictureBox10]').click()
    page.wait_for_function(writes+'.length===1')
    assert page.evaluate(writes)[0]['args']['pattern'] == 'pictureBox10'

    panel.locator('[data-expand]').click()
    open_organizer.click()
    listing.get_by_role('button', name=labels[original.index(moved[0])], exact=True).click()
    organizer.get_by_role('button', name='上移', exact=True).click()
    organizer.get_by_role('button', name='取消', exact=True).click()
    assert cards.evaluate_all('(cards)=>cards.map(card=>card.dataset.patternId)') == moved[::-1]

    panel.get_by_role('button', name='常用', exact=True).click()
    params = panel.locator('#fpga-details')

    def save_pattern(name, expected_frame, screenshot=None):
        before = len(page.evaluate(writes))
        assert params.locator('code').inner_text() == expected_frame
        params.get_by_role('button', name='另存为图案').click()
        save_dialog = page.get_by_role('dialog', name='另存为图案')
        name_input = save_dialog.get_by_label('图案名称')
        name_input.fill(name)
        check_contrast(name_input)
        check_contrast(save_dialog.get_by_role('button', name='保存', exact=True))
        save_dialog.get_by_label('保存分类').select_option('实测常用')
        if args.screenshots and screenshot:
            save_dialog.screenshot(path=str(args.screenshots / screenshot))
        save_dialog.get_by_role('button', name='保存', exact=True).click()
        expect(panel.get_by_role('button', name=name, exact=True)).to_be_visible()
        assert len(page.evaluate(writes)) == before
        assert params.locator('code').inner_text() == expected_frame

    panel.locator('[data-pattern-id="preset.r100"]').click()
    params.get_by_label('R', exact=True).fill('62')
    params.get_by_label('G', exact=True).fill('62')
    rgb_frame = 'AA 02 00 00 00 3E 00 3E 00 00 0F 00 12 48'
    save_pattern('RG 62', rgb_frame)
    params.get_by_label('纯色灰阶').fill('32')
    gray_frame = 'AA 02 00 00 00 20 00 20 00 20 0F 00 12 48'
    save_pattern('纯灰 32', gray_frame)
    panel.get_by_role('button', name='常用', exact=True).click()
    panel.locator('[data-pattern-id=pictureBox3]').click()
    params.get_by_label('背景灰阶').fill('64')
    crosstalk_frame = 'AA 02 00 01 00 40 0F 00 12 48'
    if args.screenshots:
        panel.screenshot(path=str(args.screenshots / 'pattern-library-expanded-parameters.png'))
    save_pattern('Crosstalk 黑框 · 灰阶 64', crosstalk_frame, 'pattern-save-as.png')
    panel.get_by_role('button', name='Flicker 和重载', exact=True).click()
    panel.locator('[data-pattern-id="fpga:119"]').click()
    params.get_by_label('灰阶', exact=True).fill('96')
    flicker_frame = 'AA 02 00 3B 00 00 00 60 00 00 0F 00 12 48'
    save_pattern('Flicker G · 灰阶 96', flicker_frame)
    panel.get_by_role('button', name='常用', exact=True).click()
    panel.locator('[data-pattern-id=pictureBox32]').click()
    expect(params.get_by_role('button', name='另存为图案')).to_have_count(0)
    panel.get_by_role('button', name='实测常用', exact=True).click()
    open_organizer.click()
    listing.get_by_role('button', name='Crosstalk 黑框 · 灰阶 64', exact=True).click()
    organizer.get_by_role('button', name='上移', exact=True).click()
    organizer.get_by_role('button', name='保存', exact=True).click()

    page.reload()
    page.wait_for_function('testRequests.some(r => r.operation === "project.load")')
    panel.get_by_role('button', name='实测常用', exact=True).click()
    assert cards.evaluate_all('(cards)=>cards.slice(-4).map(card=>card.lastElementChild.textContent)') == [
        'RG 62', 'Crosstalk 黑框 · 灰阶 64', '纯灰 32', 'Flicker G · 灰阶 96']
    for name, frame in [('RG 62', rgb_frame), ('纯灰 32', gray_frame),
                        ('Flicker G · 灰阶 96', flicker_frame), ('Crosstalk 黑框 · 灰阶 64', crosstalk_frame)]:
        before = len(page.evaluate(writes))
        panel.get_by_role('button', name=name, exact=True).click()
        page.wait_for_function(writes + f'.length==={before + 1}')
        request = page.evaluate(writes)[-1]
        assert request['operation'] == 'serial.send'
        assert request['args']['fields']['serial.send'] == frame
    if args.screenshots:
        panel.screenshot(path=str(args.screenshots / 'pattern-library-saved-variants.png'))
    assert not errors, errors
    print('PASS pattern groups and ordering, save RGB/gray/Crosstalk/Flicker variants, persistence, and exact one-click device frames')
