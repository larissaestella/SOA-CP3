# CP 3 — Diagnóstico Arquitetural e Refatoração de API | Arquitetura Orientada a Serviço

---

## **Integrantes**
* **Beatriz Silva Pinheiro Rocha - RM553455**
* **Larissa Estella Gonçalves dos Santos - RM552695**
* **Rafael Alves do Nascimento - RM553117**

---

## Parte 1 — Diagnóstico Arquitetural

A arquitetura atual do QuadraFast apresenta **8 problemas críticos** identificados no diagrama:

### Problema 1 — Controller faz tudo (God Class)

O `ReservaController` acumula responsabilidades de regra de negócio, validação e acesso a dados.  
**Risco:** Impossibilidade de testar cada responsabilidade isoladamente; qualquer mudança de negócio exige mexer no controller; violação direta do princípio SRP.  
**Impacto na manutenção:** Um controller com 500+ linhas se torna inviável de evoluir sem quebrar outras funcionalidades.

### Problema 2 — Endpoints não seguem REST

`/criarReserva` e `/buscarReservas` são endpoints no estilo RPC, não REST.  
**Risco:** Contratos inconsistentes confundem consumidores da API; dificuldade de integrar com ferramentas padrão (API Gateways, OpenAPI).  
**Impacto na escalabilidade:** Adicionar novos consumidores exige documentação manual extensa; sem padrão, cada desenvolvedor entende o contrato de forma diferente.

### Problema 3 — Sem DTOs: entidade exposta diretamente

A entidade de domínio é retornada diretamente na resposta HTTP.  
**Risco:** Exposição de campos internos (flags de auditoria, chaves estrangeiras, campos sensíveis); qualquer mudança no banco quebra o contrato da API.  
**Impacto:** Acoplamento direto entre modelo de dados e contrato público — impossível evoluir o banco sem versionar a API.

### Problema 4 — Sem tratamento padronizado de erros

Erros são tratados de forma ad hoc em cada lugar.  
**Risco:** O cliente recebe respostas diferentes para falhas similares (às vezes HTML de stack trace, às vezes JSON, às vezes status 200 com erro no body).  
**Impacto:** Impossível construir um cliente robusto sobre uma API com respostas de erro imprevisíveis.

### Problema 5 — Alto acoplamento entre serviços (chamadas síncronas obrigatórias)

`ReservaService` chama diretamente `ServicoDeNotificacao` e `ServicoDePagamento` de forma síncrona.  
**Risco:** Se o serviço de notificação cair, a reserva falha — uma dependência secundária derruba o fluxo principal.  
**Impacto na escalabilidade:** Impossível escalar os serviços de forma independente; latência da reserva é a soma das latências de todos os serviços chamados.

### Problema 6 — Banco sem migrations

O banco de dados é alterado manualmente, sem rastreamento de versão.  
**Risco:** Ambientes de dev/staging/produção ficam dessincronizados; impossível reproduzir o estado do banco; deploys se tornam operações de risco.  
**Impacto:** Perda de dados, inconsistência entre ambientes e impossibilidade de rollback controlado.

### Problema 7 — Sem observabilidade

Logs simples sem `correlation-id` e sem estruturação.  
**Risco:** Quando ocorre um erro em produção, é impossível rastrear a cadeia completa de chamadas que o causou.  
**Impacto:** MTTD (Mean Time to Detect) e MTTR (Mean Time to Recover) muito altos; produção se torna uma caixa preta.

### Problema 8 — Sem versionamento da API

Nenhuma estratégia de versão (`/v1/`, `/v2/`) nos endpoints.  
**Risco:** Qualquer mudança de contrato é uma breaking change que afeta todos os clientes simultaneamente.  
**Impacto:** Impossível evoluir a API sem coordenar deploy de todos os consumidores ao mesmo tempo.

---

## Parte 2 — Proposta de Solução

### Arquitetura Proposta: Camadas com Separação de Responsabilidades

```
Cliente (HTTP)
     │
     ▼
┌─────────────────────────────────────────────┐
│              API Gateway / Load Balancer     │
│  - Rate limiting  - Auth (JWT)              │
│  - Correlation-ID injection                 │
└──────────────┬──────────────────────────────┘
               │  /v1/reservas
               ▼
┌─────────────────────────────────────────────┐
│         Controller (Camada HTTP)             │
│  - Lê req.body / req.params / req.query     │
│  - Instancia e valida DTO de entrada        │
│  - Chama Service                            │
│  - Serializa DTO de saída                   │
│  - Retorna status code correto              │
└──────────────┬──────────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────────┐
│         Service (Camada de Negócio)          │
│  - Valida quadra existente                  │
│  - Verifica conflito de horário             │
│  - Orquestra repositório                   │
│  - Publica evento (assíncrono) após criação │
└──────────┬──────────────────────┬───────────┘
           │                      │
           ▼                      ▼
┌─────────────────┐    ┌──────────────────────┐
│   Repository    │    │   Message Queue       │
│  (Camada Dados) │    │  (RabbitMQ / SQS)    │
│  - Prisma ORM   │    │  - Notificação       │
│  - Migrations   │    │  - Pagamento         │
└────────┬────────┘    └──────────────────────┘
         │
         ▼
┌─────────────────┐
│   PostgreSQL    │
│  + Migrations   │
│  (Flyway/Prisma)│
└─────────────────┘
```

### Melhorias Implementadas

| Área | Antes | Depois |
|------|-------|--------|
| Endpoints | `/criarReserva` (RPC) | `POST /v1/reservas` (REST) |
| Versionamento | Nenhum | Prefixo `/v1/` em todas as rotas |
| DTOs | Entidade exposta | DTO de entrada + DTO de saída |
| Erros | Ad hoc | Middleware global padronizado |
| Acoplamento | Chamadas síncronas | Eventos assíncronos via fila |
| Banco | Alterações manuais | Migrations versionadas (SQL/Prisma) |
| Observabilidade | Logs simples | Correlation-ID + logs estruturados |
| Camadas | Tudo no Controller | Controller → Service → Repository |

### Desacoplamento de Serviços (Assíncrono)

```
ReservaService.criarReserva()
        │
        ├── persiste no banco
        │
        └── publica evento "reserva.criada" no broker
                    │
           ┌────────┴─────────┐
           ▼                  ▼
  NotificacaoConsumer    PagamentoConsumer
  (processa async)       (processa async)
```

A reserva **não depende mais** da notificação ou do pagamento para ser confirmada. Falhas nos consumidores são isoladas e não afetam o fluxo principal.

---

## Parte 3 — Implementação do Endpoint

### `POST /v1/reservas`

**Estrutura de arquivos:**

```
src/
├── controllers/
│   └── reserva.controller.js    # Camada HTTP (thin controller)
├── services/
│   └── reserva.service.js       # Regra de negócio
├── repositories/
│   └── reserva.repository.js    # Acesso a dados
├── dtos/
│   └── reserva.dto.js           # DTO entrada + saída
├── errors/
│   └── AppError.js              # Hierarquia de erros
├── middlewares/
│   └── errorHandler.js          # Middleware global de erros
├── routes/
│   └── reservas.routes.js       # Rotas versionadas
├── app.js                       # Configuração Express
└── server.js                    # Entry point
```

### Exemplos de Requisição e Resposta

**Criação bem-sucedida — `201 Created`:**

```bash
curl -X POST http://localhost:3000/v1/reservas \
  -H "Content-Type: application/json" \
  -d '{
    "quadraId": "quadra-001",
    "usuarioId": "user-abc",
    "data": "2026-06-10",
    "horaInicio": "09:00",
    "horaFim": "10:00"
  }'
```

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "quadraId": "quadra-001",
    "usuarioId": "user-abc",
    "data": "2026-06-10",
    "horaInicio": "09:00",
    "horaFim": "10:00",
    "status": "CONFIRMADA",
    "criadoEm": "2026-05-21T19:30:00.000Z"
  },
  "meta": {
    "timestamp": "2026-05-21T19:30:00.000Z",
    "version": "v1"
  }
}
```

**Conflito de horário — `409 Conflict`:**

```json
{
  "success": false,
  "error": {
    "code": "CONFLICT",
    "message": "Conflito de horário: a quadra já está reservada das 09:00 às 10:00 nesta data."
  },
  "meta": {
    "timestamp": "2026-05-21T19:31:00.000Z",
    "version": "v1"
  }
}
```

**Quadra inexistente — `404 Not Found`:**

```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Quadra não encontrado(a)."
  },
  "meta": {
    "timestamp": "2026-05-21T19:32:00.000Z",
    "version": "v1"
  }
}
```

**Campo inválido — `422 Unprocessable Entity`:**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "\"horaInicio\" deve ser anterior a \"horaFim\"."
  },
  "meta": {
    "timestamp": "2026-05-21T19:33:00.000Z",
    "version": "v1"
  }
}
```

---

## Perguntas Discursivas

### 1. Por que APIs REST devem possuir contratos padronizados?
 As APIs REST devem possuir contratos padronizados, pois é necessário substituir endpoints confusos por padrões HTTP claros, criar uma barreira a fim de não haver quebra no aplicativo, além de padronizar a validação de acessos.

### 2. Qual a importância do uso de DTOs em APIs modernas?

O uso de DTOs em APIs modernas é importante pois garante a segurança do sistema ao impedir que usuários maliciosos alterem campos protegidos. Além disso, eles centralizam a validação de formatos na entrada, otimizam a performance da rede ao trafegar apenas os dados estritamente necessários para o cliente e promovem o desacoplamento arquitetural, permitindo que a estrutura interna do banco de dados seja alterada ou refatorada sem quebrar a comunicação com o frontend.

### 3. O que é acoplamento arquitetural e quais impactos ele pode causar?

O acoplamento arquitetural representa o nível de dependência entre os componentes de um sistema. Quanto maior o acoplamento, mais difícil se torna modificar, testar e evoluir a aplicação, já que mudanças em um módulo acabam impactando outros componentes. Em sistemas grandes ou distribuídos, isso pode gerar falhas em cascata. Para evitar esses problemas, o ideal é manter um baixo acoplamento por meio de boas práticas como separação de responsabilidades, uso de interfaces estáveis, abstrações e comunicação assíncrona. Assim, os componentes conseguem evoluir de forma mais independente, tornando o sistema mais flexível, escalável e fácil de manter.

### 4. Explique a importância do versionamento de APIs.

O versionamento de APIs permite que sistemas evoluam sem quebrar integrações existentes, funcionando como uma forma de manter compatibilidade entre diferentes versões da aplicação. Ele evita problemas causados por alterações em endpoints, campos ou tipos de dados, permitindo que clientes continuem utilizando versões antigas enquanto migram para versões mais novas. A prática mais comum é incluir a versão na URL, como /api/v1/users, além de manter documentação clara e criar novas versões apenas quando houver quebra de compatibilidade.


### 5. Por que migrations são importantes em aplicações modernas?

As migrations são utilizadas para controlar mudanças no banco de dados de forma organizada e automatizada. Elas garantem que todos os ambientes tenham a mesma estrutura, facilitam deploys, oferecem rastreabilidade das alterações e permitem rollback em caso de erro. Em equipes de desenvolvimento, ajudam a evitar inconsistências entre máquinas e tornam a evolução do banco mais segura e previsível.

---

## Como Executar

```bash
# Instalar dependências
npm install

# Iniciar o servidor
npm start

# Servidor disponível em 
# http://localhost:3000
# http://localhost:3000/health

# Testar criação de reserva
curl -X POST http://localhost:3000/v1/reservas \
  -H "Content-Type: application/json" \
  -d '{
    "quadraId": "quadra-001",
    "usuarioId": "user-123",
    "data": "2026-06-15",
    "horaInicio": "14:00",
    "horaFim": "15:30"
  }'

# Testar conflito de horário (segunda chamada com mesmo horário)
curl -X POST http://localhost:3000/v1/reservas \
  -H "Content-Type: application/json" \
  -d '{
    "quadraId": "quadra-001",
    "usuarioId": "user-456",
    "data": "2026-06-15",
    "horaInicio": "14:30",
    "horaFim": "15:00"
  }'

# Testar quadra inexistente
curl -X POST http://localhost:3000/v1/reservas \
  -H "Content-Type: application/json" \
  -d '{
    "quadraId": "quadra-999",
    "usuarioId": "user-123",
    "data": "2026-06-15",
    "horaInicio": "10:00",
    "horaFim": "11:00"
  }'

# Listar todas as reservas
curl http://localhost:3000/v1/reservas
```

---

> **Quadras disponíveis para teste:**
> - `quadra-001` — Quadra A Futsal (ativa)
> - `quadra-002` — Quadra B Tênis (ativa)
> - `quadra-003` — Quadra C Vôlei (inativa — retorna erro de disponibilidade)
