# NEXUS — matriz observada de ciclo de vida (policies candidatas)

Status: artefato de decisão e teste; não é aprovação de regra comercial nem de autorização.

## Escopo e fonte
Matriz derivada exclusivamente de `infra/postgres/nexus-control-plane-rls.candidate.sql` e do teste PostgreSQL descartável. Nenhuma policy foi alterada. A semântica abaixo descreve o que as policies candidatas fazem hoje, não o que o produto necessariamente deve fazer.

## Matriz de visibilidade atual

| Estado alterado | tenant | tenant_product | product / plan | subscription / license / contract / usage_event / audit_event |
|---|---|---|---|---|
| tenant = suspended | visível com membership ativa | visível | visível se tenant_product=active | visíveis com membership ativa |
| tenant = closed | visível com membership ativa | não alterado pelo teste | — | não alterado pelo teste |
| product = retired | — | active | product e plan visíveis | não alterado pelo teste |
| tenant_product = suspended | — | visível | product e plan ocultos | continuam visíveis com membership ativa |
| tenant_product = terminated | — | visível | product e plan ocultos | continuam visíveis com membership ativa |

## Evidência de implementação
- A policy de tenant verifica membership e identidade ativas, sem filtrar `tenant.status`.
- A policy de tenant_product verifica membership e identidade ativas, sem filtrar `tenant_product.status`.
- As policies de product e plan exigem `tenant_product.status='active'`, mas não verificam `product.status` nem `plan.status`.
- As policies de subscription, license, contract, usage_event e audit_event verificam membership e identidade, mas não correlacionam o estado da tenant_product, da subscription, da license ou do contrato.
- O teste ampliado agora verifica explicitamente que subscription, license, contract, usage_event e audit_event continuam visíveis nos estados tenant_product suspended e terminated.

## Decisões pendentes — não aplicar sem aprovação
1. Tenant suspended/closed deve bloquear somente operações ou também leitura?
2. Produto retired deve continuar visível a tenants já associados?
3. Tenant-product suspended/terminated deve ocultar também assinatura, licença, contrato, uso e auditoria?
4. Qual estado deve prevalecer quando tenant, tenant_product, subscription e license divergirem?
5. Deve haver acesso histórico read-only após encerramento, e por quanto tempo?

## Limites
- Nenhuma policy, schema ou dado de produção foi modificado.
- Testes usam apenas fixture sintética e PostgreSQL descartável.
- Nenhuma regra foi escolhida em nome do proprietário.

## Integridade relacional — testes negativos adicionados

O workflow PostgreSQL descartável também verifica que as constraints declaradas rejeitam:
- assinatura associada a tenant-product de outro tenant;
- assinatura associada a plano de outro produto;
- licença ligada a assinatura de outro tenant-product;
- contrato ligado à assinatura de outro tenant;
- evento de uso para combinação tenant/produto não associada;
- repetição da chave de idempotência de uso;
- quantidade negativa de uso;
- assinatura com término anterior ao início;
- versão de plano não positiva.

Esses casos validam apenas FKs, unicidade e CHECKs já presentes no schema candidato. Não definem comportamento de negócio, autorização ou transições de estado. Todos os registros são sintéticos e a transação termina em ROLLBACK.

