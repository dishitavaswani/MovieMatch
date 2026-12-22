from pathlib import Path
import sys
import csv
import io
import json
import math
import re
import zipfile
from collections import Counter

data = Path(__file__).resolve().parents[1] / 'data'
movies = json.loads((data / 'movielens-model.json').read_text(encoding='utf8'))['movies']
replay = '--replay32' in sys.argv
prefix = 'ml-32m/replay-' if replay else ''
excluded = set(json.loads((data / ('ml-32m/replay-excluded.json' if replay else 'ml-32m/excluded.json')).read_text()))
documents = {str(movie['id']): Counter() for movie in movies}
with zipfile.ZipFile(data / 'ml-32m.zip') as archive:
    with archive.open('ml-32m/tags.csv') as raw:
        rows = csv.reader(io.TextIOWrapper(raw, encoding='utf8'))
        next(rows)
        for user, movie, tag, timestamp in rows:
            if user in excluded or movie not in documents:
                continue
            phrase = ' '.join(re.findall(r'\w+', tag.casefold()))
            if 2 <= len(phrase) <= 50:
                documents[movie][phrase] += 1

# Sparse TF-IDF embeddings retain recurring themes and genre information.
frequency = Counter(term for doc in documents.values() for term in doc)
vectors = {}
coverage = 0
for movie in movies:
    doc = documents[str(movie['id'])]
    weights = Counter()
    for term, count in doc.items():
        if frequency[term] >= 3:
            weights[term] = (1 + math.log(count)) * math.log(len(movies) / frequency[term])
    coverage += bool(weights)
    vector = dict(weights.most_common(48))
    for genre in movie['genres']:
        vector['genre:' + genre] = 6
    norm = math.sqrt(sum(value ** 2 for value in vector.values()))
    vectors[movie['id']] = {term: round(value / norm, 5) for term, value in vector.items()}
print('Tagged films', coverage, 'of', len(movies))
(data / (prefix + 'content.json')).write_text(json.dumps(vectors, separators=(',', ':')), encoding='utf8')
