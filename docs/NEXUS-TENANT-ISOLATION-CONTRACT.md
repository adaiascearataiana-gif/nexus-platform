# NEXUS — contrato de isolamento de organizações e produtos

Status: especificação técnica inicial para revisão. Não representa autenticação, persistência ou isolamento já implantados.

## 1. Fronteiras do control plane

- NEXUS administra organizações (tenants), usuários, vínculos de associação, produtos contratados, planos, assinaturas, licenças, contratos, entitlements e medição de uso.
- Dados operacionais de FAST Log, Gestão IBNM, MM IBNM e futuros clientes permanecem nos respectivos produtos, bancos e serviços.
- Um tenant pode contratar mais de um produto; um produto pode atender vários tenants. A associação tenant–produto deve ser explícita.
- Os pilotos internos não se tornam clientes comerciais automaticamente. Gestão IBNM e MM IBNM continuam internos; FAST Log é produto separado.

## 2. Identidade e contexto

- A identidade autenticada identifica uma pessoa/conta; não concede, por si só, acesso a qualquer organização.
- Um usuário pode pertencer a vários tenants, com papéis diferentes em cada vínculo.
- O contexto efetivo do tenant deve ser resolvido no servidor a partir da sessão autenticada e de uma associação ativa. Um `tenantId` enviado pelo navegador é apenas uma solicitação de contexto, nunca prova de autorização.
- Ausência de sessão, vínculo inexistente/inativo, tenant suspenso ou associação produto–tenant ausente deve negar a operação por padrão.
- Papéis e permissões são escopados ao tenant; não existe herança implícita de administrador entre organizações.
- Operações de suporte global exigem capacidade separada, explícita, auditável e não atribuída a administradores comuns de tenant.

## 3. Escopo dos registros

- Todo registro persistido que pertença a uma organização deve carregar uma referência de tenant no modelo de dados do control plane.
- Leituras, alterações, exclusões e exportações devem aplicar o escopo do tenant no servidor, inclusive em consultas por ID.
- IDs opacos ou difíceis de adivinhar não substituem autorização.
- Relações entre registros devem validar que todos pertencem ao mesmo tenant e, quando aplicável, ao mesmo produto.
- Chaves únicas de negócio devem incluir o tenant quando o valor só for único dentro da organização.
- Logs, auditoria e métricas devem preservar o tenant de origem sem misturar conteúdo operacional entre clientes.

## 4. Relação comercial

- Plano é uma definição versionada do que pode ser contratado; assinatura representa o ciclo comercial de um tenant para um produto; licença representa a concessão de uso; contrato registra condições acordadas.
- Entitlements e quotas efetivos são calculados a partir de uma assinatura/licença válida e do plano aplicável, sempre dentro do par tenant–produto.
- Eventos de medição precisam identificar tenant, produto, métrica, quantidade e instante de ocorrência. Reenvios devem ter estratégia de idempotência antes de habilitar cobrança.
- Alterações de plano não devem reescrever retroativamente contratos ou eventos históricos.
- Nenhum preço, gateway, cobrança ou regra fiscal é presumido por este documento.

## 5. Matriz mínima de autorização

| Operação | Condição mínima |
|---|---|
| Consultar organização | Sessão válida e associação ativa ao tenant |
| Gerir membros | Papel administrativo no tenant-alvo |
| Consultar produto contratado | Associação ativa tenant–produto |
| Alterar assinatura/licença | Permissão comercial específica no tenant e produto |
| Consultar uso | Acesso ao tenant e produto do evento |
| Suporte global | Capacidade global separada, motivo e trilha de auditoria |

## 6. Testes obrigatórios antes de persistência/produção

1. Usuário sem sessão não acessa dados do control plane.
2. Usuário do tenant A não lê, altera, exclui nem exporta registros do tenant B, inclusive quando conhece o ID.
3. Usuário membro de A e B só opera no tenant explicitamente selecionado e autorizado.
4. Membro removido ou vínculo suspenso perde acesso imediatamente após a regra de revogação definida.
5. Administrador de tenant não consegue conceder papel global nem alterar outro tenant.
6. Produto não contratado ou suspenso não libera entitlements, quotas ou eventos de uso.
7. Referências cruzadas entre tenants/produtos são rejeitadas.
8. Consultas, contagens, paginação, relatórios e exportações respeitam o mesmo escopo.
9. Eventos repetidos não duplicam medição quando idempotência for implementada.
10. Testes negativos cobrem APIs, jobs, webhooks e tarefas administrativas, não apenas a interface.

## 7. Sequência de implementação proposta

1. Aprovar o modelo de tenant, membership e tenant–product.
2. Definir provedor de identidade e estratégia de sessão; não aceitar tenant enviado pelo cliente como autoridade.
3. Modelar persistência isolada e restrições relacionais.
4. Implementar resolução server-side do contexto e autorização central.
5. Adicionar testes de isolamento entre dois tenants sintéticos.
6. Só então preparar migrações e homologação em banco descartável.
7. Revisar backup, observabilidade, auditoria e recuperação antes de qualquer produção.

## 8. Limites desta entrega

Este arquivo é uma especificação. Não cria tabelas, memberships, sessões, policies, endpoints, assinaturas, licenças ou cobrança. Não conecta provedores externos, bancos ou aplicações piloto. Qualquer implementação posterior deve ocorrer em branch e ambiente de homologação, com testes revisáveis.
