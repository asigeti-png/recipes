# Adds ingredient density (g per ml) to every ingredient measured in ml. Run before every publish.
import json,re,sys
RULES=[('חלב קוקוס',0.97),('חלבוני',1.03),('חלב',1.03),('שמנת',1.0),('שמן',0.92),('דבש',1.4),('סויה מתוקה',1.3),('סויה',1.15),('רוטב דגים',1.2),('חומץ בלסמי',1.1),('חומץ',1.01),('מיץ',1.04),('יין לבן',0.99),('פסטיס',0.95),('ליקר',1.1),('תמצית',0.95),('ציר',1.0),('אספרסו',1.0),('מים',1.0),('מי ',1.0),('סודה',1.0)]
p='data/recipes.json'; d=json.load(open(p)); n=0; miss=[]
for r in d:
    for s in r['sections']:
        for i in s['items']:
            if i.get('unit')=='מ״ל' and i.get('qty') is not None:
                for k,v in RULES:
                    if k in i['name']: i['dens']=v; n+=1; break
                else: miss.append(i['name'])
json.dump(d,open(p,'w'),ensure_ascii=False,indent=1); print('set',n,'missing',miss)
