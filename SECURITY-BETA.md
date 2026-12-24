# Cardfólio V10.1.0 — revisão de segurança para beta fechado

Base: V10.0.4 (autorização de capas corrigida). Nenhum layout, bucket público, chave administrativa ou regra de compartilhamento foi alterado.

## Instalação

1. Exporte a coleção e mantenha o backup V10.0.4. Feche outras abas. Em Supabase Storage, verifique a quantidade de objetos e o tamanho dos existentes. A configuração proposta para beta é até 1 MB por novo arquivo em `cardfolio-images` (privado, manter tipos permitidos), 75 objetos por conta e 700 no bucket. Não exclua objetos para cumprir o limite: se já houver excesso, reveja os limites antes de convidar usuários. O aplicativo comprime JPEGs e utiliza até 375000 bytes por objeto, portanto o teto de 1 MB não deveria afetar o fluxo normal. O limite de 8 MiB por JSON de coleção é sobre dados não comprimidos e inclui eventual fallback inline; a migração aborta se uma coleção existente já ultrapassar esse limite.
2. Execute integralmente `supabase/034_beta_security_limits.sql` no SQL Editor. Instala as tabelas privadas, função de reserva, política restritiva de INSERT no Storage e limite de payload. Não exclui dados. O token fica ausente até a etapa 4. O armazenamento de arquivos físicos continua através da API Storage.
3. Execute `035_beta_security_audit.sql` em lote; sete verificações devem ser true e a última saída deve ser PASS. Esta consulta usa token fictício e reverte tudo. SQL não testado em PostgreSQL local. Não publicar se falhar.
4. Execute `036_catalog_budget_token.sql` uma vez, em privado. A saída contém um token `cfb_…`. Copie diretamente para Vercel → Settings → Environment Variables → `CARDFOLIO_CATALOG_BUDGET_TOKEN`, apenas Production, Sensitive. Não compartilhe o resultado, não publique em GitHub. Somente o hash fica na tabela. Reexecutar 036 gira o token e invalida deployments que já utilizam o novo mecanismo. Não reutilizar `SUPABASE_ACCOUNT_ADMIN_KEY`. Mantenha todas as outras variáveis.
5. Publique os arquivos incrementais em suas pastas originais. O Vercel fará deployment com o token novo. Não faça rollback sem considerar o limite no banco. Ctrl+F5.
6. Teste login Google e senha, confirmação de e-mail, recuperação de senha, logout, visitante; buscas APITCG, Yu-Gi-Oh/Digimon e imagens; upload/backup/sync, compartilhamento e exclusão (somente disponibilidade em contas reais).

## Orçamento global por rota

| Rota | por minuto | por dia UTC |
|---|---:|---:|
| catalog-search | 30 | 300 |
| legacy-search | 30 | 500 |
| card-image | 180 | 3000 |
| mypcards | 8 | 80 |

Janelas fixas, compartilhadas por todos os usuários e instâncias. Um request autorizado reserva uma unidade mesmo que o fornecedor falhe; uma chamada legacy pode consultar mais de um fornecedor; caches podem reduzir chamadas. O MYP conserva o limite local e o cache. O token autoriza somente consumo do orçamento, não acesso a dados privados. A RPC é executável por anon mas rejeita tokens ausentes/inválidos. Sem token ou banco indisponível: falha fechada (503); com orçamento esgotado: 429. Os catálogos consultados diretamente pelo navegador e a página pública não passam por esse contador. Não é proteção DDoS; um atacante ainda pode tentar esgotar o orçamento ou gerar chamadas ao Supabase. O plano de beta deve manter limites Auth, WAF e monitoramento.

## Firewall e deployments antigos

Vercel → Firewall: revisar regras existentes antes de criar uma regra de rate limit por IP para caminhos começando por `/api/` (sugestão inicial 120 requisições/60 segundos, se disponível no plano, ajustar conforme uso legítimo), evitando substituir regras de proteção existentes. A WAF tem contadores regionais. Confirmar regras/custos no painel. Revisar acesso aos deployments antigos: o token só protege versões V10.1 ou posteriores; versões anteriores não o verificam. Antes do beta, restringir deployments antigos ou revogar/rotacionar APITCG quando possível, mantendo a chave nova somente no deployment atualizado. A chave administrativa antiga de exclusão já foi rotacionada na V9.0.8.5; não alterar novamente nesta versão. Evitar tornar público qualquer backup ou arquivo com credenciais.

## Dependências, sessões e privacidade

Atualizado CDN `@supabase/supabase-js` de 2.49.4 para 2.50.0, que inclui auth-js 2.70.0 (correção conhecida GHSA-8r88-6cj9-9fh5 foi publicada em 2.69.1). Não há alegação de que a versão anterior era explorável neste aplicativo nem de que a nova versão está livre de vulnerabilidades. Não se realizou auditoria npm completa do grafo CDN. Three.js permanece em 0.170.0 para não introduzir mudança WebGL sem teste. O fluxo implicit permanece nesta rodada: PKCE é uma melhoria planejada, mas exige validar recuperação e confirmação por outro navegador/dispositivo. Não migrar inadvertidamente os tokens existentes. Referências: https://github.com/advisories/GHSA-8r88-6cj9-9fh5 ; https://newreleases.io/project/npm/%40supabase/supabase-js/release/2.50.0 ; https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting ; https://supabase.com/docs/guides/storage/schema/design .

## Antes de enviar convites

- V10.2: configurar lista autorizada via Before User Created Auth Hook (Google e senha), manter contas existentes; configurar Google OAuth test users; verificar os limites de Auth e SMTP, considerar CAPTCHA para cadastro e recuperação; política de privacidade/termos e contato; backups e canal de feedback. O hook deve ser ativado no painel Supabase, não somente criado no SQL.
- Revisar painel Security Advisor, Storage/Database/Egress/Auth e Vercel Usage; testar recuperação e compartilhamento/privacidade em produção. Verificar histórico do GitHub com scanner de segredos (não disponível neste pacote) e rotacionar qualquer credencial exposta.
- Manter compartilhamento desativado pelo controle central quando não em teste até a revisão do beta, ou deixar somente fichários de teste publicados. Não liberar cadastro geral por causa desta atualização.
- Para rollback do orçamento: definir `token_hash=NULL` no controle privado bloqueia as novas rotas protegidas, sem atingir login/backup. Não remove regras antigas; para remover a quota deliberadamente, revisar política `cardfolio_storage_quota_v10` e constraint `cardfolio_library_beta_payload` com backup, não apagar tabelas ou arquivos.

## Limitações

Os testes JavaScript simulam fornecedores e Supabase. A política de quota depende da operação real de Storage, em READ COMMITTED; validar uploads reais e concorrentes. Usuários privilegiados/admin podem contornar RLS, e arquivos existentes podem superar o novo limite por arquivo. Contadores não controlam uso total de egress, nem gastos dos provedores. O limite de quantidade não é uma garantia de bytes; configurar 1 MB por arquivo no bucket. Não houve teste adversarial de produção nem auditoria jurídica. O beta deve continuar fechado até os controles de convite estarem ativos.
