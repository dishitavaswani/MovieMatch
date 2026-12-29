"""Audit the unpatched live catalogue. Local CSV and HTTP logs stay under .data."""
import argparse
import time
import csv
import json
import os
from pathlib import Path
import re
import subprocess
from collections import Counter, defaultdict

local = Path('.data')
tmdb = 'https://image.tmdb.org/t/p/w500'
meta = 'https://images.metahub.space/poster/medium/'
reviewed = json.loads(Path('data/poster-review.json').read_text(encoding='utf8'))
allowed = re.compile(r'https://(?:a\.ltrbxd\.com/resized/[\w.,/?=-]+|www\.loretta-walz\.de/wp-content/uploads/[\w.,/-]+|m\.media-amazon\.com/images/M/[\w.@-]+\.jpg|image\.tmdb\.org/t/p/w(?:500|780)/[\w.-]+|(?:images|live)\.metahub\.space/poster/medium/tt\d+/img)')
# Reviewed against title, alternate title and year. These TMDB links point
# to another edition, a different film or one part of a compilation.
prefer_imdb = {'ml-1533','ml-2894','ml-4484','ml-34330','ml-70545','ml-102058','tt22084616'}


def inventory():
    env = dict(os.environ, MM_POSTER_AUDIT='1')
    for key in ['MOVIEMATCH_MODEL','MM_COVERAGE']:
        env.pop(key, None)
    js = """import {movies} from './catalog.js';
    console.log(JSON.stringify(movies.map(({id,tmdbId,poster,title,year})=>({id,tmdbId,poster,title,year}))));"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',js],env=env))


def references(films):
    ids = {str(m.get('tmdbId')) for m in films}
    imdb = {m['poster'].split('/')[-2] for m in films if (m.get('poster') or '').startswith(meta)}
    by_id, by_imdb = {}, defaultdict(list)
    with (local/'films.csv').open(encoding='utf8',newline='') as f:
        for row in csv.DictReader(f):
            if row['id'] in ids or row['imdb_id'] in imdb:
                by_id[row['id']] = row
                if row['imdb_id']:
                    by_imdb[row['imdb_id']].append(row)
    return by_id, by_imdb


def candidates(movie, by_id, by_imdb):
    if movie['id'] in reviewed:
        return reviewed[movie['id']]['urls'], 'reviewed'
    original = movie.get('poster') or ''
    ref = by_id.get(str(movie.get('tmdbId')))
    imdb = original.split('/')[-2] if original.startswith(meta) else ''
    if not ref or movie['id'] in prefer_imdb:
        matches = by_imdb.get(imdb, [])
        ref = matches[0] if len(matches)==1 else None
    if not ref:
        return [original], 'unmatched'
    path, key = ref['poster_path'], ref['imdb_id']
    canonical = tmdb+path if path else ''
    alternate = meta+key+'/img' if re.fullmatch(r'tt\d+',key) else ''
    # Prefer the title-checked TMDB file for competing identifiers.
    if imdb and key and key!=imdb and canonical:
        return [canonical,alternate], 'conflict'
    if imdb:
        return [original,canonical], 'imdb'
    if canonical and not original.endswith(path):
        return [canonical,original,alternate], 'edition'
    return [original or canonical,alternate], 'tmdb'


def probe(urls, target):
    if not all(allowed.fullmatch(u) for u in urls):
        raise ValueError('Unexpected poster URL')
    config = ''.join(f'url = "{u}"\noutput = "{os.devnull}"\n' for u in urls)
    result = subprocess.run(['curl','-sI','--parallel','--parallel-max','10','--max-time','12',
        '--write-out','%{url_effective} %{http_code} %{content_type}\n','-K','-'],
        input=config,text=True,capture_output=True)
    if ' 429 ' in result.stdout or result.stdout.count(' 000 ')>40:
        raise RuntimeError('Poster host unavailable or rate limited. Resume later.')
    lines = result.stdout.splitlines()
    for i,line in enumerate(lines):
        fields = line.split()
        if fields[1:]==['200'] and fields[0] in urls:
            body = subprocess.run(['curl','-fsS','--max-time','12','--max-filesize','5000000',
                                   fields[0]],capture_output=True)
            if body.returncode==0 and body.stdout.startswith(b'\xff\xd8\xff') and body.stdout.endswith(b'\xff\xd9'):
                lines[i]=fields[0]+' 200 image/jpeg verified-body'
    target.write_text('\n'.join(lines)+'\n',encoding='utf8')


def statuses():
    status = {}
    for path in sorted(local.glob('posters-*.txt'),key=lambda p:p.stat().st_mtime):
        for line in path.read_text(encoding='utf8').splitlines():
            url, code, *rest = line.split()
            status[url] = 'image' if code=='200' and rest and rest[0].startswith('image/') else code
    for url,code in list(status.items()):
        if code=='307' and url.startswith(meta):
            status[url] = status.get(url.replace('images.metahub','live.metahub'),code)
    return status


def check(urls, label):
    pending = sorted(set(urls))
    for i in range(0,len(pending),200):
        probe(pending[i:i+200],local/f'posters-{label}-{time.time_ns()}-{i}.txt')
        print(label,i+len(pending[i:i+200]),'of',len(pending),flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true',help='Check uncached primaries and follow up failures')
    parser.add_argument('--write',action='store_true',help='Rebuild the runtime index and audit report')
    args = parser.parse_args()
    films = inventory()
    refs = references(films)
    plans = {}
    reasons = Counter()
    originals = set()
    for m in films:
        options,reason = candidates(m,*refs)
        plans[m['id']] = list(dict.fromkeys(u for u in options if allowed.fullmatch(u)))
        reasons[reason]+=1
        if m.get('poster'): originals.add(m['poster'])
    status = statuses()
    primary = originals | {urls[0] for urls in plans.values() if urls}
    if args.check:
        check(primary-status.keys(),'primary')
        status = statuses()
        for round_id in range(3):
            retry=set()
            for url in primary:
                if status.get(url)=='307' and url.startswith(meta):
                    retry.add(url.replace('images.metahub','live.metahub'))
                elif status.get(url) not in ('image','404','410') and round_id==0:
                    retry.add(url)
            for urls in plans.values():
                if not any(status.get(u)=='image' for u in urls):
                    for u in urls:
                        primary.add(u)
                        if u not in status: retry.add(u)
            if not retry:break
            check(retry,'retry'+str(round_id))
            status=statuses()
    counts = Counter()
    index, issues = {}, []
    for m in films:
        urls=plans[m['id']]
        original=m.get('poster')
        if status.get(original)=='image':counts['Original returned an image response']+=1
        if any(status.get(u)=='image' for u in urls):
            counts['Selected primary returned an image response']+=1
            urls.sort(key=lambda u:status.get(u)!='image')
            urls=[u for u in urls if status.get(u) not in ('404','410')]
        else:
            issues.append((m['id'],m['title'],status.get(original,'unchecked')))
        if urls and urls[0]!=original:counts['Updated primary']+=1
        if len(urls)>1:counts['Second source available']+=1
        if urls!=[original]:
            index[m['id']]=[u[len(tmdb):] if u.startswith(tmdb+'/') else u.split('/')[-2] if u.startswith(meta) else u for u in urls]
    print(len(films),reasons,counts,len(issues))
    if not args.write:return
    if primary-status.keys():raise RuntimeError('Incomplete network audit')
    Path('data/poster-sources.json').write_text(json.dumps(index,separators=(',',':'))+'\n',encoding='utf8')
    report=['# Poster audit','',f'{len(films):,} movie entries and {len(originals):,} distinct original URLs.','',
        'The audit compares TMDB and IMDb identifiers with a local TMDB movie snapshot. A different poster edition is not proof of a wrong film. HTTP image headers or JPEG file signatures indicate availability at audit time. They do not verify image contents. Backup counts measure configured alternatives. The browser tries alternate sources on load errors and shows a title card if none load.','',
        *[f'- {k} — {v:,}' for k,v in counts.items()],'',
        f"Manual corrections cover {reasons['reviewed']} entries. Metadata review found {reasons['conflict']} competing IDs resolved using TMDB, {reasons['edition']} alternate poster paths and {reasons['unmatched']} entries without an unambiguous snapshot match. Existing URLs are retained for unmatched titles.",'',
        f'## No confirmed image response ({len(issues)})','',
        *[f'- {i} · {title} ({code})' for i,title,code in issues]]
    Path('data/poster-report.md').write_text('\n'.join(report).rstrip()+'\n',encoding='utf8')


if __name__=='__main__':
    main()
