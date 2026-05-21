import { ValidationError } from '../errors/AppError.js';

/**
 * DTO de entrada para criação de reserva.
 * Responsável por validar e tipificar os dados recebidos via HTTP.
 * A entidade de domínio nunca é exposta diretamente ao cliente.
 */
export class CreateReservaDTO {
  constructor({ quadraId, usuarioId, data, horaInicio, horaFim }) {
    this.quadraId = quadraId;
    this.usuarioId = usuarioId;
    this.data = data;
    this.horaInicio = horaInicio;
    this.horaFim = horaFim;
  }

  validate() {
    const required = ['quadraId', 'usuarioId', 'data', 'horaInicio', 'horaFim'];
    for (const field of required) {
      if (!this[field]) {
        throw new ValidationError(`Campo obrigatório ausente: ${field}`);
      }
    }

    if (!this._isValidDate(this.data)) {
      throw new ValidationError('Campo "data" deve estar no formato YYYY-MM-DD.');
    }

    if (!this._isValidTime(this.horaInicio) || !this._isValidTime(this.horaFim)) {
      throw new ValidationError('Horários devem estar no formato HH:MM.');
    }

    if (this.horaInicio >= this.horaFim) {
      throw new ValidationError('"horaInicio" deve ser anterior a "horaFim".');
    }

    return this;
  }

  _isValidDate(date) {
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(Date.parse(date));
  }

  _isValidTime(time) {
    return /^([01]\d|2[0-3]):([0-5]\d)$/.test(time);
  }
}

/**
 * DTO de saída: contrato público da API.
 * Nunca expõe campos internos da entidade (ex: updatedAt, flags internas).
 */
export class ReservaResponseDTO {
  constructor(reserva) {
    this.id = reserva.id;
    this.quadraId = reserva.quadraId;
    this.usuarioId = reserva.usuarioId;
    this.data = reserva.data;
    this.horaInicio = reserva.horaInicio;
    this.horaFim = reserva.horaFim;
    this.status = reserva.status;
    this.criadoEm = reserva.criadoEm;
  }
}
