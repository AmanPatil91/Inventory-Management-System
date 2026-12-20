import { Router } from 'express';
import { PERMISSIONS } from '../../shared/constants/index.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizePermission } from '../../middlewares/authorize.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import * as productController from './product.controller.js';
import {
  createProductSchema,
  updateProductSchema,
  updateProductStatusSchema,
  productIdParamSchema,
  listProductsSchema,
} from './product.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorizePermission(PERMISSIONS.PRODUCTS_VIEW),
  validateRequest(listProductsSchema),
  productController.listProducts
);

router.get(
  '/:id',
  authorizePermission(PERMISSIONS.PRODUCTS_VIEW),
  validateRequest(productIdParamSchema),
  productController.getProductById
);

router.post(
  '/',
  authorizePermission(PERMISSIONS.PRODUCTS_MANAGE),
  validateRequest(createProductSchema),
  productController.createProduct
);

router.patch(
  '/:id',
  authorizePermission(PERMISSIONS.PRODUCTS_MANAGE),
  validateRequest(updateProductSchema),
  productController.updateProduct
);

router.patch(
  '/:id/status',
  authorizePermission(PERMISSIONS.PRODUCTS_MANAGE),
  validateRequest(updateProductStatusSchema),
  productController.updateProductStatus
);

router.delete(
  '/:id',
  authorizePermission(PERMISSIONS.PRODUCTS_MANAGE),
  validateRequest(productIdParamSchema),
  productController.deleteProduct
);

export default router;
