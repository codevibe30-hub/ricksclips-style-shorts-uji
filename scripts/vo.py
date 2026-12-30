#!/usr/bin/env python3
import json, subprocess, os, sys
ROOT = os.path.expanduser("~/workspace/ricksclips-style-shorts-uji")
SENT = [
 (0,"Di kampung Sukamaju, Joko jualan bakso keliling tiap pagi."),
 (0,"Gerobaknya bunyi ting ting, anak-anak langsung lari keluar rumah."),
 (1,"Tapi pagi itu, bakso terakhir di pancinya bergerak sendiri."),
 (1,"Makin Joko menatap, makin besar baksonya, sampai sebesar galon air!"),
 (1,"Joko cubit pipinya sendiri. Sakit. Berarti ini beneran!"),
 (2,"Joko lari, dan bakso raksasa itu menggelinding mengejarnya melewati pasar."),
 (2,"Ibu-ibu berteriak, ayam beterbangan, Pak RT jatuh ke tumpukan kerupuk."),
 (3,"Di jembatan sungai, bakso itu memantul seperti bola karet raksasa."),
 (3,"Joko berteriak, berhenti! Ini bakso, bukan utang!"),
 (4,"Anehnya, bakso itu berhenti tepat di tengah lapangan voli."),
 (4,"Warga malah memainkannya, satu kampung tertawa sampai sore."),
 (5,"Malamnya, Joko membagi bakso raksasa itu ke semua tetangga."),
 (5,"Sejak hari itu, gerobak Joko selalu habis sebelum jam sembilan."),
 (0,"Karena bakso yang mengejar penjualnya, ternyata membawa rezeki."),
]
def dur(p):
    r=subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",p],capture_output=True,text=True)
    return float(r.stdout.strip())
items=[]; t=0.25
for i,(scene,text) in enumerate(SENT):
    out=f"{ROOT}/voice/s{i:02d}.wav"
    if not os.path.exists(out):
        r=subprocess.run(["python3",os.path.expanduser("~/workspace/custom-connectors/custom.speko/bin/speko_tts.py"),
          "say","--text",text,"--lang","id","--voice","Puck","--speed","0.97",
          "--instructions","Energetic Indonesian storytelling narrator, clear and expressive, natural pace.",
          "--out",out],capture_output=True,text=True,timeout=180)
        print(i,r.stdout[-500:],r.stderr[-300:])
        if not os.path.exists(out): sys.exit(f"VO gagal kalimat {i}")
    d=dur(out)
    words=text.replace("!","").replace(",","").replace(".","").split()
    weights=[len(w)+1.5 for w in words]; tot=sum(weights); wt=t; wlist=[]
    for w,ww in zip(words,weights):
        wd=d*ww/tot; wlist.append({"w":w,"start":round(wt,3),"end":round(wt+wd,3)}); wt+=wd
    items.append({"i":i,"scene":scene,"text":text,"start":round(t,3),"dur":round(d,3),"words":wlist})
    t+=d+0.12
    print(i,scene,round(d,2),text)
total=t+0.6
json.dump({"sentences":items,"total":round(total,3),"frames":int(total*30)},open(f"{ROOT}/src/timing.json","w"),ensure_ascii=False,indent=1)
# concat VO with gaps
with open(f"{ROOT}/voice/concat.txt","w") as f:
    for i in range(len(SENT)): f.write(f"file 's{i:02d}.wav'\n")
print("TOTAL",round(total,2),"frames",int(total*30),"words",sum(len(s['words']) for s in items))
