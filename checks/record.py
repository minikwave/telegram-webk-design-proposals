"""Exercise the delivered English samples and record their real browser interactions."""
import html
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'media'
FILMS = {
    'bot': ('Business bot access', 'bot.html?lang=en'),
    'topics': ('Personal topics', 'topics.html?lang=en&sample=document'),
    'follow': ('Message follow-ups', 'follow.html?lang=en'),
}
STAGE = """<!doctype html><html lang="en"><meta charset="utf-8">
<style>*{box-sizing:border-box}body{margin:0;background:#060810;color:#fff;font:24px/1.3 "Segoe UI",sans-serif}
header{height:72px;padding:0 22px;display:flex;align-items:center;justify-content:space-between}
header b{font-size:26px}header span{color:#a9c5ff;font-size:18px}
main{position:relative;width:720px;height:930px;overflow:hidden;background:#0a0e18}
iframe{width:480px;height:620px;border:0;transform:scale(1.5);transform-origin:top left}
footer{height:118px;padding:16px 23px 13px;border-top:4px solid #060810;display:flex;align-items:center}
footer:has(strong:not(:empty)){border-top-color:#3871ff}
footer strong{font-size:30px;font-weight:600;max-width:680px}</style>
<header><b>TITLE</b><span>Web K · Local sample</span></header>
<main><iframe src="SOURCE" title="Interactive Web K sample"></iframe></main>
<footer><strong id="caption"></strong></footer></html>"""

def show_topics(f, cue, hold):
    rows = f.locator('.topic-lens-result')
    cue('Find the route map in this group.'); hold(1350)
    f.locator('.topic-lens-launch').click(); hold(650)
    f.locator('.topic-lens-primary').first.click()
    expect(rows).to_have_count(8)
    f.locator('.topic-lens-chip').nth(3).click()
    q = f.locator('input[type=search]')
    cue('Search by filename, even without a caption.')
    q.press_sequentially('weekend-route', delay=80)
    widen=f.get_by_role('button',name='Search all topics with this term',exact=True)
    expect(widen).to_be_visible()
    cue('A different topic has the file. Keep the search term.'); hold(1300); widen.click()
    expect(rows).to_have_count(1); expect(rows.first).to_contain_text('weekend-route-map.pdf'); hold(1650)
    message_id = int(rows.first.get_attribute('data-topic-mid'))
    rows.first.click()
    expect(f.locator('#map-download')).to_contain_text('weekend-route-map.pdf')
    assert not f.locator('#origin-text').inner_text()
    assert f.locator('body').evaluate('()=>testHost.jumps.at(-1).lastMsgId') == message_id
    cue('Open the same PDF in its original message.'); hold(2300)
    f.locator('#dismiss-origin').click(); hold(500)
    f.locator('.topic-lens-launch').click()
    cue('Return to the result you were reading.'); hold(1250)
    f.locator('.topic-lens-resume').focus(); f.locator('.topic-lens-resume').press('Enter')
    expect(q).to_have_value('weekend-route'); expect(rows.first).to_be_focused()
    assert int(rows.first.get_attribute('data-topic-mid')) == message_id
    expect(rows.first).to_contain_text('Last opened')
    cue('Same search. Same file selected.'); hold(2750)
    return {'restored_query':'weekend-route', 'restored_focused_message':message_id,'captionless_pdf':True}

def show_follow(f, cue, hold):
    button = lambda name:f.get_by_role('button',name=name,exact=True)
    cue('Keep one message as a private task.'); hold(1400)
    f.locator('#msg-actions').click(); hold(950); button('Add follow-up').click()
    cue('Give the task a name.')
    title = f.get_by_label('Task title',exact=True); title.fill(''); title.press_sequentially('Confirm North Gate at 9',delay=55)
    button('Tomorrow').click();hold(650)
    cue('Remove the due date and keep the task title.');button('No due date').click();hold(1050)
    hold(850); button('Save follow-up').click()
    expect(f.locator('.sourcebound-task-title')).to_have_text('Confirm North Gate at 9')
    cue('Mark the task done.'); hold(1050); button('Mark done').click()
    expect(f.locator('.sourcebound-item[data-status="done"]')).to_be_visible(); hold(1700)
    cue('Plans changed? Reopen that same task.'); button('Reopen').click()
    expect(f.locator('.sourcebound-item[data-status="open"]')).to_be_visible(); hold(1600)
    cue('Jump back to the message about North Gate.'); button('Open original').click()
    expect(f.locator('#source')).to_be_focused();expect(f.locator('#source')).to_contain_text('North Gate');hold(2100)
    return {'done_then_reopened':True,'original_message_focused':True,'source_text_contains':'North Gate'}

def show_bot(f, cue, hold):
    button = lambda name:f.get_by_role('button',name=name,exact=True)
    cue('Review what this connected bot can do.'); hold(850)
    f.locator('#open').click()
    expect(f.locator('.authority-lens-status')).to_contain_text('Reply to Messages')
    expect(f.locator('.authority-lens-removed')).to_have_count(0); hold(1600)
    cue('Request a disconnect.'); button('Disconnect Telegram bot').click();hold(1450)
    button('Confirm disconnect').click()
    expect(f.locator('.authority-lens-notice-title')).to_have_text('Disconnect stopped')
    assert f.locator('body').evaluate('()=>audit.counts.writes')==0
    assert f.locator('body').evaluate('()=>audit.connected()')
    cue('Access changed. The bot stays connected.');hold(2250)
    button('Refresh').click(); new=f.locator('.authority-lens-added'); old=f.locator('.authority-lens-removed')
    expect(new).to_have_count(1);expect(new.locator('..')).to_contain_text('Transfer Stars')
    expect(old).to_contain_text('Reply to Messages'); old.scroll_into_view_if_needed()
    expect(f.locator('.authority-lens-scope-change')).to_have_text('Chat selection changed')
    cue('The selected chats changed, too.');hold(1250)
    cue('Transfer Stars was added. Reply permission was removed.');hold(3000)
    return {'disconnect_writes':0,'still_connected':True,'added':'Transfer Stars','removed':'Reply to Messages'}

def record(browser, key, folder):
    title, target = FILMS[key]
    name, _, query = target.partition('?')
    pagefile = folder/(key+'.html')
    uri = (ROOT/'demo'/name).as_uri()+'?'+query
    pagefile.write_text(STAGE.replace('TITLE',title).replace('SOURCE',html.escape(uri,quote=True)),encoding='utf-8')
    ctx=browser.new_context(viewport={'width':720,'height':1120}, color_scheme='dark',locale='en-US',
        record_video_dir=str(folder),record_video_size={'width':720,'height':1120})
    p=ctx.new_page(); errors=[]; external=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda r:external.append(r.url) if r.url.startswith(('https:','http:')) else None)
    p.goto(pagefile.as_uri());f=p.frame_locator('iframe')
    expect(f.locator('body')).to_be_visible();ctx.set_offline(True)
    started=time.monotonic()
    cue=lambda line:p.locator('#caption').evaluate('(el,text)=>el.textContent=text',line)
    result={'bot':show_bot,'topics':show_topics,'follow':show_follow}[key](f,cue,lambda ms:p.wait_for_timeout(round(ms*1.30)))
    elapsed=time.monotonic()-started
    video=p.video;ctx.close();raw=folder/(key+'.webm');video.save_as(raw)
    assert not errors and not external,(errors,external)
    strip=subprocess.check_output(['ffmpeg','-v','error','-i',str(raw),'-vf',
        'fps=25,crop=16:2:24:1002,scale=1:1','-f','rawvideo','-pix_fmt','rgb24','-'])
    # The footer border appears with the first caption. Find it in the recording
    # itself so startup and the encoder's final held frame cannot shift the cut.
    first=next(i//3 for i in range(0,len(strip),3)
               if strip[i+2]>160 and strip[i+2]-strip[i]>75 and strip[i+2]-strip[i+1]>50)
    out=MEDIA/(key+'.mp4')
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(first/25),'-i',str(raw),
        '-t',str(elapsed),'-an','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',str(out)],check=True)
    return {**result,'uncaught_errors':errors,'external_requests':external}

if __name__=='__main__':
    MEDIA.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('REVIEW_CHROME'))
        results={}
        for key in FILMS:
            results[key]=record(browser,key,Path(tmp));print(key,'passed',flush=True)
        browser.close()
    (ROOT/'checks'/'recorded-results.json').write_text(json.dumps(results,indent=2)+'\n',encoding='utf-8')
