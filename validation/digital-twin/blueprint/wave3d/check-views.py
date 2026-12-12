"""Verify extracted mesh vertices against actual 3D pressure volumes, before rendering."""
import json
from pathlib import Path
import sys
import numpy as np
from scipy.ndimage import map_coordinates

root=Path(sys.argv[1])
m=json.loads((root/"report.json").read_text())
spec=json.loads((root/"contours"/"meta.json").read_text())
worst=0.
vertex_count=0
for name,run,boxes in zip(m["cases"],m["runs"],m["solids"]):
    spacing=run["dx_m"]*run["export_stride"]
    origin=run["dx_m"]*(run["export_stride"]//2+.5)
    dims=[n//run["export_stride"] for n in run["grid_xyz"][::-1]]
    vol=np.memmap(root/(name+".volume.f32"),dtype="<f4",mode="r",shape=(run["frames"],*dims))
    for k in (0,10,18,32,48):
        with np.load(root/"contours"/f"{name}-{k:03d}.npz") as f:
            if k==0:
                assert not len(f["plus"]) and not len(f["minus"])
                continue
            for key,sign in (("plus",1),("minus",-1)):
                xyz=f[key]
                ids=f[key+"_faces"]
                assert xyz.size>0 and ids.max()<len(xyz) and ids.min()>=0 and np.isfinite(xyz).all()
                p=map_coordinates(vol[k],((xyz-origin)/spacing)[:,::-1].T,order=1,mode="nearest")
                error=float(np.max(np.abs(p-sign*spec["threshold"])))
                worst=max(worst,error)
                assert error<1e-4
                pts=xyz[ids]
                lo=pts.min(1);hi=pts.max(1)
                for _,_,a,b in boxes:
                    assert not np.any(np.all((lo<=np.asarray(b))&(hi>=np.asarray(a)),axis=1))
                vertex_count+=len(xyz)
print(f"{vertex_count:,} vertices checked; max relative pressure residual {worst:.7f}; no triangles overlap solid boxes.")
