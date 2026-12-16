import { addItemInput, reviewedCartInput, updateItemInput } from '../schemas/cart.js';
import type { RequestHandler } from 'express';
import { actor } from '../http.js';
import { identifier } from '../schemas/common.js';
import { getPrisma } from '../prisma.js';
import {
  cartInclude,
  cartView,
  addItem,
  changeItemQuantity,
  removeItem,
  acknowledgePrices,
} from '../services/cart.js';

export const getCart: RequestHandler = async (_request, response) => {
  response.json({
    cart: cartView(
      await getPrisma().cart.findUnique({
        where: { userId: actor(response) },
        include: cartInclude,
      }),
    ),
  });
};

export const addCartItem: RequestHandler = async (request, response) => {
  const userId = actor(response);
  const input = addItemInput.parse(request.body);
  const cart = await addItem(userId, input);
  response.json({ cart });
};

export const updateCartItem: RequestHandler = async (request, response) => {
  const userId = actor(response);
  const productId = identifier.parse(request.params.productId);
  const input = updateItemInput.parse(request.body);
  const cart = await changeItemQuantity(userId, productId, input);
  response.json({ cart });
};

export const removeCartItem: RequestHandler = async (request, response) => {
  const userId = actor(response);
  const productId =
    request.params.productId === undefined ? undefined : identifier.parse(request.params.productId);
  const cart = await removeItem(userId, productId);
  response.json({ cart });
};

export const acknowledgeCartPrices: RequestHandler = async (request, response) => {
  const userId = actor(response);
  const { items } = reviewedCartInput.parse(request.body);
  const cart = await acknowledgePrices(userId, items);
  response.json({ cart });
};
