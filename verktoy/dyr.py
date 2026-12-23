import numpy as np, pickle, bpy
from skimage.measure import marching_cubes
def hx(s): s=s.lstrip('#'); return np.array([int(s[i:i+2],16)/255 for i in(0,2,4)])
def rotm(r):
    a,b,c=r; X=np.array([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]]);Y=np.array([[np.cos(b),0,np.sin(b)],[0,1,0],[-np.sin(b),0,np.cos(b)]]);Z=np.array([[np.cos(c),-np.sin(c),0],[np.sin(c),np.cos(c),0],[0,0,1]]); return X@Y@Z
class S:
    def __init__(s,k=.03): s.l=[]; s.k=k
    def kj(s,a,b,ra,rb,f,pels=1,ben=0,k=None): s.l.append(('k',np.array(a,float),np.array(b,float),ra,rb,hx(f),pels,ben,k or s.k)); return s
    def el(s,c,r,f,pels=1,rot=(0,0,0),ben=0,k=None): s.l.append(('e',np.array(c,float),np.array(r,float),rotm(rot),0,hx(f),pels,ben,k or s.k)); return s
    def par(s,fn):
        for q in(-1,1): fn(q)
        return s
    def d1(s,q,P):
        if q[0]=='k':
            a,b,ra,rb=q[1:5]; ab=b-a; t=np.clip(((P-a)@ab)/(ab@ab),0,1); return np.linalg.norm(P-a-t[:,None]*ab,axis=1)-(ra+(rb-ra)*t)
        p=(P-q[1])@q[3]; r=q[2]; k0=np.linalg.norm(p/r,axis=1); k1=np.linalg.norm(p/(r*r),axis=1); return k0*(k0-1)/(k1+1e-9)
    def d(s,P):
        o=None
        for q in s.l:
            e=s.d1(q,P); 
            if o is None: o=e; continue
            k=q[8]; h=np.clip(.5+.5*(o-e)/k,0,1); o=o*(1-h)+e*h-k*h*(1-h)
        return o
    def attr(s,P):
        W=np.array([np.exp(-np.maximum(s.d1(q,P),-.02)/.009) for q in s.l]); W=W/ W.sum(0); C=np.array([q[5] for q in s.l]); L=np.array([q[6] for q in s.l]); B=np.array([q[7] for q in s.l]); 
        bi=np.abs(W.T@np.abs(B)); sg=np.sign(W.T@B); return W.T@C,W.T@L,sg*bi
    def bygg(s,navn,mal,ds,maks,farge=None):
        pts=np.concatenate([[q[1]-.1,q[1]+.1]+([q[2]-.1,q[2]+.1] if q[0]=='k' else [q[1]-q[2].max(),q[1]+q[2].max()]) for q in s.l]); lo=pts.min(0)-.05; hi=pts.max(0)+.05; lo[1]=-.03
        ax=[np.arange(lo[i],hi[i],ds) for i in range(3)]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1); sh=G.shape[:3]; D=s.d(G.reshape(-1,3)).reshape(sh)
        v,f,_,_=marching_cubes(D,0); v=v*ds+lo
        me=bpy.data.meshes.new(navn); me.from_pydata(v.tolist(),[],f.tolist()); me.update(); o=bpy.data.objects.new(navn,me); bpy.context.collection.objects.link(o)
        m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,maks/len(f)); dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles()
        v=np.array([x.co[:] for x in e.vertices]); t=np.array([x.vertices[:] for x in e.loop_triangles])
        h=.004; n=np.stack([s.d(v+h*np.eye(3)[i])-s.d(v-h*np.eye(3)[i]) for i in range(3)],1); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
        fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); fl=(fn*n[t].sum(1)).sum(1)<0; t[fl]=t[fl][:,::-1]
        v-=n*s.d(v)[:,None]
        c,l,b=s.attr(v); ao=np.ones(len(v))
        for a in(.03,.07,.13): ao*=np.clip(.45+.55*s.d(v+n*a)/a,.35,1)**.6
        if farge: c=farge(v,n,c)
        ut[navn]=dict(p=v,n=n,c=np.clip(c,0,1)*(.45+.55*ao[:,None]),l=l,b=b,i=t.reshape(-1)); print(navn,len(v),len(t))
ut={}
def stoy(P,s,seed=0):
    r=np.random.RandomState(seed); o=0
    for i in range(6):
        k=r.normal(size=3)*s; o=o+np.sin(P@k+r.rand()*6.28)
    return o/6
def firbeint(F):
    """felles bygning for hund og katt; F er mål og farger"""
    s=S(F['k']); f,l=F['f'],F['l']; H=F['H']; L=F['L']; b=F['b']; # H skulderhøyde, L halv kroppslengde, b bredde
    zf,zb=L*.75,-L*.85
    s.el((0,H*.83,zf*.45),(b*1.0,H*.26,L*.72),f).kj((0,H*.86,.0),(0,H*.9,zb*.8),b*.95,b*F['liv'],f).el((0,H*.85,zb*.92),(b*.95,b*1.12,b*1.15),f).el((0,H*.8,zf*.98),(b*.85,b*1.05,b*.85),l,1.5)
    nz,ny=F['hz'],F['hy']; s.kj((0,H*.94,zf*.9),(0,ny-F['R']*.35,nz-F['R']*.35),b*.84,b*F['hals'],f,1.4)
    R=F['R']; s.el((0,ny,nz),(R*F['hb'],R*.93,R*1.02),f,.32)
    s.par(lambda q:s.el((q*R*.5,ny-R*.36,nz+R*.35),(R*.52,R*.46,R*.55),F['kinn'],.4))
    sl=F['sl']; s.kj((0,ny-R*.25,nz+R*.6),(0,ny-R*F['sny'],nz+R*(.75+sl)),R*.53,R*F['sr'],l,.25,k=.02).kj((0,ny-R*.62,nz+R*.35),(0,ny-R*(F['sny']+.33),nz+R*(.62+sl)),R*.4,R*F['sr']*.72,l,.25,k=.014)
    def ben(q):
        x=q*b*.66; s.kj((x*1.02,H*.86,zf*.72),(x,H*.5,zf*.62),b*.62,b*.36,f,1,q*.5).kj((x,H*.5,zf*.62),(x*.95,H*.12,zf*.68),b*.33,b*.24,F['fot'],.45,q,k=.018).el((x*.95,H*.055,zf*.68+b*.2),(b*.33,H*.06,b*.45),F['fot'],.3,ben=q,k=.018)
        s.kj((x*1.02,H*.84,zb*.9),(x*1.12,H*.5,zb*.72),b*.82,b*.45,f,1.2,-q*.5).kj((x*1.12,H*.5,zb*.72),(x*1.05,H*.3,zb*1.2),b*.42,b*.25,F['fot'] if F.get('sokk') else f,.6,-q*.8,k=.02).kj((x*1.05,H*.3,zb*1.2),(x,H*.08,zb*1.08),b*.24,b*.21,F['fot'],.4,-q,k=.015).el((x,H*.055,zb*1.05+b*.3),(b*.32,H*.06,b*.45),F['fot'],.3,ben=-q,k=.018)
    s.par(ben); F['ore'](s,ny,nz,R)
    t=F['hale']
    for i in range(len(t)-1): s.kj(t[i][:3],t[i+1][:3],t[i][3],t[i+1][3],t[i+1][4] if len(t[i+1])>4 else f,F['halep'],k=.02)
    return s
br,kr,hv='#6e3f20','#e9dcc3','#fbf6ea'
def hundeore(s,ny,nz,R): s.par(lambda q:s.el((q*R*1.06,ny-R*.12,nz-R*.18),(R*.2,R*.86,R*.52),br,1.1,(.12,0,q*.24),k=.012).el((q*R*.8,ny+R*.5,nz-R*.1),(R*.35,R*.28,R*.45),br,.8,k=.015))
h=firbeint(dict(k=.035,f=kr,m=br,l=hv,kinn=kr,fot=hv,H=.47,L=.29,b=.105,liv=.78,hz=.385,hy=.655,R=.086,hb=.92,hals=.66,sl=1.02,sny=.5,sr=.36,ore=hundeore,halep=2.6,hale=[(0,.45,-.32,.032),(0,.5,-.41,.03),(0,.58,-.47,.026),(0,.665,-.49,.018,hv)]))
B_=hx(br)
def hf(v,n,c):
    m=stoy(v,9,3)+ .9*np.exp(-((v[:,2]+.12)/.13)**2)*np.clip((v[:,1]-.42)/.08,0,1)*1.5-.75; k=np.clip(m*6,0,1)*(v[:,1]>.3)*(v[:,2]<.2); 
    h=(v[:,1]>.6)*np.clip((np.abs(v[:,0])-.02)/.012,0,1)*np.clip((.455-v[:,2])/.02,0,1); k=np.maximum(k,h*(v[:,2]>.25)); return c*(1-k[:,None])+B_*k[:,None]
h.bygg('hund',0,.0085,3000,hf)
or_,or2='#c9813f','#9c5a26'
def kattore(s,ny,nz,R): s.par(lambda q:s.kj((q*R*.62,ny+R*.55,nz-R*.05),(q*R*.86,ny+R*1.28,nz-R*.12),R*.36,R*.07,or_,.3,k=.01))
k=firbeint(dict(k=.022,f=or_,l=hv,kinn=hv,fot=hv,H=.27,L=.2,b=.066,liv=.9,hz=.262,hy=.375,R=.062,hb=1.02,hals=.74,sl=.18,sny=.42,sr=.32,ore=kattore,halep=1.0,hale=[(0,.25,-.21,.02),(0,.24,-.29,.019),(0,.29,-.355,.018),(0,.37,-.365,.017),(0,.44,-.33,.016,or2)]))
O2=hx(or2)
def kf(v,n,c):
    st=np.sin(v[:,2]*62+stoy(v,14,5)*2.4+np.abs(v[:,0])*20); hale=(v[:,2]<-.24)&(v[:,1]>.2); st=np.where(hale,np.sin((v[:,1]-v[:,2]*.6)*75),st); hd=(v[:,2]>.2)&(v[:,1]>.36); st=np.where(hd,np.sin(v[:,0]*150+1.57),st)
    k=np.clip(st*1.6-.3,0,1)*.75*np.clip((v[:,1]-.1)/.05,0,1); lys=(c.mean(1)>.75); k=np.where(lys,k*.12,k); return c*(1-k[:,None])+O2*k[:,None]
k.bygg('katt',0,.006,2800,kf)
g1,g2='#9a8064','#d9c8ae'
s=S(.03); s.el((0,.145,-.05),(.098,.115,.15),g1,1.1).el((0,.17,.07),(.075,.09,.09),g1).el((0,.075,-.02),(.085,.06,.13),g2,1.2).kj((0,.2,.1),(0,.255,.15),.062,.052,g1).el((0,.275,.165),(.052,.052,.07),g1,.5).el((0,.257,.215),(.032,.03,.032),g2,.3).el((0,.125,-.2),(.045,.045,.04),hv,1.6)
s.par(lambda q:s.kj((q*.026,.31,.135),(q*.052,.455,.08),.02,.017,g1,.25,k=.012).el((q*.07,.11,-.08),(.045,.085,.095),g1,1,ben=-q*.3).el((q*.07,.025,-.02),(.03,.025,.08),g2,.4,ben=-q).kj((q*.045,.12,.1),(q*.045,.03,.125),.028,.02,g1,.5,q,k=.015).el((q*.045,.018,.14),(.022,.018,.035),g2,.3,ben=q))
s.bygg('kanin',0,.006,2200)
w1,w2='#f6f0e4','#d8c9ae'
s=S(.03); s.el((0,.24,0),(.105,.115,.165),w1,.8,(-.12,0,0)).el((0,.235,.09),(.085,.105,.085),w1,.8).kj((0,.3,.1),(0,.42,.155),.07,.04,w1,.7).el((0,.445,.17),(.038,.04,.045),w1,.35).kj((0,.27,-.1),(0,.4,-.24),.07,.035,w1,.9).el((0,.4,-.245),(.018,.09,.06),w2,.5,(-.5,0,0)).el((0,.17,-.02),(.09,.07,.12),w1,1.1)
s.par(lambda q:s.el((q*.098,.25,-.02),(.024,.08,.135),w2,.4,(-.15,q*.12,0),k=.014).kj((q*.045,.17,.0),(q*.048,.105,.01),.04,.016,w1,.7,q*.4))
def fj(amp,sk):
    def f(v,n,c): 
        r=np.sin(v[:,2]*sk+np.cos(np.arctan2(v[:,0],v[:,1]-.2)*9)*1.2); return c*(1-amp*np.clip(r,0,1)[:,None])
    return f
s.bygg('hone',0,.006,2200,fj(.1,90))
br1,br2,gr='#7d6248','#4f3b2b','#1f5c3f'
s=S(.028); s.el((0,.15,0),(.095,.085,.185),br1,.35).el((0,.14,.1),(.078,.08,.085),'#6b3f2a',.35).kj((0,.17,.13),(0,.3,.17),.05,.036,gr,.2).el((0,.345,.185),(.042,.043,.054),gr,.2).kj((0,.17,-.14),(0,.205,-.24),.055,.015,'#efe9dc',.3).el((0,.255,.158),(.043,.011,.042),'#ffffff',.2,k=.006)
s.par(lambda q:s.el((q*.085,.165,-.03),(.022,.055,.16),br2,.2,(.08,0,0),k=.012))
s.bygg('and',0,.006,2200,fj(.18,110))
r1,bl,gu='#c2271c','#1d5fa8','#e6a81e'
s=S(.018); s.kj((0,.17,-.02),(0,.29,.03),.058,.062,r1,.25).el((0,.37,.05),(.05,.054,.058),r1,.2).kj((0,.31,.035),(0,.35,.045),.05,.05,r1,.2).kj((0,.13,-.05),(0,-.02,-.19),.03,.014,bl,.2).el((0,.36,.085),(.042,.036,.03),'#f3ead8',.05,k=.008)
s.par(lambda q:s.el((q*.055,.25,-.01),(.018,.055,.045),r1,.2,(.35,0,0),k=.008).el((q*.056,.19,-.035),(.017,.055,.04),gu,.2,(.35,0,0),k=.006).el((q*.05,.115,-.08),(.015,.085,.035),bl,.2,(.5,0,0),k=.006))
s.bygg('papegoye',0,.005,1900,fj(.15,100))
pickle.dump(ut,open('dyr.pkl','wb'))
