import { Router } from 'express';
import { ReservaController } from '../controllers/reserva.controller.js';

const router = Router();
const controller = new ReservaController();

/**
 * Rotas de reservas — versionadas sob /v1/reservas
 * Seguem convenções REST:
 *  POST   /v1/reservas  → criar reserva
 *  GET    /v1/reservas  → listar reservas
 */
router.post('/', (req, res, next) => controller.criar(req, res, next));
router.get('/', (req, res, next) => controller.listar(req, res, next));

export default router;
