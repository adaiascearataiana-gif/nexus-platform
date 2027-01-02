# NEXUS — modelo lógico de identidade e persistência comercial

Status: proposta técnica para revisão. Não é uma migração executada nem um esquema aprovado.

## 1. Objetivo e limites

Definir um modelo lógico mínimo para a fundação de identidade e do control plane comercial do NEXUS HUB. A proposta complementa o contrato de isolamento entre tenants e produtos.

- O NEXUS mantém identidade, organizações, vínculos, catálogo e estado comercial.
- Os dados operacionais de cada aplicação permanecem nos respectivos sistemas e ambientes.
- Gestão IBNM e MMIBNM são aplicações internas; não são clientes comerciais por presunção.
- FAST Log permanece um produto distinto.
- Não conectar bancos, provedores externos, aplicações piloto ou ambientes de produção nesta etapa.

## 2. Entidades lógicas

| Entidade | Finalidade | Campos/restrições essenciais |
|---|---|---|
| user_identity | Identidade global da pessoa | id, provider, subject, email_normalized, status, created_at; unicidade provider + subject |
| tenant | Organização/cliente | id, slug, display_name, status, created_at; slug único |
| tenant_membership | Vínculo da identidade à organização | tenant_id, user_id, role, status, created_at; unicidade tenant_id + user_id |
| product | Produto do catálogo | id, code, name, status; code único |
| tenant_product | Habilitação comercial do produto na organização | tenant_id, product_id, status; unicidade tenant_id + product_id |
| plan | Definição versionada de oferta | product_id, code, version, status, entitlements_schema; unicidade product_id + code + version |
| subscription | Ciclo comercial por tenant e produto | tenant_product_id, plan_id, status, starts_at, ends_at, trial_ends_at |
| license | Concessão de uso derivada/associada ao vínculo comercial | tenant_product_id, subscription_id, status, valid_from, valid_until |
| contract | Registro de condições comerciais acordadas | tenant_id, product_id, status, effective dates, immutable version reference |
| usage_event | Medição de consumo | tenant_id, product_id, metric_code, quantity, occurred_at, idempotency_key |
| audit_event | Trilha de ação administrativa/comercial | actor_user_id, tenant_id, action, target_type, target_id, occurred_at, correlation_id |

Os nomes são conceituais; nomes físicos, tipos, chaves e normalização dependem da tecnologia de persistência escolhida.

## 3. Relações e invariantes

1. Uma identidade pode pertencer a vários tenants; o papel pertence ao vínculo, não ao usuário global.
2. Um tenant pode habilitar vários produtos; cada habilitação é explícita.
3. Plano pertence a um produto e é imutável após publicação; mudanças geram nova versão.
4. Assinatura e licença pertencem ao par tenant–produto; não existe licença global implícita.
5. Contrato referencia a versão/condições aplicáveis e preserva histórico.
6. Eventos de uso são append-only, com chave de idempotência definida por tenant, produto e origem.
7. Chaves estrangeiras compostas ou validações equivalentes impedem relações entre tenants diferentes.
8. A identidade do ator e o tenant efetivo são derivados no servidor; valores enviados pelo navegador nunca são autoridade.
9. Revogação de membership e suspensão de tenant/tenant_product devem bloquear novas operações conforme política central.
10. Acesso de suporte global é uma capacidade separada, com justificativa e auditoria.


## 3.1 Constraints for isolated persistence (proposal)

The logical model should translate to database constraints before any application writes are enabled:

- `tenant_membership`: unique key `(tenant_id, user_id)`; lookup index `(user_id, status, tenant_id)`.
- `tenant_product`: unique key `(tenant_id, product_id)`.
- Tenant-owned commercial rows carry non-null `tenant_id` and `product_id` where applicable.
- `subscription`, `license` and `contract` must reference the same tenant/product pair as `tenant_product`; prefer composite foreign keys over application-only checks.
- `usage_event`: unique idempotency constraint `(tenant_id, product_id, source, idempotency_key)`; retries must not add usage twice.
- Membership status is checked on every protected request. A revoked/suspended membership denies new context even if the client still holds an old tenant selection.
- Tenant RLS policies derive the actor from the verified database session and compare against the membership row. A client-supplied tenant header or ID is only a selector, never proof of membership.
- Audit and usage records are append-only for normal application roles; corrections use compensating records rather than editing history.

These are logical persistence constraints for review. They are not SQL, migrations, policies, or proof that the current database enforces them.

## 4. Contexto de autorização

Fluxo proposto:

1. Validar a sessão no servidor.
2. Resolver user_identity pelo identificador imutável do provedor.
3. Confirmar tenant_membership ativa para o tenant solicitado.
4. Confirmar tenant ativo.
5. Confirmar tenant_product ativo quando a operação for de produto.
6. Resolver papel/permissão do membership.
7. Executar consulta ou mutação com tenant_id obtido do contexto validado.
8. Registrar audit_event para ações administrativas e comerciais sensíveis.

Falha em qualquer etapa resulta em negação por padrão. A UI pode enviar o tenant selecionado como intenção de contexto, mas o servidor precisa revalidar membership e estado.

## 5. Estados mínimos propostos

- tenant: pending, active, suspended, closed.
- tenant_membership: invited, active, suspended, revoked.
- tenant_product: pending, active, suspended, terminated.
- plan: draft, published, retired.
- subscription: trialing, active, past_due, suspended, canceled, expired.
- license: pending, active, suspended, revoked, expired.
- contract: draft, pending_signature, active, expired, terminated.

As transições permitidas devem ser especificadas como máquina de estados e testadas; não aceitar mudança arbitrária de status por payload.

## 6. Separação de dados e integração

O control plane não deve armazenar rotas, despesas, membros de igreja, repertório musical, áudio ou outros dados operacionais dos produtos. Aplicações integradas recebem apenas a informação mínima necessária para validar acesso/entitlement, por API autenticada e escopo explícito.

Credenciais de integração são por ambiente e por produto. Nenhum segredo de cliente deve ser compartilhado entre tenants ou embutido no frontend.

## 7. Testes de aceitação para a futura implementação

- Identidade válida sem membership não acessa tenant.
- Membership ativa em A não autoriza tenant B.
- Usuário membro de A e B não cruza dados ao alternar o contexto.
- Tenant suspenso bloqueia operações.
- tenant_product ausente ou suspenso bloqueia entitlements do produto.
- Plano de outro produto não pode ser associado à assinatura.
- Referências subscription/license/contract com tenant ou product divergente são rejeitadas.
- Evento de uso repetido com a mesma idempotency_key não duplica medição.
- Papel de tenant não concede suporte global.
- Consultas por ID, exportações, jobs e webhooks aplicam as mesmas regras de escopo.

## 8. Decisões pendentes antes de migrações

- Provedor de identidade e modelo de sessão.
- Banco e estratégia de migrações.
- Papéis e permissões detalhados por tenant.
- Regras de convite, recuperação e revogação de sessão.
- Política de retenção/auditoria e privacidade.
- Regras comerciais finais de trial, renovação, suspensão, cancelamento e prorrata.
- Contrato de API de entitlement entre HUB e aplicações.


### 8.1 Alinhamento de nomenclatura: tenant × organization

- O modelo lógico do NEXUS adota **tenant** como conceito canônico do control plane e usa tenant_id nas relações propostas.
- Os contratos executáveis atuais ainda usam organizationId/organization_id nos módulos puros de autorização e licenciamento.
- Até a escolha e aprovação do esquema físico, essa diferença é explícita: organizationId é o nome de compatibilidade do código atual; não deve ser misturado silenciosamente com tenant_id em consultas, eventos ou chaves.
- A futura camada de repositório/adaptação deverá converter o identificador canônico de tenant para o formato interno legado, sempre a partir do contexto validado no servidor. O cliente não poderá escolher ou sobrescrever essa associação.
- Antes da primeira migration, a suíte deverá provar a mesma regra de isolamento nos dois vocabulários e rejeitar relações tenant/organization divergentes. Nenhuma renomeação ampla ou alteração de dados faz parte desta etapa.


### 8.2 Restrições físicas candidatas para homologação descartável

A proposta abaixo é um contrato de integridade para orientar uma futura migration PostgreSQL; não é SQL executável nem decisão de produção.

- Identidade: UNIQUE(provider, subject); email normalizado é atributo de busca/contato, não chave primária de identidade.
- Tenant: UNIQUE(slug); estados inválidos e transições devem ser recusados pela camada de domínio.
- Membership: UNIQUE(tenant_id, user_id); índices de leitura por (user_id, status) e (tenant_id, status).
- Produto habilitado: UNIQUE(tenant_id, product_id); referências compostas devem impedir que assinatura, licença e contrato apontem para produtos de outro tenant.
- Plano: UNIQUE(product_id, code, version); publicação deve tornar a versão imutável, e nova oferta deve gerar nova versão.
- Assinatura: chave estrangeira para tenant_product e plano; a relação deve comprovar que ambos pertencem ao mesmo product_id.
- Licença: chave estrangeira composta para assinatura e tenant_product; impedir que subscription_id de um tenant/produto seja reutilizado em outro.
- Contrato: preservar snapshot/versão comercial aceita; alterações posteriores do catálogo não reescrevem o contrato histórico.
- Uso: UNIQUE(tenant_id, product_id, metric_code, source, idempotency_key); índice por (tenant_id, product_id, metric_code, occurred_at). Eventos não devem ser atualizados para corrigir duplicatas: correções são novos eventos compensatórios auditáveis.
- Auditoria: índice por (tenant_id, occurred_at) e (actor_user_id, occurred_at); trilha append-only, com retenção definida antes de produção.

**Critérios obrigatórios para PostgreSQL descartável:** tentar inserir referências cruzadas entre dois tenants; duplicar membership, tenant_product e chave de idempotência; alterar plano publicado; apagar evento de uso/auditoria; revogar membership e repetir a mesma operação. Cada tentativa proibida deve falhar na camada correta e ser coberta por teste automatizado. Só depois dessa homologação, e de decisões formais sobre provedor de identidade, sessão e RLS, será possível propor migration física.

O modelo permanece sem tabelas, migration, conexão ou escrita de banco nesta etapa.


### 8.3 Adaptador sintético de persistência para contratos de repositório

Foi adicionado em `tests/support/in-memory-control-plane-repository.mjs` um adaptador em memória, exclusivo da suíte de testes. Ele simula as operações de persistência do control plane sem conectar a PostgreSQL/Supabase.

A suíte `tests/persistence-repository-contract.test.mjs` cobre:
- unicidade de membership por tenant/usuário, habilitação tenant/produto e versão de plano;
- rejeição de assinatura que combine tenant/produto com plano de outro produto;
- rejeição de licença e contrato que referenciem assinatura de outro tenant;
- idempotência de uso no escopo tenant/produto/métrica/origem;
- registro de auditoria vinculado a tenant existente.

Esse adaptador valida contratos da camada de repositório com dados sintéticos; **não prova constraints de PostgreSQL nem substitui homologação em banco descartável**. Não foi adicionada migration executável e nenhum banco foi aberto ou alterado.

## 9. Escopo desta proposta

Somente documentação. Nenhuma tabela, migration, policy, endpoint, sessão, cobrança, segredo, conexão ou alteração de ambiente foi criada. Próxima etapa segura: transformar invariantes aprovadas em esquema e testes isolados, usando banco descartável e dados sintéticos.
