"""Cross-solver check of direct-field spreading only, not barrier validation."""
import json
import math
import subprocess
from importlib.metadata import version
from pathlib import Path
import numpy as np
import pyroomacoustics as pra

# Exact integer-sample travel times for c=343 m/s, at 2 m and 4 m.
room = pra.ShoeBox([12, 8, 4], fs=34300, max_order=0, materials=pra.Material(0.2), air_absorption=False, ray_tracing=False)
room.set_sound_speed(343)
room.add_source([2, 4, 2])
room.add_microphone_array(np.array([[4, 6], [4, 4], [2, 2]]))
room.compute_rir()
energies = [float(np.sum(np.asarray(room.rir[i][0], dtype=float)**2)) for i in range(2)]
assert all(math.isfinite(e) and e > 0 for e in energies)
external_delta = 10 * math.log10(energies[1] / energies[0])
js = subprocess.check_output(["node", "--input-type=module", "-e", "import {pointLevel} from './packages/core/physics.mjs'; console.log(pointLevel(80,4).levelDb-pointLevel(80,2).levelDb)"], text=True)
internal_delta = float(js)
expected = -20*math.log10(2)
result = {"scope":"free-field direct path only", "solver":"pyroomacoustics", "version":version("pyroomacoustics"),"numpy":version("numpy"),"scipy":version("scipy"),"distance_m":[2,4],"energy":energies,"solver_delta_db":external_delta,"lab_delta_db":internal_delta,"analytic_delta_db":expected,"tolerance_db":0.1,"absolute_difference_db":abs(external_delta-internal_delta)}
Path("artifacts").mkdir(exist_ok=True)
Path("artifacts/cross-solver-free-field.json").write_text(json.dumps(result,indent=2)+"\n")
print(json.dumps(result,indent=2))
assert abs(external_delta-internal_delta) <= 0.1
assert abs(internal_delta-expected)<1e-9
