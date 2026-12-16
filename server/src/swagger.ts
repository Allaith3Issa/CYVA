import { apiComponents, apiPaths } from './apiDocumentation.js';

export const openApi = {
  openapi: '3.0.3',
  info: {
    title: 'CYVA API',
    version: '1.0.0',
    description: 'The API for the CYVA storefront and administration.',
  },
  servers: [{ url: '/api' }],
  components: apiComponents,
  paths: {
    ...apiPaths,
    '/health': {
      get: {
        summary: 'Check whether the API is running',
        responses: {
          '200': {
            description: 'The API is running.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['status'],
                  properties: { status: { type: 'string', enum: ['ok'] } },
                },
              },
            },
          },
          '500': {
            description: 'An unexpected server error.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['error'],
                  properties: {
                    error: {
                      type: 'object',
                      required: ['code', 'message'],
                      properties: {
                        code: { type: 'string', enum: ['INTERNAL_ERROR'] },
                        message: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};
