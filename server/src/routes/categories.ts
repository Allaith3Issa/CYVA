import { Router } from 'express';
import {
  listPublicCategories,
  listAdminCategories,
  getAdminCategory,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/categories.js';
import { upload } from '../middleware/uploads.js';

export const publicCategories = Router();

publicCategories.get('/', listPublicCategories);

export const adminCategories = Router();

adminCategories.get('/', listAdminCategories);

adminCategories.get('/:id', getAdminCategory);

adminCategories.post('/', upload.single('image'), createCategory);

adminCategories.patch('/:id', upload.single('image'), updateCategory);

adminCategories.delete('/:id', deleteCategory);
