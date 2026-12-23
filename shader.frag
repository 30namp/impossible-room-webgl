#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 res;
uniform vec3 cam, target;
uniform float time;
uniform int world;
uniform int portalEnabled;
uniform sampler2D treeTex;
uniform sampler2D groundTex;
#define INF 1e5
struct Hit {
 float distance;
 vec3 normal;
 int materialId;
};
const int GALLERY = 0;
const int FOREST = 1;
const int PORTAL_TO_FOREST = 9;
const int PORTAL_TO_GALLERY = 10;
const int SOLID_WALL = 11;
const float PORTAL_EPSILON = .012;
bool isPortalMaterial(int materialId) {
 return materialId == PORTAL_TO_FOREST
     || materialId == PORTAL_TO_GALLERY;
}
int otherWorld(int worldId) {
 return worldId == GALLERY ? FOREST : GALLERY;
}
float sbox(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
Hit box(vec3 p,vec3 d,vec3 mn,vec3 mx,int m){
 vec3 inv=1./(d+vec3(1e-8));vec3 a=(mn-p)*inv,b=(mx-p)*inv;vec3 lo=min(a,b),hi=max(a,b);
 float t0=max(max(lo.x,lo.y),lo.z),t1=min(min(hi.x,hi.y),hi.z);
 if(t1<max(t0,0.001))return Hit(INF,vec3(0),m);
 float t=t0>0.001?t0:t1;
 vec3 q=p+d*t,mid=(mn+mx)*.5,halfS=(mx-mn)*.5;
 vec3 w=abs((q-mid)/halfS);vec3 n=vec3(0);
 if(w.x>=max(w.y,w.z))n.x=sign(q.x-mid.x);else if(w.y>=w.z)n.y=sign(q.y-mid.y);else n.z=sign(q.z-mid.z);
 if(t0<=.001)n=-n;
 return Hit(t,n,m);
}
Hit sphere(vec3 p,vec3 d,vec3 c,float r,int m){
 vec3 v=p-c;float b=dot(v,d),h=b*b-dot(v,v)+r*r;
 if(h<0.)return Hit(INF,vec3(0),m);float t=-b-sqrt(h);if(t<.001)t=-b+sqrt(h);
 if(t<.001)return Hit(INF,vec3(0),m);return Hit(t,normalize(p+d*t-c),m);
}
Hit ellipsoid(vec3 p,vec3 d,vec3 c,vec3 size,int m){
 vec3 ro=(p-c)/size,rd=d/size;float a=dot(rd,rd),b=dot(ro,rd),h=b*b-a*(dot(ro,ro)-1.);
 if(h<0.)return Hit(INF,vec3(0),m);float t=(-b-sqrt(h))/a;if(t<.001)t=(-b+sqrt(h))/a;
 if(t<.001)return Hit(INF,vec3(0),m);vec3 q=p+d*t;return Hit(t,normalize((q-c)/(size*size)),m);
}
Hit trunk(vec3 p,vec3 d,vec3 c,float radius,float height,int m){
 vec2 v=p.xz-c.xz;float a=dot(d.xz,d.xz),b=dot(v,d.xz),h=b*b-a*(dot(v,v)-radius*radius);
 if(h<0.||a<1e-8)return Hit(INF,vec3(0),m);float t=(-b-sqrt(h))/a;
 if(t<.001)t=(-b+sqrt(h))/a;vec3 q=p+d*t;
 if(t<.001||q.y<c.y||q.y>c.y+height)return Hit(INF,vec3(0),m);return Hit(t,normalize(vec3(q.x-c.x,0,q.z-c.z)),m);
}
float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float n=dot(i,vec3(1.,57.,113.));
 return mix(mix(mix(fract(sin(n)*43758.5453),fract(sin(n+1.)*43758.5453),f.x),mix(fract(sin(n+57.)*43758.5453),fract(sin(n+58.)*43758.5453),f.x),f.y),
 mix(mix(fract(sin(n+113.)*43758.5453),fract(sin(n+114.)*43758.5453),f.x),mix(fract(sin(n+170.)*43758.5453),fract(sin(n+171.)*43758.5453),f.x),f.y),f.z);
}
Hit cone(vec3 p,vec3 d,vec3 c,float radius,float height,int m){
 // c is base center; finite cone with radius at base and zero radius at tip
 vec3 v=p-c;float k=radius/height;float r=radius-k*v.y;
 float A=dot(d.xz,d.xz)-k*k*d.y*d.y,B=dot(v.xz,d.xz)+r*k*d.y,C=dot(v.xz,v.xz)-r*r;
 float disc=B*B-A*C;float best=INF;vec3 n=vec3(0);
 if(disc>=0.&&abs(A)>1e-8){float a=(-B-sqrt(disc))/A,b=(-B+sqrt(disc))/A;
  float t=min(a,b);float yy=v.y+t*d.y;if(t>.001&&yy>=0.&&yy<=height)best=t;
  t=max(a,b);yy=v.y+t*d.y;if(t>.001&&yy>=0.&&yy<=height&&t<best)best=t;
  if(best<INF){vec3 q=v+d*best;n=normalize(vec3(q.x,k*(radius-k*q.y),q.z));}
 }
 if(abs(d.y)>1e-8){float t=-v.y/d.y;vec2 q=v.xz+d.xz*t;if(t>.001&&t<best&&dot(q,q)<radius*radius){best=t;n=vec3(0,-1,0);}}
 return Hit(best,n,m);
}
Hit treeSprite(vec3 origin,vec3 direction,vec3 center,float height,int idx,float mirror,int materialId){
 vec2 facing=normalize(cam.xz-center.xz+vec2(.0001)); vec2 right=vec2(facing.y,-facing.x);
 float den=dot(direction.xz,facing);if(abs(den)<.001)return Hit(INF,vec3(0),materialId);
 float distance=dot(center.xz-origin.xz,facing)/den;if(distance<.001)return Hit(INF,vec3(0),materialId);
 vec3 q=origin+direction*distance;float width=height*.64;float x=dot(q.xz-center.xz,right)/width+.5;float y=(q.y-center.y)/height;
 if(x<0.||x>1.||y<0.||y>1.)return Hit(INF,vec3(0),materialId);if(mirror<0.)x=1.-x;
 float lod=clamp(log2(max(distance*.23,1.)),0.,3.8);vec4 sampleColor=textureLod(treeTex,vec2((float(idx)+clamp(x,.008,.992))/3.,1.-y),lod);
 if (sampleColor.a < .47)
  return Hit(INF, vec3(0), materialId);
 return Hit(distance, sampleColor.rgb, materialId);
}
void add(inout Hit h,Hit b){if(b.distance<h.distance)h=b;}
bool insideDoor(vec3 point) {
 return abs(point.x) < .94
     && point.y > .06
     && point.y < 2.66;
}
Hit scene(vec3 origin, vec3 direction, int worldId) {
 Hit nearestHit = Hit(INF,vec3(0),0);
 if (worldId == GALLERY) {
   add(nearestHit,box(origin,direction,vec3(-11,0,-12),vec3(11,7,12),1));
   Hit boothHit=box(origin,direction,vec3(-1.72,.045,0),vec3(1.72,3.38,3.45),2);vec3 boothPoint=origin+boothHit.distance*direction;
   if(boothHit.distance<INF&&abs(boothPoint.z)<.003&&direction.z>0.&&insideDoor(boothPoint))boothHit.materialId = portalEnabled == 1
        ? PORTAL_TO_FOREST
        : SOLID_WALL;
   add(nearestHit,boothHit);add(nearestHit,box(origin,direction,vec3(-1.94,.015,-.21),vec3(1.94,.065,3.68),3));
   // Museum: white benches and plinths, abstract wall artwork, skylight strips.
   add(nearestHit,box(origin,direction,vec3(-7.3,0,-1.7),vec3(-5.4,.7,1.8),3));
   add(nearestHit,box(origin,direction,vec3(5.4,0,-1.7),vec3(7.3,.7,1.8),3));
   add(nearestHit,box(origin,direction,vec3(-10.97,1.4,-5.7),vec3(-10.80,4.7,-1.7),13));
   add(nearestHit,box(origin,direction,vec3(-10.97,1.4,.3),vec3(-10.8,4.7,4.3),14));
   add(nearestHit,box(origin,direction,vec3(10.80,1.4,-3.3),vec3(10.97,4.7,1.2),14));
   // Art on the rear wall makes the gallery unmistakable through the return aperture.
   add(nearestHit,box(origin,direction,vec3(-2.95,1.45,-11.99),vec3(2.95,4.85,-11.76),14));
   add(nearestHit,box(origin,direction,vec3(-.72,0,-8.25),vec3(.72,1.13,-6.8),3));
   add(nearestHit,sphere(origin,direction,vec3(0,1.68,-7.52),.55,15));

   add(nearestHit,box(origin,direction,vec3(-5.2,0,6.6),vec3(-3.9,1.2,8.),3));add(nearestHit,sphere(origin,direction,vec3(-4.55,1.8,7.3),.58,15));
   add(nearestHit,box(origin,direction,vec3(4.0,0,6.6),vec3(5.3,1.2,8.),3));add(nearestHit,sphere(origin,direction,vec3(4.65,1.85,7.3),.62,15));
 }else{
   // A totally different world: open, sunlit forest with an actual horizon and no enclosing room.
   if(direction.y<-.00001){float t=-origin.y/direction.y;if(t>.001)add(nearestHit,Hit(t,vec3(0,1,0),20));}
   // Return portal sits by itself in the clearing. Only rays crossing its aperture switch worlds.
   if(direction.z<-.00001){float t=-origin.z/direction.z;vec3 q=origin+direction*t;if(t>.001&&insideDoor(q))add(nearestHit,Hit(t,vec3(0,0,1),portalEnabled == 1 ? PORTAL_TO_GALLERY : SOLID_WALL));}
   add(nearestHit,box(origin,direction,vec3(-1.12,.025,-.13),vec3(-.94,2.77,.13),23));add(nearestHit,box(origin,direction,vec3(.94,.025,-.13),vec3(1.12,2.77,.13),23));
   add(nearestHit,box(origin,direction,vec3(-1.12,2.66,-.13),vec3(1.12,2.82,.13),23));
   // Textured tree billboards placed at actual independent 3D world coordinates.
   // Alpha-tested ray intersection preserves foreground parallax and the portal's true perspective.
   for(int k=0;k<12;k++){
     for(int side=0;side<2;side++){
       float fi=float(k),sgn=side==0?-1.:1.,seed=hash(vec2(fi, float(side)+11.));
       float z=1.6+fi*3.05+seed*1.6;float x=sgn*(2.85+1.25*hash(vec2(fi+7.,float(side))));
       float ht=7.6+seed*4.5;
       vec3 c=vec3(x,0,z);int idx=int(mod(fi+float(side),3.));add(nearestHit,treeSprite(origin,direction,c,ht,idx,sgn,26));
       // Smaller saplings are still independent 3D locations.
       if(k<8){float bx=x*.68;add(nearestHit,treeSprite(origin,direction,vec3(bx,0,z+.8),1.25+seed*1.15,2,sgn,26));}
     }
   }
   for(int j=0;j<12;j++){
     float fi=float(j),z=-4.+fi*3.8;for(int side=0;side<2;side++){
       float seed=hash(vec2(fi,float(side)+71.)),x=(side==0?-1.:1.)*(6.1+seed*9.0),ht=7.1+seed*5.;
       vec3 c=vec3(x,0,z);add(nearestHit,treeSprite(origin,direction,c,ht,int(mod(fi+float(side)+1.,3.)),side==0?-1.:1.,26));
     }
   }
   for(int j=0;j<13;j++){
     float fi=float(j);float x=-19.+3.1*fi;float z=35.+hash(vec2(fi,42.))*5.;float ht=9.+5.*hash(vec2(fi,12.));
     add(nearestHit,treeSprite(origin,direction,vec3(x,0,z),ht,int(mod(fi,3.)),1.,26));
     // Behind the entry, a second forest line prevents a bare horizon on the return shot.
     add(nearestHit,treeSprite(origin,direction,vec3(x,0,-12.+hash(vec2(fi,81.))*4.),ht,int(mod(fi+1.,3.)),-1.,26));
   }
   // natural stones near edges of the path
   add(nearestHit,ellipsoid(origin,direction,vec3(-1.87,.12,3.5),vec3(.55,.35,.37),25));add(nearestHit,ellipsoid(origin,direction,vec3(2.0,.13,7.2),vec3(.54,.40,.65),25));
   add(nearestHit,ellipsoid(origin,direction,vec3(-2.2,.12,11.),vec3(.80,.42,.55),25));
 }
 return nearestHit;
}
float lineGrid(vec2 x,float step,float width){vec2 a=abs(fract(x/step+.5)-.5)*step;return 1.-smoothstep(width,width*2.5,min(a.x,a.y));}
vec3 sky(vec3 d,int w){
 if(w==0)return vec3(.77,.83,.88);
 float y=max(d.y,0.);vec3 blue=mix(vec3(.75,.86,.75),vec3(.24,.62,.94),smoothstep(0.,.85,y));float sun=pow(max(dot(d,normalize(vec3(-.55,.72,.36))),0.),180.);
 float clouds=noise3(vec3(d.x*7.,d.z*7.,d.y*4.))*noise3(vec3(d.x*13.+10.,d.z*13.,d.y*3.));blue=mix(blue,vec3(.99,.97,.88),smoothstep(.45,.77,clouds)*.7);
 return blue+vec3(1.,.88,.55)*sun*2.;
}
vec3 surf(vec3 q,vec3 n,vec3 d,int m,int w){
 if(m==26){vec3 tex=pow(n,vec3(1.04));return tex*1.48+vec3(.023,.055,.015);}
 vec3 base=vec3(.5,.52,.52),emit=vec3(0);float metal=0.;float rough=0.;
 if(m==1){
  if(n.y>.5){float grid=lineGrid(q.xz,2.05,.014);float marb=noise3(q*1.7)+.4*noise3(q*6.); base=mix(vec3(.76,.73,.68),vec3(.49,.50,.51),grid*.45);base+=(marb-.65)*.09;metal=.5;}
  else if(n.y<-.5){base=vec3(.81,.83,.83);if(abs(q.x)<6.&&abs(fract(q.z/4.5+.5)-.5)<.055)emit=vec3(1.0,1.0,.92)*.65;}
  else{base=vec3(.86,.85,.82);float trim=step(.987,fract(q.y/2.5));base-=trim*.04;float g=abs(fract(q.z/3.5)-.5);if(abs(n.x)>.5&&q.y>5.1&&g<.40)emit=vec3(.36,.52,.69)*.55;}
 }
 if(m==2){base=vec3(.46,.48,.47)+vec3(.04,.04,.034)*noise3(q*8.);
  float frame=abs(q.z)<.006?max(abs(q.x)-.94,abs(q.y-1.36)-1.30):999.;
  if(frame>-.005&&frame<.060&&q.y>.03&&q.y<2.75)emit=vec3(.05,.58,.48)*1.6;else if(frame<.135&&frame>.06)base=vec3(.065,.07,.07);
  if(abs(fract(q.y/.67)-.5)<.008)base*=.84;
  if(q.y>3.32||abs(q.x)>1.67)base*=1.08;
 }
 if(m==3){base=vec3(.46,.43,.38);metal=.08;}
 if(m==11){base=vec3(.032,.035,.038);}
 if(m==13||m==14){vec2 uv=abs(n.z)>.5?q.xy:vec2(q.z,q.y);float z=sin(uv.x*2.2+uv.y*1.4)+cos(uv.y*2.0-uv.x*.8);base=m==13?mix(vec3(.10,.18,.24),vec3(.86,.46,.24),smoothstep(-.4,.4,z)):mix(vec3(.18,.34,.36),vec3(.93,.73,.44),smoothstep(-.4,.5,z));}
 if(m==15){base=vec3(.32,.31,.29);metal=.85;}
 if(m==20){
   float path=abs(q.x-.48*sin(q.z*.24));float v=noise3(q*1.0)*.6+noise3(q*5.2)*.4;float speck=noise3(q*37.);
   vec3 moss=mix(vec3(.095,.21,.045),vec3(.31,.52,.085),v);
   moss+=vec3(.11,.13,.025)*(speck-.5);float blades=pow(hash(floor(q.xz*29.)),5.)*.5;moss+=vec3(.07,.12,.02)*blades;
   vec3 dirt=mix(vec3(.43,.29,.12),vec3(.74,.59,.35),v);dirt*=.91+.18*speck;float mixv=smoothstep(.78,1.35,path+(v-.5)*.45);
   float lod=clamp(log2(max(length(q-cam)*.65,1.)),0.,6.);vec3 tex=textureLod(groundTex,q.xz*.75,lod).rgb;tex=pow(tex,vec3(1.05));moss=mix(moss,tex*1.10,.62);base=mix(dirt,moss,mixv);rough=.25;
   float blossom=step(.95,hash(floor(q.xz*15.)))*mixv; base=mix(base,vec3(.75,.62,.20),blossom*.45);
 }
 if(m==21){
   float bark=noise3(vec3(q.x*24.,q.y*2.1,q.z*24.));float ridge=pow(abs(sin(q.y*1.2+q.x*73.+noise3(q*3.)*5.)),3.);
   base=mix(vec3(.18,.085,.035),vec3(.48,.30,.15),bark)*(.85+.15*ridge);
   base=mix(base,vec3(.18,.25,.07),exp(-q.y*.7)*noise3(q*5.)*.5);
 }
 if(m==22||m==24){
   float n1=noise3(q*3.9+vec3(0,0,.03*time)),n2=noise3(q*22.0);float leaf=step(.56,n2);
   float needle=pow(abs(sin(q.y*21.+q.x*38.+q.z*35.+n1*8.)),3.);
   base=m==22?mix(vec3(.040,.15,.055),vec3(.19,.42,.12),n1):mix(vec3(.09,.24,.045),vec3(.36,.55,.13),n1);
   base=mix(base,vec3(.44,.67,.19),leaf*(.20+.40*needle));
   base*=.74+.26*noise3(q*8.);
   // variation across canopy clusters; translucent-ish backlighting from the sun
   emit=vec3(.075,.12,.018)*pow(max(n.y,0.),2.)*(.25+.75*n2);
 }
 if(m==23){base=vec3(.29,.19,.075);float g=noise3(vec3(q.x*8.,q.y*.8,q.z*8.));base*=.8+.4*g;if(abs(n.z)>.5)base+=vec3(.12,.06,.02);}
 if(m==25){base=mix(vec3(.27,.29,.26),vec3(.55,.53,.47),noise3(q*8.));}
 vec3 lp=w==0?vec3(-3.3,6.6,-2.5):vec3(-22.,35.,18.);
 vec3 delta=lp-q;float dist=length(delta);vec3 light=delta/dist;
 float diff=max(dot(n,light),0.);float visibility=1.;
 if(diff>.02&&m!=11){
  Hit sh=scene(q+n*.024,light,w);
  if(sh.distance<dist-.05&&sh.materialId!=9&&sh.materialId!=10)visibility=w==0?.48:.40;
 }
 vec3 col;
 if(w==0){col=base*(vec3(.84,.84,.83)+diff*visibility*vec3(.77,.70,.60));}
 else{
  // saturated morning sunlight and cool open-sky fill
  col=base*(vec3(.62,.74,.78)+diff*visibility*vec3(1.20,.95,.47)); 
  if(m==22||m==24){float back=pow(max(dot(-n,light),0.),1.3);col+=base*back*.46+emit;}
 }
 float rim=pow(1.-max(dot(n,-d),0.),3.);col+=base*rim*metal*.32;
 if(w==1&&m==20){float nearTrunks=exp(-abs(q.x)*.22);col+=vec3(.025,.038,.006)*nearTrunks;}
 return col+emit;
}
vec3 trace(vec3 origin, vec3 direction,
           int worldId, bool allowReflection) {
 float distanceTravelled=0.;vec3 color=vec3(0);
 for(int bounceIndex=0;bounceIndex<5;bounceIndex++){
  Hit hit = scene(origin, direction, worldId);
  if (hit.distance > INF * .5) return sky(direction, worldId);
  vec3 hitPoint = origin + direction * hit.distance;
  distanceTravelled += hit.distance;
  if (isPortalMaterial(hit.materialId)) {
   worldId = otherWorld(worldId);
   origin = hitPoint + direction * PORTAL_EPSILON;
   continue;
  }
  color=surf(hitPoint,hit.normal,direction,hit.materialId,worldId);
  // Very subtle, local floor reflection: mirrored primary ray with a second world-aware sample.
  if(allowReflection&&abs(hit.normal.y-1.)<.1&&hitPoint.y<.025&&(hit.materialId==1||hit.materialId==4)){
    vec3 reflectedDirection=reflect(direction,hit.normal);vec3 reflectedOrigin=hitPoint+reflectedDirection*.02;int reflectedWorld=worldId;vec3 reflectedColor=sky(reflectedDirection,reflectedWorld);
    for(int reflectionStep=0;reflectionStep<3;reflectionStep++){Hit reflectionHit=scene(reflectedOrigin,reflectedDirection,reflectedWorld);if(reflectionHit.distance>INF*.5)break;vec3 reflectionPoint=reflectedOrigin+reflectedDirection*reflectionHit.distance;if(isPortalMaterial(reflectionHit.materialId)){reflectedWorld=otherWorld(reflectedWorld);reflectedOrigin=reflectionPoint+reflectedDirection*PORTAL_EPSILON;continue;}reflectedColor=surf(reflectionPoint,reflectionHit.normal,reflectedDirection,reflectionHit.materialId,reflectedWorld);break;}
    color=mix(color,reflectedColor,.24+.26*pow(1.-abs(direction.y),4.));
  }
  float fog=1.-exp(-distanceTravelled*(worldId==1?.009:.0015)); color=mix(color,worldId==1?vec3(.36,.55,.47):sky(direction,worldId)*.68,fog);
  return color;
 }
 return color;
}
void main(){
 vec2 uv=(2.*gl_FragCoord.xy-res)/res.y;vec3 f=normalize(target-cam),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
 vec3 rayDirection = normalize(f*1.25+r*uv.x+u*uv.y);
 vec3 col = trace(cam, rayDirection, world, true);
 col=1.-exp(-col*1.32);
 col=pow(col,vec3(.90));
 float vign=1.-.15*dot(uv/vec2(res.x/res.y,1.),uv/vec2(res.x/res.y,1.));
 col*=vign;
 col+=vec3((hash(gl_FragCoord.xy)-.5)*.008);
 outColor=vec4(clamp(col,0.,1.),1.);
}
