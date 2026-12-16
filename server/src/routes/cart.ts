import { Router } from 'express';
import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  acknowledgeCartPrices,
} from '../controllers/cart.js';

export const cartRouter = Router();

cartRouter.get('/', getCart);

cartRouter.post('/items', addCartItem);

cartRouter.patch('/items/:productId', updateCartItem);

cartRouter.delete(['/items/:productId', '/items', '/'], removeCartItem);

cartRouter.post('/acknowledge-prices', acknowledgeCartPrices);
