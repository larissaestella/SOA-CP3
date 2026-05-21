import express from 'express';
import reservasRouter from './routes/reservas.routes.js';
import { errorHandler } from './middlewares/errorHandler.js';

const app = express();

app.use(express.json());

// Adiciona correlation-id para rastreabilidade (observabilidade básica)
app.use((req, _res, next) => {
  if (!req.headers['x-correlation-id']) {
    req.headers['x-correlation-id'] = crypto.randomUUID();
  }
  next();
});

// Rotas versionadas
app.use('/v1/reservas', reservasRouter);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 para rotas desconhecidas
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'Rota não encontrada.' },
    meta: { timestamp: new Date().toISOString(), version: 'v1' },
  });
});

// Middleware de erro global (deve ser o último)
app.use(errorHandler);

export default app;
