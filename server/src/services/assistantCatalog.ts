import { effectivePrice } from '../utils.js';
import { getPrisma } from '../prisma.js';
import type { AssistantResult } from './gemini.js';

export const activeStock = { isActive: true, stock: { gt: 0 } };
const select = {
  id: true,
  name: true,
  description: true,
  stock: true,
  categoryId: true,
  price: true,
  discountedPrice: true,
  brand: true,
  gender: true,
  style: true,
  color: true,
  material: true,
  category: { select: { name: true } },
  images: { orderBy: { sortOrder: 'asc' as const }, take: 1, select: { storageKey: true } },
} as const;
export async function assistantCatalog(ids?: number[]) {
  return getPrisma().product.findMany({
    where: { ...activeStock, ...(ids && { id: { in: ids } }) },
    select,
    orderBy: { id: 'asc' },
  });
}
export type AssistantProduct = Awaited<ReturnType<typeof assistantCatalog>>[number];
type RequestedCategory = { id: number; quantity: number | undefined };
type SelectedProduct = { product: AssistantProduct; quantity: number; price: number };
type SelectionResult =
  | { selected: SelectedProduct[] }
  | { reason: 'invalid-mode' | 'unavailable' | 'category' | 'budget' | 'combination' };

const categoryAliases: Record<string, string> = {
  watches: 'watch watches timepiece ساعة ساعات ساعه',
  necklaces: 'necklace necklaces pendant قلادة قلاده قلايد عقد سلسلة سلسال',
  belts: 'belt belts حزام احزمة',
  'prayer-beads': 'prayer beads مسبحة مسبحه سبحة سبحه مسابح',
};
const styleTerms = [
  /\b(?:formal|dressy|black[- ]tie)\b|رسمي[ةه]?/iu,
  /\b(?:casual|everyday|laid[- ]back)\b|كاجوال|يومي[ةه]?/iu,
  /\b(?:sporty|sportswear|athletic)\b|رياضي[ةه]?/iu,
  /\b(?:classic|traditional)\b|كلاسيكي[ةه]?|تقليدي[ةه]?/iu,
  /\b(?:minimal(?:ist)?|understated|simple)\b|بسيط[ةه]?|ناعم[ةه]?/iu,
  /\b(?:elegant|refined)\b|انيق[ةه]?|أنيق[ةه]?/iu,
];
const occasionTerms = [
  /\b(?:gift|present|birthday|anniversary)\b|هدي[ةه]|عيد ميلاد|ذكرى/iu,
  /\b(?:wedding|ceremony|gala|graduation)\b|عرس|زفاف|حفل|تخرج/iu,
];
const requiredBefore =
  /(?:\b(?:must(?: be)?|only|strictly|exclusively|require(?:d|s)?|exact(?:ly)?)\b|لازم|فقط|حصرا|حصراً|بالضبط|ما بدي غير)\s+(?:(?:be|have|match|want|need|show|me|with|an?|the|verified|documented|style|is|يكون|تكون|(?:ال)?ستايل|طابع|لبس)\s+){0,4}$/iu;
const requiredAfter = /^\s*(?:style\s+)?(?:\bonly\b|فقط|حصرا|حصراً|بالضبط)/iu;

export function shoppingPreferences(turns: string[]) {
  const styles =
    [...turns]
      .reverse()
      .map((turn) =>
        styleTerms.flatMap((pattern) => {
          const match = turn.match(pattern);
          if (!match) return [];
          const start = match.index ?? 0;
          return [
            {
              pattern,
              required:
                requiredBefore.test(turn.slice(0, start)) ||
                requiredAfter.test(turn.slice(start + match[0].length)),
            },
          ];
        }),
      )
      .find((matches) => matches.length > 0) ?? [];
  const occasions = occasionTerms.filter((pattern) => turns.some((turn) => pattern.test(turn)));
  return [...styles, ...occasions.map((pattern) => ({ pattern, required: false }))];
}
type Preferences = ReturnType<typeof shoppingPreferences>;

export function preferenceMatches(product: AssistantProduct, pattern: RegExp) {
  const evidence = [product.style, product.description]
    .filter(Boolean)
    .join(' ')
    .replace(
      /\bnot\s+(?:a\s+)?(?:formal|dressy|casual|sporty|classic|simple)\b|(?:غير|مو|مش)\s+(?:رسمي|يومي|رياضي|كلاسيكي|بسيط)[ةه]?/giu,
      '',
    );
  return pattern.test(evidence);
}

export function requiredAttributes(attributes: string[], userText: string) {
  return attributes.filter((attribute) => {
    if ([...styleTerms, ...occasionTerms].some((pattern) => pattern.test(attribute))) return false;
    const text = userText.toLowerCase();
    const value = attribute.toLowerCase().trim();
    const index = text.indexOf(value);
    return (
      value !== '' &&
      index >= 0 &&
      (requiredBefore.test(text.slice(0, index)) ||
        requiredAfter.test(text.slice(index + value.length)))
    );
  });
}
function words(value: string, includeShort = false) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[أإآ]/g, 'ا')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 1 || (includeShort && word.length === 1));
}
export function rankCatalog(
  products: AssistantProduct[],
  relevance: string,
  latest: string,
  requirements: AssistantResult['requirements'] = [],
  budget: number | null = null,
  preferences: Preferences = [],
) {
  const preferred = new Set(requirements.map((item) => item.categoryId));
  const terms = new Set(
    words(relevance + ' ' + requirements.flatMap((item) => item.attributes).join(' ')),
  );
  const recent = new Set(words(latest));
  if (/رجالي|\b(?:men|mens)\b/iu.test(latest)) recent.add('men');
  if (/نسائي|\b(?:women|womens)\b/iu.test(latest)) recent.add('women');
  if (/رسمي|\bformal\b/iu.test(latest)) recent.add('formal');
  const ranked = products
    .map((product) => {
      const category = product.category.name;
      const aliases = words(categoryAliases[category.toLowerCase().replace(/ /g, '-')] ?? category);
      const attributes = new Set(
        words(
          [
            category,
            product.name,
            product.brand,
            product.gender,
            product.color,
            product.style,
            product.material,
            product.description,
          ].join(' '),
        ),
      );
      const categoryRelevant = aliases.some(
        (word) =>
          terms.has(word) || [...terms].some((term) => term === 'و' + word || term === 'ب' + word),
      );
      let score = preferred.has(product.categoryId) ? 80 : categoryRelevant ? 16 : 0;
      if (budget !== null && effectivePrice(product) > budget) score -= 100;
      for (const { pattern } of preferences) if (preferenceMatches(product, pattern)) score += 24;
      for (const word of attributes) {
        if (recent.has(word)) score += 4;
        else if (terms.has(word)) score++;
      }
      return { product, score };
    })
    .sort((a, b) => b.score - a.score || a.product.id - b.product.id);
  // Reserve representation for relevant categories before filling by overall relevance.
  const relevant = new Set<number>();
  const first = ranked.filter(({ product, score }) => {
    if (relevant.has(product.categoryId) || score <= 0) return false;
    relevant.add(product.categoryId);
    return true;
  });
  const selected = new Set(first.map(({ product }) => product.id));
  return [...first, ...ranked.filter(({ product }) => !selected.has(product.id))].map(
    ({ product }) => product,
  );
}
export function catalogContext(product: AssistantProduct) {
  const {
    id,
    name,
    description,
    stock,
    categoryId,
    category,
    price,
    discountedPrice,
    brand,
    gender,
    style,
    color,
    material,
  } = product;
  return {
    id,
    name,
    description: description.slice(0, 200),
    stock,
    categoryId,
    category: category.name,
    originalPrice: price,
    discountedPrice,
    effectivePrice: effectivePrice(product),
    brand,
    gender,
    style,
    color,
    material,
  };
}
export function validateSelection(
  result: Pick<AssistantResult, 'mode' | 'productIds' | 'requirements'>,
  products: AssistantProduct[],
  budget: number | null,
  perItem: boolean,
  categories: RequestedCategory[],
): SelectionResult {
  if (result.mode === 'none')
    return result.productIds.length === 0 ? { selected: [] } : { reason: 'invalid-mode' };
  if (!result.productIds.length) return { reason: 'invalid-mode' };
  const quantities = new Map<number, number>();
  for (const id of result.productIds) quantities.set(id, (quantities.get(id) ?? 0) + 1);
  const selected = [];
  for (const [id, quantity] of quantities) {
    const product = products.find((item) => item.id === id);
    if (!product || product.stock < quantity || (result.mode === 'alternatives' && quantity !== 1))
      return { reason: 'unavailable' };
    if (
      result.mode === 'alternatives' &&
      categories.length &&
      !categories.some(({ id }) => id === product.categoryId)
    )
      return { reason: 'category' };
    const price = effectivePrice(product);
    if (budget !== null && (perItem || result.mode === 'alternatives') && price > budget)
      return { reason: 'budget' };
    selected.push({ product, quantity, price });
  }
  if (result.mode === 'combination') {
    if (
      budget !== null &&
      !perItem &&
      selected.reduce((sum, item) => sum + item.price * item.quantity, 0) > budget
    )
      return { reason: 'budget' };
    if (result.requirements.length) {
      // Assign units to requirements exactly once. At most four units are ever considered.
      const units = selected.flatMap(({ product, quantity }) =>
        Array.from({ length: quantity }, () => product),
      );
      const required = result.requirements.flatMap((requirement) =>
        Array.from({ length: requirement.quantity }, () => requirement),
      );
      if (units.length !== required.length) return { reason: 'combination' };
      function matches(index: number, remaining: AssistantProduct[]): boolean {
        const rule = required[index];
        if (!rule) return remaining.length === 0;
        return remaining.some((product, i) => {
          const attributes = words(
            [
              product.name,
              product.brand,
              product.material,
              product.color,
              product.style,
              product.gender,
              product.description,
            ].join(' '),
          );
          return (
            (rule.categoryId === null || product.categoryId === rule.categoryId) &&
            rule.attributes.every((attribute) =>
              words(attribute).every((word) => attributes.includes(word)),
            ) &&
            matches(
              index + 1,
              remaining.filter((_, position) => position !== i),
            )
          );
        });
      }
      if (!matches(0, units)) return { reason: 'combination' };
    }
  }
  return { selected };
}

export function affordableSelection(
  products: AssistantProduct[],
  categories: RequestedCategory[],
  amount: number | null,
  combination: boolean,
  perItem: boolean,
) {
  const affordable = products.filter(
    (product) => amount === null || effectivePrice(product) <= amount,
  );
  if (!combination || !categories.length) {
    const options = affordable.filter(
      (product) => !categories.length || categories.some(({ id }) => id === product.categoryId),
    );
    return options[0] ? [options[0].id] : null;
  }

  const slots = categories.flatMap(({ id, quantity }) =>
    Array.from({ length: quantity ?? 1 }, () => id),
  );
  if (slots.length > 4) return null;
  const cheapest = [...affordable].sort((a, b) => effectivePrice(a) - effectivePrice(b));
  const stock = new Map(affordable.map((product) => [product.id, product.stock]));
  const take = (product: AssistantProduct) =>
    stock.set(product.id, (stock.get(product.id) ?? 0) - 1);
  const restore = (product: AssistantProduct) =>
    stock.set(product.id, (stock.get(product.id) ?? 0) + 1);
  const minimumRemaining = (remaining: number[]) => {
    const picked = remaining.map((categoryId) => {
      const product = cheapest.find(
        (item) => item.categoryId === categoryId && (stock.get(item.id) ?? 0) > 0,
      );
      if (product) take(product);
      return product;
    });
    for (const product of picked) if (product) restore(product);
    return picked.reduce((sum, product) => sum + (product ? effectivePrice(product) : Infinity), 0);
  };
  let remainingBudget = amount === null || perItem ? Infinity : amount;
  const ids: number[] = [];
  for (const [index, categoryId] of slots.entries()) {
    const candidate = affordable.find((product) => {
      if (product.categoryId !== categoryId || (stock.get(product.id) ?? 0) < 1) return false;
      take(product);
      const minimum = minimumRemaining(slots.slice(index + 1));
      restore(product);
      return minimum < Infinity && effectivePrice(product) + minimum <= remainingBudget;
    });
    if (!candidate) return null;
    take(candidate);
    remainingBudget -= effectivePrice(candidate);
    ids.push(candidate.id);
  }
  return ids;
}

const explicitQuantities: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '١': 1,
  '٢': 2,
  '٣': 3,
  '٤': 4,
  واحد: 1,
  واحدة: 1,
  اتنين: 2,
  اثنين: 2,
  تلات: 3,
  ثلاث: 3,
  اربع: 4,
};

export function mentionedCategories(text: string, categories: { id: number; name: string }[]) {
  const terms = words(text, true);
  return categories.flatMap(({ id, name }) => {
    const aliases = words(categoryAliases[name.toLowerCase().replace(/ /g, '-')] ?? name);
    const index = terms.findIndex((term) =>
      aliases.some((word) => term === word || term === 'و' + word || term === 'ب' + word),
    );
    return index === -1 ? [] : [{ id, quantity: explicitQuantities[terms[index - 1] ?? ''] }];
  });
}
