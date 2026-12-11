"""Bundle trace evidence and the actual early received sample series locally."""
import argparse, hashlib, json, math, struct
from pathlib import Path

HERE=Path(__file__).parent
WINDOW_MS=42


def load(root,name):
    return json.loads((root/name).read_text())


def payload(root):
    m=load(root,"blueprint.json")
    proof=load(root,"solver-report.json")
    traces=load(root,"path-trace.json")
    rate=proof["sampleRate"];count=int(rate*WINDOW_MS/1000)+1
    assert rate==24000 and proof["basicFeasibilityPassed"] and not proof["releaseReady"]
    reports={r["scenario"]:r for r in proof["results"]}
    packs={}
    def coords(x):return [x["X"],x["Y"],x["Z"]]
    for key in ("blocked","moved"):
        trace=next(t for t in traces if t["scenario"]==key); report=reports[key]
        sha=hashlib.sha256((root/f"{key}.scene.json").read_bytes()).hexdigest()
        assert sha==trace["solverSceneSha256"]==report["solverSceneSha256"]==m["solverSceneSha256"][key]
        raw=(root/f"{key}.rir.f32le").read_bytes()
        assert len(raw)==proof["samplesPerRir"]*4
        dense=struct.unpack(f"<{count}f",raw[:count*4])
        assert all(math.isfinite(x) for x in dense)
        events=[]
        for i,event in enumerate(trace["events"]):
            line=list(map(coords,event["tracePath"]))
            order=len(line)-2; milliseconds=event["timeSeconds"]*1000
            assert event["kind"] in (0,1) and (event["kind"]==0)==(order==0)
            assert abs(sum(math.dist(a,b) for a,b in zip(line,line[1:]))-event["distanceMeters"])<1e-6
            assert abs(milliseconds/event["distanceMeters"]-1000/trace["soundSpeedMps"])<1e-8
            events.append({"id":i+1,"ms":round(milliseconds,7),"metres":round(event["distanceMeters"],7),
                           "order":order,"line":line})
        assert sum(x["order"]==0 for x in events)==report["directCount"]
        assert sum(x["order"]>0 for x in events)==report["specularEventCount"]
        panel=next(p for p in m["scenes"][key] if p["id"]=="panel")
        xy=list(zip(*[q for triangle in panel["triangles"] for q in triangle]))
        packs[key]={"paths":events,"block":coords(trace["obstruction"]) if trace["obstruction"] else None,
                    "panel":[[min(x),max(x)] for x in xy],"signal":list(dense),
                    "sha":sha,"rate":rate}
    common={k:m["plan"][k] for k in ("source","receiver","dimensions","openings","items")}
    peak=max(abs(x) for p in packs.values() for x in p["signal"])
    assert peak>0
    return {"scenario":packs,"room":common,"sharedPeak":peak,"durationMs":WINDOW_MS,
            "modelSpeed":traces[0]["soundSpeedMps"]}


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("scene",type=Path);p.add_argument("out",type=Path)
    a=p.parse_args()
    record=payload(a.scene)
    html=(HERE/"viewer.html.in").read_text().replace("/*DATA*/",json.dumps(record,separators=(",",":")))
    a.out.parent.mkdir(exist_ok=True,parents=True)
    a.out.write_text(html)
    print("Gebundeld: twee scènes, 30 routes, dezelfde schaal voor beide signalen.")
