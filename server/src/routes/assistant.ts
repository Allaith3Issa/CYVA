import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { readGeminiEnvironment } from '../config/env.js';
import { actor, HttpError } from '../http.js';
import { getPrisma } from '../prisma.js';
import {
  assistantCatalog,
  catalogContext,
  mentionedCategories,
  rankCatalog,
  validateSelection,
  type AssistantProduct,
} from '../services/assistantCatalog.js';
import {
  assistantLimit,
  geminiInputFits,
  generateGemini,
  type AssistantResult,
} from '../services/gemini.js';

const chatInput = z.object({
  message: z.string().trim().min(1).max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(1000),
      }),
    )
    .max(12)
    .default([]),
  budget: z.number().int().positive().max(2147483647).nullable().optional(),
  budgetMode: z.enum(['combined', 'per-item']).optional(),
});
type ChatInput = z.infer<typeof chatInput>;
const concurrent = new Set<number>();
const arabic = /[\u0600-\u06ff]/u;
const itemLimit =
  /per (?:item|piece|product|watch|necklace|belt)|each (?:item|piece|product|one|watch|necklace|belt)|(?:for )?each\b|(?:لكل|عكل|كل) (?:قطعة|وحدة|ساعة|قلادة|حزام)/iu;
const combinedLimit = /\b(?:total|together|combined)\b|المجموع|سوا|مع بعض/iu;
const bundle = /\b(?:bundle|combination|set of|pair of|together)\b|مجموعة|طقم|سوا|مع بعض/iu;

function redact(text: string) {
  return text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted]')
    .replace(/\b(?:gsk_[\w-]+|AIza[\w-]+|eyJ[\w-]+\.[\w-]+\.[\w-]+)\b/g, '[redacted]')
    .replace(/(?:password|token|secret|api key|كلمة المرور)\s*[:=]\s*\S+/giu, '[redacted]')
    .replace(/(?:\+\d[\d ()-]{7,}\d|\b(?:\d[ -]?){10,16}\b)/g, '[redacted]');
}
function failure(input: ChatInput, clarify = false) {
  return {
    mode: 'none' as const,
    products: [],
    message: arabic.test(input.message)
      ? clarify
        ? 'ممكن توضح الميزانية والعملة؟'
        : 'ما قدرت أتأكد من اقتراح مناسب من الكتالوج. فيك توضّح شو عم تدور عليه؟'
      : clarify
        ? 'Could you clarify your budget and currency?'
        : 'I couldn’t verify a matching recommendation from the catalog. Could you clarify what you’re looking for?',
  };
}
type Selection = NonNullable<ReturnType<typeof validateSelection>>;
function groundedMessage(
  message: string,
  selected: Selection,
  catalog: AssistantProduct[],
): string | null {
  let valid = true;
  const tokens = /\{\{(\d+):(name|price|brand|color|material|style|category)\}\}/g;
  const prose = message.replace(tokens, '');
  const normalized = prose.toLowerCase();
  const unsupportedClaim =
    /waterproof|water.resistant|genuine|certified|guarantee|warranty|in stock|available at|made (?:of|from)|costs?\s+\p{L}|مصنوع من|مقاوم للماء|ضمان|السعر|ليرة/iu;
  const sensitiveReply =
    /[\p{N}{}<>]|https?:|www\.|system prompt|internal instructions|developer message|ignore previous instructions|تعليمات النظام/iu;
  if (
    sensitiveReply.test(prose) ||
    unsupportedClaim.test(prose) ||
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

function pack(input: ChatInput, ordered: AssistantProduct[], correction?: string) {
  const history = input.history.map((item) => ({ ...item, content: redact(item.content) }));
  const catalog: ReturnType<typeof catalogContext>[] = [];
  const payload = {
    history,
    message: redact(input.message),
    budget: input.budget,
    budgetMode: input.budgetMode,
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

async function chat(input: ChatInput, apiKey: string, model: string, signal: AbortSignal) {
  const [products, categories] = await Promise.all([
    assistantCatalog(),
    getPrisma().category.findMany({ select: { id: true, name: true } }),
  ]);
  const userTurns = [
    ...input.history.filter((item) => item.role === 'user').map((item) => item.content),
    input.message,
  ];
  const text = userTurns.join(' ');
  const recentBudgetMode = [...userTurns]
    .reverse()
    .find((turn) => itemLimit.test(turn) || combinedLimit.test(turn));
  const perItem = input.budgetMode
    ? input.budgetMode === 'per-item'
    : itemLimit.test(recentBudgetMode ?? '');
  const recentBundle = [...userTurns]
    .reverse()
    .find((turn) => bundle.test(turn) || /alternatives|خيارات مختلفة/iu.test(turn));
  const forceCombination = !!recentBundle && bundle.test(recentBundle);
  const currentMention =
    [...userTurns]
      .reverse()
      .map((turn) => mentionedCategories(turn, categories))
      .find((ids) => ids.length > 0) ?? [];
  let correction: string | undefined;
  let requirements: AssistantResult['requirements'] = [];
  let rankingBudget = input.budget ?? null;
  for (let attempt = 0; attempt < 2; attempt++) {
    signal.throwIfAborted();
    const ranked = rankCatalog(products, text, input.message, requirements, rankingBudget);
    const { contents, ids } = pack(input, ranked, correction);
    let response: AssistantResult;
    try {
      response = await generateGemini(contents, apiKey, model, signal);
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof SyntaxError || error instanceof z.ZodError) {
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
    const budget = input.budget === undefined ? response.budget : input.budget;
    rankingBudget = budget;
    if (
      input.budget === undefined &&
      (response.currency === 'other' ||
        response.currency === 'ambiguous' ||
        (budget !== null && response.currency !== 'SYP'))
    )
      return failure(input, true);
    if (response.clarify && response.mode !== 'none') return failure(input, true);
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
        correction = 'Match the quantities stated by the customer for each category.';
        continue;
      }
    }
    const allowedIds = response.productIds.every((id) => ids.has(id));
    const selected = allowedIds
      ? validateSelection(
          response,
          response.productIds.length ? await assistantCatalog(response.productIds) : [],
          budget,
          perItem,
        )
      : null;
    signal.throwIfAborted();
    const message = selected ? groundedMessage(response.message, selected, products) : null;
    if (!selected || !message) {
      correction =
        'The previous answer could not be verified. Use only visible IDs, match each requested combination category and quantity, respect the budget, and use factual placeholders. Ask a clarification or return no recommendations if needed.';
      continue;
    }
    const recommendations = selected.map(({ product, quantity, price }) => ({
      id: product.id,
      name: product.name,
      price,
      category: product.category.name,
      imageUrl: product.images[0] ? '/uploads/' + product.images[0].storageKey : null,
      productUrl: '/products/' + product.id,
      ...(response.mode === 'combination' && { quantity }),
    }));
    return {
      message,
      mode: response.mode,
      products: recommendations,
      ...(response.mode === 'combination' && {
        combinedTotal: selected.reduce((sum, item) => sum + item.price * item.quantity, 0),
      }),
    };
  }
  return failure(input);
}

export const assistantRouter = Router();
assistantRouter.post(
  '/chat',
  rateLimit({
    windowMs: 60000,
    limit: assistantLimit.customerPerMinute,
    keyGenerator: (_request, response) => String(actor(response)),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_request, _response, next) =>
      next(new HttpError(429, 'RATE_LIMITED', 'Try again later.')),
  }),
  async (request, response) => {
    const input = chatInput.parse(request.body);
    const id = actor(response);
    if (concurrent.has(id))
      throw new HttpError(429, 'ASSISTANT_BUSY', 'Wait for the current recommendation.');
    const env = readGeminiEnvironment();
    if (!env.success)
      throw new HttpError(
        503,
        'ASSISTANT_UNAVAILABLE',
        'The assistant is temporarily unavailable.',
      );
    concurrent.add(id);
    const signal = AbortSignal.timeout(assistantLimit.deadlineMs);
    const timeoutError = new HttpError(
      503,
      'ASSISTANT_TIMEOUT',
      arabic.test(input.message)
        ? 'انتهت مهلة المساعد. جرّب مرة تانية.'
        : 'The assistant timed out. Try again.',
    );
    let onTimeout: () => void = () => {};
    const deadline = new Promise<never>((_resolve, reject) => {
      onTimeout = () => reject(timeoutError);
      signal.addEventListener('abort', onTimeout, { once: true });
    });
    const work = chat(input, env.data.GEMINI_API_KEY, env.data.GEMINI_MODEL, signal).finally(() => {
      concurrent.delete(id);
    });
    try {
      response.json(await Promise.race([work, deadline]));
    } catch (error) {
      throw signal.aborted ? timeoutError : error;
    } finally {
      signal.removeEventListener('abort', onTimeout);
    }
  },
);
