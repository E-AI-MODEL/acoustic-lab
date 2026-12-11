"""Render the existing solver exchange as a metric Blender cutaway. No re-modelling."""
import argparse
import hashlib
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

SCENARIOS = ("clear", "blocked", "moved")
CUTAWAY = {"ceiling", "south", "east"}


def xyz(v):
    pos = tuple(v[key] for key in ("X", "Y", "Z"))
    if not all(math.isfinite(n) for n in pos):
        raise ValueError("Non-finite mesh coordinate")
    return pos


def read_scene(root, name):
    data = (root / f"{name}.scene.json").read_bytes()
    source = json.loads(data)
    project = json.loads((root / f"{name}.project.json").read_text())["scene"]
    d = project["dimensions"]
    planes = [("floor", 2, 0), ("ceiling", 2, d["height"]),
              ("south", 1, 0), ("north", 1, d["width"]),
              ("west", 0, 0), ("east", 0, d["length"])]
    room = source["room"]
    if room["kind"] != "mesh":
        raise ValueError("Expected the existing triangulated solver exchange")
    triangles, ids = room["mesh"]["Triangles"], room["triangleMaterials"]
    if len(triangles) != len(ids):
        raise ValueError("Triangle/material count mismatch")
    buckets = {}
    for index, (triangle, material_id) in enumerate(zip(triangles, ids)):
        points = tuple(xyz(triangle[key]) for key in ("V0", "V1", "V2"))
        if material_id not in source["materials"]:
            raise ValueError("Unknown triangle material")
        face = next((face for face, axis, offset in planes
                     if all(abs(p[axis] - offset) < 1e-8 for p in points)), "screen")
        buckets.setdefault((face, material_id), []).append((index, points))
    if {face for face, _ in buckets} - {"screen"} != {face for face, _, _ in planes}:
        raise ValueError("Room boundary missing from solver mesh")
    return data, source, d, buckets


def color(name, rgba):
    m = bpy.data.materials.new(name)
    m.diffuse_color = rgba
    return m


def component(label, indexed, material):
    points, faces = [], []
    for _, triangle in indexed:
        start = len(points)
        points.extend(triangle)
        faces.append((start, start + 1, start + 2))
    mesh = bpy.data.meshes.new(label)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(label, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(material)
    return obj


def marker(label, position, shape, material):
    if shape == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=.14, location=position)
    else:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=.18, location=position)
    ob = bpy.context.object
    ob.name = label
    ob.data.materials.append(material)
    return ob


def setup_camera(scene, dimensions):
    d = dimensions
    center = Vector((d["length"] / 2, d["width"] / 2, d["height"] * .34))
    camera = bpy.data.cameras.new("Vast vergelijkingsstandpunt")
    ob = bpy.data.objects.new("Camera", camera)
    bpy.context.collection.objects.link(ob)
    ob.location = center + Vector((9, -12, 12))
    ob.rotation_euler = (center - ob.location).to_track_quat("-Z", "Y").to_euler()
    camera.type = "ORTHO"
    camera.ortho_scale = max(d["length"], d["width"], d["height"]) * 1.65
    scene.camera = ob


def render(root, output, name):
    data, source, dims, buckets = read_scene(root, name)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.unit_settings.system = "METRIC"
    s.unit_settings.length_unit = "METERS"
    s.render.engine = "BLENDER_WORKBENCH"
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = 1000, 740, 100
    sh = s.display.shading
    sh.light, sh.color_type, sh.background_type = "STUDIO", "MATERIAL", "WORLD"
    sh.show_shadows, sh.show_cavity, sh.cavity_type = True, True, "BOTH"
    s.world = bpy.data.worlds.new("Achtergrond")
    s.world.color = (.034, .047, .067)
    s.view_settings.view_transform = "Standard"
    boundary = color("Ruimtegrens · weergave", (.44, .54, .62, 1))
    floor = color("Vloer · weergave", (.21, .29, .38, 1))
    absorber = color("Scherm · weergave", (.95, .38, .13, 1))
    restored = {}
    hidden = []
    for (face, material_id), indexed in buckets.items():
        ob = component(f"{face} · {material_id}", indexed,
                       absorber if face == "screen" else floor if face == "floor" else boundary)
        ob["solver_material_id"] = material_id
        for p, (index, original) in zip(ob.data.polygons, indexed):
            actual = [tuple(ob.matrix_world @ ob.data.vertices[v].co) for v in p.vertices]
            for a, b in zip(actual, original):
                if math.dist(a, b) > 1e-6:
                    raise ValueError(f"Blender geometry differs at solver triangle {index}")
            restored[index] = material_id
        if face in CUTAWAY:
            ob.hide_render = True
            ob.hide_set(True)
            hidden.append(face)
    if list(sorted(restored)) != list(range(len(source["room"]["mesh"]["Triangles"]))):
        raise ValueError("Missing or repeated Blender face")
    markers = {}
    for key, label, shape, rgba in [
        ("sources", "Geluidsbron", "sphere", (.23, .79, .44, 1)),
        ("receivers", "Meetpunt", "ico", (.33, .71, 1, 1)),
    ]:
        markers[key] = []
        for i, record in enumerate(source[key], 1):
            p = xyz(record["position"])
            ob = marker(f"{label} {i}", p, shape, color(label, rgba))
            if math.dist(p, ob.location) > 1e-6:
                raise ValueError(f"{label} moved away from its solver position")
            markers[key].append(p)
    setup_camera(s, dims)
    digest = hashlib.sha256(data).hexdigest()
    s["solver_scene_sha256"] = digest
    s["cutaway_display_only"] = True
    s.render.image_settings.file_format = "PNG"
    s.render.filepath = str(output / f"{name}.png")
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(output / f"{name}.blend"))
    bpy.ops.render.render(write_still=True)
    return {"scenario": name, "solverSceneSha256": digest, "verifiedTriangles": len(restored),
            "projectDimensionsM": dims, "cutawayFacesDisplayOnly": sorted(set(hidden)), **markers}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fixture_directory", type=Path)
    parser.add_argument("output_directory", type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    root, output = args.fixture_directory.resolve(), args.output_directory.resolve()
    output.mkdir(parents=True, exist_ok=True)
    results = [render(root, output, name) for name in SCENARIOS]
    (output / "blender-report.json").write_text(json.dumps(results, indent=2) + "\n")


if __name__ == "__main__":
    main()
