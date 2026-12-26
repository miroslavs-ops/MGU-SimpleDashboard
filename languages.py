"""Build four independent ID7 Store updates from the tested Polish app."""
import csv, json, shutil, subprocess, sys, re, zlib, base64, hashlib, zipfile, tarfile
from pathlib import Path
root=Path(__file__).resolve().parent
app='simple_dashboard'
version='0.8.1'
release=root/'releases'/version
def run(*args, cwd=root):
    subprocess.run(args,cwd=cwd,check=True)
def write(p,s):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(s,encoding='utf8',newline='\n')
def load(p):
    return json.loads(p.read_text('utf8'))
def save(p,obj):
    write(p,json.dumps(obj,ensure_ascii=False,indent=2)+'\n')

def umlauts(path):
    # Reuse the original glyphs and the dot of the matching i in a new atlas row.
    doc=load(path)
    doc['cacheKey']='simple-de-081-'+path.stem
    for s in doc['sizes']:
        g=s['glyphs']
        if '111' not in g:continue
        old=zlib.decompress(base64.b64decode(s['alpha']))
        w,h=s['atlasW'],s['atlasH']
        assert len(old)==w*h
        ix,iy,iw,ih,*_=g['105']
        dot=[old[(iy+j)*w+ix:(iy+j)*w+ix+iw] for j in range(ih)]
        end=next(j for j in range(1,ih) if not any(dot[j]))
        dot=dot[:end]
        left=min(j for row in dot for j,v in enumerate(row) if v)
        right=max(j for row in dot for j,v in enumerate(row) if v)+1
        dw=right-left
        extra=end+max(1,round(s['size']*.06))
        x=1
        data=bytearray(old)+bytearray(w*(s['size']+extra+4))
        bottom=h
        for a,b in zip('aouAOU','äöüÄÖÜ'):
            u,v,gw,gh,dx,dy,adv=g[str(ord(a))]
            assert x+gw<w
            y=h+1
            for j in range(gh):
                start=(v+j)*w+u
                off=(y+j+extra)*w+x
                data[off:off+gw]=old[start:start+gw]
            for f in (.30,.70):
                xx=max(0,min(gw-dw,round(adv*f-dx-dw/2)))
                for j,row in enumerate(dot):
                    off=(y+j)*w+x+xx
                    data[off:off+dw]=row[left:right]
            g[str(ord(b))]=[x,y,gw,gh+extra,dx,dy-extra,adv]
            x+=gw+2
            bottom=max(bottom,y+gh+extra+1)
        s['atlasH']=bottom
        s['alpha']=base64.b64encode(zlib.compress(data[:bottom*w],9)).decode()
    save(path,doc)

def translate(folder,lang):
    with open(root/'translations.tsv',encoding='utf8') as f:
        words={r['pl']:r[lang] for r in csv.DictReader(f,delimiter='\t')}
    def tr(s):
        return re.sub(r'\S(?:.*\S)?',lambda m:words.get(m[0],m[0]),s)
    cfg=load(folder/'app.json')
    cfg['version']=version
    cfg['description']=words[cfg['description']]
    for _,button in enumerate(cfg['screens'][0]['buttons']):
        button[1]=words[button[1]]
    for setting in cfg['settings']:
        setting['label']=words[setting['label']]
        for opt in setting.get('options',[]):opt[1]=tr(opt[1])
    save(folder/'app.json',cfg)
    for name in ['main','catalog','picker','native','telemetry']:
        p=folder/(name+'.js')
        s=p.read_text('utf8')
        # Localise only string literals, never signal keys, settings or stored tile IDs.
        def literal(m):
            text=m[1]
            if text=='rpm':return m[0]
            text=tr(text)
            if '    /    ' in text:text='    /    '.join(tr(x) for x in text.split('    /    '))
            return "'"+text+"'"
        s=re.sub(r"'([^'\n]*)'",literal,s)
        if name=='catalog':
            s=s.replace(",'rpm',0,8000",",'"+words['rpm']+"',0,8000")
        if lang=='en':
            s=s.replace(".replace(/(\\d)\\.(\\d)/g,'$1,$2')",'').replace(".replace('.',',')",'')
        assert lang=='pl' or not re.search('[ąćęłńśźżĄĆĘŁŃŚŹŻ]',s),name
        write(p,s)
    return cfg

def build(lang):
    d=release/lang
    folder=d/'apps'/app
    for src,dst in [(root/'apps'/app,folder),(root/'kit',d/'kit'),(root/'licenses',d/'licenses')]:
        shutil.copytree(src,dst,dirs_exist_ok=True)
    cfg=translate(folder,lang)
    kit=d/'kit'
    if lang=='ru':
        font=Path('localization/fonts/cyrillic-ru.json')
        (kit/font).parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(root/'upstream/kit'/font,kit/font)
    if lang=='pl':
        shutil.copyfile(root/'pl-kit.json',kit/'runtime/locales/pl.json')
    if lang=='de':
        shutil.copyfile(root/'de-kit.json',kit/'runtime/locales/de.json')
        for family in ['bold','label','light','num']:umlauts(kit/'runtime/fonts'/(family+'.json'))
    loc=kit/'tools/localize.py'
    write(loc,loc.read_text('utf8').replace("s['version'] = package_version(s['version'], language)","s['version'] = spec['version']"))
    run(sys.executable,'-B','kit/tools/build.py',app,'--language',lang,cwd=d)
    archive=d/'dist'/f'{app}@{version}.tgz'
    js=d/'dist'/app/'source/javascript'
    with tarfile.open(archive) as tf:
        for name in ['profile','program','car-signals','selector']:
            assert tf.extractfile('package/javascript/'+name+'.js').read()==(root/'apps'/app/(name+'.js')).read_bytes()
        assert load(js/'kit/locale.json')['language']==lang
        assert load(js/'kit/app-spec.json')['version']==version
    for test in ['test.js','preview.js','test-gpu.js']:
        write(d/test,(root/test).read_text('utf8').replace('preview080','preview081').replace('gpu080','gpu081'))
        run('node',test,cwd=d)
    usb=d/'USB'
    usb.mkdir(exist_ok=True)
    cli=root/'store-tools/deploy/mgu-install.js'
    # Separate repositories also allow repeat builds of the same version.
    import uuid
    tmp=d/'verify'/uuid.uuid4().hex[:8]
    tmp.mkdir(parents=True)
    run('node',cli,'usb-repo',tmp,archive)
    cat=Path(tmp)/'mgu-repo/local/catalog.json'
    obj=load(cat)
    entry=obj['components'][0]
    entry['requires']=cfg['requires']
    assert entry['artifact']['sha256']==hashlib.sha256(archive.read_bytes()).hexdigest()
    save(cat,obj)
    shutil.copytree(tmp,usb,dirs_exist_ok=True)
    package=release/f'MGU-SimpleDashboard-{version}-{lang.upper()}-USB.zip'
    with zipfile.ZipFile(package,'w',zipfile.ZIP_DEFLATED) as z:
        for f in [cat,cat.parent/archive.name]:z.write(f,f.relative_to(tmp))
    with zipfile.ZipFile(package) as z:z.extractall(Path(tmp)/'unpack')
    check=Path(tmp)/'check'
    check.mkdir()
    run('node',cli,'usb-repo',check,Path(tmp)/'unpack/mgu-repo/local')
    assert next(check.rglob('*.tgz')).read_bytes()==archive.read_bytes()

if __name__=='__main__':
    run(sys.executable,'build.py','--preview')
    for lang in sys.argv[1:] or ['pl','en','de','ru']:
        assert lang in ('pl','en','de','ru')
        build(lang)


    save_checksums=''.join(hashlib.sha256(z.read_bytes()).hexdigest()+'  '+z.name+'\n' for z in sorted(release.glob('*.zip')))
    write(release/'SHA256SUMS.txt',save_checksums)
