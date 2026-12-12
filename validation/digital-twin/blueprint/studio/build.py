"""Bundle the metric blueprint and the verified 3-D pressure data into an offline prototype."""
import argparse
import base64
import hashlib
import html
import json
from pathlib import Path
import sys
import zlib
import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from geometry import at, parse, solver

p=argparse.ArgumentParser()
p.add_argument("volume",type=Path)
p.add_argument("output",type=Path)
p.add_argument("--wasm",type=Path,required=True)
p.add_argument("--wasm-runtime",type=Path,required=True)
p.add_argument("--notices",type=Path,required=True)
args=p.parse_args()
plan=parse(HERE.parent/"lokaal.svg")
report=json.loads((args.volume/"report.json").read_text())
assert report["model"]=="acoustic-3d-rigid-fdtd-v1"
assert report["input_svg_sha256"]==plan["sourceSha256"]
assert report["size_m"]==plan["dimensions"]
assert report["source_m"]==plan["source"] and report["receiver_m"]==plan["receiver"]
parts=[at(plan,False),at(plan,True)]
assert [a["id"] for a,b in zip(*parts) if a!=b]==["panel"]
from xml.etree import ElementTree as ET
shapes=[]
for case,run in zip(report["cases"],report["runs"]):
    f=args.volume/(case+".volume.f32")
    with f.open("rb") as h:
        assert hashlib.file_digest(h,"sha256").hexdigest()==run["volume_sha256"]
    s=run["export_stride"];dx=run["dx_m"]
    v=np.memmap(f,dtype="<f4",mode="r",shape=(run["frames"],*(n//s for n in run["grid_xyz"][::-1])))
    series=v[::2,::2,::2,::2]
    shapes.append(np.clip(np.rint(series/1.35*127),-127,127).astype(np.int16))
packed=b"".join((a+127).astype(np.uint8).tobytes() for a in shapes)
base_solver=solver(parts[0],plan)
panel_triangles=[i for i,p in enumerate([p["id"] for p in parts[0] for _ in p["triangles"]]) if p=="panel"]
assert len(panel_triangles)==12
metadata={"plan":plan,"parts":parts,"listening":{"solver":base_solver,"panelTriangles":panel_triangles},"wave":{"shape":list(shapes[0].shape),"spacing_m":s*dx*2,
       "origin_m":dx*(s//2+.5),"frame_ms":2000*report["frame_dt_s"],
       "encoded_sha256":hashlib.sha256(packed).hexdigest(),
       "val_max":1.35,"arrival_ms":report["arrival_threshold_ms_A_B"]}}
template=(HERE/"index.html.in").read_text()
result=template.replace("__SCENE__",json.dumps(metadata,separators=(",",":"))).replace("__WAVE__",
    base64.b64encode(zlib.compress(packed,7)).decode("ascii")).replace("__ENGINE__",(HERE/"studio.js").read_text())
runtime=args.wasm_runtime.read_text()
assert "globalThis.Go" in runtime
worker=runtime+"\n"+(HERE/"listening-worker.js").read_text()
result=result.replace("__WORKER__",worker).replace("__WASM__",base64.b64encode(zlib.compress(args.wasm.read_bytes(),7)).decode("ascii"))
result=result.replace("__NOTICES__",html.escape(args.notices.read_text()))
args.output.write_text(result)
print(len(result.encode()),"bytes",metadata["wave"])
