// Common 24-dimensional, nine-epoch trainer for signed, user-contiguous item rows.
export function fitNeural({records,used,starts,ids,exportIds,pairwise=false}) {
const width = 24;
let seed = 173;
function random() {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
}
const size = (ids.size + 1) * width;
const input = Float32Array.from({ length: size }, () => (random() - 0.5) * 0.16);
const pass = input.map(value => -value);
const output = Float32Array.from({ length: size }, () => (random() - 0.5) * 0.16);
const bias = new Float32Array(ids.size + 1);
const count = new Uint32Array(ids.size + 1);
for (let i = 0; i < used; i++) {
  const id = Math.abs(records[i]);
  count[id]++;
  if (records[i] > 0) bias[id]++;
}
for (let id = 1; id <= ids.size; id++) bias[id] = Math.log((bias[id] + 5) / (count[id] - bias[id] + 5));

const hidden = new Float64Array(width);
const gradient = new Float64Array(width);
const users = Array.from({ length: starts.length - 1 }, (_, i) => i);
function shuffle(array, start, end) {
  for (let i = end - 1; i > start; i--) {
    const j = start + Math.floor(random() * (i - start + 1));
    const swap = array[i];
    array[i] = array[j];
    array[j] = swap;
  }
}
// Each block has disjoint context and targets. Backpropagate binary
// cross-entropy through the nonlinear user tower into signed movie embeddings.
for (let epoch = 0; epoch < 9; epoch++) {
  const rate = 0.035 * (1 - epoch / 9);
  shuffle(users, 0, users.length);
  let loss = 0;
  let targets = 0;
  let pairs = 0;
  let rankingLoss = 0;
  for (const user of users) {
    const end = starts[user + 1];
    shuffle(records, starts[user], end);
    for (let start = starts[user]; start + 12 < end; start += 36) {
      hidden.fill(0);
      gradient.fill(0);
      for (let i = start; i < start + 12; i++) {
        const offset = Math.abs(records[i]) * width;
        const table = records[i] > 0 ? input : pass;
        const scale = 1 / Math.sqrt(12);
        for (let j = 0; j < width; j++) hidden[j] += table[offset + j] * scale;
      }
      for (let j = 0; j < width; j++) hidden[j] = Math.tanh(hidden[j]);
      // Adjacent shuffled targets of opposite polarity form within-user
      // comparisons. Add half-weight BPR to the pointwise objective.
      if (pairwise) {
        for (let i = start + 12; i + 1 < Math.min(end, start + 36); i += 2) {
          const positive = Math.max(records[i], records[i + 1]);
          const negative = -Math.min(records[i], records[i + 1]);
          if (positive <= 0 || negative <= 0) continue;
          const high = positive * width;
          const low = negative * width;
          let margin = bias[positive] - bias[negative];
          for (let j = 0; j < width; j++) margin += hidden[j] * (output[high + j] - output[low + j]);
          const delta = 0.5 / (1 + Math.exp(margin));
          rankingLoss += Math.log1p(Math.exp(-margin));
          pairs++;
          bias[positive] += rate * delta;
          bias[negative] -= rate * delta;
          for (let j = 0; j < width; j++) {
            gradient[j] += delta * (output[high + j] - output[low + j]);
            output[high + j] += rate * delta * hidden[j];
            output[low + j] -= rate * delta * hidden[j];
          }
        }
      }
      for (let i = start + 12; i < Math.min(end, start + 36); i++) {
        const id = Math.abs(records[i]);
        const offset = id * width;
        let logit = bias[id];
        for (let j = 0; j < width; j++) logit += output[offset + j] * hidden[j];
        const target = Number(records[i] > 0);
        const error = target - 1 / (1 + Math.exp(-logit));
        loss += error * error;
        targets++;
        bias[id] += rate * error;
        for (let j = 0; j < width; j++) {
          const value = output[offset + j];
          gradient[j] += error * value;
          output[offset + j] += rate * (error * hidden[j] - 0.001 * value);
        }
      }
      for (let i = start; i < start + 12; i++) {
        const offset = Math.abs(records[i]) * width;
        const table = records[i] > 0 ? input : pass;
        const scale = 1 / Math.sqrt(12);
        for (let j = 0; j < width; j++) {
          const value = table[offset + j];
          table[offset + j] += rate * (gradient[j] * (1 - hidden[j] ** 2) * scale - 0.003 * value);
        }
      }
    }
  }
  console.log({ epoch: epoch + 1, targets, trainingBrier: loss / targets, pairs, pairLoss: pairs ? rankingLoss / pairs : null });
}
const items = {};
for (const [movie, id] of ids) {
  if (!exportIds.has(movie) || !count[id]) continue;
  const row = array => Array.from(array.subarray(id * width, (id + 1) * width), x => +x.toFixed(5));
  items[movie] = { input: row(input), pass: row(pass), output: row(output), bias: bias[id], count: count[id] };
}
return {width,items};
}
