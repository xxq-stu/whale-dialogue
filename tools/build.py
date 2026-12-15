"""Build the API 4 package from five explicitly allowlisted inputs."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json
import subprocess

root = Path(__file__).resolve().parent.parent

def get(name):
    return (root / name).read_text(encoding='utf-8')

def compact(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'))

meta = json.loads(get('plugin.json'))
techniques = json.loads(get('src/techniques.json'))
assert meta['Id'] == 'whale-dialogue'
assert meta['Version'] == json.loads(get('package.json'))['version']
assert len(techniques) == len({c['id'] for c in techniques}) == 152
for c in techniques:
    assert set(c) == {'id','domain','signals','how'}
    assert c['signals'] and all(isinstance(x,str) and x for x in c['signals'])
    assert c['how'] and len(c['how']) < 100

dist = root / 'dist'
dist.mkdir(exist_ok=True)
body = '\n'.join([
    "'use strict';",
    "// SPDX-License-Identifier: AGPL-3.0-only",
    "const {createHash}=require('node:crypto');",
    'const VERSION='+compact(meta['Version'])+';',
    'const techniques='+compact(techniques)+';',
    get('src/focus.js'),get('src/selector.js'),get('src/dialogue.js')
]).encode('utf-8')
(dist/'plugin.js').write_bytes(body)
subprocess.run(['node','--check',str(dist/'plugin.js')],check=True)
package = dist / ('whale-dialogue-v'+meta['Version']+'.zip')
with ZipFile(package,'w') as z:
    for name,data in [('plugin.json',compact(meta).encode()),('plugin.js',body)]:
        info=ZipInfo(name,(2026,1,1,0,0,0))
        info.create_system=3
        info.external_attr=0o100644 << 16
        z.writestr(info,data,compress_type=ZIP_DEFLATED)
print(package.name,sha256(package.read_bytes()).hexdigest())
