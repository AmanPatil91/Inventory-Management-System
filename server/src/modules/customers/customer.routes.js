import { Router } from 'express';
import { PERMISSIONS } from '../../shared/constants/index.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizePermission } from '../../middlewares/authorize.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import * as customerController from './customer.controller.js';
import {
  createCustomerSchema,
  updateCustomerSchema,
  customerStatusSchema,
  customerIdParamSchema,
  listCustomersSchema,
} from './customer.validation.js';

const router = Router();
router.use(authenticate);

router.get('/', authorizePermission(PERMISSIONS.CUSTOMERS_VIEW), validateRequest(listCustomersSchema), customerController.listCustomers);
router.get('/:id', authorizePermission(PERMISSIONS.CUSTOMERS_VIEW), validateRequest(customerIdParamSchema), customerController.getCustomerById);
router.post('/', authorizePermission(PERMISSIONS.CUSTOMERS_MANAGE), validateRequest(createCustomerSchema), customerController.createCustomer);
router.patch('/:id', authorizePermission(PERMISSIONS.CUSTOMERS_MANAGE), validateRequest(updateCustomerSchema), customerController.updateCustomer);
router.patch('/:id/status', authorizePermission(PERMISSIONS.CUSTOMERS_MANAGE), validateRequest(customerStatusSchema), customerController.updateCustomerStatus);
router.delete('/:id', authorizePermission(PERMISSIONS.CUSTOMERS_MANAGE), validateRequest(customerIdParamSchema), customerController.deleteCustomer);

export default router;
