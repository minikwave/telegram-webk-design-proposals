"""Run offline interaction checks with Chromium, installed Chrome/Edge, or Firefox."""
import argparse
import json
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]

def cases(browser, ko, width, theme, evidence=None):
    lang = 'ko' if ko else 'en'
    copy = lambda en, kr:kr if ko else en
    with browser.new_context(viewport={'width':width,'height':820}, locale=lang, color_scheme=theme) as ctx:
        page = ctx.new_page(); errors=[]; network=[]
        page.on('pageerror',lambda exc:errors.append(str(exc)))
        page.on('request',lambda req:network.append(req.url) if req.url.startswith(('http:','https:')) else None)
        def open_sample(name,extra=''):
            print(f'STEP {name} · {lang} · {width}px · {theme}',flush=True)
            page.goto((ROOT/'demo'/(name+'.html')).as_uri()+'?lang='+lang+extra)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        def button(en,kr):
            return page.get_by_role('button',name=copy(en,kr),exact=True)
        def capture(feature):
            if evidence:
                evidence.mkdir(parents=True,exist_ok=True)
                page.screenshot(path=evidence/f'{feature}-{lang}-{width}-{theme}.png',animations='disabled')
        open_sample('bot')
        ctx.set_offline(True)
        page.locator('#open').click()
        added=page.locator('.authority-lens-added'); removed=page.locator('.authority-lens-removed')
        expect(added).to_have_count(0);expect(removed).to_have_count(0)
        button('Disconnect Telegram bot','Telegram 봇 연결 해제').click()
        button('Confirm disconnect','연결 해제 확인').click()
        expect(page.locator('.authority-lens-notice-title')).to_have_text(copy('Disconnect stopped','연결 해제를 중단했습니다'))
        assert page.evaluate('audit.counts.writes===0 && audit.connected()')
        refresh=button('Refresh','새로고침');refresh.click()
        expect(added.locator('..')).to_contain_text(copy('Transfer Stars','Stars 전송'))
        expect(removed).to_contain_text(copy('Reply to Messages','메시지 답장'))
        expect(removed.locator('li')).to_have_count(1)
        capture('bot-rights')
        refresh.click();expect(removed).to_have_count(0);expect(added).to_have_count(0)
        page.evaluate("audit.change('replacement')");refresh.click()
        expect(button('Disconnect Telegram bot','Telegram 봇 연결 해제')).to_be_disabled()
        expect(removed).to_have_count(0);expect(added).to_have_count(0)
        # Independently verify that an unchanged connection can still be disconnected.
        open_sample('bot');page.locator('summary').click();page.locator('#mode').select_option('ordinary');page.locator('#open').click()
        button('Disconnect Telegram bot','Telegram 봇 연결 해제').click();button('Confirm disconnect','연결 해제 확인').click()
        expect(page.locator('.authority-lens-status')).to_contain_text(copy('disconnected and verified','해제를 재확인했습니다'))
        assert page.evaluate('audit.counts.writes===1 && !audit.connected()')
        open_sample('topics','&sample=document')
        page.locator('.topic-lens-launch').click();page.locator('.topic-lens-primary').first.click()
        q=page.locator('input[type=search]');q.fill('weekend-route')
        rows=page.locator('.topic-lens-result');expect(rows).to_have_count(1)
        mid=rows.first.get_attribute('data-topic-mid');rows.first.click()
        with page.expect_download() as event:page.locator('#map-download').click()
        download=event.value
        assert download.suggested_filename=='weekend-route-map.pdf'
        assert download.path().read_bytes()==(ROOT/'checks/weekend-route-map.pdf').read_bytes()
        page.locator('#dismiss-origin').click();page.locator('.topic-lens-launch').click();page.locator('.topic-lens-resume').press('Enter')
        expect(q).to_have_value('weekend-route');expect(rows.first).to_be_focused()
        assert rows.first.get_attribute('data-topic-mid')==mid
        assert rows.first.evaluate("el=>getComputedStyle(el).outlineStyle!=='none'")
        capture('topics-return')
        open_sample('follow')
        page.locator('#msg-actions').click();button('Add follow-up','후속 작업 만들기').click()
        name=copy('Confirm North Gate','북문에서 만날지 확인')
        page.get_by_label(copy('Task title','작업 제목'),exact=True).fill(name)
        button('Save follow-up','후속 작업 저장').click();button('Mark done','완료 표시').click()
        page.reload();page.locator('#chat-actions').click();button('Follow-ups in this chat','이 대화의 후속 작업').click()
        expect(page.locator('.sourcebound-item[data-status="done"]')).to_contain_text(name)
        button('Reopen','다시 열기').click();expect(page.locator('.sourcebound-item[data-status="open"]')).to_contain_text(name)
        capture('follow-reopened')
        button('Open original','원문 열기').click();expect(page.locator('#source')).to_be_focused()
        assert not errors and not network,(errors,network)
        return dict(language=lang,width=width,theme=theme,browser_version=browser.version,
                    user_agent=page.evaluate('navigator.userAgent'),stale_writes=0,ordinary_writes=1,
                    granted_and_revoked_displayed=True,repeat_clears_diff=True,replacement_blocks_write=True,
                    file_download_matches=True,focus_ring_restored=True,task_survives_tab_reload=True,
                    task_reopened_original_focused=True,script_errors=errors,external_requests=network)

if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=('chromium', 'chrome', 'msedge', 'firefox'), default='chromium')
    parser.add_argument('--evidence',type=Path)
    parser.add_argument('--results',type=Path)
    args=parser.parse_args()
    engine=args.browser
    with sync_playwright() as pw:
        print('STEP browser launch',flush=True)
        if engine == 'firefox':
            browser = pw.firefox.launch()
        elif engine in ('chrome', 'msedge'):
            browser = pw.chromium.launch(channel=engine)
        else:
            browser = pw.chromium.launch(executable_path=os.getenv('REVIEW_CHROME'))
        results=[]
        try:
            for case in [(False,480,'light'),(True,320,'dark'),(False,1280,'dark')]:
                print('STEP browser context',flush=True)
                results.append(cases(browser,*case,args.evidence))
        finally:
            browser.close()
    filename = 'regression-results.json' if engine == 'chromium' else engine+'-results.json'
    (args.results or ROOT/'checks'/filename).write_text(json.dumps(results,indent=2)+'\n',encoding='utf-8')
    print(engine,len(results),'configurations passed')
