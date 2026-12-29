// Ordered, finite retries scoped to one movie. Never borrow art from another card.
export function nextPoster(movie, failed) {
  if (!movie?.poster) return null;
  const sources = [...new Set([movie.poster, ...(movie.posterBackups || [])])];
  const index = sources.indexOf(failed);
  return index < 0 ? null : sources[index + 1] || null;
}
