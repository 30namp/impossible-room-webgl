from render_egl import Renderer,pose,D
import numpy as np,json
r=Renderer(960,540)
tests=[]
a=r.render(5.099);b=r.render(5.101)
diff=np.abs(np.array(a,dtype=float)-np.array(b,dtype=float))
tests.append({"test":"crossing continuity","world_before":pose(5.099)[2],"world_after":pose(5.101)[2],"mean_rgb_difference":float(diff.mean()),"percent_big_change":float((diff.max(2)>30).mean()*100)})
assert pose(5.099)[2]==0 and pose(5.101)[2]==1
assert diff.mean()<7.0
state={"p":[0,1.68,-2.5],"look":[0,1.7,8],"w":0}
c=r.render(0,state);d=r.render(0,{**state,"portal":False})
c.save(D/'proof'/'portal_on.png');d.save(D/'proof'/'portal_off.png')
diff2=np.abs(np.array(c,dtype=float)-np.array(d,dtype=float))
tests.append({"test":"portal on/off","center_rgb_difference":float(diff2[185:355,400:560].mean()),"whole_rgb_difference":float(diff2.mean())})
assert diff2[185:355,400:560].mean()>10
for name,x in [('left',-1.6),('right',1.6)]:
 s={'p':[x,1.68,-3.0],'look':[0,1.6,0.2],'w':0}
 r.render(0,s).save(D/'proof'/f'parallax_{name}.png')
tests.append({"test":"parallax left and right rendered","verified":True})
(D/'proof'/'technical_qc.json').write_text(json.dumps(tests,indent=2));print(json.dumps(tests,indent=2))
