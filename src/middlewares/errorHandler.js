import { AppError } from '../errors/AppError.js';

/**
 * Middleware global de tratamento de erros.
 * Garante que TODOS os erros retornem um contrato padronizado.
 *
 * Formato de resposta de erro:
 * {
 *   success: false,
 *   error: {
 *     code: string,
 *     message: string
 *   },
 *   meta: { timestamp, version }
 * }
 */
export function errorHandler(err, req, res, _next) {
  // Log estruturado (em produção usar Winston/Pino com correlation-id)
  console.error({
    correlationId: req.headers['x-correlation-id'] ?? 'n/a',
    path: req.path,
    method: req.method,
    error: err.message,
    stack: err.isOperational ? undefined : err.stack,
  });

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
      },
      meta: {
        timestamp: new Date().toISOString(),
        version: 'v1',
      },
    });
  }

  // Erro não operacional (bug): não vazar detalhes internos
  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Ocorreu um erro interno. Tente novamente mais tarde.',
    },
    meta: {
      timestamp: new Date().toISOString(),
      version: 'v1',
    },
  });
}
