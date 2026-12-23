import bpy, numpy as np, json, pickle, cv2, os, struct, shutil, glob
UT='/home/claude/byggespillkloss/foto'; shutil.rmtree(UT,ignore_errors=True); os.makedirs(UT)
bin_=bytearray(); man={}
def ut(navn,mat,p,n,uv,idx,**ekstra):
    global bin_
    p=np.asarray(p,np.float64); n=np.asarray(n,float); uv=np.asarray(uv,float) if uv is not None else None; idx=np.asarray(idx).reshape(-1)
    lo=p.min(0); s=np.maximum(p.max(0)-lo,1e-6); d={'mat':mat,'nv':len(p),'ni':len(idx),'lo':lo.round(5).tolist(),'s':s.round(5).tolist()}
    def legg(k,a):
        global bin_
        while len(bin_)%4: bin_+=b'\0'
        d[k]=len(bin_); bin_+=a.tobytes()
    legg('p',np.round((p-lo)/s*65535).astype(np.uint16)); legg('n',np.round(np.clip(n,-1,1)*127).astype(np.int8))
    if uv is not None: ul=uv.min(0); us=np.maximum(uv.max(0)-ul,1e-6); d['ul']=ul.round(5).tolist(); d['us']=us.round(5).tolist(); legg('u',np.round((uv-ul)/us*65535).astype(np.uint16))
    legg('i',idx.astype(np.uint16) if len(p)<65536 else idx.astype(np.uint32)); assert len(p)<65536
    for k,a in ekstra.items(): legg(k,a)
    man.setdefault(navn,[]).append(d)
def jpg(im,navn,st,q=84):
    im=cv2.resize(im,(st,st) if isinstance(st,int) else st,interpolation=cv2.INTER_AREA); cv2.imwrite(f'{UT}/{navn}.jpg',im,[cv2.IMWRITE_JPEG_QUALITY,q,cv2.IMWRITE_JPEG_PROGRESSIVE,1])
def png(im,navn,st):
    """farge og maske som to jpg-er. Fargen fylles ut rundt bladene, så kantene aldri blir mørke på avstand"""
    st=(st,st) if isinstance(st,int) else st; f=im.astype(np.float32); al=f[:,:,3:]/255; al=np.where(al>.5,al,0); pm=cv2.resize(f[:,:,:3]*al,st,interpolation=cv2.INTER_AREA); a=cv2.resize(al,st,interpolation=cv2.INTER_AREA).reshape(st[1],st[0],1); ut_=pm/np.maximum(a,1e-4); fylt=np.clip(a*4,0,1)
    res=ut_*fylt; vekt=fylt.copy()
    for sg in(1,2,4,8,16,32,64):
        n=cv2.GaussianBlur(pm,(0,0),sg)/np.maximum(cv2.GaussianBlur(a,(0,0),sg).reshape(a.shape),1e-5); ok=np.clip(cv2.GaussianBlur(a,(0,0),sg).reshape(a.shape)*60,0,1)*(1-vekt); res+=n*ok; vekt+=ok
    res+=(1-vekt)*(pm.reshape(-1,3).sum(0)/a.sum()); jpg(res.clip(0,255).astype(np.uint8),navn,st,84); a2=cv2.resize(im[:,:,3],st,interpolation=cv2.INTER_AREA); cv2.imwrite(f'{UT}/{navn[:-2]}_a.jpg',a2,[cv2.IMWRITE_JPEG_QUALITY,80])
# ---------- Poly Haven-modeller ----------
def ph(navn,kilde,maks,mats,B=None,H=None,D=None,vri=0,velg=None,sentrum=True,tst=512,flytt=(0,0,0),st=None):
    """mats: materialnavn -> (vårt navn, alfa?)"""
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'mod/{kilde}/{kilde}.gltf')
    obs=[o for o in bpy.data.objects if o.type=='MESH' and (velg is None or velg(o.name))]; tot=0; R=[]
    for o in obs: o.data.calc_loop_triangles(); tot+=len(o.data.loop_triangles)
    for o in obs:
        r=min(1,maks/tot)
        if r<.98:
            w=o.modifiers.new('w','WELD'); w.merge_threshold=1e-5; m=o.modifiers.new('d','DECIMATE'); m.ratio=r
    dg=bpy.context.evaluated_depsgraph_get(); D_={}
    for o in obs:
        e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); M=np.array(o.matrix_world); NM=np.linalg.inv(M[:3,:3]).T
        co=np.array([v.co[:] for v in me.vertices])@M[:3,:3].T+M[:3,3]; uvl=me.uv_layers.active.data; cn=np.array([c.vector[:] for c in me.corner_normals])@NM.T
        for t in me.loop_triangles:
            mn=o.material_slots[t.material_index].material.name if o.material_slots else ''
            if mn not in mats or mats[mn] is None: continue
            q=D_.setdefault(mn,{'m':{},'p':[],'n':[],'u':[],'i':[]})
            for l,v in zip(t.loops,t.vertices):
                u=uvl[l].uv; n=cn[l]; k=(v,o.name,round(u[0],4),round(u[1],4),round(n[0],1),round(n[1],1),round(n[2],1))
                if k not in q['m']: q['m'][k]=len(q['p']); q['p'].append(co[v]); q['n'].append(n); q['u'].append((u[0],u[1]))
                q['i'].append(q['m'][k])
    for q in D_.values():
        for k in 'pn': a=np.array(q[k]); q[k]=np.stack([a[:,0],a[:,2],-a[:,1]],1) # z opp -> y opp
        q['n']/=np.linalg.norm(q['n'],axis=1,keepdims=True)+1e-9
        c,s=np.cos(vri),np.sin(vri); RR=np.array([[c,0,s],[0,1,0],[-s,0,c]]); q['p']=q['p']@RR.T; q['n']=q['n']@RR.T
    allp=np.concatenate([q['p'] for q in D_.values()]); lo,hi=allp.min(0),allp.max(0); d=hi-lo
    if st: sc=np.array(st,float)
    else:
        c=[x/y for x,y in((B,d[0]),(H,d[1]),(D,d[2])) if x]; sc=np.ones(3)*(min(c) if c else 1)
    mid=(lo+hi)/2; mid[1]=lo[1]
    for mn,q in D_.items():
        if sentrum: q['p']=q['p']-mid
        q['p']=q['p']*sc+np.array(flytt); q['n']=q['n']/sc; q['n']/=np.linalg.norm(q['n'],axis=1,keepdims=True)+1e-9
        vn,alfa=mats[mn]; uv=np.array(q['u']); uv[:,1]=uv[:,1]
        ut(navn,vn,q['p'],q['n'],uv,q['i']); teks(kilde,mn,vn,alfa,tst)
    print(navn,sum(len(q['i'])//3 for q in D_.values()),(d*sc).round(2))
gjort=set()
def teks(kilde,mn,vn,alfa,st):
    if vn in gjort or vn in('messing','glass','lysglass'): return
    gjort.add(vn); g=json.load(open(f'mod/{kilde}/{kilde}.gltf')); m=[x for x in g['materials'] if x['name']==mn][0]; bi=lambda t:f"mod/{kilde}/"+g['images'][g['textures'][t['index']]['source']]['uri']
    d=cv2.imread(bi(m['pbrMetallicRoughness']['baseColorTexture']))
    if vn=='gress': d=np.clip(d.astype(np.float32)*np.array([1.5,2.1,2.0])+[6,22,14],0,255).astype(np.uint8)
    if alfa:
        p=f'mod/{kilde}/alfa.png'
        if not os.path.exists(p):
            import urllib.request as U; H={'User-Agent':'byggespillkloss-bygg'}; f=json.loads(U.urlopen(U.Request('https://api.polyhaven.com/files/'+kilde,headers=H)).read()); a=f.get('Alpha') or f.get('opacity') or f.get('leaves_alpha'); u=a['1k'].get('png') or a['1k']['jpg']; open(p,'wb').write(U.urlopen(U.Request(u['url'],headers=H)).read())
        a=cv2.imread(p,0); png(np.dstack([d,cv2.resize(a,d.shape[1::-1])]),vn+'_d',st)
    else: jpg(d,vn+'_d',st)
    if 'normalTexture' in m and not alfa: jpg(cv2.imread(bi(m['normalTexture'])),vn+'_n',st,80)
E1=lambda k,n=None:{k:(n or k,False)}
ph('sofa','Sofa_01',4200,E1('Sofa_01','sofa'),B=1.86)
ph('stol','painted_wooden_chair_01',800,E1('painted_wooden_chair_01','stol'),H=1.0)
ph('bord','round_wooden_table_01',2600,E1('round_wooden_table_01','bord'),st=(1.22,.76,.66))
ph('bolle','wooden_bowl_01',700,E1('wooden_bowl_01','bolle'),B=.36); ph('eple','food_apple_01',350,E1('food_apple_01','eple'),B=.1,tst=256)
ph('plante','potted_plant_02',4200,{'potted_plant_02_pot':('krukke',False),'potted_plant_02_leaves':('krukkeblad',True)},B=.86)
ph('tv','television_02',1500,E1('television_02','tv'),B=.78); ph('skjenk','vintage_wooden_drawer_01',2600,E1('vintage_wooden_drawer_01','skjenk'),st=(1.0,.52,.62))
ph('kasse','planter_box_02',1500,E1('planter_box_02','kasse'),st=(.72,.95,1.0)); ph('blomst','periwinkle_plant',5200,{'periwinkle_plant':('blomst',True)},velg=lambda n:any(k in n for k in('03_LOD','04_LOD','05_LOD')) and 'LOD0' in n)
ph('lykt','street_lamp_01',3600,{'street_lamp_01':('lykt',False),'street_lamp_01_bulb':('lysglass',False),'street_lamp_01_glass':('glass',False)},H=2.35)
ph('seng','vintage_day_bed',2800,E1('vintage_day_bed','seng'),B=1.94)
ph('puter','throw_pillows_01',900,E1('throw_pillows_01','pute'),velg=lambda n:'01_pillow01' in n)
ph('and_bad','rubber_duck_toy',900,E1('rubber_duck_toy','badeand'),H=.17,tst=256)
ph('boye','lifebuoy',1500,E1('lifebuoy','boye'),H=.56); ph('vest','life_jacket',2600,E1('life_jacket','vest'),sentrum=True)
ph('kiste','treasure_chest',3200,E1('treasure_chest','kiste'),st=(1,1.02,1.15),velg=lambda n:'lid' not in n and 'lock' not in n)
ph('lokk','treasure_chest',2000,E1('treasure_chest','kiste'),sentrum=False,st=(1,1.02,1.15),velg=lambda n:'lid' in n or 'lock' in n)
ph('lanterne','wooden_lantern_01',1600,{'wooden_lantern_01':('lanterne',False),'wooden_lantern_01_glass':('glass',False)},H=.36,tst=256)
ph('stein0','namaqualand_boulder_05',900,E1('namaqualand_boulder_05','stein'),B=1.15)
ph('stein1','namaqualand_boulder_02',1100,E1('boulder_02','stein1'),B=1.5)
ph('busk','shrub_03',2400,{'shrub_03':('busk',True)},H=.55)
def gress(navn,delnavn,maks,h):
    ph(navn,'grass_medium_01',maks,{'grass_medium_01':('gress',True)},velg=lambda n:delnavn in n and 'LOD' in n and ('LOD1' in n or 'LOD0' in n),H=h)
gress('gress0','large_a',170,.3); gress('gress1','mid_a',150,.36)
# ---------- Trær ----------
for t in json.load(open('tre/traer.json')):
    n=t['navn']; a=n[:-1]; b=t['gren']; k={'bjork':.095,'eik':.075,'furu':.125}[a]
    p=np.array(b['p']).reshape(-1,3)*k; uv=np.array(b['uv']).reshape(-1,2); ut(n,'bark_'+a,p,np.array(b['n']).reshape(-1,3),uv,b['i'])
    b=t['blad']; p=np.array(b['p']).reshape(-1,3)*k; c=np.array([0,np.percentile(p[:,1],35),0]); nn=(p-c); nn/=np.linalg.norm(nn,axis=1,keepdims=True); nn=nn*.75+np.array(b['n']).reshape(-1,3)*.25+[0,.25,0]; nn/=np.linalg.norm(nn,axis=1,keepdims=True)
    ut(n,'blad_'+a,p,nn,np.array(b['uv']).reshape(-1,2),b['i']); print(n,p.max(0).round(1),'uvmaks',uv.max(0) )
def hsv(im,h,s,v):
    x=cv2.cvtColor(im[:,:,:3],cv2.COLOR_BGR2HSV).astype(float); x[:,:,0]=(x[:,:,0]+h)%180; x[:,:,1]=np.clip(x[:,:,1]*s,0,255); x[:,:,2]=np.clip(x[:,:,2]*v,0,255); r=cv2.cvtColor(x.astype(np.uint8),cv2.COLOR_HSV2BGR); return np.dstack([r,im[:,:,3]]) if im.shape[2]==4 else r
b=cv2.imread('blad_aspen.png',-1); png(hsv(b,20,.78,.78),'blad_bjork_d',512); b=cv2.imread('blad_oak.png',-1); png(hsv(b,-3,.9,.95),'blad_eik_d',512); b=cv2.imread('blad_pine.png',-1); png(hsv(b,-2,.9,1.05),'blad_furu_d',512)
A='acg/{}_1K-JPG_{}.jpg'
for a,k in(('eik','Bark001'),('furu','Bark014')): jpg(cv2.imread(A.format(k,'Color')),'bark_'+a+'_d',512); jpg(cv2.imread(A.format(k,'NormalGL')),'bark_'+a+'_n',512,75)
r=np.random.RandomState(4); im=np.full((512,256,3),(206,216,220),np.uint8).astype(float); im+=cv2.resize(r.normal(0,9,(256,16,3)),(256,512),interpolation=cv2.INTER_CUBIC)
for i in range(150):
    x,y,w=r.randint(256),r.randint(512),int(abs(r.normal(0,16))+5); hh=r.randint(1,3 if i%9 else 9)
    for o in(-256,0,256): cv2.ellipse(im,(x+o,y),(w,hh),0,0,360,(52,56,60),-1,cv2.LINE_AA)
jpg(cv2.GaussianBlur(im,(0,0),.8).clip(0,255).astype(np.uint8),'bark_bjork_d',(256,512))
# ---------- Grunn og byggematerialer (nøytrale, farges i spillet) ----------
def noytral(im,sat,mal,kontrast=1.):
    x=im.astype(np.float32)/255; l=x.mean(2,keepdims=True); x=l+(x-l)*sat; m=x.reshape(-1,3).mean(0); x=(x/m-1)*kontrast+1; return np.clip(x*mal*255,0,255).astype(np.uint8)
C=lambda k:cv2.imread(A.format(k,'Color')); N=lambda k:cv2.imread(A.format(k,'NormalGL')); T=lambda k,s='d':cv2.imread(f'tex/{k}_{s}.jpg')
jpg(C('Ground080'),'sand_d',1024,82); jpg(N('Ground080'),'sand_n',512); jpg(hsv(C('Grass004'),3,.95,1.15),'plen_d',1024,82); jpg(N('Grass004'),'plen_n',512,75); jpg(C('Ground003'),'bunn_d',512)
rn=lambda im:np.rot90(im).copy()
def rotn(n): # drei normalkart 90 grader mot klokka: (x,y)->(-y,x)
    m=np.rot90(n).copy(); o=m.copy(); o[:,:,2]=255-m[:,:,1]; o[:,:,1]=m[:,:,2]; return o
jpg(noytral(rn(T('white_planks_clean')),.25,.86,1.5),'panel_d',1024); jpg(rotn(T('white_planks_clean','n')),'panel_n',1024,80)
jpg(noytral(C('Planks021'),.55,.74),'gulv_d',1024); jpg(N('Planks021'),'gulv_n',512); jpg(noytral(C('Wood049'),.5,.74,1.1),'tre_d',512); jpg(N('Wood049'),'tre_n',512)
jpg(T('grey_roof_tiles_02'),'tak_d',1024); jpg(T('grey_roof_tiles_02','n'),'tak_n',512); jpg(T('red_brick_03'),'murstein_d',512); jpg(T('red_brick_03','n'),'murstein_n',512)
f=T('denim_fabric','n')[100:500,100:360]; f=cv2.resize(f,(512,512)); jpg(f,'stoff_n',256)
# vannkrusninger: sum av bølger som går i hop i kantene
r=np.random.RandomState(1); n=512; f=np.fft.fftfreq(n)*n; fx,fy=np.meshgrid(f,f); k=np.sqrt(fx**2+fy**2); sp=np.where((k>1.5)&(k<40),k**-2.35,0)*(.35+.65*np.abs(fx*.86+fy*.5)/(k+1e-6)); h=np.real(np.fft.ifft2(sp*np.exp(2j*np.pi*r.rand(n,n))*n*n)); h/=h.std(); gx=(np.roll(h,-1,1)-np.roll(h,1,1)); gy=(np.roll(h,-1,0)-np.roll(h,1,0)); s=.55/np.sqrt((gx**2).mean()); nn=np.dstack([-gx*s*.6,-gy*s*.6,np.ones_like(h)]); nn/=np.linalg.norm(nn,axis=2,keepdims=True); jpg(((nn[:,:,::-1]*.5+.5)*255).astype(np.uint8),'boelge_n',512,88)
# hårstrå-kart for pels
r=np.random.RandomState(2); im=np.zeros((256,256),np.float32)
for i in range(5200):
    y,x=r.randint(256,size=2); v=.25+.75*r.rand()
    if im[y,x]<v: im[y,x]=v
b=np.pad(im,8,mode='wrap'); b=cv2.GaussianBlur(cv2.dilate(b,np.ones((2,2))),(0,0),.55)[8:-8,8:-8]; cv2.imwrite(f'{UT}/pels.png',(np.clip(b*1.35,0,1)*255).astype(np.uint8))
# palmeblad
S_=1024; im=np.zeros((S_,256,4),np.uint8); im[:,:,:3]=(48,92,70)
for i in range(74):
    y=S_-40-i*12.6; L=118*np.sin(np.pi*min(1,(i+9)/80))**.55
    for q in(-1,1):
        a=.45+.35*i/74; e=(128+q*L*np.cos(a),y-L*np.sin(a)*.9); w=6.4; nx,ny=np.sin(a)*w*.5,np.cos(a)*w*.5*q; g=r.uniform(.8,1.25); pts=np.array([[128,y],[128+q*L*.4*np.cos(a)+nx,y-L*.4*np.sin(a)*.9+ny+4],e,[128+q*L*.4*np.cos(a)-nx,y-L*.4*np.sin(a)*.9-ny-4]],np.float32); cv2.fillPoly(im,[np.int32(pts*16)],(int(44*g),int(118*g),int(86*g),255),cv2.LINE_AA,4)
cv2.line(im,(128,S_),(128,60),(92,168,160,255),7,cv2.LINE_AA); png(im,'palmeblad_d',(256,1024)); jpg(T('bark_brown_02'),'bark_palme_d',256)
# ---------- Gutten ----------
D,ledd,BEIN=pickle.load(open('menneske.pkl','rb')); mh='mhs/'
hud=cv2.imread(mh+'skins/young_caucasian_female/young_lightskinned_female_diffuse.png'); hu,wu=hud.shape[:2]
maske=np.zeros((hu,wu),np.uint8); h=D['hud']; uv=h['uv']; 
for t in h['i'].reshape(-1,3): cv2.fillPoly(maske,[np.int32(np.stack([uv[t][:,0]*wu,(1-uv[t][:,1])*hu],1))],255)
maske=cv2.dilate(maske,np.ones((15,15))); hud=hud.copy(); hud[maske==0]=(150,175,215); x=hud.astype(np.float32); x[:,:,2]*=1.0; jpg(x.clip(0,255).astype(np.uint8),'g_hud_d',1024,88)
kd=mh+'clothes/male_casualsuit06/male_casualsuit06_'; d=cv2.imread(kd+'diffuse.png').astype(np.float32); h_=int(d.shape[0]*.415); sk_=d[:h_]; sk_[np.abs(sk_-207).max(2)>7]=207; d[:h_]=sk_*np.array([1.02,1.08,1.12]); ao=cv2.imread(kd+'ao.png',0); ao=cv2.resize(ao,d.shape[1::-1]).astype(np.float32)/255; jpg((d*(.35+.65*ao[:,:,None])).clip(0,255).astype(np.uint8),'g_klaer_d',1024); jpg(cv2.imread(kd+'normal.png'),'g_klaer_n',512)
jpg(cv2.imread(mh+'clothes/shoes05/shoes05_diffuse.png'),'g_sko_d',512)
def hrgb(p): i=cv2.imread(p,-1); return i if i.shape[2]==4 else np.dstack([i,np.full(i.shape[:2],255,np.uint8)])
i=hrgb(mh+'hair/short04/short04_diffuse.png'); l=i[:,:,:3].astype(np.float32).mean(2); l=l/np.maximum(np.percentile(l[i[:,:,3]>128],97),1); im=np.dstack([np.clip(np.power(l,.85)[:,:,None]*np.array([[[88,130,176]]])+np.array([8,16,28]),0,255).astype(np.uint8),i[:,:,3]]); png(im,'g_haar_d',512)
for n_,p in(('bryn','eyebrows/eyebrow009/eyebrow009.png'),('vipper','eyelashes/eyelashes02/eyelashes02.png')):
    i=hrgb(mh+p); i=i.copy(); i[:,:,:3]=(40,66,96) if n_=='bryn' else (24,32,44); png(i,'g_'+n_+'_d',256)
i=cv2.imread(mh+'eyes/materials/blue_eye.png'); jpg(i,'g_oye_d',256,90)
for n_,d in D.items():
    w=d['w']; o=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,o,1); ww/=ww.sum(1,keepdims=True); ut('gutt','g_'+n_,d['p'],d['n'],d['uv'],d['i'],si=o.astype(np.uint8),sw=np.round(ww*255).astype(np.uint8))
# vesten legges utenpå skjorta: dybden på brystet måles, og hvert punkt flyttes ut dit
def lesmod(navn):
    d=man[navn][0]; p=np.frombuffer(bytes(bin_[d['p']:d['p']+d['nv']*6]),np.uint16).reshape(-1,3)/65535*d['s']+d['lo']; u=np.frombuffer(bytes(bin_[d['u']:d['u']+d['nv']*4]),np.uint16).reshape(-1,2)/65535*d['us']+d['ul']; return p,u,np.frombuffer(bytes(bin_[d['i']:d['i']+d['ni']*2]),np.uint16)
p,u,i=lesmod('vest'); k=D['klaer']['p']; bz=np.array(ledd['bryst']); q=(p-[p[:,0].mean(),p[:,1].min(),p[:,2].min()])*[.385,.315,.42]; q[:,1]+=bz[1]-.10
fr=k[(D['klaer']['n'][:,2]>-.1)&(k[:,1]>.6)]
from scipy.spatial import cKDTree
tr=cKDTree(fr[:,:2]); dd,ii=tr.query(q[:,:2],k=6); w=1/(dd+.004); zf=(fr[ii][:,:,2]*w).sum(1)/w.sum(1); zf=np.maximum(zf,fr[ii][:,:,2].max(1)-.006); q[:,2]+=zf+.006
T_=i.reshape(-1,3); n=np.zeros_like(q); fn=np.cross(q[T_[:,1]]-q[T_[:,0]],q[T_[:,2]]-q[T_[:,0]]); [np.add.at(n,T_[:,a],fn) for a in range(3)]
# sammenfallende punkter (skjøter i teksturen) får samme normal
key={}; r=np.round(q,4); g=[key.setdefault(tuple(x),len(key)) for x in r]; m=np.zeros((len(key),3)); np.add.at(m,g,n); n=m[g]; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
del man['vest']; ut('vest','vest',q-bz,n,u,i)
man['_ledd']=[[k,ledd[k]] for k in BEIN]
# ---------- Dyr ----------
for n_,d in pickle.load(open('dyr.pkl','rb')).items():
    lin=np.where(d['c']<=.04045,d['c']/12.92,((d['c']+.055)/1.055)**2.4); ut('d_'+n_,'pels',d['p'],d['n'],None,d['i'],c=np.round(lin**.5*255).astype(np.uint8),l=np.round(np.clip(d['l']/3,0,1)*255).astype(np.uint8),b=np.round(np.clip(d['b'],-1,1)*127).astype(np.int8))
# ---------- Himmel ----------
h=cv2.imread('hdr/kloofendal_48d_partly_cloudy_puresky.hdr',-1); L=h.mean(2); y,x=np.unravel_index(np.argmax(cv2.GaussianBlur(L,(0,0),3)),L.shape); H_,W_=L.shape; print('sol: høyde',90-(y+.5)/H_*180,'asimut-u',(x+.5)/W_, 'snitt',np.median(h.reshape(-1,3),0),h[:H_//2].mean((0,1)))
o=h[:int(H_*.5)]; e=2.3; m=1-np.exp(-o*e*1.0); m=np.power(np.clip(m,0,1),1/2.2); jpg((m*255).astype(np.uint8),'himmel',(2048,512),88)
s=np.minimum(h,6.0); g=h.copy(); s[H_//2:]=h[H_//2-14:H_//2-2].mean((0,1))*np.array([.42,.40,.30]); s=cv2.resize(s,(256,128),interpolation=cv2.INTER_AREA)[:,:,::-1]
mx=s.max(2); ex=np.ceil(np.log2(np.maximum(mx,1e-9))); q=np.zeros((128,256,4),np.uint8); q[:,:,:3]=np.clip(s/np.power(2.,ex)[:,:,None]*255,0,255); q[:,:,3]=ex+128
man['_lys']={'p':0}
while len(bin_)%4: bin_+=b'\0'
man['_lys']={'p':len(bin_),'b':256,'h':128,'sol':[float(90-(y+.5)/H_*180),float((x+.5)/W_)]}; bin_+=q.tobytes()
open(UT+'/modeller.bin','wb').write(bin_); json.dump(man,open(UT+'/modeller.json','w'),separators=(',',':'))
print('bin',len(bin_)//1024,'KB'); os.system(f'du -sh {UT}; ls -S -l {UT} | head -14 | cut -c24-')
