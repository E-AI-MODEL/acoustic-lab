"""Compose both computed 3D views with identical time and pressure thresholds."""
import argparse
from functools import lru_cache
import json
from pathlib import Path
import subprocess
from PIL import Image,ImageDraw,ImageFont

@lru_cache
def font(n,bold=False):
    return ImageFont.truetype("/usr/share/fonts/truetype/noto/NotoSans-"+("Bold" if bold else "Regular")+".ttf",n)

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("out",type=Path)
    p.add_argument("--still",type=int)
    args=p.parse_args()
    root=args.out
    meta=json.loads((root/"report.json").read_text())
    vis=json.loads((root/"contours"/"meta.json").read_text())
    W,H=720,1120
    bg="#0b1826"; ink="#f2f7fc"; soft="#aebed0"
    def frame(i):
        ms=i*meta["frame_dt_s"]*1000
        im=Image.new("RGB",(W,H),bg); d=ImageDraw.Draw(im)
        d.text((34,20),"ACOUSTIC LAB   /   LOKAAL 01",font=font(16,True),fill=soft)
        d.text((32,47),"Geluid in 3D",font=font(44,True),fill=ink)
        d.text((686,77),f"{ms:04.1f}".replace(".",",")+" ms",font=font(27,True),fill="#8dd9ff",anchor="ra")
        for (case,y,title) in (("A",151,"Scherm geblokkeerd pad"),("B",624,"Scherm opzij")):
            j=Image.open(root/"views"/f"{case}-{i:03d}.png").convert("RGB")
            im.paste(j,(34,y))
            d.rounded_rectangle((34,y-35,65,y-8),6,fill="#23425c")
            d.text((49,y-21),case,font=font(15,True),fill=ink,anchor="mm")
            d.text((76,y-22),("Scherm in het midden" if case=="A" else title),font=font(21,True),fill=ink,anchor="lm")
        note=("Eén puls breidt zich uit in alle richtingen." if ms<7 else
              "De golf raakt ook de vloer en het plafond." if ms<10.4 else
              "De golf buigt om én over het scherm." if ms<18 else
              "Directe en teruggekaatste golven overlappen.")
        d.text((360,1062),note,anchor="ma",font=font(19,True),fill=ink)
        d.ellipse((35,1096,43,1104),fill="#ff8f5c")
        d.text((51,1100),"overdruk",fill=soft,anchor="lm",font=font(14))
        d.ellipse((124,1096,132,1104),fill="#71d5ff")
        d.text((140,1100),"onderdruk",fill=soft,anchor="lm",font=font(14))
        d.text((228,1100),"Wit: bron   Groen: meetpunt",fill=soft,anchor="lm",font=font(14))
        d.text((685,1100),"8 × 6 × 3 m   •   3D-simulatie",fill=soft,anchor="rm",font=font(14))
        return im
    if args.still is not None:
        frame(args.still).save(root/"preview.png")
    else:
        proc=subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r","20","-i","-",
            "-preset","fast","-c:v","libx264","-crf","20","-pix_fmt","yuv420p","-movflags","+faststart", str(root/"geluid-in-3d.mp4")], stdin=subprocess.PIPE)
        assert proc.stdin
        try:
            for i in range(0,meta["runs"][0]["frames"],vis["every"]):
                frame_bytes=frame(i).tobytes()
                count=3+{0:7,18:11,34:15,100:21}.get(i,0)
                for _ in range(count): proc.stdin.write(frame_bytes)
        finally:
            proc.stdin.close()
            if proc.wait(): raise RuntimeError("ffmpeg failed")
