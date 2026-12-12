"""Make a local comparison and film from verified renders and native simulated RIRs."""
import argparse, base64, hashlib, io, json, math, subprocess, wave
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.signal import fftconvolve

RATE=24000; FPS=16; TOTAL=272; SIZE=(1100,752)
ROOT=Path(__file__).parent
INK="#eff5fc"; MUTED="#a4bed4"; ACCENT="#ffad76"; BG="#101c2c"
ALT="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

def font(size,bold=False): return ImageFont.truetype(BOLD if bold else ALT,size)

def wav(samples):
    b=io.BytesIO()
    with wave.open(b,"wb") as w:
        w.setparams((1,2,RATE,0,"NONE","not compressed"))
        w.writeframes((samples*32767).astype("<i2").tobytes())
    return b.getvalue()

def sims(scene,state):
    report=json.loads((scene/"solver-report.json").read_text())
    assert report["basicFeasibilityPassed"] and not report["releaseReady"]
    assert report["testOnlyPatchSha256"]==hashlib.sha256((ROOT.parent/"opaque-screen-probe.patch").read_bytes()).hexdigest()
    assert [r["directCount"] for r in report["results"]]==[1,0,1]
    generator=np.random.default_rng(451)
    dry=np.zeros(round(RATE*1.35))
    for moment,weight in ((.05,1),(.26,.65),(.49,.85),(.82,1)):
        j=np.arange(1024)/RATE
        hit=(generator.uniform(-1,1,len(j))*.54 + .23*np.sin(2*np.pi*840*j)
             +.17*np.sin(2*np.pi*1390*j))*np.exp(-j*220)*weight
        k=round(moment*RATE)
        dry[k:k+len(j)]+=hit
    outputs={}
    for r in report["results"]:
        key=r["scenario"]
        src=(scene/f"{key}.scene.json").read_bytes()
        assert hashlib.sha256(src).hexdigest()==r["solverSceneSha256"]==state["solverSceneSha256"][key]
        raw=np.fromfile(scene/f"{key}.rir.f32le",dtype="<f4")
        assert len(raw)==36000 and np.isfinite(raw).all()
        outputs[key]=fftconvolve(dry,raw)
    assert not np.array_equal(outputs["blocked"],outputs["moved"])
    # The same gain for every variant and channel, preserving the simulated level ratio.
    gain=.81/max(np.max(np.abs(x)) for x in outputs.values())
    return {k:x*gain for k,x in outputs.items()}

def jpg_bytes(path):
    b=io.BytesIO()
    with Image.open(path) as im: im.convert("RGB").save(b,"JPEG",quality=88,optimize=True)
    return b.getvalue()

def write_viewer(out,frames,samples):
    mime=lambda f,data:f"data:{f};base64,"+base64.b64encode(data).decode()
    source={"plan":mime("image/svg+xml",(ROOT/"lokaal.svg").read_bytes()),
            "a":mime("image/jpeg",jpg_bytes(frames/"frame_0166.png")),
            "b":mime("image/jpeg",jpg_bytes(frames/"frame_0238.png")),
            "soundA":mime("audio/wav",wav(samples["blocked"])),
            "soundB":mime("audio/wav",wav(samples["moved"]))}
    template=(ROOT/"viewer.html.in").read_text()
    (out/"lokaal01.html").write_text(template.replace("/*DATA*/",json.dumps(source,separators=(",",":"))))

def frame_overlay(im,frame):
    im=im.convert("RGB"); full=Image.new("RGB",SIZE,BG)
    full.paste(im,(70,82))
    d=ImageDraw.Draw(full)
    d.rectangle((0,0,SIZE[0],92), fill=BG)
    d.rectangle((0,697,SIZE[0],SIZE[1]), fill=BG)
    stage,head,desc=(
        ("01","Plattegrond","Fictief lokaal · 8 × 6 × 3 m") if frame<=25 else
        ("02","Het lokaal krijgt vorm","Kamergrens, gesloten deur en raam komen uit de plattegrond.") if frame<=72 else
        ("03","De opstelling","Tafels, stoelen, kast, bron en meetpunt krijgen hun plek.") if frame<=133 else
        ("A","Scherm ertussen","Geen direct pad · je hoort de gesimuleerde respons.") if frame<=190 else
        ("↔","Scherm 1,35 m opzij","Alleen de positie van het scherm verandert.") if frame<=217 else
        ("B","Scherm opzij","Het directe geluid komt terug · 11,66 ms in dit model.")
    )
    d.rounded_rectangle((36,22,97,68),radius=10,fill="#283e54")
    d.text((66,44),stage,fill=ACCENT,font=font(19,True),anchor="mm")
    d.text((116,18),head,fill=INK,font=font(29,True))
    d.text((117,56),desc,fill=MUTED,font=font(17))
    d.text((36,718),"ACOUSTIC LAB / LOKAAL 01",fill=INK,font=font(15,True))
    d.text((1064,718),"Modelgeluid · geen praktijkmeting · geen galmwaarde",fill=MUTED,font=font(15),anchor="ra")
    d.rectangle((0,749,round(SIZE[0]*frame/TOTAL),752),fill=ACCENT)
    return full

def write_film(out,frames,samples):
    planfile=out/"floor-plan.png"
    subprocess.run(["inkscape",str(ROOT/"lokaal.svg"),"--export-width=960",f"--export-filename={planfile}"],check=True)
    original=Image.open(planfile).convert("RGB")
    original.thumbnail((960,610),Image.Resampling.LANCZOS)
    plan=Image.new("RGB",(960,624),BG);plan.paste(original,((960-original.width)//2,0))
    sound=np.zeros(round(TOTAL/FPS*RATE))
    for start,key in ((8.70,"blocked"),(13.66,"moved")):
        i=round(start*RATE); clip=samples[key][:len(sound)-i]
        sound[i:i+len(clip)]+=clip
    audio=out/"mix.wav";audio.write_bytes(wav(sound))
    with subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",
            f"{SIZE[0]}x{SIZE[1]}","-framerate",str(FPS),"-i","pipe:0","-i",str(audio),
            "-c:v","libx264","-preset","fast","-crf","20","-pix_fmt","yuv420p","-c:a","aac",
            "-b:a","96k","-movflags","+faststart",str(out/"lokaal01.mp4")], stdin=subprocess.PIPE) as ff:
        for i in range(1,TOTAL+1):
            if i<17: clip=plan
            else:
                clip=Image.open(frames/f"frame_{i:04d}.png").convert("RGB")
                if i<=33: clip=Image.blend(plan,clip,(i-17)/16)
            ff.stdin.write(frame_overlay(clip,i).tobytes())
        ff.stdin.close()
        if ff.wait(): raise RuntimeError("Videocodering mislukt")


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("scene",type=Path);p.add_argument("frames",type=Path);p.add_argument("output",type=Path)
    p.add_argument("--viewer-only",action="store_true")
    a=p.parse_args();a.output.mkdir(exist_ok=True,parents=True)
    state=json.loads((a.scene/"blueprint.json").read_text())
    audio=sims(a.scene,state)
    write_viewer(a.output,a.frames,audio)
    if not a.viewer_only:write_film(a.output,a.frames,audio)
