import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { missing } from './http.js';
import { healthRouter } from './routes/health.js';
import { openApi } from './swagger.js';
import { authRouter } from './routes/auth.js';
import { requireRole, requireUser } from './middleware/auth.js';
import { requireSameOrigin } from './middleware/origin.js';
import { adminCategories, publicCategories } from './routes/categories.js';
import { adminProducts, publicProducts } from './routes/products.js';
import { cartRouter } from './routes/cart.js';
import { adminOrders, ordersRouter } from './routes/orders.js';
import { adminReports } from './routes/admin.js';
import { assistantRouter } from './routes/assistant.js';
import { uploadRoot, validStorageKey } from './services/images.js';

export const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use('/api', healthRouter);
app.use(
  '/uploads',
  (request, _response, next) => {
    if (!validStorageKey.test(request.path.slice(1))) missing();
    next();
  },
  express.static(uploadRoot, { index: false, redirect: false }),
);
app.use('/api', requireSameOrigin);
app.use('/api/auth', authRouter);
app.use('/api/categories', publicCategories);
app.use('/api/products', publicProducts);
app.use('/api/cart', requireUser, requireRole('CUSTOMER'), cartRouter);
app.use('/api/orders', requireUser, requireRole('CUSTOMER'), ordersRouter);
app.use('/api/assistant', requireUser, requireRole('CUSTOMER'), assistantRouter);
app.use('/api/admin', requireUser, requireRole('ADMIN'));
app.use('/api/admin/categories', adminCategories);
app.use('/api/admin/products', adminProducts);
app.use('/api/admin/orders', adminOrders);
app.use('/api/admin', adminReports);

app.use(
  '/api/docs',
  // Swagger loads its assets and runs Try It Out over the local HTTP origin.
  helmet.contentSecurityPolicy({ directives: { upgradeInsecureRequests: null } }),
  swaggerUi.serve,
);

const showDocs = swaggerUi.setup(openApi, { swaggerOptions: { validatorUrl: null } });

app.get('/api/docs', (request, response, next) => {
  if (!request.path.endsWith('/')) {
    response.redirect('/api/docs/');
    return;
  }

  showDocs(request, response, next);
});

app.use(notFound);
app.use(errorHandler);
