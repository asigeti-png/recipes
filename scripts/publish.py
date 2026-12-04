#!/usr/bin/env python3
"""Upload files to asigeti-png/recipes via the GitHub API. publish.py FILE... (paths relative to site root).
Token file path in env GH_TOKEN_FILE."""
import base64, json, os, sys, urllib.request, urllib.error
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = 'asigeti-png/recipes'
tok = open(os.environ['GH_TOKEN_FILE']).read().strip()
def api(method, path, body=None):
    req = urllib.request.Request('https://api.github.com/repos/%s/%s' % (REPO, path), method=method,
        data=json.dumps(body).encode() if body else None,
        headers={'Authorization': 'Bearer ' + tok, 'Accept': 'application/vnd.github+json'})
    try: return json.load(urllib.request.urlopen(req))
    except urllib.error.HTTPError as e:
        if e.code == 404: return None
        raise
for rel in sys.argv[1:]:
    data = open(os.path.join(root, rel), 'rb').read()
    cur = api('GET', 'contents/' + rel)
    body = {'message': 'Update ' + rel, 'content': base64.b64encode(data).decode(), 'branch': 'main'}
    if cur: body['sha'] = cur['sha']
    api('PUT', 'contents/' + rel, body)
    print('uploaded', rel)
