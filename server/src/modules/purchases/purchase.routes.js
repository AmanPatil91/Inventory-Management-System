import { Router } from 'express';
import { PERMISSIONS } from '../../shared/constants/index.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizePermission } from '../../middlewares/authorize.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import * as purchaseController from './purchase.controller.js';
import {
  createPurchaseSchema,
  updatePurchaseSchema,
  recordPaymentSchema,
  cancelPurchaseSchema,
  purchaseIdParamSchema,
  listPurchasesSchema,
} from './purchase.validation.js';

const router = Router();
router.use(authenticate);

router.get('/', authorizePermission(PERMISSIONS.PURCHASES_VIEW), validateRequest(listPurchasesSchema), purchaseController.listPurchases);
router.get('/:id', authorizePermission(PERMISSIONS.PURCHASES_VIEW), validateRequest(purchaseIdParamSchema), purchaseController.getPurchaseById);
router.post('/', authorizePermission(PERMISSIONS.PURCHASES_MANAGE), validateRequest(createPurchaseSchema), purchaseController.createPurchase);
router.patch('/:id', authorizePermission(PERMISSIONS.PURCHASES_MANAGE), validateRequest(updatePurchaseSchema), purchaseController.updatePurchase);
router.post('/:id/receive', authorizePermission(PERMISSIONS.PURCHASES_MANAGE), validateRequest(purchaseIdParamSchema), purchaseController.receivePurchase);
router.post('/:id/payments', authorizePermission(PERMISSIONS.PURCHASES_MANAGE), validateRequest(recordPaymentSchema), purchaseController.recordPayment);
router.post('/:id/cancel', authorizePermission(PERMISSIONS.PURCHASES_MANAGE), validateRequest(cancelPurchaseSchema), purchaseController.cancelPurchase);

export default router;
