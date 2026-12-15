"""One authored metric SVG → part schedule and native solver mesh. No inferred dimensions."""
import argparse, hashlib, json, math
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).parent
BANDS = [125, 250, 500, 1000, 2000, 4000]
MATERIALS = {
    # Explicit fixture assumptions, not product or measured values.
    "oak": [.17,.15,.13,.12,.12,.12], "paint": [.08,.07,.06,.06,.07,.09],
    "ceiling": [.20,.30,.45,.55,.60,.65], "glass": [.18,.07,.05,.04,.03,.02],
    "door": [.15,.10,.08,.07,.07,.08], "metal": [.05,.05,.06,.07,.08,.08],
    "fabric": [.10,.20,.41,.62,.75,.80],
}
TOL = 1e-8


def parse(path):
    raw = path.read_bytes()
    nodes = {e.attrib["id"]:e.attrib for e in ET.fromstring(raw).iter() if "id" in e.attrib}
    def n(a,key):
        val=float(a[key])/100
        if not math.isfinite(val):
            raise ValueError(f"Ongeldig getal: {key}")
        return val
    a=nodes["room"]; ox,oy=n(a,"x"),n(a,"y")
    L,W,H=n(a,"width"),n(a,"height"),n(a,"data-height")
    if min(L,W,H)<=0: raise ValueError("Ongeldige kamermaat")
    openings={}
    for name in ("door","window"):
        b=nodes[name]; x0,x1=sorted((n(b,"x1")-ox,n(b,"x2")-ox))
        y0,y1=W-(n(b,"y1")-oy),W-(n(b,"y2")-oy)
        z,h=n(b,"data-z"),n(b,"data-height")
        wall="north" if abs(y0-W)<TOL else "south" if abs(y0)<TOL else None
        if not wall or abs(y0-y1)>TOL or not 0<x0<x1<L or not 0<=z<z+h<=H:
            raise ValueError(f"Ongeldige opening: {name}")
        if wall in openings: raise ValueError("Overlappende wandindeling")
        openings[wall]={"id":name,"x0":x0,"x1":x1,"y":y0,"z":z,"h":h}
    items={}
    for ident,b in nodes.items():
        kind=b.get("data-kind")
        if not kind: continue
        x=n(b,"x")-ox; w=n(b,"width"); d=n(b,"height")
        y=W-(n(b,"y")-oy)-d
        z=n(b,"data-lift") if "data-lift" in b else 0
        h=n(b,"data-height")
        shift=n(b,"data-move-y") if kind=="panel" else 0
        if min(w,d,h)<=0 or not 0<=x<x+w<=L or not 0<=y-shift<=y<y+d<=W or not 0<=z<z+h<=H:
            raise ValueError(f"Object buiten kamer: {ident}")
        items[ident]={"kind":kind,"box":[x,y,z,w,d,h],"shift":shift}
    points={}
    for key in ("source","receiver"):
        b=nodes[key]; x,y,z=n(b,"cx")-ox,W-(n(b,"cy")-oy),n(b,"data-z")
        if not (0<x<L and 0<y<W and 0<z<H): raise ValueError("Meet- of bronpunt buiten kamer")
        points[key]=[x,y,z]
    return {"sourceSha256":hashlib.sha256(raw).hexdigest(),"dimensions":[L,W,H],
            "openings":openings,"items":items,**points}


def at(plan, moved=False):
    L,W,H=plan["dimensions"]
    parts=[]
    def quad(key,group,mat,vertices,flip=False):
        a,b,c,d=vertices
        triangles=[[a,b,c],[a,c,d]] if not flip else [[a,c,b],[a,d,c]]
        parts.append({"id":key,"group":group,"material":mat,"triangles":triangles})
    quad("floor","floor","oak",[(0,0,0),(L,0,0),(L,W,0),(0,W,0)])
    quad("ceiling","cut","ceiling",[(0,0,H),(0,W,H),(L,W,H),(L,0,H)])
    quad("west","envelope","paint",[(0,0,0),(0,W,0),(0,W,H),(0,0,H)])
    quad("east","cut","paint",[(L,W,0),(L,0,0),(L,0,H),(L,W,H)])
    for name,y in (("north",W),("south",0)):
        o=plan["openings"][name]; x0,x1,z,top=o["x0"],o["x1"],o["z"],o["z"]+o["h"]
        # Regular grid at the opening edges: no T-junctions at internal seams.
        cells=[(a,b,c,d) for a,b in zip([0,x0,x1],[x0,x1,L])
                for c,d in zip([0,z,top],[z,top,H]) if d-c>TOL]
        for j,(a,b,c,d) in enumerate(cells):
            opening=(a,b,c,d)==(x0,x1,z,top)
            key=o["id"] if opening else f"{name}-{j}"
            group=(("front-opening" if opening else "cut") if name=="south"
                   else ("opening" if opening else "envelope"))
            quad(key,group,("glass" if key=="window" else "door") if opening else "paint",
                 [(a,y,c),(b,y,c),(b,y,d),(a,y,d)],flip=name=="south")
    def box(key,group,mat,b):
        x,y,z,w,d,h=b; q=[(x,y,z),(x+w,y,z),(x+w,y+d,z),(x,y+d,z),
                          (x,y,z+h),(x+w,y,z+h),(x+w,y+d,z+h),(x,y+d,z+h)]
        faces=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
        parts.append({"id":key,"group":group,"material":mat,"triangles":
                      [[q[a],q[b],q[c]] if second==0 else [q[a],q[c],q[d]]
                       for a,b,c,d in faces for second in (0,1)]})
    for key,item in plan["items"].items():
        x,y,z,w,d,h=item["box"]; k=item["kind"]
        if k=="panel":
            box(key,"panel","fabric",[x,y-(item["shift"] if moved else 0),z,w,d,h])
        elif k in {"desk","chair"}:
            seat=h if k=="desk" else .45
            top=.045; leg=.035; inset=.045
            box(key+"-blad","furniture","oak",[x,y,seat-top,w,d,top])
            for i,(dx,dy) in enumerate(((inset,inset),(w-inset-leg,inset),
                                          (inset,d-inset-leg),(w-inset-leg,d-inset-leg))):
                box(f"{key}-poot{i+1}","furniture","metal",[x+dx,y+dy,.012,leg,leg,seat-top-.012])
            if k=="chair":
                box(key+"-rug","furniture","oak",[x,y+d-.045,seat,w,.038,h-seat])
        else:
            box(key,"furniture","oak",[x,y,.012,w,d,h-.012])
    return parts


def solver(parts, plan):
    def v(pos):return dict(zip("XYZ",pos))
    def t(c):return dict(zip(("V0","V1","V2"),map(v,c)))
    material_ids=[p["material"] for p in parts for _ in p["triangles"]]
    orientation={"W":1,"X":0,"Y":0,"Z":0}
    return {"room":{"kind":"mesh","mesh":{"Triangles":[t(c) for p in parts for c in p["triangles"]]},
                    "meshMaterial":"paint","triangleMaterials":material_ids},
            "materials":{key:{"name":key,"absorptionByBand":values,"scatteringByBand":[.14]*6}
                         for key,values in MATERIALS.items()},
            "sources":[{"position":v(plan["source"]),"orientation":orientation,"gainDb":0,"directivity":{"type":"omni"}}],
            "receivers":[{"position":v(plan["receiver"]),"orientation":orientation,"type":"omni"}],
            "bandSpec":{"CenterFreqs":BANDS,"LowerEdges":[f/math.sqrt(2) for f in BANDS],
                         "UpperEdges":[f*math.sqrt(2) for f in BANDS]},"sampleRate":24000}


def encode(record):
    return (json.dumps(record,separators=(",",":"))+"\n").encode()


def generate(src,output):
    output.mkdir(parents=True,exist_ok=True)
    plan=parse(src)
    A,B=at(plan),at(plan,True)
    C=[p for p in A if p["id"]!="panel"]
    assert [a["id"] for a,b in zip(A,B) if a!=b]==["panel"]
    assert len({p["id"] for p in A})==len(A)
    proof={}
    for key,parts in (("clear",C),("blocked",A),("moved",B)):
        data=encode(solver(parts,plan))
        (output/f"{key}.scene.json").write_bytes(data)
        proof[key]=hashlib.sha256(data).hexdigest()
    scene={"plan":plan,"scenes":{"clear":C,"blocked":A,"moved":B},"solverSceneSha256":proof}
    (output/"blueprint.json").write_bytes(encode(scene))
    print("SVG →", len(A),"parts;",sum(len(p["triangles"]) for p in A),"solver triangles")


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("output",type=Path);p.add_argument("--source",type=Path,default=ROOT/"lokaal.svg")
    a=p.parse_args();generate(a.source,a.output)
