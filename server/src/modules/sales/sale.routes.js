import { Router } from 'express';
import { PERMISSIONS } from '../../shared/constants/index.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizePermission } from '../../middlewares/authorize.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import * as saleController from './sale.controller.js';
import {
  createSaleSchema,
  updateSaleSchema,
  recordSalePaymentSchema,
  cancelSaleSchema,
  saleIdParamSchema,
  listSalesSchema,
} from './sale.validation.js';

const router = Router();
router.use(authenticate);

router.get('/', authorizePermission(PERMISSIONS.SALES_VIEW), validateRequest(listSalesSchema), saleController.listSales);
router.get('/:id', authorizePermission(PERMISSIONS.SALES_VIEW), validateRequest(saleIdParamSchema), saleController.getSaleById);
router.post('/', authorizePermission(PERMISSIONS.SALES_MANAGE), validateRequest(createSaleSchema), saleController.createSale);
router.patch('/:id', authorizePermission(PERMISSIONS.SALES_MANAGE), validateRequest(updateSaleSchema), saleController.updateSale);
router.post('/:id/complete', authorizePermission(PERMISSIONS.SALES_MANAGE), validateRequest(saleIdParamSchema), saleController.completeSale);
router.post('/:id/payments', authorizePermission(PERMISSIONS.SALES_MANAGE), validateRequest(recordSalePaymentSchema), saleController.recordPayment);
router.post('/:id/cancel', authorizePermission(PERMISSIONS.SALES_MANAGE), validateRequest(cancelSaleSchema), saleController.cancelSale);

export default router;
