import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from geometry import ROOT, at, generate, parse


class Blueprint(unittest.TestCase):
    def setUp(self):
        self.plan = parse(ROOT / "lokaal.svg")

    def test_metric_source_includes_openings_and_fixed_points(self):
        self.assertEqual(self.plan["dimensions"], [8, 6, 3])
        self.assertAlmostEqual(self.plan["openings"]["north"]["x1"] -
                               self.plan["openings"]["north"]["x0"], 2.4)
        self.assertEqual(self.plan["openings"]["south"]["h"], 2.1)
        self.assertEqual(self.plan["source"], [2, 3, 1.45])
        self.assertEqual(self.plan["receiver"], [6, 3, 1.45])

    def test_motion_changes_only_screen_and_clears_geometric_interval(self):
        a,b = at(self.plan), at(self.plan, True)
        self.assertEqual([x["id"] for x,y in zip(a,b) if x != y], ["panel"])
        A,B = (next(x for x in xset if x["id"]=="panel") for xset in (a,b))
        ys = lambda x: [v[1] for tri in x["triangles"] for v in tri]
        self.assertTrue(min(ys(A)) < 3 < max(ys(A)))
        self.assertLess(max(ys(B)),3)
        for y,z in zip(ys(A),ys(B)):
            self.assertAlmostEqual(y-z,1.35)

    def test_unknown_height_stops_generation(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"bad.svg"
            p.write_text((ROOT/"lokaal.svg").read_text().replace('data-height="300"',''))
            with self.assertRaises(KeyError):
                generate(p,Path(tmp)/"build")
            self.assertFalse((Path(tmp)/"build"/"blueprint.json").exists())

    def test_manifest_binds_exact_mesh(self):
        with tempfile.TemporaryDirectory() as tmp:
            output=Path(tmp)
            generate(ROOT/"lokaal.svg",output)
            m=json.loads((output/"blueprint.json").read_text())
            self.assertEqual(m["plan"]["sourceSha256"],hashlib.sha256((ROOT/"lokaal.svg").read_bytes()).hexdigest())
            for key, sha in m["solverSceneSha256"].items():
                raw=(output/f"{key}.scene.json").read_bytes()
                self.assertEqual(hashlib.sha256(raw).hexdigest(),sha)
                source=json.loads(raw)
                self.assertEqual(len(source["room"]["mesh"]["Triangles"]),
                                 sum(len(p["triangles"]) for p in m["scenes"][key]))
                self.assertEqual(source["room"]["triangleMaterials"],
                                 [p["material"] for p in m["scenes"][key] for _ in p["triangles"]])


if __name__=="__main__":
    unittest.main()
