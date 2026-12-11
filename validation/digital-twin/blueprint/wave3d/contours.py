"""Convert computed signed pressure threshold surfaces to Blender mesh inputs."""
import argparse
import json
from pathlib import Path
import numpy as np
from vtkmodules.vtkCommonDataModel import vtkImageData
from vtkmodules.vtkFiltersCore import vtkFlyingEdges3D
from vtkmodules.util.numpy_support import numpy_to_vtk, vtk_to_numpy

THRESHOLD=.72  # identical relative magnitude in both scenarios and across time


def extract(field, spacing, origin, boxes, value):
    z,y,x=field.shape
    grid=vtkImageData();grid.SetDimensions(x,y,z);grid.SetSpacing(*[spacing]*3)
    grid.SetOrigin(*[origin]*3)
    data=numpy_to_vtk(np.asarray(field).ravel(),deep=True)
    grid.GetPointData().SetScalars(data)
    contour=vtkFlyingEdges3D();contour.SetInputData(grid);contour.SetValue(0,value)
    contour.ComputeNormalsOff();contour.Update()
    result=contour.GetOutput()
    if not result.GetNumberOfPolys():
        return np.empty((0,3),np.float32),np.empty((0,3),np.int32)
    points=vtk_to_numpy(result.GetPoints().GetData()).copy()
    ids=vtk_to_numpy(result.GetPolys().GetConnectivityArray()).reshape(-1,3)
    bounds=points[ids]
    qlo=bounds.min(1);qhi=bounds.max(1)
    valid=np.ones(len(ids),bool)
    # Interpolating against the zero placeholder inside a solid is not physics.
    # Suppress triangles in a one-sample halo; widen by a face margin implicitly
    # via triangle bounding-box intersection rather than centroid selection.
    for _,_,lo,hi in boxes:
        valid &= ~np.all((qlo<=np.asarray(hi)+spacing)&(qhi>=np.asarray(lo)-spacing),axis=1)
    ids=ids[valid]
    keep,remap=np.unique(ids,return_inverse=True)
    return points[keep].astype(np.float32),remap.reshape(-1,3).astype(np.int32)


if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("out",type=Path);p.add_argument("--every",type=int,default=2)
    a=p.parse_args()
    meta=json.loads((a.out/"report.json").read_text())
    target=a.out/"contours";target.mkdir(exist_ok=True)
    for name,run,boxes in zip(meta["cases"],meta["runs"],meta["solids"]):
        s=run["export_stride"];dx=run["dx_m"]
        vol=np.memmap(a.out/(name+".volume.f32"),dtype="<f4",mode="r",
             shape=(run["frames"],*(q//s for q in reversed(run["grid_xyz"]))))
        for f in range(0,len(vol),a.every):
            result={}
            for key,sign in (("plus",1),("minus",-1)):
                v,i=extract(vol[f],s*dx,(s//2+.5)*dx,boxes,THRESHOLD*sign)
                result[key]=v;result[key+"_faces"]=i
            np.savez(target/f"{name}-{f:03d}.npz",**result)
    (target/"meta.json").write_text(json.dumps({"threshold":THRESHOLD,"every":a.every})+"\n")
