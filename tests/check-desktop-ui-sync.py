"""Guard HTML35 source pinning, native adapters and generated output against drift."""
from pathlib import Path
import hashlib,json,re,sys
r=Path(__file__).resolve().parents[1];web=Path(sys.argv[1]) if len(sys.argv)>1 else r/'Testplan/Web';meta=json.loads((web/'SOURCE.json').read_text());assert meta['htmlVersion']==35 and meta['htmlSourceCommit']=='f04b6c1427e95640dbb71fbaa1851bb70064c2bd';assert meta['sha256']==hashlib.sha256((r/meta['source']).read_bytes()).hexdigest();assert meta['previewSimulationIncluded'] is False
s=(web/'index.html').read_text();assert re.findall(r'<script src="([^"]+)"',s)==meta['runtimeScripts'];assert not re.search(r'<script>(?!</script>)',s);assert all((web/f).is_file() for f in meta['runtimeScripts']);assert 'chartSamples' not in ''.join((web/f).read_text() for f in meta['runtimeScripts']);assert 'auth-screen' in s and 'native-lock' not in s
for p in (r/'tools/native-ui').iterdir():assert (web/p.name).read_bytes()==p.read_bytes(),p.name
assert len(json.loads(re.search(r'=(.*);',(web/'patterns.js').read_text(),re.S)[1]))==44;assert not re.search(r'OUTPUT / 输出分辨率|id="pattern-width"',s);assert 'HideStrings" value="false"' in (r/'security/obfuscar.xml').read_text()
if len(sys.argv)>1:
 for p in (r/'Testplan/Web').rglob('*'):
  if p.is_file():assert (web/p.relative_to(r/'Testplan/Web')).read_bytes()==p.read_bytes()
print('PASS HTML35 pinned source, explicit native runtime, 44 patterns, no seeded sampler, generated adapters and startup compatibility')
