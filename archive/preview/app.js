(() => {
  'use strict';
  const data = window.PAPER_DATA;
  const humanStudy = window.DATA || null;
  const studyJudge = window.STUDY_JUDGE_DATA || null;
  if (!data) return;

  const $ = sel => document.querySelector(sel);
  const $$ = sel => [...document.querySelectorAll(sel)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = v => Number.isFinite(v) ? v.toFixed(Math.abs(v) >= 10 ? 2 : 3) : '—';
  const fmt2 = v => Number.isFinite(v) ? v.toFixed(2) : '—';
  const mediaSrc = rel => rel ? `../${rel.replace(/^\.?\//, '')}` : '';

  const METRICS = {
    geval_audio_plausibility: ['SALM-Eval', '↑', 'Mean score (1–5) from our audio-native judge across all five quality and alignment criteria.'],
    utmos: ['UTMOS', '↑', 'Automatic neural score estimating speech naturalness from the waveform (not a human listening score).'],
    dnsmos: ['DNSMOS', '↑', 'Automatic neural score estimating overall speech quality without needing a reference clip.'],
    fad: ['FAD', '↓', 'Fréchet Audio Distance comparing the distribution of generated scenes against real reference audio.'],
    kad: ['KAD', '↓', 'Kernel Audio Distance comparing generated and reference audio distributions across the test set.'],
    inception_score: ['Inception Score', '↑', 'Measures how clear and varied the generated environmental sounds are across the test set.'],
  };
  const METRIC_ORDER = {
    a2s: ['geval_audio_plausibility', 'utmos', 'dnsmos'],
    s2a: ['geval_audio_plausibility', 'fad', 'kad', 'inception_score'],
  };

  function displaySysName(dir, id, fallback = '') {
    if (id === 'ground_truth') return 'Ground truth';
    if (id === 'cascade') return 'Text cascade';
    if (dir === 's2a' && id === 'ours') return 'SALM-S2A';
    if (dir === 'a2s' && id === 'ours') return 'SALM-A2S-hier';
    if (dir === 'a2s' && id === 'flat') return 'SALM-A2S-base';
    return fallback || id;
  }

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

  // Hand-picked listening clusters backed by actual test scores
  const CLUSTERS = [
    {
      id: 'strong_both',
      label: 'Works Both Ways',
      tone: 'strong',
      defaultDirection: 'a2s',
      tagline: 'End-to-end gets both directions right',
      description: 'Test pairs where our direct model scores 4.8 to 5.0 in both Audio→Speech and Speech→Audio. A good place to start if you want to hear the task working cleanly end to end.',
      items: [
        { id: '1lMN9N4DBOc', note: 'Thunderstorm and rain: SALM-A2S-hier 4.40, SALM-S2A 5.00 (beats cascade 4.60).' },
        { id: '35r9Zwy0XX0', note: 'Horse trotting: 5.00 in both SALM-A2S-hier and SALM-S2A.' },
        { id: 'EyiYrffEcac', note: 'Loud snoring: 5.00 in both directions, beating S2A cascade (2.20) and SALM-A2S-base (3.00).' },
        { id: 'dtKtO5rBadE', note: 'Bus accelerating with horn: 5.00 both ways, beating A2S cascade (4.60) with 3.41 DNSMOS.' },
        { id: '2ubvt7wMIug', note: 'Drilling and heavy machinery: 5.00 both ways, beating A2S cascade (4.40).' },
        { id: 'SwT4dEXX96g', note: 'Duck quacking outdoors: 4.80 SALM-A2S-hier and 5.00 SALM-S2A.' },
      ],
    },
    {
      id: 's2a_wins',
      label: 'Speech→Audio Wins',
      tone: 'teal',
      defaultDirection: 's2a',
      tagline: 'Where SALM-S2A beats the 70B text cascade',
      description: 'Cases where conditioning straight on speech audio preserves tone, urgency, and atmosphere that get lost when a cascade turns speech into plain text first.',
      items: [
        { id: 'EyiYrffEcac', note: 'SALM-S2A 5.00 vs Cascade 2.20 (+2.80). Frustrated speaker trying to sleep over snoring.' },
        { id: 'hdPITacP_pg', note: 'SALM-S2A 5.00 vs Cascade 1.20 (+3.80). Quiet voice trying to sleep beside a ticking clock.' },
        { id: 'ZU23IexLPSk', note: 'SALM-S2A 5.00 vs Cascade 2.20 (+2.80). Freshening up indoors before heading downstairs.' },
        { id: '4eRNFP10zjk', note: 'SALM-S2A 5.00 vs Cascade 2.20 (+2.80). Fly buzzing while someone tries to play piano.' },
        { id: 'uTOrHGJQfqQ', note: 'SALM-S2A 3.80 vs Cascade 1.60 (+2.20). Parent gently soothing a coughing baby.' },
        { id: 'HFJOa3zkozI', note: 'SALM-S2A 4.20 vs Cascade 1.80 (+2.40). Waiting impatiently beside a ticking machine.' },
        { id: 'audddexOQXE', note: 'SALM-S2A 4.20 vs Cascade 2.20 (+2.00). Casual kitchen chatter near boiling soup.' },
      ],
    },
    {
      id: 'a2s_strong',
      label: 'Audio→Speech Highlights',
      tone: 'strong',
      defaultDirection: 'a2s',
      tagline: 'Clear, situated speech generated straight from a scene',
      description: 'Ambient sounds where SALM-A2S responds with clear, relevant English speech without any captioner or LLM in between.',
      items: [
        { id: 'Fdb3UCmDXI4', note: 'SALM-A2S-hier 5.00, SALM-A2S-base 4.80 (DNSMOS 3.30). Railroad track noise and train horn.' },
        { id: 'dtKtO5rBadE', note: 'SALM-A2S-hier 5.00 (UTMOS 2.15, DNSMOS 3.41). Bus accelerating and blowing its horn.' },
        { id: '1knxbrHS1xI', note: 'SALM-A2S-hier 5.00 (UTMOS 2.34, DNSMOS 3.32). Beeping followed by silence.' },
        { id: 'fSXROtIY4vM', note: 'SALM-A2S-hier 5.00 (DNSMOS 3.17). Emergency siren passing by.' },
        { id: '5sua5l4L19Y', note: 'SALM-A2S-hier 5.00 (UTMOS 1.99, DNSMOS 3.29). Strong wind and crashing waves.' },
        { id: 'CFbSuZdATdM', note: 'Both SALM-A2S-hier and SALM-A2S-base score 5.00 (DNSMOS 3.35) on a loud action scene.' },
      ],
    },
    {
      id: 'hier_vs_flat',
      label: 'SALM-A2S: Hier vs Base',
      tone: 'compare',
      defaultDirection: 'a2s',
      tagline: 'Hearing what coarse-to-fine planning actually changes',
      description: 'Compare SALM-A2S-hier and SALM-A2S-base on the same inputs. Most clips show why planning a coarse sketch helps, and the last clip shows an honest case where base wins instead.',
      items: [
        { id: 'Nx7jrBIvxw4', note: 'SALM-A2S-hier 4.40 (SP 5) vs SALM-A2S-base 2.20 (SP 1). Gentle water splashing and a baby breathing.' },
        { id: 'WgVp4p_LwLY', note: 'SALM-A2S-hier 4.60 (SP 5) vs SALM-A2S-base 2.40 (SP 2). A bell ringing out.' },
        { id: '0CPR0THxzhk', note: 'SALM-A2S-hier 4.80 (SP 5) vs SALM-A2S-base 2.80 (SP 2). Small motor humming.' },
        { id: 'EyiYrffEcac', note: 'SALM-A2S-hier 5.00 (SP 5) vs SALM-A2S-base 3.00 (SP 1). Loud snoring scene.' },
        { id: 'HIn9yehxHUA', note: 'SALM-A2S-hier 4.20 vs SALM-A2S-base 2.40. Creaking door closing.' },
        { id: '4eRNFP10zjk', note: 'Reverse case: SALM-A2S-base scores 5.00 while SALM-A2S-hier drops to 2.40 (buzzing with piano).' },
      ],
    },
    {
      id: 'geval_failures',
      label: 'Bad Examples · SALM-Eval',
      tone: 'low',
      defaultDirection: 'a2s',
      tagline: 'Wrong situations, flat delivery, and real mistakes',
      description: 'Examples that scored poorly in SALM-Eval across both directions: off-topic reactions, awkward tone, or background audio that misses the scene completely. Switch directions to inspect both.',
      items: [
        { id: 'tcXMUE7Yw0Y', note: 'Both SALM-A2S models struggle (hier 2.40, base 2.40; SP 2, EF 2) on quiet crumpling.' },
        { id: 'aSheN1oz4Io', note: 'SALM-A2S-hier misses the applause context (2.60 overall, SP 1, EF 2).' },
        { id: 'MZEM-5KUbVc', dir: 's2a', note: 'SALM-S2A fails badly (1.60, SP 1) while the cascade gets the party scene right (4.40).' },
        { id: '0z5TRiOKlX4', dir: 's2a', note: 'Hard clip for everyone: both SALM-S2A (2.00) and cascade (1.80) miss the scene.' },
        { id: 'HFJOa3zkozI', note: 'SALM-A2S-hier scores 2.40 on a ticking machine (even though SALM-S2A scores 4.20).' },
        { id: 'cr01mzKDgBY', note: 'SALM-A2S-hier scores 2.80 (SP 2, EF 2) on splashing and pig oinking.' },
      ],
    },
    {
      id: 'objective_low',
      label: 'Bad Scores · UTMOS & DNSMOS',
      tone: 'low',
      defaultDirection: 'a2s',
      tagline: 'Low acoustic quality and metric disagreements',
      description: 'Clips with the lowest UTMOS and DNSMOS scores in the subset. Some sound genuinely rough; others sound decent to SALM-Eval while UTMOS penalizes them heavily.',
      items: [
        { id: '2AQ4CPltrT8', note: 'Lowest UTMOS (0.78) and low DNSMOS (2.87), SALM-Eval 3.20. Multiple bells ringing.' },
        { id: 'NH8idzV1xA8', note: 'Lowest DNSMOS (2.66) and low UTMOS (1.05), SALM-Eval 3.40. Basketball dribbling and yelling.' },
        { id: '7tVFGG5Z2dA', note: 'Sharp disagreement: UTMOS is 0.90 and DNSMOS is 2.70, yet SALM-Eval gives 5.00.' },
        { id: 'Zr6dRBDOlv8', note: 'Low DNSMOS (2.73) and UTMOS (1.14) despite strong SALM-Eval (4.80).' },
        { id: 'HIn9yehxHUA', note: 'Low DNSMOS (2.86) and UTMOS (1.13) on creaking door, SALM-Eval 4.20.' },
      ],
    },
    {
      id: 'all',
      label: 'All 100 Clips',
      tone: 'neutral',
      defaultDirection: 'a2s',
      tagline: 'Search the full listening subset',
      description: 'Every one of the 100 shared test pairs (50 female / 50 male reference voices, 7 recordings per pair). Search by caption, transcript, or clip ID.',
      items: [],
    },
  ];

  function bindExclusiveAudio(root = document) {
    [...root.querySelectorAll('audio')].forEach(a => {
      if (a.dataset.boundAudio) return;
      a.dataset.boundAudio = '1';
      a.addEventListener('play', () => {
        $$('audio').forEach(other => { if (other !== a && !other.paused) other.pause(); });
      });
    });
  }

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
      $('#prompt-dialog-title').textContent = `${CRIT_NAMES[key] || key} (${dir === 'a2s' ? 'Audio → Speech' : 'Speech → Audio'})`;
      $('#prompt-dialog-text').textContent = text;
      dialog.showModal();
    });
  }

  function promptBtn(dir, key, sid = '', sys = '', label = 'Read full prompt') {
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
      return `<tr><th scope="row">${esc(displaySysName(dir, sys.id, sys.name))}<span class="cell-sub">${esc(sys.detail)}</span></th>${cols.map(m => `<td><span class="cell-strong">${fmt(sys.scores[m])}</span></td>`).join('')}</tr>`;
    }).join('')}</tbody></table></div><p class="small-note">${esc(block.note)}</p>`;
  }

  function renderGevalTable(dir) {
    const block = data.geval.summary?.[dir];
    if (!block) return '';
    const order = criteriaFor(dir);
    return `<div class="table-wrap"><table><thead><tr><th scope="col">System</th>${order.map(k => `<th scope="col"><abbr title="${esc(CRIT_NAMES[k])}">${CRIT_SHORT[k]}</abbr></th>`).join('')}<th scope="col">Overall</th></tr></thead><tbody>${block.systems.map(sys => {
      return `<tr><th scope="row">${esc(displaySysName(dir, sys.id, sys.name))}<span class="cell-sub">${esc(sys.detail || '')}</span></th>${order.map(k => {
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
    return `<div class="bar-card">
      <div class="task-card-top" style="margin-bottom:14px">
        <span class="dir-pill ${dir === 's2a' ? 's2a' : ''}">${dir === 'a2s' ? 'Audio → Speech' : 'Speech → Audio'}</span>
        <span class="small-note">120 real pairs vs 120 wrong pairs</span>
      </div>
      ${crits.map(k => {
        const m = block.scores.matched[k];
        const mis = block.scores.mismatched[k];
        const delta = m - mis;
        return `<div style="margin-bottom:13px">
          <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:13px;margin-bottom:4px">
            <strong>${esc(CRIT_NAMES[k])}</strong>
            <span class="delta-pill">drops −${fmt2(delta)}</span>
          </div>
          <div class="bar-row"><span class="bar-label">Correct pair</span><span class="bar-track"><span class="bar-fill ${dir === 's2a' ? 'teal' : ''}" style="width:${(m / 5 * 100).toFixed(1)}%"></span></span><span class="bar-val">${fmt2(m)}</span></div>
          <div class="bar-row"><span class="bar-label">Wrong pair</span><span class="bar-track"><span class="bar-fill muted" style="width:${(mis / 5 * 100).toFixed(1)}%"></span></span><span class="bar-val">${fmt2(mis)}</span></div>
        </div>`;
      }).join('')}
    </div>`;
  }

  // ==================== 1. HOMEPAGE STORY ====================
  const heroPairs = $('#hero-task-pairs');
  if (heroPairs) {
    // Use crisp train-horn clip (Fdb3UCmDXI4, 5.00/5 A2S) and loud-snoring clip (EyiYrffEcac, 5.00 vs 2.20 S2A)
    const sTrain = data.samples.find(s => s.sample_id === 'Fdb3UCmDXI4') || data.samples[0];
    const sSnore = data.samples.find(s => s.sample_id === 'EyiYrffEcac') || data.samples[1] || data.samples[0];

    heroPairs.innerHTML = `
      <article class="task-card">
        <div class="task-card-top">
          <span class="dir-pill">Direction 1 · Audio → Speech</span>
          <span class="small-note">Real test clip</span>
        </div>
        <div class="task-art">
          <img src="art/hero-a2s-train.svg?v=20261206p3" width="560" height="210" alt="Train approaching a railroad crossing with its horn blaring, triggering a spoken warning">
        </div>
        <h3 style="margin-bottom:2px">You hear a train horn blaring down the tracks. What would someone say?</h3>
        <div class="audio-slot">
          <div class="audio-slot-head"><span class="slot-role">Input Audio</span><strong>${esc(sTrain.audio_caption)}</strong></div>
          <audio controls preload="none" src="${esc(mediaSrc(sTrain.files.reference_audio))}"></audio>
        </div>
        <div class="slot-connector" aria-hidden="true">↓ generated straight from audio (no text step)</div>
        <div class="audio-slot">
          <div class="audio-slot-head"><span class="slot-role">Our Direct Model (SALM-A2S-hier)</span><strong>SALM-Eval ${fmt2(sTrain.judgments?.a2s?.ours?.score)} / 5</strong></div>
          <audio controls preload="none" src="${esc(mediaSrc(sTrain.files.a2s_model_b))}"></audio>
        </div>
        <a class="text-link" href="examples.html?cluster=a2s_strong&direction=a2s&sample=${esc(sTrain.sample_id)}" style="margin-top:auto">Compare our model and the cascade →</a>
      </article>

      <article class="task-card s2a">
        <div class="task-card-top">
          <span class="dir-pill s2a">Direction 2 · Speech → Audio</span>
          <span class="small-note">Real test clip</span>
        </div>
        <div class="task-art">
          <img src="art/hero-s2a-snoring.svg?v=20261206p5" width="560" height="210" alt="Annoyed voice asking someone to stop making noise and wake up, generating loud snoring audio">
        </div>
        <h3 style="margin-bottom:2px">Someone can’t sleep over a loud noise. What’s making the sound?</h3>
        <div class="audio-slot">
          <div class="audio-slot-head"><span class="slot-role">Input Speech</span><strong>“${esc(sSnore.speech_text)}”</strong></div>
          <audio controls preload="none" src="${esc(mediaSrc(sSnore.files.reference_speech))}"></audio>
        </div>
        <div class="slot-connector" aria-hidden="true">↓ generated straight from voice (keeps tone &amp; frustration)</div>
        <div class="audio-slot">
          <div class="audio-slot-head"><span class="slot-role">Our Direct Model (SALM-S2A)</span><strong>SALM-Eval ${fmt2(sSnore.judgments?.s2a?.ours?.score)} / 5</strong></div>
          <audio controls preload="none" src="${esc(mediaSrc(sSnore.files.s2a_ours))}"></audio>
        </div>
        <a class="text-link" href="examples.html?cluster=s2a_wins&direction=s2a&sample=${esc(sSnore.sample_id)}" style="margin-top:auto">Compare our model and the cascade →</a>
      </article>`;
    bindExclusiveAudio(heroPairs);
  }

  const homeDatasetSample = $('#home-dataset-sample');
  if (homeDatasetSample) {
    const s = data.samples.find(x => x.sample_id === 'yGx08kFWCSE') || data.samples[0];
    homeDatasetSample.innerHTML = `
      <div class="task-card-top" style="margin-bottom:10px">
        <strong style="font-size:15px">Listen to one real training-style pair from the test split</strong>
        <span class="small-note">Test split pair · ${esc(s.speaker_gender)} voice</span>
      </div>
      <div class="pair-grid" style="margin-top:0">
        <div class="audio-slot">
          <div class="audio-slot-head"><span class="slot-role">AudioCaps Scene</span><strong>Environmental Audio</strong></div>
          <audio controls preload="none" src="${esc(mediaSrc(s.files.reference_audio))}"></audio>
          <p class="slot-text"><strong>Caption:</strong> ${esc(s.audio_caption)}</p>
        </div>
        <div class="audio-slot">
          <div class="audio-slot-head"><span class="slot-role">Synthesized Utterance</span><strong>Paired Speech</strong></div>
          <audio controls preload="none" src="${esc(mediaSrc(s.files.reference_speech))}"></audio>
          <p class="slot-text"><strong>Transcript:</strong> “${esc(s.speech_text)}”</p>
        </div>
      </div>`;
    bindExclusiveAudio(homeDatasetSample);
  }

  const homeMismatch = $('#home-mismatch-preview');
  if (homeMismatch) {
    homeMismatch.innerHTML = `<div class="pair-grid" style="margin-top:18px">${renderMismatchVisual('a2s')}${renderMismatchVisual('s2a')}</div>`;
  }

  const homeClusterGrid = $('#home-cluster-grid');
  if (homeClusterGrid) {
    const tagTone = t => t === 'low' ? 'low' : t === 'teal' ? 'teal' : (t === 'compare' || t === 'highlight') ? 'ochre' : '';
    const cardTone = t => t === 'low' ? 'failure' : t === 'teal' ? 'win' : t === 'compare' ? 'compare' : t === 'highlight' ? 'featured' : 'strong';
    const regular = CLUSTERS.filter(c => c.id !== 'all');
    const regularHtml = regular.map(c => `
      <a class="cluster-card ${cardTone(c.tone)}" href="examples.html?cluster=${c.id}&direction=${c.defaultDirection}">
        <span class="cluster-tag ${tagTone(c.tone)}">${esc(c.label)} · ${c.items.length} clips</span>
        <h3>${esc(c.tagline)}</h3>
        <span class="cluster-foot">Listen →</span>
      </a>
    `).join('');
    const featuredHtml = humanStudy?.examples?.length ? `
      <a class="cluster-card featured" href="study.html">
        <div class="featured-row">
          <div class="featured-main">
            <div class="featured-meta">
              <span class="cluster-tag ochre">Dedicated Page · ${humanStudy.raters || 20} Human Raters + SALM-Eval</span>
              <span class="featured-hint">Hover for study details</span>
            </div>
            <h3 style="font-size:19px;margin:2px 0 0">Matched vs. Mismatched: Human Study &amp; SALM-Eval</h3>
          </div>
          <span class="cluster-foot">Open dedicated page →</span>
        </div>
        <div class="featured-hover-brief">Compare 20 human raters (0–100 MUSHRA, Table 6) alongside Qwen3-Omni SALM-Eval (1–5) across matched ground truth, SALM models, the text cascade, and deliberately mismatched low anchors — with 20 side-by-side listening clips.</div>
      </a>
    ` : '';
    homeClusterGrid.innerHTML = regularHtml + featuredHtml;
  }

  // Interactive Chapter 3 model direction toggle on Story page
  const modelImg = $('#model-compare-img');
  const modelNote = $('#model-toggle-note');
  if (modelImg) {
    const MODEL_VIEWS = {
      s2a: {
        src: 'art/compare-s2a.svg?v=20261208p7',
        alt: 'Side by side diagram comparing direct SALM-S2A against the Speech-to-Audio text cascade',
        note: 'Direct <strong>SALM-S2A</strong> stays in audio end-to-end — lightweight, preserves vocal tone, and matches or beats the cascade.',
      },
      a2s: {
        src: 'art/compare-a2s.svg?v=20261208p7',
        alt: 'Side by side diagram comparing direct SALM-A2S (base and hierarchical) against the Audio-to-Speech text cascade',
        note: 'Direct <strong>SALM-A2S</strong> stays in audio with two variants (<strong>base</strong> &amp; <strong>hierarchical</strong>), where hierarchical planning improves quality.',
      },
    };
    $$('[data-model-dir]').forEach(btn => btn.addEventListener('click', () => {
      const dir = btn.dataset.modelDir;
      const view = MODEL_VIEWS[dir];
      if (!view) return;
      $$('[data-model-dir]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.modelDir === dir)));
      modelImg.src = view.src;
      modelImg.alt = view.alt;
      if (modelNote) modelNote.innerHTML = view.note;
    }));
  }

  // ==================== 2. DATASET DEEP-DIVE ====================
  const datasetPairBrowser = $('#dataset-pair-browser');
  if (datasetPairBrowser) {
    const showcaseIds = ['1lMN9N4DBOc', 'EyiYrffEcac', '35r9Zwy0XX0', 'fSXROtIY4vM', 'uTOrHGJQfqQ', 'dtKtO5rBadE'];
    let curId = showcaseIds[0];
    function renderDatasetPair() {
      const s = data.samples.find(x => x.sample_id === curId) || data.samples[0];
      datasetPairBrowser.innerHTML = `
        <div class="pill-bar" role="group" aria-label="Pick a dataset pair">
          ${showcaseIds.map(id => {
            const item = data.samples.find(x => x.sample_id === id);
            if (!item) return '';
            const shortCap = item.audio_caption.length > 34 ? item.audio_caption.slice(0, 34) + '…' : item.audio_caption;
            return `<button type="button" class="pill-btn" data-ds-id="${id}" aria-pressed="${id === curId}">${esc(shortCap)}</button>`;
          }).join('')}
        </div>
        <div class="stage-card">
          <div class="task-card-top" style="margin-bottom:14px">
            <span class="chapter-badge" style="margin:0">Test pair · ${esc(s.sample_id)}</span>
            <span class="small-note">Reference voice: <strong>${esc(s.speaker_gender)}</strong> · Mood: <strong>${esc(s.speaker_emotion)}</strong></span>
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
            <strong>Why they belong together (saved Qwen3-32B note)</strong>
            ${esc(s.reasoning)}
          </div>
          <div class="btn-row" style="margin-top:14px">
            <a class="btn subtle" href="examples.html?cluster=all&direction=a2s&sample=${esc(s.sample_id)}">Hear how our models respond to this pair →</a>
          </div>
        </div>`;
      bindExclusiveAudio(datasetPairBrowser);
      $$('[data-ds-id]').forEach(b => b.addEventListener('click', () => { curId = b.dataset.dsId; renderDatasetPair(); }));
    }
    renderDatasetPair();
  }

  // ==================== 3. G-EVAL DEEP-DIVE ====================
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
          <span class="small-note">Judge: <strong>Qwen3-Omni-30B-A3B-Instruct</strong> (hears raw audio only)</span>
        </div>
        <div class="prompt-shell">
          <div class="prompt-tabs" role="group" aria-label="Select criterion">
            ${crits.map(k => `<button type="button" data-pcrit="${k}" aria-pressed="${k === pCrit}"><span>${esc(CRIT_NAMES[k])}</span><span class="crit-code">${CRIT_SHORT[k]}</span></button>`).join('')}
          </div>
          <div class="prompt-panel">
            <div class="task-card-top" style="margin-bottom:8px">
              <span class="cluster-tag ${isQuality ? 'teal' : ''}">${isQuality ? 'Pillar 1 · Output Quality' : 'Pillar 2 · Input–Output Alignment'}</span>
              <span class="scope-chip">Judge hears: ${usesInput(pDir, pCrit) ? 'Input + Output' : 'Output only'}</span>
            </div>
            <h3 style="font-size:21px;margin:6px 0 8px">${esc(CRIT_NAMES[pCrit])} (${CRIT_SHORT[pCrit]})</h3>
            <p class="muted" style="margin-bottom:14px">${esc(data.geval.criteria[pCrit])}</p>
            <h4>What each score (1–5) means</h4>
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
      const sysName = id => displaySysName(dDir, id, data.benchmarks[dDir].systems.find(s => s.id === id)?.name || id);
      const card = (row, kind) => {
        if (!row) return '';
        const isHigh = kind === 'high';
        return `<article class="demo-card ${kind}">
          <div class="demo-head">
            <span class="cluster-tag ${isHigh ? 'teal' : 'low'}">${isHigh ? 'High score in subset' : 'Low score in subset'}</span>
            <span class="score-badge ${scoreClass(row.item.score)}">${row.item.score} / 5</span>
          </div>
          <p class="small-note" style="margin:0"><strong>${esc(sysName(row.system))}</strong> · Clip <code>${esc(row.sample.sample_id)}</code></p>
          <div class="demo-audio">
            <label>Input (${dDir === 'a2s' ? 'Scene Audio' : 'Speech'})</label>
            <audio controls preload="none" src="${esc(mediaSrc(row.input))}"></audio>
            <p class="slot-text">${esc(dDir === 'a2s' ? row.sample.audio_caption : `“${row.sample.speech_text}”`)}</p>
            <label>Generated Output (${esc(sysName(row.system))})</label>
            <audio controls preload="none" src="${esc(mediaSrc(row.output))}"></audio>
          </div>
          <div class="feedback-box">
            <strong>What the judge wrote (${esc(CRIT_NAMES[dCrit])})</strong>
            ${esc(row.item.feedback || 'Feedback unavailable.')}
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:auto">
            ${promptBtn(dDir, dCrit, row.sample.sample_id, row.system, 'Read exact prompt')}
            <a class="text-link" style="font-size:12.5px" href="examples.html?cluster=all&direction=${dDir}&sample=${esc(row.sample.sample_id)}&system=${row.system}&criterion=${dCrit}">See all 5 scores →</a>
          </div>
        </article>`;
      };
      critDemoArea.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:10px">
          <div class="segmented" role="group" aria-label="Demo direction">
            <button type="button" data-ddir="a2s" aria-pressed="${dDir === 'a2s'}">Audio → Speech</button>
            <button type="button" data-ddir="s2a" aria-pressed="${dDir === 's2a'}">Speech → Audio</button>
          </div>
          <span class="small-note">Observed score range here: <strong>${low?.item.score}–${high?.item.score} / 5</strong></span>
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

  // ==================== 4B. DEDICATED MATCHED VS MISMATCHED PAGE ====================
  const studyHumanOverview = $('#study-human-overview');
  if (studyHumanOverview && humanStudy?.overall) {
    const renderHumanOverviewCard = dir => {
      const ov = humanStudy.overall[dir];
      if (!ov) return '';
      const order = dir === 'a2s'
        ? [['gt', 'Ground truth (Matched)', ''], ['cascaded', 'Text cascade', 'teal'], ['model_b', 'SALM-A2S-hier', 'terra'], ['model_a', 'SALM-A2S-base', 'mid'], ['anchor', 'Mismatched (Low Anchor)', 'anchor']]
        : [['gt', 'Ground truth (Matched)', ''], ['cascaded', 'Text cascade', 'teal'], ['ours', 'SALM-S2A', 'terra'], ['anchor', 'Mismatched (Low Anchor)', 'anchor']];
      return `<div class="bar-card">
        <div class="task-card-top" style="margin-bottom:14px">
          <span class="dir-pill ${dir === 's2a' ? 's2a' : ''}">${dir === 'a2s' ? 'Audio → Speech' : 'Speech → Audio'}</span>
          <span class="small-note">20 raters · 120 ratings / system</span>
        </div>
        ${order.map(([k, label, cls]) => {
          const entry = ov[k];
          if (!entry) return '';
          const [mean, ci] = entry;
          return `<div style="margin-bottom:13px">
            <div class="human-meter-head">
              <span><strong>${esc(label)}</strong></span>
              <strong>${mean.toFixed(1)} <span style="font-weight:500;color:var(--muted);font-size:12px">± ${ci.toFixed(1)}</span></strong>
            </div>
            <span class="human-track"><span class="human-fill ${cls}" style="width:${Math.max(0, Math.min(100, mean)).toFixed(1)}%"></span></span>
          </div>`;
        }).join('')}
      </div>`;
    };
    studyHumanOverview.innerHTML = renderHumanOverviewCard('a2s') + renderHumanOverviewCard('s2a');
  }

  const studyJudgeBars = $('#study-judge-bars');
  if (studyJudgeBars) {
    studyJudgeBars.innerHTML = `<div class="pair-grid" style="margin-top:18px">${renderMismatchVisual('a2s')}${renderMismatchVisual('s2a')}</div>`;
  }

  const studyJudgeTable = $('#study-judge-table');
  if (studyJudgeTable && data.geval?.matchedMismatch) {
    const buildDirRows = dir => {
      const sc = data.geval.matchedMismatch[dir]?.scores;
      if (!sc) return '';
      const order = criteriaFor(dir);
      const mVals = order.map(k => sc.matched[k]);
      const mmVals = order.map(k => sc.mismatched[k]);
      const mOv = mVals.reduce((a, b) => a + b, 0) / order.length;
      const mmOv = mmVals.reduce((a, b) => a + b, 0) / order.length;
      const dLabel = dir === 'a2s' ? 'Audio → Speech' : 'Speech → Audio';
      const fmtD = v => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}`;
      return `
        <tr><th scope="row">${dLabel} · Matched<span class="cell-sub">120 real pairs</span></th>${mVals.map(v => `<td>${fmt2(v)}</td>`).join('')}<td><span class="cell-strong">${fmt2(mOv)}</span></td></tr>
        <tr><th scope="row">${dLabel} · Mismatched<span class="cell-sub">120 class-disjoint pairs</span></th>${mmVals.map(v => `<td>${fmt2(v)}</td>`).join('')}<td><span class="cell-strong">${fmt2(mmOv)}</span></td></tr>
        <tr><th scope="row">${dLabel} · Δ (Mis − Mat)</th>${order.map((k, i) => {
          const d = mmVals[i] - mVals[i];
          const strong = d <= -0.3 ? ' style="color:#f2b49e;font-weight:700"' : '';
          return `<td${strong}>${fmtD(d)}</td>`;
        }).join('')}<td style="color:#f2b49e;font-weight:700">${fmtD(mmOv - mOv)}</td></tr>`;
    };
    studyJudgeTable.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th scope="col">Condition (Qwen3-Omni · 1–5)</th><th scope="col"><abbr title="Target Modality Success">MS</abbr></th><th scope="col"><abbr title="Perceptual Quality (output-only)">PQ</abbr></th><th scope="col"><abbr title="Scenario Plausibility">SP</abbr></th><th scope="col"><abbr title="Controlled Detail">CD</abbr></th><th scope="col"><abbr title="Expressive Delivery (A2S) / Acoustic Fit (S2A)">EF / AF</abbr></th><th scope="col">Overall</th></tr></thead>
      <tbody>${buildDirRows('a2s')}${buildDirRows('s2a')}</tbody>
    </table></div>`;
  }

  const studyStage = $('#study-stage');
  if (studyStage && humanStudy?.examples?.length) {
    const sparams = new URLSearchParams(location.search);
    let sDir = sparams.get('direction') === 's2a' ? 's2a' : 'a2s';
    let sSelectedId = sparams.get('sample') || '';
    let sQuery = sparams.get('q') || '';
    const sSearchInput = $('#study-search');
    if (sSearchInput) sSearchInput.value = sQuery;

    function studySysMeta(dir, k) {
      if (k === 'gt') return ['Matched Reference', 'Ground truth', 'matched-gt-card'];
      if (k === 'anchor') return ['Deliberate Mismatch', 'Mismatched (low anchor)', 'anchor-card'];
      if (k === 'cascaded') return ['Text Cascade', 'Text cascade', ''];
      if (k === 'model_b') return ['Direct SALM', 'SALM-A2S-hier', ''];
      if (k === 'model_a') return ['Direct SALM', 'SALM-A2S-base', ''];
      if (k === 'ours') return ['Direct SALM', 'SALM-S2A', ''];
      return ['', k, ''];
    }

    function studyEntries() {
      const q = sQuery.trim().toLowerCase();
      let list = humanStudy.examples.filter(ex => ex.dir === sDir);
      if (q) {
        list = list.filter(ex => [ex.id, ex.caption, ex.text, ex.anchorCaption, ex.anchorText].join(' ').toLowerCase().includes(q));
      }
      return list;
    }

    function renderStudyCard(ex, s) {
      const [role, name, extraCls] = studySysMeta(ex.dir, s.k);
      const isAnchor = s.k === 'anchor';
      const isA2s = ex.dir === 'a2s';
      const lo = s.scores?.length ? Math.min(...s.scores) : null;
      const hi = s.scores?.length ? Math.max(...s.scores) : null;
      const fillCls = isAnchor ? 'anchor' : (s.mean < 50 ? 'mid' : '');
      const sub = s.k === 'gt'
        ? (isA2s ? `“${ex.text}”` : ex.caption)
        : isAnchor
        ? `Wrong source: ${isA2s ? `“${ex.anchorText}”` : ex.anchorCaption}`
        : '';
      const hCls = s.mean >= 65 ? 'high' : s.mean >= 35 ? 'mid' : 'low';
      const jRec = studyJudge?.byClip?.[`${ex.dir}:${ex.id}`]?.[s.k] || null;
      const jScore = jRec?.score;
      const crits = criteriaFor(ex.dir);
      const dataSysAttr = s.k === 'cascaded' ? ' data-sys="cascade"' : s.k === 'model_a' ? ' data-sys="flat"' : '';

      const critHtml = jRec ? `
        <div class="judge-crit-strip" aria-label="SALM-Eval criterion scores">
          ${crits.map(c => {
            const sc = jRec.criteria?.[c]?.score;
            return `<div class="judge-crit-chip" title="${esc(CRIT_NAMES[c])}"><span>${CRIT_SHORT[c]}</span><strong class="s-${scoreClass(sc)}">${Number.isFinite(sc) ? sc : '—'}</strong></div>`;
          }).join('')}
        </div>
        <details class="study-fb-details">
          <summary>Read SALM-Eval (Qwen3-Omni) criterion feedback${isAnchor ? ' · mismatch control' : ''}</summary>
          <ul class="study-fb-list">
            ${crits.map(c => {
              const it = jRec.criteria?.[c];
              return `<li><strong>${esc(CRIT_NAMES[c])} (${CRIT_SHORT[c]} · ${it?.score ?? '—'}/5):</strong> ${esc(it?.feedback || 'Feedback unavailable.')}</li>`;
            }).join('')}
          </ul>
        </details>` : '';

      return `<article class="sys-card ${extraCls}"${dataSysAttr}>
        <div class="sys-head">
          <div>
            <span class="small-note" style="font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;font-weight:700">${esc(role)}</span>
            <h3>${esc(name)}</h3>
            ${sub ? `<p class="sys-sub">${esc(sub)}</p>` : ''}
          </div>
          <div class="dual-badges">
            <span class="score-pill ${hCls}" title="Human MUSHRA mean (0–100)"><span>Human</span><strong>${s.mean.toFixed(1)}</strong></span>
            ${Number.isFinite(jScore) ? `<span class="score-pill ${scoreClass(jScore)}" title="SALM-Eval Qwen3-Omni overall (1–5)"><span>SALM-Eval</span><strong>${fmt2(jScore)}</strong></span>` : ''}
          </div>
        </div>
        <audio controls preload="none" src="../../audio/${esc(ex.dir)}_${esc(ex.id)}_${esc(s.k)}.mp3"></audio>
        <div class="human-meter">
          <div class="human-meter-head">
            <span>Human rating (${s.n} raters${lo !== null ? ` · range ${lo}–${hi}` : ''})</span>
            <strong>${s.mean.toFixed(1)} / 100</strong>
          </div>
          <span class="human-track"><span class="human-fill ${fillCls}" style="width:${Math.max(0, Math.min(100, s.mean)).toFixed(1)}%"></span></span>
        </div>
        ${critHtml}
      </article>`;
    }

    function renderStudyExplorer() {
      $$('audio').forEach(a => a.pause());
      const entries = studyEntries();
      if (!entries.some(e => e.id === sSelectedId)) sSelectedId = entries[0]?.id || '';
      const active = entries.find(e => e.id === sSelectedId);
      const activeIdx = entries.indexOf(active);

      $$('[data-study-dir]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.studyDir === sDir)));
      const cntEl = $('#study-count');
      if (cntEl) cntEl.textContent = `${entries.length} clip${entries.length === 1 ? '' : 's'}`;

      const rail = $('#study-rail-list');
      if (rail) {
        rail.innerHTML = entries.map((ex, i) => {
          const title = sDir === 'a2s' ? ex.caption : `“${ex.text}”`;
          const hGt = ex.systems.find(x => x.k === 'gt')?.mean;
          const hAnc = ex.systems.find(x => x.k === 'anchor')?.mean;
          const jMap = studyJudge?.byClip?.[`${ex.dir}:${ex.id}`];
          const jGt = jMap?.gt?.score;
          const jAnc = jMap?.anchor?.score;
          return `<button type="button" class="rail-item" data-study-pick="${esc(ex.id)}" aria-current="${ex.id === sSelectedId}">
            <strong>${String(i + 1).padStart(2, '0')} · ${esc(title.length > 74 ? title.slice(0, 74) + '…' : title)}</strong>
            <span class="rail-scores">
              <span>Human ${Number.isFinite(hGt) ? hGt.toFixed(0) : '—'} vs ${Number.isFinite(hAnc) ? hAnc.toFixed(0) : '—'}</span>
              ${Number.isFinite(jGt) && Number.isFinite(jAnc) ? `<span>SALM-Eval ${jGt.toFixed(1)} vs ${jAnc.toFixed(1)}</span>` : ''}
            </span>
          </button>`;
        }).join('');
        $$('[data-study-pick]').forEach(b => b.addEventListener('click', () => {
          sSelectedId = b.dataset.studyPick;
          renderStudyExplorer();
        }));
      }

      if (!active) {
        studyStage.innerHTML = `<div class="stage-card"><p class="muted">No study clips match that search. Clear the filter to see all clips.</p></div>`;
        return;
      }

      const isA2s = sDir === 'a2s';
      const order = isA2s ? ['gt', 'model_b', 'model_a', 'cascaded', 'anchor'] : ['gt', 'ours', 'cascaded', 'anchor'];
      const orderedSys = order.map(k => active.systems.find(x => x.k === k)).filter(Boolean);

      studyStage.innerHTML = `
        <div class="stage-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">
            <span class="chapter-badge ${isA2s ? '' : 'teal'}" style="margin:0">${isA2s ? 'Audio → Speech' : 'Speech → Audio'} · User Study Clip ${activeIdx + 1} / ${entries.length}</span>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn subtle" id="study-prev" ${activeIdx <= 0 ? 'disabled' : ''}>← Prev</button>
              <button type="button" class="btn subtle" id="study-next" ${activeIdx >= entries.length - 1 ? 'disabled' : ''}>Next →</button>
            </div>
          </div>
          <h2 style="font-size:24px;margin-bottom:14px">${esc(isA2s ? active.caption : `“${active.text}”`)}</h2>
          <div class="audio-slot" style="margin-bottom:18px">
            <div class="audio-slot-head"><span class="slot-role">Conditioning Input</span><strong>${isA2s ? 'Environmental Audio' : 'Situated Speech'}</strong></div>
            <audio controls preload="none" src="../../audio/${esc(active.dir)}_${esc(active.id)}_input.mp3"></audio>
            <p class="slot-text">${esc(isA2s ? active.caption : `“${active.text}”`)}</p>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:10px;margin-top:16px">
            <h3 style="margin:0">Matched reference, models &amp; mismatched low anchor</h3>
            <span class="small-note">Human (0–100, ${active.systems[0]?.n || ''} raters) · SALM-Eval Qwen3-Omni (1–5)</span>
          </div>
          <div class="systems-row cols-2" style="margin-top:12px">
            ${orderedSys.map(s => renderStudyCard(active, s)).join('')}
          </div>
        </div>`;

      bindExclusiveAudio(studyStage);
      $('#study-prev')?.addEventListener('click', () => { if (activeIdx > 0) { sSelectedId = entries[activeIdx - 1].id; renderStudyExplorer(); } });
      $('#study-next')?.addEventListener('click', () => { if (activeIdx < entries.length - 1) { sSelectedId = entries[activeIdx + 1].id; renderStudyExplorer(); } });

      const q = new URLSearchParams({ direction: sDir });
      if (sSelectedId) q.set('sample', sSelectedId);
      if (sQuery.trim()) q.set('q', sQuery.trim());
      history.replaceState(null, '', `?${q}`);
    }

    $$('[data-study-dir]').forEach(b => b.addEventListener('click', () => {
      sDir = b.dataset.studyDir;
      sSelectedId = '';
      renderStudyExplorer();
    }));
    sSearchInput?.addEventListener('input', () => { sQuery = sSearchInput.value; renderStudyExplorer(); });
    $('#study-reset')?.addEventListener('click', () => { sQuery = ''; if (sSearchInput) sSearchInput.value = ''; renderStudyExplorer(); });
    $('#study-pause-btn')?.addEventListener('click', () => $$('audio').forEach(a => a.pause()));
    renderStudyExplorer();
  }

  // ==================== 5. CLUSTERED EXAMPLE EXPLORER ====================
  const explorerStage = $('#explorer-stage');
  if (explorerStage) {
    const params = new URLSearchParams(location.search);
    if (params.get('cluster') === 'matched_mismatch') {
      const d = params.get('direction') === 's2a' ? '?direction=s2a' : '';
      location.replace(`study.html${d}#study-listen`);
      return;
    }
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
      if (c.id === 'matched_mismatch') {
        let list = (humanStudy?.examples || []).filter(ex => ex.dir === direction).map(ex => ({
          humanEx: ex,
          sample: { sample_id: ex.id, audio_caption: ex.caption, speech_text: ex.text },
          note: '',
          preferredDir: ex.dir,
        }));
        if (q) {
          list = list.filter(e => [e.humanEx.id, e.humanEx.caption, e.humanEx.text, e.humanEx.anchorCaption, e.humanEx.anchorText].join(' ').toLowerCase().includes(q));
        }
        return list;
      }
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

    function humanSysLabel(dir, k) {
      if (k === 'gt') return ['Matched Reference', 'Ground truth'];
      if (k === 'anchor') return ['Deliberate Mismatch', 'Mismatched (low anchor)'];
      if (k === 'cascaded') return ['Text Cascade', 'Text cascade'];
      if (k === 'model_b') return ['Direct SALM', 'SALM-A2S-hier'];
      if (k === 'model_a') return ['Direct SALM', 'SALM-A2S-base'];
      if (k === 'ours') return ['Direct SALM', 'SALM-S2A'];
      return ['', k];
    }

    function renderHumanCard(ex, s) {
      const [role, name] = humanSysLabel(ex.dir, s.k);
      const isAnchor = s.k === 'anchor';
      const isA2s = ex.dir === 'a2s';
      const lo = s.scores?.length ? Math.min(...s.scores) : null;
      const hi = s.scores?.length ? Math.max(...s.scores) : null;
      const fillCls = isAnchor ? 'anchor' : (s.mean < 50 ? 'mid' : '');
      const sub = s.k === 'gt'
        ? (isA2s ? `“${ex.text}”` : ex.caption)
        : isAnchor
        ? `Wrong source: ${isA2s ? `“${ex.anchorText}”` : ex.anchorCaption}`
        : '';
      const badgeCls = s.mean >= 65 ? 'high' : s.mean >= 35 ? 'mid' : 'low';
      return `<article class="sys-card${isAnchor ? ' anchor-card' : ''}">
        <div class="sys-head">
          <div>
            <span class="small-note" style="font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;font-weight:700">${esc(role)}</span>
            <h3>${esc(name)}</h3>
            ${sub ? `<p class="sys-sub">${esc(sub)}</p>` : ''}
          </div>
          <span class="score-badge ${badgeCls}">${s.mean.toFixed(1)}</span>
        </div>
        <audio controls preload="none" src="../../audio/${esc(ex.dir)}_${esc(ex.id)}_${esc(s.k)}.mp3"></audio>
        <div class="human-meter">
          <div class="human-meter-head">
            <span>Human rating (${s.n} raters${lo !== null ? ` · range ${lo}–${hi}` : ''})</span>
            <strong>${s.mean.toFixed(1)} / 100</strong>
          </div>
          <span class="human-track"><span class="human-fill ${fillCls}" style="width:${Math.max(0, Math.min(100, s.mean)).toFixed(1)}%"></span></span>
        </div>
      </article>`;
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
            <span class="small-note" style="font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;font-weight:700">${sysId === 'cascade' ? 'Text Cascade' : 'Direct SALM'}</span>
            <h3>${esc(displaySysName(direction, sysId, spec?.name || sysId))}</h3>
            <p class="sys-sub">${esc(spec?.detail || '')}</p>
          </div>
          <span class="score-badge ${scoreClass(meanScore)}">${fmt2(meanScore)}</span>
        </div>
        <audio controls preload="none" src="${esc(mediaSrc(src))}"></audio>
        ${renderGroup('Output Quality', QUALITY_CRITS)}
        ${renderGroup('Input–Output Alignment', ALIGN_CRITS(direction))}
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

      const pills = $('#cluster-pills');
      if (pills) {
        pills.innerHTML = CLUSTERS.filter(cl => cl.id !== 'matched_mismatch' || humanStudy?.examples?.length).map(cl => {
          const cnt = cl.id === 'all' ? data.samples.length : cl.id === 'matched_mismatch' ? (humanStudy?.examples?.length || 20) : cl.items.length;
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

      $$('[data-ex-dir]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.exDir === direction)));

      const banner = $('#cluster-banner');
      if (banner) {
        const cls = c.tone === 'low' ? ' low' : c.tone === 'teal' ? ' teal' : '';
        banner.className = `cluster-banner${cls}`;
        banner.innerHTML = `<div><strong>${esc(c.label)}: ${esc(c.tagline)}</strong><p>${esc(c.description)}</p></div><span class="small-note" style="white-space:nowrap">${entries.length} ${entries.length === 1 ? 'clip' : 'clips'}</span>`;
      }

      const railList = $('#explorer-rail-list');
      const railCount = $('#explorer-count');
      if (railCount) railCount.textContent = `${entries.length} clip${entries.length === 1 ? '' : 's'}`;
      if (railList) {
        railList.innerHTML = entries.map((e, i) => {
          const s = e.sample;
          const title = direction === 'a2s' ? s.audio_caption : `“${s.speech_text}”`;
          if (e.humanEx) {
            const hx = e.humanEx;
            const gt = hx.systems.find(x => x.k === 'gt')?.mean;
            const anc = hx.systems.find(x => x.k === 'anchor')?.mean;
            const salm = hx.systems.find(x => x.k === (direction === 'a2s' ? 'model_b' : 'ours'))?.mean;
            return `<button type="button" class="rail-item" data-pick="${esc(s.sample_id)}" aria-current="${s.sample_id === selectedId}">
              <strong>${String(i + 1).padStart(2, '0')} · ${esc(title.length > 74 ? title.slice(0, 74) + '…' : title)}</strong>
              <span class="rail-scores">
                <span>Matched ${Number.isFinite(gt) ? gt.toFixed(0) : '—'}</span>
                <span>SALM ${Number.isFinite(salm) ? salm.toFixed(0) : '—'}</span>
                <span>Mismatched ${Number.isFinite(anc) ? anc.toFixed(0) : '—'}</span>
              </span>
            </button>`;
          }
          const scOurs = s.judgments?.[direction]?.ours?.score;
          const scCasc = s.judgments?.[direction]?.cascade?.score;
          const utm = direction === 'a2s' ? s.scores?.a2s?.ours?.utmos : null;
          return `<button type="button" class="rail-item" data-pick="${esc(s.sample_id)}" aria-current="${s.sample_id === selectedId}">
            <strong>${String(i + 1).padStart(2, '0')} · ${esc(title.length > 74 ? title.slice(0, 74) + '…' : title)}</strong>
            <span class="rail-scores">
              <span>${direction === 'a2s' ? 'SALM-hier' : 'SALM-S2A'} ${fmt2(scOurs)}</span>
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

      if (!activeEntry) {
        explorerStage.innerHTML = `<div class="stage-card"><p class="muted">No clips match that search in this group. Clear the search or switch to “All 100 Clips”.</p></div>`;
        syncUrl();
        return;
      }

      if (activeEntry.humanEx) {
        const ex = activeEntry.humanEx;
        const isA2s = direction === 'a2s';
        const order = isA2s ? ['gt', 'model_b', 'model_a', 'cascaded', 'anchor'] : ['gt', 'ours', 'cascaded', 'anchor'];
        const orderedSys = order.map(k => ex.systems.find(x => x.k === k)).filter(Boolean);
        explorerStage.innerHTML = `
          <div class="stage-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">
              <span class="chapter-badge ${isA2s ? '' : 'teal'}" style="margin:0">${isA2s ? 'Audio → Speech' : 'Speech → Audio'} · Human Study · ${activeIdx + 1} / ${entries.length}</span>
              <div style="display:flex;gap:6px">
                <button type="button" class="btn subtle" id="ex-prev" ${activeIdx <= 0 ? 'disabled' : ''}>← Prev</button>
                <button type="button" class="btn subtle" id="ex-next" ${activeIdx >= entries.length - 1 ? 'disabled' : ''}>Next →</button>
              </div>
            </div>
            <h2 style="font-size:24px;margin-bottom:14px">${esc(isA2s ? ex.caption : `“${ex.text}”`)}</h2>
            <div class="audio-slot" style="margin-bottom:18px">
              <div class="audio-slot-head"><span class="slot-role">Input</span><strong>${isA2s ? 'Environmental Audio' : 'Situated Speech'}</strong></div>
              <audio controls preload="none" src="../../audio/${esc(ex.dir)}_${esc(ex.id)}_input.mp3"></audio>
              <p class="slot-text">${esc(isA2s ? ex.caption : `“${ex.text}”`)}</p>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:10px;margin-top:16px">
              <h3 style="margin:0">Matched reference, models &amp; mismatched low anchor</h3>
              <span class="small-note">Human ratings on 0–100 scale (${humanStudy?.raters || 20} raters total · ${ex.systems[0]?.n || ''} rated this clip)</span>
            </div>
            <div class="systems-row cols-2" style="margin-top:12px">
              ${orderedSys.map(s => renderHumanCard(ex, s)).join('')}
            </div>
          </div>`;
        bindExclusiveAudio(explorerStage);
        $('#ex-prev')?.addEventListener('click', () => { if (activeIdx > 0) { selectedId = entries[activeIdx - 1].sample.sample_id; renderExplorer(); } });
        $('#ex-next')?.addEventListener('click', () => { if (activeIdx < entries.length - 1) { selectedId = entries[activeIdx + 1].sample.sample_id; renderExplorer(); } });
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
            <span class="chapter-badge ${isA2s ? '' : 'teal'}" style="margin:0">${isA2s ? 'Audio → Speech' : 'Speech → Audio'} · Clip ${esc(s.sample_id)} · ${activeIdx + 1} / ${entries.length}</span>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn subtle" id="ex-prev" ${activeIdx <= 0 ? 'disabled' : ''}>← Prev</button>
              <button type="button" class="btn subtle" id="ex-next" ${activeIdx >= entries.length - 1 ? 'disabled' : ''}>Next →</button>
            </div>
          </div>
          <h2 style="font-size:24px;margin-bottom:14px">${esc(isA2s ? s.audio_caption : `“${s.speech_text}”`)}</h2>
          <div class="pair-grid" style="margin-top:0">
            <div class="audio-slot">
              <div class="audio-slot-head"><span class="slot-role">Input</span><strong>${isA2s ? 'Environmental Audio' : 'Situated Speech'}</strong></div>
              <audio controls preload="none" src="${esc(mediaSrc(isA2s ? s.files.reference_audio : s.files.reference_speech))}"></audio>
              <p class="slot-text">${esc(isA2s ? s.audio_caption : `“${s.speech_text}”`)}</p>
            </div>
            <div class="audio-slot">
              <div class="audio-slot-head"><span class="slot-role">Paired Reference (One Possible Answer)</span><strong>${isA2s ? 'Reference Speech' : 'Reference Audio'}</strong></div>
              <audio controls preload="none" src="${esc(mediaSrc(isA2s ? s.files.reference_speech : s.files.reference_audio))}"></audio>
              <p class="slot-text">${esc(isA2s ? `“${s.speech_text}”` : s.audio_caption)}</p>
            </div>
          </div>
          <details class="clean-detail">
            <summary>Dataset notes &amp; pairing rationale (${esc(s.speaker_gender)}, ${esc(s.speaker_emotion)})</summary>
            <div>
              <p style="margin-bottom:6px"><strong>Why these two were paired:</strong> ${esc(s.reasoning)}</p>
              <p class="small-note" style="margin:0">Gender and mood labels describe the reference voice in the dataset, not the generated outputs.</p>
            </div>
          </details>
          <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:10px;margin-top:22px">
            <h3 style="margin:0">Listen to each system side by side</h3>
            <span class="small-note">Click any score row to read the judge’s reasoning and exact prompt</span>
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

  bindExclusiveAudio(document);
})();
