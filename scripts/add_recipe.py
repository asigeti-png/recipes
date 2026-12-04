#!/usr/bin/env python3
"""add_recipe.py recipe.json [photo.jpg]: validate, resize photo to 1200px, update data/recipes.json, publish."""
import json, os, re, subprocess, sys
from PIL import Image
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
r = json.load(open(sys.argv[1]))
for k in ('id','title','baseServings','sections','stepGroups','photo','creator','sources'):
    assert r.get(k), 'missing '+k
ids = {i['id'] for s in r['sections'] for i in s['items']}
for g in r['stepGroups']:
    for t in g['steps']:
        for m in re.findall(r'\{i:([^}]+)\}', t): assert m in ids, 'unknown ingredient '+m
files = ['data/recipes.json']
if len(sys.argv) > 2:
    im = Image.open(sys.argv[2]).convert('RGB')
    if im.width > 1200: im = im.resize((1200, round(im.height*1200/im.width)))
    r['photo']['src'] = 'photos/%s.jpg' % r['id']
    im.save(os.path.join(root, r['photo']['src']), quality=82); files.append(r['photo']['src'])
p = os.path.join(root, 'data/recipes.json')
d = [x for x in json.load(open(p)) if x['id'] != r['id']] + [r]
json.dump(d, open(p, 'w'), ensure_ascii=False, indent=1)
subprocess.check_call([sys.executable, os.path.join(root, 'scripts/publish.py')] + files)
