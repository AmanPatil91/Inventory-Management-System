import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { isTestEnv } from '../../config/environment.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import { exportDocumentSchema, exportResourceSchema } from './export.validation.js';
import * as exportController from './export.controller.js';

const router = Router();

const exportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTestEnv,
  message: {
    success: false,
    statusCode: 429,
    message: 'Too many export requests. Please try again later.',
    errors: [],
  },
});

router.use(authenticate, exportLimiter);

router.get('/invoice/:id', validateRequest(exportDocumentSchema), exportController.exportInvoicePdf);
router.get('/purchase-order/:id', validateRequest(exportDocumentSchema), exportController.exportPurchaseOrderPdf);
router.get('/:resource', validateRequest(exportResourceSchema), exportController.exportResource);

export default router;
