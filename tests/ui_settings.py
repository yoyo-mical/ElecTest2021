"""Exercise settings through the visible appearance menu rather than hidden selects."""
def select_setting(page, selector, value):
    menu=page.locator('#appearance-settings')
    if menu.count() and not menu.evaluate('(e)=>e.open'):
        page.locator('#appearance-settings>summary').click()
    result=page.select_option(selector,value)
    if menu.count() and menu.evaluate('(e)=>e.open'):
        page.locator('#appearance-settings>summary').click()
    return result
