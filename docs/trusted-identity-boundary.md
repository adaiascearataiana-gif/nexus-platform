# Trusted identity and membership repository boundary

This module is the server-side composition boundary between authentication and the existing organization authorization policy.

## Contract

- `verifySession(request)` must verify the server-managed session and return a trusted principal containing `userId`; it must not decode an unverified browser token.
- `membershipRepository.findByUserAndOrganization({ userId, organizationId })` must query trusted persistence with both identifiers and return the persisted membership.
- The organization identifier is supplied by a validated route/resource context, never inferred from a request body alone.
- The module fails closed for missing dependencies, invalid principals, missing/inactive memberships, and actor/organization mismatches.
- The returned context and membership snapshot are frozen to reduce accidental mutation.

## Deliberate non-decisions

No authentication provider, SQL schema, database vendor, cookie format, or deployment environment is selected here. A concrete adapter must be added only after the identity provider and control-plane database are selected and configured. The adapter must enforce tenant predicates in the database query and must never accept a browser-provided membership object.

## Limits

This contract does not itself authenticate a user, persist memberships, implement RLS, or protect routes unless every server handler uses it before data access. It is an injectable seam with unit tests, not a production-ready identity provider.


## Composição com a política de tenant — 30/12/2026

A implementação agora chama `canAccessOrganization` de `src/server/security/tenant-scope.mjs` depois de obter a sessão verificada e consultar a membership persistida. Assim, a checagem de identidade do ator, organização e estado ativo usa a política central já testada; a fronteira também exige um papel não vazio antes de congelar o contexto.

Commit: `b45766a07b3f7b330fe50b1abf08f37f99213172`.

**Validação:** o CI anteriormente aprovado refere-se ao commit anterior `1202532160fa59760eb23223c3182046174d5b1a`. Até a consulta desta revisão, não apareceu execução de workflow nem status check para o novo commit; portanto, a alteração aguarda CI específico. O teste continua não executado localmente nesta sessão.

A camada continua sem provedor real de sessão ou repositório persistente, e não deve ser apresentada como autenticação pronta para produção.


## Testes de indisponibilidade e status de CI — 30/12/2026

Foram adicionados dois testes em `tests/trusted-organization-context.test.mjs`:

- falha de `verifySession` é propagada e não dispara consulta de membership;
- falha do repositório de membership é propagada, sem converter indisponibilidade em autorização ou negação silenciosa.

O workflow de qualidade foi habilitado também para a branch `nexus-identity-input-hardening-20261230`. No HEAD `91dab20b68f20a946f028f780104df957f3788b8`, o run `52830447772` concluiu com sucesso: Tests, Typecheck, Lint e Build.

**Integração ainda não selecionada:** o projeto não possui SDK de provedor de identidade nem banco de controle instalado no `package.json`. A fronteira permanece injetável. Não foi escolhido Supabase, Clerk, Auth.js ou outro fornecedor porque não há decisão de produto/infra que fundamente essa escolha. Próximo passo de implementação real depende da escolha do provedor e do armazenamento de memberships; até lá, a unidade é testada, mas não autentica usuários reais.
