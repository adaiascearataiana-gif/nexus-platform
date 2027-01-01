# NEXUS — blueprint do catálogo comercial

Status: proposta de produto para revisão; não define preços finais nem ativa cobrança.
Data: 2027-01-01

## 1. Princípio do catálogo

O catálogo comercial é separado por produto. Uma assinatura de um produto não concede automaticamente acesso a outro produto do portfólio.

O NEXUS HUB administra organizações, aplicações, contratos, licenças, assinaturas, entitlements e medição. Os dados operacionais de cada aplicação continuam nos seus próprios repositórios, bancos e serviços.

## 2. Níveis comerciais propostos

Os nomes Bronze, Prata e Ouro são uma nomenclatura inicial, ainda sujeita a aprovação. Não representam preços nem um pacote universal de funcionalidades.

| Nível | Posicionamento proposto | Critério de desenho |
|---|---|---|
| Bronze | Entrada | Recursos essenciais, limites básicos e suporte padrão |
| Prata | Intermediário | Mais módulos, capacidade ampliada e recursos de gestão |
| Ouro | Avançado | Conjunto ampliado de recursos, capacidade maior e opções avançadas de suporte |

Cada produto deve publicar sua própria matriz de funcionalidades e limites. O que significa Bronze em um produto de rádio não precisa ser idêntico ao Bronze de um sistema de gestão de igrejas.

## 3. Entitlements e limites

Cada versão de plano declara explicitamente:

- entitlements: mapa de capacidades com valores booleanos; capacidade ausente ou não habilitada significa acesso negado.
- limits: mapa de quotas com inteiros não negativos; ausência de quota não deve ser interpretada como ilimitada.
- billingInterval: mensal, anual ou pagamento único.
- amountMinor e currency: preço em unidade monetária mínima e código de moeda.
- trialDays: duração de avaliação, quando oferecida.

Exemplos de capacidades que podem ser avaliadas por produto, sem compromisso de inclusão:

- quantidade de usuários e unidades/filiais;
- módulos administrativos habilitados;
- armazenamento e volume mensal de arquivos;
- quantidade de emissoras, canais ou aplicações;
- relatórios avançados, integrações e automações;
- retenção de histórico e níveis de suporte.

Os exemplos acima são dimensões de catálogo, não limites ou promessas comerciais aprovadas.

## 4. Separação dos objetos comerciais

- Plano: definição versionada de preço, capacidades e limites.
- Assinatura: ciclo comercial e estado de cobrança/acesso de uma organização para um produto.
- Licença: vínculo explícito entre organização, produto, assinatura e versão do plano.
- Contrato: registro dos termos comerciais aceitos, incluindo snapshot do plano e datas.
- Entitlement: capacidade efetiva concedida pelo plano e pelo estado da assinatura.
- Medição: eventos de uso atribuídos a uma organização, produto, métrica e período.

Alterar um plano publicado deve criar uma nova versão; contratos e licenças existentes mantêm a versão originalmente contratada, salvo aditivo explícito.

## 5. Isolamento do portfólio

- Cada organização pode contratar produtos diferentes, cada um com sua própria assinatura e licença.
- Não reutilizar a licença de um produto para liberar outro.
- Não misturar bancos, arquivos, credenciais, configurações ou operação entre clientes.
- Aplicações internas/piloto não se tornam comerciais automaticamente.
- Gestão IBNM e MMIBNM permanecem projetos internos da IBNM; não são produtos à venda.
- NEXUS Church e NEXUS Rádios permanecem linhas comerciais futuras distintas.
- A classificação comercial do FAST Log deve ser decidida no catálogo do produto, sem alterar a operação do piloto por inferência.

## 6. Preços e decisões pendentes

Nenhum preço foi fixado neste documento. Antes de publicar qualquer plano, precisam ser aprovados:

1. moeda e preço por produto e periodicidade;
2. quais capacidades entram em Bronze, Prata e Ouro para cada produto;
3. quotas mensuráveis e política de excedente;
4. política de trial, cancelamento, inadimplência, suspensão e reativação;
5. suporte, SLA, retenção, armazenamento e custos de integrações;
6. impostos, emissão fiscal, cobrança e meios de pagamento.

Não publicar nem vender planos com valores ou capacidades inferidos a partir dos nomes dos níveis.

## 7. Implementação e segurança

O catálogo deve usar o validador de plano versionado em src/server/commercial/plan-catalog.mjs. A aplicação de acesso deve continuar fail-closed: plano inválido, assinatura inativa, licença incompatível ou quota não configurada não concede capacidade.

Este documento não cria planos em banco, não cadastra clientes, não inicia trials, não ativa cobranças e não altera ambientes.
