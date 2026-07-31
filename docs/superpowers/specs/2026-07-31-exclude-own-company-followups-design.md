# Design: Excluir follow-ups da própria Ferraço

**Data:** 2026-07-31  
**Status:** Aprovado

## Problema

A automação de follow-up de orçamentos abertos (`raw.ferraco_budgets` → card no CRM) também processa orçamentos cujo cliente é a própria Ferraço. Esses cards não devem ser criados no pipeline de follow-up.

## Decisão

No loop de `runBudgetAutomation`, orçamentos com CNPJ da Ferraço:

1. **Não** criam card no CRM
2. **Não** resolvem contato
3. **Marcam** `sent_dkw_at` (processados sem card)
4. **Contam** no `limit` do lote (consomem slot como qualquer outro registro elegível)
5. Incrementam `skipped` no resultado da execução

## CNPJs excluídos

Constante no código (dígitos apenas):

- `88287727000304`
- `88287727000657`
- `88287727000142`

Campo da tabela: `cpf_cnpj` (já armazenado só com dígitos; normalização remove não-dígitos por segurança).

## Componentes

### `isOwnCompanyDocument(value)`

Helper puro que:

- aceita o valor de `cpf_cnpj` (string/number/null)
- normaliza para dígitos
- retorna `true` se estiver na lista de CNPJs da Ferraço

### `runBudgetAutomation`

Ordem no loop, por orçamento:

1. Validar `dav_id` e `recordId` (falhas existentes inalteradas)
2. Se `isOwnCompanyDocument(budget.cpf_cnpj)`:
   - tentar `markBudgetAsSent(recordId, now)`
   - sucesso → `skipped += 1`, `console.warn` com `dav_id`, `continue`
   - falha → `failed += 1`, log de erro (mesmo padrão do fluxo principal), `continue`
3. Caso contrário: resolver contato / criar card / marcar sent (fluxo atual)

## Métricas

| Campo       | Significado                                      |
|-------------|--------------------------------------------------|
| `processed` | Total de orçamentos no lote (inclui Ferraço)     |
| `created`   | Cards criados no CRM                             |
| `skipped`   | Ferraço marcados sem card                        |
| `failed`    | Falhas (dav_id vazio, erro CRM/mark sent, etc.)  |

## Fora de escopo

- Alterar a SQL de elegibilidade ou a semântica do `LIMIT`
- Lista de CNPJs via variável de ambiente
- Backfill / varredura histórica fora do job normal
- Exclusão por nome fantasia / razão social

## Testes

1. Orçamento com CNPJ Ferraço → `markBudgetAsSent` chamado; `createCard` e `resolveContactId` **não** chamados; resultado com `skipped: 1`, `created: 0`
2. Orçamento de cliente normal → comportamento atual preservado
3. Helper: reconhece CNPJ com máscara e só dígitos; rejeita outros documentos
