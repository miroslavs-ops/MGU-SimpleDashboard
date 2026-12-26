"""Build the ID7 package with the Store's donor SDK convention."""
import hashlib, json, shutil, subprocess, sys, tarfile
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
kit = root / 'kit'
app = 'simple_dashboard'
subprocess.run(['node','sources.js'],cwd=root,check=True)
spec = json.loads((root/'apps'/app/'app.json').read_text(encoding='utf8'))
for name in ['runtime','platform','tools']:
    shutil.copytree(root/'upstream/kit'/name,kit/name,dirs_exist_ok=True)
for font in (root/'assets').glob('*.json'):
    shutil.copyfile(font,kit/'runtime/fonts'/font.name)

def change(file, old, new):
    text = file.read_text(encoding='utf8')
    assert text.count(old)==1, old
    file.write_text(text.replace(old,new), encoding='utf8',newline='\n')

# Adapt the kit to the three short rows on the 520px RHMI canvas.
gauges = kit/'runtime/gauges.js'
change(gauges,'y + 80 : y, y1 = g.panel !== false ? y + Math.max(130, h - 64)', 'y + 69 : y, y1 = g.panel !== false ? y + h - 50')
change(gauges,'xx - 2, y0 - 14, 4, 12','xx - 2, y0 - 6, 4, 6')
# Store generates oap-sdk from the unit when it installs this package.
builder = kit/'tools/build.py'
source = builder.read_text(encoding='utf8')
change(builder, source[source.index('    if not preview_only and not all'):source.index('    adir =',source.index('    if not preview_only and not all'))], '')
change(builder, "    os.makedirs(os.path.join(src, 'node_modules', 'oap-sdk'))", "")
for name in ['index.js','package.json']:
    change(builder, f"    shutil.copy(os.path.join(SDK, '{name}'), os.path.join(src, 'node_modules', 'oap-sdk', '{name}'))", '')
change(builder,"hmi_locales = discover_hmi_locales() if language == 'en' else {}",'hmi_locales = {}')
change(builder,'    json.dump(pkg,',"""    pkg.update(productName=spec['title'], mguHmi=spec['mguHmi'])
    shutil.copytree(os.path.join(ROOT,'licenses'),os.path.join(src,'licenses'))
    shutil.copy(os.path.join(adir,'icon.png'),os.path.join(src,'icon.png'))
    json.dump(pkg,""")
preview='--preview' in sys.argv
subprocess.run([sys.executable,'-B',builder,app]+(['--preview-only'] if preview else []),cwd=root,check=True)
if preview:
    sys.exit(0)
archive = root/'dist'/(app+'@'+spec['version']+'.tgz')
with tarfile.open(archive) as tf:
    names=tf.getnames()
    assert 'package/javascript/app.js' in names and 'package/manifest.json' in names
    assert not any('node_modules/oap-sdk' in n for n in names)
    assert any('rhmiData/' in n for n in names)
usb=root/'USB'
usb.mkdir(exist_ok=True)
subprocess.run(['node','store-tools/deploy/mgu-install.js','usb-repo',usb,archive],cwd=root,check=True)
catalog=usb/'mgu-repo/local/catalog.json'
data=json.loads(catalog.read_text(encoding='utf8'))
entry=next(c for c in data['components'] if c['id']==app)
entry['requires']=spec['requires']
assert entry['artifact']['sha256']==hashlib.sha256(archive.read_bytes()).hexdigest()
catalog.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
with ZipFile(root/'MGU-SimpleDashboard-USB.zip','w',ZIP_DEFLATED) as z:
    for f in [catalog,catalog.parent/archive.name]:
        z.write(f,f.relative_to(usb))
