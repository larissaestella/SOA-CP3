import { ReservaService } from '../services/reserva.service.js';
import { CreateReservaDTO, ReservaResponseDTO } from '../dtos/reserva.dto.js';

const service = new ReservaService();

/**
 * ReservaController — camada HTTP.
 *
 * Responsabilidades:
 *  - Ler dados do request
 *  - Instanciar e validar o DTO de entrada
 *  - Chamar o Service
 *  - Serializar a resposta via DTO de saída
 *  - Retornar status code correto
 *
 * NÃO contém regra de negócio.
 */
export class ReservaController {
  async criar(req, res, next) {
    try {
      const dto = new CreateReservaDTO(req.body).validate();
      const reserva = await service.criarReserva(dto);
      const responseDTO = new ReservaResponseDTO(reserva);

      return res.status(201).json({
        success: true,
        data: responseDTO,
        meta: {
          timestamp: new Date().toISOString(),
          version: 'v1',
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async listar(req, res, next) {
    try {
      const reservas = await service.listarReservas();
      const data = reservas.map((r) => new ReservaResponseDTO(r));

      return res.status(200).json({
        success: true,
        data,
        meta: {
          total: data.length,
          timestamp: new Date().toISOString(),
          version: 'v1',
        },
      });
    } catch (err) {
      next(err);
    }
  }
}
