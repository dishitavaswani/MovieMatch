import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = process.env.MOVIEMATCH_DATA_DIR || fileURLToPath(new URL('../.data/', import.meta.url));
const rooms = await readFile(join(directory, 'rooms.json'), 'utf8').catch(error => {
  if (error.code === 'ENOENT') return '[]';
  throw error;
});
const completed = JSON.parse(rooms).map(room => room.feedback).filter(item => item?.completedAt);
if (!completed.length) console.log('No completed post-watch rating pairs yet.');
for (const mutual of [true, false]) {
  const rows = completed.filter(item => item.mutual === mutual);
  if (!rows.length) continue;
  const mean = fn => rows.reduce((total, row) => total + fn(row), 0) / rows.length;
  const success = row => Number(Math.min(...row.ratings) >= 4);
  console.log({
    source: mutual ? 'Mutual likes' : 'Recommendations',
    completed: rows.length,
    averageStars: mean(row => (row.ratings[0] + row.ratings[1]) / 2),
    bothLikedRate: mean(success),
    originalBrier: mean(row => (row.base - success(row)) ** 2),
    adjustedBrier: mean(row => (row.forecast - success(row)) ** 2)
  });
}
