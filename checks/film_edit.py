"""Cut the recorded actions and native Firefox stills into the Designers films.

Run film_capture.py WORKDIR first. Requires FFmpeg, OpenCV, NumPy, Pillow,
Windows Segoe UI and Malgun Gothic. Set REVIEW_FONTS for a different font directory.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[1]
MEDIA=ROOT/"media"
FPS=25
W,H=900,1600
FONTDIR=Path(os.environ.get("REVIEW_FONTS","C:/Windows/Fonts"))
ORDER=("topics","follow","bot")
TITLES={"topics":"Personal topics","follow":"Message follow-ups","bot":"Business bot access"}
KO={"topics":"개인 주제 보기","follow":"메시지 후속 작업","bot":"비즈니스 봇 권한 검토"}
# Each live cue starts only after its DOM assertion. The last cue uses the signed-off PNG.
SCRIPT={
 "topics":[
    ("search-ready","Search this group by filename.","그룹에서 파일명으로 검색합니다.",222),
    ("one-file","One PDF matches “weekend-route”.","검색 결과에 경로 지도 PDF 한 개가 남습니다.",232),
    ("source","Open the PDF’s original message.","PDF가 올라온 원문을 엽니다.",0),
    ("returned","","",227),
    ("firefox","Return to the same search result.","검색어가 유지되고 메시지 74로 초점이 돌아옵니다.",0)],
 "follow":[
    ("message-menu","Add a follow-up to this message.","메시지에서 후속 작업을 추가합니다.",43),
    ("created","Save “Confirm North Gate”.","북문 약속을 확인할 작업을 저장합니다.",234),
    ("done","Mark the task done.","작업을 완료로 표시합니다.",234),
    ("reopened","Reopen it after a reload.","새로고침 후에도 완료된 작업을 다시 열 수 있습니다.",234),
    ("original","Jump back to Noah’s message.","노아가 북문 약속을 적은 원문으로 돌아갑니다.",0),
    ("firefox","The reopened task keeps its source.","다시 연 작업에도 원문 링크가 남습니다.",0)],
 "bot":[
    ("access","Review the bot’s chat access.","봇이 접근할 수 있는 채팅과 권한을 확인합니다.",232),
    ("confirm","Confirm the disconnect?","이 봇의 연결을 해제할까요?",234),
    ("stopped","Access changed. Disconnect stopped.","권한이 바뀌어 연결 해제를 멈췄습니다.",234),
    ("refreshed","","",230),
    ("firefox","Stars transfers added. Replies removed.","Stars 전송이 추가되고 답장 권한이 회수됐습니다.",0)]}

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def ff(*args):
    return subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y",*map(str,args)],check=True)

def font(name,size): return ImageFont.truetype(str(FONTDIR/name),size)
EN=font("segoeuib.ttf",47); KR=font("malgun.ttf",31)
TITLE=font("segoeuib.ttf",58); KICK=font("segoeuib.ttf",21); SMALL=font("segoeui.ttf",22)
KTITLE=font("malgunbd.ttf",23)

def background():
    y,x=np.ogrid[:H,:W]
    # An off-centre cobalt field holds the product; captions sit on plain ink.
    light=np.exp(-((x-715)/520)**2-((y-670)/590)**2)
    left=np.exp(-((x+60)/330)**2-((y-1130)/400)**2)
    rgb=np.stack([5+13*light+3*left,9+40*light+20*left,18+112*light+55*left],axis=2)
    return Image.fromarray(np.uint8(rgb))

def plate(base,key,en,ko,native):
    im=base.copy();d=ImageDraw.Draw(im)
    d.rounded_rectangle((47,51,58,74),radius=5,fill="#4782ff")
    d.text((73,47),"TELEGRAM WEB K",font=KICK,fill="#b8cefa",anchor="lt")
    d.text((850,48),KO[key],font=KTITLE,fill="#b8cefa",anchor="rt")
    d.text((46,88),TITLES[key],font=TITLE,fill="#ffffff",anchor="lt")
    d.line((48,176,852,176),fill="#304461",width=2)
    d.line((49,1295,850,1295),fill="#304461",width=2)
    if en:
        lines=[""]
        for word in en.split():
            trial=(lines[-1]+" "+word).strip()
            if lines[-1] and d.textlength(trial,font=EN)>795:lines.append(word)
            else:lines[-1]=trial
        if len(lines)>2:raise ValueError(en)
        for i,line in enumerate(lines):
            if d.textlength(line,font=EN)>802:raise ValueError(line)
            d.text((48,1320+57*i),line,font=EN,fill="#ffffff",anchor="lt")
        if d.textlength(ko,font=KR)>802:raise ValueError(ko)
        d.text((49,1325+57*len(lines)),ko,font=KR,fill="#bfd4ff",anchor="lt")
    d.text((49,1531),"WINDOWS FIREFOX 161" if native else "WEB K  /  LOCAL DEMO",font=KICK,fill="#9cb8eb",anchor="lt")
    d.text((850,1530),"Blockwave Labs",font=SMALL,fill="#c0c8d8",anchor="rt")
    return cv2.cvtColor(np.array(im),cv2.COLOR_RGB2BGR)

def rounded_mask(w,h,r=19):
    mask=np.zeros((h,w),np.uint8)
    cv2.rectangle(mask,(r,0),(w-r-1,h-1),255,-1);cv2.rectangle(mask,(0,r),(w-1,h-r-1),255,-1)
    for x in (r,w-1-r):
        for y in (r,h-1-r):cv2.circle(mask,(x,y),r,255,-1,cv2.LINE_AA)
    return mask

def put(frame,image,x,y,mask):
    roi=frame[y:y+image.shape[0],x:x+image.shape[1]]
    cv2.copyTo(image,mask,roi)

def marker(frame):
    values=frame[1315,16:192:32].mean(axis=1)>135
    return sum(int(on)<<i for i,on in enumerate(values[2:])) if values[0] and not values[1] else 0

def state_ranges(path,expected):
    cap=cv2.VideoCapture(str(path));states=[]
    if cap.get(cv2.CAP_PROP_FPS)!=FPS: raise ValueError("Unexpected capture rate")
    while True:
        ok,frame=cap.read()
        if not ok:break
        states.append(marker(frame))
    cap.release()
    spans=[]
    for id in range(1,expected+1):
        at=[i for i,state in enumerate(states) if state==id]
        assert len(at)>=15 and at==list(range(at[0],at[-1]+1)),(id,at)
        spans.append((at[0],at[-1]+1))
    assert all(a[1]<=b[0] for a,b in zip(spans,spans[1:]))
    return spans

def cut(key,folder,base,checks):
    plan=SCRIPT[key]
    motion=folder/(key+"-motion.webm");trace=json.loads((folder/(key+"-states.json")).read_bytes())
    assert trace["sample_sha256"]==sha(ROOT/"demo"/(key+".html")) and trace["motion_sha256"]==sha(motion)
    assert [x["state"] for x in trace["states"]]==[x[0] for x in plan[:-1]]
    spans=state_ranges(motion,len(plan)-1)
    native=ROOT/"checks/firefox-windows"/("en-"+key+".png")
    assert checks["captures"][key]["sha256"]==sha(native)
    source=cv2.imread(str(native));assert source.shape[:2]==(874,500)
    previews=[plate(base,key,en,ko,st=="firefox") for st,en,ko,_ in plan]
    blank=plate(base,key,"","",False); mask=rounded_mask(804,1030)
    sw,sh=606,1060;still=cv2.resize(source,(sw,sh),interpolation=cv2.INTER_CUBIC)
    final=previews[-1].copy();put(final,still,(W-sw)//2,205,rounded_mask(sw,sh,9))
    cp=cv2.VideoCapture(str(motion))
    target=MEDIA/(key+".mp4")
    encoder=subprocess.Popen(["ffmpeg","-hide_banner","-loglevel","error","-y","-f","rawvideo","-pix_fmt","bgr24","-s","900x1600","-r",str(FPS),"-i","pipe:0","-an","-c:v","libx264","-preset","veryfast","-crf","17","-threads","4","-pix_fmt","yuv420p","-g","50","-movflags","+faststart",str(target)],stdin=subprocess.PIPE)
    count=0; cues=[];ranges=[]
    def write(frame):
        nonlocal count
        encoder.stdin.write(frame.tobytes());count+=1
    try:
        for j,((start,end),(label,en,ko,focus)) in enumerate(zip(spans,plan)):
            before=max(spans[j-1][1] if j else start,start-40) if j else start
            until=min(end,start+(74 if en else 12))
            cp.set(cv2.CAP_PROP_POS_FRAMES,before)
            ranges.append({"state":label,"source_frames":[before,until],"asserted_source_frame":start,"output_start":count,"visible":trace["states"][j]["visible"]})
            caption_start=count+start-before
            for idx in range(before,until):
                ok,raw=cp.read();assert ok
                verified=idx>=start
                assert marker(raw)==(j+1 if verified else 0)
                frame=(previews[j] if verified else blank).copy()
                prev=plan[max(0,j-1)][3]
                t=min(1,(idx-before+1)/max(1,start-before));ease=t*t*(3-2*t)
                top=round((prev+(focus-prev)*ease)*1.5)
                # Centre-preserving 500 x 640 CSS-pixel view, always inside the true product frame.
                top=min(top,1311-960);region=raw[top:top+960,:750]
                view=cv2.resize(region,(804,1030),interpolation=cv2.INTER_CUBIC)
                put(frame,view,48,218,mask);write(frame)
            if en:cues.append({"state":label,"start":caption_start,"end":count,"en":en,"ko":ko,"source":"browser motion"})
        start=count
        for _ in range(93):write(final)
        label,en,ko,_=plan[-1]
        cues.append({"state":label,"start":start,"end":count,"en":en,"ko":ko,"source":"Windows Firefox 161 PNG"})
    finally:
        cp.release();encoder.stdin.close()
        if encoder.wait():raise RuntimeError("Video encoder failed")
    cv2.imwrite(str(MEDIA/(key+".jpg")),final,[cv2.IMWRITE_JPEG_QUALITY,93])
    return {"frames":count,"fps":FPS,"motion_browser":trace["browser"],"fixture_sha256":trace["sample_sha256"],"firefox_png_sha256":sha(native),"states":ranges,"cues":cues}

def timestamp(frame):
    ms=frame*(1000//FPS)
    return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}"

def build(folder):
    base=background();check=ROOT/"checks"
    idx=json.loads((check/"firefox-windows/en-captures.json").read_bytes())
    receipt=json.loads((check/"firefox-windows/en-product.json").read_bytes())
    assert receipt["passed"] and receipt["platform"]=="Win32" and "Firefox/161.0" in receipt["ua"]
    report={"mode":"Real browser motion with local sample data; each chapter closes on its verified Windows Firefox 161 capture.","fps":FPS,"size":[W,H],"features":{}}
    merged=[];offset=0
    for key in ORDER:
        info=cut(key,folder,base,idx);info["offset"]=offset;report["features"][key]=info
        for cue in info["cues"]:merged.append({**cue,"start":offset+cue["start"],"end":offset+cue["end"]})
        offset+=info["frames"];print(key,info["frames"],flush=True)
    inputs=folder/"films.ffconcat"
    inputs.write_text("".join("file '"+(MEDIA/(k+".mp4")).resolve().as_posix().replace("'","'\\''")+"'\n" for k in ORDER),"utf-8")
    master=MEDIA/"three-proposals-ko-en.mp4"
    ff("-f","concat","-safe","0","-i",inputs,"-c","copy","-movflags","+faststart",master)
    for lang in ("en","ko"):
        body="\n".join(f"{i}\n{timestamp(row['start'])} --> {timestamp(row['end'])}\n{row[lang]}\n" for i,row in enumerate(merged,1))
        (MEDIA/("three-proposals."+lang+".srt")).write_text(body,"utf-8")
    ff("-ss","3","-i",master,"-frames:v","1","-q:v","2",MEDIA/"three-proposals-ko-en.jpg")
    report["frames"]=offset;report["seconds"]=offset/FPS
    (check/"film-cues.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n","utf-8")
    print("Master",offset,offset/FPS,flush=True)

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("workdir",type=Path)
    build(parser.parse_args().workdir.resolve())
