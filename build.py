#!/usr/bin/env python3
"""Build the simple examples page.

  python3 build.py            # (re)write metrics.csv rows that are missing, encode audio, write data.js
  python3 build.py --no-audio # only refresh data.js after editing metrics.csv

Edit metrics.csv by hand to add CoSyn-Judge scores (judge_*), UTMOS/DNSMOS and the "what_goes_wrong" text.
Edit examples.csv to add one explanation per example (what the example shows).
Rater columns are recomputed from the listening-test results on every run; everything else you type is kept.
"""
import csv, json, os, re, subprocess, sys, collections, statistics as st, math
HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.environ.get('COSYN_DATA', '/network/scratch/a/ali.parviz/cosyn_mushra')  # folder holding the survey bundle and listening-test results
FULL = f'{PROJ}/user_survey_full_20260917'
RESULTS = f'{PROJ}/results_backup/results_long_latest.csv'
MIN_RATERS = 4
# dataset pairs shown on the "Task and dataset" tab: id -> why the pair fits (short form of the dataset's reasoning field)
PAIRS = {
    'EyiYrffEcac': 'The speaker is kept awake by loud, irregular snoring and tries to wake the snorer, without ever naming the sound.',
    'Nx7jrBIvxw4': 'A parent plays with a baby in the bath: the splashing, the happy grunts and the laughter all fit the playful talk.',
    '6Md7FDWMm3o': 'Someone is bothered by bees and calls out to another person, matching the buzzing and the sudden voice.',
}
SYSTEMS = {'a2s': ['gt', 'cascaded', 'model_a', 'model_b', 'anchor'], 's2a': ['gt', 'cascaded', 'ours', 'anchor']}
CLIP = {('a2s', 'gt'): 'reference_speech', ('a2s', 'cascaded'): 'a2s_cascaded', ('a2s', 'model_a'): 'a2s_model_a',
        ('a2s', 'model_b'): 'a2s_model_b', ('a2s', 'anchor'): 'reference_speech',
        ('s2a', 'gt'): 'reference_audio', ('s2a', 'cascaded'): 's2a_cascaded', ('s2a', 'ours'): 's2a_ours',
        ('s2a', 'anchor'): 'reference_audio'}
INPUT = {'a2s': 'reference_audio', 's2a': 'reference_speech'}
COLS = ['direction', 'sample', 'system', 'raters_mean', 'raters_sd', 'raters_n', 'raters_scores',
        'judge_overall', 'judge_ms', 'judge_pq', 'judge_sp', 'judge_cd', 'judge_fit', 'utmos', 'dnsmos', 'what_goes_wrong']
MANUAL = COLS[7:]

def encode(src, dst):
    if os.path.exists(dst): return
    m = subprocess.run(['ffmpeg', '-v', 'info', '-i', src, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    mm = re.findall(r'I:\s+(-?[\d.]+) LUFS', m); lufs = float(mm[-1]) if mm else -23.0
    gain = 0.0 if lufs < -60 else max(-20.0, min(20.0, -20.0 - lufs))   # match loudness to -20 LUFS
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '24000',
                    '-af', f'volume={gain:.2f}dB,alimiter=limit=0.95', '-c:a', 'libmp3lame', '-b:a', '64k', dst], check=True)

def main():
    meta = {json.loads(l)['sample_id']: json.loads(l) for l in open(f'{FULL}/samples.jsonl', encoding='utf-8')}
    rows = list(csv.DictReader(open(RESULTS, encoding='utf-8')))
    sc = collections.defaultdict(list); anchor = {}
    for r in rows:
        sc[(r['direction'], r['sample'], r['system'])].append(int(r['score'])); anchor[(r['direction'], r['sample'])] = r['anchor_sample']
    picked = sorted([k for k in anchor if len(sc[k + ('gt',)]) >= MIN_RATERS], key=lambda k: (k[0], -len(sc[k + ('gt',)]), k[1]))
    # metrics.csv: keep whatever was typed by hand
    mpath = f'{HERE}/metrics.csv'; old = {}
    if os.path.exists(mpath):
        old = {(r['direction'], r['sample'], r['system']): r for r in csv.DictReader(open(mpath, encoding='utf-8'))}
    out = []
    for d, s in picked:
        for sysk in SYSTEMS[d]:
            v = sc[(d, s, sysk)]; o = old.get((d, s, sysk), {})
            row = {'direction': d, 'sample': s, 'system': sysk, 'raters_mean': f'{st.mean(v):.1f}', 'raters_sd': f'{st.stdev(v):.1f}', 'raters_n': len(v),
                   'raters_scores': ' '.join(map(str, sorted(v)))}
            for c in MANUAL: row[c] = (o.get(c) or o.get(c.replace('judge_', 'geval_')) or '').strip()
            out.append(row)
    with open(mpath, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, COLS); w.writeheader(); w.writerows(out)
    # audio
    if '--no-audio' not in sys.argv:
        for d, s in picked:
            encode(f"{FULL}/media/{s}/{INPUT[d]}.wav", f'{HERE}/audio/{d}_{s}_input.mp3')
            for sysk in SYSTEMS[d]:
                src_id = anchor[(d, s)] if sysk == 'anchor' else s
                encode(f"{FULL}/media/{src_id}/{CLIP[(d, sysk)]}.wav", f'{HERE}/audio/{d}_{s}_{sysk}.mp3')
    for p in PAIRS:
        if '--no-audio' not in sys.argv:
            encode(f"{FULL}/media/{p}/reference_audio.wav", f'{HERE}/audio/pair_{p}_audio.mp3')
            encode(f"{FULL}/media/{p}/reference_speech.wav", f'{HERE}/audio/pair_{p}_speech.mp3')
    # examples.csv: one explanation per example, typed by hand and kept across runs
    epath = f'{HERE}/examples.csv'; eold = {}
    if os.path.exists(epath):
        eold = {(r['direction'], r['sample']): r['explanation'] for r in csv.DictReader(open(epath, encoding='utf-8'))}
    with open(epath, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f); w.writerow(['direction', 'sample', 'input', 'explanation'])
        for d, s in picked:
            w.writerow([d, s, meta[s]['audio_caption'] if d == 'a2s' else meta[s]['speech_text'], eold.get((d, s), '').strip()])
    # overall listening-test table (all rated pages, not only the ones shown)
    def ci(v):
        return [round(st.mean(v), 1), round(1.98 * st.stdev(v) / math.sqrt(len(v)), 1), len(v)]
    bysys = collections.defaultdict(list)
    for r in rows: bysys[(r['direction'], r['system'])].append(int(r['score']))
    num = lambda x: (float(x) if x not in ('', None) else None)
    examples = []
    by = collections.defaultdict(list)
    for r in out: by[(r['direction'], r['sample'])].append(r)
    for d, s in picked:
        m = meta[s]; a = meta[anchor[(d, s)]]
        examples.append({'dir': d, 'id': s, 'caption': m['audio_caption'], 'text': m['speech_text'],
            'anchorCaption': a['audio_caption'], 'anchorText': a['speech_text'], 'explain': eold.get((d, s), '').strip(),
            'systems': [{'k': r['system'], 'mean': float(r['raters_mean']), 'sd': float(r['raters_sd']), 'n': int(r['raters_n']),
                         'scores': [int(x) for x in r['raters_scores'].split()],
                         'judge': {k: num(r['judge_' + k]) for k in ('overall', 'ms', 'pq', 'sp', 'cd', 'fit')},
                         'utmos': num(r['utmos']), 'dnsmos': num(r['dnsmos']), 'note': r['what_goes_wrong']} for r in by[(d, s)]]})
    data = {'raters': len({r['participant'] for r in rows}),
            'overall': {d: {k: ci(bysys[(d, k)]) for k in SYSTEMS[d]} for d in SYSTEMS}, 'examples': examples,
            'pairs': [{'id': p, 'caption': meta[p]['audio_caption'], 'text': meta[p]['speech_text'], 'why': PAIRS[p]} for p in PAIRS]}
    open(f'{HERE}/data.js', 'w', encoding='utf-8').write('window.DATA = ' + json.dumps(data, ensure_ascii=False) + ';\n')
    print(len(examples), 'examples,', len(out), 'clips; audio MB', round(sum(os.path.getsize(f'{HERE}/audio/{f}') for f in os.listdir(f'{HERE}/audio')) / 1e6, 1))

if __name__ == '__main__': main()
