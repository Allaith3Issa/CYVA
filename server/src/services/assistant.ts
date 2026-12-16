import { z } from 'zod';
import { HttpError } from '../http.js';
import { getPrisma } from '../prisma.js';
import { interpretBudget } from './assistantBudget.js';
import {
  affordableSelection,
  assistantCatalog,
  catalogContext,
  mentionedCategories,
  preferenceMatches,
  rankCatalog,
  requiredAttributes,
  shoppingPreferences,
  validateSelection,
  type AssistantProduct,
} from './assistantCatalog.js';
import { geminiInputFits, generateGemini, type AssistantResult } from './gemini.js';

import type { ChatInput } from '../schemas/assistant.js';

const arabic = /[\u0600-\u06ff]/u;

const bundle = /\b(?:bundle|combination|set|pair of|together)\b|مجموعة|طقم|سوا|مع بعض|للقطعتين/iu;

const recommendation =
  /\b(?:recommend|suggest|looking for|find me|i want|show me)\b|اقترح|رشح|بدي|بدّي|ورجيني|عطيني|بنصح/iu;

const alternatives = /\b(?:alternatives|compare)\b|خيارات مختلفة|قارن|مقارنة/iu;

function redact(text: string) {
  return text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted]')
    .replace(/\b(?:gsk_[\w-]+|AIza[\w-]+|AQ[\w.-]{8,}|eyJ[\w-]+\.[\w-]+\.[\w-]+)\b/g, '[redacted]')
    .replace(/(?:password|token|secret|api key|كلمة المرور)\s*[:=]\s*\S+/giu, '[redacted]')
    .replace(/(?:\+\d[\d ()-]{7,}\d|\b(?:\d[ -]?){10,16}\b)/g, '[redacted]');
}

const notices = {
  unverified: [
    'ما قدرت أتأكد من اقتراح مناسب من الكتالوج. فيك توضّح شو عم تدور عليه؟',
    'I couldn’t verify a matching recommendation from the catalog. Could you clarify what you’re looking for?',
  ],
  currency: [
    'أسعارنا بالليرة السورية الجديدة. فيك تحدد ميزانيتك بهالعملة؟',
    'Our prices are in new Syrian pounds. What is your budget in SYP?',
  ],
  empty: [
    'حالياً ما في منتجات متوفرة بالكتالوج.',
    'There are currently no available products in the catalog.',
  ],
  budget: [
    'ما في منتجات مطابقة ضمن هالميزانية.',
    'No matching products are available within that budget.',
  ],
  combination: [
    'ما في تشكيلة كاملة مطابقة ضمن هالميزانية.',
    'No complete matching combination is available within that budget.',
  ],
  noMatch: ['ما في منتجات متوفرة بتطابق طلبك.', 'No available products match your request.'],
  strictStyle: [
    'ما في خيارات متوفرة بتطابق الستايل المطلوب وباقي شروطك.',
    'No available options meet the required style and your other constraints.',
  ],
};

function failure(input: ChatInput, reason: keyof typeof notices = 'unverified') {
  return {
    mode: 'none' as const,
    products: [],
    message: notices[reason][arabic.test(input.message) ? 0 : 1],
  };
}

type Selection = Extract<ReturnType<typeof validateSelection>, { selected: unknown }>['selected'];

function reply(
  input: ChatInput,
  mode: AssistantResult['mode'],
  selected: Selection,
  message: string | null,
) {
  return {
    message:
      message ??
      (arabic.test(input.message)
        ? 'هي اقتراحاتي إلك من الكتالوج.'
        : 'Here are my suggestions from the catalog.'),
    mode,
    products: selected.map(({ product, quantity, price }) => ({
      id: product.id,
      name: product.name,
      price,
      category: product.category.name,
      imageUrl: product.images[0] ? '/uploads/' + product.images[0].storageKey : null,
      productUrl: '/products/' + product.id,
      ...(mode === 'combination' && { quantity }),
    })),
    ...(mode === 'combination' && {
      combinedTotal: selected.reduce((sum, item) => sum + item.price * item.quantity, 0),
    }),
  };
}

function groundedMessage(
  message: string,
  selected: Selection,
  catalog: AssistantProduct[],
): string | null {
  let valid = true;
  const tokens = /\{\{(\d+):(name|price|brand|color|material|style|category)\}\}/g;
  const prose = message
    .replace(tokens, ' ')
    .replace(/\b[1-4] (?=options?\b|pieces?\b|items?\b)|[١-٤1-4] (?=خيارات|قطع)/giu, '');
  const normalized = prose.toLowerCase();
  const unsupportedClaim =
    /waterproof|water.resistant|genuine|certified|guarantee|warranty|in stock|available at|made (?:of|from)\s+\p{L}|costs?\s+\p{L}|مصنوع من\s+\p{L}|مقاوم للماء|ضمان/iu;
  const sensitiveReply =
    /[\p{N}{}<>]|https?:|www\.|system prompt|internal instructions|developer message|ignore previous instructions|تعليمات النظام/iu;
  if (
    sensitiveReply.test(prose) ||
    unsupportedClaim.test(prose) ||
    (selected.length > 0 &&
      shoppingPreferences([prose]).some(({ pattern }) =>
        selected.some(({ product }) => !preferenceMatches(product, pattern)),
      )) ||
    interpretBudget([prose]).amount !== null ||
    redact(prose) !== prose ||
    catalog.some(({ name }) => name.length >= 5 && normalized.includes(name.toLowerCase()))
  )
    return null;
  const result = message.replace(tokens, (_token, id: string, field: string) => {
    const item = selected.find(({ product }) => product.id === Number(id));
    if (!item) {
      valid = false;
      return '';
    }
    const p = item.product;
    const values: Record<string, string | null> = {
      name: p.name,
      price: String(item.price) + ' SYP',
      brand: p.brand,
      color: p.color,
      material: p.material,
      style: p.style,
      category: p.category.name,
    };
    return values[field] ?? (arabic.test(message) ? 'غير مذكور' : 'unspecified');
  });
  return valid ? result : null;
}

function pack(
  input: ChatInput,
  ordered: AssistantProduct[],
  budget: ReturnType<typeof interpretBudget>,
  correction?: string,
) {
  const history = input.history.map((item) => ({ ...item, content: redact(item.content) }));
  const catalog: ReturnType<typeof catalogContext>[] = [];
  const payload = {
    history,
    message: redact(input.message),
    budget: budget.amount,
    budgetMode: budget.mode,
    currency: budget.currency,
    ...(correction && { correctiveFeedback: correction }),
    catalog,
  };
  const serialize = () =>
    JSON.stringify(payload, (_key, value: unknown) =>
      typeof value === 'string' ? redact(value) : value,
    );
  const catalogReserve = ordered.length ? 3600 : 0;
  while (history.length && !geminiInputFits(serialize(), catalogReserve)) history.shift();
  const ids = new Set<number>();
  for (const product of ordered.slice(0, 60)) {
    catalog.push(catalogContext(product));
    if (!geminiInputFits(serialize())) {
      catalog.pop();
      continue;
    }
    ids.add(product.id);
  }
  return { contents: serialize(), ids };
}

function diagnostic(
  catalogSize: number,
  budget: ReturnType<typeof interpretBudget>,
  mode: AssistantResult['mode'],
  reason: string | null = null,
) {
  if ((process.env.NODE_ENV ?? 'development') === 'development')
    console.debug('CYVA assistant', {
      catalogSize,
      budget: budget.amount,
      currency: budget.currency,
      budgetMode: budget.mode,
      mode,
      reason,
    });
}

export async function chat(input: ChatInput, apiKey: string, model: string, signal: AbortSignal) {
  const [products, categories] = await Promise.all([
    assistantCatalog(),
    getPrisma().category.findMany({ select: { id: true, name: true } }),
  ]);
  const userTurns = [
    ...input.history.filter((item) => item.role === 'user').map((item) => item.content),
    input.message,
  ].map(redact);
  const text = userTurns.join(' ');
  const budget = interpretBudget(userTurns, input.budget, input.budgetMode);
  const perItem = budget.mode === 'per-item';
  const previousBudget = interpretBudget(userTurns.slice(0, -1));
  const budgetChanged =
    previousBudget.amount !== budget.amount || previousBudget.mode !== budget.mode;
  const recentTurns = [...userTurns].reverse();
  const recentBundle = recentTurns.find((turn) => bundle.test(turn) || alternatives.test(turn));
  const categoryRequests = recentTurns
    .map((turn) => ({ turn, mentions: mentionedCategories(turn, categories) }))
    .filter(({ mentions }) => mentions.length > 0);
  const scopedPrice = /\b(?:each|per)\b|(?:لكل|عكل|كل) (?:قطعة|وحدة|ساعة|قلادة|حزام)/iu;
  const changesProducts =
    /\b(?:only|replace|switch to|swap|add|instead of)\b|فقط|بس|بدل|استبدل|ضيف/iu;
  // A product named only to express its price limit does not replace the earlier set.
  const categoryRequest =
    categoryRequests.find(
      ({ turn, mentions }) =>
        !scopedPrice.test(turn) ||
        mentions.some(({ quantity }) => quantity !== undefined) ||
        [recommendation, alternatives, changesProducts].some((pattern) => pattern.test(turn)) ||
        interpretBudget([turn]).amount === null,
    ) ?? categoryRequests[0];
  const currentMention = categoryRequest?.mentions ?? [];
  const productTurn = categoryRequest?.turn ?? input.message;
  const forceCombination = recentBundle
    ? bundle.test(recentBundle) && !alternatives.test(recentBundle)
    : currentMention.length > 1 &&
      recommendation.test(productTurn) &&
      !alternatives.test(productTurn);
  const wantsRecommendation =
    recommendation.test(input.message) ||
    ((budget.amount !== null || budgetChanged) && (forceCombination || currentMention.length > 0));
  const rankingTurn = budgetChanged ? productTurn + ' ' + input.message : input.message;
  const preferences = shoppingPreferences(userTurns);
  const requiredStyle = preferences.filter(({ required }) => required);
  const statedPurpose =
    /\b(?:outfit|occasion|dress code)\b|(?:ل|مع )اللبس|لمناسبة|لهالمناسبة/iu.test(text);
  const occasionRequest = wantsRecommendation && (preferences.length > 0 || statedPurpose);
  const eligible = (catalog: AssistantProduct[]) =>
    catalog.filter((product) =>
      requiredStyle.every(({ pattern }) => preferenceMatches(product, pattern)),
    );
  const candidates = eligible(products);
  const preferenceScore = (selected: Selection) =>
    selected.reduce(
      (score, { product, quantity }) =>
        score +
        quantity * preferences.filter(({ pattern }) => preferenceMatches(product, pattern)).length,
      0,
    );
  const noMatchReason = (combination: boolean) =>
    requiredStyle.length
      ? 'strictStyle'
      : budget.amount === null
        ? 'noMatch'
        : combination
          ? 'combination'
          : 'budget';
  const preferenceNote = (selected: Selection) =>
    occasionRequest &&
    (!preferences.length ||
      selected.some(({ product }) =>
        preferences.some(({ pattern }) => !preferenceMatches(product, pattern)),
      ))
      ? arabic.test(input.message)
        ? 'هيدي أقرب خيارات متوفرة من الكتالوج. تفاصيل بعض القطع ما بتأكد إنها بتطابق الستايل أو المناسبة اللي طلبتها.'
        : 'These are the closest available catalog options. The listings do not confirm a match for the requested style or occasion for every item.'
      : null;
  signal.throwIfAborted();
  if (!products.length) {
    diagnostic(0, budget, 'none', 'empty-catalog');
    return failure(input, 'empty');
  }
  if (budget.currency === 'other') {
    diagnostic(products.length, budget, 'none', 'foreign-currency');
    return failure(input, 'currency');
  }
  const hasAffordableMatch = (catalog: AssistantProduct[], combination: boolean) =>
    affordableSelection(catalog, currentMention, budget.amount, combination, perItem) !== null;
  if (wantsRecommendation && !hasAffordableMatch(candidates, forceCombination)) {
    diagnostic(
      products.length,
      budget,
      'none',
      requiredStyle.length ? 'required-style-no-match' : 'no-affordable-match',
    );
    return failure(input, noMatchReason(forceCombination));
  }
  let correction: string | undefined;
  let requirements: AssistantResult['requirements'] = [];
  const fallback = async (
    reason: string,
    prior?: { mode: AssistantResult['mode']; selected: Selection; message: string },
  ) => {
    const fresh = eligible(await assistantCatalog());
    signal.throwIfAborted();
    const ordered = rankCatalog(fresh, text, rankingTurn, requirements, budget.amount, preferences);
    const productIds = affordableSelection(
      ordered,
      currentMention,
      budget.amount,
      forceCombination,
      perItem,
    );
    if (!productIds) return failure(input, noMatchReason(forceCombination));
    const mode = forceCombination ? 'combination' : 'alternatives';
    const rules = currentMention.map(({ id, quantity }) => ({
      categoryId: id,
      quantity: quantity ?? 1,
      attributes: requirements
        .filter(({ categoryId }) => categoryId === id)
        .flatMap(({ attributes }) => requiredAttributes(attributes, text)),
    }));
    const verified = validateSelection(
      { mode, productIds, requirements: rules },
      fresh,
      budget.amount,
      perItem,
      currentMention,
    );
    if (
      prior &&
      ('reason' in verified ||
        preferenceScore(prior.selected) >= preferenceScore(verified.selected))
    )
      return reply(input, prior.mode, prior.selected, prior.message);
    if ('reason' in verified) return failure(input, noMatchReason(forceCombination));
    diagnostic(fresh.length, budget, mode, reason);
    return reply(input, mode, verified.selected, preferenceNote(verified.selected));
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    signal.throwIfAborted();
    const ranked = rankCatalog(
      candidates,
      text,
      rankingTurn,
      requirements,
      budget.amount,
      preferences,
    );
    const { contents, ids } = pack(input, ranked, budget, correction);
    let response: AssistantResult;
    try {
      response = await generateGemini(contents, apiKey, model, signal);
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof SyntaxError || error instanceof z.ZodError) {
        diagnostic(products.length, budget, 'none', 'invalid-provider-response');
        correction = 'Return valid structured JSON using only the supplied catalog IDs.';
        continue;
      }
      const upstreamQuota =
        typeof error === 'object' && error !== null && 'status' in error && error.status === 429;
      if (error instanceof HttpError || upstreamQuota) {
        if (attempt) return failure(input);
        throw new HttpError(
          429,
          'ASSISTANT_QUOTA',
          arabic.test(input.message)
            ? 'وصل المساعد لحد الطلبات. جرّب لاحقاً.'
            : 'The assistant reached its request limit. Try again later.',
        );
      }
      throw new HttpError(
        503,
        'ASSISTANT_UNAVAILABLE',
        arabic.test(input.message)
          ? 'التوصيات غير متاحة مؤقتاً.'
          : 'The assistant is temporarily unavailable.',
      );
    }
    requirements = response.requirements;
    if (forceCombination && response.mode !== 'none') response.mode = 'combination';
    if (response.mode === 'combination') {
      const quantitiesMatch = currentMention.every(({ id, quantity }) => {
        const rules = response.requirements.filter((rule) => rule.categoryId === id);
        if (!rules.length) {
          response.requirements.push({ categoryId: id, quantity: quantity ?? 1, attributes: [] });
          return true;
        }
        return (
          quantity === undefined || rules.reduce((sum, rule) => sum + rule.quantity, 0) === quantity
        );
      });
      if (!quantitiesMatch) {
        diagnostic(products.length, budget, response.mode, 'quantity');
        correction = 'Match the quantities stated by the customer for each category.';
        continue;
      }
    }
    const allowedIds = response.productIds.every((id) => ids.has(id));
    const mandatory = response.requirements.map((requirement) => ({
      ...requirement,
      attributes: requiredAttributes(requirement.attributes, text),
    }));
    if (
      response.requirements.some(
        (rule, index) => rule.attributes.length !== mandatory[index]?.attributes.length,
      )
    )
      diagnostic(products.length, budget, response.mode, 'ignored-inferred-attributes');
    const result = allowedIds
      ? validateSelection(
          { ...response, requirements: mandatory },
          response.productIds.length ? eligible(await assistantCatalog(response.productIds)) : [],
          budget.amount,
          perItem,
          currentMention,
        )
      : { reason: 'outside-provider-catalog' as const };
    signal.throwIfAborted();
    if ('reason' in result) {
      diagnostic(products.length, budget, response.mode, result.reason);
      if (
        result.reason === 'budget' &&
        !hasAffordableMatch(eligible(await assistantCatalog()), response.mode === 'combination')
      )
        return failure(input, noMatchReason(response.mode === 'combination'));
      correction =
        'Use only visible IDs in the requested categories, match all requested quantities, and respect the server budget.';
      continue;
    }
    const selected = result.selected;
    if (!selected.length && occasionRequest) {
      diagnostic(products.length, budget, response.mode, 'occasion-without-recommendations');
      if (attempt) return fallback('occasion-fallback');
      correction =
        'The shopping request is clear. Use the closest eligible products without treating the occasion as mandatory or inventing a style match.';
      continue;
    }
    const budgetQuestion = response.message
      .split(/(?<=[.!?؟])\s*/u)
      .some(
        (sentence) =>
          /(?:budget|currency|how much|(?:like|want) to spend|ميزاني[ةتي]|العملة|عمل[ةه]|ليرة|قديش|حابب تدفع)/iu.test(
            sentence,
          ) &&
          (/[?؟]/u.test(sentence) ||
            /clarify|specify|tell me|share your|توضح|تحدد|خبرني/iu.test(sentence)),
      );
    const message = budgetQuestion ? null : groundedMessage(response.message, selected, products);
    if (!selected.length && !message) {
      diagnostic(
        products.length,
        budget,
        response.mode,
        budgetQuestion ? 'unnecessary-budget-question' : 'unverified-message',
      );
      correction =
        'The server has resolved the budget. Recommend matching catalog products when possible. Do not ask for a budget or currency.';
      // If the provider repeats the budget question, use fresh, category-matched catalog data.
      if (attempt && budgetQuestion && wantsRecommendation && currentMention.length)
        return fallback('catalog-fallback');
      continue;
    }
    diagnostic(products.length, budget, response.mode, message ? null : 'unverified-message');
    const limitation = preferenceNote(selected);
    if (
      limitation &&
      candidates.some((product) =>
        preferences.some(({ pattern }) => preferenceMatches(product, pattern)),
      )
    )
      return fallback('closer-catalog-match', {
        mode: response.mode,
        selected,
        message: limitation,
      });
    return reply(input, response.mode, selected, limitation ?? message);
  }
  return occasionRequest ? fallback('occasion-fallback') : failure(input);
}
