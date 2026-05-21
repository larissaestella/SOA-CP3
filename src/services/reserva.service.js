import { NotFoundError, ConflictError } from '../errors/AppError.js';
import { ReservaRepository } from '../repositories/reserva.repository.js';

/**
 * ReservaService — camada de regra de negócio.
 *
 * Responsabilidades:
 *  - Validar existência da quadra
 *  - Verificar conflito de horário
 *  - Orquestrar persistência via Repository
 *
 * NÃO conhece HTTP (sem req/res), NÃO acessa banco diretamente.
 */
export class ReservaService {
  constructor() {
    this.repository = new ReservaRepository();
  }

  async criarReserva(dto) {
    // 1. Validar quadra existente
    const quadra = await this.repository.findQuadraById(dto.quadraId);
    if (!quadra) {
      throw new NotFoundError('Quadra');
    }

    if (!quadra.ativa) {
      throw new ConflictError(`A quadra "${quadra.nome}" não está disponível para reservas.`);
    }

    // 2. Verificar conflito de horário
    const conflito = await this.repository.findConflito({
      quadraId: dto.quadraId,
      data: dto.data,
      horaInicio: dto.horaInicio,
      horaFim: dto.horaFim,
    });

    if (conflito) {
      throw new ConflictError(
        `Conflito de horário: a quadra já está reservada das ${conflito.horaInicio} às ${conflito.horaFim} nesta data.`
      );
    }

    // 3. Persistir e retornar entidade
    return this.repository.create({
      quadraId: dto.quadraId,
      usuarioId: dto.usuarioId,
      data: dto.data,
      horaInicio: dto.horaInicio,
      horaFim: dto.horaFim,
    });
  }

  async listarReservas() {
    return this.repository.findAll();
  }
}
