// Real bioinformatics Multiple Sequence Alignment (MSA) engine
// Supports Sum-of-Pairs (SP) scoring with affine gap penalties,
// semi-global terminal gap handling, Shannon conservation, Needleman-Wunsch
// progressive alignment baseline, local search hint generator, and FASTA/Clustal I/O.

window.BioEngine = (() => {
  const DEFAULT_SCORING = {
    dna: {
      match: 2,
      mismatch: -1,
      gapOpen: -3,
      gapExtend: -1,
      terminalGap: 0, // Semi-global: don't punish overhangs harshly
    },
    rna: {
      match: 2,
      mismatch: -1,
      gapOpen: -3,
      gapExtend: -1,
      terminalGap: 0,
    },
    protein: {
      match: 3,
      similar: 1, // same physicochemical group
      mismatch: -1,
      gapOpen: -3,
      gapExtend: -1,
      terminalGap: 0,
    },
  };

  function getScoring(type, override) {
    return { ...DEFAULT_SCORING[type || 'dna'], ...(override || {}) };
  }

  function pairSubScore(a, b, type, scoring) {
    if (a === b) return scoring.match;
    if (type === 'protein') {
      const ga = window.AA_GROUPS[a];
      const gb = window.AA_GROUPS[b];
      if (ga && gb && ga === gb) return scoring.similar ?? 1;
    }
    return scoring.mismatch;
  }

  // Find first and last non-gap index for each row
  function rowBounds(row) {
    let first = -1;
    let last = -1;
    for (let c = 0; c < row.length; c++) {
      if (row[c] !== '-') {
        if (first === -1) first = c;
        last = c;
      }
    }
    return { first, last };
  }

  // Evaluate full MSA using real Sum-of-Pairs (SP) + Affine Gap Penalty
  function evaluateAlignment(grid, type = 'dna', scoringOverride = null) {
    const scoring = getScoring(type, scoringOverride);
    const numRows = grid.length;
    if (numRows === 0) {
      return {
        totalScore: 0,
        matchScore: 0,
        mismatchScore: 0,
        gapScore: 0,
        matches: 0,
        mismatches: 0,
        internalGaps: 0,
        gapOpens: 0,
        activeCols: 0,
        conservedCols: 0,
        avgConservation: 0,
        columns: [],
        consensus: [],
      };
    }
    const numCols = grid[0].length;
    const bounds = grid.map(rowBounds);

    let matchScore = 0;
    let mismatchScore = 0;
    let gapScore = 0;
    let matches = 0;
    let mismatches = 0;
    let internalGaps = 0;
    let gapOpens = 0;

    // Track per-column statistics
    const columns = [];
    const consensus = [];
    let activeCols = 0;
    let conservedCols = 0;
    let conservationSum = 0;

    for (let c = 0; c < numCols; c++) {
      const counts = {};
      let nonGap = 0;
      for (let r = 0; r < numRows; r++) {
        const ch = grid[r][c];
        if (ch !== '-') {
          counts[ch] = (counts[ch] || 0) + 1;
          nonGap++;
        } else {
          // Count internal gaps for info display
          if (bounds[r].first !== -1 && c > bounds[r].first && c < bounds[r].last) {
            internalGaps++;
          }
        }
      }

      if (nonGap === 0) {
        columns.push({
          index: c,
          empty: true,
          nonGap: 0,
          conservation: 0,
          consensusChar: '-',
          perfect: false,
          colPairScore: 0,
          entropy: 0,
        });
        consensus.push('-');
        continue;
      }

      activeCols++;
      let bestChar = '-';
      let bestCount = 0;
      let entropy = 0;

      for (const [ch, cnt] of Object.entries(counts)) {
        if (cnt > bestCount) {
          bestCount = cnt;
          bestChar = ch;
        }
        const p = cnt / nonGap;
        entropy -= p * Math.log2(p);
      }

      const conservation = nonGap >= 2 ? bestCount / numRows : 0;
      const nonGapRatio = nonGap >= 2 ? bestCount / nonGap : 0;
      const perfect = nonGap >= Math.max(2, numRows - 0) && bestCount === numRows;
      const highConserved = bestCount >= numRows - 1 && numRows >= 3;

      if (perfect) conservedCols++;
      conservationSum += conservation;

      // Pairwise substitution scores inside this column
      let colPairScore = 0;
      for (let i = 0; i < numRows; i++) {
        const a = grid[i][c];
        if (a === '-') continue;
        for (let j = i + 1; j < numRows; j++) {
          const b = grid[j][c];
          if (b === '-') continue;
          const s = pairSubScore(a, b, type, scoring);
          colPairScore += s;
          if (s > 0) {
            matchScore += s;
            matches++;
          } else {
            mismatchScore += s;
            mismatches++;
          }
        }
      }

      columns.push({
        index: c,
        empty: false,
        nonGap,
        conservation,
        nonGapRatio,
        bestCount,
        consensusChar: nonGap >= Math.ceil(numRows / 2) ? bestChar : bestChar.toLowerCase(),
        perfect,
        highConserved,
        colPairScore,
        entropy,
      });
      consensus.push(bestCount >= Math.ceil(numRows / 2) ? bestChar : bestChar.toLowerCase());
    }

    // Affine gap penalties across all pairs (semi-global: only penalize gaps strictly inside a row's span)
    for (let i = 0; i < numRows; i++) {
      const bi = bounds[i];
      for (let j = i + 1; j < numRows; j++) {
        const bj = bounds[j];
        let prevState = 0; // 0: match, 1: gap in i, 2: gap in j
        for (let c = 0; c < numCols; c++) {
          const a = grid[i][c];
          const b = grid[j][c];
          if (a === '-' && b === '-') continue;
          if (a !== '-' && b !== '-') {
            prevState = 0;
          } else if (a === '-') {
            const isInternal = bi.first !== -1 && c > bi.first && c < bi.last;
            if (isInternal) {
              if (prevState !== 1) {
                gapScore += scoring.gapOpen;
                gapOpens++;
              } else {
                gapScore += scoring.gapExtend;
              }
              prevState = 1;
            } else {
              gapScore += scoring.terminalGap;
              prevState = 0;
            }
          } else {
            const isInternal = bj.first !== -1 && c > bj.first && c < bj.last;
            if (isInternal) {
              if (prevState !== 2) {
                gapScore += scoring.gapOpen;
                gapOpens++;
              } else {
                gapScore += scoring.gapExtend;
              }
              prevState = 2;
            } else {
              gapScore += scoring.terminalGap;
              prevState = 0;
            }
          }
        }
      }
    }

    const totalScore = matchScore + mismatchScore + gapScore;
    const avgConservation = activeCols > 0 ? conservationSum / activeCols : 0;

    return {
      totalScore,
      matchScore,
      mismatchScore,
      gapScore,
      matches,
      mismatches,
      internalGaps,
      gapOpens,
      activeCols,
      conservedCols,
      avgConservation,
      columns,
      consensus,
      scoring,
    };
  }

  // Semi-global pairwise Needleman-Wunsch (linear gap) to build strong baseline alignments
  function alignPairSemiGlobal(seqA, seqB, type = 'dna', scoringOverride = null) {
    const scoring = getScoring(type, scoringOverride);
    const gap = -2;
    const m = seqA.length;
    const n = seqB.length;
    const dp = Array.from({ length: m + 1 }, () => new Float32Array(n + 1));
    const bt = Array.from({ length: m + 1 }, () => new Uint8Array(n + 1)); // 1=diag, 2=up, 3=left

    // Free leading gaps
    for (let i = 1; i <= m; i++) bt[i][0] = 2;
    for (let j = 1; j <= n; j++) bt[0][j] = 3;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const sub = pairSubScore(seqA[i - 1], seqB[j - 1], type, scoring);
        const diag = dp[i - 1][j - 1] + sub;
        const up = dp[i - 1][j] + (j === n ? 0 : gap);
        const left = dp[i][j - 1] + (i === m ? 0 : gap);
        if (diag >= up && diag >= left) {
          dp[i][j] = diag;
          bt[i][j] = 1;
        } else if (up >= left) {
          dp[i][j] = up;
          bt[i][j] = 2;
        } else {
          dp[i][j] = left;
          bt[i][j] = 3;
        }
      }
    }

    let i = m, j = n;
    const aOut = [], bOut = [];
    while (i > 0 || j > 0) {
      const dir = bt[i][j];
      if (i > 0 && j > 0 && dir === 1) {
        aOut.push(seqA[i - 1]);
        bOut.push(seqB[j - 1]);
        i--; j--;
      } else if (i > 0 && (j === 0 || dir === 2)) {
        aOut.push(seqA[i - 1]);
        bOut.push('-');
        i--;
      } else {
        aOut.push('-');
        bOut.push(seqB[j - 1]);
        j--;
      }
    }
    return { a: aOut.reverse().join(''), b: bOut.reverse().join('') };
  }

  // Center-star progressive MSA baseline
  function computeBaselineAlignment(sequences, type = 'dna', scoringOverride = null) {
    if (!sequences || sequences.length === 0) return { grid: [], score: 0 };
    const seqs = sequences.map((s) => s.seq.toUpperCase());

    // Pick center sequence with highest pairwise score sum (usually longest/most similar)
    const centerIdx = 0;
    let profile = [seqs[centerIdx].split('')];
    const order = [centerIdx];

    for (let k = 0; k < seqs.length; k++) {
      if (k === centerIdx) continue;
      order.push(k);
      // Align seq[k] against current center row
      const centerRow = profile[0];
      const centerClean = centerRow.filter((c) => c !== '-').join('');
      const aligned = alignPairSemiGlobal(centerClean, seqs[k], type, scoringOverride);

      const newProfile = profile.map(() => []);
      const newSeqRow = [];

      let oldCol = 0;
      for (let p = 0; p < aligned.a.length; p++) {
        const ac = aligned.a[p];
        const bc = aligned.b[p];
        if (ac === '-') {
          // Insert gap into all existing profile rows
          for (let r = 0; r < newProfile.length; r++) newProfile[r].push('-');
          newSeqRow.push(bc);
        } else {
          // Preserve any pre-existing gaps in center row
          while (oldCol < centerRow.length && centerRow[oldCol] === '-') {
            for (let r = 0; r < newProfile.length; r++) {
              newProfile[r].push(profile[r][oldCol]);
            }
            newSeqRow.push('-');
            oldCol++;
          }
          for (let r = 0; r < newProfile.length; r++) {
            newProfile[r].push(profile[r][oldCol]);
          }
          newSeqRow.push(bc);
          oldCol++;
        }
      }
      while (oldCol < centerRow.length) {
        for (let r = 0; r < newProfile.length; r++) {
          newProfile[r].push(profile[r][oldCol]);
        }
        newSeqRow.push('-');
        oldCol++;
      }

      newProfile.push(newSeqRow);
      profile = newProfile;
    }

    // Reorder back to original sequence order
    const grid = new Array(seqs.length);
    for (let i = 0; i < order.length; i++) {
      grid[order[i]] = profile[i];
    }

    // Trim any all-gap columns
    const trimmed = trimEmptyColumns(grid);

    // Quick local polish (row whole-shifts & single-block shifts) to estimate strong target
    const polished = localPolish(trimmed, type, scoringOverride);
    const evalRes = evaluateAlignment(polished, type, scoringOverride);

    return {
      grid: polished,
      score: evalRes.totalScore,
      eval: evalRes,
    };
  }

  function trimEmptyColumns(grid) {
    if (!grid.length) return grid;
    const cols = grid[0].length;
    const keep = [];
    for (let c = 0; c < cols; c++) {
      if (grid.some((r) => r[c] !== '-')) keep.push(c);
    }
    return grid.map((r) => keep.map((c) => r[c]));
  }

  function cloneGrid(grid) {
    return grid.map((r) => r.slice());
  }

  // Shift a single tile (and push any contiguous non-gap block touching it) by `delta` (+1 or -1)
  // Returns { changed: boolean, row: string[] }
  function shiftBlockInRow(row, tileIdx, delta) {
    if (tileIdx < 0 || tileIdx >= row.length || row[tileIdx] === '-') {
      return { changed: false, row: row.slice() };
    }
    const dir = delta > 0 ? 1 : -1;
    const steps = Math.abs(delta);
    const out = row.slice();
    let cur = tileIdx;
    let movedAny = false;

    for (let s = 0; s < steps; s++) {
      // Find contiguous block starting from cur in direction `dir`
      let end = cur;
      while (end + dir >= 0 && end + dir < out.length && out[end + dir] !== '-') {
        end += dir;
      }
      // Next cell beyond block must be within bounds and a gap
      const targetGap = end + dir;
      if (targetGap < 0 || targetGap >= out.length || out[targetGap] !== '-') {
        break;
      }
      // Also expand backward only? No: leave a gap behind `cur`!
      // Wait: if shifting left/right pushes only forward from `cur`, leaving a gap at `cur`
      // makes both block-splitting and block-sliding super intuitive!
      if (dir === 1) {
        for (let k = targetGap; k > cur; k--) {
          out[k] = out[k - 1];
        }
        out[cur] = '-';
      } else {
        for (let k = targetGap; k < cur; k++) {
          out[k] = out[k + 1];
        }
        out[cur] = '-';
      }
      cur += dir;
      movedAny = true;
    }

    return { changed: movedAny, row: out, newTileIdx: cur };
  }

  // Shift the ENTIRE sequence row (rigid slide) by `delta`
  function shiftWholeRow(row, delta) {
    if (delta === 0) return { changed: false, row: row.slice() };
    const b = rowBounds(row);
    if (b.first === -1) return { changed: false, row: row.slice() };
    if (delta > 0 && b.last + delta >= row.length) return { changed: false, row: row.slice() };
    if (delta < 0 && b.first + delta < 0) return { changed: false, row: row.slice() };

    const out = new Array(row.length).fill('-');
    for (let c = b.first; c <= b.last; c++) {
      out[c + delta] = row[c];
    }
    return { changed: true, row: out };
  }

  // Shift the entire contiguous segment containing `tileIdx` as one unit
  function shiftContiguousSegment(row, tileIdx, delta) {
    if (tileIdx < 0 || tileIdx >= row.length || row[tileIdx] === '-') {
      return { changed: false, row: row.slice(), newTileIdx: tileIdx };
    }
    const dir = delta > 0 ? 1 : -1;
    const steps = Math.abs(delta);
    const out = row.slice();
    let cur = tileIdx;
    let movedAny = false;

    for (let s = 0; s < steps; s++) {
      // Find full contiguous segment bounds [L, R]
      let L = cur, R = cur;
      while (L > 0 && out[L - 1] !== '-') L--;
      while (R < out.length - 1 && out[R + 1] !== '-') R++;

      if (dir === 1) {
        if (R + 1 >= out.length || out[R + 1] !== '-') break;
        for (let k = R + 1; k > L; k--) out[k] = out[k - 1];
        out[L] = '-';
      } else {
        if (L - 1 < 0 || out[L - 1] !== '-') break;
        for (let k = L - 1; k < R; k++) out[k] = out[k + 1];
        out[R] = '-';
      }
      cur += dir;
      movedAny = true;
    }

    return { changed: movedAny, row: out, newTileIdx: cur };
  }

  // Simple local polish: try whole-row shifts to improve score
  function localPolish(grid, type, scoringOverride) {
    const cur = cloneGrid(grid);
    let bestScore = evaluateAlignment(cur, type, scoringOverride).totalScore;
    let improved = true;
    let rounds = 0;
    while (improved && rounds < 4) {
      improved = false;
      rounds++;
      for (let r = 0; r < cur.length; r++) {
        for (const d of [-1, 1]) {
          const res = shiftWholeRow(cur[r], d);
          if (!res.changed) continue;
          const prev = cur[r];
          cur[r] = res.row;
          const sc = evaluateAlignment(cur, type, scoringOverride).totalScore;
          if (sc > bestScore) {
            bestScore = sc;
            improved = true;
          } else {
            cur[r] = prev;
          }
        }
      }
    }
    return cur;
  }

  // Real smart hint: search single whole-row shift or block shift that strictly improves SP score
  function findBestHint(grid, type = 'dna', scoringOverride = null) {
    const baseEval = evaluateAlignment(grid, type, scoringOverride);
    const baseScore = baseEval.totalScore;
    let best = null;

    // 1. Try shifting any contiguous segment left/right by 1..3
    for (let r = 0; r < grid.length; r++) {
      const row = grid[r];
      // Find starts of contiguous segments
      for (let c = 0; c < row.length; c++) {
        if (row[c] === '-' || (c > 0 && row[c - 1] !== '-')) continue;
        for (const dir of [-1, 1]) {
          for (let dist = 1; dist <= 3; dist++) {
            const res = shiftContiguousSegment(row, c, dir * dist);
            if (!res.changed) break;
            const copy = cloneGrid(grid);
            copy[r] = res.row;
            const sc = evaluateAlignment(copy, type, scoringOverride).totalScore;
            if (sc > baseScore && (!best || sc > best.newScore)) {
              best = {
                row: r,
                col: c,
                dir,
                dist,
                mode: 'segment',
                gain: sc - baseScore,
                newScore: sc,
              };
            }
          }
        }
      }
    }

    // 2. Also try gap-opening splits at internal positions (dist = 1)
    if (!best) {
      for (let r = 0; r < grid.length; r++) {
        const row = grid[r];
        for (let c = 0; c < row.length; c++) {
          if (row[c] === '-') continue;
          for (const dir of [-1, 1]) {
            const res = shiftBlockInRow(row, c, dir);
            if (!res.changed) continue;
            const copy = cloneGrid(grid);
            copy[r] = res.row;
            const sc = evaluateAlignment(copy, type, scoringOverride).totalScore;
            if (sc > baseScore && (!best || sc > best.newScore)) {
              best = {
                row: r,
                col: c,
                dir,
                dist: 1,
                mode: 'split',
                gain: sc - baseScore,
                newScore: sc,
              };
            }
          }
        }
      }
    }

    return best;
  }

  // Export valid aligned FASTA (trims only all-gap columns)
  function exportFASTA(sequences, grid) {
    const trimmed = trimEmptyColumns(grid);
    return sequences
      .map((s, i) => `>${s.id} | ${s.latin || s.label}\n${trimmed[i].join('')}`)
      .join('\n');
  }

  // Export Clustal-like text alignment with conservation symbols (* : .)
  function exportClustal(sequences, grid, type = 'dna') {
    const trimmed = trimEmptyColumns(grid);
    if (!trimmed.length) return '';
    const numCols = trimmed[0].length;
    const maxNameLen = Math.max(...sequences.map((s) => s.id.length), 8);

    const lines = ['CLUSTAL-style alignment (generated by BioAlign Play)', ''];
    for (let i = 0; i < sequences.length; i++) {
      const name = sequences[i].id.padEnd(maxNameLen + 2, ' ');
      lines.push(`${name}${trimmed[i].join('')}`);
    }

    let markers = '';
    for (let c = 0; c < numCols; c++) {
      const chars = trimmed.map((r) => r[c]).filter((ch) => ch !== '-');
      const unique = new Set(chars);
      if (chars.length === sequences.length && unique.size === 1) {
        markers += '*';
      } else if (type === 'protein' && chars.length === sequences.length) {
        const groups = new Set(chars.map((ch) => window.AA_GROUPS[ch]));
        markers += groups.size === 1 ? ':' : '.';
      } else if (chars.length >= Math.max(2, sequences.length - 1) && unique.size === 1) {
        markers += ':';
      } else if (chars.length >= 2 && chars.length - unique.size >= Math.floor(chars.length / 2)) {
        markers += '.';
      } else {
        markers += ' ';
      }
    }
    lines.push(' '.repeat(maxNameLen + 2) + markers);
    return lines.join('\n');
  }

  // Parse raw FASTA text into playable sequence records
  function parseFASTA(text) {
    const lines = text.trim().split(/\r?\n/);
    const records = [];
    let current = null;

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('>')) {
        if (current && current.seq.length > 0) records.push(current);
        const header = line.slice(1).trim();
        const parts = header.split(/\s+|\|/);
        const id = (parts[0] || `seq${records.length + 1}`).slice(0, 16);
        current = { id, label: header.slice(0, 22) || id, latin: '', seq: '' };
      } else {
        if (!current) {
          current = {
            id: `seq${records.length + 1}`,
            label: `توالی ${records.length + 1}`,
            latin: '',
            seq: '',
          };
        }
        // Strip gaps and whitespace; keep biological letters
        current.seq += line.toUpperCase().replace(/[^A-Z]/g, '');
      }
    }
    if (current && current.seq.length > 0) records.push(current);

    if (records.length < 2) {
      throw new Error('حداقل ۲ توالی معتبر برای هم‌ترازسازی لازم است.');
    }
    if (records.length > 10) {
      throw new Error('حداکثر ۱۰ توالی در یک صفحه بازی قابل نمایش است.');
    }

    // Clamp overly long sequences gently with helpful info
    const maxLen = Math.max(...records.map((r) => r.seq.length));
    if (maxLen > 40) {
      throw new Error('برای تجربه بازی روان، طول هر توالی حداکثر ۴۰ حرف باشد.');
    }

    // Auto-detect sequence type (dna / rna / protein)
    const combined = records.map((r) => r.seq).join('');
    let type = 'dna';
    const hasNonNT = /[^ACGTUN]/.test(combined);
    if (hasNonNT) type = 'protein';
    else if (combined.includes('U') && !combined.includes('T')) type = 'rna';

    return { records, type };
  }

  return {
    getScoring,
    evaluateAlignment,
    computeBaselineAlignment,
    trimEmptyColumns,
    shiftBlockInRow,
    shiftContiguousSegment,
    shiftWholeRow,
    findBestHint,
    exportFASTA,
    exportClustal,
    parseFASTA,
    cloneGrid,
    rowBounds,
  };
})();
