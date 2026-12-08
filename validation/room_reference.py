"""Independent implementation check, uniform absorption only. Not a measured room."""
import json
import subprocess
from pathlib import Path
from importlib.metadata import version
import pyroomacoustics as pra

# Fixed geometry and uniform energy absorption, no air absorption.
room = pra.ShoeBox([10, 10, 10], fs=16000, materials=pra.Material(1 / 6),
                   max_order=0, air_absorption=False, ray_tracing=False)
room.set_sound_speed(343)
theory = {m: float(room.rt60_theory(formula=m)) for m in ("sabine", "eyring")}
js = """
import {readFileSync} from 'node:fs';
import {FACES,evaluateScene} from './packages/core/room.mjs';
const seed=JSON.parse(readFileSync('data/materials/references.json','utf8')).records[0];
const r={...seed,id:'uniform-fixture',name:'Synthetic fixture',bands:[{hz:500,value:1/6}],status:'user-confirmed'};
const s={dimensions:{length:10,width:10,height:10},materials:[r],surfaces:Object.fromEntries(FACES.map(f=>[f,{baseId:r.id,treatment:null}]))};
const b=evaluateScene(s).bands.find(x=>x.hz===500);
console.log(JSON.stringify({sabine:b.sabine,eyring:b.eyring}));
"""
ours = json.loads(subprocess.check_output(["node","--input-type=module","-e",js],text=True))
errors = {m: abs(theory[m] - ours[m]) for m in theory}
# Library uses an unrounded speed-of-sound factor; our model uses 0.161 s/m.
result = {"scope":"uniform theoretical model only; not empirical validation",
          "solver_version":version("pyroomacoustics"),"room_m":[10,10,10],
          "alpha":1/6,"reference_s":theory,"lab_s":ours,"absolute_difference_s":errors,"tolerance_s":0.005}
Path("artifacts").mkdir(exist_ok=True)
Path("artifacts/cross-solver-room.json").write_text(json.dumps(result,indent=2)+"\n")
print(json.dumps(result,indent=2))
assert all(e <= 0.005 for e in errors.values())
