import { execFileSync } from 'node:child_process';

for (const checkpoint of ['v2', 'ranking']) {
  for (const weight of [0, 2]) {
    console.log({ checkpoint, contentWeight: weight });
    execFileSync(process.execPath, ['scripts/train-movielens.js', '--pairs', '--test-pairs', '--neural=0.75'], {
      stdio: 'inherit',
      env: {
        ...process.env,
        MOVIEMATCH_NEURAL: './data/neural-' + checkpoint + '.json',
        MOVIEMATCH_CONTENT: String(weight)
      }
    });
  }
}
