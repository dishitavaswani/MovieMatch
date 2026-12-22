const tie = (a, b) => (b.movie.ratingCount || 0) - (a.movie.ratingCount || 0)
  || a.movie.title.localeCompare(b.movie.title);
const utilityScore = row => row.satisfaction + (row.languageBonus || 0);
const best = (a, b) => utilityScore(b) - utilityScore(a) || tie(a, b);

export function languageBonus(movie, filters) {
  return filters.reduce((sum, f) => sum + (f?.languageMode === 'preferred' &&
    f.languages.includes(movie.language) ? 0.025 : 0), 0);
}

// Draw from previously undisplayed titles only. Callers supply eligible rows.
export function replenish(fresh, reserve, target = 10) {
  const rows = [...fresh];
  const used = new Set(rows.map(r => r.movie.id));
  while (rows.length < target && reserve.length) {
    const row = reserve.pop();
    if (!used.has(row.movie.id)) rows.push(row);
    used.add(row.movie.id);
  }
  return rows;
}

export function similarity(a, b) {
  const shared = a.genres.filter(genre => b.genres.includes(genre)).length;
  return shared / Math.max(1, a.genres.length + b.genres.length - shared);
}

// Each player's score includes neural movie affinity, content and past feedback.
export function retrieve(rows, limit) {
  const size = Math.max(limit, Math.min(160, Math.ceil(rows.length * 0.4)));
  const merged = new Set();
  for (const index of (rows[0]?.individual || []).keys()) {
    const ranked = [...rows].sort((a, b) => b.individual[index] - a.individual[index] || tie(a,b));
    for (const row of ranked.slice(0, size)) merged.add(row);
  }
  return [...merged];
}

export function shortlist(rows, limit = 8, mode = 'explore', retrieved = false) {
  if (mode === 'baseline') return [...rows].sort(best).slice(0, limit);
  const pool = (retrieved ? [...rows] : retrieve(rows, limit)).sort(best);
  if (mode === 'retrieve') return pool.slice(0, limit);
  const chosen = [];
  const redundancy = new Map();
  while (pool.length && chosen.length < limit) {
    const last = chosen.at(-1);
    const explore = mode === 'explore' && chosen.length === 4;
    let winner = 0;
    let highest = -Infinity;
    for (const [i, row] of pool.entries()) {
      const overlap = last ? Math.max(redundancy.get(row) || 0, similarity(row.movie, last.movie)) : 0;
      redundancy.set(row, overlap);
      const novelty = 1 / Math.sqrt(1 + (row.movie.ratingCount || 0) / 20);
      const utility = utilityScore(row) - 0.055 * overlap + (explore ? 0.09 * novelty : 0);
      if (utility > highest) {
        winner = i;
        highest = utility;
      }
    }
    const [next] = pool.splice(winner, 1);
    chosen.push(explore && winner > 0 ? { ...next, exploration: true } : next);
  }
  return chosen;
}
