import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import { searchQuerySchema } from './search.validation.js';
import * as searchController from './search.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', validateRequest(searchQuerySchema), searchController.search);

export default router;
