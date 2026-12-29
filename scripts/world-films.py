"""Build the live catalogue supplement from a local TMDB v11 CSV snapshot."""
import csv
import datetime
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
countries = {'hi':'India','ta':'India','te':'India','ml':'India','bn':'India',
             'ko':'South Korea','ja':'Japan','kn':'India','mr':'India','gu':'India','pa':'India'}
limits = {'hi':6000,'ta':1500,'te':1500,'ml':1500,'bn':1200,'ja':900,'ko':900,
          **dict.fromkeys('es fr de it zh cn ru pt sv da mr pa kn gu ur'.split(), 550)}
groups = {lang:[] for lang in limits}
today = str(datetime.date.today())
with (root/'.data/films.csv').open(encoding='utf-8-sig', newline='') as source:
    for film in csv.DictReader(source):
        lang = film['original_language']
        if lang not in limits or film['adult'] != 'False' or film['status'] != 'Released':
            continue
        date = film['release_date']
        if not ('1930-01-01' <= date <= today and len(date)==10 and date[:4].isdigit()):
            continue
        if lang in countries and countries[lang] not in film['production_countries'].split(', '):
            continue
        if not (film['genres'] and film['poster_path'].startswith('/') and film['title'].strip()):
            continue
        runtime = int(float(film['runtime'] or 0))
        if not 60 <= runtime <= 300:
            continue
        genres = film['genres'].replace('Science Fiction','Sci-fi').split(', ')
        row = [int(film['id']),film['title'],int(date[:4]),lang,genres,film['poster_path'],runtime]
        groups[lang].append((int(film['vote_count'] or 0),row))

# Keep familiar films and leave space for newer releases with fewer votes.
selected = {}
for lang, films in groups.items():
    films.sort(reverse=True)
    n = limits[lang]
    before = len(selected)
    for _, row in films[:n*3//4] + sorted(films,key=lambda f:f[1][2],reverse=True)[:n//4] + films[:n]:
        selected[row[0]] = row
        if len(selected) - before >= n:
            break
out = root/'data/world-films.json'
out.write_text(json.dumps(list(selected.values()),ensure_ascii=False,separators=(',',':')),encoding='utf8')
print(len(selected),'films')
