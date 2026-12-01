"""Verify the encoded master, individual edits, SRTs, captions and Firefox pixels."""
import argparse
import json
from pathlib import Path
import subprocess
import cv2
import numpy as np
from film_edit import ROOT, MEDIA, ORDER, SCRIPT, FPS, plate, background, camera, sha, timestamp

def duration_info(path):
    raw=subprocess.check_output(["ffprobe","-v","error","-show_entries",
        "stream=codec_name,width,height,nb_frames,r_frame_rate,pix_fmt:format=duration","-of","json",str(path)])
    return json.loads(raw)

def glyph_match(encoded,reference):
    area=np.s_[1307:1510,43:862]
    # Bright strokes of either language, excluding the fixed chapter and credit.
    a=encoded[area].max(axis=2)>125;b=reference[area].max(axis=2)>125
    return np.count_nonzero(a&b)/max(1,np.count_nonzero(a|b)) if (a.any() or b.any()) else 1.

def verify(folder):
    checks=ROOT/"checks"
    report=json.loads((checks/"film-cues.json").read_bytes())
    master=MEDIA/"three-proposals-ko-en.mp4"
    decoded=cv2.VideoCapture(str(master))
    base=background();global_frame=0;all_cues=[];verified={}
    for key in ORDER:
        feature=report["features"][key];plan=SCRIPT[key];info=duration_info(MEDIA/(key+".mp4"))
        stream=info["streams"][0]
        assert len(info["streams"])==2 and info["streams"][1]["codec_name"]=="aac"
        assert stream["codec_name"]=="h264" and stream["pix_fmt"]=="yuv420p" and (stream["width"],stream["height"])==(900,1600)
        assert stream["r_frame_rate"]=="25/1" and int(stream["nb_frames"])==feature["frames"]
        assert feature["offset"]==global_frame
        source=folder/(key+"-motion.webm");assert sha(source)==json.loads((folder/(key+"-states.json")).read_bytes())["motion_sha256"]
        raw=cv2.VideoCapture(str(source));clip=cv2.VideoCapture(str(MEDIA/(key+".mp4")))
        still=cv2.imread(str(checks/"firefox-windows"/("en-"+key+".png")))
        still=cv2.resize(still,(606,1060),interpolation=cv2.INTER_CUBIC)
        expected={label:plate(base,key,en,ko,label=="firefox") for label,en,ko,_ in plan}
        expected["none"]=plate(base,key,"","",False)
        cues=feature["cues"];assert all(0<=q["start"]<q["end"]<=feature["frames"] for q in cues)
        assert all(a["end"]<=b["start"] for a,b in zip(cues,cues[1:]))
        check_at={}
        for row,entry in zip(feature["states"],plan):
            a,b=row["source_frames"];mid=(row["asserted_source_frame"]+b)//2
            check_at[row["output_start"]+mid-a]=(mid,entry[3],entry[0])
        worst=1.;errors=[];native_count=0
        for n in range(feature["frames"]):
            ok,f=clip.read();ok2,m=decoded.read()
            assert ok and ok2 and np.array_equal(f,m),(key,n,"concatenation")
            q=next((q for q in cues if q["start"]<=n<q["end"]),None)
            label=q["state"] if q else "none";score=glyph_match(f,expected[label]);worst=min(worst,score)
            assert score>.94,(key,n,"caption",label,score)
            if n in check_at:
                idx,top,state=check_at[n];raw.set(cv2.CAP_PROP_POS_FRAMES,idx);ok,r=raw.read();assert ok
                top=min(round(top*1.5),351)
                original=camera(r[top:top+960,:750],state,state,1)
                error=cv2.absdiff(f[230:1236,60:840],original[12:-12,12:-12]).mean()
                errors.append(round(float(error),3));assert error<4,(key,n,error)
            if label=="firefox":
                error=cv2.absdiff(f[217:1253,159:741],still[12:-12,12:-12]).mean()
                assert error<4,(key,n,error);native_count+=1
            global_frame+=1
        assert not clip.read()[0] and native_count==93
        for cue in cues:
            all_cues.append({**cue,"start":cue["start"]+feature["offset"],"end":cue["end"]+feature["offset"]})
        verified[key]={"motion_states_checked":len(errors),"motion_mean_pixel_errors":errors,
                       "captioned_or_blank_frames_checked":feature["frames"],"min_caption_glyph_iou":round(worst,4),
                       "native_png_frames_checked":native_count,"file_sha256":sha(MEDIA/(key+".mp4"))}
        raw.release();clip.release()
    assert not decoded.read()[0] and global_frame==report["frames"]
    decoded.release()
    for lang in ("en","ko"):
        entries=(MEDIA/("three-proposals."+lang+".srt")).read_text("utf-8").strip().split("\n\n")
        assert len(entries)==len(all_cues)
        for i,(s,cue) in enumerate(zip(entries,all_cues),1):
            assert s.splitlines()==[str(i),timestamp(cue['start'])+" --> "+timestamp(cue['end']),cue[lang]]
    receipt={"master_sha256":sha(master),"total_frames":global_frame,"seconds":global_frame/FPS,"bilingual_cues":len(all_cues),
             "status":"passed","features":verified}
    (checks/"film-verification.json").write_text(json.dumps(receipt,indent=2)+"\n","utf-8")
    build=checks/"build-results.json";b=json.loads(build.read_bytes())
    b["video_metadata"]={k:duration_info(MEDIA/(k+".mp4")) for k in ORDER}
    b["bilingual_overview"]={"width":900,"height":1600,"seconds":global_frame/FPS,"verification":"film-verification.json"}
    build.write_text(json.dumps(b,indent=2)+"\n","utf-8")
    print(json.dumps(receipt,indent=2),flush=True)

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("workdir",type=Path)
    verify(p.parse_args().workdir.resolve())
