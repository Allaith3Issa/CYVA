import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.js';
import { openApi } from './swagger.js';

export const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use('/api', healthRouter);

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
