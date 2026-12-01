"""Record the English Web K demos and mark asserted states outside the film area."""
import argparse
import hashlib
from html import escape
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
KEYS = ("topics", "follow", "bot")
STAGE = """<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;overflow:hidden;background:black}
iframe{display:block;width:500px;height:874px;transform:scale(1.5);transform-origin:top left;border:0}
aside{position:absolute;top:1311px;height:9px;left:0;display:flex}i{width:32px;height:9px}</style>
<iframe title="Web K" src="SOURCE"></iframe><aside></aside><script>
window.setMark=n=>{document.querySelector('aside').replaceChildren(...[1,0,...[0,1,2,3].map(b=>(n>>b)&1)].map(v=>{
const a=document.createElement('i');a.style.background=v?'white':'black';return a}))};setMark(0)</script>"""
RING = """document.addEventListener('pointerdown',e=>{if(window===window.top)return;
const r=document.createElement('span');Object.assign(r.style,{position:'fixed',left:(e.clientX-16)+'px',top:(e.clientY-16)+'px',width:'32px',height:'32px',border:'2px solid #246bff',borderRadius:'50%',pointerEvents:'none',zIndex:2147483647});
document.body.appendChild(r);r.animate([{transform:'scale(.55)',opacity:.9},{transform:'scale(1.65)',opacity:0}],{duration:430,fill:'forwards'}).finished.then(()=>r.remove())},true)"""

def record(browser,key,folder):
    stage=folder/(key+"-stage.html")
    url=(ROOT/"demo"/(key+".html")).as_uri()+"?lang=en"+("&sample=document" if key=="topics" else "")
    stage.write_text(STAGE.replace("SOURCE",escape(url,quote=True)),"utf-8")
    ctx=browser.new_context(locale="en-US",color_scheme="light",viewport={"width":750,"height":1320},
                            record_video_size={"width":750,"height":1320},record_video_dir=folder)
    ctx.add_init_script(RING)
    page=ctx.new_page()
    errors=[];requests=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("request",lambda req:requests.append(req.url) if req.url.startswith(("http:","https:")) else None)
    page.goto(stage.as_uri())
    ctx.set_offline(True)
    frame=page.frame_locator("iframe")
    expect(frame.locator("html")).to_have_attribute("lang","en")
    button=lambda name:frame.get_by_role("button",name=name,exact=True)
    states=[]
    def hold(label,proof,seconds=2.9):
        mark=len(states)+1
        states.append({"id":mark,"state":label,"visible":proof})
        page.evaluate("n => setMark(n)",mark)
        page.wait_for_timeout(round(seconds*1000))
        page.evaluate("setMark(0)")
    if key=="topics":
        frame.locator(".topic-lens-launch").click()
        frame.locator(".topic-lens-primary").first.click()
        query=frame.locator("input[type=search]")
        expect(query).to_be_visible()
        hold("search-ready",query.get_attribute("aria-label") or "Search field",2.45)
        query.press_sequentially("weekend-route",delay=75)
        rows=frame.locator(".topic-lens-result")
        expect(rows).to_have_count(1);expect(rows.first).to_contain_text("weekend-route-map.pdf")
        mid=rows.first.get_attribute("data-topic-mid");assert mid=="74"
        hold("one-file",rows.first.inner_text())
        rows.first.click()
        link=frame.locator("#map-download")
        expect(link).to_be_visible();expect(link).to_have_attribute("download","weekend-route-map.pdf")
        hold("source",link.inner_text())
        frame.locator("#dismiss-origin").click();frame.locator(".topic-lens-launch").click()
        resume=frame.locator(".topic-lens-resume")
        expect(resume).to_be_visible();resume.click()
        expect(rows.first).to_be_focused();expect(query).to_have_value("weekend-route")
        assert rows.first.get_attribute("data-topic-mid")==mid
        hold("returned",rows.first.inner_text(),1)
    elif key=="follow":
        frame.locator("#msg-actions").click();expect(button("Add follow-up")).to_be_visible()
        hold("message-menu","Add follow-up",2.45)
        button("Add follow-up").click()
        title=frame.get_by_label("Task title",exact=True);title.fill("");title.press_sequentially("Confirm North Gate",delay=48)
        button("Save follow-up").click()
        item=frame.locator(".sourcebound-item");expect(item).to_have_count(1)
        expect(item).to_have_attribute("data-status","open");expect(item).to_contain_text("Confirm North Gate")
        hold("created",item.inner_text())
        button("Mark done").click();expect(item).to_have_attribute("data-status","done")
        hold("done",item.inner_text())
        frame.locator("body").evaluate("()=>{setTimeout(()=>location.reload(),0)}")
        button_menu=frame.locator("#chat-actions");expect(button_menu).to_be_visible()
        button_menu.click();button("Follow-ups in this chat").click()
        expect(item).to_have_attribute("data-status","done");button("Reopen").click();expect(item).to_have_attribute("data-status","open")
        hold("reopened",item.inner_text(),2.45)
        button("Open original").click()
        original=frame.locator("#source");expect(original).to_be_focused();expect(original).to_contain_text("North Gate")
        hold("original",original.inner_text())
    else:
        frame.locator("#open").click()
        expect(frame.locator(".authority-lens-status")).to_contain_text("Reply to Messages")
        hold("access",frame.locator(".authority-lens-status").inner_text(),2.75)
        button("Disconnect Telegram bot").click();expect(button("Confirm disconnect")).to_be_visible()
        hold("confirm","Confirm disconnect",2.45)
        button("Confirm disconnect").click()
        notice=frame.locator(".authority-lens-notice-title")
        expect(notice).to_have_text("Disconnect stopped")
        assert frame.locator("body").evaluate("()=>audit.counts.writes===0 && audit.connected()")
        hold("stopped",notice.inner_text(),3.0)
        button("Refresh").click()
        added=frame.locator(".authority-lens-added").locator("..")
        removed=frame.locator(".authority-lens-removed")
        expect(added).to_contain_text("Transfer Stars");expect(removed).to_contain_text("Reply to Messages")
        hold("refreshed",added.inner_text()+" / "+removed.inner_text(),1)
    assert not errors and not requests,(errors,requests)
    video=page.video
    ctx.close();out=folder/(key+"-motion.webm");video.save_as(out);video.delete()
    return {"browser":browser.version,"sample_sha256":hashlib.sha256((ROOT/"demo"/(key+".html")).read_bytes()).hexdigest(),
            "motion_sha256":hashlib.sha256(out.read_bytes()).hexdigest(),"states":states}

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workdir",type=Path)
    args=parser.parse_args();folder=args.workdir.resolve();folder.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chrome")
        try:
            for key in KEYS:
                result=record(browser,key,folder)
                (folder/(key+"-states.json")).write_text(json.dumps(result,indent=2)+"\n","utf-8")
                print(key,[s["state"] for s in result["states"]],flush=True)
        finally: browser.close()
