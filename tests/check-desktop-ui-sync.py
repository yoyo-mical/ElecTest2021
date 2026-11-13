"""Guard reviewed desktop shared UI assets against stale generation or packaging."""
from pathlib import Path
import hashlib,json,re,sys
r=Path(__file__).resolve().parents[1]
web=Path(sys.argv[1]) if len(sys.argv)>1 else r/'Testplan/Web'
if len(sys.argv)>1:
 reviewed=r/'Testplan/Web'
 assert sorted(p.name for p in web.iterdir())==sorted(p.name for p in reviewed.iterdir()),'Package Web file list differs'
 for file in reviewed.iterdir():
  if file.is_file():assert (web/file.name).read_bytes()==file.read_bytes(),'Package has stale reviewed asset: '+file.name
source=json.loads((web/'SOURCE.json').read_text())
assert source['previewSimulationIncluded'] is False
assert source['sharedUiSource']=='tools/web-shared'
assert source['sha256']==hashlib.sha256((r/source['source']).read_bytes()).hexdigest(),'Regenerate desktop markup after changing the base preview'
markup=(web/'index.html').read_text()
assert re.findall(r'<script src="([^"]+)"',markup)==source['runtimeScripts']
for file in (r/'tools/web-shared').iterdir():
 if file.is_file():assert (web/file.name).read_bytes()==file.read_bytes(),'Stale desktop shared asset: '+file.name
assert not any(name in markup for name in ['pattern-color.js','measurement-sheet.js','serial-console.js','chart-workspace.js','panel-actions.js','exit-confirm.js']),'Public demo adapters must not ship'
assert (web/'workspace-extras.js').is_file()
assert '经典深蓝' in (web/'native.js').read_text()
assert not any('pointer-events:none' in rule for rule in (web/'desktop.css').read_text().split('}') if '.backend-busy #app select' in rule),'Theme blocked while running'
assert 'HideStrings" value="false"' in (r/'security/obfuscar.xml').read_text(),'Do not restore incompatible generated initializer'
print('PASS desktop shared source/asset parity, approved script list, native adapters, navy theme, busy UI policy and startup fix')

# Reordering/renaming a card must preserve its original resource, native ID and protocol Tag.
base=(r/'design-preview/index.html').read_text()
original=json.loads(re.search(r'const defs=(\[.*?\]);let patternIndex',base,re.S)[1])
rendered=(web/'patterns.js').read_text()
actual=json.loads(rendered[rendered.index('=')+1:].strip().rstrip(';'))
by_id={row[4]:row for row in original}
assert len(actual)==len(by_id)==32
for row in actual:
 assert row[1:]==by_id[row[4]][1:],'Reordering must not alter native pattern behavior'
assert [row[4] for row in actual]==[row['id'] for row in json.loads((r/'tools/pattern-library-order.json').read_text())]
assert 'OUTPUT / 输出分辨率' not in markup and 'id="pattern-width"' not in markup
print('PASS reference pattern order; 32 original IDs/resources/protocol Tags unchanged; output resolution removed')
