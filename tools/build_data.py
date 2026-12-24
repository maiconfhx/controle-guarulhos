"""Gera ../data.js: geometria (OpenStreetMap), fixos e voos (painel publico do GRU)."""
import json, math, re, collections, os
H=os.path.dirname(os.path.abspath(__file__))
L=lambda f:json.load(open(os.path.join(H,f),encoding='utf8'))
els=L('osm-sbgr.json')['elements']; fl=L('voos-gru-2026-12-23.json')
LAT0,LON0=-23.4319,-46.4694; KY=110760.0; KX=111320*math.cos(math.radians(LAT0))
xy=lambda la,lo:(round((lo-LON0)*KX,1),round((la-LAT0)*KY,1))
g2=lambda g:[xy(p['lat'],p['lon']) for p in g]
R=lambda e:e.get('tags',{}).get('ref','')
A=lambda e:e.get('tags',{}).get('aeroway')
nid={};nodes=[]
def node(i,p):
    if i not in nid: nid[i]=len(nodes); nodes.append(p)
    return nid[i]
refs=[''];edges=[];seen=set()
def ref(r):
    if r not in refs: refs.append(r)
    return refs.index(r)
for e in els:
    if e['type']=='way' and A(e) in('taxiway','taxilane'):
        r=R(e) if A(e)=='taxiway' else ''
        ns=[node(i,p) for i,p in zip(e['nodes'],g2(e['geometry']))]
        for a,b in zip(ns,ns[1:]):
            k=(min(a,b),max(a,b))
            if a!=b and k not in seen: seen.add(k); edges.append([a,b,ref(r)])
# junta pontas soltas muito proximas
adj=collections.defaultdict(set)
for a,b,_ in edges: adj[a].add(b);adj[b].add(a)
ends=[n for n in adj if len(adj[n])==1]
for n in ends:
    x,y=nodes[n]; best=None
    for m in range(len(nodes)):
        if m==n or m in adj[n]: continue
        d=math.dist(nodes[m],(x,y))
        if d<6 and (best is None or d<best[0]): best=(d,m)
    if best: edges.append([n,best[1],0]); adj[n].add(best[1]); adj[best[1]].add(n)
# maior componente
comp={}
for s in adj:
    if s in comp: continue
    st=[s];comp[s]=s
    while st:
        u=st.pop()
        for v in adj[u]:
            if v not in comp: comp[v]=s;st.append(v)
main=collections.Counter(comp.values()).most_common(1)[0][0]
print('componentes',collections.Counter(comp.values()).most_common(5))
stands={}
for e in els:
    if e['type']=='node' and A(e)=='parking_position' and re.fullmatch(r'\d{3}[LRA]?',R(e)):
        p=xy(e['lat'],e['lon'])
        if e['id'] in nid: n=nid[e['id']];d=0
        else: d,n=min((math.dist(nodes[m],p),m) for m in adj if comp[m]==main)
        if comp.get(n)!=main or d>25: print('estacionamento fora',R(e),round(d)); continue
        m=next(iter(adj[n])); q=nodes[m]; x,y=nodes[n]
        if len(adj[n])>1: print('nao-ponta',R(e)); continue
        stands[R(e)]=[R(e),n,round(math.degrees(math.atan2(x-q[0],y-q[1]))%360)]
RW={'10L':((-23.4340552,-46.4825266),(-23.4250444,-46.4492038)),'10R':((-23.4387983,-46.4870273),(-23.4311696,-46.4588595))}
rw={k:[xy(*a),xy(*b)] for k,(a,b) in RW.items()}
for k,(a,b) in rw.items():
    Ln=math.dist(a,b);ux,uy=(b[0]-a[0])/Ln,(b[1]-a[1])/Ln;print(k,'len',round(Ln),'rumo',round(math.degrees(math.atan2(ux,uy)),1))
    o=[]
    for n in adj:
        if comp[n]!=main: continue
        x,y=nodes[n][0]-a[0],nodes[n][1]-a[1];s=x*ux+y*uy;t=-x*uy+y*ux
        if abs(t)<4 and -120<s<Ln+120:
            side=[]
            for m in adj[n]:
                X,Y=nodes[m][0]-a[0],nodes[m][1]-a[1];side.append((round(X*ux+Y*uy-s),round(-X*uy+Y*ux-t),refs[next(q[2] for q in edges if {q[0],q[1]}=={n,m})]))
            o.append((round(s),n,side))
    for q in sorted(o): print('  ',q)
poly=lambda e:g2(e['geometry'])
apr=[];bld=[]
for e in els:
    k=A(e)
    if k in('apron','terminal','hangar') and e['type']=='way': (apr if k=='apron' else bld).append(poly(e))
    if e['type']=='relation' and k in('apron','terminal'):
        for m in e['members']:
            if m.get('role')=='outer' and m.get('geometry'): (apr if k=='apron' else bld).append(poly(m))
aero=[g2(m['geometry']) for e in els if e['type']=='relation' and A(e)=='aerodrome' for m in e['members'] if m.get('geometry') and m.get('role')=='outer']
def rings(ws):
    ws=[list(w) for w in ws];out=[]
    while ws:
        r=ws.pop()
        while r[0]!=r[-1]:
            for i,w in enumerate(ws):
                if w[0]==r[-1]: r+=w[1:];break
                if w[-1]==r[-1]: r+=w[::-1][1:];break
            else: break
            ws.pop(i)
        out.append(r)
    return out
aero=rings(aero)
jb=[g2(e['geometry']) for e in els if A(e)=='jet_bridge']
holds=[xy(e['lat'],e['lon']) for e in els if A(e)=='holding_position']
# ---- fixos: posicao aproximada, deduzida de rumo/distancia publicados e grade lat/lon
def geo(lon0,x0,lon1,x1,lat0,y0,lat1,y1):
    return lambda x,y:(lat0+(y-y0)*(lat1-lat0)/(y1-y0), lon0+(x-x0)*(lon1-lon0)/(x1-x0))
F={}
def put(g,**k):
    for n,(x,y) in k.items():
        if n not in F: F[n]=xy(*g(x,y))
put(geo(-47,740,-46.5,1007,-23,302,-23.5,591),GR076=(758,287),GR077=(803,246),GR252=(824,227),GR272=(883,195),GR273=(938,179),GR274=(996,176),GR276=(1053,185),GR277=(1111,211),SANPA=(980,423),GR253=(1037,458),GR254=(1110,459),UTKUG=(1145,477),MOLLE=(651,386),GR249=(697,344))
put(geo(-46.5,458,-46,724.5,-22.5,234,-23,522),VUNOX=(610,129),GR259=(592,259),GR262=(572,396),GR282=(642,605),GR281=(686,625),GR279=(716,670),GR278=(732,720),POLYP=(774,708),NIBVO=(961,652),EDMUS=(1052,630))
put(geo(-46.5,822,-46,1035,-23,295,-23.5,526),GR284=(905,497),GR286=(835,452),GR283=(783,417),GR287=(740,402),GR288=(695,411),GR289=(659,442),LOMEN=(734,492))
put(geo(-47,523,-46,1056,-22.5,218,-23,506),AMVUL=(862,736),GR222=(887,720),GR217=(1034,628),GR321=(1053,577),GR223=(896,447),GR224=(620,314),ORONU=(559,285),GERKA=(481,247),GERTU=(222,178),VUMEV=(1068,440))
put(geo(-46.5,228,-46,477,-23,57,-23.5,327),GR027=(354,290),EKOPO=(510,319),UREMI=(719,264),NIBRU=(741,363),GR209=(343,354))
put(geo(-46,937,-45.5,1151,-23,338,-23.5,570),EVNEB=(692,552),GR237=(694,587),GR242=(776,607),GR232=(922,573),ISOXO=(939,538),ORIMU=(941,461))
put(geo(-47,1062,-46.5,1276,-23,155,-23.5,387),ISNAP=(1243,367),VUNVU=(1252,440),CGO=(1209,445),ZORZA=(1150,483),GR219=(995,437),UGTIX=(964,285),LESSA=(793,237),SOVSI=(860,668),ASETA=(593,287))
put(geo(-47,565,-46.5,752,-23,93,-23.5,295),GR212=(745,338),GR214=(526,299),GR216=(465,257))
put(geo(-46.6667,160,-46.5,338,-23.3333,215,-23.5,410),ISIMU=(512,437))
NM=1852
def rel(n,b,d,m): # rumo magnetico, dist NM
    t=math.radians(m-22);F[n]=(round(F[b][0]+math.sin(t)*d*NM,1),round(F[b][1]+math.cos(t)*d*NM,1))
rel('NUXEL','VUMEV',37.1,36);rel('ISMOB','ORONU',51.7,5);rel('MADNI','ZORZA',55.1,214);rel('GR202','LOMEN',2.6,146)
put(geo(-47,324,-46,821,-23,309,-23.5,309+270),GR323=(0,0)); del F['GR323']
# XOLUS 1A (28L/R): encadeada por rumo/distancia
rel('XOLUS','ZORZA',0,0)
g=geo(-47,451,-46.5,451+148,-23,417,-23.5,417+161)
for n,p in dict(GR323=(545,541),GR081=(502,498),GR082=(486,481),GR083=(464,444),GR084=(439,402),GR086=(436,375),XOLUS=(430,332)).items(): F[n]=xy(*g(*p))
def onfinal(n,r,end,d):
    a,b=rw[r]; t,o=(a,b) if end==0 else (b,a); l=math.dist(a,b)
    F[n]=(round(t[0]+(t[0]-o[0])/l*d*NM,1),round(t[1]+(t[1]-o[1])/l*d*NM,1))
onfinal('OPSER','10R',0,5.0);onfinal('LUTPO','10R',0,8.0);onfinal('FI10L','10L',0,5.5);onfinal('VUTBU','10L',0,11.9)
onfinal('VUSNI','10R',1,5.0);onfinal('ETIKO','10R',1,10.0);onfinal('PUGTA','10L',1,5.0);onfinal('EDPAM','10L',1,10.1)
def chk(a,b,d,m):
    dx,dy=F[b][0]-F[a][0],F[b][1]-F[a][1];print('chk',a,b,'dist %.1f/%.1f rumo %.0f/%d'%(math.hypot(dx,dy)/NM,d,(math.degrees(math.atan2(dx,dy))+22)%360,m))
for c in [('POLYP','GR284',23,276),('GR284','GR286',10.7,325),('GR289','LOMEN',11.6,145),('SANPA','GR283',4,235),('GR283','LOMEN',11.6,235),('GR277','SANPA',25.8,234),('GR262','SANPA',29.4,232),('GR202','LUTPO',2.6,146),('GR217','GR321',5.5,42),('GR223','GR224',31.7,318),('AMVUL','GR027',6.9,131),('GR027','EKOPO',17.5,123),('GR027','GR209',7.3,213),('GR209','GR212',14.1,280),('GR212','CGO',7.6,283),('CGO','ZORZA',9.1,260),('ISNAP','GR237',4.6,195),('GR237','GR242',10.9,127),('GR242','GR232',19.2,99),('UTKUG','ETIKO',5.5,227),('GR323','GR081',11.3,338),('ZORZA','GR214',20.8,326),('GR214','GR216',11,326),('GR216','LESSA',24.2,326),('GR232','UREMI',29.8,99)]: chk(*c)
CIA={'delta-logo':'DAL','logo%20royal':'RAM','Logo%20Emira':'UAE','Air%20China%':'CCA','South%20Afri':'SAA','ita%20airway':'ITY','SKY':'SKU'}
def flights(l):
    o=[]
    for r in l:
        h,c,a,n,t=r.split('|')
        a=CIA.get(a,a)
        if a=='gru-default': a='DWI' if c=='Punta Cana' else 'JAT'
        o.append('|'.join([h,c,a,n.lstrip('0') or '0',t or '2']))
    return o
def dayuniq(l):
    k={}
    for r in l:
        p=r.split('|'); k.setdefault((p[2],p[3],p[1]),r)
    return sorted(k.values())
D=dict(nodes=nodes,edges=[e for e in edges if comp[e[0]]==main],refs=refs,stands=sorted(stands.values()),rwy=rw,aprons=apr,bld=bld,jb=jb,aero=aero,holds=holds,fix=F,dep=dayuniq(flights(fl['dep'])),arr=dayuniq(flights(fl['arr'])))
c=collections.Counter(x.split('|')[2] for x in D['dep']+D['arr']);print(c);print(len(D['dep']),len(D['arr']),'estac',len(D['stands']),'nos',len(nodes))
print(sorted({x.split('|')[1] for x in D['dep']+D['arr']}))
open(os.path.join(H,'..','data.js'),'w',encoding='utf8').write('// Gerado por tools/build_data.py. Geometria (c) colaboradores do OpenStreetMap, ODbL.\nconst D='+',\n'.join(json.dumps(k)+':'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in D.items()).join('{}')+';\n')
