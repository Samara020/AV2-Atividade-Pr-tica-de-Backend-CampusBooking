# Guia de Execução — CampusBooking Endpoints

Use este arquivo como checklist passo a passo para completar a atividade.  
Cada seção indica **arquivo**, **o que ajustar**, **por que ajustar** e **como testar**.

---

## 0. Antes de começar

Confirme que o ambiente está funcionando:

```bash
# 1. Subir banco e instalar dependências
npm run setup

# 2. Iniciar API
npm run dev

# 3. Testar health
GET http://localhost:3002/health   # deve retornar 200 {"ok":true}
```

Anote o **dia principal** impresso pelo seed no terminal (exemplo: `2026-12-01`). Use essa data nos testes.

O banco já está sincronizado (`npx prisma migrate status` retornou "Database schema is up to date!").

---

## ✅ O que JÁ está implementado (não precisa mudar)

Verifiquei o código e estes itens já estão corretos:

| Item | Arquivo | Status |
|------|---------|--------|
| Zod `purpose` max 200 (POST e PATCH) | `src/application/validators/booking.schemas.ts` | ✅ Pronto |
| Ordenação de rooms por `name asc, id asc` | `src/infrastructure/repositories/room.repository.ts` (linha 34) | ✅ Pronto |
| `availableMinutes = 840 - bookedMinutes` por sala | `src/infrastructure/services/building.service.ts` (linha 69) | ✅ Pronto |
| Ordenação de usage por `usagePercentage` desc, `roomId` asc | `src/infrastructure/services/building.service.ts` (linhas 87-92) | ✅ Pronto |
| `GET /api/buildings/:buildingId/usage` — apenas salas ativas | `src/infrastructure/repositories/building.repository.ts` (linhas 18-21: `where: { buildingId, active: true }`) | ✅ Pronto |
| `POST` valida `startAt` no futuro → 400 | `src/infrastructure/services/booking.service.ts` (linhas 70-76) | ✅ Pronto |
| `PATCH` valida reserva já começou → 409 | `src/infrastructure/services/booking.service.ts` (linhas 142-148) | ✅ Pronto |
| `DELETE` valida reserva já começou → 409 | `src/infrastructure/services/booking.service.ts` (linhas 212-216) | ✅ Pronto |
| Migration e schema sincronizados | `prisma/migrations/` + `prisma/schema.prisma` | ✅ Pronto |

---

## ⚠️ O que AINDA falta ajustar (1 item)

### `PATCH /api/bookings/:id` — validar que novo `startAt` é no futuro

**Arquivo:** `src/infrastructure/services/booking.service.ts`, método `update`

**O que está acontecendo:** O código valida se a reserva existente já começou (`existing.startAt <= new Date()`, linha 142), mas não valida se o **novo** `startAt` (quando informado no body) é no futuro.

**O que ajustar:** Após montar a variável `startAt` (linha 151), adicionar uma validação:
- Se `data.startAt` foi informado e o novo `startAt <= new Date()`, lançar `AppError(400, ...)` com mensagem clara (ex: "Não é permitido alterar a reserva com horário de início no passado.").

---

## 📋 Checklist detalhado por endpoint

### GET /api/rooms

| Item | Verificar |
|------|-----------|
| Filtros: `buildingId`, `type`, `minCapacity`, `active`, `name` | ✅ Já implementado |
| Busca por `name` parcial, case-insensitive | ✅ Já implementado |
| Ordenação por `name` asc, `id` asc | ✅ Já implementado |
| Filtro inválido → 400 | ✅ Zod já trata |
| Prédio inexistente → `[]` | ✅ Já implementado |

**Testar:**
- `GET /api/rooms?buildingId=1&type=LAB&active=true` → 200
- `GET /api/rooms?buildingId=abc` → 400
- `GET /api/rooms?buildingId=999` → 200 `[]`

---

### GET /api/buildings/:buildingId/usage

| Item | Verificar |
|------|-----------|
| Data válida `YYYY-MM-DD` | ✅ Já implementado |
| Data inválida/ausente → 400 | ✅ Já implementado |
| Prédio inexistente → 404 | ✅ Já implementado |
| Apenas salas ativas na lista e totais | ✅ Já implementado (`active: true` no repository) |
| `availableMinutes = 840 - bookedMinutes` | ✅ Já implementado |
| Ordenação `usagePercentage` desc, `roomId` asc | ✅ Já implementado |
| Percentuais 2 casas decimais | ✅ Já implementado |

**Testar:**
- `GET /api/buildings/1/usage?date=2026-12-01` → 200
- `GET /api/buildings/1/usage?date=invalida` → 400
- `GET /api/buildings/999/usage?date=2026-12-01` → 404

---

### POST /api/bookings

| Item | Verificar |
|------|-----------|
| `purpose` max 200 chars | ✅ Já implementado |
| Body inválido → 400 | ✅ |
| Usuário não existe → 404 | ✅ |
| Sala não existe → 404 | ✅ |
| Sala inativa → 409 | ✅ |
| Término não posterior ao início → 400 | ✅ |
| Início no futuro → 400 | ✅ |
| Fora 08h–22h, atravessa dias, > 2h → 400 | ✅ |
| Conflito de sala → 409 | ✅ |
| Conflito de usuário → 409 | ✅ |
| Resposta 201 com campos | ✅ |

**Testar:**
- `POST /api/bookings` válido → 201
- `POST /api/bookings` sala inativa → 409
- `POST /api/bookings` conflito de horário → 409
- `POST /api/bookings` início no passado → 400

---

### PATCH /api/bookings/:id

| Item | Verificar |
|------|-----------|
| `purpose` max 200 chars | ✅ Já implementado |
| ID inválido → 400 | ✅ |
| Reserva inexistente → 404 | ✅ |
| Reserva já começou → 409 | ✅ |
| Rejeitar campos extras (`userId`) | ✅ (`.strict()`) |
| Pelo menos um campo obrigatório | ✅ |
| Sala resultante existe e ativa | ✅ |
| **Novo `startAt` deve ser futuro** | ⚠️ **PRECISA AJUSTAR** |
| Conflitos reaplicados (excluindo própria) | ✅ |
| Resposta 200 com registro atualizado | ✅ |

**Testar:**
- `PATCH /api/bookings/1` válido → 200
- `PATCH /api/bookings/999` → 404
- `PATCH /api/bookings/1` já começou → 409
- `PATCH /api/bookings/1` com `userId` → 400
- `PATCH /api/bookings/1` com `startAt` no passado → 400 (ajuste necessário)

---

### DELETE /api/bookings/:id

| Item | Verificar |
|------|-----------|
| ID inválido → 400 | ✅ |
| Reserva inexistente → 404 | ✅ |
| Reserva já começou → 409 | ✅ |
| Exclusão física, 204 sem body | ✅ |

**Testar:**
- `DELETE /api/bookings/1` (futura) → 204
- `DELETE /api/bookings/999` → 404
- `DELETE /api/bookings/1` (já começou) → 409

---

## 🛠️ Ordem sugerida de execução

1. **Novo `startAt` futuro no PATCH** — `src/infrastructure/services/booking.service.ts` (método `update`, após linha 151)
2. **Testes** — todos os cenários das tabelas acima
3. **`ENTREGA.md`** — preencher com evidências
4. **ZIP da entrega** — excluir `node_modules`, `dist`, `.env`

---

## 📄 Preencher o `ENTREGA.md`

Preencha todas as seções:

1. **Integrantes:** nomes completos da equipe.
2. **Correções de modelagem:** problemas encontrados, alterações feitas, nome da nova migration.
3. **Endpoints e evidências:** para cada um dos 5 endpoints, informe situação (concluído/parcial/não implementado), requisição (método, URL, body), status e resposta de sucesso e de erro.
4. **Observações:** dificuldades, limitações e conquistas.

---

## 📦 Preparação do ZIP da entrega

Inclua:
- Código-fonte completo (`src/`)
- `package.json`
- `prisma/schema.prisma`
- Migration inicial (`20261112000100_init`)
- Nova migration de correção (se houver)
- `seed.ts` (se pertinente)
- `.env.example`, `tsconfig.json`, `docker-compose.yml`

Não inclua:
- `node_modules/`
- `dist/`
- `.env`
- Credenciais ou dados pessoais reais

---

## ⚠️ Aviso de integridade acadêmica

Este guia indica **onde** e **o quê** ajustar, mas não entrega implementação pronta. As correções de código devem ser escritas por você e sua equipe. O professor pode solicitar explicação individual, alteração pontual e demonstração do funcionamento.
