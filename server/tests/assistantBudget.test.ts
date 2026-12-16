import { expect, test } from 'vitest';
import { interpretBudget } from '../src/services/assistantBudget.js';

test.each([
  ['بدي ساعة وقلادة سوا بـ 500 ليرة', 500, 'combined'],
  ['بدي ساعة وقلادة، معي خمسمية ليرة للقطعتين سوا', 500, 'combined'],
  ['ميزانيتي ٥٠٠', 500, 'combined'],
  ['ميزانيتي ۵۰۰', 500, 'combined'],
  ['معي نص ألف', 500, 'combined'],
  ['معي خمس مية', 500, 'combined'],
  ['معي سبعمية وخمسين ليرة', 750, 'combined'],
  ['I have five hundred and fifty pounds', 550, 'combined'],
  ['A watch and necklace together under 1,500', 1500, 'combined'],
  ['بدي كل قطعة ما تتجاوز ٣٠٠', 300, 'per-item'],
  ['300 لكل قطعة', 300, 'per-item'],
  ['Each watch can cost up to three hundred', 300, 'per-item'],
  ['اقترحلي ساعة رجالية تناسب اللبس الرسمي', null, 'combined'],
  ['Can you show me two watches?', null, 'combined'],
  ['I have a 42 mm watch. Suggest a necklace.', null, 'combined'],
])('interprets %s', (message, amount, mode) => {
  expect(interpretBudget([message])).toEqual({ amount, currency: 'SYP', mode });
});

test('preserves, replaces and clears a budget and gives explicit fields precedence', () => {
  const history = ['I have five hundred pounds'];
  expect(interpretBudget([...history, 'And something formal?']).amount).toBe(500);
  expect(interpretBudget([...history, 'Actually, increase my budget to ٧٠٠']).amount).toBe(700);
  expect(interpretBudget([...history, 'بدون ميزانية']).amount).toBeNull();
  expect(interpretBudget(['Under 500 USD']).currency).toBe('other');
  expect(interpretBudget(['Under 500 USD each'], 450, 'combined')).toEqual({
    amount: 450,
    currency: 'SYP',
    mode: 'combined',
  });
  expect(interpretBudget(history, null).amount).toBeNull();
});

test.each([
  ['طيب زيد الميزانية لخمسين ألف', 50_000],
  ['خلي الميزانية ثلاثين ألف', 30_000],
  ['نزل الميزانية لعشرين ألف', 20_000],
  ['خليها خمسين ألف', 50_000],
  ['خليها خمسين ألف سوا', 50_000],
  ['Actually, increase my budget to fifty thousand.', 50_000],
  ['طيب زيد الميزانية لـ ٥٠٠٠٠ ليرة', 50_000],
  ['ارفع الميزانية من 500 ليرة لخمسين ألف', 50_000],
  ['Increase my budget from 500 SYP to fifty thousand.', 50_000],
  ['شيل الميزانية', null],
])('uses the latest customer budget in %s', (message, amount) => {
  expect(interpretBudget(['بدي ساعة وقلادة سوا بـ 500 ليرة', message])).toEqual({
    amount,
    currency: 'SYP',
    mode: 'combined',
  });
});

test('preserves a per-item mode across cap edits and removal until it is explicitly changed', () => {
  const turns = ['بدي كل قطعة ما تتجاوز 500 ليرة', 'خليها خمسين ألف'];
  expect(interpretBudget(turns)).toMatchObject({ amount: 50_000, mode: 'per-item' });
  expect(interpretBudget([...turns, 'بلا ميزانية'])).toMatchObject({
    amount: null,
    mode: 'per-item',
  });
  expect(interpretBudget([...turns, 'خلي الميزانية خمسين ألف سوا'])).toMatchObject({
    amount: 50_000,
    mode: 'combined',
  });
  expect(interpretBudget(['خليها خمسين ألف']).amount).toBeNull();
});
