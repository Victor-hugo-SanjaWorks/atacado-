/**
 * Utilitários de benchmark leves (sem dependências externas).
 */
import assert from 'node:assert/strict';

/**
 * @param {() => void} fn
 * @param {number} [iterations]
 * @returns {number} ms médio por iteração
 */
export function benchSync(fn, iterations = 500) {
  const start = performance.now();
  for (let i = 0; i < iterations; i++) fn();
  return (performance.now() - start) / iterations;
}

/**
 * @param {() => Promise<void>} fn
 * @param {number} [iterations]
 * @returns {Promise<number>}
 */
export async function benchAsync(fn, iterations = 20) {
  const start = performance.now();
  for (let i = 0; i < iterations; i++) await fn();
  return (performance.now() - start) / iterations;
}

/**
 * @param {number[]} samplesMs
 * @param {number} percentile 0–1
 */
export function percentile(samplesMs, percentile) {
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * percentile));
  return sorted[idx];
}

/**
 * @param {number} actualMs
 * @param {number} maxMs
 * @param {string} label
 */
export function assertUnderMs(actualMs, maxMs, label) {
  assert.ok(
    actualMs <= maxMs,
    `${label}: ${actualMs.toFixed(2)}ms (limite ${maxMs}ms)`
  );
}
