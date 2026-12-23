"""形を集める入れ物。座標はゲームと同じ (x, y=上, z)。面は表から見て左下→右下→右上→左上。"""
import math, random
R = random.Random(11)
def add(a,b): return (a[0]+b[0],a[1]+b[1],a[2]+b[2])
def mul(a,k): return (a[0]*k,a[1]*k,a[2]*k)
def sub(a,b): return (a[0]-b[0],a[1]-b[1],a[2]-b[2])
def cross(a,b): return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def norm(a):
    l=math.sqrt(a[0]**2+a[1]**2+a[2]**2) or 1; return (a[0]/l,a[1]/l,a[2]/l)
def pol(r,deg,y=0): t=math.radians(deg); return (r*math.cos(t),y,r*math.sin(t))
class Frame:
    """o=原点, r=右, n=手前(法線)。p(x,y,z) は右・上・手前"""
    def __init__(s,o,n,up=(0,1,0)): s.o=o; s.n=norm(n); s.u=up; s.r=norm(cross(up,s.n))
    def p(s,x,y,z=0): return add(add(add(s.o,mul(s.r,x)),mul(s.u,y)),mul(s.n,z))
    def turn(s,x,y,z,k): # k=1: 右向き面, -1: 左向き面, 2: 裏
        n={1:s.r,-1:mul(s.r,-1),2:mul(s.n,-1),0:s.n}[k]; return Frame(s.p(x,y,z),n)
LM={'facade','sign','shop','paving','asphalt','stone','wood','sand','roof','plain'}  # 光を画像に焼く
VC={'prop','leaf','palm','terr'}                                                       # 光を頂点に焼く
class World:
    def __init__(s): s.g={}; s.lights=[]; s.nav={'bld':[]}; s.sec='s0'
    def grp(s,mat,sec=None):
        k=(sec or s.sec,mat)
        if k not in s.g: s.g[k]={'v':[],'uv':[],'c':[],'f':[],'n':[],'w':[]}
        return s.g[k]
    def poly(s,mat,pts,uvs=None,col=(1,1,1),w=1.0,nrm=None,sec=None):
        g=s.grp(mat,sec); b=len(g['v']); g['v']+=pts; g['uv']+=uvs or [(0,0),(1,0),(1,1),(0,1)][:len(pts)]
        n=norm(cross(sub(pts[1],pts[0]),sub(pts[-1],pts[0]))) if nrm is None else None
        cc=col if isinstance(col[0],(tuple,list)) else [col]*len(pts)
        g['c']+=cc; g['n']+= nrm if nrm else [n]*len(pts); g['f'].append(tuple(range(b,b+len(pts)))); g['w'].append(w)
    def rect(s,mat,f,x0,x1,y0,y1,z=0,uv=(0,0,1,1),col=(1,1,1),w=1.0):
        u0,v0,u1,v1=uv; s.poly(mat,[f.p(x0,y0,z),f.p(x1,y0,z),f.p(x1,y1,z),f.p(x0,y1,z)],[(u0,v0),(u1,v0),(u1,v1),(u0,v1)],col,w)
    def tile(s,mat,f,x0,x1,y0,y1,z=0,sc=4.0,col=(1,1,1),w=1.0): s.rect(mat,f,x0,x1,y0,y1,z,(x0/sc,y0/sc,x1/sc,y1/sc),col,w)
    def box(s,mat,f,x0,x1,y0,y1,z0,z1,col=(1,1,1),w=1.0,skip='',sc=4.0):
        P=f.p
        for k,q in {'f':(P(x0,y0,z1),P(x1,y0,z1),P(x1,y1,z1),P(x0,y1,z1)),'b':(P(x1,y0,z0),P(x0,y0,z0),P(x0,y1,z0),P(x1,y1,z0)),
          'r':(P(x1,y0,z1),P(x1,y0,z0),P(x1,y1,z0),P(x1,y1,z1)),'l':(P(x0,y0,z0),P(x0,y0,z1),P(x0,y1,z1),P(x0,y1,z0)),
          't':(P(x0,y1,z1),P(x1,y1,z1),P(x1,y1,z0),P(x0,y1,z0)),'d':(P(x0,y0,z0),P(x1,y0,z0),P(x1,y0,z1),P(x0,y0,z1))}.items():
            if k in skip: continue
            a,b=(z1-z0,y1-y0) if k in 'rl' else ((x1-x0),(z1-z0)) if k in 'td' else (x1-x0,y1-y0)
            s.poly(mat,list(q),[(0,0),(a/sc,0),(a/sc,b/sc),(0,b/sc)],col,w)
    def tube(s,mat,path,rad,sides=8,col=(1,1,1),cap=False):
        rings=[]
        for i,p in enumerate(path):
            d=norm(sub(path[min(i+1,len(path)-1)],path[max(i-1,0)])); a=norm(cross(d,(0,0,1) if abs(d[2])<.9 else (1,0,0))); b=cross(d,a); r=rad[i] if isinstance(rad,(list,tuple)) else rad
            rings.append([(add(p,add(mul(a,r*math.cos(k/sides*math.tau)),mul(b,r*math.sin(k/sides*math.tau)))),norm(add(mul(a,math.cos(k/sides*math.tau)),mul(b,math.sin(k/sides*math.tau))))) for k in range(sides)])
        for A,B in zip(rings,rings[1:]):
            for k in range(sides):
                j=(k+1)%sides; q=[A[k],A[j],B[j],B[k]]; s.poly(mat,[x[0] for x in q],None,col,1,[x[1] for x in q])
        if cap:
            for rg,rev in((rings[-1],0),(rings[0],1)):
                pts=[x[0] for x in rg]; pts=pts[::-1] if rev else pts; c=mul((sum(p[0] for p in pts),sum(p[1] for p in pts),sum(p[2] for p in pts)),1/sides)
                for k in range(sides): s.poly(mat,[pts[k],pts[(k+1)%sides],c],None,col)
    def cyl(s,mat,c,r,h,sides=12,col=(1,1,1),r2=None): s.tube(mat,[c,add(c,(0,h,0))],[r,r if r2 is None else r2],sides,col,True)
    def ball(s,mat,c,r,col=(1,1,1),nu=8,nv=5,half=False,sy=1.0):
        def P(i,j):
            t=j/nv*(math.pi/2 if half else math.pi); a=i/nu*math.tau; n=(math.sin(t)*math.cos(a),math.cos(t),math.sin(t)*math.sin(a)); return add(c,(n[0]*r,n[1]*r*sy,n[2]*r)),n
        for j in range(nv):
            for i in range(nu):
                q=[P(i,j+1),P(i,j),P(i+1,j),P(i+1,j+1)]
                if j==0: q=[q[0],q[1],q[3]]
                elif j==nv-1 and not half: q=[q[0],q[1],q[2]]
                s.poly(mat,[x[0] for x in q],None,col,1,[x[1] for x in q])
    def light(s,p,col,e,r=.3): s.lights.append((p,col,e,r))
    def spot(s,p,to,col,e,ang=60): s.lights.append((p,col,e,.5,to,ang))
