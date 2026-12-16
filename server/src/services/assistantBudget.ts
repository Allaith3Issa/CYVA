const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
const storeCurrency = /\b(?:syp|syrian pounds?)\b|ليره|ليرات|ل[.]?س/u;
const foreignCurrency =
  /[$€£¥₺]|\b(?:usd|eur|gbp|aed|sar|try|lbp|egp|jod|cad|aud|dollars?|euros?|riyals?|dirhams?|sterling|(?:british|egyptian|lebanese) pounds?|turkish lira)\b|دولار|يورو|درهم|ريال|جنيه|لير[هه] (?:تركي[هه]|لبناني[هه])/u;
const perItem =
  /\b(?:per (?:item|piece|product|watch|necklace|belt)|(?:for )?each)\b|(?:لكل|عكل|كل) (?:قطعه|وحده|ساعه|قلاده|حزام)/u;
const combined = /\b(?:combined|total|together|for both)\b|المجموع|سوا|مع بعض|للقطعتين/u;
const clear =
  /\b(?:no budget(?: limit)?|without (?:a |the )?budget|(?:remove|ignore|forget) (?:my |the )?budget)\b|بدون ميزاني[هه]|بلا ميزاني[هه]|ما (?:في|عندي) (?:ميزاني[هه]|حد)|(?:انسى|الغي|شيل) الميزاني[هه]/u;
const budgetCue =
  /\b(?:budget|under|up to|less than|at most|no more than|can spend|can cost)\b|ميزاني[ته]|بحدود|بحد اقصى|ما تتجاوز|لا يتجاوز|اقل من|تحت|حدود|سقف/u;
const budgetEdit =
  /\b(?:increase|raise|decrease|lower|reduce|set|change|make)\b|(?:^|[^\p{L}])(?:زيد|زود|ارفع|علي|نزل|خفض|قلل|خلي|حط|غير)(?:ها)?(?=$|[^\p{L}])/u;
const implicitEdit =
  /\b(?:make|set|change) it\b|(?:^|[^\p{L}])(?:زيد|زود|ارفع|علي|نزل|خفض|قلل|خلي|حط|غير)ها(?=$|[^\p{L}])/u;
const amountWords: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  واحد: 1,
  اثنين: 2,
  اتنين: 2,
  اثنان: 2,
  ثلاث: 3,
  تلات: 3,
  ثلاثه: 3,
  تلاته: 3,
  اربع: 4,
  اربعه: 4,
  خمس: 5,
  خمسه: 5,
  ست: 6,
  سته: 6,
  سبع: 7,
  سبعه: 7,
  ثمان: 8,
  تمان: 8,
  ثمانيه: 8,
  تمانيه: 8,
  تسع: 9,
  تسعه: 9,
  عشره: 10,
  عشرين: 20,
  ثلاثين: 30,
  تلاتين: 30,
  اربعين: 40,
  خمسين: 50,
  ستين: 60,
  سبعين: 70,
  ثمانين: 80,
  تمانين: 80,
  تسعين: 90,
  ميه: 100,
  مئه: 100,
  ميتين: 200,
  مئتين: 200,
  مائتين: 200,
  تلاتميه: 300,
  ثلاثميه: 300,
  ثلاثمئه: 300,
  اربعميه: 400,
  اربعمئه: 400,
  خمسميه: 500,
  خمسمئه: 500,
  خمسمائه: 500,
  ستميه: 600,
  ستمئه: 600,
  سبعميه: 700,
  سبعمئه: 700,
  ثمانميه: 800,
  تمانميه: 800,
  ثمانمئه: 800,
  تسعميه: 900,
  تسعمئه: 900,
  الفين: 2000,
  الفان: 2000,
};
const scales: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  million: 1000000,
  ميه: 100,
  مئه: 100,
  مائه: 100,
  الف: 1000,
};
const halfWord = /^(?:half|نص|نصف)$/u;

function isAmountWord(word: string) {
  return Object.hasOwn(amountWords, word) || Object.hasOwn(scales, word) || halfWord.test(word);
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}|ـ/gu, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩۰-۹]/g, (digit) =>
      String(Math.max(arabicDigits.indexOf(digit), persianDigits.indexOf(digit))),
    )
    .replace(/(?<=\d)[,٬](?=\d{3}(?:\D|$))/g, '')
    .replace(/[٫]/g, '.');
}

function amounts(text: string) {
  const tokens = [...text.matchAll(/\d+(?:\.\d+)?|\p{L}+/gu)];
  const results: { value: number; start: number; end: number; attachedPrefix: string }[] = [];
  let start: number | undefined;
  let end = 0;
  let group = 0;
  let total = 0;
  let attachedPrefix = '';
  const flush = () => {
    if (start !== undefined) results.push({ value: total + group, start, end, attachedPrefix });
    start = undefined;
    attachedPrefix = '';
    group = total = 0;
  };
  for (const token of tokens) {
    const word = token[0];
    // Arabic joins conjunctions and prepositions to the amount word.
    const prefix = isAmountWord(word) ? '' : (word.match(/^(?:و?[بل]|و)/u)?.[0] ?? '');
    const stem = word.slice(prefix.length);
    const key = isAmountWord(stem) ? stem : word;
    const number = /^\d/.test(word)
      ? Number(word)
      : Object.hasOwn(amountWords, key)
        ? amountWords[key]
        : undefined;
    const scale = Object.hasOwn(scales, key) ? scales[key] : undefined;
    const half = halfWord.test(key);
    if (start !== undefined && /^(?:and|و)$/.test(word)) continue;
    if (number === undefined && scale === undefined && !half) {
      flush();
      continue;
    }
    if (
      start !== undefined &&
      ((key !== word && /[بل]$/u.test(prefix)) ||
        !/^\s*(?:(?:and|و)\s*)?[\s-]*$/u.test(text.slice(end, token.index)) ||
        (/^\d/.test(word) && group > 0))
    )
      flush();
    if (start === undefined) {
      start = token.index;
      attachedPrefix = key === word ? '' : prefix;
    }
    end = token.index + word.length;
    if (scale === 100) group = (group || 1) * scale;
    else if (scale !== undefined) {
      total += (group || 1) * scale;
      group = 0;
    } else group += half ? 0.5 : (number ?? 0);
  }
  flush();
  return results;
}

export function interpretBudget(
  turns: string[],
  explicit?: number | null,
  mode?: 'combined' | 'per-item',
) {
  let amount: number | null = null;
  let currency: 'SYP' | 'other' = 'SYP';
  let budgetMode: 'combined' | 'per-item' = 'combined';
  for (const turn of turns) {
    const text = normalize(turn);
    if (clear.test(text)) {
      amount = null;
      currency = 'SYP';
      continue;
    }
    const foreign = foreignCurrency.test(text);
    const candidates = amounts(text)
      .map(({ value, start, end, attachedPrefix }) => {
        const before = text.slice(0, start);
        const after = text.slice(end);
        const nextCurrency =
          /^(?:\s*[-–]?\s*)(?:syp\b|pounds?\b|syrian pounds?\b|ليره|ليرات|ل[.]?س|دولار|dollars?\b|usd\b|euros?\b)/u.test(
            after,
          );
        const prefixCue =
          /(?:\b(?:budget|under|up to|less than|at most|no more than|i have|for|to|is|of)\s*|(?:ميزانيتي|معي|بحدود|ما تتجاوز|لا يتجاوز|اقل من|تحت|ب)\s*)$/u.test(
            before,
          );
        const editTarget =
          budgetEdit.test(before) &&
          (/ل$/u.test(attachedPrefix) || /(?:\bto\b|(?:^|\s)ل)\s*$/u.test(before));
        return {
          value,
          score: editTarget
            ? 4
            : nextCurrency
              ? 3
              : prefixCue || /ب$/u.test(attachedPrefix)
                ? 2
                : 1,
          endsTurn:
            /^(?:\s*(?:to spend|total|combined|together|سوا|المجموع|للقطعتين))?[\s.!?؟]*$/u.test(
              after,
            ),
          perItemAfter: perItem.test(after),
        };
      })
      .sort((a, b) => b.score - a.score);
    const candidate = candidates[0];
    const refersToPreviousBudget =
      amount !== null && implicitEdit.test(text) && candidate?.endsTurn && candidates.length === 1;
    const hasBudget =
      budgetCue.test(text) ||
      refersToPreviousBudget ||
      storeCurrency.test(text) ||
      foreign ||
      /\bpounds?\b/u.test(text) ||
      /^(?:\s*\d+(?:\.\d+)?[\s.!?؟]*)$/u.test(text) ||
      (candidates.length === 1 &&
        perItem.test(text) &&
        (candidate?.endsTurn || candidate?.perItemAfter)) ||
      (candidate !== undefined &&
        candidate.score >= 2 &&
        (candidate.endsTurn || perItem.test(text)));
    if (hasBudget && candidate && (candidate.score > 1 || candidates.length === 1)) {
      if (
        Number.isInteger(candidate.value) &&
        candidate.value >= 0 &&
        candidate.value <= 2147483647
      ) {
        amount = candidate.value;
        currency = foreign ? 'other' : 'SYP';
      }
    } else if (foreign && (/[$€£¥₺]/.test(text) || (hasBudget && candidates.length > 0))) {
      currency = 'other';
    }
    if (perItem.test(text) && hasBudget) budgetMode = 'per-item';
    else if (combined.test(text) && hasBudget) budgetMode = 'combined';
  }
  return {
    amount: explicit === undefined ? amount : explicit,
    currency: explicit === undefined ? currency : ('SYP' as const),
    mode: mode ?? budgetMode,
  };
}
