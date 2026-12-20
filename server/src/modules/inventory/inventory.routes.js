import { Router } from 'express';
import { PERMISSIONS } from '../../shared/constants/index.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizePermission } from '../../middlewares/authorize.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import * as inventoryController from './inventory.controller.js';
import {
  openingStockSchema,
  adjustStockSchema,
  reverseMovementSchema,
  productStockParamSchema,
  listStockSchema,
  listMovementsSchema,
} from './inventory.validation.js';

const router = Router();

router.use(authenticate);

router.get('/summary', authorizePermission(PERMISSIONS.INVENTORY_VIEW), inventoryController.getSummary);

router.get(
  '/stock',
  authorizePermission(PERMISSIONS.INVENTORY_VIEW),
  validateRequest(listStockSchema),
  inventoryController.listStock
);

router.get('/alerts', authorizePermission(PERMISSIONS.INVENTORY_VIEW), inventoryController.listLowStock);

router.get(
  '/movements',
  authorizePermission(PERMISSIONS.INVENTORY_VIEW),
  validateRequest(listMovementsSchema),
  inventoryController.listMovements
);

router.get(
  '/products/:productId',
  authorizePermission(PERMISSIONS.INVENTORY_VIEW),
  validateRequest(productStockParamSchema),
  inventoryController.getProductStock
);

router.post(
  '/opening-stock',
  authorizePermission(PERMISSIONS.INVENTORY_MANAGE),
  validateRequest(openingStockSchema),
  inventoryController.recordOpeningStock
);

router.post(
  '/adjust',
  authorizePermission(PERMISSIONS.INVENTORY_MANAGE),
  validateRequest(adjustStockSchema),
  inventoryController.adjustStock
);

router.post(
  '/movements/:movementId/reverse',
  authorizePermission(PERMISSIONS.INVENTORY_MANAGE),
  validateRequest(reverseMovementSchema),
  inventoryController.reverseMovement
);

export default router;
