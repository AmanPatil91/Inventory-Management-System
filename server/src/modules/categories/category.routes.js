import { Router } from 'express';
import { PERMISSIONS } from '../../shared/constants/index.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizePermission } from '../../middlewares/authorize.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import * as categoryController from './category.controller.js';
import {
  createCategorySchema,
  updateCategorySchema,
  categoryIdParamSchema,
  listCategoriesSchema,
} from './category.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorizePermission(PERMISSIONS.CATEGORIES_VIEW),
  validateRequest(listCategoriesSchema),
  categoryController.listCategories
);

router.get(
  '/:id',
  authorizePermission(PERMISSIONS.CATEGORIES_VIEW),
  validateRequest(categoryIdParamSchema),
  categoryController.getCategoryById
);

router.post(
  '/',
  authorizePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateRequest(createCategorySchema),
  categoryController.createCategory
);

router.patch(
  '/:id',
  authorizePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateRequest(updateCategorySchema),
  categoryController.updateCategory
);

router.delete(
  '/:id',
  authorizePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateRequest(categoryIdParamSchema),
  categoryController.deleteCategory
);

export default router;
