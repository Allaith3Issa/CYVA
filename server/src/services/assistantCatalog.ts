import { effectivePrice } from '../http.js';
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

const categoryAliases: Record<string, string> = {
  watches: 'watch watches timepiece ساعة ساعات ساعه',
  necklaces: 'necklace necklaces pendant قلادة قلاده قلايد عقد سلسلة سلسال',
  belts: 'belt belts حزام احزمة',
  'prayer-beads': 'prayer beads مسبحة مسبحه سبحة سبحه مسابح',
};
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
) {
  const preferred = new Set(requirements.map((item) => item.categoryId));
  const terms = new Set(
    words(relevance + ' ' + requirements.flatMap((item) => item.attributes).join(' ')),
  );
  const recent = new Set(words(latest));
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
      for (const word of attributes) if (terms.has(word)) score += recent.has(word) ? 4 : 1;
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
  result: AssistantResult,
  products: AssistantProduct[],
  budget: number | null,
  perItem: boolean,
) {
  if (result.mode === 'none') return result.productIds.length === 0 ? [] : null;
  if (!result.productIds.length) return null;
  const quantities = new Map<number, number>();
  for (const id of result.productIds) quantities.set(id, (quantities.get(id) ?? 0) + 1);
  const selected = [];
  for (const [id, quantity] of quantities) {
    const product = products.find((item) => item.id === id);
    if (!product || product.stock < quantity || (result.mode === 'alternatives' && quantity !== 1))
      return null;
    const price = effectivePrice(product);
    if (budget !== null && (perItem || result.mode === 'alternatives') && price > budget)
      return null;
    selected.push({ product, quantity, price });
  }
  if (result.mode === 'combination') {
    if (
      budget !== null &&
      !perItem &&
      selected.reduce((sum, item) => sum + item.price * item.quantity, 0) > budget
    )
      return null;
    if (result.requirements.length) {
      // Assign units to requirements exactly once. At most four units are ever considered.
      const units = selected.flatMap(({ product, quantity }) =>
        Array.from({ length: quantity }, () => product),
      );
      const required = result.requirements.flatMap((requirement) =>
        Array.from({ length: requirement.quantity }, () => requirement),
      );
      if (units.length !== required.length) return null;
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
      if (!matches(0, units)) return null;
    }
  }
  return selected;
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
