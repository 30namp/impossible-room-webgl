"""Reproduce the exact WebGL2 fragment shader with Mesa GLES3; no alternate geometry or image assets."""
import ctypes as C, os, sys, time, math, json, argparse
from pathlib import Path
from PIL import Image
os.environ['EGL_PLATFORM']='surfaceless'
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','1')
E=C.CDLL('libEGL.so.1');G=C.CDLL('libGLESv2.so.2')
I=C.c_int;U=C.c_uint;F=C.c_float;P=C.c_void_p;S=C.c_char_p
def func(lib,name,restype,*args):
 fn=getattr(lib,name);fn.restype=restype;fn.argtypes=args;return fn
getdisplay=func(E,'eglGetDisplay',P,P);init=func(E,'eglInitialize',U,P,C.POINTER(I),C.POINTER(I));bind=func(E,'eglBindAPI',U,U);choose=func(E,'eglChooseConfig',U,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I));surface=func(E,'eglCreatePbufferSurface',P,P,P,C.POINTER(I));context=func(E,'eglCreateContext',P,P,P,P,C.POINTER(I));make=func(E,'eglMakeCurrent',U,P,P,P,P)
D=Path(__file__).parent
FRAMES=[
(0,[-3.4,1.98,-4.65],[0,1.58,.65],0),(2.4,[-1.85,1.8,-5.15],[0,1.5,.7],0),(4.1,[0,1.68,-1.7],[0,1.75,8],0),(5.1,[0,1.68,0],[0,1.75,8],0),(5.1001,[0,1.68,.0002],[0,1.75,8],1),(7.6,[0,1.68,7],[0,2.7,24],1),(10.5,[-1.3,1.75,14.2],[.7,3.1,23],1),(12.4,[-1.3,1.75,14.2],[.7,3.1,23],1),(14.2,[1.6,1.7,6.6],[0,1.6,0],1),(15.8,[0,1.68,.0002],[0,1.68,-6],1),(15.8001,[0,1.68,-.0002],[0,1.68,-6],0),(17.2,[0,1.68,-3],[0,1.68,-9],0)]
def pose(t):
 t=max(0,min(17.2,t));i=0
 while i<len(FRAMES)-2 and t>=FRAMES[i+1][0]:i+=1
 a,b=FRAMES[i:i+2];e=(t-a[0])/(b[0]-a[0]);lin=lambda x,y:[a+(b-a)*e for a,b in zip(x,y)]
 p=lin(a[1],b[1]);look=lin(a[2],b[2])
 if 12.4<t<14.2:
  e=(t-12.4)/1.8;e=e*e*(3-2*e);ang=.165-3.069*e;pitch=.254*(1-e)-.015*e
  look=[p[0]+math.sin(ang)*math.cos(pitch)*8,p[1]+math.sin(pitch)*8,p[2]+math.cos(ang)*math.cos(pitch)*8]
 return p,look,int(p[2]>=0)
class Renderer:
 def __init__(self,w,h):
  self.w,self.h=w,h;d=getdisplay(None);a,b=I(),I();assert init(d,C.byref(a),C.byref(b)), 'EGL initialize failed';assert bind(0x30a0)
  cfg=P();n=I();attrs=(I*13)(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038)
  assert choose(d,attrs,C.byref(cfg),1,C.byref(n)) and n.value,'config'
  s=surface(d,cfg,(I*5)(0x3057,w,0x3056,h,0x3038));c=context(d,cfg,None,(I*3)(0x3098,3,0x3038));assert make(d,s,s,c), 'make current'
  self.gl=lambda name,ret,*args:func(G,name,ret,*args)
  gl=self.gl
  create=gl('glCreateShader',U,U);source=gl('glShaderSource',None,U,I,C.POINTER(S),C.POINTER(I));compile=gl('glCompileShader',None,U);get=gl('glGetShaderiv',None,U,U,C.POINTER(I));log=gl('glGetShaderInfoLog',None,U,I,C.POINTER(I),P)
  def make_shader(kind,txt):
   ix=create(kind);src=S(txt.encode());source(ix,1,C.byref(src),None);compile(ix);ok=I();get(ix,0x8B81,C.byref(ok))
   if not ok.value:
    buf=C.create_string_buffer(16384);log(ix,len(buf),None,buf);raise RuntimeError(buf.value.decode())
   return ix
  v=make_shader(0x8b31,'#version 300 es\nvoid main(){ vec2 p=gl_VertexID==0?vec2(-1,-1):gl_VertexID==1?vec2(3,-1):vec2(-1,3);gl_Position=vec4(p,0.,1.); }')
  f=make_shader(0x8b30,(D/'shader.frag').read_text())
  prog=gl('glCreateProgram',U)();attach=gl('glAttachShader',None,U,U);attach(prog,v);attach(prog,f);gl('glLinkProgram',None,U)(prog);okay=I();gl('glGetProgramiv',None,U,U,C.POINTER(I))(prog,0x8b82,C.byref(okay));assert okay.value, 'link'
  gl('glUseProgram',None,U)(prog);loc=gl('glGetUniformLocation',I,U,S);
  gen=gl('glGenTextures',None,I,C.POINTER(U));active=gl('glActiveTexture',None,U);bindtex=gl('glBindTexture',None,U,U);param=gl('glTexParameteri',None,U,U,I);image=gl('glTexImage2D',None,U,I,I,I,I,I,U,U,P);mipmap=gl('glGenerateMipmap',None,U);uni=gl('glUniform1i',None,I,I)
  for i,name,file in [(0,'treeTex','trees_atlas.png'),(1,'groundTex','forest_floor.jpg')]:
   tex=U();gen(1,C.byref(tex));active(0x84C0+i);bindtex(0x0DE1,tex);param(0x0DE1,0x2801,0x2703);param(0x0DE1,0x2800,0x2601);param(0x0DE1,0x2802,0x812F if i==0 else 0x2901);param(0x0DE1,0x2803,0x812F if i==0 else 0x2901)
   im=Image.open(D/'assets'/file).convert('RGBA');raw=C.create_string_buffer(im.tobytes());image(0x0DE1,0,0x1908,im.width,im.height,0,0x1908,0x1401,raw);mipmap(0x0DE1);uni(loc(prog,name.encode()),i)
  self.u={n:loc(prog,n.encode()) for n in ('res','cam','target','world','time','portalEnabled')};gl('glViewport',None,I,I,I,I)(0,0,w,h);gl('glUniform2f',None,I,F,F)(self.u['res'],w,h);self.u3=gl('glUniform3f',None,I,F,F,F);self.u1i=gl('glUniform1i',None,I,I);self.u1f=gl('glUniform1f',None,I,F);self.draw=gl('glDrawArrays',None,U,I,I);self.read=gl('glReadPixels',None,I,I,I,I,U,U,P);self.buf=C.create_string_buffer(w*h*4);print('GLES',gl('glGetString',S,U)(0x1F02),gl('glGetString',S,U)(0x1F01),flush=True,file=sys.stderr)
 def render(self,t,state=None):
  p,look,w=pose(t) if state is None else (state['p'],state['look'],state['w']);self.u3(self.u['cam'],*p);self.u3(self.u['target'],*look);self.u1i(self.u['world'],w);self.u1i(self.u['portalEnabled'],0 if state and state.get('portal') is False else 1);self.u1f(self.u['time'],t);self.draw(4,0,3);self.read(0,0,self.w,self.h,0x1908,0x1401,self.buf)
  return Image.frombytes('RGBA',(self.w,self.h),self.buf.raw).transpose(Image.Transpose.FLIP_TOP_BOTTOM).convert('RGB')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--width',type=int,default=960);p.add_argument('--height',type=int,default=540);p.add_argument('--samples',action='store_true');p.add_argument('--fps',type=int,default=24);p.add_argument('--duration',type=float,default=17.2);p.add_argument('--output');p.add_argument('--speed',type=float,default=1.0);a=p.parse_args();r=Renderer(a.width,a.height)
 if a.samples:
  for t in (0,2.4,4.1,5.05,5.2,7.6,10.5,14.2,15.9):
   t0=time.monotonic();r.render(t).save(D/'proof'/f'{t:05.2f}.png');print(t,round(time.monotonic()-t0,2),pose(t),flush=True)
 else:
  import subprocess
  cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{a.width}x{a.height}','-r',str(a.fps),'-i','-','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p',a.output or str(D/'video'/'proof.mp4')]
  proc=subprocess.Popen(cmd,stdin=subprocess.PIPE);start=time.monotonic()
  for i in range(math.ceil(a.duration*a.fps)):
   proc.stdin.write(r.render(i/a.fps*a.speed).tobytes())
   if i%a.fps==0:print('render',i,'seconds',round(time.monotonic()-start,1),flush=True)
  proc.stdin.close();assert proc.wait()==0
