# Registro de entrega da equipe

## Integrantes

- Nome completo: Nicolas de Castro Albuquerque Natario
- Nome completo: Samara Mendonça Nunes

## Correções de modelagem

Na revisão do schema inicial (`prisma/schema.prisma`) e da migration `20261112000100_init`, foram identificados ajustes necessários para garantir integridade de dados e desempenho nas consultas de disponibilidade e conflito de reservas:

- **Obrigatoriedade de `endAt`:** o campo de término da reserva passou a ser obrigatório (`DateTime`), evitando reservas abertas ou intervalos sem limite superior definido.
- **Restrição única em `(roomId, startAt)`:** adicionada restrição `@@unique([roomId, startAt])` para impedir duplicidade de reservas iniciando exatamente no mesmo instante na mesma sala em nível de banco, complementando a checagem de sobreposição na camada de serviço.
- **Índices de consulta:** adicionados índices em `Booking` (incluindo `(roomId, startAt, endAt)` e `userId`) e `Room` (`buildingId`, `active`) para acelerar buscas de conflitos de intervalo e relatórios de utilização por prédio e data.
- **Nova migration:** a migration inicial `20261112000100_init` foi preservada e foi gerada a migration `20261126141406_fix_data_model` com as alterações aplicadas ao banco PostgreSQL (`campusbooking_db`).
- **Migration complementar de capacidade:** o arquivo `prisma/migrations/20261126192442_migrate_extra/migration.sql` adiciona a restrição `Room_capacity_positive_check` à tabela `Room`, exigindo `capacity > 0` no banco de dados e impedindo o armazenamento de salas com capacidade zero ou negativa.

## Endpoints e evidências

Ambiente validado localmente em `http://localhost:3002` (fuso de Recife `-03:00`, janela operacional `08:00`–`22:00`, limite de `120` minutos por reserva e base semeada para `2026-11-27`, onde a Reserva #1 ocupa `userId = 1`, `roomId = 1`, `09:00`–`11:00` `-03:00`, e `roomId = 4` está inativa).

| Endpoint | Situação | Evidência de sucesso | Evidência de erro |
|---|---|---|---|
| 1. `GET /api/rooms` | Concluído | **Requisição:** `GET http://localhost:3002/api/rooms?buildingId=1&active=true&minCapacity=4`<br>**Status:** `200 OK`<br>**Resposta:** Lista ordenada por `name` e `id` contendo as salas ativas do prédio 1 com capacidade mínima de 4 (`Laboratório 01` id `1` cap `30`, `Sala de Estudos 02` id `2` cap `8`, `Sala de Reunião 03` id `3` cap `12`). | **Requisição:** `GET http://localhost:3002/api/rooms?active=invalido`<br>**Status:** `400 Bad Request`<br>**Resposta:** `{"error":"VALIDATION_ERROR","message":"Dados de entrada inválidos.","details":[{"field":"active","message":"..."}]}` |
| 2. `GET /api/buildings/:buildingId/usage` | Concluído | **Requisição:** `GET http://localhost:3002/api/buildings/1/usage?date=2026-11-27`<br>**Status:** `200 OK`<br>**Resposta:** `buildingId: 1`, `buildingName: "Campus Central"`, `date: "2026-11-27"`, considerando salas ativas (`840` min disponíveis por sala ativa), `totalBookings`, `totalBookedMinutes`, `totalAvailableMinutes`, `overallUsagePercentage` e detalhamento por sala. | **Requisição:** `GET http://localhost:3002/api/buildings/1/usage?date=2026-02-31`<br>**Status:** `400 Bad Request`<br>**Resposta:** `{"error":"VALIDATION_ERROR","message":"Data de calendário inexistente."}` |
| 3. `POST /api/bookings` | Concluído | **Requisição:** `POST http://localhost:3002/api/bookings`<br>**Body:** `{"userId":2,"roomId":3,"startAt":"2026-11-27T09:00:00-03:00","endAt":"2026-11-27T11:00:00-03:00","purpose":"Reunião de alinhamento"}`<br>**Status:** `201 Created`<br>**Resposta:** Objeto da reserva criada (`id: 31`, `userId: 2`, `roomId: 3`, `startAt: "2026-11-27T12:00:00.000Z"`, `endAt: "2026-11-27T14:00:00.000Z"`, `purpose: "Reunião de alinhamento"`). | **Requisição:** `POST http://localhost:3002/api/bookings`<br>**Body:** `{"userId":1,"roomId":3,"startAt":"2026-11-27T09:00:00-03:00","endAt":"2026-11-27T11:00:00-03:00","purpose":"Conflito de usuário"}`<br>**Status:** `409 Conflict`<br>**Resposta:** `{"error":"USER_BOOKING_CONFLICT","message":"O usuário já possui outra reserva neste intervalo de horário."}` |
| 4. `PATCH /api/bookings/:id` | Concluído | **Requisição:** `PATCH http://localhost:3002/api/bookings/31`<br>**Body:** `{"purpose":"Reunião de alinhamento atualizada"}`<br>**Status:** `200 OK`<br>**Resposta:** Reserva `id: 31` atualizada com `purpose: "Reunião de alinhamento atualizada"`. | **Requisição:** `PATCH http://localhost:3002/api/bookings/999999`<br>**Body:** `{"purpose":"Teste inexistente"}`<br>**Status:** `404 Not Found`<br>**Resposta:** `{"error":"BOOKING_NOT_FOUND","message":"Reserva não encontrada."}` |
| 5. `DELETE /api/bookings/:id` | Concluído | **Requisição:** `DELETE http://localhost:3002/api/bookings/31`<br>**Status:** `204 No Content`<br>**Resposta:** Sem corpo (reserva `id: 31` removida do banco). | **Requisição:** `DELETE http://localhost:3002/api/bookings/999999`<br>**Status:** `404 Not Found`<br>**Resposta:** `{"error":"BOOKING_NOT_FOUND","message":"Reserva não encontrada."}` |

## Observações

- **Dificuldades e limitações:** durante os testes no PowerShell 5.1, houve uso inicial de caminho sem `.` (`\projetos\...`), conflitos de horário/usuário contra a massa do seed de `2026-11-27`, perda de acentos na exibição padrão do console sem codificação UTF-8 explícita ao enviar JSON via `Invoke-RestMethod` e bloqueio temporário de arquivo (`EPERM` em `query_engine-windows.dll.node`) ao rodar `prisma migrate reset` enquanto o servidor de desenvolvimento (`npm run dev`) mantinha o processo ativo.
- **Conquistas da gamificação:** implementação completa das camadas de validação (`Zod`), repositório (`Prisma`), serviço (regras de fuso `UTC-03`, janela `08:00`–`22:00`, limite de 2h, conflitos e códigos HTTP adequados), controllers e rotas, com compilação TypeScript limpa (`tsc -p tsconfig.json`) e fluxo Git organizado na branch `feat/implementacao-backend` e integrado à `main`.
