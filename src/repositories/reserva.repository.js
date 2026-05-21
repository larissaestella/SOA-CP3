// Simula o banco de dados em memória.
// Em produção, substituir por Prisma/TypeORM com migrations.
const quadras = [
  { id: 'quadra-001', nome: 'Quadra A - Futsal', ativa: true },
  { id: 'quadra-002', nome: 'Quadra B - Tênis', ativa: true },
  { id: 'quadra-003', nome: 'Quadra C - Vôlei', ativa: false },
];

const reservas = [];

export class ReservaRepository {
  async findQuadraById(quadraId) {
    return quadras.find((q) => q.id === quadraId) ?? null;
  }

  async findConflito({ quadraId, data, horaInicio, horaFim }) {
    return reservas.find(
      (r) =>
        r.quadraId === quadraId &&
        r.data === data &&
        r.status !== 'CANCELADA' &&
        r.horaInicio < horaFim &&
        r.horaFim > horaInicio
    ) ?? null;
  }

  async create({ quadraId, usuarioId, data, horaInicio, horaFim }) {
    const reserva = {
      id: crypto.randomUUID(),
      quadraId,
      usuarioId,
      data,
      horaInicio,
      horaFim,
      status: 'CONFIRMADA',
      criadoEm: new Date().toISOString(),
    };
    reservas.push(reserva);
    return reserva;
  }

  async findAll() {
    return [...reservas];
  }
}
