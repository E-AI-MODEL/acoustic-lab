"""Generate offline comparison and phone-format film from the same pressure frames."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import zlib

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from field import DX, FRAME_DT, FRAMES, load_plan, run

ROOT = Path(__file__).parent
BG, INK, SOFT = "#09141f", "#f0f7ff", "#a9bbcc"
ZERO, PLUS, MINUS = (14, 30, 45), (255, 170, 105), (94, 210, 254)
TITLES = ["A · Scherm in het midden", "B · Scherm opzij"]
TEXT = [(8., "De golf breidt zich uit vanaf de bron."),
        (14., "Een deel kaatst terug tegen het scherm."),
        (22., "Langs beide randen buigt de golf verder."),
        (41., "Teruggekaatste golven overlappen elkaar.")]


def palette():
    result = []
    for i in range(-127,128):
        target = PLUS if i >= 0 else MINUS
        strength = (abs(i)/127)**.68
        result.append(tuple(round(a+(b-a)*strength) for a,b in zip(ZERO,target)))
    return np.array(result,dtype=np.uint8)


def choices(plan):
    return [run(plan, move) for move in (False, True)]


def film(path, arrays, plan, cases):
    from functools import lru_cache

    @lru_cache
    def font(n, bold=False):
        suffix = 'Bold' if bold else 'Regular'
        return ImageFont.truetype(f"/usr/share/fonts/truetype/noto/NotoSans-{suffix}.ttf",n)

    W, H = 720, 1096
    w, h = 536, 402
    x0 = (W-w)//2
    ramp = palette()
    grad = Image.fromarray(ramp[None,:,:], 'RGB').resize((220,9))
    proc = subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","rgb24",
        "-s",f"{W}x{H}","-r","20","-i","-","-c:v","libx264","-preset","fast",
        "-crf","20","-pix_fmt","yuv420p","-movflags","+faststart",str(path)],stdin=subprocess.PIPE)
    assert proc.stdin is not None
    hold = {0:7, 37:15, 65:18, 123:12, 160:27}
    try:
        for i in range(FRAMES):
            t = i*FRAME_DT*1000
            im = Image.new("RGB",(W,H),BG)
            dr = ImageDraw.Draw(im)
            dr.text((x0,20),"ACOUSTIC LAB   /   LOKAAL 01",fill=SOFT,font=font(16,True))
            dr.text((x0,48),"Zo beweegt geluid",fill=INK,font=font(38,True))
            dr.text((W-x0,75),f"{t:04.1f} ms",anchor="ra",fill="#79d9ff",font=font(23,True))
            for j,(a,c) in enumerate(zip(arrays,cases)):
                y0 = 148 + j*453
                dr.text((x0,y0-30),TITLES[j],fill=INK,font=font(21,True))
                rgb = ramp[a[i]+127]
                im.paste(Image.fromarray(rgb,"RGB").resize((w,h),Image.Resampling.BILINEAR),(x0,y0))
                dr.rectangle((x0-1,y0-1,x0+w,y0+h), outline="#507087",width=2)
                def point(x,y):
                    return x0+x*w/8, y0+(6-y)*h/6
                for _,(xl,yl,xh,yh) in c["sections"]:
                    a0,b0=point(xl,yh)
                    a1,b1=point(xh,yl)
                    dr.rectangle((a0,b0,a1,b1),fill="#8d9cae",outline="#d5dde5")
                for name,r in (("source",5),("receiver",6)):
                    xx,yy=point(*plan[name][:2])
                    dr.ellipse((xx-r,yy-r,xx+r,yy+r),outline=INK,width=2,
                               fill=INK if name=="source" else None)
            dr.text((W/2,1040),next(s for end,s in TEXT if t<end),anchor="ma",fill=INK,font=font(20,True))
            dr.text((x0,1080),"Doorsnede op 1,45 m",anchor="lm",fill=SOFT,font=font(14))
            im.paste(grad,(248,1077))
            dr.text((473,1080),"relatieve druk",anchor="lm",fill=SOFT,font=font(14))
            buffer=im.tobytes()
            for _ in range(1+hold.get(i,0)): proc.stdin.write(buffer)
    finally:
        proc.stdin.close()
        if proc.wait(): raise RuntimeError("ffmpeg failed")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("--no-film", action="store_true")
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    plan = load_plan()
    runs = choices(plan)
    # A single signed color mapping across BOTH rooms and all frames.
    scale = float(max(np.max(np.abs(r["field"])) for r in runs))/5
    arrays = [np.clip(np.rint(r["field"][:,::-2,::2].astype(np.float32)/scale*127),-127,127).astype(np.int16)
              for r in runs]
    packed = b"".join((a+127).astype(np.uint8).tobytes() for a in arrays)
    info = {"shape":list(arrays[0].shape),"frameMs":FRAME_DT*1000,
            "dimensions":plan["dimensions"],"source":plan["source"],"receiver":plan["receiver"],
            "sections":[r["sections"] for r in runs],
            "traces":[r["trace"].round(7).tolist() for r in runs],
            "scale":scale, "palette":palette().tolist(),
            "data":base64.b64encode(zlib.compress(packed,7)).decode("ascii")}
    (args.out/"geluidsgolven.html").write_text((ROOT/"viewer.html.in").read_text().replace(
        "__DATA__",json.dumps(info,separators=(",",":"))))
    if not args.no_film:
        film(args.out/"geluidsgolven.mp4",arrays,plan,runs)
    early = round(.018/FRAME_DT)
    threshold = .08*np.max(np.abs(runs[1]["trace"][:early]))
    metrics = {"model":"acoustic-2d-rigid-fdtd-v1", "height_m":plan["source"][2], "dx_m":DX,
               "frame_dt_s":FRAME_DT,"input_svg_sha256":plan["sourceSha256"],
               "render_signed_u8_sha256":hashlib.sha256(packed).hexdigest(),
               "threshold_relative_pressure":float(threshold),
               "first_sample_above_threshold_ms":[float(np.flatnonzero(np.abs(r["trace"])>threshold)[0]*FRAME_DT*1e3)
                                                      for r in runs],
               "color_limits_relative_pressure":[-scale,scale]}
    (args.out/"wavefield-results.json").write_text(json.dumps(metrics,indent=2)+"\n")
    print(json.dumps(metrics))


if __name__ == "__main__":
    main()
