import { Router } from 'express';
import {
  listPublicProducts,
  getPublicProduct,
  listRelatedProducts,
  listAdminProducts,
  getAdminProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/products.js';
import { upload } from '../middleware/uploads.js';

export const publicProducts = Router();

publicProducts.get('/', listPublicProducts);

publicProducts.get('/:id', getPublicProduct);

publicProducts.get('/:id/related', listRelatedProducts);

export const adminProducts = Router();

adminProducts.get('/', listAdminProducts);

adminProducts.get('/:id', getAdminProduct);

adminProducts.post('/', upload.array('images', 5), createProduct);

adminProducts.patch('/:id', upload.array('images', 5), updateProduct);

adminProducts.delete('/:id', deleteProduct);
