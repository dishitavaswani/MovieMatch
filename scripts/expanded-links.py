"""Resolve only unambiguous TMDB IDs in the local MovieLens 32M release."""
import csv
import io
import json
import zipfile
from pathlib import Path

data = Path(__file__).resolve().parents[1] / 'data'
links = {}
with zipfile.ZipFile(data / 'ml-32m.zip') as archive:
    with archive.open('ml-32m/links.csv') as source:
        for row in csv.DictReader(io.TextIOWrapper(source, encoding='utf8')):
            if row['tmdbId'].isdigit():
                links.setdefault(row['tmdbId'], []).append(int(row['movieId']))
unique = {key: values[0] for key, values in links.items() if len(values) == 1}
(data / 'ml-32m/expanded-links.json').write_text(json.dumps(unique), encoding='utf8')
