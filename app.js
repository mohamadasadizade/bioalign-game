// BioAlign Interactive Controller
// Connects real MSA BioEngine with tactile drag-and-drop gameplay,
// Undo/Redo, Web Audio feedback, Bio-view morphing, hints, confetti, and FASTA I/O.

(() => {
  const STORAGE_KEY = 'bioalign_progress_v1';
  const LANG_KEY = 'bioalign_lang_v1';

  const savedLang = (() => {
    try {
      const v = localStorage.getItem(LANG_KEY);
      return v === 'en' || v === 'fa' ? v : 'fa';
    } catch {
      return 'fa';
    }
  })();

  const state = {
    lang: savedLang,
    levels: [...window.BIO_LEVELS],
    currentLevelIdx: 0,
    grid: [],
    initialGrid: [],
    baseline: null, // { grid, score, eval }
    eval: null,
    prevScore: 0,
    moves: 0,
    undoStack: [],
    redoStack: [],
    dragMode: 'split', // 'split' | 'segment' | 'row'
    viewMode: 'game', // 'game' | 'bio'
    showLetters: true,
    soundOn: true,
    selected: null, // { r, c }
    hint: null, // { row, col, dir, dist, mode, gain }
    showingAlgo: false,
    savedUserGrid: null,
    victoryShownForLevel: {},
    progress: loadProgress(),
    drag: null,
  };

  // --- Sound Engine (Web Audio API, zero dependencies) ---
  let audioCtx = null;
  function getAudioCtx() {
    if (!state.soundOn) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration = 0.09, type = 'sine', gainVal = 0.07) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playMoveSound(deltaScore) {
    if (deltaScore > 0) {
      const pitch = Math.min(820, 420 + deltaScore * 18);
      playTone(pitch, 0.11, 'triangle', 0.08);
      if (deltaScore >= 6) {
        setTimeout(() => playTone(pitch * 1.25, 0.13, 'sine', 0.06), 45);
      }
    } else if (deltaScore < 0) {
      playTone(230, 0.08, 'sine', 0.045);
    } else {
      playTone(340, 0.05, 'sine', 0.035);
    }
  }

  function playColumnLockSound() {
    playTone(587.33, 0.16, 'triangle', 0.07);
    setTimeout(() => playTone(880, 0.22, 'sine', 0.06), 60);
  }

  function playVictorySound() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.34, 'triangle', 0.08), idx * 95);
    });
  }

  function playBlockedSound() {
    playTone(165, 0.09, 'sawtooth', 0.03);
  }

  // --- Persistence ---
  function loadProgress() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
    } catch {}
  }

  function getCurrentLevel() {
    return state.levels[state.currentLevelIdx];
  }

  // --- DOM refs ---
  const el = {
    levelStrip: document.getElementById('level-strip'),
    badgeType: document.getElementById('badge-type'),
    badgeDiff: document.getElementById('badge-diff'),
    badgeParStatus: document.getElementById('badge-par-status'),
    levelTitle: document.getElementById('level-title'),
    levelSubtitle: document.getElementById('level-subtitle'),
    scoreCurrent: document.getElementById('score-current'),
    scoreDelta: document.getElementById('score-delta'),
    scorePar: document.getElementById('score-par'),
    starsRow: document.getElementById('stars-row'),
    scoreBar: document.getElementById('score-bar'),
    parMarker: document.getElementById('par-marker'),
    conservedSummary: document.getElementById('conserved-summary'),
    movesSummary: document.getElementById('moves-summary'),
    speciesList: document.getElementById('species-list'),
    colTop: document.getElementById('col-top'),
    alignmentRows: document.getElementById('alignment-rows'),
    consensusRow: document.getElementById('consensus-row'),
    bioBarsRow: document.getElementById('bio-bars-row'),
    liveTip: document.getElementById('live-tip'),
    directionBadge: document.getElementById('direction-badge'),
    mMatches: document.getElementById('m-matches'),
    mMatchPts: document.getElementById('m-match-pts'),
    mMismatches: document.getElementById('m-mismatches'),
    mMismatchPts: document.getElementById('m-mismatch-pts'),
    mGaps: document.getElementById('m-gaps'),
    mGapPts: document.getElementById('m-gap-pts'),
    mConservation: document.getElementById('m-conservation'),
    mActiveCols: document.getElementById('m-active-cols'),
    consensusString: document.getElementById('consensus-string'),
    scienceNote: document.getElementById('science-note'),
    legendRow: document.getElementById('legend-row'),
    btnModeGame: document.getElementById('btn-mode-game'),
    btnModeBio: document.getElementById('btn-mode-bio'),
    btnLetters: document.getElementById('btn-letters'),
    btnUndo: document.getElementById('btn-undo'),
    btnRedo: document.getElementById('btn-redo'),
    btnHint: document.getElementById('btn-hint'),
    btnAddCol: document.getElementById('btn-add-col'),
    btnTrim: document.getElementById('btn-trim'),
    btnAlgo: document.getElementById('btn-algo'),
    btnReset: document.getElementById('btn-reset'),
    btnSound: document.getElementById('btn-sound'),
    btnFasta: document.getElementById('btn-fasta'),
    btnHelp: document.getElementById('btn-help'),
    tooltip: document.getElementById('tile-tooltip'),
    toast: document.getElementById('toast'),
    victoryToast: document.getElementById('victory-toast'),
    victoryStars: document.getElementById('victory-stars'),
    victoryTitle: document.getElementById('victory-title'),
    victoryDesc: document.getElementById('victory-desc'),
    btnVicExport: document.getElementById('btn-vic-export'),
    btnVicNext: document.getElementById('btn-vic-next'),
    btnVicClose: document.getElementById('btn-vic-close'),
    fastaModal: document.getElementById('fasta-modal'),
    helpModal: document.getElementById('help-modal'),
    fastaExportText: document.getElementById('fasta-export-text'),
    clustalExportText: document.getElementById('clustal-export-text'),
    fastaImportText: document.getElementById('fasta-import-text'),
    importError: document.getElementById('import-error'),
    confettiCanvas: document.getElementById('confetti-canvas'),
  };

  // --- Utilities ---
  let toastTimer = null;
  function showToast(msg, ms = 2400) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add('hidden'), ms);
  }

  function t() {
    return window.BIO_I18N[state.lang] || window.BIO_I18N.fa;
  }

  function lvlLoc(lvl) {
    if (lvl.custom) {
      const tr = t();
      return {
        title: tr.customTitle(lvl.sequences.length),
        subtitle: tr.customSub(lvl.type),
        difficulty: tr.customDiff,
        scienceNote: tr.customNote,
        species: {},
      };
    }
    return t().levels[lvl.id] || {
      title: lvl.title,
      subtitle: lvl.subtitle,
      difficulty: lvl.difficulty,
      scienceNote: lvl.scienceNote,
      species: {},
    };
  }

  function spLabel(lvl, sp) {
    const loc = lvlLoc(lvl);
    return (loc.species && loc.species[sp.id]) || sp.label;
  }

  function toFaDigits(num) {
    if (state.lang !== 'fa') return String(num);
    return String(num).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
  }

  function buildInitialGrid(level) {
    const maxLen = Math.max(...level.sequences.map((s) => s.seq.length));
    const maxShift = Math.max(0, ...(level.initialShifts || [0]));
    const numCols = Math.max(maxLen + (level.extraCols ?? 6), maxLen + maxShift + 2);

    return level.sequences.map((s, r) => {
      const shift = level.initialShifts ? (level.initialShifts[r] || 0) : (r % 4) * 2;
      const row = new Array(numCols).fill('-');
      const seq = s.seq.toUpperCase();
      for (let i = 0; i < seq.length; i++) {
        if (shift + i < numCols) row[shift + i] = seq[i];
      }
      return row;
    });
  }

  function tileClassFor(ch, type) {
    if (type === 'protein') {
      const grp = window.AA_GROUPS[ch] || 'special';
      return `tile-grp-${grp}`;
    }
    return `tile-${ch}`;
  }

  function getStars(score, parScore) {
    if (parScore <= 0) return score > 0 ? 3 : 1;
    const ratio = score / parScore;
    if (ratio >= 1) return 3;
    if (ratio >= 0.82) return 2;
    if (ratio >= 0.58) return 1;
    return 0;
  }

  function applyStaticTranslations() {
    const tr = t();
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'fa' ? 'rtl' : 'ltr';
    document.title = tr.pageTitle;

    const btnFa = document.getElementById('btn-lang-fa');
    const btnEn = document.getElementById('btn-lang-en');
    if (btnFa && btnEn) {
      btnFa.classList.toggle('active', state.lang === 'fa');
      btnEn.classList.toggle('active', state.lang === 'en');
    }

    const setText = (id, val) => {
      const node = document.getElementById(id);
      if (node) node.textContent = val;
    };
    const setHTML = (id, val) => {
      const node = document.getElementById(id);
      if (node) node.innerHTML = val;
    };
    const setTitle = (id, val) => {
      const node = document.getElementById(id);
      if (node) node.title = val;
    };

    setText('brand-name', tr.brandName);
    setText('brand-sub', tr.brandSub);
    setText('btn-mode-game', tr.modeGame);
    setTitle('btn-mode-game', tr.modeGameTitle);
    setText('btn-mode-bio', tr.modeBio);
    setTitle('btn-mode-bio', tr.modeBioTitle);
    setTitle('btn-fasta', tr.fastaTitle);
    setTitle('btn-sound', tr.soundTitle);
    setTitle('btn-help', tr.helpTitle);
    setText('score-label', tr.scoreLabel);
    setText('par-label', tr.parLabel);
    setTitle('par-marker', tr.parMarkerTitle);
    setText('drag-mode-label', tr.dragModeLabel);
    setText('drag-split', tr.dragSplit);
    setTitle('drag-split', tr.dragSplitTitle);
    setText('drag-segment', tr.dragSegment);
    setTitle('drag-segment', tr.dragSegmentTitle);
    setText('drag-row', tr.dragRow);
    setTitle('drag-row', tr.dragRowTitle);
    setText('btn-letters', tr.btnLetters);
    setTitle('btn-letters', tr.btnLettersTitle);
    setText('btn-undo', tr.btnUndo);
    setTitle('btn-undo', tr.btnUndoTitle);
    setText('btn-redo', tr.btnRedo);
    setTitle('btn-redo', tr.btnRedoTitle);
    setText('btn-hint', tr.btnHint);
    setTitle('btn-hint', tr.btnHintTitle);
    setText('btn-add-col', tr.btnAddCol);
    setTitle('btn-add-col', tr.btnAddColTitle);
    setText('btn-trim', tr.btnTrim);
    setTitle('btn-trim', tr.btnTrimTitle);
    setText('btn-algo', state.showingAlgo ? tr.btnAlgoBack : tr.btnAlgo);
    setTitle('btn-algo', tr.btnAlgoTitle);
    setText('btn-reset', tr.btnReset);
    setTitle('btn-reset', tr.btnResetTitle);
    setText('species-header', tr.speciesHeader);
    setText('species-footer-label', tr.consensusFooter);
    el.liveTip.textContent = tr.tips[state.dragMode] || tr.defaultTip;
    setText('bio-drawer-title', tr.bioDrawerTitle);
    setText('bio-live-dot', tr.bioLiveDot);
    setText('m-matches-label', tr.mMatchesLabel);
    setText('m-mismatches-label', tr.mMismatchesLabel);
    setText('m-gaps-label', tr.mGapsLabel);
    setText('m-conservation-label', tr.mConservationLabel);
    setText('consensus-preview-label', tr.consensusPreviewLabel);
    setText('btn-vic-export', tr.vicExport);
    setText('btn-vic-next', tr.vicNext);
    setText('btn-vic-close', tr.vicClose);
    setText('fasta-modal-title', tr.fastaModalTitle);
    setText('tab-btn-export-fasta', tr.tabExportFasta);
    setText('tab-btn-export-clustal', tr.tabExportClustal);
    setText('tab-btn-import-fasta', tr.tabImportFasta);
    setHTML('fasta-desc', tr.fastaDesc);
    setHTML('clustal-desc', tr.clustalDesc);
    setHTML('import-desc', tr.importDesc);
    setText('btn-copy-fasta', tr.btnCopyFasta);
    setText('btn-download-fasta', tr.btnDownloadFasta);
    setText('btn-copy-clustal', tr.btnCopyClustal);
    setText('btn-load-sample', tr.btnLoadSample);
    setText('btn-submit-import', tr.btnSubmitImport);
    setText('help-modal-title', tr.helpModalTitle);
    setHTML('help-intro', tr.helpIntro);
    const ul = document.getElementById('help-bullets');
    if (ul) ul.innerHTML = tr.helpBullets.map((b) => `<li>${b}</li>`).join('');
    setText('btn-help-gotit', tr.helpGotIt);
  }

  function setLanguage(lang) {
    if (lang !== 'fa' && lang !== 'en') return;
    state.lang = lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch {}
    hideTooltip();
    applyStaticTranslations();
    renderLevelStrip();
    renderMissionHeader();
    renderLegend();
    renderBoard();
    renderStats(false);
    showToast(t().langSwitched);
  }

  // --- Load Level ---
  function loadLevel(idx) {
    hideTooltip();
    state.currentLevelIdx = idx;
    const level = getCurrentLevel();
    state.showingAlgo = false;
    state.savedUserGrid = null;
    el.btnAlgo.classList.remove('active');
    el.btnAlgo.textContent = t().btnAlgo;

    state.initialGrid = buildInitialGrid(level);
    state.grid = window.BioEngine.cloneGrid(state.initialGrid);
    state.baseline = window.BioEngine.computeBaselineAlignment(level.sequences, level.type);
    state.undoStack = [];
    state.redoStack = [];
    state.moves = 0;
    state.selected = null;
    state.hint = null;

    state.eval = window.BioEngine.evaluateAlignment(state.grid, level.type);
    state.prevScore = state.eval.totalScore;

    renderLevelStrip();
    renderMissionHeader();
    renderLegend();
    renderBoard();
    renderStats(false);
    updateHistoryButtons();
  }

  // --- Rendering ---
  function renderLevelStrip() {
    const tr = t();
    el.levelStrip.innerHTML = '';
    state.levels.forEach((lvl, i) => {
      const rec = state.progress[lvl.id];
      const stars = rec ? rec.stars : 0;
      const loc = lvlLoc(lvl);
      const btn = document.createElement('button');
      btn.className = `level-card ${i === state.currentLevelIdx ? 'active' : ''}`;
      const typeLabel = tr.typeLabels[lvl.type] || lvl.type.toUpperCase();
      btn.innerHTML = `
        <div class="level-card-top">
          <span class="level-num">${lvl.custom ? tr.typeLabels.custom : toFaDigits(i + 1)}</span>
          <span class="level-card-stars">${[1, 2, 3].map((n) => `<span class="${stars >= n ? 'lit' : ''}">★</span>`).join('')}</span>
        </div>
        <div class="level-card-name">${loc.title}</div>
        <div class="level-card-type">${typeLabel} · ${loc.difficulty}</div>
      `;
      btn.addEventListener('click', () => loadLevel(i));
      el.levelStrip.appendChild(btn);
    });
  }

  function renderMissionHeader() {
    const level = getCurrentLevel();
    const loc = lvlLoc(level);
    el.levelTitle.textContent = loc.title;
    el.levelSubtitle.textContent = loc.subtitle;
    el.scienceNote.textContent = loc.scienceNote;

    el.badgeType.textContent = level.type === 'protein' ? 'PROTEIN' : level.type.toUpperCase();
    el.badgeType.className = `pill pill-type ${level.type}`;
    el.badgeDiff.textContent = loc.difficulty;
    el.scorePar.textContent = state.baseline.score;
    if (el.directionBadge) {
      el.directionBadge.textContent = level.type === 'protein' ? 'N → C' : '5′ → 3′';
    }
  }

  function renderLegend() {
    const level = getCurrentLevel();
    const tr = t();
    if (level.type === 'protein') {
      const groups = [
        ['hydrophobic', 'H'],
        ['polar', 'S'],
        ['positive', 'K'],
        ['negative', 'D'],
        ['special', 'C'],
      ];
      el.legendRow.innerHTML = groups
        .map(
          ([g, sample]) =>
            `<span class="legend-item"><span class="legend-swatch tile-grp-${g}">${sample}</span>${tr.legendGroups[g]}</span>`
        )
        .join('');
    } else {
      const bases = level.type === 'rna' ? ['A', 'U', 'G', 'C'] : ['A', 'T', 'G', 'C'];
      el.legendRow.innerHTML = bases
        .map(
          (b) =>
            `<span class="legend-item"><span class="legend-swatch tile-${b}">${b}</span>${tr.legendBases[b]}</span>`
        )
        .join('');
    }
  }

  function renderBoard() {
    const level = getCurrentLevel();
    const grid = state.grid;
    const numRows = grid.length;
    const numCols = numRows ? grid[0].length : 0;
    const colsEval = state.eval.columns;
    const bounds = grid.map(window.BioEngine.rowBounds);

    // Species column
    el.speciesList.innerHTML = '';
    level.sequences.forEach((s) => {
      const label = spLabel(level, s);
      const div = document.createElement('div');
      div.className = 'species-item';
      div.innerHTML = `
        <div class="species-name" title="${label}">${label}</div>
        ${s.latin ? `<div class="species-latin">${s.latin}</div>` : ''}
      `;
      el.speciesList.appendChild(div);
    });

    // Top conservation column indicators
    el.colTop.innerHTML = '';
    for (let c = 0; c < numCols; c++) {
      const ce = colsEval[c];
      const cell = document.createElement('div');
      cell.className = `col-top-cell ${ce.perfect ? 'perfect' : ce.highConserved ? 'high' : ''}`;
      if (ce.perfect) {
        cell.innerHTML = `<span class="col-star" title="${t().starPerfectTitle}">★</span>`;
      } else {
        cell.textContent = c + 1;
      }
      el.colTop.appendChild(cell);
    }

    // Alignment Rows
    el.alignmentRows.innerHTML = '';
    for (let r = 0; r < numRows; r++) {
      const rowEl = document.createElement('div');
      rowEl.className = 'seq-row';
      rowEl.dataset.row = r;

      for (let c = 0; c < numCols; c++) {
        const ch = grid[r][c];
        const ce = colsEval[c];
        const slot = document.createElement('div');
        slot.className = `cell-slot ${
          ce.empty ? 'col-empty' : ce.perfect ? 'col-perfect' : ce.highConserved ? 'col-high' : ''
        }`;
        slot.dataset.row = r;
        slot.dataset.col = c;

        if (ch === '-') {
          const isInternal = bounds[r].first !== -1 && c > bounds[r].first && c < bounds[r].last;
          const gap = document.createElement('div');
          gap.className = `gap-dot ${isInternal ? 'internal-gap' : ''}`;
          gap.textContent = state.viewMode === 'bio' || isInternal ? '−' : '·';
          slot.appendChild(gap);
        } else {
          const tile = document.createElement('div');
          const isSelected = state.selected && state.selected.r === r && state.selected.c === c;
          const isHint = state.hint && state.hint.row === r && state.hint.col === c;
          tile.className = `bio-tile ${tileClassFor(ch, level.type)} ${
            ce.perfect ? 'perfect-match' : ''
          } ${isSelected ? 'selected' : ''} ${isHint ? 'hint-target' : ''}`;
          tile.dataset.row = r;
          tile.dataset.col = c;
          tile.dataset.char = ch;
          if (isHint) {
            tile.dataset.hintArrow = state.hint.dir > 0 ? '→' : '←';
          }
          const glyph = document.createElement('span');
          glyph.className = 'tile-glyph';
          glyph.textContent = ch;
          tile.appendChild(glyph);

          attachTileEvents(tile, r, c);
          slot.appendChild(tile);
        }
        rowEl.appendChild(slot);
      }
      el.alignmentRows.appendChild(rowEl);
    }

    // Consensus Row
    el.consensusRow.innerHTML = '';
    for (let c = 0; c < numCols; c++) {
      const ce = colsEval[c];
      const cell = document.createElement('div');
      cell.className = `consensus-cell ${ce.perfect ? 'perfect' : ce.highConserved ? 'high' : ''}`;
      cell.textContent = ce.empty ? '·' : ce.consensusChar;
      el.consensusRow.appendChild(cell);
    }

    // Conservation Bar Chart
    el.bioBarsRow.innerHTML = '';
    for (let c = 0; c < numCols; c++) {
      const ce = colsEval[c];
      const pct = Math.round(ce.conservation * 100);
      const wrap = document.createElement('div');
      wrap.className = 'cons-bar-slot';
      const fill = document.createElement('div');
      fill.className = `cons-bar-fill ${ce.perfect ? 'perfect' : ce.highConserved ? 'high' : ''}`;
      fill.style.height = ce.empty ? '0%' : `${Math.max(8, pct)}%`;
      const lbl = document.createElement('span');
      lbl.className = 'cons-bar-pct';
      lbl.textContent = ce.empty ? '' : `${pct}%`;
      wrap.appendChild(fill);
      wrap.appendChild(lbl);
      el.bioBarsRow.appendChild(wrap);
    }
  }

  function renderStats(animateDelta = true) {
    const ev = state.eval;
    const par = state.baseline.score;
    const score = ev.totalScore;
    const diff = score - state.prevScore;

    el.scoreCurrent.textContent = score;

    if (animateDelta && diff !== 0) {
      el.scoreCurrent.classList.remove('bump-up', 'bump-down');
      el.scoreDelta.classList.remove('show-pos', 'show-neg');
      void el.scoreCurrent.offsetWidth;
      if (diff > 0) {
        el.scoreCurrent.classList.add('bump-up');
        el.scoreDelta.textContent = `+${diff}`;
        el.scoreDelta.classList.add('show-pos');
      } else {
        el.scoreCurrent.classList.add('bump-down');
        el.scoreDelta.textContent = `${diff}`;
        el.scoreDelta.classList.add('show-neg');
      }
      setTimeout(() => {
        el.scoreCurrent.classList.remove('bump-up', 'bump-down');
        el.scoreDelta.classList.remove('show-pos', 'show-neg');
      }, 650);
    }

    // Progress bar (scale so Par sits at 85% so beating par is visibly rewarded!)
    const maxScale = Math.max(par / 0.85, score, 10);
    const pct = Math.max(0, Math.min(100, (score / maxScale) * 100));
    const parPct = par > 0 ? Math.max(0, Math.min(100, (par / maxScale) * 100)) : 85;
    el.scoreBar.style.width = `${pct}%`;
    el.parMarker.style.left = `${parPct}%`;

    // Stars
    const stars = getStars(score, par);
    el.starsRow.querySelectorAll('.star').forEach((s) => {
      const n = Number(s.dataset.star);
      s.classList.toggle('lit', stars >= n);
    });

    const tr = t();
    const beatPar = !state.showingAlgo && score >= par && par > 0;
    const strictlyBeat = !state.showingAlgo && score > par && par > 0;
    el.badgeParStatus.classList.toggle('hidden', !beatPar);
    el.badgeParStatus.textContent = strictlyBeat ? tr.badgeBeatPar : tr.badgeMatchPar;

    el.conservedSummary.textContent = `${toFaDigits(ev.conservedCols)} ${tr.conservedSuffix}`;
    el.movesSummary.textContent = `${toFaDigits(state.moves)} ${tr.movesSuffix}`;

    // Bio drawer metrics
    el.mMatches.textContent = ev.matches;
    el.mMatchPts.innerHTML = `<bdo dir="ltr">+${ev.matchScore}</bdo> ${tr.ptsUnit}`;
    el.mMismatches.textContent = ev.mismatches;
    el.mMismatchPts.innerHTML = `<bdo dir="ltr">${ev.mismatchScore}</bdo> ${tr.ptsUnit}`;
    el.mGaps.textContent = ev.internalGaps;
    el.mGapPts.innerHTML = `<bdo dir="ltr">${ev.gapScore}</bdo> ${tr.affineUnit}`;
    el.mConservation.textContent = `${Math.round(ev.avgConservation * 100)}%`;
    el.mActiveCols.textContent = `${ev.activeCols} ${tr.activeColsUnit}`;

    const trimmedCons = ev.consensus.filter((_, i) => !ev.columns[i].empty).join('');
    el.consensusString.textContent = trimmedCons || '---';

    // Save high score (only when user is playing, not previewing algo)
    if (!state.showingAlgo) {
      const lvl = getCurrentLevel();
      const prev = state.progress[lvl.id];
      if (!prev || score > prev.score || stars > prev.stars) {
        state.progress[lvl.id] = {
          score: Math.max(score, prev ? prev.score : -9999),
          stars: Math.max(stars, prev ? prev.stars : 0),
        };
        saveProgress();
        renderLevelStrip();
      }
      if (beatPar && !state.victoryShownForLevel[lvl.id]) {
        state.victoryShownForLevel[lvl.id] = true;
        triggerVictory(strictlyBeat, score, par, stars);
      }
    }

    state.prevScore = score;
  }

  function updateHistoryButtons() {
    el.btnUndo.disabled = state.undoStack.length === 0;
    el.btnRedo.disabled = state.redoStack.length === 0;
  }

  // --- Move Operations ---
  function applyRowShift(r, c, delta, modeOverride = null, pushUndo = true) {
    const mode = modeOverride || state.dragMode;
    const row = state.grid[r];
    if (!row) return { changed: false, newTileIdx: c };

    let res;
    if (mode === 'row') {
      res = window.BioEngine.shiftWholeRow(row, delta);
      res.newTileIdx = res.changed ? c + delta : c;
    } else if (mode === 'segment') {
      res = window.BioEngine.shiftContiguousSegment(row, c, delta);
    } else {
      res = window.BioEngine.shiftBlockInRow(row, c, delta);
    }

    if (!res.changed) return res;

    if (state.showingAlgo) {
      state.showingAlgo = false;
      el.btnAlgo.classList.remove('active');
      el.btnAlgo.textContent = t().btnAlgo;
    }

    if (pushUndo) {
      state.undoStack.push(window.BioEngine.cloneGrid(state.grid));
      if (state.undoStack.length > 80) state.undoStack.shift();
      state.redoStack = [];
    }

    const prevConserved = state.eval.conservedCols;
    const prevScore = state.eval.totalScore;
    state.grid[r] = res.row;
    state.moves++;
    state.hint = null;
    state.selected = { r, c: res.newTileIdx ?? c };

    const level = getCurrentLevel();
    state.eval = window.BioEngine.evaluateAlignment(state.grid, level.type);

    if (state.eval.conservedCols > prevConserved) {
      playColumnLockSound();
    } else {
      playMoveSound(state.eval.totalScore - prevScore);
    }

    renderBoard();
    renderStats(true);
    updateHistoryButtons();
    return res;
  }

  // --- Tile Drag & Hover Events ---
  function attachTileEvents(tile, r, c) {
    tile.addEventListener('pointerenter', (e) => {
      if (state.drag) return;
      showTooltip(e, r, c);
    });
    tile.addEventListener('pointermove', (e) => {
      if (state.drag) return;
      positionTooltip(e);
    });
    tile.addEventListener('pointerleave', hideTooltip);

    tile.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      hideTooltip();
      getAudioCtx();

      const slotWidth = tile.parentElement.getBoundingClientRect().width;
      const gap = parseFloat(getComputedStyle(el.alignmentRows.firstChild).gap) || 5;
      const stepPx = slotWidth + gap;

      state.selected = { r, c };
      state.drag = {
        r,
        c,
        startX: e.clientX,
        lastStep: 0,
        stepPx,
        beforeGrid: window.BioEngine.cloneGrid(state.grid),
        moved: false,
      };
      try {
        el.alignmentRows.setPointerCapture(e.pointerId);
      } catch {}
      tile.classList.add('dragging');
      tile.closest('.seq-row').classList.add('row-dragging');

      const pointerId = e.pointerId;
      const onMove = (ev) => {
        if (!state.drag) return;
        const dx = ev.clientX - state.drag.startX;
        const steps = Math.round(dx / state.drag.stepPx);
        if (steps !== state.drag.lastStep) {
          const delta = steps - state.drag.lastStep;
          const dir = delta > 0 ? 1 : -1;
          let movedAny = false;
          for (let s = 0; s < Math.abs(delta); s++) {
            const res = applySingleDragStep(state.drag.r, state.drag.c, dir);
            if (res.changed) {
              state.drag.c = res.newTileIdx;
              state.drag.lastStep += dir;
              movedAny = true;
            } else {
              playBlockedSound();
              const blockedEl = el.alignmentRows.querySelector(
                `.bio-tile[data-row="${state.drag.r}"][data-col="${state.drag.c}"]`
              );
              if (blockedEl) {
                blockedEl.classList.add('bump-blocked');
                setTimeout(() => blockedEl.classList.remove('bump-blocked'), 260);
              }
              break;
            }
          }
          if (movedAny) {
            state.drag.moved = true;
          }
        }
      };

      const onUp = () => {
        try {
          el.alignmentRows.releasePointerCapture(pointerId);
        } catch {}
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointercancel', onUp);
        if (!state.drag) return;
        if (state.drag.moved) {
          state.undoStack.push(state.drag.beforeGrid);
          if (state.undoStack.length > 80) state.undoStack.shift();
          state.redoStack = [];
          state.moves++;
          updateHistoryButtons();
          renderStats(false);
        } else {
          // Simple click -> select for keyboard arrow nudging
          renderBoard();
        }
        state.drag = null;
      };

      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
      document.addEventListener('pointercancel', onUp);
    });
  }

  function applySingleDragStep(r, c, dir) {
    const mode = state.dragMode;
    const row = state.grid[r];
    let res;
    if (mode === 'row') {
      res = window.BioEngine.shiftWholeRow(row, dir);
      res.newTileIdx = res.changed ? c + dir : c;
    } else if (mode === 'segment') {
      res = window.BioEngine.shiftContiguousSegment(row, c, dir);
    } else {
      res = window.BioEngine.shiftBlockInRow(row, c, dir);
    }
    if (!res.changed) return res;

    if (state.showingAlgo) {
      state.showingAlgo = false;
      el.btnAlgo.classList.remove('active');
      el.btnAlgo.textContent = t().btnAlgo;
    }

    const prevConserved = state.eval.conservedCols;
    const prevScore = state.eval.totalScore;
    state.grid[r] = res.row;
    state.hint = null;
    state.selected = { r, c: res.newTileIdx ?? c };

    const level = getCurrentLevel();
    state.eval = window.BioEngine.evaluateAlignment(state.grid, level.type);

    if (state.eval.conservedCols > prevConserved) {
      playColumnLockSound();
    } else {
      playMoveSound(state.eval.totalScore - prevScore);
    }

    renderBoard();
    renderStats(true);
    return res;
  }

  // --- Tooltip ---
  function showTooltip(e, r, c) {
    const level = getCurrentLevel();
    const tr = t();
    const ch = state.grid[r][c];
    if (ch === '-') return;
    const sp = level.sequences[r];
    const colEval = state.eval.columns[c];
    const pct = Math.round(colEval.conservation * 100);
    let bioText = '';
    if (level.type === 'protein') {
      const name = state.lang === 'en' ? (window.AA_NAMES_EN[ch] || ch) : (window.AA_NAMES_FA[ch] || ch);
      const gKey = window.AA_GROUPS[ch];
      const grp = state.lang === 'en' ? (window.AA_GROUP_LABELS_EN[gKey] || '') : (window.AA_GROUP_LABELS[gKey] || '');
      bioText = `<strong>${ch}</strong> — ${name}<br/>${tr.tooltip.chemGroup} ${grp}`;
    } else {
      const info = state.lang === 'en' ? window.BASE_INFO_EN[ch] : window.BASE_INFO[ch];
      bioText = info
        ? `<strong>${ch}</strong> — ${info.name}<br/>${info.desc}`
        : `<strong>${ch}</strong>`;
    }
    el.tooltip.innerHTML = `${bioText}<br/>${tr.tooltip.species} ${spLabel(level, sp)} · ${tr.tooltip.conservation} <strong>${pct}%</strong>`;
    el.tooltip.classList.remove('hidden');
    positionTooltip(e);
  }

  function positionTooltip(e) {
    const x = Math.min(window.innerWidth - 255, e.clientX + 14);
    const y = Math.min(window.innerHeight - 95, e.clientY + 14);
    el.tooltip.style.left = `${x}px`;
    el.tooltip.style.top = `${y}px`;
  }

  function hideTooltip() {
    el.tooltip.classList.add('hidden');
  }

  // --- Victory & Confetti ---
  function triggerVictory(strictlyBeat, score, par, stars) {
    const tr = t();
    playVictorySound();
    launchConfetti();
    el.victoryStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    el.victoryTitle.textContent = strictlyBeat ? tr.vicBeatTitle : tr.vicMatchTitle;
    el.victoryDesc.textContent = strictlyBeat ? tr.vicBeatDesc(score, par) : tr.vicMatchDesc(score, par);
    el.victoryToast.classList.remove('hidden');
  }

  function launchConfetti() {
    const canvas = el.confettiCanvas;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#10b981', '#0ea5e9', '#f59e0b', '#f43f5e', '#a855f7', '#fde047'];
    const particles = Array.from({ length: 110 }, () => ({
      x: canvas.width * 0.5 + (Math.random() - 0.5) * 180,
      y: canvas.height * 0.36,
      vx: (Math.random() - 0.5) * 13,
      vy: -Math.random() * 11 - 4,
      size: 6 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      life: 1,
    }));

    function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of particles) {
        if (p.life <= 0) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.28;
        p.rot += p.vrot;
        p.life -= 0.014;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
      if (alive) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(frame);
  }

  // --- Controls Wiring ---
  document.getElementById('btn-lang-fa').addEventListener('click', () => setLanguage('fa'));
  document.getElementById('btn-lang-en').addEventListener('click', () => setLanguage('en'));

  el.btnModeGame.addEventListener('click', () => {
    hideTooltip();
    state.viewMode = 'game';
    document.body.classList.remove('mode-bio');
    el.btnModeGame.classList.add('active');
    el.btnModeGame.setAttribute('aria-selected', 'true');
    el.btnModeBio.classList.remove('active');
    el.btnModeBio.setAttribute('aria-selected', 'false');
    renderBoard();
    showToast(t().toasts.gameMode);
  });

  el.btnModeBio.addEventListener('click', () => {
    hideTooltip();
    state.viewMode = 'bio';
    document.body.classList.add('mode-bio');
    el.btnModeBio.classList.add('active');
    el.btnModeBio.setAttribute('aria-selected', 'true');
    el.btnModeGame.classList.remove('active');
    el.btnModeGame.setAttribute('aria-selected', 'false');
    renderBoard();
    showToast(t().toasts.bioMode);
  });

  document.querySelectorAll('.tool-pill[data-drag-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tool-pill[data-drag-mode]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.dragMode = btn.dataset.dragMode;
      el.liveTip.textContent = t().tips[state.dragMode];
    });
  });

  el.btnLetters.addEventListener('click', () => {
    state.showLetters = !state.showLetters;
    document.body.classList.toggle('hide-letters', !state.showLetters);
    el.btnLetters.classList.toggle('active', state.showLetters);
    showToast(state.showLetters ? t().toasts.lettersOn : t().toasts.lettersOff);
  });

  el.btnSound.addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    el.btnSound.textContent = state.soundOn ? '🔊' : '🔇';
    showToast(state.soundOn ? t().toasts.soundOn : t().toasts.soundOff);
  });

  function doUndo() {
    if (!state.undoStack.length) return;
    state.redoStack.push(window.BioEngine.cloneGrid(state.grid));
    state.grid = state.undoStack.pop();
    state.hint = null;
    state.eval = window.BioEngine.evaluateAlignment(state.grid, getCurrentLevel().type);
    renderBoard();
    renderStats(true);
    updateHistoryButtons();
  }

  function doRedo() {
    if (!state.redoStack.length) return;
    state.undoStack.push(window.BioEngine.cloneGrid(state.grid));
    state.grid = state.redoStack.pop();
    state.hint = null;
    state.eval = window.BioEngine.evaluateAlignment(state.grid, getCurrentLevel().type);
    renderBoard();
    renderStats(true);
    updateHistoryButtons();
  }

  el.btnUndo.addEventListener('click', doUndo);
  el.btnRedo.addEventListener('click', doRedo);

  el.btnHint.addEventListener('click', () => {
    const level = getCurrentLevel();
    const tr = t();
    const hint = window.BioEngine.findBestHint(state.grid, level.type);
    if (!hint) {
      showToast(tr.toasts.hintNone);
      return;
    }
    state.hint = hint;
    const dirTxt = hint.dir > 0 ? tr.toasts.dirRight : tr.toasts.dirLeft;
    const sp = spLabel(level, level.sequences[hint.row]);
    showToast(tr.toasts.hintFound(sp, dirTxt, hint.gain), 3400);
    renderBoard();
  });

  el.btnAddCol.addEventListener('click', () => {
    if (state.grid[0].length >= 48) {
      showToast(t().toasts.colMax);
      return;
    }
    state.undoStack.push(window.BioEngine.cloneGrid(state.grid));
    state.redoStack = [];
    state.grid.forEach((r) => r.push('-'));
    state.eval = window.BioEngine.evaluateAlignment(state.grid, getCurrentLevel().type);
    renderBoard();
    renderStats(false);
    updateHistoryButtons();
    showToast(t().toasts.colAdded);
  });

  el.btnTrim.addEventListener('click', () => {
    const trimmed = window.BioEngine.trimEmptyColumns(state.grid);
    if (trimmed[0].length === state.grid[0].length) {
      showToast(t().toasts.noEmptyCols);
      return;
    }
    state.undoStack.push(window.BioEngine.cloneGrid(state.grid));
    state.redoStack = [];
    state.grid = trimmed;
    state.selected = null;
    state.hint = null;
    state.eval = window.BioEngine.evaluateAlignment(state.grid, getCurrentLevel().type);
    renderBoard();
    renderStats(false);
    updateHistoryButtons();
    showToast(t().toasts.trimmed);
  });

  el.btnAlgo.addEventListener('click', () => {
    const level = getCurrentLevel();
    const tr = t();
    if (!state.showingAlgo) {
      state.savedUserGrid = window.BioEngine.cloneGrid(state.grid);
      const padWidth = Math.max(state.grid[0].length, state.baseline.grid[0].length);
      state.grid = state.baseline.grid.map((row) => {
        const copy = row.slice();
        while (copy.length < padWidth) copy.push('-');
        return copy;
      });
      state.showingAlgo = true;
      el.btnAlgo.classList.add('active');
      el.btnAlgo.textContent = tr.btnAlgoBack;
      showToast(tr.toasts.algoView(state.baseline.score));
    } else {
      state.grid = state.savedUserGrid || window.BioEngine.cloneGrid(state.initialGrid);
      state.showingAlgo = false;
      el.btnAlgo.classList.remove('active');
      el.btnAlgo.textContent = tr.btnAlgo;
      showToast(tr.toasts.algoBack);
    }
    state.eval = window.BioEngine.evaluateAlignment(state.grid, level.type);
    renderBoard();
    renderStats(false);
  });

  el.btnReset.addEventListener('click', () => {
    state.undoStack.push(window.BioEngine.cloneGrid(state.grid));
    state.redoStack = [];
    state.showingAlgo = false;
    el.btnAlgo.classList.remove('active');
    el.btnAlgo.textContent = t().btnAlgo;
    state.grid = window.BioEngine.cloneGrid(state.initialGrid);
    state.moves = 0;
    state.hint = null;
    state.selected = null;
    state.eval = window.BioEngine.evaluateAlignment(state.grid, getCurrentLevel().type);
    state.prevScore = state.eval.totalScore;
    renderBoard();
    renderStats(false);
    updateHistoryButtons();
    showToast(t().toasts.resetDone);
  });

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) doRedo();
      else doUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      doRedo();
      return;
    }
    if (state.selected && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      const res = applyRowShift(state.selected.r, state.selected.c, dir);
      if (!res.changed) playBlockedSound();
    }
  });

  // --- Victory Modal Buttons ---
  el.btnVicClose.addEventListener('click', () => el.victoryToast.classList.add('hidden'));
  el.btnVicExport.addEventListener('click', () => {
    el.victoryToast.classList.add('hidden');
    openFastaModal('export-fasta');
  });
  el.btnVicNext.addEventListener('click', () => {
    el.victoryToast.classList.add('hidden');
    const next = (state.currentLevelIdx + 1) % state.levels.length;
    loadLevel(next);
  });

  // --- FASTA & Help Modals ---
  function openFastaModal(tabId = 'export-fasta') {
    hideTooltip();
    const level = getCurrentLevel();
    el.fastaExportText.value = window.BioEngine.exportFASTA(level.sequences, state.grid);
    el.clustalExportText.value = window.BioEngine.exportClustal(level.sequences, state.grid, level.type);
    el.importError.classList.add('hidden');
    switchModalTab(tabId);
    el.fastaModal.classList.remove('hidden');
  }

  function switchModalTab(tabId) {
    el.fastaModal.querySelectorAll('.tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    el.fastaModal.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `tab-${tabId}`);
    });
  }

  el.btnFasta.addEventListener('click', () => openFastaModal('export-fasta'));
  el.btnHelp.addEventListener('click', () => {
    hideTooltip();
    el.helpModal.classList.remove('hidden');
  });
  el.alignmentRows.addEventListener('pointerleave', hideTooltip);

  el.fastaModal.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchModalTab(btn.dataset.tab));
  });

  document.querySelectorAll('.modal-close').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.close;
      document.getElementById(id).classList.add('hidden');
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((bd) => {
    bd.addEventListener('click', (e) => {
      if (e.target === bd) bd.classList.add('hidden');
    });
  });

  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      showToast(t().toasts.copyFailed);
    }
  }

  document.getElementById('btn-copy-fasta').addEventListener('click', () => {
    copyText(el.fastaExportText.value, t().toasts.copiedFasta);
  });
  document.getElementById('btn-copy-clustal').addEventListener('click', () => {
    copyText(el.clustalExportText.value, t().toasts.copiedClustal);
  });
  document.getElementById('btn-download-fasta').addEventListener('click', () => {
    const level = getCurrentLevel();
    const fname = `${level.id}_aligned.fasta`;
    const blob = new Blob([el.fastaExportText.value + '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fname;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t().toasts.downloaded(fname));
  });

  document.getElementById('btn-load-sample').addEventListener('click', () => {
    el.fastaImportText.value = `>Human_BRCA1_motif
ATGGAAGGAAGGTT
>Mouse_BRCA1_motif
GAAGGAAGGTTCAA
>Dog_BRCA1_motif
CGATGGAAGGAAGG
>Chicken_BRCA1
ATGGAAGGGAGGTT
>Zebrafish_BRCA1
TGGAAAGAAGGTTC`;
    el.importError.classList.add('hidden');
  });

  document.getElementById('btn-submit-import').addEventListener('click', () => {
    try {
      const { records, type } = window.BioEngine.parseFASTA(el.fastaImportText.value);
      const customId = `custom-${Date.now()}`;
      const shifts = records.map((_, i) => (i * 2) % 5);
      const newLevel = {
        id: customId,
        title: `توالی سفارشی (${records.length} ردیف)`,
        subtitle: `بارگذاری شده توسط شما — نوع تشخیص‌داده‌شده: ${type.toUpperCase()}`,
        type,
        difficulty: 'سفارشی',
        custom: true,
        extraCols: 7,
        scienceNote:
          'این مرحله مستقیماً از توالی‌های FASTA خودتان ساخته شده است! امتیاز هدف به صورت خودکار توسط الگوریتم پایه نیمه‌جهانی Needleman-Wunsch محاسبه شده است.',
        sequences: records,
        initialShifts: shifts,
      };
      state.levels.push(newLevel);
      el.fastaModal.classList.add('hidden');
      loadLevel(state.levels.length - 1);
      showToast(t().toasts.customCreated);
    } catch (err) {
      el.importError.textContent = err.message;
      el.importError.classList.remove('hidden');
    }
  });

  // --- Boot ---
  applyStaticTranslations();
  loadLevel(0);
})();
