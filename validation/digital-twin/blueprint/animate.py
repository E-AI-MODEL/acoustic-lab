"""Reconstruct the numerical assignment in Blender and render a fixed comparison."""
import argparse, hashlib, json, math, sys
from pathlib import Path
import bpy
from mathutils import Vector

FPS=16
FRAMES=272
COLORS={"oak":(.64,.39,.19,1),"paint":(.72,.79,.80,1),"ceiling":(.75,.79,.82,1),
        "glass":(.29,.64,.77,1),"door":(.49,.29,.15,1),"metal":(.12,.19,.23,1),
        "fabric":(.91,.34,.12,1)}


def mat(name,color):
    m=bpy.data.materials.new(name)
    m.diffuse_color=color
    return m


def from_faces(part, material):
    points=[p for tri in part["triangles"] for p in tri]
    mesh=bpy.data.meshes.new(part["id"])
    mesh.from_pydata(points,[],[(i,i+1,i+2) for i in range(0,len(points),3)])
    mesh.update()
    ob=bpy.data.objects.new(part["id"],mesh)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(material)
    ob["acoustic_material"]=part["material"]
    assert all(math.dist(a,b.co)<1e-6 for a,b in zip(points,mesh.vertices))
    return ob


def finish_transition(ob, start, distance):
    ob.location=(0,0,distance)
    ob.scale=(.001,.001,.001)
    for attr in ("location","scale"):
        ob.keyframe_insert(attr,frame=max(1,start-1))
    ob.location=(0,0,0)
    ob.scale=(1,1,1)
    for attr in ("location","scale"):
        ob.keyframe_insert(attr,frame=start+12)


def serial_mesh(parts):
    return [dict(zip(("V0","V1","V2"),(dict(zip("XYZ",p)) for p in triangle)))
            for part in parts for triangle in part["triangles"]]


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input",type=Path);parser.add_argument("output",type=Path)
    parser.add_argument("--stills",action="store_true")
    args=parser.parse_args(sys.argv[sys.argv.index("--")+1:])
    out=args.output.resolve();out.mkdir(parents=True,exist_ok=True)
    state=json.loads((args.input/"blueprint.json").read_text())
    plan=state["plan"]; a,b=state["scenes"]["blocked"],state["scenes"]["moved"]
    for key,parts in state["scenes"].items():
        raw=(args.input/f"{key}.scene.json").read_bytes()
        assert hashlib.sha256(raw).hexdigest()==state["solverSceneSha256"][key]
        scene=json.loads(raw)
        assert serial_mesh(parts)==scene["room"]["mesh"]["Triangles"]
        assert [p["material"] for p in parts for _ in p["triangles"]]==scene["room"]["triangleMaterials"]

    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    s.unit_settings.system="METRIC";s.unit_settings.length_unit="METERS"
    s.render.engine="BLENDER_WORKBENCH"
    s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage=960,624,100
    s.render.fps=FPS;s.frame_start=1;s.frame_end=FRAMES
    s.render.image_settings.file_format="PNG"
    s.view_settings.view_transform="Standard"
    s.world=bpy.data.worlds.new("Nachtblauw");s.world.color=(.055,.084,.126)
    sh=s.display.shading
    sh.light,sh.color_type,sh.background_type="STUDIO","MATERIAL","WORLD"
    sh.show_shadows,sh.show_cavity,sh.cavity_type=True,True,"BOTH"
    sh.curvature_ridge_factor=.75;sh.curvature_valley_factor=.9
    sh.show_specular_highlight=True
    mats={n:mat(n,c) for n,c in COLORS.items()}
    offsets={}
    for i,part in enumerate(a):
        name,group=part["id"],part["group"]
        ob=from_faces(part,mats[part["material"]])
        offsets[group]=offsets.get(group,0)+1
        if group=="cut":
            # Keep the actual boundary in the .blend file, out of the camera only.
            ob.hide_render=True
            ob.hide_set(True)
            continue
        if group=="front-opening":
            ob.hide_render=False # show the actual south door even in cutaway
        stage={"floor":20,"envelope":34,"opening":56,"front-opening":61,
               "furniture":74,"panel":126}[group]
        finish_transition(ob,stage+(offsets[group]-1)*min(3,2 if group=="furniture" else 3),1.25)
        if name=="panel":
            a_pos=Vector(a[i]["triangles"][0][0]); b_pos=Vector(b[i]["triangles"][0][0])
            assert all(math.dist(Vector(v)+b_pos-a_pos,w)<1e-6
                       for tri,other in zip(a[i]["triangles"],b[i]["triangles"])
                       for v,w in zip(tri,other))
            ob.keyframe_insert("location",frame=190)
            ob.location=b_pos-a_pos;ob.keyframe_insert("location",frame=215)
    for key,color,label in (("source",(.14,.80,.52,1),"Bron"),("receiver",(.16,.66,.97,1),"Meetpunt")):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=.15,location=plan[key])
        ob=bpy.context.object;ob.name=label;ob.data.materials.append(mat(label,color))
        ob.scale=(.001,.001,.001);ob.keyframe_insert("scale",frame=118)
        ob.scale=(1,1,1);ob.keyframe_insert("scale",frame=128)

    # Camera-only lead-in and guides. Neither is included in the solver.
    cam=bpy.data.cameras.new("Lokaal 01");camera=bpy.data.objects.new("Camera",cam)
    bpy.context.collection.objects.link(camera);s.camera=camera;cam.type="ORTHO"
    for frame,az,elev,scale,focus in (
        (1,-88,88,11.8,(4,3,.0)),(36,-66,66,12.6,(4,3,.1)),
        (84,-59,38,12.4,(4,3,.8)),(138,-57,32,12.1,(4,3,1)),
        (185,-57,32,12.1,(4,3,1)),(226,-57,32,12.1,(4,3,1)),
        (272,-57,32,12.1,(4,3,1)),
    ):
        a1,e=math.radians(az),math.radians(elev)
        target=Vector(focus);camera.location=target+Vector((14*math.cos(e)*math.cos(a1),
                        14*math.cos(e)*math.sin(a1),14*math.sin(e)))
        camera.rotation_euler=(target-camera.location).to_track_quat("-Z","Y").to_euler()
        camera.keyframe_insert("location",frame=frame);camera.keyframe_insert("rotation_euler",frame=frame)
        cam.ortho_scale=scale;cam.keyframe_insert("ortho_scale",frame=frame)
    s["fictief_lokaal"]=True
    s["bron_svg_sha256"]=plan["sourceSha256"]
    s["solver_scenes"]=json.dumps(state["solverSceneSha256"])
    s.frame_set(158)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/"lokaal01.blend"))
    if args.stills:
        for i in (68,112,166,238):
            s.frame_set(i);s.render.filepath=str(out/f"frame_{i:04d}.png")
            bpy.ops.render.render(write_still=True)
    else:
        s.render.filepath=str(out/"frame_")
        bpy.ops.render.render(animation=True)


if __name__=="__main__":
    main()
