import json,urllib.request,urllib.parse,concurrent.futures as c,os,hashlib,time
m=json.load(open('manifest.json')); J=[]
sha={t['path']:t['sha'] for t in json.load(open('../rb.json'))['tree']}
for _,q,s in m['rb']: J.append(('https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/'+urllib.parse.quote(q),'dl/rb/'+q,s,sha[q]))
for _,u,s,q in m['ph']:
    assert u.startswith('https://dl.polyhaven.org/') and '..' not in q,(u,q); J.append((u,'dl/ph/'+q,s,None))
def one(a):
    u,p,s,h=a
    if os.path.exists(p) and os.path.getsize(p)==s: return
    os.makedirs(os.path.dirname(p),exist_ok=True); e=None
    for k in range(4):
        try:
            b=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch'}),timeout=60).read()
            if len(b)!=s: raise ValueError(f'size {len(b)} not {s}')
            if h and hashlib.sha1(b'blob %d\0'%len(b)+b).hexdigest()!=h: raise ValueError('hash')
            open(p,'wb').write(b); return
        except Exception as x: e=x; time.sleep(1+k)
    return p,str(e)
t=time.time()
with c.ThreadPoolExecutor(12) as x: bad=[r for r in x.map(one,J) if r]
print('files',len(J),'bad',len(bad),bad[:8],round(time.time()-t),'s')
