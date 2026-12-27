"""spec.md の寸法どおりに街を置く。"""
import math, json
from geo import *
MOUTH=90; MHW=13
BR={'戎橋':(270,7.5),'相合橋':(330,5.2),'日本橋':(30,5.2),'太左衛門橋':(150,5.2),'道頓堀橋':(210,5.2)}
def deck_y(r): return 5+1.7*math.sin(math.pi*min(1,max(0,(r-58)/41))) if r<99 else 5.0
def hexc(h): h=h.lstrip('#'); h=h if len(h)==6 else ''.join(c*2 for c in h); return tuple((int(h[i:i+2],16)/255)**2.2 for i in(0,2,4))
WHITE=hexc('#e8e4dc'); DARK=hexc('#22262b'); STEEL=hexc('#8b9197'); GOLD=hexc('#e8b03a'); CONC=hexc('#a29b90')
WARM=(1.0,.62,.28); COOL=(.35,.75,1.0); PINK=(1.0,.25,.6)
def build(W,SG):
    def uvs(k):
        x,y,w,h=SG[k]; e=2; return((x+e)/4096,1-(y+h-e)/2048,(x+w-e)/4096,1-(y+e)/2048)
    def sect(deg): return 's%d'%(int((deg%360)//60))
    def arc_ring(mat,r0,r1,y0,y1,cuts=(),seg=5.0,sc=4.0,col=(1,1,1),flip=False):
        """輪の形の地面。cuts=[(角度,半幅)]"""
        cs=sorted(cuts); arcs=[]
        if not cs: arcs=[((0,0),(360,0))]
        else:
            for i,(d,h) in enumerate(cs):
                d2,h2=cs[(i+1)%len(cs)]; d2+=360 if i+1==len(cs) else 0; arcs.append(((d,h),(d2,-h2)))
        for (a,ha),(b,hb) in arcs:
            at=lambda r,t:(lambda A,B:A+(B-A)*t)(a+math.degrees(math.asin(ha/r)) if ha else a,b+math.degrees(math.asin(hb/r)) if hb else b)
            n=max(1,round(math.radians(b-a)*r1/seg)); m=max(1,round((r1-r0)/seg)) if r1-r0>8 else 1
            for i in range(n):
                for j in range(m):
                    ra=r0+(r1-r0)*j/m; rb=r0+(r1-r0)*(j+1)/m; ya=y0+(y1-y0)*j/m; yb=y0+(y1-y0)*(j+1)/m
                    p=[pol(rb,at(rb,i/n),yb),pol(ra,at(ra,i/n),ya),pol(ra,at(ra,(i+1)/n),ya),pol(rb,at(rb,(i+1)/n),yb)]
                    if flip: p=p[::-1]
                    W.sec=sect(at(rb,(i+.5)/n)); W.poly(mat,p,[(q[0]/sc,q[2]/sc) for q in p],col)
    def arc_wall(mat,r0,r1,y0,y1,inward,cuts=(),seg=5.0,sc=4.0,col=(1,1,1)):
        cs=sorted(cuts) or None; rngs=[(0,360)] if not cs else [(d+math.degrees(math.asin(h/r0)),cs[(i+1)%len(cs)][0]+(360 if i+1==len(cs) else 0)-math.degrees(math.asin(cs[(i+1)%len(cs)][1]/r0))) for i,(d,h) in enumerate(cs)]
        for a,b in rngs:
            n=max(1,round(math.radians(b-a)*r0/seg))
            for i in range(n):
                t0=a+(b-a)*i/n; t1=a+(b-a)*(i+1)/n
                if inward: t0,t1=t1,t0
                u=math.radians(abs(t1-t0))*r0/sc; k=i*u
                W.sec=sect((t0+t1)/2); W.poly(mat,[pol(r0,t1,y0),pol(r0,t0,y0),pol(r1,t0,y1),pol(r1,t1,y1)],[(k,y0/sc),(k+u,y0/sc),(k+u,y1/sc),(k,y1/sc)],col)
    M=(MOUTH,MHW)
    # ---- 地面
    arc_ring('paving',92,99,1.2,1.2,[M]); arc_ring('paving',99,113,1.2,1.2,[M],7)
    arc_wall('stone',92,92,-1.6,1.2,True,[M],col=(.75,.75,.78)); arc_wall('stone',113,113,1.2,5,True,[M])
    arc_ring('paving',113,117,5.12,5.12); arc_ring('asphalt',117,127,5,5); arc_ring('paving',127,131,5.12,5.12)
    arc_ring('paving',131,146,5.05,5.05,[M],7); arc_ring('sand',146,172,5.05,1.6,[M],6,6); arc_ring('sand',172,202,1.6,-1.8,[M],8,6)
    for d in range(0,360,3): # 車線
        W.sec=sect(d); p=lambda r,a:pol(r,a,5.03)
        W.poly('plain',[p(122.15,d),p(121.85,d),p(121.85,d+1.5),p(122.15,d+1.5)],None,WHITE,.5)
    for r in(117.4,126.6):
        for d in range(0,360,4): W.sec=sect(d); p=lambda r,a:pol(r,a,5.03); W.poly('plain',[p(r+.1,d),p(r-.1,d),p(r-.1,d+4),p(r+.1,d+4)],None,WHITE,.4)
    # 水門の壁と環状道路の橋の裏
    f=Frame((0,0,0),(0,0,1)); W.sec='s1'
    for sx in(-1,1):
        for z0,z1,y in[(91.1,98.1,1.2),(98.1,130,5),(130,160,5),(160,172,3),(172,192,1)]:
            if sx<0: q=[(-13,-2,z1),(-13,-2,z0),(-13,y,z0),(-13,y,z1)]
            else: q=[(13,-2,z0),(13,-2,z1),(13,y,z1),(13,y,z0)]
            W.sec='s1' if sx<0 else 's1'; W.poly('stone',q,[(z1/4,-.5),(z0/4,-.5),(z0/4,y/4),(z1/4,y/4)])
        for z in range(100,190,9): W.ball('glow',(sx*12.8,.9,z),.16,(1,.6,.25),6,4)
    W.poly('plain',[(-14,4.2,112),(14,4.2,112),(14,4.2,130.4),(-14,4.2,130.4)],None,CONC)
    W.poly('plain',[(14,4.2,111.9),(-14,4.2,111.9),(-14,5.1,111.9),(14,5.1,111.9)],None,WHITE); W.poly('plain',[(-14,4.2,131),(14,4.2,131),(14,5.1,131),(-14,5.1,131)],None,WHITE)
    for z,n in((112.2,-1),(130.7,1)):
        for x in range(-14,15,2): W.box('prop',Frame((x,5.1,z),(0,0,1)),-.06,.06,0,1.1,-.06,.06,STEEL)
        W.box('prop',Frame((0,6.2,z),(0,0,1)),-14,14,0,.1,-.08,.08,STEEL); W.box('glow',Frame((0,5.0,z),(0,0,1)),-14,14,0,.07,-.12,.12,COOL)
    def lobby(fr,x0,x1,y0,y1,z,c=(.95,.62,.30)):
        n=max(1,round((x1-x0)/1.6)); W.rect('plain',fr,x0,x1,y0,y1,z,col=WHITE)
        for k in range(n):
            a,b=x0+(x1-x0)*k/n+.09,x0+(x1-x0)*(k+1)/n-.09; g=lambda v:(c[0]*v,c[1]*v,c[2]*v); W.poly('glow',[fr.p(a,y0+.12,z+.03),fr.p(b,y0+.12,z+.03),fr.p(b,y1-.35,z+.03),fr.p(a,y1-.35,z+.03)],None,[g(.10),g(.10),g(.42),g(.42)]); W.box('prop',fr,(a+b)/2-.02,(a+b)/2+.02,y0+.12,y1-.35,z+.03,z+.07,DARK)
    W.lobby=lobby
    # ---- 建物
    fc=lambda i:((i%4)/4,1-((i>>2)+1)/2)
    def facade(fr,x0,x1,y0,y1,z,st):
        cx,cy=fc(st); w=x1-x0; u1=min(1,w/12)
        y=y0
        while y<y1-.3:
            t=min(y1,y+20); hh=t-y; W.rect('facade',fr,x0,x1,y,t,z,(cx+.002,cy+.001,cx+.25*u1-.002,cy+.5*hh/24)); y=t
    def shop(fr,x0,x1,y0,y1,z,i): 
        n=max(1,round((x1-x0)/7)); 
        for k in range(n): 
            j=(i+k*5)%16; W.rect('shop',fr,x0+(x1-x0)*k/n,x0+(x1-x0)*(k+1)/n,y0,y1,z,((j%4)/4+.001,1-((j>>2)+1)/4+.002,(j%4)/4+.249,1-(j>>2)/4-.002))
    def sign(fr,k,cx,cy,w,h,z,d=.28,back=False):
        W.rect('sign',fr,cx-w/2,cx+w/2,cy-h/2,cy+h/2,z,uvs(k)); W.box('plain',fr,cx-w/2-.08,cx+w/2+.08,cy-h/2-.08,cy+h/2+.08,z-d,z-.01,DARK,.4,skip='' if not back else '')
    def blade(fr,x,y,k,h=5.4,z0=.35):
        w=h*200/640; 
        for s in(1,-1):
            t=fr.turn(x+.16*s,y,z0+w/2,s); W.rect('sign',t,-w/2,w/2,0,h,.02,uvs(k))
        W.box('plain',fr,x-.15,x+.15,y-.08,y+h+.08,z0-.05,z0+w+.05,DARK,.4)
        for yy in(.6,h-.6): W.box('prop',fr,x-.05,x+.05,y+yy,y+yy+.1,0,z0,STEEL)
    def awning(fr,x0,x1,y,c):
        n=max(2,round((x1-x0)/.8))
        for i in range(n):
            a=x0+(x1-x0)*i/n; b=x0+(x1-x0)*(i+1)/n; col=c if i%2 else WHITE
            W.poly('prop',[fr.p(a,y,1.5),fr.p(b,y,1.5),fr.p(b,y+.75,.05),fr.p(a,y+.75,.05)],None,col); W.poly('prop',[fr.p(a,y-.3,1.5),fr.p(b,y-.3,1.5),fr.p(b,y,1.5),fr.p(a,y,1.5)],None,col); W.poly('prop',[fr.p(b,y,1.5),fr.p(a,y,1.5),fr.p(a,y+.75,.05),fr.p(b,y+.75,.05)],None,col)
    AW=[hexc(x) for x in('#c8201b','#0a3a9c','#0a7a52','#e08a10','#5a2a7a')]
    def lanterns(fr,x0,x1,y,z,c=(1,.22,.08)):
        n=max(1,int((x1-x0)/1.1))
        for i in range(n): x=x0+(x1-x0)*(i+.5)/n; W.ball('glow',fr.p(x,y,z),.24,c,7,4,sy=1.3)
    def roofstuff(fr,w,d,h):
        W.box('plain',fr,-w/2,w/2,h,h+.9,-.3,0,CONC,.5); W.box('plain',fr,-w/2,w/2,h,h+.9,-d,-d+.3,CONC,.5)
        for _ in range(R.randint(2,4)): x=R.uniform(-w/2+1,w/2-2); z=R.uniform(-d+1.5,-2.5); W.box('prop',fr,x,x+1.3,h,h+1.1,z,z+.9,WHITE)
        if R.random()<.5: W.cyl('prop',fr.p(R.uniform(-w/3,w/3),h+1.2,-d*.6),1.1,2.2,10,hexc('#b9c4c8')); 
    H=['h%d'%i for i in(3,8,6,9,1,5,7,10,2,4)]
    vi=[0]
    def nextv(): vi[0]=(vi[0]*1+7)%16; return 'v%d'%vi[0]
    def canal_bld(c,w,h,st,kind='',end=0):
        fr=Frame(pol(99,c,1.2),mul(pol(1,c),-1)); d=13.6; W.sec=sect(c); hw=w/2-.08
        W.nav['bld'].append([round(c-math.degrees(w/2/99),2),round(c+math.degrees(w/2/99),2),99,113,round(1.2+h,1)])
        shop(fr,-hw,hw,0,3.8,0,R.randint(0,15)); W.box('plain',fr,-hw,hw,3.8,4.1,-.2,.5,DARK,.4,'b'); facade(fr,-hw,hw,4,h,0,st)
        bk=Frame(fr.p(0,0,-d),mul(fr.n,-1)); shop(bk,-hw,hw,3.9,7.7,0,R.randint(0,15)); facade(bk,-hw,hw,7.7,h,0,(st+3)%8); W.rect('plain',bk,-hw,hw,0,3.9,0,col=CONC)
        for k in(1,-1):
            t=fr.turn(hw*k,0,-d/2,k); W.rect('plain',t,-d/2,d/2,0,3.9,0,col=[CONC,hexc('#7c6f63'),hexc('#8d949b')][st%3]); facade(t,-d/2,d/2,3.9,h,0,(st+5)%8)
            if (k>0 and end&1) or (k<0 and end&2):
                shop(t,-d/2,d/2,3.9,7.7,0.02,R.randint(0,15)); awning(t,-d/2,d/2,7.2,R.choice(AW)); lanterns(t,-d/2,d/2,6.9,1.35); sign(t,'b%d'%((int(c)+k)%4),0,min(h-4.4,13.6),d-1.6,(d-1.6)*.586,.4)
                if h>24: sign(t,'h%d'%R.choice((0,2,8,11)),0,h-4,d-1.2,(d-1.2)/4,.4)
                for x in(-d/2+.5,d/2-.5): blade(t,x,8.4,nextv(),5.2)
                W.light(t.p(0,6.4,2.4),WARM,160)
        W.poly('plain',[fr.p(-hw,h,0),fr.p(hw,h,0),fr.p(hw,h,-d),fr.p(-hw,h,-d)],None,hexc('#6b6a68'),.4); roofstuff(fr,w-.2,d,h)
        if kind=='cap': sign(fr,'cap',0,6.2+13.4,18.4,26.8,.55,.5); W.box('glow',fr,-9.6,9.6,5.6,5.75,.2,.7,COOL)
        elif kind=='led': 
            W.rect('led',fr,-8.6,8.6,8,17.7,.5); W.box('plain',fr,-8.9,8.9,7.7,18,.0,.48,DARK,.4); sign(fr,'h2',0,20.2,11,2.75,.5)
        else:
            sign(fr,H[int(c)%10],0,5.25,min(w-.8,8.4),min(w-.8,8.4)/4,.45)
            if w>8.2 and h>16: sign(fr,'b%d'%(int(c)%4),0,min(h-4.2,12.5),w-1.4,(w-1.4)*.586,.4)
            y=7.4
            while y+5.4<h:
                if R.random()<.8: blade(fr,-hw+.3,y,nextv(),R.choice((4.6,5.4)))
                if R.random()<.55: blade(fr,hw-.3,y+R.uniform(0,1),nextv(),R.choice((4.2,5.0)))
                y+=6.2
            if R.random()<.8: sign(Frame(fr.p(0,h+1.2,-1),fr.n),'b%d'%R.randint(0,3) if R.random()<.5 else 'h%d'%R.randint(0,10),0,2.0,w-1.2,(w-1.2)*(.25 if R.random()<.6 else .4),0)
        if kind!='cap' or 1: awning(fr,-hw,hw,3.25,R.choice(AW)); lanterns(fr,-hw,hw,2.95,1.35,R.choice([(1,.22,.08),(1,.6,.25),(1,.22,.08)]))
        awning(bk,-hw,hw,7.2,R.choice(AW)); sign(bk,H[(int(c)+4)%10],0,9.2,min(w-.8,8),min(w-.8,8)/4,.4); 
        if h>16: blade(bk,-hw+.4,11,nextv(),4.6)
        for k in range(2): x=R.uniform(-hw+.4,hw-.4); W.box('prop',fr,x,x+.16,4,h,.02,.18,hexc('#777'))
        for k in range(int(h/5)): x=R.uniform(-hw+.8,hw-1.6); y=4.5+R.random()*(h-6); W.box('prop',fr,x,x+.85,y,y+.65,.02,.42,WHITE)
        W.light(fr.p(0,2.6,2.2),R.choice([WARM,(1,.75,.5)]),90)
    cuts=sorted([(a,h+1.2) for a,h in BR.values()]+[(90,14.5)]); seq=[]
    for i,(d,h) in enumerate(cuts):
        d2,h2=cuts[(i+1)%6]; d2+=360 if i==5 else 0; seq.append((d+math.degrees(math.asin(h/99)),d2-math.degrees(math.asin(h2/99))))
    for a,b in seq:
        L=math.radians(b-a)*99; items=[]
        if abs(a-275)<4: items=[(20.5,37,5,'cap')]
        tail=[(19,23,4,'led')] if abs(b-265)<4 else []
        rem=L-sum(x[0] for x in items+tail); n=round(rem/9.4); ws=[R.uniform(7.4,11.6) for _ in range(n)]; k=rem/sum(ws)
        items+= [(w*k,R.choice((14,17,18,21,22,26,30)),R.randint(0,7),'') for w in ws]; items+=tail; t=a
        for q,(w,h,st,kd) in enumerate(items): dw=math.degrees(w/99); canal_bld(t+dw/2,w,h,st,kd,(1 if q==len(items)-1 else 0)|(2 if q==0 else 0)); t+=dw
    # ---- 外側の店
    named={250:('h2',18,20),290:('h0',18,14),315:('h3',14,9),345:('h5',15,10),18:('h6',16,12),45:('h7',14,9),225:('h9',14,10),200:('h10',15,9)}
    def outer(c,w,h,key):
        fr=Frame(pol(131,c,5.12),mul(pol(1,c),-1)); d=12; W.sec=sect(c); hw=w/2-.1; st=R.randint(0,7)
        W.nav['bld'].append([round(c-math.degrees(w/2/131),2),round(c+math.degrees(w/2/131),2),131,143,round(5+h,1)])
        shop(fr,-hw,hw,0,4,0,R.randint(0,15)); facade(fr,-hw,hw,4,h,0,st); bk=Frame(fr.p(0,0,-d),mul(fr.n,-1)); shop(bk,-hw,hw,0,3.8,0,R.randint(0,15)); facade(bk,-hw,hw,3.8,h,0,(st+2)%8)
        for k in(1,-1): facade(fr.turn(hw*k,0,-d/2,k),-d/2,d/2,0,h,0,(st+3)%8)
        W.poly('plain',[fr.p(-hw,h,0),fr.p(hw,h,0),fr.p(hw,h,-d),fr.p(-hw,h,-d)],None,hexc('#6b6a68'),.4); roofstuff(fr,w-.2,d,h)
        sw=min(w-1,14); sign(fr,key,0,4.3+sw/8+.4,sw,sw/4,.5); awning(fr,-hw,hw,3.4,R.choice(AW)); lanterns(fr,-hw,hw,3.05,1.35,(1,.6,.28))
        if h>12: blade(fr,hw-.4,8,nextv(),4.4)
        W.light(fr.p(0,3,2),WARM,70)
    t=360*8/ (math.tau*131)
    c=8.0
    order=sorted(named)
    pos=[]
    for a in named: pos.append((a,)+named[a][1:]+(named[a][0],))
    c=4.6
    while c<355.5:
        w=R.uniform(9,13); dw=math.degrees(w/131); m=c+dw/2
        hit=next((p for p in pos if abs((p[0]-m+180)%360-180)<dw/2+math.degrees(p[1]/2/131)+.3),None)
        if hit: c=hit[0]+math.degrees(hit[1]/2/131)+.35 if hit[0]>c-8 else c+1; continue
        if abs(m-90)<9 or abs(m-180)<5.6: c+=1; continue
        outer(m,w,R.choice((6,8,10,12)),'h%d'%R.choice((3,8,4,5,9,10,1,7))); c+=dw+R.choice((.2,.2,2.5))
    for a,w,h,k in pos: outer(a,w,h,k)
    # ---- 街灯
    for d in range(4,360,8):
        if abs(d-90)<8 or d%180<5 or d%180>175: continue
        for r,k in((116.4,1),(127.6,-1)):
            W.sec=sect(d); p=pol(r,d+(2 if k<0 else 0),5.1); q=add(p,mul(pol(1,d),1.6*k)); W.tube('prop',[p,add(p,(0,6,0)),add(q,(0,6.6,0))],[.11,.08,.06],6,DARK); W.box('glow',Frame(add(q,(0,6.45,0)),pol(1,d)),-.18,.18,0,.1,-.4,.4,(1,.78,.5))
            if k>0 or d%16==4: W.light(add(q,(0,6.2,0)),(1,.72,.42),260,.25)
    # ---- 遊歩道の手すり・提灯・柳がわりの植栽
    for i in range(290):
        d=i*360/290; 
        if abs(d-90)<8.5: continue
        W.sec=sect(d); fr=Frame(pol(92.35,d,1.2),mul(pol(1,d),-1)); W.box('prop',fr,-.04,.04,0,1.05,-.04,.04,STEEL)
        for y in(.5,1.02): W.box('prop',fr,-1.01,1.01,y,y+.06,-.03,.03,STEEL)
        W.box('glow',fr,-1.01,1.01,-.18,-.1,.36,.42,(1,.55,.2) if i%10<5 else (.25,.65,1))
        if i%4==0: 
            W.tube('prop',[fr.p(0,0,-.3),fr.p(0,3.4,-.3)],.06,6,DARK); W.ball('glow',fr.p(0,3.55,-.3),.3,(1,.5,.2),8,5,sy=1.25)
            if i%12==0: W.light(fr.p(0,3.3,.4),(1,.55,.25),60)
    # ---- 橋
    for nm,(a,hw) in BR.items():
        W.sec=sect(a+.1 if a%60 else a); ra=pol(1,a); fr=Frame((0,0,0),(-math.sin(math.radians(a)),0,math.cos(math.radians(a)))) ; rt=fr.r; s=1 if rt[0]*ra[0]+rt[2]*ra[2]>0 else -1
        rs=[53,56,58]+[58+41*i/14 for i in range(1,15)]+[103,108,113.2,117]
        P=lambda r,z,y:(lambda t:(t[0]+fr.n[0]*z,y,t[2]+fr.n[2]*z))(mul(ra,r))
        main=nm=='戎橋'; wd=lambda r:hw+(3.2*math.exp(-((r-78.5)/6)**2) if main else 0)
        for r0,r1 in zip(rs,rs[1:]):
            y0,y1=deck_y(r0)+.06,deck_y(r1)+.06; m='paving' if main else 'wood' if nm=='太左衛門橋' else 'asphalt'
            if s<0: q=lambda z0,z1,h0,h1:[P(r1,z1(r1),h1),P(r0,z1(r0),h0),P(r0,z0(r0),h0),P(r1,z0(r1),h1)]
            else: q=lambda z0,z1,h0,h1:[P(r0,z1(r0),h0),P(r1,z1(r1),h1),P(r1,z0(r1),h1),P(r0,z0(r0),h0)]
            top=q(lambda r:-wd(r),lambda r:wd(r),y0,y1); W.poly(m,top,[(r0/4,0),(r1/4,0),(r1/4,hw/2),(r0/4,hw/2)] if m!='wood' else [(0,r0/5),(0,r1/5),(hw/2.5,r1/5),(hw/2.5,r0/5)])
            if r0<113:
                W.poly('plain',q(lambda r:-wd(r),lambda r:wd(r),y0-1,y1-1)[::-1],None,CONC,.7)
                for z in(-1,1):
                    e=[P(r0,z*wd(r0),y0-1),P(r1,z*wd(r1),y1-1),P(r1,z*wd(r1),y1+.12),P(r0,z*wd(r0),y0+.12)]
                    if z*s<0: e=[e[1],e[0],e[3],e[2]]
                    W.poly('plain',e,None,WHITE if main else hexc('#7a2018') if nm=='太左衛門橋' else hexc('#5b6a74'),.8)
                    if 57<r0<99:
                        g=[add(P(r0,z*(wd(r0)+.06),y0-.55),(0,0,0)),P(r1,z*(wd(r1)+.06),y1-.55),P(r1,z*(wd(r1)+.06),y1-.38),P(r0,z*(wd(r0)+.06),y0-.38)]
                        if z*s<0: g=[g[1],g[0],g[3],g[2]]
                        W.poly('glow',g,None,{'戎橋':(.3,.7,1),'相合橋':(1,.3,.6),'日本橋':(1,.65,.25),'太左衛門橋':(1,.35,.1),'道頓堀橋':(.4,1,.7)}[nm])
        for z in(-1,1):
            pr=None
            for i in range(0,25):
                r=58+i*2.05; p=P(r,z*(wd(r)-.12),deck_y(r)+.1); W.tube('prop',[p,add(p,(0,1.15,0))],.05,5,STEEL)
                if pr:
                    for y in(.45,.8,1.15): W.tube('prop',[add(pr,(0,y,0)),add(p,(0,y,0))],.035 if y<1 else .06,5,STEEL)
                pr=p
                if i%5==2 and r<100: W.tube('prop',[p,add(p,(0,3.2,0))],.07,6,DARK); W.ball('glow',add(p,(0,3.4,0)),.32,(1,.62,.3),8,5); W.light(add(p,(0,3.3,0)),(1,.62,.32),70)
        W.light(mul(ra,77) if 0 else P(77,0,3.2),(.3,.6,1) if main else (1,.5,.25),120)
        for r in(68,87): 
            for z in(-1,1): W.box('plain',Frame(P(r,z*hw*.6,-1.5),fr.n),-.7,.7,0,deck_y(r)+.6,-.9,.9,CONC,.6)
    # ---- 城の島
    W.sec='isl'
    def disc(mat,r0,r1,y,seg,sc,col=(1,1,1)):
        n=round(math.tau*r1/seg)
        for i in range(n):
            a,b=i*360/n,(i+1)*360/n; p=[pol(r1,a,y),pol(r0,a,y),pol(r0,b,y),pol(r1,b,y)] if r0 else [pol(r1,a,y),(0,y,0),pol(r1,b,y)]; W.poly(mat,p,[(q[0]/sc,q[2]/sc) for q in p],col)
    disc('sand',53,59.3,5,5,5,(.55,.55,.55)); disc('asphalt',46,53,5.02,5,4); disc('sand',30,46,5,6,5,(.6,.6,.58)); disc('sand',0,30,5,8,5,(.6,.6,.58))
    n=84
    for i in range(n):
        a,b=i*360/n,(i+1)*360/n
        for r0,r1,y0,y1 in((62.4,60.6,-2,1.6),(60.6,59.3,1.6,5.35)): u=62*math.tau/n/6; W.poly('stone',[pol(r0,b,y0),pol(r0,a,y0),pol(r1,a,y1),pol(r1,b,y1)],[(i*u,y0/6),(i*u+u,y0/6),(i*u+u,y1/6),(i*u,y1/6)])
        if min(abs((a-d+180)%360-180) for d,_ in BR.values())>8: W.poly('stone',[pol(59.3,b,5.35),pol(59.3,a,5.35),pol(58.6,a,5.35),pol(58.6,b,5.35)],None,(1,1,1),.4)
        if i%3==0 and min(abs((a-d+180)%360-180) for d,_ in BR.values())>7:
            p=pol(57.4,a,5); W.box('prop',Frame(p,pol(1,a)),-.35,.35,0,.4,-.35,.35,CONC); W.tube('prop',[p,add(p,(0,1.6,0))],.14,6,CONC); W.box('glow',Frame(add(p,(0,1.6,0)),pol(1,a)),-.27,.27,0,.5,-.27,.27,(1,.6,.25)); W.box('prop',Frame(add(p,(0,2.1,0)),pol(1,a)),-.55,.55,0,.16,-.55,.55,CONC); W.light(add(p,(0,1.9,.5)),(1,.55,.25),40)
            W.light(pol(64.2,a,.8),(1,.7,.42) if i%6 else (.55,.7,1),170)
    castle(W,(-9,5,-8)); tree(W,(24,5,20)); 
    for a in range(0,360,9):
        if min(abs((a-d+180)%360-180) for d,_ in BR.values())<9: continue
        cherry(W,pol(55.6 if a%2 else 43,a,5),R.uniform(2.3,3.4),R.random()<.62)
    for sx,sz in((30,-6),(-40,14),(4,-38),(-30,-34),(6,30)): W.spot((sx-9,5.6,sz-8),(-9,34,-8),(1,.86,.66),52000,70)
    booths(W,sign,awning,lanterns,uvs); dj(W,sign); camel(W,sign,shop,facade,lanterns); far(W); LATE=(sign,lanterns)
    # ---- 海上道路
    for sg,x0,x1,sec in((1,131,272,'dj'),(-1,131,338,'cam')):
        W.sec=sec; x=x0
        while x<x1:
            b=min(x1,x+8); q=[(sg*x,5.04,5*sg),(sg*b,5.04,5*sg),(sg*b,5.04,-5*sg),(sg*x,5.04,-5*sg)]; W.poly('asphalt',q,[(x/4,0),(b/4,0),(b/4,2.5),(x/4,2.5)])
            W.poly('plain',[(sg*x,5.07,.12*sg),(sg*(x+4),5.07,.12*sg),(sg*(x+4),5.07,-.12*sg),(sg*x,5.07,-.12*sg)],None,WHITE,.4)
            for z in(-1,1):
                fr=Frame((sg*(x+b)/2,5,5.1*z),(0,0,z)); L=(b-x)/2; W.box('plain',fr,-L,L,-1.1,.75,-.12,.12,WHITE,.6); W.box('glow',fr,-L,L,.42,.5,.12,.16,(.3,.7,1) if sg>0 else (1,.6,.25)); W.box('glow',fr,-L,L,.42,.5,-.16,-.12,(.3,.7,1) if sg>0 else (1,.6,.25))
            if x>190 and int((x-x0)/8)%3==0: 
                for z in(-3,3): W.cyl('plain',(sg*x,-3,z),.8,7,8,CONC)
            if int((x-x0)/8)%3==1:
                p=(sg*x,5.7,-5); W.tube('prop',[p,add(p,(0,6,0)),add(p,(0,6.4,1.6))],[.1,.08,.06],6,DARK); W.box('glow',Frame(add(p,(0,6.3,1.6)),(1,0,0)),-.18,.18,0,.1,-.4,.4,(1,.78,.5)); W.light(add(p,(0,6.0,1.8)),(1,.72,.42),260)
            x=b
    for i in range(130): # 浜のヤシ
        d=R.uniform(0,360)
        if abs(d-90)<9 or abs(d%180)<4 or d%180>176: continue
        r=R.uniform(147,170); W.sec=sect(d); y=5.05 if r<146 else 5.05-3.45*(r-146)/26; palm(W,pol(r,d,y-.1),R.uniform(5.5,9))
    fes(W,*LATE); rooms(W,*LATE)
def castle(W,o):
    f=Frame(o,(0,0,1)); a=norm((.35,0,-1)); f=Frame(o,a); WALL=hexc('#efece2'); BLK=hexc('#1a1c22'); RF=(1,1,1)
    def fru(mat,w0,d0,w1,d1,y0,y1,sc=6,col=(1,1,1),nseg=3):
        for k in range(4):
            W0,D0,W1,D1=(w0,d0,w1,d1) if k%2==0 else (d0,w0,d1,w1); g=Frame(f.p(0,0,0),[f.n,f.r,mul(f.n,-1),mul(f.r,-1)][k])
            for j in range(nseg):
                t0,t1=j/nseg,(j+1)/nseg; L=lambda t:(W0+(W1-W0)*(t**.7))/2; D=lambda t:(D0+(D1-D0)*(t**.7))/2; ya,yb=y0+(y1-y0)*t0,y0+(y1-y0)*t1
                W.poly(mat,[g.p(-L(t0),ya,D(t0)),g.p(L(t0),ya,D(t0)),g.p(L(t1),yb,D(t1)),g.p(-L(t1),yb,D(t1))],[(-L(t0)/sc,ya/sc),(L(t0)/sc,ya/sc),(L(t1)/sc,yb/sc),(-L(t1)/sc,yb/sc)],col)
    fru('stone',38,34,29,25.4,0,12.5,6)
    W.poly('sand',[f.p(-14.5,12.5,12.7),f.p(14.5,12.5,12.7),f.p(14.5,12.5,-12.7),f.p(-14.5,12.5,-12.7)],None,(.6,.6,.6))
    def eave(w,d,w2,d2,y,rise,ov=2.4):
        for k in range(4):
            A,B,A2,B2=(w,d,w2,d2) if k%2==0 else (d,w,d2,w2); g=Frame(f.p(0,0,0),[f.n,f.r,mul(f.n,-1),mul(f.r,-1)][k]); n=10; m=3
            def P(i,j):
                s=i/n*2-1; t=j/m; hw=(A/2+ov)*(1-t)+A2/2*t; z=(B/2+ov)*(1-t)+B2/2*t; up=.95*abs(s)**4*(1-t)**2; return g.p(s*hw,y+rise*(t**1.45)+up,z),(s*hw/2.4,t*3)
            for j in range(m):
                for i in range(n): q=[P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1)]; W.poly('roof',[x[0] for x in q],[x[1] for x in q],RF)
            for i in range(n):
                a,b=P(i,0)[0],P(i+1,0)[0]; dn=(0,-.38,0); W.poly('plain',[add(a,dn),add(b,dn),b,a],None,GOLD if i in(0,n-1) else WALL,.5)
                c,d_=g.p((i/n*2-1)*A/2,y-.35,B/2),g.p(((i+1)/n*2-1)*A/2,y-.35,B/2); W.poly('plain',[c,d_,add(b,dn),add(a,dn)][::1],None,WALL,.5)
    def gable(k,x,y,z,w,h,dep):
        g=Frame(f.p(0,0,0),[f.n,f.r,mul(f.n,-1),mul(f.r,-1)][k]); W.poly('plain',[g.p(x-w/2,y,z),g.p(x+w/2,y,z),g.p(x,y+h,z)],None,BLK,.8)
        for s in(-1,1):
            q=[g.p(x+s*(w/2+.7),y-.35,z+.5),g.p(x,y+h+.35,z+.5),g.p(x,y+h+.35,z-dep),g.p(x+s*(w/2+.7),y-.35,z-dep)]
            W.poly('roof',q if s<0 else [q[1],q[0],q[3],q[2]],[(0,0),(3,0),(3,2),(0,2)] ); a,b=q[0],q[1]; e=[add(a,(0,-.4,0)),add(b,(0,-.55,0)),b,a]; W.poly('plain',e if s<0 else [e[1],e[0],e[3],e[2]],None,GOLD,.5)
        W.ball('prop',g.p(x,y+h*.45,z+.12),w*.075,GOLD,8,5)
    T=[(25,21,5.6),(21,17.4,4.6),(17,14,4.4),(13.2,10.8,4.0),(10.4,8.4,4.4)]; y=12.5
    for i,(w,d,h) in enumerate(T):
        for k in range(4):
            A,B=(w,d) if k%2==0 else (d,w); g=Frame(f.p(0,y,0),[f.n,f.r,mul(f.n,-1),mul(f.r,-1)][k]); W.rect('plain',g,-A/2,A/2,0,h,B/2,col=BLK if i==4 else WALL)
            if i==4: W.rect('plain',g,-A/2,A/2,h*.42,h*.5,B/2+.03,col=GOLD,w=.4); W.rect('plain',g,-A/2,A/2,0,.35,B/2+.03,col=GOLD,w=.4)
            else: W.rect('plain',g,-A/2,A/2,0,h*.22,B/2+.03,col=BLK,w=.5)
            nw=max(2,int(A/2.6))
            for q in range(nw): x=(q+.5)/nw*A-A/2; W.rect('glow',g,x-.42,x+.42,h*.48,h*.8,B/2+.05,col=(.95,.55,.2)); [W.box('prop',g,x+t-.05,x+t+.05,h*.48,h*.8,B/2+.05,B/2+.14,BLK) for t in(-.24,0,.24)]
        y+=h; nx=T[i+1] if i<4 else None
        if nx: eave(w,d,nx[0],nx[1],y,2.6); 
        if i==0: gable(0,0,y+.4,d/2+1.5,9,4.6,4.5); gable(2,0,y+.4,d/2+1.5,9,4.6,4.5); gable(1,-4.6,y+.3,w/2+1.5,6.4,3.4,4); gable(1,4.6,y+.3,w/2+1.5,6.4,3.4,4); gable(3,-4.6,y+.3,w/2+1.5,6.4,3.4,4); gable(3,4.6,y+.3,w/2+1.5,6.4,3.4,4)
        if i==2: [gable(k,0,y+.3,(d if k%2==0 else w)/2+1.3,6,3.2,4) for k in range(4)]
        y+=2.1 if nx else 0
    eave(10.4,8.4,6.6,3.4,y,2.2,2.6); g=Frame(f.p(0,y+2.0,0),f.n)
    for s in(1,-1):
        h=Frame(f.p(0,y+2.0,0),mul(f.n,s)); W.poly('roof',[h.p(-4.4,0,1.9),h.p(4.4,0,1.9),h.p(4.4,3,0),h.p(-4.4,3,0)],[(0,0),(4,0),(4,2),(0,2)]); e=Frame(f.p(0,y+2.0,0),mul(f.r,s)); W.poly('plain',[e.p(-1.8,0,3.9),e.p(1.8,0,3.9),e.p(0,2.9,3.9)],None,GOLD,.6)
        c=f.p(4.1*s,y+5,0); W.tube('prop',[c,add(c,(0,.8,0)),add(add(c,mul(f.r,-.5*s)),(0,1.7,0)),add(add(c,mul(f.r,.1*s)),(0,2.4,0))],[.42,.4,.24,.05],7,GOLD)
    W.box('plain',f,-4.5,4.5,y+4.9,y+5.15,-.3,.3,GOLD,.4); W.nav['castle']=[o[0],o[2],19,round(5+y+7,1)]
def branch(W,p,d,L,r,lv,tips,col):
    pts=[p]; rad=[r]; q=p
    for i in range(4):
        d=norm(add(d,(R.uniform(-.2,.2),R.uniform(-.06,.16) if lv<2 else R.uniform(-.12,.12),R.uniform(-.2,.2)))); q=add(q,mul(d,L/4)); pts.append(q); rad.append(r*(1-.13*(i+1)))
    W.tube('prop',pts,rad,10 if lv<2 else 6,col)
    if lv>=3: tips.append(q); return
    tips.append(q) if lv==2 else None
    for k in range(4 if lv==0 else 3):
        a=k*math.tau/(4 if lv==0 else 3)+R.uniform(-.4,.4); s=.95 if lv==0 else .85; e=norm((d[0]*.55+math.cos(a)*s,.42 if lv<1 else .2,d[2]*.55+math.sin(a)*s)); branch(W,q,e,L*R.uniform(.68,.86),rad[-1]*.66,lv+1,tips,col)
def cards(W,c,rad,n,size,tint,sq=.6,jit=.12):
    for _ in range(n):
        u=R.uniform(-1,1); a=R.uniform(0,math.tau); s=math.sqrt(1-u*u); nn=(s*math.cos(a),u*.9+.15,s*math.sin(a)); k=R.uniform(.62,1); p=add(c,(nn[0]*rad*k,nn[1]*rad*sq*k,nn[2]*rad*k))
        f=Frame(p,(nn[0]+R.uniform(-.6,.6),nn[1]*.6+R.uniform(-.3,.6),nn[2]+R.uniform(-.6,.6))); z=size*R.uniform(.75,1.2); th=R.uniform(0,6.28); co,si=math.cos(th)*z,math.sin(th)*z
        j=1+R.uniform(-jit,jit); j*=.62+.38*(nn[1]*.5+.5)*k; W.poly('leaf',[f.p(-co+si,-si-co),f.p(co+si,si-co),f.p(co-si,si+co),f.p(-co-si,-si+co)],[(0,0),(1,0),(1,1),(0,1)],(tint[0]*j,tint[1]*j,tint[2]*j),1,[norm(nn)]*4)
def tree(W,o):
    col=hexc('#6b4c35'); tips=[]
    for k in range(9): a=k*math.tau/9; b=add(o,(math.cos(a)*5.4,-.3,math.sin(a)*5.4)); W.tube('prop',[b,add(o,(math.cos(a)*3,1.6,math.sin(a)*3)),add(o,(math.cos(a)*1.9,6,math.sin(a)*1.9)),add(o,(math.cos(a)*1.4,14,math.sin(a)*1.4))],[.7,1.1,1.25,.9],8,col)
    W.tube('prop',[o,add(o,(.4,8,.2)),add(o,(-.3,16,.4))],[3,2.6,2],12,col); top=add(o,(-.3,15,.4))
    for k in range(6): a=k*math.tau/6; branch(W,top,norm((math.cos(a),.85,math.sin(a))),13.5,1.25,1,tips,col)
    for t in tips: cards(W,add(t,(0,.8,0)),5.2,13,2.7,hexc('#6aa844'),.72)
    for k in range(26): a=k*2.4; r=2.5+k*.62; cards(W,add(o,(math.cos(a)*r,36-r*.42+R.uniform(-1,1),math.sin(a)*r)),5.6,12,3.0,hexc('#79b84e'),.6)
    for i,t in enumerate(tips):
        if i%2: continue
        L=R.uniform(3,9); n=int(L/1.1)
        for j in range(n): W.ball('glow',add(t,(math.sin(j)*.12,-1.5-j*1.1,0)),.17,(1,.72,.3) if i%4 else (1,.4,.5),6,4)
        W.tube('prop',[t,add(t,(0,-1.5-n*1.1,0))],.025,3,DARK)
    W.light(add(o,(6,3,5)),(1,.7,.35),1800); W.light(add(o,(-5,3,-6)),(1,.6,.3),1500); W.light(add(o,(0,24,0)),(1,.75,.4),3600); [W.light(add(o,(math.cos(k*2.1)*13,16,math.sin(k*2.1)*13)),(1,.72,.4),1500) for k in range(3)]; W.nav['tree']=[o[0],o[2],5.5,48]
def cherry(W,p,s,pink):
    c=hexc('#4a3428'); t=add(p,(R.uniform(-.4,.4),s*.9,R.uniform(-.4,.4))); W.tube('prop',[p,t],[.22,.14],6,c)
    for k in range(3): a=k*2.1+R.random(); e=add(t,(math.cos(a)*s*.6,s*.5,math.sin(a)*s*.6)); W.tube('prop',[t,e],[.12,.05],5,c); cards(W,e,s*.72,9,s*.42,(1.0,.56,.68) if pink else hexc('#3f6b34'),.75)
def palm(W,p,h):
    lean=(R.uniform(-1.4,1.4),0,R.uniform(-1.4,1.4)); pts=[add(p,(lean[0]*t*t,h*t,lean[2]*t*t)) for t in(0,.35,.7,1)]; W.tube('prop',pts,[.22,.17,.15,.13],6,hexc('#8a6f50')); t=pts[-1]
    for k in range(9):
        a=k*math.tau/9+R.random()*.4; d=(math.cos(a),0,math.sin(a)); sd=(-d[2],0,d[0]); L=R.uniform(2.6,3.4); pr=R.uniform(.2,.7); Y=lambda u:pr*u*2.2-u*u*2.6; n=3; hw=.85
        for i in range(n):
            u,v=i/n,(i+1)/n; A=add(t,add(mul(d,L*u),(0,Y(u),0))); B=add(t,add(mul(d,L*v),(0,Y(v),0))); g=.8+R.random()*.3; W.poly('palm',[add(A,mul(sd,hw)),add(A,mul(sd,-hw)),add(B,mul(sd,-hw)),add(B,mul(sd,hw))],[(0,u),(1,u),(1,v),(0,v)],(g,g,g),1,[(0,1,0)]*4)
def booths(W,sign,awning,lanterns,uvs):
    # うみまる 川沿い2号店 (285°)
    c=284.5; W.sec='s4'; fr=Frame(pol(97.2,c,1.2),mul(pol(1,c),-1)); W.box('plain',fr,-6,6,0,1.05,.6,1.3,hexc('#0a3a9c')); W.box('wood',fr,-6.2,6.2,1.05,1.15,.4,1.5)
    for x in(-6,-2,2,6): W.tube('prop',[fr.p(x,0,1.4),fr.p(x,3.1,1.4)],.06,6,WHITE)
    awning(Frame(fr.p(0,.2,.6),fr.n),-6.2,6.2,2.7,hexc('#0a3a9c')); sign(fr,'h11',0,4.35,6.4,1.6,1.5); sign(fr,'h12',-4.7,.55,2.0,.5,1.34,.02); sign(fr,'h13',-1.2,.55,2.0,.5,1.34,.02); lanterns(fr,-6,6,2.7,1.9,(.4,.7,1)); W.light(fr.p(0,2.7,1),(1,.95,.85),160)
    W.nav['booth']=[round(v,2) for v in pol(94.5,c)]
    def pier(cc,key,half=4.4,r0=88.4,r1=91.7):
        a=Frame(pol((r0+r1)/2,cc,0),mul(pol(1,cc),-1)); d=(r1-r0)/2; W.box('wood',a,-half*2.0,half*2.0,-.3,.55,-d,d,sc=3); 
        for x in(-half*1.9,half*1.9): W.cyl('prop',a.p(x,-2,d-.3),.2,3.6,8,DARK); W.ball('glow',a.p(x,1.8,d-.3),.2,(1,.6,.25),7,4)
        W.box('wood',a,-1.2,1.2,.5,1.25,-d-.9,-d,sc=3); 
        if key: sign(Frame(a.p(0,.5,-d+.4),a.n),key,0,2.7,5,1.25,0); [W.tube('prop',[a.p(x,.5,-d+.25),a.p(x,3.4,-d+.25)],.07,6,DARK) for x in(-2.3,2.3)]
        W.light(a.p(0,2.6,.6),(1,.75,.5),70)
    pier(284.5,'h12'); W.sec='s5'; pier(303,'h15')
    # 開発エリア
    def pad(cc,r,w,d,y): W.sec='s1'; f=Frame(pol(r,cc,y),pol(1,cc)); W.box('wood',f,-w/2,w/2,-.5,.25,-d/2,d/2,sc=3); return f
    f=pad(110,166,26,16,3.4); W.box('plain',f,-9,9,.25,.5,-6,2,WHITE); W.box('plain',f,-9.6,9.6,4.6,5,-6.6,4,WHITE)
    for x in(-9,-4.5,0,4.5,9): W.box('prop',f,x-.1,x+.1,.5,4.6,1.8,2,WHITE)
    for g in(f,): 
        for i in range(4): j=(3,11,3,11)[i]; W.rect('shop',g,-9+i*4.5,-4.5+i*4.5,.5,4.4,-1.5,((j%4)/4+.002,1-((j>>2)+1)/4+.002,(j%4)/4+.248,1-(j>>2)/4-.002))
    W.box('plain',f,-9,9,.5,4.6,-6,-1.6,hexc('#cfe8ec')); sign(f,'h1',0,6.4,11,2.75,3.6); back=Frame(f.p(0,0,0),mul(f.n,-1)); sign(back,'h1',0,6.4,11,2.75,-3.2); W.light(f.p(0,3.8,1.4),(.75,.95,1),260); W.light(f.p(0,4,5),(.8,.95,1),200); W.nav['ocean']=[round(v,1) for v in pol(166,110)]
    f=pad(70,166,26,16,3.4); W.box('plain',f,-8,8,.25,4.4,-7,-1.6,hexc('#3a2430'))
    for i in range(4): j=(0,4,8,1)[i]; W.rect('shop',f,-8+i*4,-4+i*4,.5,4.2,-1.55,((j%4)/4+.002,1-((j>>2)+1)/4+.002,(j%4)/4+.248,1-(j>>2)/4-.002))
    awning(Frame(f.p(0,0,-1.5),f.n),-8,8,3.7,hexc('#8a1f4a')); sign(f,'h4',0,5.9,10,2.5,-1.2); sign(Frame(f.p(0,0,0),mul(f.n,-1)),'h4',0,5.9,10,2.5,1.8)
    for x in(-9,-3.2,3.2,9):
        W.cyl('prop',f.p(x,.25,4),.6,.75,10,WHITE); W.tube('prop',[f.p(x,.25,4),f.p(x,3,4)],.04,5,DARK); q=f.p(x,3.1,4)
        for k in range(8): a,b=k*math.tau/8,(k+1)*math.tau/8; W.poly('prop',[add(q,(math.cos(b)*1.7,-.5,math.sin(b)*1.7)),add(q,(math.cos(a)*1.7,-.5,math.sin(a)*1.7)),q],None,hexc('#8a1f4a') if k%2 else WHITE)
        W.light(f.p(x,2.3,4.4),(1,.65,.35),40)
    lanterns(f,-12.5,12.5,3.6,7.6,(1,.62,.3)); W.nav['bistro']=[round(v,1) for v in pol(166,70)]
    f=pad(54,167,20,15,3.2); sign(Frame(f.p(0,0,0),f.n),'h14',0,5.5,12,3,0); sign(Frame(f.p(0,0,-.3),mul(f.n,-1)),'h14',0,5.5,12,3,.1)
    for x in(-5,5): W.tube('prop',[f.p(x,0,-.2),f.p(x,6,-.2)],.12,6,STEEL)
    for i in range(10): W.box('prop',f,-9.6+i*1.95,-8+i*1.95,.3,1.5,6.9,7,hexc('#e8b03a') if i%2 else DARK)
    b=f.p(7,0,-3); W.tube('prop',[b,add(b,(0,22,0))],.35,4,hexc('#e0a020')); W.tube('prop',[add(b,(-6,20,0)),add(b,(18,21,0))],.28,4,hexc('#e0a020')); W.ball('glow',add(b,(0,22.4,0)),.35,(1,.1,.1),6,4); W.light(f.p(0,8,3),(1,.8,.5),300); W.nav['lot']=[round(v,1) for v in pol(167,54)]
    W.sec='s1'; a=Frame((22,0,200),(0,0,1)); W.box('wood',a,-2.2,2.2,.2,.7,-20,12,sc=3); [W.cyl('prop',a.p(s*2,-3,z),.25,4,7,DARK) for s in(-1,1) for z in range(-18,13,6)]; sign(Frame(a.p(0,.7,-8),(0,0,1)),'h15',0,3.4,4.4,1.1,0); W.light(a.p(0,4,-6),WARM,120); [W.ball('glow',a.p(s*2,1.5,z),.17,(1,.6,.25),6,4) for s in(-1,1) for z in range(-18,13,6)]
def rock(W,cx,cz,rad,top,col,n=40,rings=((1,0),(1.05,-1.6),(1.12,-4.2),(1.3,-8))):
    j=[[1+R.uniform(-.05,.05) for _ in range(n)] for _ in rings]
    for k in range(len(rings)-1):
        for i in range(n):
            P=lambda a,b:(lambda t,q:(cx+math.cos(t)*rad*q[0]*j[a][b%n],top+q[1]+(0 if a==0 else (j[a][b%n]-1)*14),cz+math.sin(t)*rad*q[0]*j[a][b%n]))(b*math.tau/n,rings[a])
            W.poly('plain',[P(k+1,i+1),P(k+1,i),P(k,i),P(k,i+1)],None,col)
    for i in range(n): a,b=i*math.tau/n,(i+1)*math.tau/n; W.poly('sand',[(cx+math.cos(a)*rad*j[0][i],top,cz+math.sin(a)*rad*j[0][i]),(cx,top,cz),(cx+math.cos(b)*rad*j[0][(i+1)%n],top,cz+math.sin(b)*rad*j[0][(i+1)%n])],[(math.cos(a)*6,math.sin(a)*6),(0,0),(math.cos(b)*6,math.sin(b)*6)],(.75,.72,.68))
def dj(W,sign):
    W.sec='dj'; rock(W,300,0,34,5,hexc('#5c5650')); f=Frame((316,5,0),(-1,0,0)); W.box('wood',f,-8,8,0,1.0,-6,5,sc=3); W.box('plain',f,-8.1,8.1,0,.98,5,5.06,DARK,.5)
    W.box('plain',f,-2.4,2.4,1,2.05,1.1,2.0,DARK,.6); W.rect('led',f,-2.4,2.4,1.05,2.05,2.03); W.box('prop',f,-1.7,-.5,2.05,2.17,1.2,1.9,DARK); W.box('prop',f,.5,1.7,2.05,2.17,1.2,1.9,DARK); W.box('prop',f,-.4,.4,2.05,2.22,1.2,1.9,hexc('#15181c'))
    for x in(-1.1,1.1): W.cyl('glow',f.p(x,2.18,1.55),.26,.02,14,(.3,.8,1))
    for s in(-1,1):
        for k in range(3): W.box('plain',f,s*6.4-.9,s*6.4+.9,1+k*1.55,2.5+k*1.55,1.2,2.6,hexc('#14161a'),.4); W.cyl('prop',f.p(s*6.4,1.2+k*1.55,2.6),.05,.05,6,DARK)
        W.box('glow',f,s*7.9-.06,s*7.9+.06,1,8.6,4.7,4.82,(.75,.30,.14) if s<0 else (.22,.34,.55)); W.light(f.p(s*5,3.2,4),(1,.5,.28) if s<0 else (.5,.55,.85),330)
    for s in(-1,1): W.tube('prop',[f.p(s*8.3,0,4.4),f.p(s*8.3,8.9,4.4)],.16,6,STEEL); W.tube('prop',[f.p(s*8.3,0,-5),f.p(s*8.3,8.9,-5)],.16,6,STEEL); W.tube('prop',[f.p(s*8.3,8.9,-5),f.p(s*8.3,8.9,4.4)],.16,6,STEEL)
    for z in(-5,4.4): W.tube('prop',[f.p(-8.3,8.9,z),f.p(8.3,8.9,z)],.16,6,STEEL)
    for i in range(9): W.cyl('prop',f.p(-7.2+i*1.8,8.2,4.4),.2,.55,8,DARK); W.ball('glow',f.p(-7.2+i*1.8,8.15,4.4),.17,[(.8,.36,.16),(.8,.52,.24),(.5,.38,.5)][i%3],6,4)
    W.box('glow',f,-8.2,8.2,8.72,8.8,4.55,4.6,(.8,.42,.18)); [W.light((300+20*math.cos(a),9,20*math.sin(a)),(1,.72,.45) if k%2 else (.75,.65,.85),430) for k,a in enumerate((1.2,2.2,3.7,5.0))]
    W.light(f.p(0,4.6,4.2),(1,.8,.6),420)
    for i in range(9):
        for j in range(9): W.poly('floor',[(289+i*1.6+dx,5.06,-7.2+j*1.6+dz) for dx,dz in((0,1.52),(1.52,1.52),(1.52,0),(0,0))],None,((i*7+j*13)%17/17,((i-4)**2+(j-4)**2)/32,1))
    for i in range(16): a=i*math.tau/16; p=(300+32*math.cos(a),5,32*math.sin(a)); (abs(math.sin(a))>.3 or math.cos(a)>0) and (W.tube('prop',[p,add(p,(0,1,0))],.05,5,STEEL),W.ball('glow',add(p,(0,1.1,0)),.15,(1,.6,.3),6,4))
    for x,z in((284,20),(290,25),(296,-25),(286,-20)): palm(W,(x,5,z),6.5)
    W.nav['dj']=[316,0]
def camel(W,sign,shop,facade,lanterns):
    W.sec='cam'; CX=-480; tee=(-436,58); grn=(-556,-26); bunk=[(-540,-38,8),(-566,-10,6),(-500,20,7),(-470,-62,8)]; pond=(-505,-58,17,11)
    def H(x,z):
        r=math.hypot(x-CX,z); h=5+1.5*math.sin(x*.043+1)*math.cos(z*.05)+.9*math.sin(x*.09+z*.07); flat=max(0,1-math.hypot(x+385,z)/62); flat=min(1,flat*2.4); h=h*(1-flat)+5*flat
        for gx,gz,gr in((tee[0],tee[1],10),(grn[0],grn[1],15)): k=min(1,max(0,1.5-math.hypot(x-gx,z-gz)/gr)); h=h*(1-k)+5.6*k
        for bx,bz,br in bunk: k=max(0,1-math.hypot(x-bx,z-bz)/br); h-=1.5*k**.7 if k else 0
        k=max(0,1-math.hypot((x-pond[0])/pond[2],(z-pond[1])/pond[3])); h-=2.4*min(1,k*2.2); d=max(0,(r-112)/40); 
        if d>0: h=h*(1-min(1,d)**1.4)-2.4*min(1,d)**1.4
        return h
    W.nav['camel']={'c':[CX,0],'tee':tee,'green':grn,'x0':CX-165,'z0':-165,'st':4,'n':84,'h':[round(H(CX-165+i*4,-165+j*4),2) for j in range(84) for i in range(84)]}
    def seg(px,pz,a,b): t=max(0,min(1,((px-a[0])*(b[0]-a[0])+(pz-a[1])*(b[1]-a[1]))/((b[0]-a[0])**2+(b[1]-a[1])**2))); return math.hypot(px-a[0]-t*(b[0]-a[0]),pz-a[1]-t*(b[1]-a[1]))
    def C(x,z):
        r=math.hypot(x-CX,z); n=.9+.2*math.sin(x*.31+math.sin(z*.27)*2)*math.sin(z*.23)
        if r>126: c=hexc('#d8c08e')
        elif any(math.hypot(x-a,z-b)<c*.9 for a,b,c in bunk): c=hexc('#e6d6ae')
        elif math.hypot(x-grn[0],z-grn[1])<11: c=hexc('#6cc24a'); n=1
        elif math.hypot(x-tee[0],z-tee[1])<6: c=hexc('#62b545'); n=1
        elif min(seg(x,z,tee,(-500,38)),seg(x,z,(-500,38),grn))<15: c=hexc('#56a03a') if int((x+z)/7)%2 else hexc('#4a9233')
        elif seg(x,z,(-450,-95),(-520,-95))<13: c=hexc('#56a03a') if int((x+z)/7)%2 else hexc('#4a9233')
        else: c=hexc('#35642a')
        if z>70 and r>98: k=min(1,(r-98)/12); c=tuple(c[i]*(1-k)+hexc('#d8c08e')[i]*k for i in range(3))
        return tuple(min(1,v*n) for v in c)
    st=4.0; N=int(330/st)
    G={}
    def V(i,j):
        if (i,j) not in G:
            x,z=CX-165+i*st,-165+j*st; e=.6; n=norm((H(x-e,z)-H(x+e,z),2*e,H(x,z-e)-H(x,z+e))); G[i,j]=((x,H(x,z),z),n,C(x,z))
        return G[i,j]
    for i in range(N):
        for j in range(N):
            x,z=CX-165+(i+.5)*st,-165+(j+.5)*st
            if math.hypot(x-CX,z)>160: continue
            q=[V(i,j+1),V(i+1,j+1),V(i+1,j),V(i,j)]; W.poly('terr',[a[0] for a in q],[(a[0][0]/4,a[0][2]/4) for a in q],[a[2] for a in q],1,[a[1] for a in q])
    W.poly('pool',[(pond[0]+math.cos(-a*math.tau/20)*pond[2]*.92,3.7,pond[1]+math.sin(-a*math.tau/20)*pond[3]*.92) for a in range(20)],[(0,0)]*20,(.02,.09,.12))
    # 旗
    p=(grn[0],5.6,grn[1]); W.tube('prop',[p,add(p,(0,2.6,0))],.03,5,WHITE); W.poly('glow',[add(p,(0,1.9,0)),add(p,(1,2.2,.2)),add(p,(0,2.55,0))],None,(1,.15,.1)); W.poly('glow',[add(p,(1,2.2,.2)),add(p,(0,1.9,0)),add(p,(0,2.55,0))],None,(1,.15,.1)); W.light(add(p,(6,9,0)),(1,.95,.8),2600); W.light((tee[0],12,tee[1]),(1,.9,.75),3000); [W.light((x,13,z),(1,.93,.8),5200,.8) for x,z in((-468,48),(-500,40),(-520,14),(-542,-6),(-480,-95),(-430,-72),(-455,20),(-505,-40))]; [(W.tube('prop',[(x,H(x,z)-.2,z),(x,12.6,z)],[.16,.1],6,STEEL),W.box('glow',Frame((x,12.6,z),(0,0,1)),-.9,.9,0,.35,-.15,.15,(1,.95,.85))) for x,z in((-468,66),(-500,58),(-538,22),(-562,0),(-480,-110),(-430,-92))]
    # 車寄せ
    for i in range(28): a,b=i*math.tau/28,(i+1)*math.tau/28; W.poly('asphalt',[(-354+17*math.cos(a),5.05,17*math.sin(a)),(-354+7*math.cos(a),5.05,7*math.sin(a)),(-354+7*math.cos(b),5.05,7*math.sin(b)),(-354+17*math.cos(b),5.05,17*math.sin(b))],[(math.cos(a)*4,math.sin(a)*4),(math.cos(a)*2,math.sin(a)*2),(math.cos(b)*2,math.sin(b)*2),(math.cos(b)*4,math.sin(b)*4)])
    W.poly('sand',[(-354+7*math.cos(-i*math.tau/16),5.1,7*math.sin(-i*math.tau/16)) for i in range(16)],[(0,0)]*16,(.3,.5,.2)); [palm(W,(-354+3*math.cos(k*2.1),5,3*math.sin(k*2.1)),7) for k in range(3)]
    # ホテル本館 3階+塔屋
    f=Frame((-378,5,0),(1,0,0)); 
    for x0,x1,z in((-30,-10,-3),(-10,10,0),(10,30,-3)):
        W.lobby(f,x0,x1,0,4.2,z); facade(f,x0,x1,4.2,13,z,3); W.box('plain',f,x0,x1,13,13.7,z-12.4,z+.7,WHITE,.6); b=Frame(f.p(0,0,z-12),(-1,0,0)); W.lobby(b,-x1,-x0,0,4.2,0); facade(b,-x1,-x0,4.2,13,0,7)
        for k in(4.2,8.6): W.box('plain',f,x0,x1,k,k+.25,z,z+1.4,WHITE,.6)
    for s in(-1,1): W.rect('plain',f.turn(30*s,0,-9,s),-6,6,0,13,0,col=WHITE); W.rect('plain',f.turn(10*s,0,-1.5,s),-1.5,1.5,0,13,0,col=WHITE)
    W.box('plain',f,-7,7,4.3,4.9,0,7,WHITE); [W.cyl('plain',f.p(x,0,6.4),.35,4.3,10,WHITE) for x in(-6,-2.2,2.2,6)]; sign(f,'h8',0,15.9,16,4,.4); sign(Frame(f.p(0,0,-12),(-1,0,0)),'h8',0,15.9,16,4,.4); W.box('glow',f,-30,30,13.72,13.82,.0,.1,(1,.62,.3)); W.light(f.p(0,3.6,3.5),(1,.75,.45),500); [W.light(f.p(x,3,3),(1,.7,.4),160) for x in(-24,-16,16,24)]; W.nav['bld2']=[[-391,-377,-30,30,19]]
    # ヴィラ
    for z in(48,68,-52): 
        y=H(-400,z); g=Frame((-400,y,z),(1,0,0)); W.box('plain',g,-6,6,-1,.3,-6,6,CONC); W.lobby(g,-5,5,.3,3.9,4); W.box('plain',g,-5,5,.3,3.9,-5,3.95,hexc('#c9b59a'),skip='f'); W.box('plain',g,-6,6,3.9,4.3,-6,6,DARK); W.light(g.p(0,3,5.4),WARM,120)
    # グランピング: 2連ドーム+デッキ+プール+サウナ
    for k,(x,z) in enumerate(((-452,96),(-478,104),(-504,99))):
        y=H(x,z)+.5; g=Frame((x,y,z),(0,0,1)); W.box('wood',g,-10,10,-1.6,0,-6,7,sc=3)
        for s in(-1,1): 
            c=g.p(s*3.7-1,0,-1.5); W.ball('dome',c,3.6,(1,.93,.8),18,7,True); W.box('prop',Frame(c,(0,0,1)),-1.15,1.15,0,2.35,2.6,3.62,WHITE); W.rect('glow',Frame(c,(0,0,1)),-.95,.95,.05,2.15,3.64,col=(.5,.27,.10))
        W.box('plain',g,4.6,9,0,.5,1.4,6,hexc('#dfe8ea')); W.poly('pool',[g.p(4.9,.52,5.7),g.p(8.7,.52,5.7),g.p(8.7,.52,1.7),g.p(4.9,.52,1.7)],None,(.1,.75,.85)); W.tube('prop',[g.p(8.2,1.35,-4),g.p(8.2,1.35,-1.2)],1.3,14,hexc('#8a5a34'),True); W.light(g.p(6.8,1.3,3.6),(.3,.85,1),90); W.light(g.p(-2,2.6,4.6),(1,.62,.3),220); lanterns(g,-9.6,9.6,2.9,6.6,(1,.66,.32)); [W.tube('prop',[g.p(a,0,6.6),g.p(a,3,6.6)],.05,5,DARK) for a in(-9.7,0,9.7)]
        fp=g.p(-7.4,0,4.4); W.cyl('prop',fp,.6,.35,10,DARK); W.ball('glow',add(fp,(0,.55,0)),.32,(1,.35,.05),7,5,sy=1.5)
    # ドッグラン・練習場・カート道の灯り
    for i in range(20): 
        for a,b in(((-428+i*1.8,-60),(-426.2+i*1.8,-60)),((-428+i*1.8,-84),(-426.2+i*1.8,-84))): p,q=(a[0],H(*a)+1,a[1]),(b[0],H(*b)+1,b[1]); W.tube('prop',[add(p,(0,-1,0)),p,q],.05,4,WHITE)
    for i in range(46): t=i/45; x=-400-170*t; z=34*math.sin(t*5)+6; p=(x,H(x,z),z); W.tube('prop',[p,add(p,(0,.7,0))],.05,5,DARK); W.ball('glow',add(p,(0,.8,0)),.16,(1,.7,.35) if i%3 else (.4,.8,1),6,4)
    for i in range(120):
        a=R.uniform(0,math.tau); r=R.uniform(40,118); x,z=CX+math.cos(a)*r,math.sin(a)*r
        if min(seg(x,z,tee,(-500,38)),seg(x,z,(-500,38),grn))<19 or math.hypot(x+375,z)<50 or z>80 or seg(x,z,(-450,-95),(-520,-95))<15 or math.hypot(x-pond[0],z-pond[1])<20 or min(abs(z-48),abs(z-68),abs(z+52))<11 and x>-412: continue
        y=H(x,z); W.tube('prop',[(x,y-.2,z),(x,y+3,z)],[.2,.14],5,hexc('#5a4030')); cards(W,(x,y+4.4,z),2.4,11,1.5,hexc('#4f8638'),1.1)
    [palm(W,(CX+math.cos(a)*124,H(CX+math.cos(a)*124,math.sin(a)*124),math.sin(a)*124),R.uniform(6,9)) for a in[R.uniform(0,6.28) for _ in range(34)] if abs(math.sin(a))<.92]
    W.sec='cam'; a=Frame((-480,0,158),(0,0,1)); W.box('wood',a,-2.4,2.4,.2,.8,-24,14,sc=3); [W.cyl('prop',a.p(s*2.2,-4,z),.25,5.2,7,DARK) for s in(-1,1) for z in range(-20,15,6)]; [W.ball('glow',a.p(s*2.2,1.7,z),.18,(1,.6,.25),6,4) for s in(-1,1) for z in range(-20,15,6)]; sign(Frame(a.p(0,.8,-6),(0,0,1)),'h8',0,3.4,5,1.25,0); W.light(a.p(0,4,-4),WARM,150)
def far(W):
    W.sec='far'
    for (r0,h0,seed,c,a0,a1) in((1500,250,1,'#1d2a40',-75,75),(1250,150,5,'#16243a',-60,60),(1400,120,9,'#1a2638',110,250)):
        n=190; pts=[]
        for i in range(n+1):
            t=a0+(a1-a0)*i/n; e=math.sin(i/n*math.pi)**.5; h=h0*e*(.55+.28*math.sin(i*.136+seed)+.2*math.sin(i*.33+seed*2)+.09*math.sin(i*.86+seed)+.05*math.sin(i*1.9+seed*3)+.03*math.sin(i*3.7)); pts.append((t,max(4,h)))
        for i in range(n):
            (t,h),(u,k)=pts[i],pts[i+1]; q=[pol(r0*.86,u,-4),pol(r0*.86,t,-4),pol(r0,t,h),pol(r0,u,k)]; W.poly('mount',q,None,[hexc(c)]*4)
            q=[pol(r0,u,k),pol(r0,t,h),pol(r0*1.1,t,h*.3),pol(r0*1.1,u,k*.3)]
    for i in range(150):
        d=R.uniform(225,318); r=R.uniform(560,900); w=R.uniform(16,34); h=R.choice((30,40,50,70,90,120))*R.uniform(.7,1.2); f=Frame(pol(r,d,-3),mul(pol(1,d),-1)); st=R.randint(0,7); cx,cy=(st%4)/4,1-((st>>2)+1)/2
        for g,ww in((f,w),(f.turn(w/2,0,-w/2,1),w),(f.turn(-w/2,0,-w/2,-1),w)):
            y=0
            while y<h: t=min(h,y+48); W.rect('fcity',g,-ww/2,ww/2,y,t,0,(cx+.002,cy+.001,cx+.248,cy+.5*(t-y)/48)); y=t

# ---- フェスの浜(架空)。置くもの(ステージ等)はゲーム側で動かすので、ここは地形と灯りだけ
FC=(312,215)
def fes_h(x,z):
    r=math.hypot(x-FC[0],z-FC[1]); k=min(1,max(0,(r-50)/22)); q=min(1,max(0,(r-72)/24)); return 2.4-1.3*k*k*(3-2*k)-3.6*q**1.2
def fes(W,sign,lanterns):
    W.sec='fes'; cx,cz=FC; SAND=hexc('#f3e8cf'); WET=hexc('#d9c7a0'); LAWN=hexc('#5f9a4a'); PATH=hexc('#e2d2ac')
    def C(x,z):
        r=math.hypot(x-cx,z-cz); n=.93+.14*math.sin(x*.41+math.sin(z*.33)*2)*math.sin(z*.29); a=math.atan2(z-cz,x-cx); e=r+5*math.sin(a*3+1)+3*math.sin(a*7)
        c=LAWN if e<44 else SAND if r<74 else WET
        if 44<=e<49: k=(e-44)/5; c=tuple(LAWN[i]*(1-k)+SAND[i]*k for i in range(3))
        if abs(x-300-(z-150)*.12)<3.2 and z<cz-18 or abs(r-26)<2.2: c=PATH
        return tuple(min(1,v*n) for v in c)
    st=3.0; N=int(200/st)
    def V(x,z): e=.5; return (x,fes_h(x,z),z),norm((fes_h(x-e,z)-fes_h(x+e,z),2*e,fes_h(x,z-e)-fes_h(x,z+e))),C(x,z)
    for i in range(N):
        for j in range(N):
            x,z=cx-100+i*st,cz-100+j*st
            if math.hypot(x+1.5-cx,z+1.5-cz)>98: continue
            q=[V(x,z+st),V(x+st,z+st),V(x+st,z),V(x,z)]; W.poly('terr',[a[0] for a in q],[(a[0][0]/4,a[0][2]/4) for a in q],[a[2] for a in q],1,[a[1] for a in q])
    # 橋
    by=lambda z:5.04 if z<96 else 5.04-(5.04-1.42)*min(1,(z-96)/54)
    z=31.0
    while z<150:
        b=min(150,z+7); ya,yb=by(z),by(b); L=3.6; W.poly('asphalt',[(300-L,yb,b),(300+L,yb,b),(300+L,ya,z),(300-L,ya,z)],[(0,b/4),(1.8,b/4),(1.8,z/4),(0,z/4)])
        for s in(-1,1):
            x=300+s*(L+.1); q=[(x,ya-1.0,z),(x,yb-1.0,b),(x,yb+.62,b),(x,ya+.62,z)]; W.poly('plain',q if s<0 else q[::-1],None,WHITE,.6); x2=x-s*.2; q=[(x2,ya-.02,z),(x2,yb-.02,b),(x2,yb+.62,b),(x2,ya+.62,z)]; W.poly('plain',q[::-1] if s<0 else q,None,WHITE,.6); a0,a1=min(x,x2),max(x,x2); W.poly('plain',[(a0,yb+.62,b),(a1,yb+.62,b),(a1,ya+.62,z),(a0,ya+.62,z)],None,WHITE,.4)
        if int((z-31)/7)%4==1 and z<145:
            for s in(-1,1): W.cyl('plain',(300+s*2.4,-3,z),.55,ya+2.4,8,CONC)
        if int((z-31)/7)%3==1: p=(300-3.6,ya+.6,z); W.tube('prop',[p,add(p,(0,3.6,0))],.06,5,DARK); W.ball('glow',add(p,(0,3.7,0)),.2,(1,.7,.4),7,5); W.light(add(p,(.5,3.4,0)),(1,.7,.42),110)
        z=b
    # 足もとの灯り・電球の柱
    for k in range(26):
        a=k*math.tau/26; x,z=cx+26*math.cos(a)+2.6*math.cos(a),cz+26*math.sin(a)+2.6*math.sin(a); p=(x,fes_h(x,z),z); W.tube('prop',[p,add(p,(0,.55,0))],.05,5,DARK); W.ball('glow',add(p,(0,.62,0)),.13,(1,.62,.3),6,4)
        if k%3==0: W.light(add(p,(0,1.0,0)),(1,.62,.32),55)
    P=[]
    for k in range(8):
        a=(k+.5)*math.tau/8; x,z=cx+34*math.cos(a),cz+34*math.sin(a); y=fes_h(x,z); W.tube('prop',[(x,y-.3,z),(x,y+5.6,z)],[.11,.08],6,hexc('#7a5a3a')); P.append((x,y+5.5,z)); W.light((x*.9+cx*.1,y+4.6,z*.9+cz*.1),(1,.72,.42),260)
    for k in range(8):
        A,B=P[k],P[(k+1)%8]
        for i in range(1,14): t=i/14; q=(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t-1.7*4*t*(1-t),A[2]+(B[2]-A[2])*t); W.ball('glow',q,.085,(1,.72,.38),5,3)
        W.tube('prop',[(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t-1.7*4*t*(1-t)+.08,A[2]+(B[2]-A[2])*t) for t in(0,.17,.33,.5,.67,.83,1)],.015,3,DARK)
    # 岩とヤシ、アダンの茂み
    for k in range(34):
        a=R.uniform(0,math.tau); r=R.uniform(76,92); x,z=cx+r*math.cos(a),cz+r*math.sin(a)
        if abs(x-300)<9 and z<cz or abs(z-cz)<7 and x<cx: continue
        s=R.uniform(.7,2.4); W.ball('prop',(x,fes_h(x,z)+.1*s,z),s,mul(hexc('#8b8476'),R.uniform(.7,1.1)),7,5,sy=R.uniform(.55,.95))
    for k in range(40):
        a=R.uniform(0,math.tau); r=R.uniform(50,69); x,z=cx+r*math.cos(a),cz+r*math.sin(a)
        if abs(x-300)<8 and z<cz or math.cos(a)<-.55: continue
        palm(W,(x,fes_h(x,z)-.1,z),R.uniform(5.2,8.6))
        if k%2: cards(W,(x+R.uniform(-2,2),fes_h(x,z)+.7,z+R.uniform(-2,2)),1.15,9,1.1,hexc('#4a7f3a'),.7)
    # 船着き場(西)
    a=Frame((cx-92,0,cz),(-1,0,0)); W.box('wood',a,-1.9,1.9,.5,.95,-24,14,sc=3); [W.cyl('prop',a.p(s*1.75,-4,q),.2,5.5,7,DARK) for s in(-1,1) for q in range(-20,15,6)]; [W.ball('glow',a.p(s*1.75,1.75,q),.15,(1,.62,.28),6,4) for s in(-1,1) for q in range(-20,15,6)]; W.light(a.p(0,3,4),WARM,110)
    W.nav['fes']=[cx,cz]
# ---- お店の中。手前(+z)が開いた箱。カメラはここだけを映す
def rooms(W,sign,lanterns):
    W.sec='room'; WOOD=(1,.86,.7); CREAM=hexc('#efe3cb'); NAVY=hexc('#1d3a6b'); BRASS=hexc('#c9a24a'); W.nav['room']=[]
    def shell(i,wall,low,floor='wood',ceil=CREAM,w=5,d=3.6):
        f=Frame((-560+20*i,5,560),(0,0,1)); W.nav['room'].append([-560+20*i,5,560]); W.poly(floor,[f.p(-w,0,3.6),f.p(w,0,3.6),f.p(w,0,-d),f.p(-w,0,-d)],[(0,0),(w/1.5,0),(w/1.5,2.4),(0,2.4)],WOOD if floor=='wood' else (.8,.8,.82))
        W.rect('plain',f,-w,w,1.05,3.3,-d,col=wall); W.rect('wood' if low is None else 'plain',f,-w,w,0,1.05,-d+.02,(0,0,4,.4),col=WOOD if low is None else low); W.box('prop',f,-w,w,1.03,1.1,-d,-d+.07,WHITE)
        for s in(-1,1): g=f.turn(s*w,0,0,-s); W.rect('plain',g,-3.6,3.6,1.05,3.3,0,col=wall); W.rect('wood' if low is None else 'plain',g,-3.6,3.6,0,1.05,.02,(0,0,3,.4),col=WOOD if low is None else low); W.box('prop',g,-3.6,3.6,1.03,1.1,0,.07,WHITE)
        W.poly('plain',[f.p(-w,3.3,-d),f.p(w,3.3,-d),f.p(w,3.3,3.6),f.p(-w,3.3,3.6)],None,ceil); return f
    def pend(f,x,z,y=2.35,c=WARM,e=26): W.tube('prop',[f.p(x,3.3,z),f.p(x,y+.2,z)],.012,4,DARK); W.tube('prop',[f.p(x,y,z),f.p(x,y+.24,z)],[.24,.07],14,hexc('#20303a')); W.ball('glow',f.p(x,y+.0,z),.085,(1,.78,.48),8,6); W.light(f.p(x,y-.16,z),c,e,.12)
    def frame(f,x,y,w,h,k,z): W.rect('sign',f,x-w/2,x+w/2,y-h/2,y+h/2,z+.05,SGUV(k)); W.box('prop',f,x-w/2-.05,x+w/2+.05,y-h/2-.05,y+h/2+.05,z,z+.04,DARK)
    SG=json.load(open(rooms.sg)); SGUV=lambda k:((SG[k][0]+2)/4096,1-(SG[k][1]+SG[k][3]-2)/2048,(SG[k][0]+SG[k][2]-2)/4096,1-(SG[k][1]+2)/2048)
    def bread(p,k):
        c=[hexc('#c9803a'),hexc('#d99a4e'),hexc('#b8692c'),hexc('#e2b06a')][k%4]
        if k%3==0: W.ball('prop',p,.105,c,10,6,sy=.62)
        elif k%3==1: W.tube('prop',[add(p,(-.16,0,0)),add(p,(-.08,.02,0)),add(p,(.08,.02,0)),add(p,(.16,0,0))],[.02,.062,.062,.02],8,c,True)
        else: W.box('prop',Frame(add(p,(0,-.05,0)),(0,0,1)),-.12,.12,0,.11,-.075,.075,c); W.ball('prop',add(p,(0,.055,0)),.12,c,9,4,True,sy=.42)
    def plant(f,x,z,h=1.0): p=f.p(x,0,z); W.tube('prop',[p,add(p,(0,.36,0))],[.15,.2],10,hexc('#d8cfc0'),True); cards(W,add(p,(0,.36+h*.45,0)),h*.4,10,h*.42,hexc('#4f8a44'),.7)
    # 0 まゆぱん
    f=shell(0,CREAM,None); sign(f,'h3',0,2.72,3.0,.75,-3.5,.05)
    W.box('stone',f,-4.6,-2.5,0,2.35,-3.55,-2.55,(1.0,.72,.55),sc=2); W.box('prop',f,-4.15,-2.95,.95,1.75,-2.56,-2.5,DARK); W.box('glow',f,-4.05,-3.05,1.03,1.67,-2.5,-2.49,(1,.38,.08)); [bread(f.p(-3.9+.23*k,1.14,-2.42),k) for k in range(4)]; W.box('prop',f,-4.1,-3.0,1.05,1.08,-2.5,-2.3,STEEL); W.light(f.p(-3.55,1.4,-2.1),(1,.42,.12),16,.2)
    for r in range(3):
        y=.72+r*.52; W.box('wood',f,.55,4.7,y,y+.045,-3.55,-3.05,sc=1.5); [bread(f.p(.8+c*.33,y+.13,-3.3+.05*math.sin(c*3)),c+r*2) for c in range(12)]
        W.box('glow',f,.6,4.65,y+.43,y+.45,-3.5,-3.46,(1,.68,.36)) if r<2 else None
    for x in(.55,4.68): W.box('wood',f,x-.03,x+.03,0,2.0,-3.55,-3.05,sc=1.5)
    W.box('wood',f,-1.9,2.1,0,.98,-1.2,-.45,sc=1.6); W.box('wood',f,-2.0,2.2,.98,1.04,-1.3,-.35,(1.1,.98,.84),sc=2); [bread(f.p(-1.7+.28*(k%6),1.13+.0*(k//6),-.98+.27*(k//6)),k) for k in range(12)]; W.box('prop',f,-1.95,-.15,1.04,1.055,-1.15,-.5,WHITE); W.box('prop',f,1.2,1.75,1.04,1.3,-.95,-.65,hexc('#3a4048'))
    W.box('wood',f,2.7,4.7,0,.86,-.6,.5,(1.05,.9,.75),sc=1.6); W.ball('prop',f.p(3.4,.94,-.05),.24,hexc('#efe0c0'),12,6,sy=.42); W.tube('prop',[f.p(3.9,.9,-.3),f.p(4.35,.9,.15)],.035,8,WOOD); W.cyl('prop',f.p(4.35,.86,-.3),.13,.09,12,WHITE)
    [pend(f,x,-.75) for x in(-1.2,.1,1.4)]; pend(f,3.7,0,2.2); W.light(f.p(0,3.1,1.6),(1,.86,.66),70,.5); W.light(f.p(2.7,2.6,-2.4),(1,.8,.55),24,.3); plant(f,-4.5,1.4,1.2); frame(f,-1.35,1.85,1.35,.79,'b1',-3.56)
    # 1 うみまる
    f=shell(1,hexc('#dfe9f0'),NAVY); sign(f,'h0',0,2.75,3.4,.72,-3.5,.05)
    W.box('plain',f,-2.2,1.6,0,1.02,-1.35,-.6,WHITE,1.4); W.box('wood',f,-2.3,1.7,1.02,1.08,-1.45,-.5,sc=2); W.box('plain',f,-2.22,1.62,.42,.62,-.6,-.585,NAVY)
    W.rect('plain',f,-1.95,.95,1.22,2.3,-3.54,col=hexc('#7fc3d8')); W.box('prop',f,-2.02,1.02,1.15,1.22,-3.58,-3.5,BRASS); W.box('prop',f,-2.02,1.02,2.3,2.37,-3.58,-3.5,BRASS)
    for x,y,s in((-1.4,1.8,.2),(-1.1,1.95,.12),(-.5,1.6,.26),(-.2,1.72,.17),(.35,2.02,.13),(.55,1.5,.2)): W.poly('prop',[f.p(x+s*math.cos(k*math.tau/9)*(1+.3*math.sin(k*4)),y+s*.7*math.sin(k*math.tau/9),-3.52) for k in range(9)],[(0,0)]*9,hexc('#e6d49a'))
    for k in range(9): t=k/8; W.ball('glow',f.p(-1.3+1.7*t,1.72+.22*math.sin(t*5),-3.5),.014,(1,.3,.2),5,3)
    g=f.p(3.0,1.75,-3.45); W.tube('prop',[add(g,(.42*math.cos(k*math.tau/20),.42*math.sin(k*math.tau/20),0)) for k in range(21)],.095,8,hexc('#e2502e')); [W.tube('prop',[add(g,(.42*math.cos(a+d),.42*math.sin(a+d),0)) for d in(-.16,0,.16)],.1,8,WHITE) for a in(.8,2.37,3.94,5.5)]
    b=f.p(-1.4,1.2,-.95); [W.box('prop',Frame(add(b,(0,.05*k,0)),(0,0,1)),-.42+.03*k,.42-.02*k,-.1,-.05,-.1+.012*k,.1-.012*k,[NAVY,WHITE,WHITE][k]) for k in range(3)]; W.box('prop',Frame(b,(0,0,1)),-.15,.12,.05,.19,-.06,.06,WHITE); W.tube('prop',[add(b,(0,.1,0)),add(b,(0,.5,0))],.007,4,DARK)
    for k in range(5): W.box('prop',f,.2+k*.24,.4+k*.24,1.08,1.36,-1.15,-1.1,[NAVY,hexc('#e2502e'),hexc('#1b8a7a'),BRASS,NAVY][k])
    h=f.p(4.0,1.45,-1.9); W.tube('wood',[f.p(4.0,0,-1.9),f.p(4.0,1.2,-1.9)],.1,8,WOOD); W.tube('prop',[add(h,(.42*math.cos(k*math.tau/18),.42*math.sin(k*math.tau/18),0)) for k in range(19)],.035,7,hexc('#8a5a34')); [W.tube('prop',[add(h,(.1*math.cos(a),.1*math.sin(a),0)),add(h,(.56*math.cos(a),.56*math.sin(a),0))],.022,6,hexc('#8a5a34')) for a in[k*math.tau/8 for k in range(8)]]; W.ball('prop',h,.11,BRASS,10,6)
    W.rect('plain',f,-4.6,-2.6,1.2,2.55,-3.55,col=hexc('#0b2038')); W.poly('glow',[f.p(-4.5,1.28,-3.52),f.p(-2.7,1.28,-3.52),f.p(-2.7,1.8,-3.52),f.p(-4.5,1.8,-3.52)],None,[(.02,.10,.16),(.02,.10,.16),(.05,.22,.30),(.05,.22,.30)]); W.poly('glow',[f.p(-4.5,1.8,-3.52),f.p(-2.7,1.8,-3.52),f.p(-2.7,2.48,-3.52),f.p(-4.5,2.48,-3.52)],None,[(.45,.2,.16),(.45,.2,.16),(.05,.07,.2),(.05,.07,.2)]); W.box('prop',f,-3.63,-3.57,1.22,2.52,-3.52,-3.48,WHITE)
    [W.box('wood',f,a,b,.4,.48,.9,1.45,sc=1.5) for a,b in((-4.5,-2.7),(2.6,4.4))]; [W.box('prop',f,x-.04,x+.04,0,.4,1.0,1.35,DARK) for x in(-4.4,-2.8,2.7,4.3)]; frame(f,3.95,1.25,.01,.01,'b0',-3.56)
    [pend(f,x,-.95,2.4,(1,.86,.66),30) for x in(-1.4,.7)]; W.light(f.p(0,3.1,1.4),(.9,.95,1),80,.5); W.light(f.p(-3.6,2.0,-2.9),(1,.5,.35),14,.3); W.light(f.p(3.4,2.7,-2.2),(1,.85,.65),24,.3); plant(f,4.5,.2,1.3)
    # 2 マールテル
    f=shell(2,hexc('#e9e4da'),None); sign(f,'h2',0,2.75,3.0,.72,-3.5,.05); W.cyl('wood',f.p(0,0,-.7),.42,.8,12,WOOD); W.cyl('wood',f.p(0,.8,-.7),1.45,.07,30,(1.05,.92,.78)); c=f.p(0,.88,-.7)
    W.cyl('prop',c,1.05,.02,30,hexc('#2b6f92')); W.cyl('prop',add(c,(0,.02,0)),.9,.035,28,hexc('#8d8f94')); W.cyl('prop',add(c,(0,.03,0)),.66,.03,28,hexc('#2b6f92')); W.cyl('prop',add(c,(0,.04,0)),.42,.045,24,hexc('#6f9a52'))
    for k in range(34):
        a=k*math.tau/34
        if min(abs((k*360/34-d+180)%360-180) for d in(270,330,30,150,210,90))<7: continue
        hh=R.uniform(.07,.24); W.box('prop',Frame(add(c,(.77*math.cos(a),.055,.77*math.sin(a))),(math.cos(a),0,math.sin(a))),-.052,.052,0,hh,-.05,.05,[WHITE,hexc('#d9a441'),hexc('#c8452e'),hexc('#3b5f8a')][k%4])
    for d in(270,330,30,150,210): a=math.radians(d); W.box('prop',Frame(add(c,(.55*math.cos(a),.08,.55*math.sin(a))),(math.cos(a),0,math.sin(a))),-.04,.04,0,.014,-.16,.16,hexc('#c8452e'))
    [W.box('prop',Frame(add(c,(-.05,.085+k*.07,-.05)),(0,0,1)),-.12+.03*k,.12-.03*k,0,.05,-.12+.03*k,.12-.03*k,WHITE) for k in range(3)]; W.ball('prop',add(c,(.2,.2,.16)),.09,hexc('#4f8a44'),8,6)
    W.rect('plain',f,-4.5,-1.9,1.2,2.5,-3.55,col=WHITE); [W.poly('prop',[f.p(x+dx,y+dy,-3.53) for dx,dy in((0,0),(.26,0),(.26,.24),(0,.24))],None,[hexc('#f6d25a'),hexc('#f28f7a'),hexc('#8fd0c0'),hexc('#9cc3ee')][(i+j)%4]) for i in range(7) for j in range(3) if (i*3+j*5)%4 for x,y in((-4.35+i*.34,1.32+j*.36),)]
    frame(f,3.25,1.85,2.0,1.17,'b3',-3.56); [W.cyl('wood',f.p(x,0,z),.2,.46,10,WOOD) for x,z in((-1.9,-.2),(1.9,-.2),(-1.5,.7),(1.5,.7))]; W.box('wood',f,2.5,4.7,0,.8,-3.5,-3.0,sc=1.6); [W.box('prop',f,2.7+k*.12,2.8+k*.12,.8,1.06+.05*(k%3),-3.42,-3.2,[NAVY,hexc('#c8452e'),BRASS,hexc('#1b8a7a')][k%4]) for k in range(5)]
    pend(f,0,-.7,2.2,WARM,55); pend(f,-.75,-.7,2.35); pend(f,.75,-.7,2.35); W.light(f.p(0,3.1,1.7),(1,.93,.82),85,.5); W.light(f.p(3.2,2.9,-2.5),(1,.9,.75),20,.3); W.light(f.p(-3.2,2.9,-2.5),(1,.9,.75),20,.3); plant(f,-4.4,1.3,1.4); plant(f,4.4,.4,1.2)
    # 3 ヒカリアレ
    f=shell(3,hexc('#1b2438'),hexc('#111828'),'paving',hexc('#10151f')); sign(f,'h6',0,2.72,3.2,.8,-3.5,.05); W.cyl('plain',f.p(0,0,-1.0),.95,.5,26,hexc('#20283a')); W.cyl('glow',f.p(0,.5,-1.0),.86,.012,26,(.05,.32,.42)); W.light(f.p(0,1.5,-1.0),(.3,.8,1),60,.4)
    for r in range(3):
        W.box('prop',f,2.4,4.7,.55+r*.62,.6+r*.62,-3.5,-3.0,STEEL)
        for k in range(4): p=f.p(2.7+k*.56,.72+r*.62,-3.25); W.ball('prop',p,.085,WHITE,8,5,sy=.5); [W.tube('prop',[p,add(p,(a,.03,b))],.012,4,DARK) for a in(-.16,.16) for b in(-.12,.12)]; W.ball('glow',add(p,(0,-.05,.07)),.022,[(.2,1,.4),(.2,.6,1)][(k+r)%2],5,3)
    for x in(2.42,4.68): W.box('prop',f,x-.025,x+.025,0,2.2,-3.45,-3.05,STEEL)
    frame(f,-3.2,1.8,2.3,1.34,'b2',-3.56); W.box('plain',f,-4.6,-2.2,0,.92,-1.7,-.9,hexc('#262f45')); W.box('glow',f,-4.3,-3.5,.98,1.5,-1.62,-1.6,(.08,.35,.6)); W.box('glow',f,-3.35,-2.55,.98,1.5,-1.62,-1.6,(.45,.15,.4)); [W.box('prop',f,x,x+.8,.94,1.52,-1.66,-1.625,DARK) for x in(-4.3,-3.35)]
    for s,c in((-1,(.2,.6,1)),(1,(.9,.25,.6))): W.box('glow',f,s*4.95-.02,s*4.95+.02,3.18,3.22,-3.5,3.4,mul(c,.7)); W.light(f.p(s*4.3,2.9,-.6),c,45,.4)
    W.light(f.p(0,3.1,1.8),(.8,.85,1),42,.5); W.light(f.p(3.5,2.7,-2.4),(.75,.85,1),24,.3)
rooms.sg=None
