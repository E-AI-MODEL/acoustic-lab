"""Blender background renderer for mesh inputs created by contours.py."""
import argparse
import json
import math
from pathlib import Path
import sys
import bpy
import numpy as np
from mathutils import Vector

PLUS=(1,.29,.12,1);MINUS=(.045,.56,.94,1)
BG=(.012,.03,.051)

def box(name,lo,hi,color):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(np.asarray(lo)+np.asarray(hi))/2)
    obj=bpy.context.object;obj.name=name;obj.dimensions=np.asarray(hi)-np.asarray(lo);obj.color=color
    return obj

def line(a,b):
    v=Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=.013,depth=v.length,location=(Vector(a)+Vector(b))*.5)
    obj=bpy.context.object;obj.rotation_euler=v.to_track_quat("Z","Y").to_euler()
    obj.color=(.19,.28,.37,1)

def surface(name,v,indices,color):
    mesh=bpy.data.meshes.new(name)
    mesh.vertices.add(len(v));mesh.vertices.foreach_set("co",v.ravel())
    mesh.loops.add(indices.size);mesh.loops.foreach_set("vertex_index",indices.ravel())
    mesh.polygons.add(len(indices))
    mesh.polygons.foreach_set("loop_start",np.arange(0,indices.size,3,dtype=np.int32))
    mesh.polygons.foreach_set("use_smooth",np.ones(len(indices),dtype=bool))
    mesh.update(calc_edges=True)
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
    obj.color=color
    return obj

def render(root,frames):
    meta=json.loads((root/"report.json").read_text())
    w,d,h=meta["size_m"]
    for name,boxes in zip(meta["cases"],meta["solids"]):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        s=bpy.context.scene
        s.render.engine="BLENDER_WORKBENCH"
        s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage=652,424,100
        s.render.image_settings.file_format="PNG"
        s.render.threads_mode="FIXED";s.render.threads=4
        s.view_settings.view_transform="Standard"
        s.world=bpy.data.worlds.new("Nachtblauw");s.world.color=BG
        s.display.render_aa="8"
        sh=s.display.shading
        sh.light,sh.color_type,sh.background_type="STUDIO","OBJECT","WORLD"
        sh.show_shadows=False;sh.show_cavity=False;sh.show_specular_highlight=True
        box("Floor (visual cutaway)",[0,0,-.055],[w,d,-.006],(.035,.059,.084,1))
        for z in (0,h):
            for a,b in [((0,0),(w,0)),((w,0),(w,d)),((w,d),(0,d)),((0,d),(0,0))]:
                line((*a,z),(*b,z))
        for x,y in [(0,0),(w,0),(0,d),(w,d)]:
            line((x,y,0),(x,y,h))
        for label,group,lo,hi in boxes:
            box(label,lo,hi,(.36,.42,.49,1) if group=="panel" else (.11,.168,.22,1))
        for key,color,rad in [("source_m",(.88,.9,.95,1),.093),("receiver_m",(.49,.95,.49,1),.082)]:
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=rad,location=meta[key])
            bpy.context.object.name=key;bpy.context.object.color=color
        cam=bpy.data.cameras.new("Isometric");camera=bpy.data.objects.new("Camera",cam)
        bpy.context.collection.objects.link(camera);s.camera=camera;cam.type="ORTHO";cam.ortho_scale=11.2
        target=Vector((w/2,d/2,h/2-.06))
        for f in frames:
            ang=math.radians(-56+min(f,100)*.14);e=math.radians(26+min(f,100)*.06)
            camera.location=target+Vector((16*math.cos(e)*math.cos(ang),16*math.cos(e)*math.sin(ang),16*math.sin(e)))
            camera.rotation_euler=(target-camera.location).to_track_quat("-Z","Y").to_euler()
            objects=[]
            with np.load(root/"contours"/f"{name}-{f:03d}.npz") as data:
                for sign,color in (("plus",PLUS),("minus",MINUS)):
                    if len(data[sign+"_faces"]):
                        obj=surface(sign,data[sign],data[sign+"_faces"],color)
                        objects.append(obj)
            out=root/"views"/f"{name}-{f:03d}.png";out.parent.mkdir(exist_ok=True)
            s.render.filepath=str(out);bpy.ops.render.render(write_still=True)
            for obj in objects:
                mesh=obj.data;bpy.data.objects.remove(obj,do_unlink=True);bpy.data.meshes.remove(mesh)

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("out",type=Path);p.add_argument("--frames",nargs="*",type=int)
    args=p.parse_args(sys.argv[sys.argv.index("--")+1:])
    step=json.loads((args.out/"contours"/"meta.json").read_text())["every"]
    render(args.out,args.frames or range(0,101,step))
