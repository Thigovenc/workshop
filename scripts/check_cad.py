#!/usr/bin/env python3
"""Validate the CAD files of an output folder.

    python3 scripts/check_cad.py <output-dir>

STEP: read in OpenCascade (pip install cadquery-ocp) — one valid solid per part, volume and position equal to
the project's parts. DXF: strict read + audit with ezdxf (pip install ezdxf). Exits 1 on any problem.
"""
import json, math, sys, os

out = sys.argv[1] if len(sys.argv) > 1 else '.'
bundle = json.load(open(os.path.join(out, 'project.json')))
data = bundle['langs'][bundle['default']]
parts = [(f, p) for f in data['items'] for p in f['parts']]
problems = 0

# ---------- STEP ----------
try:
    from OCP.STEPControl import STEPControl_Reader
    from OCP.IFSelect import IFSelect_RetDone
    from OCP.TopExp import TopExp_Explorer
    from OCP.TopAbs import TopAbs_SOLID
    from OCP.BRepCheck import BRepCheck_Analyzer
    from OCP.GProp import GProp_GProps
    from OCP.BRepGProp import BRepGProp
    from OCP.Bnd import Bnd_Box
    from OCP.BRepBndLib import BRepBndLib
except ImportError:
    print('STEP: skipped (pip install cadquery-ocp)')
else:
    r = STEPControl_Reader()
    if r.ReadFile(os.path.join(out, 'model.step')) != IFSelect_RetDone:
        print('STEP: cannot read'); sys.exit(1)
    r.TransferRoots()
    ex = TopExp_Explorer(r.OneShape(), TopAbs_SOLID)
    solids = []
    while ex.More():
        solids.append(ex.Current()); ex.Next()

    def expected(f, p):
        d = p['dims']
        if p['type'] == 'tube':
            a, b = p['section']; t = p['wall']
            vol = (a * b - (a - 2 * t) * (b - 2 * t)) * p['length']
            if p.get('mitre'):  # true 45-degree ends
                vol -= (a * b - (a - 2 * t) * (b - 2 * t)) * d['xyz'.index(p['mitre']['across'])] / 2 * p['cuts'].count('45')
        else:
            vol = d[0] * d[1] * d[2] - (4 * p['notch'][0] * p['notch'][1] * d[1] if p.get('notch') else 0)
            vol -= sum(c['w'] * c['d'] * d[1] for c in p.get('cutouts') or [])
        tr = f['transform']; th = math.radians(tr['rot']); c, s = math.cos(th), math.sin(th)
        xs, zs = [], []
        for x in (p['pos'][0], p['pos'][0] + d[0]):
            for z in (p['pos'][2], p['pos'][2] + d[2]):
                xs.append(tr['x'] + x * c + z * s); zs.append(tr['z'] - x * s + z * c)
        return vol, (min(xs), p['pos'][1], min(zs), max(xs), p['pos'][1] + d[1], max(zs))

    bad = 0; worst_v = 0; worst_p = 0
    for sol, (f, p) in zip(solids, parts):
        ok = BRepCheck_Analyzer(sol).IsValid()
        g = GProp_GProps(); BRepGProp.VolumeProperties_s(sol, g)
        b = Bnd_Box(); b.SetGap(0); BRepBndLib.Add_s(sol, b, False)
        mn, mx = b.CornerMin(), b.CornerMax()
        vol, box = expected(f, p)
        worst_v = max(worst_v, abs(g.Mass() - vol) / max(vol, 1))
        worst_p = max(worst_p, max(abs(a - e) for a, e in zip((mn.X(), mn.Y(), mn.Z(), mx.X(), mx.Y(), mx.Z()), box)))
        if not ok: bad += 1
    fine = len(solids) == len(parts) and bad == 0 and worst_v < 1e-4 and worst_p < 0.01
    problems += 0 if fine else 1
    print(f"STEP: {len(solids)} solids for {len(parts)} parts | invalid: {bad} | max volume error {worst_v:.1e} | max position error {worst_p:.3f} mm -> {'OK' if fine else 'PROBLEM'}")

# ---------- DXF ----------
try:
    import ezdxf
    from ezdxf import recover
except ImportError:
    print('DXF: skipped (pip install ezdxf)')
else:
    from collections import Counter
    for name in ('parts.dxf', 'cutting-plan.dxf'):
        path = os.path.join(out, name)
        try:
            ezdxf.readfile(path)
            doc, aud = recover.readfile(path)
            c = Counter(e.dxf.layer for e in doc.modelspace())
            drills = sum(v for k, v in c.items() if k.startswith('DRILL'))
            ok = len(aud.errors) == 0
            problems += 0 if ok else 1
            print(f"DXF {name}: {sum(c.values())} entities, {drills} holes, layers {len(c)} | audit errors {len(aud.errors)} -> {'OK' if ok else 'PROBLEM'}")
        except Exception as e:
            problems += 1; print(f'DXF {name}: FAILED {e}')

sys.exit(1 if problems else 0)
