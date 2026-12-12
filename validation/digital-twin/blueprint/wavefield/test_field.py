import json
import math
import unittest
import numpy as np
from field import C, DT, DX, FRAME_DT, Field, domain, grid, load_plan, run, solids


class Validation(unittest.TestCase):
    def test_exact_rigid_room_mode(self):
        # Exact Neumann standing wave, x order 2, y order 1.
        errors = []
        for dx in (.08, .04, .02):
            # dimensions are exact multiples at every refinement.
            length, width = 4., 3.2
            w = C*np.hypot(2*math.pi/length, math.pi/width)
            x, y = grid((length,width),dx)
            a = np.cos(2*math.pi*x/length)*np.cos(math.pi*y/width)
            dt = DT*dx/DX
            f = Field(np.ones(a.shape,dtype=bool),dx,dt,a,a*np.cos(w*dt))
            steps = round(.026/dt)
            for _ in range(steps):
                f.advance()
            exact = a*np.cos(w*steps*dt)
            errors.append(np.linalg.norm(f.p-exact)/np.linalg.norm(a))
        self.assertLess(errors[-1], .001)
        self.assertLess(errors[-1], errors[0]/10)
        print("Neumann mode normalized L2 error:", [float(v) for v in errors])

    def test_reflection_has_no_transmission_through_closed_wall(self):
        air = np.ones((61,91),bool)
        air[:,44:46] = False
        ini = np.zeros(air.shape)
        ini[30,22] = 1
        f = Field(air, initial=ini)
        for _ in range(440): f.advance()
        self.assertTrue(np.all(f.p[:,44:] == 0))
        self.assertGreater(np.max(np.abs(f.p[:,:44])), .001)
        with self.assertRaises(ValueError): Field(air, dt=.01)

    def test_radial_wave_peak_moves_at_sound_speed(self):
        x,y = grid((6.02,6.02),DX)
        r2 = (x-3.01)**2+(y-3.01)**2
        a = np.exp(-r2/(2*.08**2))
        f = Field(np.ones(a.shape,dtype=bool),initial=a)
        n = round(.004/DT)
        for _ in range(n): f.advance()
        row = f.p[150,151:]
        peak_r = (np.argmax(row)+1)*DX
        self.assertLess(abs(peak_r-C*n*DT), .10)
        self.assertLess(float(np.max(abs(f.p-f.p.T))), 1e-5)
        print("Free-field radial peak (m):", peak_r, "vs", C*n*DT)

    def test_blueprint_screen_and_behind_screen_delay(self):
        plan = load_plan()
        a, b = solids(plan,False), solids(plan,True)
        self.assertEqual([x[0] for x in a], ["panel"])
        self.assertAlmostEqual(a[0][1][1]-b[0][1][1],1.35)
        self.assertTrue(np.any(domain(plan,False,DX)[2] != domain(plan,True,DX)[2]))
        out = {}
        for dx in (.02,.01):
            blocked, moved = [run(plan, move, dx, False)["trace"] for move in (False,True)]
            # Same threshold in both rooms; tied to the moved early peak at that resolution.
            early = round(.018/FRAME_DT)
            level = .08*np.max(np.abs(moved[:early]))
            first = lambda t: int(np.flatnonzero(np.abs(t)>level)[0])*FRAME_DT*1000
            ab = [first(blocked),first(moved)]
            self.assertGreater(ab[0]-ab[1],1.0)
            self.assertGreater(np.max(np.abs(blocked[early:])),level)
            out[str(dx)] = ab
        self.assertLessEqual(max(abs(np.array(out["0.02"])-out["0.01"])),1.)
        print("Threshold arrivals (ms; centered, shifted):",json.dumps(out))


if __name__ == "__main__":
    unittest.main()
