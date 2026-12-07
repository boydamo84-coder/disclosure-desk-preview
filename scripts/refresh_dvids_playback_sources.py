#!/usr/bin/env python3
"""Resolve public MP4 source URLs published by DVIDS's own embed pages.
Only source metadata is saved; no video files, API keys, or proxy are used.
Run after updating the video catalogue. Existing verified URLs are retained
when the publisher is temporarily unavailable.
"""
import argparse, concurrent.futures, json, re, subprocess, time
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, urljoin

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data/dvids-playback-sources.json'
CDN = 'd34w7g4gy10iej.cloudfront.net'
ID = re.compile(r'^[0-9]{5,10}$')

def approved_mp4(value):
    try:
        u = urlsplit(value)
        return (u.scheme == 'https' and u.hostname == CDN and not u.username
                and not u.password and u.port is None and not u.query and not u.fragment
                and u.path.startswith('/video/') and u.path.lower().endswith('.mp4'))
    except ValueError:
        return False

class Player(HTMLParser):
    def __init__(self):
        super().__init__()
        self.sources = []
        self.in_video = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'video' and a.get('id', '').startswith('dvids-video-player-'):
            self.in_video = True
        if self.in_video and tag == 'source' and a.get('type', '').lower().startswith('video/mp4'):
            self.sources.append(a.get('src', ''))
    def handle_endtag(self, tag):
        if tag == 'video':
            self.in_video = False

def resolve(vid):
    url = 'https://www.dvidshub.net/video/embed/' + vid
    for attempt in range(2):
        try:
            result = subprocess.run(['curl','-fsS','--max-time','15','--max-filesize','300000',
                                     '--retry','0',url],capture_output=True,timeout=18,check=True)
            page = Player()
            page.feed(result.stdout.decode('utf-8',errors='replace'))
            direct = next((x for x in page.sources if approved_mp4(x)), None)
            if direct:
                return vid, direct
        except (subprocess.SubprocessError, ValueError):
            pass
        time.sleep(1+attempt)
    return vid, None

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--limit',type=int,default=500)
    parser.add_argument('--workers',type=int,default=4)
    parser.add_argument('--refresh',action='store_true')
    args=parser.parse_args()
    if not 1 <= args.workers <= 6 or not 1 <= args.limit <= 500:
        raise SystemExit('Use 1–6 workers and 1–500 IDs per run.')
    ids=set()
    for name in ('disclosure-clips.json','curated-official-videos.json'):
        rows=json.loads((ROOT/'data'/name).read_text())
        ids.update(str(row['dvidsId']) for row in rows if row.get('dvidsId') and ID.fullmatch(str(row['dvidsId'])))
    existing=json.loads(OUT.read_text()) if OUT.exists() else {'version':1,'sources':{}}
    sources={k:v for k,v in existing.get('sources',{}).items() if ID.fullmatch(k) and approved_mp4(v)}
    pending=sorted(ids if args.refresh else ids-sources.keys(), key=int)[:args.limit]
    print(f'{len(ids)} DVIDS catalogue IDs; {len(ids & sources.keys())} verified; resolving {len(pending)}',flush=True)
    count=0
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        for f in concurrent.futures.as_completed([pool.submit(resolve,vid) for vid in pending]):
            vid,direct=f.result();count+=1
            if direct:sources[vid]=direct
            if count%20==0 or count==len(pending):print(f'Checked {count}/{len(pending)}; verified {len(ids & sources.keys())}/{len(ids)}',flush=True)
    payload={'version':1,'sources':dict(sorted(sources.items(),key=lambda kv:int(kv[0])))}
    temp=OUT.with_suffix('.tmp')
    temp.write_text(json.dumps(payload,indent=2)+'\n')
    temp.replace(OUT)
    missing=sorted(ids-sources.keys(),key=int)
    print(f'Verified {len(ids)-len(missing)}/{len(ids)}; publisher-player fallback for {len(missing)}: {", ".join(missing)}',flush=True)
if __name__=='__main__':
    main()
