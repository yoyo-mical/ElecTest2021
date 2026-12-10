"""Exercise the desktop recipe cursor against hosted state messages."""
from pathlib import Path

fixture = Path(__file__).with_name('check-web-ui.py').resolve()
scope = {'__file__': str(fixture)}
(fixture.parents[1] / 'artifacts').mkdir(exist_ok=True)
exec(fixture.read_text().split('with sync_playwright() as p:', 1)[0], scope)

with scope['sync_playwright']() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 1600, 'height': 900})
    page.route('https://electest.local/**', lambda r: r.fulfill(
        path=scope['assets'] / r.request.url.removeprefix('https://electest.local/').split('?')[0]))
    page.add_init_script(scope['bootstrap'])
    page.goto('https://electest.local/index.html')
    page.wait_for_function('testRequests.some(r => r.operation === "project.load")')
    page.locator('#recipe [data-expand]').click()
    page.locator('#table-mode').click()
    page.evaluate("""() => testPush({recipe:Array.from({length:60}, (_,i)=>'DelayMs '+(500+i)).join('\\n')})""")
    page.locator('#recipe-rows tr').first.click()

    page.evaluate('testPush({busy:true,runningRecipe:true,currentLine:48})')
    cursor = page.locator('#recipe-rows tr[aria-current=step]')
    assert cursor.locator('td').first.inner_text() == '49'
    assert cursor.locator('td').last.inner_text() == '执行中'
    assert page.locator('#recipe-rows tr.selected td').first.inner_text() == '1'
    page.wait_for_function("""() => {
      const wrap=document.querySelector('#recipe-table');
      const row=document.querySelector('#recipe-rows tr.current');
      return wrap.scrollTop>0 && row.getBoundingClientRect().bottom<=wrap.getBoundingClientRect().bottom+1;
    }""")

    page.evaluate('testPush({currentLine:3,paused:true,pauseRequested:true})')
    assert cursor.locator('td').first.inner_text() == '4'
    assert cursor.locator('td').last.inner_text() == '已暂停'
    page.wait_for_function("""() => {
      const wrap=document.querySelector('#recipe-table');
      const row=document.querySelector('#recipe-rows tr.current');
      return row.getBoundingClientRect().top>=wrap.getBoundingClientRect().top+
        wrap.querySelector('thead').getBoundingClientRect().height-1;
    }""")
    page.evaluate('testPush({busy:false,runningRecipe:false,paused:false})')
    assert cursor.count() == 0
    print('PASS executing row highlight, forward and backward scrolling, pause, and preserved selection')
