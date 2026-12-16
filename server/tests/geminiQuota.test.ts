import { expect, test } from 'vitest';
import { createGeminiQuota, geminiInputFits, resultSchema } from '../src/services/gemini.js';

test('provider quota uses a rolling minute and Pacific calendar days', () => {
  let time = Date.parse('2026-07-14T07:00:00Z');
  const quota = createGeminiQuota(() => time);
  for (let minute = 0; minute < 37; minute++) {
    for (let request = 0; request < 12; request++) quota.take();
    expect(() => quota.take()).toThrow('request limit');
    time += 60000;
  }
  for (let request = 0; request < 6; request++) quota.take();
  expect(() => quota.take()).toThrow('request limit');
  time = Date.parse('2026-07-15T06:59:59Z');
  expect(() => quota.take()).toThrow('request limit');
  time += 1000;
  expect(() => quota.take()).not.toThrow();
});

test('the rolling minute remains in force across Pacific midnight', () => {
  let time = Date.parse('2026-12-16T07:59:59Z');
  const quota = createGeminiQuota(() => time);
  for (let request = 0; request < 12; request++) quota.take();
  time += 1000;
  expect(() => quota.take()).toThrow('request limit');
  time += 59000;
  expect(() => quota.take()).not.toThrow();
});

test('structured provider response checks integer IDs and bounded input', () => {
  const output = {
    message: 'Happy to help.',
    mode: 'alternatives',
    productIds: [1.5],
    budget: null,
    budgetMode: 'combined',
    currency: null,
    clarify: false,
    requirements: [],
  };
  expect(resultSchema.safeParse(output).success).toBe(false);
  expect(resultSchema.safeParse({ ...output, productIds: [1] }).success).toBe(true);
  expect(geminiInputFits('مرحبا')).toBe(true);
  expect(geminiInputFits('ب'.repeat(10000))).toBe(false);
});
