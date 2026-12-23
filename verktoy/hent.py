import json,os,urllib.request,concurrent.futures as cf
H={'User-Agent':'byggespillkloss-bygg'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=90).read()
def lagre(u,p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'wb').write(get(u))
MOD='''Sofa_01 painted_wooden_chair_01 round_wooden_table_01 potted_plant_02 potted_plant_01 television_02 vintage_wooden_drawer_01 painted_wooden_bench planter_box_02 street_lamp_01 Lantern_01 wooden_lantern_01 life_jacket lifebuoy treasure_chest rubber_duck_toy island_tree_01 pine_tree_01 fir_tree_01 tree_small_02 jacaranda_tree quiver_tree_01 shrub_03 shrub_04 grass_medium_01 grass_bermuda_01 flower_gazania periwinkle_plant dandelion_01 namaqualand_boulder_05 namaqualand_boulder_02 rock_moss_set_01 vintage_day_bed throw_pillows_01 wooden_table_02 wooden_picnic_table food_apple_01 wooden_bowl_01'''.split()
TEX={'coast_sand_01':'dn','coast_sand_05':'dn','damp_beach_sand':'dn','leafy_grass':'dn','sparse_grass':'dn','grass_path_2':'dn','white_planks_clean':'dna','wood_plank_wall':'dna','weathered_plank_siding':'dn','wood_floor_deck':'dn','wood_planks':'dn','wood_table_001':'dn','grey_roof_tiles':'dn','grey_roof_tiles_02':'dn','roof_slates_02':'dn','red_slate_roof_tiles_01':'dn','red_brick_03':'dn','metal_plate':'dn','denim_fabric':'dn','plank_flooring_02':'dn','blue_painted_planks':'dn','aerial_beach_01':'dn','bark_brown_02':'dn','oak_wood_planks':'dn','fabric_pattern_07':'dn','rock_ground_02':'dn'}
def tex(n,k):
    f=json.loads(get('https://api.polyhaven.com/files/'+n))
    for a,b in (('d','Diffuse'),('n','nor_gl'),('a','AO')):
        if a in k and b in f: lagre(f[b]['1k']['jpg']['url'],f'tex/{n}_{a}.jpg')
def mod(n):
    f=json.loads(get('https://api.polyhaven.com/files/'+n)); g=f['gltf'][ '1k']['gltf']
    lagre(g['url'],f'mod/{n}/{n}.gltf')
    for p,q in g['include'].items(): lagre(q['url'],f'mod/{n}/{p}')
def hdri(n):
    f=json.loads(get('https://api.polyhaven.com/files/'+n)); lagre(f['hdri']['2k']['hdr']['url'],f'hdr/{n}.hdr')
with cf.ThreadPoolExecutor(8) as ex:
    fu={ex.submit(tex,n,k):n for n,k in TEX.items()}; fu.update({ex.submit(mod,n):n for n in MOD}); fu.update({ex.submit(hdri,n):n for n in ['kloofendal_48d_partly_cloudy_puresky','kloppenheim_06_puresky','qwantani_mid_morning_puresky','kloofendal_43d_clear_puresky']})
    for f in cf.as_completed(fu):
        if f.exception(): print(fu[f],repr(f.exception())[:200])
