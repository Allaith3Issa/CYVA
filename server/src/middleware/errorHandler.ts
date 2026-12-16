import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import multer from 'multer';
import { Prisma } from '../generated/prisma/client.js';
import { HttpError } from '../http.js';

export const notFound: RequestHandler = (_request, response) => {
  response.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Route not found.' },
  });
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof HttpError) {
    response.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details !== undefined && { details: error.details }),
      },
    });
    return;
  }

  if (error instanceof multer.MulterError) {
    response.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
      error: { code: error.code, message: 'Invalid image upload.' },
    });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const status = { P2002: 409, P2003: 409, P2025: 404 } as Record<string, number>;
    const mapped = status[error.code];
    if (mapped !== undefined) {
      response.status(mapped).json({
        error: {
          code: mapped === 404 ? 'NOT_FOUND' : 'CONFLICT',
          message:
            mapped === 404 ? 'Resource not found.' : 'The change conflicts with existing data.',
        },
      });
      return;
    }
  }

  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        details: error.issues.map(({ code }) => ({ code })),
      },
    });
    return;
  }

  if (typeof error === 'object' && error !== null && 'type' in error) {
    if (error.type === 'entity.parse.failed') {
      response.status(400).json({
        error: { code: 'INVALID_JSON', message: 'Request body must contain valid JSON.' },
      });
      return;
    }

    if (error.type === 'entity.too.large') {
      response.status(413).json({
        error: { code: 'BODY_TOO_LARGE', message: 'Request body exceeds the allowed size.' },
      });
      return;
    }
  }

  console.error('An unexpected request error occurred.');
  response.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' },
  });
};
