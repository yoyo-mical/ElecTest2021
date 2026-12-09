"""Static package/PE/resource checks; does not imply Windows startup acceptance."""
from pathlib import Path
import sys,struct,hashlib,json,subprocess
root=Path(sys.argv[1]);components=root/'程序及运行组件';icon=Path(__file__).resolve().parents[1]/'Testplan/Branding/ElecTest2026.ico'
assert sorted(p.name for p in root.iterdir())==sorted(['ElecTest2026.exe','settings.json','程序及运行组件','project-config.json'])
assert (root/'settings.json').read_bytes()==(Path(__file__).resolve().parents[1]/'tools/trial-settings.json').read_bytes()
raw=icon.read_bytes();count=struct.unpack_from('<H',raw,4)[0];expected=[]
for i in range(count):
 size,start=struct.unpack_from('<II',raw,6+16*i+8);expected.append(hashlib.sha256(raw[start:start+size]).hexdigest())
def inspect(path):
 data=path.read_bytes();pe=struct.unpack_from('<I',data,0x3c)[0];assert data[pe:pe+4]==b'PE\0\0';assert struct.unpack_from('<H',data,pe+4)[0]==0x14c
 opt=pe+24;assert struct.unpack_from('<H',data,opt)[0]==0x10b;assert struct.unpack_from('<H',data,opt+68)[0]==2
 sections=struct.unpack_from('<H',data,pe+6)[0];table=opt+struct.unpack_from('<H',data,pe+20)[0]
 def offset(rva):
  for n in range(sections):
   vs,va,rs,rp=struct.unpack_from('<IIII',data,table+n*40+8)
   if va<=rva<va+max(vs,rs):return rp+rva-va
  raise AssertionError('RVA unmapped')
 resources=offset(struct.unpack_from('<I',data,opt+96+2*8)[0])
 def entries(relative):
  named,ids=struct.unpack_from('<HH',data,resources+relative+12)
  return [struct.unpack_from('<II',data,resources+relative+16+i*8) for i in range(named+ids)]
 icons=[]
 for kind,sub in entries(0):
  if kind!=3:continue
  for _,languages in entries(sub&0x7fffffff):
   for _,leaf in entries(languages&0x7fffffff):
    rva,size=struct.unpack_from('<II',data,resources+(leaf&0x7fffffff));start=offset(rva);icons.append(hashlib.sha256(data[start:start+size]).hexdigest())
 assert sorted(icons)==sorted(expected),'Embedded icon differs: '+str(path)
 return data,opt,offset
native,opt,off=inspect(root/'ElecTest2026.exe');assert struct.unpack_from('<I',native,opt+96+14*8)[0]==0,'Root entry should be native'
main,opt,off=inspect(components/'ElecTest2026.exe');cli=struct.unpack_from('<I',main,opt+96+14*8)[0];assert cli and struct.unpack_from('<I',main,off(cli)+16)[0]&2
assert not (components/'settings.json').exists(),'Only root settings should be shipped'
assert not any(p.suffix.lower() in ['.pdb','.cs','.cpp','.c','.lib'] or p.name.lower().startswith('mapping') for p in root.rglob('*') if p.is_file())
manifest=json.loads((components/'PACKAGE-INFO.json').read_text())
for relative,h in manifest['files'].items():assert hashlib.sha256((root/relative).read_bytes()).hexdigest()==h
print('PASS four root entries, native x86 GUI entry, managed x86 main, identical multi-size icons, root-only settings, SHA256 manifest, no source/PDB/mapping')

subprocess.run(['python3',str(Path(__file__).with_name('check-desktop-ui-sync.py')),str(components/'Web')],check=True)
