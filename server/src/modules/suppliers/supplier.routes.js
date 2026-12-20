import { Router } from 'express';
import { PERMISSIONS } from '../../shared/constants/index.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizePermission } from '../../middlewares/authorize.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import * as supplierController from './supplier.controller.js';
import {
  createSupplierSchema,
  updateSupplierSchema,
  supplierStatusSchema,
  supplierIdParamSchema,
  listSuppliersSchema,
} from './supplier.validation.js';

const router = Router();
router.use(authenticate);

router.get('/', authorizePermission(PERMISSIONS.SUPPLIERS_VIEW), validateRequest(listSuppliersSchema), supplierController.listSuppliers);
router.get('/:id', authorizePermission(PERMISSIONS.SUPPLIERS_VIEW), validateRequest(supplierIdParamSchema), supplierController.getSupplierById);
router.post('/', authorizePermission(PERMISSIONS.SUPPLIERS_MANAGE), validateRequest(createSupplierSchema), supplierController.createSupplier);
router.patch('/:id', authorizePermission(PERMISSIONS.SUPPLIERS_MANAGE), validateRequest(updateSupplierSchema), supplierController.updateSupplier);
router.patch('/:id/status', authorizePermission(PERMISSIONS.SUPPLIERS_MANAGE), validateRequest(supplierStatusSchema), supplierController.updateSupplierStatus);
router.delete('/:id', authorizePermission(PERMISSIONS.SUPPLIERS_MANAGE), validateRequest(supplierIdParamSchema), supplierController.deleteSupplier);

export default router;
