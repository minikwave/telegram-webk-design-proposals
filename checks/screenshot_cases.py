"""Capture the actual bilingual product states used in the introduction deck."""
import json
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SHOTS = ROOT / 'screenshots'

def capture(page, name, lang, locators):
    # Crop only the browser viewport. The captured elements retain their original styles.
    boxes = [loc.bounding_box() for loc in locators]
    assert all(boxes), name
    left=max(0,int(min(b['x'] for b in boxes))-8)
    top=max(0,int(min(b['y'] for b in boxes))-8)
    right=min(page.viewport_size['width'],int(max(b['x']+b['width'] for b in boxes))+9)
    bottom=min(page.viewport_size['height'],int(max(b['y']+b['height'] for b in boxes))+9)
    assert bottom>top and right>left
    page.screenshot(path=SHOTS/(name+'-'+lang+'.png'),
                    clip={'x':left,'y':top,'width':right-left,'height':bottom-top},animations='disabled')

def run(browser,lang):
    ko=lang=='ko'
    choose=lambda en,kr:kr if ko else en
    with browser.new_context(locale='ko-KR' if ko else 'en-US',viewport={'width':520,'height':920},
                             device_scale_factor=1.5,color_scheme='dark') as ctx:
        page=ctx.new_page();page.set_default_timeout(6500)
        errors=[];net=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:net.append(r.url) if r.url.startswith(('http:','https:')) else None)
        def start(key,suffix=''):
            page.goto((ROOT/'demo'/(key+'.html')).as_uri()+'?lang='+lang+suffix)
            ctx.set_offline(True)
        def button(en,kr):
            return page.get_by_role('button',name=choose(en,kr),exact=True)
        def shot(name,*locators):capture(page,name,lang,locators)
        start('topics','&sample=document')
        page.locator('.topic-lens-launch').click();page.locator('.topic-lens-primary').first.click()
        chips=page.locator('.topic-lens-chip');chips.nth(3).click()
        query=page.locator('input[type=search]');query.fill('weekend-route')
        widen=button('Search all topics with this term','같은 검색어로 전체 주제 보기')
        expect(widen).to_be_visible()
        shot('topic-recovery',page.locator('.topic-lens-chips'),widen)
        widen.click();expect(query).to_have_value('weekend-route');expect(query).to_be_focused()
        row=page.locator('.topic-lens-result');expect(row).to_have_count(1)
        row.click();expect(page.locator('#map-download')).to_contain_text('weekend-route-map.pdf')
        shot('topic-original',page.locator('#original'))
        page.locator('#dismiss-origin').click();page.locator('.topic-lens-launch').click()
        page.locator('.topic-lens-resume').press('Enter');expect(row).to_be_focused()
        shot('topic-return',query.locator('..'),page.locator('.topic-lens-results'))
        start('follow')
        page.locator('#msg-actions').click();button('Add follow-up','후속 작업 만들기').click()
        title=page.get_by_label(choose('Task title','작업 제목'),exact=True)
        task=choose('Confirm North Gate at 9','9시 북문 집결 확인');title.fill(task)
        due=page.locator('input[type=date]');due.fill('2026-12-04');due.focus()
        for _ in range(4): due.press('ArrowLeft')
        due.press('Delete')
        assert due.evaluate('e=>e.validity.badInput'), 'Expected a partially entered date'
        button('Save follow-up','후속 작업 저장').click();expect(due).to_be_focused()
        expect(due).to_have_attribute('aria-invalid','true');expect(title).to_have_value(task)
        shot('follow-date',title.locator('..'),page.locator('.sourcebound-date-shortcuts'))
        clear=button('No due date','기한 없음');clear.click()
        expect(clear).to_have_attribute('aria-pressed','true');expect(due).not_to_have_attribute('aria-invalid','true')
        button('Save follow-up','후속 작업 저장').click()
        page.locator('.sourcebound-more summary').click();button('Edit','수정').click()
        edited=page.locator('.sourcebound-edit-form input[type=date]')
        edited.fill('10000-01-01');button('Save changes','수정 저장').click()
        expect(edited).to_have_attribute('aria-invalid','true');expect(edited).to_be_focused()
        button('No due date','기한 없음').click();button('Save changes','수정 저장').click()
        button('Mark done','완료 표시').click()
        completed=page.locator('.sourcebound-item[data-status="done"]');expect(completed).to_contain_text(task)
        shot('follow-done',page.locator('dialog header'),completed)
        button('Reopen','다시 열기').click()
        button('Open original','원문 열기').click();expect(page.locator('#source')).to_be_focused()
        shot('follow-original',page.locator('#source'))
        start('bot');page.locator('#open').click()
        scope=page.locator('.authority-lens-scope-change');expect(scope).to_have_count(0)
        button('Disconnect Telegram bot','Telegram 봇 연결 해제').click()
        button('Confirm disconnect','연결 해제 확인').click()
        expect(page.locator('.authority-lens-notice-title')).to_be_visible()
        assert page.evaluate('audit.counts.writes===0 && audit.connected()')
        shot('bot-stopped',page.locator('.authority-lens-dialog'))
        refresh=button('Refresh','새로고침');refresh.click()
        expect(scope).to_have_text(choose('Chat selection changed','대상 채팅 변경됨'))
        expect(page.locator('.authority-lens-removed')).to_contain_text(choose('Reply to Messages','메시지 답장'))
        removed_contrast=page.locator('.authority-lens-removed li').first.evaluate("""node => {
          const rgb = color => color.match(/[\\d.]+/g).slice(0,3).map(Number);
          const luminance = color => rgb(color).map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4)
            .reduce((sum, n, i) => sum + n * [.2126, .7152, .0722][i], 0);
          let surface = node;
          while (surface && getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)') surface = surface.parentElement;
          const values = [luminance(getComputedStyle(node).color), luminance(getComputedStyle(surface).backgroundColor)].sort((a,b) => a-b);
          return (values[1] + .05) / (values[0] + .05);
        }""")
        assert removed_contrast >= 4.5, removed_contrast
        shot('bot-diff',page.locator('.authority-lens-status'))
        refresh.click();expect(scope).to_have_count(0)
        page.evaluate("audit.change('order')");refresh.click();expect(scope).to_have_count(0)
        page.evaluate("audit.change('excluded')");refresh.click();expect(scope).to_have_count(1)
        expect(page.locator('.authority-lens-added')).to_have_count(0)
        expect(page.locator('.authority-lens-removed')).to_have_count(0)
        assert not errors and not net,(errors,net)
        return dict(language=lang,kept_search_term=True,invalid_date_retains_title=True,
                    no_due_date_recovered=True,edit_invalid_date_recovered=True,stale_disconnect_writes=0,chat_membership_change_visible=True,
                    reordered_recipients_ignored=True,recipient_only_change_verified=True,
                    removed_permission_contrast_ratio=round(removed_contrast,2))

if __name__=='__main__':
    SHOTS.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('REVIEW_CHROME'))
        results=[run(browser,lang) for lang in ('ko','en')]
        browser.close()
    (ROOT/'checks/screenshot-results.json').write_text(json.dumps(results,indent=2)+'\n','utf-8')
    print(len(list(SHOTS.glob('*.png'))),'product screenshots')
