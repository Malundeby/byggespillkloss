import numpy as np, json, cv2, os, pickle
MH='mh/makehuman/data/'
def lesobj(p):
    v,vt,f,g=[],[],[],None; grp=[]
    for l in open(p,encoding='utf8',errors='ignore'):
        s=l.split()
        if not s: continue
        if s[0]=='v': v.append([float(x) for x in s[1:4]])
        elif s[0]=='vt': vt.append([float(x) for x in s[1:3]])
        elif s[0]=='g': g=s[1] if len(s)>1 else None
        elif s[0]=='f': f.append([[int(y) if y else 0 for y in (x.split('/')+['0'])[:2]] for x in s[1:]]); grp.append(g)
    return np.array(v),np.array(vt),f,grp
V,VT,F,G=lesobj(MH+'3dobjs/base.obj')
def mal(p,k):
    for l in open(MH+'targets/'+p):
        s=l.split()
        if len(s)==4 and s[0]!='#': V[int(s[0])]+=k*np.array([float(x) for x in s[1:]])
# ca. 7 år: mest barn, litt småbarn
B=.3
for a,k in (('child',1-B),('baby',B)):
    mal(f'macrodetails/caucasian-male-{a}.target',k); mal(f'macrodetails/universal-male-{a}-averagemuscle-averageweight.target',k)
for t_,k in (('mouth-corner-puller',.55),('left-cheek-balloon',0),('mouth-elevation',.25)):
    q=f'expression/units/caucasian/{t_}.target'
    if k and os.path.exists(MH+'targets/'+q): mal(q,k); print('uttrykk',t_)
bv=V.copy()
sk=json.load(open(MH+'rigs/default.mhskel')); J={k:V[v].mean(0) for k,v in sk['joints'].items()}
hd=lambda b:J[b+'____head']
W0=json.load(open(MH+'rigs/default_weights.mhw'))['weights']
BEIN=['rot','bryst','hode','armV','underV','armH','underH','laarV','leggV','laarH','leggH']
def knut(b):
    s='V' if b.endswith('.L') else 'H'; n=b.split('.')[0]
    if n.startswith(('upperarm',)): return 'arm'+s
    if n.startswith(('lowerarm','wrist','metacarpal','finger')): return 'under'+s
    if n.startswith('upperleg'): return 'laar'+s
    if n.startswith(('lowerleg','foot','toe')): return 'legg'+s
    if n.startswith(('root','pelvis','spine05','spine04')): return 'rot'
    if n.startswith(('spine','clavicle','shoulder','breast')): return 'bryst'
    if n.startswith(('neck01',)): return 'bryst'
    return 'hode'
W=np.zeros((len(V),len(BEIN)))
for b,l in W0.items():
    k=BEIN.index(knut(b))
    for i,w in l: W[i,k]+=w
s=W.sum(1); W[s==0,0]=1; W/=W.sum(1,keepdims=True)
def kle(path):
    L=open(path,encoding='utf8',errors='ignore').read().splitlines(); sc=[1,1,1]; r=[]; slett=np.zeros(len(V),bool); mode=None; obj=None
    for l in L:
        s=l.split()
        if not s or s[0]=='#': continue
        if s[0] in('x_scale','y_scale','z_scale') and len(s)>3:
            a='xyz'.index(s[0][0]); sc[a]=abs(V[int(s[1])][a]-V[int(s[2])][a])/float(s[3])
        elif s[0]=='obj_file': obj=s[1]
        elif s[0]=='verts' or l.startswith('verts'): mode='v'
        elif s[0]=='delete_verts': mode='d'
        elif mode=='v' and s[0].lstrip('-').isdigit():
            if len(s)==1: r.append(([int(s[0])]*3,[1,0,0],[0,0,0]))
            else: r.append(([int(x) for x in s[:3]],[float(x) for x in s[3:6]],[float(x) for x in s[6:9]]))
        elif mode=='d':
            t=l.replace('-',' - ').split(); i=0
            while i<len(t):
                a=int(t[i])
                if i+2<len(t) and t[i+1]=='-': slett[a:int(t[i+2])+1]=1; i+=3
                else: slett[a]=1; i+=1

    ix=np.array([x[0] for x in r]); w=np.array([x[1] for x in r]); o=np.array([x[2] for x in r])*np.array(sc)
    p=(V[ix]*w[:,:,None]).sum(1)+o; ww=np.clip((W[ix]*np.clip(w,0,None)[:,:,None]).sum(1),0,None); ww/=ww.sum(1,keepdims=True)
    v,vt,f,g=lesobj(os.path.join(os.path.dirname(path),obj)); assert len(v)==len(p),(path,len(v),len(p))
    return p,ww,vt,f,slett
def tri(f): return [[q[0],q[i],q[i+1]] for q in f for i in range(1,len(q)-1)]
def netting(p,w,vt,f):
    d={}; P=[];U=[];WW=[];I=[]; src=[]
    # jevne normaler fra posisjoner
    T=np.array([[c[0]-1 for c in t] for t in tri(f)]); N=np.zeros_like(p); fn=np.cross(p[T[:,1]]-p[T[:,0]],p[T[:,2]]-p[T[:,0]])
    for k in range(3): np.add.at(N,T[:,k],fn)
    N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    for t in tri(f):
        for a,b in t:
            if (a,b) not in d: d[(a,b)]=len(P); P.append(p[a-1]); U.append(vt[b-1] if b else [0,0]); WW.append(w[a-1]); src.append(a-1)
            I.append(d[(a,b)])
    return dict(p=np.array(P),n=N[src],uv=np.array(U),w=np.array(WW),i=np.array(I),src=np.array(src))
deler={}; slett=np.zeros(len(V),bool)
A='mhs/'
for navn,pth in dict(klaer='clothes/male_casualsuit06/male_casualsuit06',sko='clothes/shoes05/shoes05',haar='hair/short04/short04',bryn='eyebrows/eyebrow009/eyebrow009',vipper='eyelashes/eyelashes02/eyelashes02',oye='eyes/low-poly/low-poly').items():
    p,w,vt,f,sl=kle(A+pth+'.mhclo'); 
    if navn in('klaer','sko'): slett|=sl
    deler[navn]=netting(p,w,vt,f)
# hud: bare hode, hals, armer (alt under klærne tas bort)
kf=[]
for q,g in zip(F,G):
    if g!='body': continue
    vi=[c[0]-1 for c in q]
    if all(slett[i] for i in vi): continue
    kf.append(q)
deler['hud']=netting(V,W,VT,kf)
print({k:(len(v['p']),len(v['i'])//3) for k,v in deler.items()}, 'slettet',slett.sum())
ledd={'rot':(J['root____head']),'bryst':hd('spine03'),'hode':hd('neck02'),'armV':hd('upperarm01.L'),'underV':hd('lowerarm01.L'),'armH':hd('upperarm01.R'),'underH':hd('lowerarm01.R'),'laarV':hd('upperleg01.L'),'leggV':hd('lowerleg01.L'),'laarH':hd('upperleg01.R'),'leggH':hd('lowerleg01.R')}
h=J['wrist.L____head']; ledd={k:np.array(v) for k,v in ledd.items()}
print('armretning',h-ledd['armV'])
# armene ned langs siden: vri overarm + underarm rundt z i skulderen
for s,sg in(('V',1),('H',-1)):
    d=(J['wrist.L____head'] if sg>0 else J['wrist.R____head'])-ledd['arm'+s]; a=np.arctan2(d[0]*sg,-d[1])-np.radians(9); a=-a*sg
    R=np.array([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1]]); o=ledd['arm'+s]
    for D in deler.values():
        k=(D['w'][:,BEIN.index('arm'+s)]+D['w'][:,BEIN.index('under'+s)])[:,None]
        D['p']=D['p']*(1-k)+((D['p']-o)@R.T+o)*k; D['n']=D['n']*(1-k)+(D['n']@R.T)*k; D['n']/=np.linalg.norm(D['n'],axis=1,keepdims=True)+1e-9
    ledd['under'+s]=(ledd['under'+s]-o)@R.T+o
    hp=J['wrist.%s____head'%('L' if sg>0 else 'R')]; hp=(hp-o)@R.T+o; q=hp-o; a=np.arctan2(q[2],-q[1])-np.radians(6); R2=np.array([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]])
    for D in deler.values():
        k=(D['w'][:,BEIN.index('arm'+s)]+D['w'][:,BEIN.index('under'+s)])[:,None]
        D['p']=D['p']*(1-k)+((D['p']-o)@R2.T+o)*k; D['n']=D['n']*(1-k)+(D['n']@R2.T)*k; D['n']/=np.linalg.norm(D['n'],axis=1,keepdims=True)+1e-9
    ledd['under'+s]=(ledd['under'+s]-o)@R2.T+o; u=ledd['under'+s]; hv=(hp-o)@R2.T+o; ak=(hv-u)/np.linalg.norm(hv-u); L=np.linalg.norm(hv-u)
    for D in deler.values(): # vri underarmen gradvis, så håndflaten vender inn mot låret
        t=np.clip(((D['p']-u)@ak)/L,0,1.0)*D['w'][:,BEIN.index('under'+s)]; th=sg*np.radians(78)*t; c,sn=np.cos(th)[:,None],np.sin(th)[:,None]
        for f,org in(('p',u),('n',np.zeros(3))): v=D[f]-org; D[f]=v*c+np.cross(ak,v)*sn+ak*(v@ak)[:,None]*(1-c)+org
lo=min(D['p'][:,1].min() for D in deler.values()); hi=max(D['p'][:,1].max() for D in deler.values()); K=1.27/(hi-lo); print('høyde',hi-lo)
for D in deler.values(): D['p']=(D['p']-[0,lo,0])*K
ledd={k:((v-[0,lo,0])*K).tolist() for k,v in ledd.items()}; print({k:np.round(v,3).tolist() for k,v in ledd.items()})
pickle.dump((deler,ledd,BEIN),open('menneske.pkl','wb'))
