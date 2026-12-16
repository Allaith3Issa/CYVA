import { Router } from 'express';
import {
  checkoutCart,
  listCustomerOrders,
  getCustomerOrder,
  listAdminOrders,
  getAdminOrder,
  updateOrderStatus,
} from '../controllers/orders.js';

export const ordersRouter = Router();

ordersRouter.post('/checkout', checkoutCart);

ordersRouter.get('/', listCustomerOrders);

ordersRouter.get('/:id', getCustomerOrder);

export const adminOrders = Router();

adminOrders.get('/', listAdminOrders);

adminOrders.get('/:id', getAdminOrder);

adminOrders.patch('/:id/status', updateOrderStatus);
