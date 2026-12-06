(() => {
  'use strict';
  const data = window.PAPER_DATA;
  if (!data) return;

  const $ = sel => document.querySelector(sel);
  const $$ = sel => [...document.querySelectorAll(sel)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = v => Number.isFinite(v) ? v.toFixed(Math.abs(v) >= 10 ? 2 : 3) : '—';
  const fmt2 = v => Number.isFinite(v) ? v.toFixed(2) : '—';
  const mediaSrc = rel => rel ? `../${rel.replace(/^\.?\//, '')}` : '';

  const METRICS = {
    geval_audio_plausibility: ['G-Eval Audio', '↑', 'Listening judge mean across 5 criteria (1–5 scale) covering output quality and cross-modal alignment.'],
    utmos: ['UTMOS', '↑', 'Reference-free neural MOS predictor for speech naturalness (model score, not human listening).'],
    dnsmos: ['DNSMOS', '↑', 'Reference-free neural speech perceptual quality predictor (P.808/P.835 family).'],
    fad: ['FAD', '↓', 'Fréchet Audio Distance between reference and generated audio feature distributions across the test corpus.'],
    kad: ['KAD', '↓', 'Kernel Audio Distance between reference and generated audio distributions across the test corpus.'],
    inception_score: ['Inception Score', '↑', 'PANNs classifier confidence and semantic class diversity across generated environmental audio.'],
  };
  const METRIC_ORDER = {
    a2s: ['geval_audio_plausibility', 'utmos', 'dnsmos'],
    s2a: ['geval_audio_plausibility', 'fad', 'kad', 'inception_score'],
  };

  const CRIT_NAMES = {
    target_modality_success: 'Target Modality',
    perceptual_audio_quality: 'Perceptual Quality',
    scenario_plausibility: 'Scenario Plausibility',
    controlled_detail: 'Controlled Detail',
    expressive_delivery_fit: 'Expressive Delivery',
    contextual_acoustic_fit: 'Contextual Acoustic Fit',
  };
  const CRIT_SHORT = {
    target_modality_success: 'MS',
    perceptual_audio_quality: 'PQ',
    scenario_plausibility: 'SP',
    controlled_detail: 'CD',
    expressive_delivery_fit: 'EF',
    contextual_acoustic_fit: 'AF',
  };
  const QUALITY_CRITS = ['target_modality_success', 'perceptual_audio_quality'];
  const ALIGN_CRITS = dir => ['scenario_plausibility', 'controlled_detail', dir === 'a2s' ? 'expressive_delivery_fit' : 'contextual_acoustic_fit'];
  const criteriaFor = dir => data.geval.criterionOrder?.[dir] || [...QUALITY_CRITS, ...ALIGN_CRITS(dir)];
  const usesInput = (dir, key) => !['perceptual_audio_quality'].includes(key) && !(dir === 's2a' && key === 'target_modality_success');

  // Hand-verified, data-backed listening clusters (every ID verified in site-data.js)
  const CLUSTERS = [
    {
      id: 'strong_both',
      label: 'Strong Overall',
      tone: 'strong',
      defaultDirection: 'a2s',
      tagline: 'End-to-end succeeds in both directions',
      description: 'Pairs where direct SpeechAudioLM achieves 4.8–5.0 / 5 G-Eval in BOTH Audio→Speech and Speech→Audio — showing coherent bidirectional generation without intermediate text.',
      items: [
        { id: '35r9Zwy0XX0', note: 'Horse trotting — 5.00 in both A2S (hier.) and S2A.' },
        { id: 'EyiYrffEcac', note: 'Loud snoring — 5.00 in both directions; beats S2A cascade (2.20) & A2S flat (3.00).' },
        { id: 'dtKtO5rBadE', note: 'Bus accelerating & horn — 5.00 in both directions; beats A2S cascade (4.60), DNSMOS 3.41.' },
        { id: '2ubvt7wMIug', note: 'Heavy drilling — 5.00 in both directions; beats A2S cascade (4.40), DNSMOS 3.40.' },
        { id: 'Zr6dRBDOlv8', note: 'Pigeons cooing outdoors — 4.80 A2S hier. and 5.00 S2A.' },
        { id: 'SwT4dEXX96g', note: 'Duck quacking continuously — 4.80 A2S hier. and 5.00 S2A.' },
      ],
    },
    {
      id: 's2a_wins',
      label: 'S2A · E2E Wins',
      tone: 'teal',
      defaultDirection: 's2a',
      tagline: 'Direct Speech→Audio beats the 70B text cascade',
      description: 'Examples where direct acoustic conditioning preserves paralinguistic cues (tone, pacing, urgency) and realistic environmental acoustics better than Whisper → Llama 3.3 70B → Audio-Omni.',
      items: [
        { id: 'hdPITacP_pg', note: 'Direct 5.00 vs Cascade 1.20 (+3.80) — quiet clock ticking while trying to sleep.' },
        { id: 'ZU23IexLPSk', note: 'Direct 5.00 vs Cascade 2.20 (+2.80) — bathroom / freshening up scene.' },
        { id: 'EyiYrffEcac', note: 'Direct 5.00 vs Cascade 2.20 (+2.80) — annoyed speaker asking someone to stop snoring.' },
        { id: '4eRNFP10zjk', note: 'Direct 5.00 vs Cascade 2.20 (+2.80) — buzzing fly interrupting piano playing.' },
        { id: 'uTOrHGJQfqQ', note: 'Direct 3.80 vs Cascade 1.60 (+2.20) — parent comforting a crying child.' },
        { id: 'HFJOa3zkozI', note: 'Direct 4.20 vs Cascade 1.80 (+2.40) — waiting beside a steady ticking machine.' },
        { id: 'audddexOQXE', note: 'Direct 4.20 vs Cascade 2.20 (+2.00) — kitchen scene with soup boiling.' },
      ],
    },
    {
      id: 'a2s_strong',
      label: 'A2S · E2E Highlights',
      tone: 'strong',
      defaultDirection: 'a2s',
      tagline: 'Grounded, clear speech directly from ambient scenes',
      description: 'Audio→Speech clips where the direct model (CLAP → Acoustic Content LM → AudioLDM) produces situated, responsive speech with top G-Eval (5.00) and strong DNSMOS (3.29–3.41).',
      items: [
        { id: 'dtKtO5rBadE', note: 'E2E hier. 5.00 (UTMOS 2.15, DNSMOS 3.41) — bus accelerating and horn blowing.' },
        { id: '1knxbrHS1xI', note: 'E2E hier. 5.00 (UTMOS 2.34, DNSMOS 3.32) — beeping followed by silence.' },
        { id: '5sua5l4L19Y', note: 'E2E hier. 5.00 (UTMOS 1.99, DNSMOS 3.29) — wind and crashing waves.' },
        { id: 'CFbSuZdATdM', note: 'E2E hier. 5.00 & flat 5.00 (DNSMOS 3.35) — high-action soundscape.' },
        { id: 'Fdb3UCmDXI4', note: 'E2E hier. 5.00 & flat 4.80 (DNSMOS 3.30) — railroad track and train horn.' },
        { id: '4AaY8e2SDgE', note: 'E2E hier. 5.00 (DNSMOS 3.33) — car racing away with skidding tires.' },
      ],
    },
    {
      id: 'hier_vs_flat',
      label: 'Hier. vs Flat (A2S)',
      tone: 'strong',
      defaultDirection: 'a2s',
      tagline: 'Audible impact of coarse-to-fine planning',
      description: 'Side-by-side contrasts between hierarchical (E2E hier.) and flat (E2E base) acoustic content LMs on the same renderer — including one honest reverse case where flat wins.',
      items: [
        { id: 'Nx7jrBIvxw4', note: 'Hier. 4.40 (SP 5) vs Flat 2.20 (SP 1) — gentle water splashing & baby breathing.' },
        { id: 'WgVp4p_LwLY', note: 'Hier. 4.60 (SP 5) vs Flat 2.40 (SP 2) — bell sounding off.' },
        { id: '0CPR0THxzhk', note: 'Hier. 4.80 (SP 5) vs Flat 2.80 (SP 2) — small motor humming.' },
        { id: 'EyiYrffEcac', note: 'Hier. 5.00 (SP 5) vs Flat 3.00 (SP 1) — loud snoring scene.' },
        { id: 'HIn9yehxHUA', note: 'Hier. 4.20 vs Flat 2.40 — creaking door closing.' },
        { id: '4eRNFP10zjk', note: 'Reverse case: Flat 5.00 beats Hier. 2.40 — loud buzzing with piano music.' },
      ],
    },
    {
      id: 'geval_failures',
      label: 'Low G-Eval / Failures',
      tone: 'low',
      defaultDirection: 'a2s',
      tagline: 'Context mismatches, weak delivery & honest failures',
      description: 'Low-scoring outputs across both directions — showing where direct E2E misreads the scene, lacks expressive fit, or where even the 70B cascade struggles. Switch A2S/S2A to inspect both.',
      items: [
        { id: 'tcXMUE7Yw0Y', note: 'A2S both E2E low (hier. 2.40, flat 2.40; SP 2, EF 2) — subtle crumpling sound.' },
        { id: 'aSheN1oz4Io', note: 'A2S hier. 2.60 (SP 1, EF 2) — applause clapping; weak contextual grounding.' },
        { id: 'MZEM-5KUbVc', dir: 's2a', note: 'S2A direct fails (1.60, SP 1) while Cascade succeeds (4.40, SP 5) — party scene.' },
        { id: '0z5TRiOKlX4', dir: 's2a', note: 'S2A both systems fail (Direct 2.00, Cascade 1.80; SP 1) — ambiguous speech.' },
        { id: 'HFJOa3zkozI', note: 'A2S hier. 2.40 (SP 2, EF 2) — ticking machine (note: S2A direct scores 4.20!).' },
        { id: 'cr01mzKDgBY', note: 'A2S hier. 2.80 (SP 2, EF 2) — splashing & pig oinking.' },
      ],
    },
    {
      id: 'objective_low',
      label: 'Low UTMOS / DNSMOS',
      tone: 'low',
      defaultDirection: 'a2s',
      tagline: 'Failures & metric tensions beyond G-Eval',
      description: 'A2S outputs with the lowest objective speech quality scores (UTMOS down to 0.78, DNSMOS down to 2.66) — illustrating vocoder artifacts, trailing silence effects on UTMOS, and where objective metrics diverge from G-Eval.',
      items: [
        { id: '2AQ4CPltrT8', note: 'Lowest UTMOS (0.78) & low DNSMOS (2.87), G-Eval 3.20 — multiple bells ringing.' },
        { id: 'NH8idzV1xA8', note: 'Lowest DNSMOS (2.66) & low UTMOS (1.05), G-Eval 3.40 — basketball & yelling.' },
        { id: '7tVFGG5Z2dA', note: 'Metric tension: UTMOS 0.90 & DNSMOS 2.70 despite G-Eval 5.00 — dog barking.' },
        { id: 'Zr6dRBDOlv8', note: 'Low DNSMOS (2.73) & UTMOS (1.14) despite strong G-Eval (4.80) — pigeons cooing.' },
        { id: 'HIn9yehxHUA', note: 'Low DNSMOS (2.86) & UTMOS (1.13), G-Eval 4.20 — creaking door.' },
      ],
    },
    {
      id: 'all',
      label: 'All 100 Pairs',
      tone: 'neutral',
      defaultDirection: 'a2s',
      tagline: 'Complete searchable test subset',
      description: 'Every one of the 100 shared clean-v2 test IDs (50 female / 50 male reference speakers, 7 recordings per ID, 2,500 saved judge prompts). Search by caption, transcript, or ID.',
      items: [],
    },
  ];

  // Global single-audio playback guard
  function bindExclusiveAudio(root = document) {
    const players = [...root.querySelectorAll('audio')];
    players.forEach(a => {
      if (a.dataset.boundAudio) return;
      a.dataset.boundAudio = '1';
      a.addEventListener('play', () => {
        $$('audio').forEach(other => { if (other !== a && !other.paused) other.pause(); });
      });
    });
  }

  // Prompt modal helper
  const dialog = $('#prompt-dialog');
  if (dialog) {
    $('#close-prompt-dialog')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-open-prompt]');
      if (!btn) return;
      const { openPrompt: key, promptDir: dir, promptSample: sid, promptSys: sys } = btn.dataset;
      const item = sid
        ? data.samples.find(s => s.sample_id === sid)?.judgments?.[dir]?.[sys]?.criteria?.[key]
        : data.geval.prompts?.[dir]?.[key];
      const text = item?.prompt || item?.text;
      if (!text) return;
      $('#prompt-dialog-title').textContent = `${CRIT_NAMES[key] || key} · ${dir === 'a2s' ? 'Audio → Speech' : 'Speech → Audio'}`;
      $('#prompt-dialog-text').textContent = text;
      dialog.showModal();
    });
  }

  function promptBtn(dir, key, sid = '', sys = '', label = 'View full prompt') {
    return `<button type="button" class="btn subtle" data-open-prompt="${key}" data-prompt-dir="${dir}" data-prompt-sample="${esc(sid)}" data-prompt-sys="${sys}">${label}</button>`;
  }

  let tipSeq = 0;
  function metricTip(key) {
    const [name, arrow, def] = METRICS[key];
    const id = `mtip-${++tipSeq}`;
    return `<span class="metric-tip"><button type="button" aria-describedby="${id}">${esc(name)} <span aria-hidden="true">${arrow}</span></button><span class="tooltip" role="tooltip" id="${id}">${esc(def)} ${arrow === '↑' ? 'Higher' : 'Lower'} is better.</span></span>`;
  }

  function scoreClass(v) {
    if (!Number.isFinite(v)) return 'mid';
    if (v >= 4) return 'high';
    if (v >= 3) return 'mid';
    return 'low';
  }

  function renderBenchmarkTable(dir) {
    const block = data.benchmarks[dir];
    if (!block) return '';
    const cols = METRIC_ORDER[dir];
    return `<div class="table-wrap"><table><thead><tr><th scope="col">System</th>${cols.map(m => `<th scope="col">${metricTip(m)}</th>`).join('')}</tr></thead><tbody>${block.systems.map(sys => {
      return `<tr><th scope="row">${esc(sys.name)}<span class="cell-sub">${esc(sys.detail)}</span></th>${cols.map(m => `<td><span class="cell-strong">${fmt(sys.scores[m])}</span></td>`).join('')}</tr>`;
    }).join('')}</tbody></table></div><p class="small-note">${esc(block.note)}</p>`;
  }

  function renderGevalTable(dir) {
    const block = data.geval.summary?.[dir];
    if (!block) return '';
    const order = criteriaFor(dir);
    return `<div class="table-wrap"><table><thead><tr><th scope="col">System</th>${order.map(k => `<th scope="col"><abbr title="${esc(CRIT_NAMES[k])}">${CRIT_SHORT[k]}</abbr></th>`).join('')}<th scope="col">Overall</th></tr></thead><tbody>${block.systems.map(sys => {
      return `<tr><th scope="row">${esc(sys.name)}<span class="cell-sub">${esc(sys.detail || '')}</span></th>${order.map(k => {
        const val = sys.criteria[k]?.mean;
        const pct = Number.isFinite(val) ? Math.max(0, Math.min(100, (val / 5) * 100)) : 0;
        return `<td>${fmt(val)}<span class="mini-bar"><span style="width:${pct.toFixed(1)}%"></span></span></td>`;
      }).join('')}<td><span class="cell-strong">${fmt(sys.mean)}</span></td></tr>`;
    }).join('')}</tbody></table></div>`;
  }

  function renderMismatchVisual(dir) {
    const block = data.geval.matchedMismatch?.[dir];
    if (!block) return '';
    const crits = ALIGN_CRITS(dir);
    const pqM = block.scores.matched.perceptual_audio_quality;
    const pqMis = block.scores.mismatched.perceptual_audio_quality;
    return `<div class="bar-card">
      <div class="task-card-top" style="margin-bottom:12px">
        <span class="dir-pill ${dir === 's2a' ? 's2a' : ''}">${dir === 'a2s' ? 'Audio → Speech' : 'Speech → Audio'}</span>
        <span class="small-note">120 matched vs 120 mismatched GT pairs</span>
      </div>
      ${crits.map(k => {
        const m = block.scores.matched[k];
        const mis = block.scores.mismatched[k];
        const delta = m - mis;
        return `<div style="margin-bottom:12px">
          <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:13px;margin-bottom:3px">
            <strong>${esc(CRIT_NAMES[k])}</strong>
            <span class="delta-pill">−${fmt2(delta)} when mismatched</span>
          </div>
          <div class="bar-row" style="padding:3px 0"><span class="bar-label">Matched pair</span><span class="bar-track"><span class="bar-fill ${dir === 's2a' ? 'teal' : ''}" style="width:${(m / 5 * 100).toFixed(1)}%"></span></span><span class="bar-val">${fmt2(m)}</span></div>
          <div class="bar-row" style="padding:3px 0"><span class="bar-label">Mismatched pair</span><span class="bar-track"><span class="bar-fill muted" style="width:${(mis / 5 * 100).toFixed(1)}%"></span></span><span class="bar-val">${fmt2(mis)}</span></div>
        </div>`;
      }).join('')}
      <p class="small-note" style="margin:10px 0 0;padding-top:10px;border-top:1px solid var(--line)">Control check — Output-only <strong>Perceptual Quality (PQ)</strong> stays stable because the output recording itself is unchanged: matched <strong>${fmt2(pqM)}</strong> vs mismatched <strong>${fmt2(pqMis)}</strong>.</p>
    </div>`;
  }

  // ==================== 1. HOMEPAGE STORY WIDGETS ====================
  const heroPairs = $('#hero-task-pairs');
  if (heroPairs) {
    const sA2s = data.samples.find(s => s.sample_id === 'dtKtO5rBadE') || data.samples[0];
    const sS2a = data.samples.find(s => s.sample_id === 'hdPITacP_pg') || data.samples[1] || data.samples[0];
    const renderHeroCard = (dir, s) => {
      const isA2s = dir === 'a2s';
      const inRole = isA2s ? ['Environmental Audio', s.files.reference_audio, s.audio_caption] : ['Situated Speech', s.files.reference_speech, s.speech_text];
      const outRole = isA2s ? ['Direct E2E Speech (hier.)', s.files.a2s_model_b, `G-Eval ${fmt2(s.judgments?.a2s?.ours?.score)} / 5 · DNSMOS ${fmt2(s.scores?.a2s?.ours?.dnsmos)}`] : ['Direct E2E Audio (ours)', s.files.s2a_ours, `G-Eval ${fmt2(s.judgments?.s2a?.ours?.score)} / 5 (Cascade: ${fmt2(s.judgments?.s2a?.cascade?.score)})`];
      return `<article class="task-card ${isA2s ? '' : 's2a'}">
        <div class="task-card-top">
          <span class="dir-pill ${isA2s ? '' : 's2a'}">${isA2s ? 'Audio → Speech' : 'Speech → Audio'}</span>
          <span class="small-note">Test ID <code>${esc(s.sample_id)}</code></span>
        </div>
        <h3>${isA2s ? 'Hear an acoustic scene → speak in character' : 'Hear situated speech → synthesize its soundscape'}</h3>
        <div class="audio-slot">
          <div class="audio-slot-head"><span class="slot-role">Input</span><strong>${inRole[0]}</strong></div>
          <audio controls preload="none" src="${esc(mediaSrc(inRole[1]))}"></audio>
          <p class="slot-text">${esc(inRole[2])}</p>
        </div>
        <div class="slot-connector" aria-hidden="true">↓ direct end-to-end generation</div>
        <div class="audio-slot">
          <div class="audio-slot-head"><span class="slot-role">Model Output</span><strong>${outRole[0]}</strong></div>
          <audio controls preload="none" src="${esc(mediaSrc(outRole[1]))}"></audio>
          <p class="slot-text">${esc(outRole[2])}</p>
        </div>
        <a class="text-link" href="examples.html?cluster=${isA2s ? 'a2s_strong' : 's2a_wins'}&direction=${dir}&sample=${esc(s.sample_id)}" style="margin-top:auto">Compare with reference &amp; cascade →</a>
      </article>`;
    };
    heroPairs.innerHTML = renderHeroCard('a2s', sA2s) + renderHeroCard('s2a', sS2a);
    bindExclusiveAudio(heroPairs);
  }

  const homeDatasetSample = $('#home-dataset-sample');
  if (homeDatasetSample) {
    const s = data.samples.find(x => x.sample_id === '35r9Zwy0XX0') || data.samples[0];
    homeDatasetSample.innerHTML = `<div class="pair-grid" style="margin-top:16px">
      <div class="audio-slot">
        <div class="audio-slot-head"><span class="slot-role">AudioCaps Scene</span><strong>Environmental Audio</strong></div>
        <audio controls preload="none" src="${esc(mediaSrc(s.files.reference_audio))}"></audio>
        <p class="slot-text"><strong>Caption:</strong> ${esc(s.audio_caption)}</p>
      </div>
      <div class="audio-slot">
        <div class="audio-slot-head"><span class="slot-role">Synthesized Utterance · ${esc(s.speaker_gender)}, ${esc(s.speaker_emotion)}</span><strong>Paired Speech</strong></div>
        <audio controls preload="none" src="${esc(mediaSrc(s.files.reference_speech))}"></audio>
        <p class="slot-text"><strong>Transcript:</strong> “${esc(s.speech_text)}”</p>
      </div>
    </div>
    <p class="small-note" style="margin:12px 0 0"><strong>Pairing rationale (saved dataset metadata):</strong> ${esc(s.reasoning)}</p>`;
    bindExclusiveAudio(homeDatasetSample);
  }

  const homeMismatch = $('#home-mismatch-preview');
  if (homeMismatch) {
    homeMismatch.innerHTML = `<div class="pair-grid" style="margin-top:18px">${renderMismatchVisual('a2s')}${renderMismatchVisual('s2a')}</div>`;
  }

  const homeClusterGrid = $('#home-cluster-grid');
  if (homeClusterGrid) {
    const tagTone = t => t === 'low' ? 'low' : t === 'teal' ? 'teal' : '';
    const cardTone = t => t === 'low' ? 'failure' : t === 'teal' ? 'win' : 'strong';
    homeClusterGrid.innerHTML = CLUSTERS.filter(c => c.id !== 'all').map(c => `
      <a class="cluster-card ${cardTone(c.tone)}" href="examples.html?cluster=${c.id}&direction=${c.defaultDirection}">
        <span class="cluster-tag ${tagTone(c.tone)}">${esc(c.label)} · ${c.items.length} clips</span>
        <h3>${esc(c.tagline)}</h3>
        <p>${esc(c.description)}</p>
        <span class="cluster-foot">Listen to cluster →</span>
      </a>
    `).join('');
  }

  // ==================== 2. DATASET DEEP-DIVE PAGE ====================
  const datasetPairBrowser = $('#dataset-pair-browser');
  if (datasetPairBrowser) {
    const showcaseIds = ['O65SUasuskg', '35r9Zwy0XX0', 'EyiYrffEcac', 'dtKtO5rBadE', 'uTOrHGJQfqQ', '5sua5l4L19Y'];
    let curId = showcaseIds[0];
    function renderDatasetPair() {
      const s = data.samples.find(x => x.sample_id === curId) || data.samples[0];
      datasetPairBrowser.innerHTML = `
        <div class="pill-bar" role="group" aria-label="Choose a dataset pair">
          ${showcaseIds.map(id => {
            const item = data.samples.find(x => x.sample_id === id);
            if (!item) return '';
            const shortCap = item.audio_caption.length > 34 ? item.audio_caption.slice(0, 34) + '…' : item.audio_caption;
            return `<button type="button" class="pill-btn" data-ds-id="${id}" aria-pressed="${id === curId}">${esc(shortCap)}</button>`;
          }).join('')}
        </div>
        <div class="stage-card">
          <div class="task-card-top" style="margin-bottom:14px">
            <span class="eyebrow" style="margin:0">Test pair · ${esc(s.sample_id)}</span>
            <span class="small-note">Reference speaker: <strong>${esc(s.speaker_gender)}</strong> · Emotion: <strong>${esc(s.speaker_emotion)}</strong></span>
          </div>
          <div class="pair-grid" style="margin-top:0">
            <div class="audio-slot">
              <div class="audio-slot-head"><span class="slot-role">Environmental Audio</span><strong>AudioCaps Clip</strong></div>
              <audio controls preload="none" src="${esc(mediaSrc(s.files.reference_audio))}"></audio>
              <p class="slot-text"><strong>Caption:</strong> ${esc(s.audio_caption)}</p>
            </div>
            <div class="audio-slot">
              <div class="audio-slot-head"><span class="slot-role">Situated Speech</span><strong>XTTS-v2 Reference</strong></div>
              <audio controls preload="none" src="${esc(mediaSrc(s.files.reference_speech))}"></audio>
              <p class="slot-text"><strong>Transcript:</strong> “${esc(s.speech_text)}”</p>
            </div>
          </div>
          <div class="feedback-box" style="margin-top:14px">
            <strong>Saved Pairing Rationale (Qwen3-32B metadata)</strong>
            ${esc(s.reasoning)}
          </div>
          <div class="btn-row" style="margin-top:14px">
            <a class="btn subtle" href="examples.html?cluster=all&direction=a2s&sample=${esc(s.sample_id)}">Compare model outputs on this pair →</a>
          </div>
        </div>`;
      bindExclusiveAudio(datasetPairBrowser);
      $$('[data-ds-id]').forEach(b => b.addEventListener('click', () => { curId = b.dataset.dsId; renderDatasetPair(); }));
    }
    renderDatasetPair();
  }

  // ==================== 3. G-EVAL DEEP-DIVE PAGE ====================
  if ($('#geval-table-a2s')) $('#geval-table-a2s').innerHTML = renderGevalTable('a2s');
  if ($('#geval-table-s2a')) $('#geval-table-s2a').innerHTML = renderGevalTable('s2a');
  if ($('#geval-mismatch-full')) {
    $('#geval-mismatch-full').innerHTML = `<div class="pair-grid" style="margin-top:16px">${renderMismatchVisual('a2s')}${renderMismatchVisual('s2a')}</div>`;
  }

  const promptExplorer = $('#geval-prompt-explorer');
  if (promptExplorer) {
    let pDir = 'a2s';
    let pCrit = 'scenario_plausibility';
    function renderPromptExplorer() {
      const crits = criteriaFor(pDir);
      if (!crits.includes(pCrit)) pCrit = crits[0];
      const item = data.geval.prompts?.[pDir]?.[pCrit];
      const rubric = [...(item?.text || '').matchAll(/^Score ([1-5]): (.+)$/gm)];
      const isQuality = QUALITY_CRITS.includes(pCrit);
      promptExplorer.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
          <div class="segmented" role="group" aria-label="Prompt direction">
            <button type="button" data-pdir="a2s" aria-pressed="${pDir === 'a2s'}">Audio → Speech</button>
            <button type="button" data-pdir="s2a" aria-pressed="${pDir === 's2a'}">Speech → Audio</button>
          </div>
          <span class="small-note">Judge: <strong>Qwen3-Omni-30B-A3B-Instruct</strong> (listens to audio only — no captions or transcripts)</span>
        </div>
        <div class="prompt-shell">
          <div class="prompt-tabs" role="group" aria-label="Select criterion">
            ${crits.map(k => `<button type="button" data-pcrit="${k}" aria-pressed="${k === pCrit}"><span>${esc(CRIT_NAMES[k])}</span><span class="crit-code">${CRIT_SHORT[k]}</span></button>`).join('')}
          </div>
          <div class="prompt-panel">
            <div class="task-card-top" style="margin-bottom:8px">
              <span class="cluster-tag ${isQuality ? 'teal' : ''}">${isQuality ? 'Pillar 1 · Output Quality' : 'Pillar 2 · Cross-Modal Alignment'}</span>
              <span class="scope-chip">Judge hears: ${usesInput(pDir, pCrit) ? 'Input + Output' : 'Output only'}</span>
            </div>
            <h3 style="font-size:21px;margin:6px 0 8px">${esc(CRIT_NAMES[pCrit])} (${CRIT_SHORT[pCrit]})</h3>
            <p class="muted" style="margin-bottom:14px">${esc(data.geval.criteria[pCrit])}</p>
            <h4>1–5 Scoring Rubric</h4>
            <ol class="rubric-list">${rubric.map(([, sc, txt]) => `<li><strong>${sc}</strong><span>${esc(txt)}</span></li>`).join('')}</ol>
            ${promptBtn(pDir, pCrit, '', '', 'Open full judge prompt')}
          </div>
        </div>`;
      $$('[data-pdir]').forEach(b => b.addEventListener('click', () => {
        const idx = criteriaFor(pDir).indexOf(pCrit);
        pDir = b.dataset.pdir;
        pCrit = criteriaFor(pDir)[idx] || criteriaFor(pDir)[0];
        renderPromptExplorer();
      }));
      $$('[data-pcrit]').forEach(b => b.addEventListener('click', () => { pCrit = b.dataset.pcrit; renderPromptExplorer(); }));
    }
    renderPromptExplorer();
  }

  const critDemoArea = $('#geval-criterion-demos');
  if (critDemoArea) {
    let dDir = 'a2s';
    let dCrit = 'scenario_plausibility';
    function getCandidates(dir, key) {
      const files = dir === 'a2s'
        ? { ours: 'a2s_model_b', flat: 'a2s_model_a', cascade: 'a2s_cascaded' }
        : { ours: 's2a_ours', cascade: 's2a_cascaded' };
      return data.samples.flatMap(s => Object.entries(files).map(([sys, fkey]) => ({
        sample: s,
        system: sys,
        input: s.files[dir === 'a2s' ? 'reference_audio' : 'reference_speech'],
        output: s.files[fkey],
        item: s.judgments?.[dir]?.[sys]?.criteria?.[key],
      }))).filter(r => Number.isFinite(r.item?.score) && r.input && r.output);
    }
    function renderCritDemos() {
      const crits = criteriaFor(dDir);
      if (!crits.includes(dCrit)) dCrit = crits[0];
      const rows = getCandidates(dDir, dCrit).sort((a, b) => a.item.score - b.item.score || a.sample.sample_id.localeCompare(b.sample.sample_id));
      const low = rows[0];
      const high = rows[rows.length - 1];
      const sysName = id => data.benchmarks[dDir].systems.find(s => s.id === id)?.name || id;
      const card = (row, kind) => {
        if (!row) return '';
        const isHigh = kind === 'high';
        return `<article class="demo-card ${kind}">
          <div class="demo-head">
            <span class="cluster-tag ${isHigh ? 'teal' : 'low'}">${isHigh ? 'High-scoring example' : 'Low-scoring example'}</span>
            <span class="score-badge ${scoreClass(row.item.score)}">${row.item.score} / 5</span>
          </div>
          <p class="small-note" style="margin:0"><strong>${esc(sysName(row.system))}</strong> · Test ID <code>${esc(row.sample.sample_id)}</code></p>
          <div class="demo-audio">
            <label>Input (${dDir === 'a2s' ? 'Environmental Audio' : 'Speech'})</label>
            <audio controls preload="none" src="${esc(mediaSrc(row.input))}"></audio>
            <p class="slot-text">${esc(dDir === 'a2s' ? row.sample.audio_caption : `“${row.sample.speech_text}”`)}</p>
            <label>Generated Output (${esc(sysName(row.system))})</label>
            <audio controls preload="none" src="${esc(mediaSrc(row.output))}"></audio>
          </div>
          <div class="feedback-box">
            <strong>Judge Feedback (${esc(CRIT_NAMES[dCrit])})</strong>
            ${esc(row.item.feedback || 'Feedback unavailable.')}
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:auto">
            ${promptBtn(dDir, dCrit, row.sample.sample_id, row.system, 'Read exact prompt')}
            <a class="text-link" style="font-size:12.5px" href="examples.html?cluster=all&direction=${dDir}&sample=${esc(row.sample.sample_id)}&system=${row.system}&criterion=${dCrit}">Open all 5 scores →</a>
          </div>
        </article>`;
      };
      critDemoArea.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:12px">
          <div class="segmented" role="group" aria-label="Demo direction">
            <button type="button" data-ddir="a2s" aria-pressed="${dDir === 'a2s'}">Audio → Speech</button>
            <button type="button" data-ddir="s2a" aria-pressed="${dDir === 's2a'}">Speech → Audio</button>
          </div>
          <span class="small-note">Showing observed range in 100-clip subset: <strong>${low?.item.score}–${high?.item.score} / 5</strong></span>
        </div>
        <div class="pill-bar" role="group" aria-label="Criterion demo selector">
          ${crits.map(k => `<button type="button" class="pill-btn" data-dcrit="${k}" aria-pressed="${k === dCrit}">${esc(CRIT_NAMES[k])} (${CRIT_SHORT[k]})</button>`).join('')}
        </div>
        <div class="demo-pair">${card(high, 'high')}${card(low, 'low')}</div>`;
      bindExclusiveAudio(critDemoArea);
      $$('[data-ddir]').forEach(b => b.addEventListener('click', () => {
        const idx = criteriaFor(dDir).indexOf(dCrit);
        dDir = b.dataset.ddir;
        dCrit = criteriaFor(dDir)[idx] || criteriaFor(dDir)[0];
        renderCritDemos();
      }));
      $$('[data-dcrit]').forEach(b => b.addEventListener('click', () => { dCrit = b.dataset.dcrit; renderCritDemos(); }));
    }
    renderCritDemos();
  }

  // ==================== 4. MODEL & RESULTS TABLES ====================
  if ($('#model-results-a2s')) $('#model-results-a2s').innerHTML = renderBenchmarkTable('a2s');
  if ($('#model-results-s2a')) $('#model-results-s2a').innerHTML = renderBenchmarkTable('s2a');
  if ($('#home-results-a2s')) $('#home-results-a2s').innerHTML = renderBenchmarkTable('a2s');
  if ($('#home-results-s2a')) $('#home-results-s2a').innerHTML = renderBenchmarkTable('s2a');

  // ==================== 5. CLUSTERED EXAMPLE EXPLORER ====================
  const explorerStage = $('#explorer-stage');
  if (explorerStage) {
    const params = new URLSearchParams(location.search);
    let clusterId = CLUSTERS.some(c => c.id === params.get('cluster')) ? params.get('cluster') : 'strong_both';
    const initCluster = CLUSTERS.find(c => c.id === clusterId);
    let direction = params.get('direction') === 's2a' ? 's2a' : (params.get('direction') === 'a2s' ? 'a2s' : initCluster.defaultDirection);
    let selectedId = params.get('sample') || '';
    let focusSys = params.get('system') || '';
    let focusCrit = params.get('criterion') || '';
    let searchQuery = params.get('q') || '';

    const searchInput = $('#explorer-search');
    if (searchInput) searchInput.value = searchQuery;

    function activeCluster() { return CLUSTERS.find(c => c.id === clusterId) || CLUSTERS[0]; }

    function currentEntries() {
      const c = activeCluster();
      const q = searchQuery.trim().toLowerCase();
      let list;
      if (c.id === 'all') {
        list = data.samples.map(s => ({ sample: s, note: '', preferredDir: null }));
      } else {
        list = c.items.map(it => {
          const s = data.samples.find(x => x.sample_id === it.id);
          return s ? { sample: s, note: it.note, preferredDir: it.dir || null } : null;
        }).filter(Boolean);
      }
      if (q) {
        list = list.filter(e => [e.sample.sample_id, e.sample.audio_caption, e.sample.speech_text, e.note].join(' ').toLowerCase().includes(q));
      }
      return list;
    }

    function syncUrl() {
      const q = new URLSearchParams({ cluster: clusterId, direction });
      if (selectedId) q.set('sample', selectedId);
      if (searchQuery.trim()) q.set('q', searchQuery.trim());
      history.replaceState(null, '', `?${q}`);
    }

    function renderSystemCard(sample, sysId) {
      const isA2s = direction === 'a2s';
      const spec = data.benchmarks[direction].systems.find(s => s.id === sysId);
      const src = sysId === 'cascade'
        ? (isA2s ? sample.files.a2s_cascaded : sample.files.s2a_cascaded)
        : sysId === 'flat' ? sample.files.a2s_model_a
        : (isA2s ? sample.files.a2s_model_b : sample.files.s2a_ours);
      const judg = sample.judgments?.[direction]?.[sysId];
      const obj = sample.scores?.[direction]?.[sysId] || {};
      const meanScore = judg?.score;

      const renderGroup = (title, keys) => `
        <div class="pillar-group-label">${title}</div>
        <div class="crit-accordion">
          ${keys.map(k => {
            const it = judg?.criteria?.[k];
            const sc = it?.score;
            const isOpen = sysId === focusSys && k === focusCrit;
            return `<details class="crit-item"${isOpen ? ' open' : ''}>
              <summary><span>${esc(CRIT_NAMES[k])} <span class="crit-code">${CRIT_SHORT[k]}</span></span><span class="crit-score s-${scoreClass(sc)}">${Number.isFinite(sc) ? `${sc}/5` : '—'}</span></summary>
              <div class="crit-body">
                <p>${esc(it?.feedback || 'Feedback unavailable.')}</p>
                ${it?.prompt ? promptBtn(direction, k, sample.sample_id, sysId, 'Read full prompt') : ''}
              </div>
            </details>`;
          }).join('')}
        </div>`;

      return `<article class="sys-card" data-sys="${sysId}">
        <div class="sys-head">
          <div>
            <span class="small-note" style="font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;font-weight:700">${sysId === 'cascade' ? 'Text Cascade' : 'Direct End-to-End'}</span>
            <h3>${esc(spec?.name || sysId)}</h3>
            <p class="sys-sub">${esc(spec?.detail || '')}</p>
          </div>
          <span class="score-badge ${scoreClass(meanScore)}">${fmt2(meanScore)}</span>
        </div>
        <audio controls preload="none" src="${esc(mediaSrc(src))}"></audio>
        ${renderGroup('Output Quality', QUALITY_CRITS)}
        ${renderGroup('Cross-Modal Alignment', ALIGN_CRITS(direction))}
        ${Object.keys(obj).length ? `<div class="obj-strip">${Object.entries(obj).map(([k, v]) => `<div><span>${METRICS[k]?.[0] || k}</span><strong>${fmt(v)}</strong></div>`).join('')}</div>` : ''}
      </article>`;
    }

    function renderExplorer() {
      $$('audio').forEach(a => a.pause());
      const c = activeCluster();
      const entries = currentEntries();
      if (!entries.some(e => e.sample.sample_id === selectedId)) {
        selectedId = entries[0]?.sample.sample_id || '';
      }
      const activeEntry = entries.find(e => e.sample.sample_id === selectedId);
      const activeIdx = entries.indexOf(activeEntry);

      // Cluster pill bar
      const pills = $('#cluster-pills');
      if (pills) {
        pills.innerHTML = CLUSTERS.map(cl => {
          const cnt = cl.id === 'all' ? data.samples.length : cl.items.length;
          const failCls = cl.tone === 'low' ? ' failure-pill' : '';
          return `<button type="button" class="pill-btn${failCls}" data-cluster="${cl.id}" aria-pressed="${cl.id === clusterId}">${esc(cl.label)}<span class="pill-count">${cnt}</span></button>`;
        }).join('');
        $$('[data-cluster]').forEach(b => b.addEventListener('click', () => {
          clusterId = b.dataset.cluster;
          const nextCl = activeCluster();
          if (nextCl.id !== 'all') direction = nextCl.defaultDirection;
          selectedId = '';
          focusSys = '';
          focusCrit = '';
          renderExplorer();
        }));
      }

      // Direction toggle buttons
      $$('[data-ex-dir]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.exDir === direction)));

      // Cluster context banner
      const banner = $('#cluster-banner');
      if (banner) {
        const cls = c.tone === 'low' ? ' low' : c.tone === 'teal' ? ' teal' : '';
        banner.className = `cluster-banner${cls}`;
        banner.innerHTML = `<div><strong>${esc(c.label)} — ${esc(c.tagline)}</strong><p>${esc(c.description)}</p></div><span class="small-note" style="white-space:nowrap">${entries.length} ${entries.length === 1 ? 'clip' : 'clips'} shown</span>`;
      }

      // Sidebar list
      const railList = $('#explorer-rail-list');
      const railCount = $('#explorer-count');
      if (railCount) railCount.textContent = `${entries.length} clip${entries.length === 1 ? '' : 's'}`;
      if (railList) {
        railList.innerHTML = entries.map((e, i) => {
          const s = e.sample;
          const title = direction === 'a2s' ? s.audio_caption : `“${s.speech_text}”`;
          const scOurs = s.judgments?.[direction]?.ours?.score;
          const scCasc = s.judgments?.[direction]?.cascade?.score;
          const utm = direction === 'a2s' ? s.scores?.a2s?.ours?.utmos : null;
          return `<button type="button" class="rail-item" data-pick="${esc(s.sample_id)}" aria-current="${s.sample_id === selectedId}">
            <strong>${String(i + 1).padStart(2, '0')} · ${esc(title.length > 74 ? title.slice(0, 74) + '…' : title)}</strong>
            ${e.note ? `<span class="rail-note">${esc(e.note)}</span>` : ''}
            <span class="rail-scores">
              <span>E2E ${fmt2(scOurs)}</span>
              <span>Casc ${fmt2(scCasc)}</span>
              ${Number.isFinite(utm) ? `<span>UTMOS ${fmt2(utm)}</span>` : ''}
            </span>
          </button>`;
        }).join('');
        $$('[data-pick]').forEach(b => b.addEventListener('click', () => {
          selectedId = b.dataset.pick;
          const picked = entries.find(e => e.sample.sample_id === selectedId);
          if (picked?.preferredDir) direction = picked.preferredDir;
          focusSys = '';
          focusCrit = '';
          renderExplorer();
        }));
      }

      // Main stage
      if (!activeEntry) {
        explorerStage.innerHTML = `<div class="stage-card"><p class="muted">No examples match that search inside this cluster. Try clearing the search or switching to “All 100 Pairs”.</p></div>`;
        syncUrl();
        return;
      }

      const s = activeEntry.sample;
      const isA2s = direction === 'a2s';
      const systems = isA2s ? ['ours', 'flat', 'cascade'] : ['ours', 'cascade'];
      const calloutTone = c.tone === 'low' ? ' low' : c.tone === 'teal' ? ' teal' : '';

      explorerStage.innerHTML = `
        <div class="stage-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">
            <span class="eyebrow ${isA2s ? '' : 'teal'}" style="margin:0">${isA2s ? 'Audio → Speech' : 'Speech → Audio'} · Test ID <code>${esc(s.sample_id)}</code> · Example ${activeIdx + 1} of ${entries.length}</span>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn subtle" id="ex-prev" ${activeIdx <= 0 ? 'disabled' : ''}>← Prev</button>
              <button type="button" class="btn subtle" id="ex-next" ${activeIdx >= entries.length - 1 ? 'disabled' : ''}>Next →</button>
            </div>
          </div>
          ${activeEntry.note ? `<div class="why-callout${calloutTone}"><strong>Why this clip is highlighted:</strong> ${esc(activeEntry.note)}</div>` : ''}
          <h2 style="font-size:24px;margin-bottom:14px">${esc(isA2s ? s.audio_caption : `“${s.speech_text}”`)}</h2>
          <div class="pair-grid" style="margin-top:0">
            <div class="audio-slot">
              <div class="audio-slot-head"><span class="slot-role">Input</span><strong>${isA2s ? 'Environmental Audio' : 'Situated Speech'}</strong></div>
              <audio controls preload="none" src="${esc(mediaSrc(isA2s ? s.files.reference_audio : s.files.reference_speech))}"></audio>
              <p class="slot-text">${esc(isA2s ? s.audio_caption : `“${s.speech_text}”`)}</p>
            </div>
            <div class="audio-slot">
              <div class="audio-slot-head"><span class="slot-role">Paired Reference (One Plausible Target)</span><strong>${isA2s ? 'Reference Speech' : 'Reference Audio'}</strong></div>
              <audio controls preload="none" src="${esc(mediaSrc(isA2s ? s.files.reference_speech : s.files.reference_audio))}"></audio>
              <p class="slot-text">${esc(isA2s ? `“${s.speech_text}”` : s.audio_caption)}</p>
            </div>
          </div>
          <details class="clean-detail">
            <summary>Dataset metadata &amp; pairing rationale (${esc(s.speaker_gender)} · ${esc(s.speaker_emotion)})</summary>
            <div>
              <p style="margin-bottom:6px"><strong>Pairing rationale:</strong> ${esc(s.reasoning)}</p>
              <p class="small-note" style="margin:0">Speaker gender and emotion describe the paired reference recording, not the generated outputs.</p>
            </div>
          </details>
          <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:10px;margin-top:22px">
            <h3 style="margin:0">System Outputs — Side by Side</h3>
            <span class="small-note">Click any criterion row to read judge feedback &amp; exact prompt</span>
          </div>
          <div class="systems-row ${isA2s ? 'cols-3' : 'cols-2'}">
            ${systems.map(sysId => renderSystemCard(s, sysId)).join('')}
          </div>
        </div>`;

      bindExclusiveAudio(explorerStage);
      $('#ex-prev')?.addEventListener('click', () => {
        if (activeIdx > 0) {
          selectedId = entries[activeIdx - 1].sample.sample_id;
          if (entries[activeIdx - 1].preferredDir) direction = entries[activeIdx - 1].preferredDir;
          focusSys = ''; focusCrit = '';
          renderExplorer();
        }
      });
      $('#ex-next')?.addEventListener('click', () => {
        if (activeIdx < entries.length - 1) {
          selectedId = entries[activeIdx + 1].sample.sample_id;
          if (entries[activeIdx + 1].preferredDir) direction = entries[activeIdx + 1].preferredDir;
          focusSys = ''; focusCrit = '';
          renderExplorer();
        }
      });
      syncUrl();
    }

    $$('[data-ex-dir]').forEach(b => b.addEventListener('click', () => {
      direction = b.dataset.exDir;
      focusSys = ''; focusCrit = '';
      renderExplorer();
    }));
    searchInput?.addEventListener('input', () => {
      searchQuery = searchInput.value;
      renderExplorer();
    });
    $('#explorer-reset')?.addEventListener('click', () => {
      searchQuery = '';
      if (searchInput) searchInput.value = '';
      renderExplorer();
    });
    $('#pause-all-btn')?.addEventListener('click', () => $$('audio').forEach(a => a.pause()));

    renderExplorer();
  }

  // Bind any static audio tags
  bindExclusiveAudio(document);
})();
