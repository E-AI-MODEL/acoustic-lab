"""Generate and run volume trials from the same metric plan as the acoustic blueprint."""
from pathlib import Path
import argparse
from collections import Counter
import hashlib
import itertools
import json
import math
import os
import subprocess
import sys
import time

import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from geometry import at, parse

C=343.
FRAME_DT=.0004
DX=.025
FRAMES=101


def solid_boxes(plan, moved):
    boxes=[]
    for p in at(plan,moved):
        if p["group"] not in {"panel","furniture"}:
            continue
        coords=np.asarray(p["triangles"]).reshape(-1,3)
        low, high=coords.min(0),coords.max(0)
        expected=set(itertools.product(*zip(low,high)))
        if set(map(tuple,coords))!=expected or len(p["triangles"])!=12 or np.any(low>=high):
            raise ValueError(f"{p['id']} is not a resolved axis-aligned box")
        faces=[]
        for tri in np.asarray(p["triangles"]):
            axes=np.flatnonzero(np.ptp(tri,axis=0)==0)
            if len(axes)!=1 or len(np.unique(tri,axis=0))!=3:
                raise ValueError(f"{p['id']} contains a non-box face")
            a=int(axes[0]);faces.append((a,int(tri[0,a]==high[a])))
        if Counter(faces)!=Counter({(a,s):2 for a in range(3) for s in (0,1)}):
            raise ValueError(f"{p['id']} does not have six two-triangle sides")
        boxes.append((p["id"],p["group"],low.tolist(),high.tolist()))
    return boxes


def grid_dims(size,dx):
    n=np.rint(np.asarray(size)/dx).astype(int)
    if not np.allclose(n*dx,size): raise ValueError("Nonintegral metric grid")
    return n


def build(path, size, dx, dt, frames, boxes, source, probes, export, mode=(0,0,0)):
    n=grid_dims(size,dx)
    cells=[]
    for label,_,a,b in boxes:
        # Cell centers in each solid, half-open. Nextafter avoids decimal tie drift.
        lo,hi=(np.ceil(np.nextafter(np.asarray(p)/dx-.5,-np.inf)).astype(int) for p in (a,b))
        if np.any(hi<=lo): raise ValueError(f"Unresolved geometry: {label}")
        cells.append([j for q in zip(lo,hi) for j in q])
    s=[]
    if source is not None:
        p=np.asarray(source)
        sigma=.072
        key=np.floor(p/dx).astype(int)
        offsets=range(-math.ceil(3.5*sigma/dx),math.ceil(3.5*sigma/dx)+1)
        for o in itertools.product(offsets,repeat=3):
            loc=key+o
            r2=np.sum(((loc+.5)*dx-p)**2)
            if r2 <= (3.5*sigma)**2:
                s.append([*loc,math.exp(-r2/(2*sigma**2))*(dt/(FRAME_DT/10))**2])
    sub=round(FRAME_DT/dt)
    header=[*n,dx,dt,(frames-1)*sub,sub,export,len(s),len(cells),len(probes)]
    payload=[header,*cells,mode,*probes,*s]
    path.write_text(''.join(' '.join(map(str,row))+'\n' for row in payload))
    return n


def invoke(binary, directory, name, size, dx, frames, boxes, src, points, *, export, mode=(0,0,0)):
    dt=FRAME_DT/math.ceil(C*FRAME_DT/(.55*dx))
    path=directory/(name+".txt")
    probes=[[math.floor(p/dx) for p in point] for point in points]
    n=build(path,size,dx,dt,frames,boxes,src,probes,export,mode)
    th=directory/(name+".trace.f32"); f=directory/(name+".volume.f32")
    start=time.monotonic()
    subprocess.run([binary,path,th,f],check=True,
        env={**os.environ,"OMP_NUM_THREADS":os.environ.get("OMP_NUM_THREADS","6")})
    data=np.memmap(f,dtype="<f4",mode="r",shape=(frames,*(n[::-1]//export)))
    trace=np.fromfile(th,dtype="<f4").reshape(frames,len(probes))
    if not np.isfinite(trace).all(): raise ValueError("Nonfinite trace")
    return data, trace, {"dx_m":dx,"dt_s":dt,"export_stride":export,"frames":frames,
         "runtime_s":round(time.monotonic()-start,2),"grid_xyz":n.tolist(),
         "input_sha256":hashlib.sha256(path.read_bytes()).hexdigest()}


def arrivals(a,b):
    level=.08*np.max(abs(b[:45,0]))
    return [float(np.flatnonzero(abs(v[:,0])>level)[0]*FRAME_DT*1000) for v in (a,b)]


def check(directory,binary):
    out={}
    analytic=[]
    for dx in (.1,.05,.025):
        size=(2.4,1.8,1.2)
        data,_,m=invoke(binary,directory,f"exact-{dx}",size,dx,51,[],None,[],export=1,mode=(2,1,1))
        w=C*np.pi*np.linalg.norm(np.asarray([2.,1.,1.])/size)
        exact=data[0].astype(np.float64)*np.cos(w*.020)
        error=np.linalg.norm(data[-1]-exact)/np.linalg.norm(data[0])
        analytic.append(float(error))
    assert analytic[-1]<.006 and analytic[-1]<analytic[0]/10,analytic
    out["exact_3d_mode_normalized_l2"]=analytic
    wall=[("closed","wall",[.95,0,0],[1.05,1,1])]
    _,trace,_=invoke(binary,directory,"closed-wall",(2.,1.,1.),.025,51,wall,
                     [.5,.5,.5],[[1.5,.5,.5],[.6,.5,.5]],export=20)
    assert np.all(trace[:,0]==0) and np.max(np.abs(trace[:,1]))>.01
    out["sealed_wall_transmission"] = float(np.max(np.abs(trace[:,0])))
    # Unbounded-enough interval: both probes before first possible wall return.
    points=[[2.5,2,2],[3.3,2,2],[2,2.5,2],[2,2,2.5]]
    _,trace,_=invoke(binary,directory,"free-flight",(4.,4.,4.),.025,30,[],[2,2,2],points,export=40)
    def peak(v):
        i=int(np.argmax(v))
        frac=.5*(v[i-1]-v[i+1])/(v[i-1]-2*v[i]+v[i+1])
        return (i+frac)*FRAME_DT
    dt=peak(trace[:,1])-peak(trace[:,0])
    assert abs(dt-.8/C)<.00025,(dt,.8/C)
    assert float(np.max(abs(trace[:,0,None]-trace[:,2:])))<1e-4
    out["free_field_delay_0p8m_ms"]=float(dt*1000)
    out["free_field_delay_analytic_ms"]=.8/C*1000
    return out


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("directory",type=Path)
    p.add_argument("--binary",required=True,type=Path)
    p.add_argument("--no-refine",action="store_true")
    cli=p.parse_args()
    directory=cli.directory.resolve();directory.mkdir(parents=True,exist_ok=True)
    plan=parse(HERE.parent/"lokaal.svg")
    boxes=[solid_boxes(plan,m) for m in (False,True)]
    plan_meta={"model":"acoustic-3d-rigid-fdtd-v1", "frame_dt_s":FRAME_DT,
               "size_m":plan["dimensions"],"source_m":plan["source"],"receiver_m":plan["receiver"],
               "input_svg_sha256":plan["sourceSha256"],"cases":["A","B"],"solids":boxes}
    assert [a[0] for a,b in zip(*boxes) if a!=b]==["panel"]
    assert len(boxes[0])==len(boxes[1])==24
    points=[plan["receiver"],[6,3,.18],[6,3,2.70],[2.5,3,1.45],[3.3,3,1.45]]
    plan_meta["probe_positions_m"]=points
    ts=[]; states=[]
    for name,q in zip(("A","B"),boxes):
        d,t,m=invoke(cli.binary,directory,name,plan["dimensions"],DX,FRAMES,q,plan["source"],points,export=2)
        with (directory/(name+".volume.f32")).open("rb") as f:
            m["volume_sha256"]=hashlib.file_digest(f,"sha256").hexdigest()
        assert np.isfinite(d).all() and np.max(np.abs(d[:,0]))>0 and np.max(np.abs(d[:,-1]))>0
        ts.append(t);states.append(m)
        print(name,m,flush=True)
    plan_meta["runs"]=states
    plan_meta["arrival_threshold_ms_A_B"]=arrivals(*ts)
    assert plan_meta["arrival_threshold_ms_A_B"][0]>plan_meta["arrival_threshold_ms_A_B"][1]+.5
    plan_meta["validation"]=check(directory,cli.binary)
    if not cli.no_refine:
        fine=[invoke(cli.binary,directory,"refine-"+name,plan["dimensions"],.02,51,q,
            plan["source"],points,export=50)[1] for name,q in zip(("A","B"),boxes)]
        plan_meta["refine_2cm_arrival_threshold_ms_A_B"]=arrivals(*fine)
        assert np.max(np.abs(np.array(plan_meta["arrival_threshold_ms_A_B"])-arrivals(*fine)))<=.8
    for name,t in zip(("A","B"),ts):
        np.savetxt(directory/(name+"-receiver.csv"),np.column_stack((np.arange(FRAMES)*FRAME_DT,t)),
             delimiter=",",header="time_s,center,below,above,near_source_1,near_source_2",comments="",fmt="%.9g")
    (directory/"report.json").write_text(json.dumps(plan_meta,indent=2)+"\n")
    print({k:v for k,v in plan_meta.items() if k not in {"solids","runs"}},flush=True)
