# V10.0.4 — Cover Authorization Fix

- Aguarda até cinco segundos por sincronização transitória, sem mudar a revisão autorizada; identifica falhas locais e retornos conhecidos da RPC. Não repete automaticamente a operação de publicação. Nenhuma alteração nas permissões SQL ou Storage. Diagnóstico 033 opcional, somente leitura. Homologação real pendente.

# V10.0.3 — Shared Custom Covers

- Explicit cover consent and bounded derivative; privacy by default; automatic refresh after owner sync; old cover invalidation and revocation.
- Pending: SQL audit, isolation and real profile testing; final security review and closed beta.

# V10.0.2 — Public Binder Cards

- Vitrine de fichários fechados, resumo e valores condicionados à autorização. Miniatura de catálogo, sem publicar capas privadas. Homologação pendente.
- Próximas etapas: homologação integral V10, revisão de segurança e beta fechado.

---

# V10.0.1 — Correção do compartilhamento

- Normalização de URLs Scryfall; distinção de visibilidade explícita; diagnóstico de imagens. Homologação real pendente.
- V10.1 segurança e V10.2 beta permanecem planejadas.

---

# V10.0 — atualização do roadmap

- V9.1.4: ponto estável homologado pelo proprietário.
- V10.0: implementação candidata — perfis opcionais, compartilhamento não listado/listado, projeção restrita, preços opcionais, links revogáveis, visualizador HTML responsivo, controle central desligado inicialmente. Homologação SQL e produção pendentes.
- V10.1: revisão final de segurança — dependências, credenciais, limites de APIs/Storage, cadastro automatizado, autenticação/PKCE, monitoramento e proteção de leitura pública.
- V10.2: beta fechado para até 10 amigos; convites para e-mail e Google, política de privacidade e termos completos, documentação/backup.
- MYP Cards API nacional: depende de autorização externa; widget preservado. Sem rede social, marketplace ou abertura ampla nesta etapa.

---

# Roadmap — Cardfolio

## Visão de produto

Uma experiência de colecionismo mais física e afetiva do que uma planilha: fichários 3D com páginas interativas, imagens oficiais onde possível e metadados para catalogar cada exemplar.

## MVP incluído neste repositório

- [x] Fichários múltiplos no painel direito.
- [x] Virada de páginas com transição 3D.
- [x] 9 bolsos por página e adição ilimitada de pares de páginas (até limite de backup de 3.600 posições por fichário).
- [x] Prévia da carta no hover e ficha técnica no clique.
- [x] 6 cores de capa.
- [x] Cadastro por impressão no catálogo de Magic (Scryfall).
- [x] Cadastro manual de qualquer TCG com imagem HTTPS.
- [x] Editar, remover e reposicionar cartas.
- [x] Persistência local e importação/exportação JSON.
- [x] Responsividade básica.

## Evolução recomendada

### Próxima iteração

- [ ] Página de biblioteca geral com todas as cartas e filtros.
- [ ] Histórico e atualização sob demanda de preços, diferenciando estimativa e valor pago.
- [ ] Campo de observações e tags por exemplar.
- [ ] Upload de imagens próprias com armazenamento seguro.
- [ ] Mover cartas entre fichários com menu ou drag-and-drop.

### Versão com contas

- [ ] Autenticação.
- [ ] Modelo de usuários / binders / páginas / posições / exemplares.
- [ ] Banco de dados relacional e regras de acesso por usuário.
- [ ] Sincronização e backup entre dispositivos.
- [ ] Coleções públicas opcionais com links de compartilhamento.

### Integrações

- [ ] Catálogos e imagens de Pokémon TCG.
- [ ] Catálogo de Yu-Gi-Oh!.
- [ ] Outros TCGs, respeitando as respectivas políticas de API e direitos autorais.
- [ ] Leitura de código, coleção e número por câmera.

## Decisões de arquitetura

Nesta primeira versão optou-se por JavaScript, CSS e HTML sem frameworks ou bibliotecas para que o projeto seja facilmente executável, auditável e publicável como site estático. A integração do Scryfall ocorre diretamente do navegador, com busca por digitação e debounce para minimizar o tráfego.

Ao adicionar autenticação e sincronização, migrar a persistência para uma API/banco com validação e autenticação, mantendo exportação JSON como mecanismo de portabilidade.

- V7.0: filtros de resultados e integração APITCG implementados; ativação e homologação pendentes. Weiss Schwarz manual até fonte adequada.

- V7.1: imagens personalizadas implementadas; homologação visual pendente.

- V7.1: homologada.
- V7.2: gestão da coleção implementada; homologação visual pendente.

- V7.2 homologada (21/21).
- V8.1 experimental: consulta individual Magic, atribuição MYP Cards, vínculo confirmado e widget opcional. Homologação real pendente.
- V8.2 multi-TCG; V8.3 atualização em lote e controle global de limites; V8.4 histórico.


- V8.1.3 Market Experience: widget automático nas fichas vinculadas, edição por ID ou URL oficial Magic, acesso ao marketplace e distinção entre cotação visual e valor calculado. API backend ainda pendente de autorização; homologação no navegador pendente.


### V8.1.3.1 — Collection Tools
Custo de aquisição opcional em BRL, diferença estimada para cartas comparáveis, filtros por TCG, raridade, conservação, acabamento e faixa de preço, duplicatas por impressão/idioma/acabamento e CSV dos resultados reais (UTF-8, separador ponto e vírgula). Widget MYP Cards preservado; API automática ainda pendente.


### V8.1.3.2 — Compatibilidade com cartas demonstrativas
Cartas de demonstração com preço manual ou custo de aquisição informado passam a ser registros da coleção, inclusive ao carregar backups antigos. Exemplos sem valores continuam excluídos das estatísticas. A edição e o número originais são preservados.


### V8.1.3.3 — Ecosystem Integration
Link externo para o TCG Wishlist Manager no cabeçalho, em nova aba, sem sincronização de dados. O destino é configurado no atributo `href` de `#wishlistLink` em `index.html`. Navegação inversa depende da atualização do projeto Wishlist.

### V8.1.3.4 — Mobile Experience
Vista 3D fixa em telas de até 720px ou ponteiro primário coarse; rolagem vertical nativa, rotação desktop preservada. Gestos verticais podem cancelar arraste de cartas no celular; setas e toque continuam disponíveis. Homologação em dispositivo pendente.

### V8.1.3.5 — Responsive Binder
Mobile: largura fluida, câmera enquadrada e setas abaixo do fichário. Desktop preservado. Homologação visual pendente.

### V9.0.1 — Database Foundation
V8.1.3.5 homologada (21/21); navegação inversa Wishlist confirmada pelo usuário. Fundação Supabase: tabela privada de snapshots JSON, RLS, revisão e diagnóstico Auth. Instalação e testes reais pendentes. Login, migração, sincronização e Storage ainda não implementados.

- V9.0.2: optional email/password account interface, confirmation, recovery and session persistence; pending production acceptance. No cloud collection migration yet.

### V9.0.3 — Account Isolation & Cloud Migration
Implementation candidate: separate guest and account collections, optional migration, serialized cloud saves and optimistic revision checks. Pending real browser/Supabase validation, including two accounts and RLS. Social login deferred.


### V9.0.4 — Cross-Device Sync & Cloud Experience
Indicador responsivo, sincronização manual e consulta remota a cada 15 segundos enquanto a página está visível, tentativa após reconexão, proteção por revisão. Atualizações remotas são adiadas durante formulários e gestos. Sem Realtime WebSocket; homologação real pendente.


### V9.0.4.1 — Realtime Sync
- Notificações UPDATE do Supabase filtradas por usuário, com leitura autorizada e contingência de 15 segundos.
- Ficha aberta acompanha a carta pelo ID; edição e gestos continuam protegidos.
- Habilitar public.cardfolio_libraries na publicação supabase_realtime; manter RLS.
- Homologação em dispositivos reais pendente.

### V9.0.4.2 — Smart Sync
- Mesclagem conservadora de alterações compatíveis: aguardando homologação.
- Resolução interativa de conflitos e otimização da ficha mobile: pendentes.

### V9.0.5 — Cloud Image Storage
- V9.0.4.2 homologada pelo usuário (25/25); bucket privado e três políticas configurados e conferidos pelo usuário.
- Integração candidata: migração explícita ou em salvamento, referências imutáveis com verificação por SHA-256, deduplicação, fallback inline, backup portátil e Smart Merge em dados hidratados. Reaproveita compressão JPEG existente. Otimização pontual da ficha durante movimentação remota.
- Pendente: homologação real em dois dispositivos e duas contas; desempenho mobile; auditoria RLS efetiva. Limpeza automática de objetos antigos adiada para projeto seguro de retenção/GC; cache offline persistente não implementado. Não usar versão antiga após migração.
- Próximas: V9.0.6 Security & Privacy, V9.0.7 Google Social Login, V9.0.8 Account Experience (inclui resolução interativa de conflitos), V10 Public Collection & Sharing.

### V9.0.5.1 — Storage Lifecycle & Optimization
- Upload real e substituição de imagem confirmados na V9.0.5; demais itens do checklist anterior não registrados formalmente.
- Candidata: painel Meu armazenamento, limpeza manual de órfãos e automática após retenção de 24 horas (app ativo), proteção no banco de referências atuais e aposentadoria de nomes imutáveis, reenvio seguro de bytes por dispositivos desatualizados.
- Requer migração `supabase/002_storage_lifecycle.sql` antes do deploy. 14 scripts Node aprovados; SQL, RLS e Storage real aguardam homologação. Cache offline persistente, auditoria adversarial e resolução de conflitos por campo permanecem pendentes.


- V9.0.5.1: homologação interrompida por falha crítica de salvamento e leitura.
- V9.0.5.2: recuperação emergencial; limpeza suspensa até nova validação real.

### V9.0.5.3 — Safe Storage Lifecycle
- Base V9.0.5.2; recuperação e exclusão de cartas observadas pelo usuário, checklist integral ainda não confirmado explicitamente.
- Candidata: prévia somente leitura, limpeza manual em lotes de 25 arquivos com proteção de arquivos criados há menos de 10 minutos, revisão validada e rechecagem de referências. Sem exclusão automática e sem gatilho de disponibilidade de imagens.
- Publicação com controle de revisão e aposentadoria serializadas; fallback inline e gravação CAS se RPC indisponível. Não há garantia de recuperação de imagem sem bytes locais, nem de compatibilidade concorrente com abas antigas.
- Requer `supabase/004_safe_storage_lifecycle.sql` após 003. `supabase/disable_safe_cleanup.sql` é contingência opcional, não migração normal. 16 scripts Node aprovados; SQL e Storage/RLS reais ainda pendentes.
- Antes da V9.0.6, homologar recuperação, prévia, limpeza manual e concorrência em conta secundária. Limpeza automática só após validação real.

### V9.0.5.4 — Automatic Storage Lifecycle
- V9.0.5.3: limpeza manual validada no banco (carta e capa órfãs removidas, capa da outra conta preservada), sem declaração de homologação integral de RLS ou concorrência.
- Candidata: ativação explícita por conta/navegador, ciclo de manutenção a cada 60 segundos com site visível, online e sem pendências, limite de 25 objetos e idade mínima de upload de 10 minutos. Contagem regressiva e atualização periódica do painel. Reutiliza autorização 004; sem novo gatilho de salvamento. Em remoção incerta, desativa automática. Sem cron de servidor.
- Requer 005 (somente extensão da prévia), 17 scripts Node aprovados. Testar primeiro em conta secundária, incluindo reabertura em ambos os dispositivos após limpeza, edição durante ciclo, originais e compartilhadas, backup, desligamento da opção e falhas. SQL, navegador, Storage e RLS reais pendentes. Não apagar arquivos pelo painel administrativo. Contingência: `disable_safe_cleanup.sql`.
- Próximas: V9.0.6 Security & Privacy (auditoria RLS e corrida entre dispositivos), V9.0.7 Social Login, V9.0.8 Account Experience, V10.0 Public Collection & Sharing.

### V9.0.6 — Security & Privacy

- [x] Revisão estática da V9.0.5.4 e reforço das fronteiras RLS/Storage.
- [x] RPC de salvamento vinculado à identidade original; bloqueio de fallback em falha de autorização; preservação de rascunho na troca de conta.
- [x] CSP e cabeçalhos, isolamento sandbox do widget externo, validação de uploads e redirecionamentos nas APIs.
- [x] Aviso técnico de privacidade e scripts de auditoria e isolamento para execução no Supabase.
- [x] Suíte JavaScript de segurança simulada; regressões locais.
- [ ] Execução 006/007/008 no Supabase real; validação de roles e teste HTTP/Realtime/Storage ponta a ponta.
- [ ] Teste Chromium real do widget, recuperação de senha, cabeçalhos e regressões no deployment.
- [ ] Auditoria de vulnerabilidades das dependências CDN, rate limiting distribuído, revisão de sessão/rascunhos e política jurídica completa (inclui contato e exclusão de conta).
- [ ] Homologação V9.0.6 antes do Google OAuth V9.0.7.

### V9.0.6.1 — MYP Cards Compatibility Fix
- Auditoria Supabase 15/15 e teste de isolamento PASS informados; recuperação de senha validada. Limpeza automática removeu o arquivo de teste; limpeza manual não repetida nesta rodada.
- Widget externo em origem própria, CSP restrita, nenhum acesso à sessão do Cardfolio.
- [ ] Publicar e verificar projeto independente.
- [ ] Homologar widget real desktop/mobile e regressão antes de V9.0.7.

### V9.0.6.2 — MYP Cards Layout & Links
- V9.0.6.1: cotação, recarregar, desktop/mobile e regressões aprovados pelo usuário; botão do widget e layout requerem ajuste.
- [x] Centralização, ajuste de altura e abertura de novas abas mantendo origem externa e bloqueio de navegação superior.
- [ ] Homologação no navegador real; limpeza manual da V9.0.6 não repetida nesta rodada.

### V9.0.7 — Social Login (Google)
- V9.0.6.2: 10/10 testes de homologação aprovados pelo usuário; novo ponto de recuperação. Supabase 15/15 e isolamento PASS; limpeza manual V9.0.6 não repetida.
- [x] Botão Google e fluxo OAuth via Supabase, limitado à origem de produção; preservação do UUID e do login anterior por design; aviso técnico atualizado.
- [ ] Configuração Google Cloud/Supabase e homologação OAuth real, inclusive mesmo UUID com e-mail confirmado, nova conta, cancelamento, login anterior, recuperação e mobile.
- [ ] Revisão PKCE e sessões, auditoria de dependências, política completa e publicação/verificação Google antes de abertura pública.
- [ ] V9.0.8 Account Experience; V10.0 Public Collection & Sharing.

### V9.0.7.1 — Google Button Layout
- [x] Login Google em duas contas existentes confirmado pelo usuário; auditoria mostra os UUIDs originais, identidades e bibliotecas presentes. Terceira conta sem Google não é falha.
- [x] Corrigir conflito de dimensões SVG no botão Google e invalidar cache do CSS.
- [ ] Homologar layout desktop/mobile, novos usuários Google, cancelamento, login por senha, recuperação e regressões.
- [ ] V9.0.8 Account Experience; V10.0 Public Collection & Sharing.

### V9.0.8 — Account Experience
- V9.0.7.1: 23/23 user acceptance tests approved; new recovery baseline.
- [x] Private profile table and owner-bound RLS migration; audit and rolled-back isolation test prepared.
- [x] Account center with display name, initials, optional Google photo, compressed private custom avatar, linked methods, password recovery link, collection metrics, storage and backup shortcuts.
- [ ] Execute migrations and audit in Supabase, validate two-account isolation, deploy and homologate on desktop/mobile.
- [ ] Account deletion with identity confirmation and safe storage/data removal, email changes, identity management and additional preferences; separate review before public profiles.
- [ ] V10.0 Public Collection & Sharing: explicit opt-in privacy, public schema and sharing controls.

### V9.0.8.1 — Profile & Mobile Modal Fix
- V9.0.8: 34/36 checks marked approved by user; explicit photo removal unclear, MYP Cards regression unmarked, mobile background scroll reported. SQL creation/audit/isolation marked approved.
- [x] Add explicit photo removal action (initials after profile save), preserve previous valid draft on failed upload.
- [x] Lock background scroll for all native dialogs; keep internal scroll, restore original page position, support stacked dialogs.
- [x] 21 JS suites and browser fixtures (profile/Google layout and modal gesture regressions) passed locally.
- [ ] Homologate photo removal, modal behavior on real devices, and MYP Cards regression.
- [ ] V9.0.8.2 or next dedicated Account Management & Data Control phase: safe account deletion and identity confirmation; scope/version to be confirmed separately. V10.0 public sharing after privacy review.


### V9.0.8.2 — Account Management & Data Control
- V9.0.8.1: 19/19 testes aprovados pelo usuário.
- [x] Exportação pessoal separada do backup.
- [x] Fluxo de exclusão com OTP de e-mail, confirmação, fila privada, bloqueio de escrita por usuário, cancelamento antes da fase destrutiva e retomada em lotes via API do Storage.
- [x] Feature flag desativada por padrão, allowlist de um UUID descartável; chave administrativa exclusiva do servidor; migrações de auditoria e isolamento preparadas.
- [ ] Validar 013/014/015 no Supabase real; publicar inicialmente sem ativar exclusão.
- [ ] Validar OTP (incluindo conta Google), isolamento de gravação, cancelamento, exclusão de conta descartável, falhas parciais e integração real com Supabase.
- [ ] Política completa, SMTP para abertura pública, limites de abuso, auditoria concorrência e dependências.
- [ ] V10.0 Public Collection & Sharing após homologação e revisão de privacidade.

### V9.0.8.3 — Deletion Review UX
- [x] Separar espera em modo leitura de remoção irreversível.
- [x] Fechar e reabrir Minha conta, navegar na coleção e revisar ou cancelar solicitação após 60s.
- [x] Aviso persistente de solicitação pendente; confirmação final explícita; travas de escrita existentes preservadas.
- [ ] Homologar fluxo de revisão no ambiente publicado, auditar antes/depois e excluir apenas conta descartável.
- [ ] Revisar segurança e condições de liberação geral antes de V10.0.


### V9.0.8.4 — Account Deletion Final Release
- [x] V9.0.8.3: 59/59 verificações funcionais reportadas aprovadas, auditoria 016 antes/depois confirma remoção da conta descartável por e-mail e preservação de cinco outras contas.
- [x] Modos explícitos disabled/test/all, alias enabled restrito e falha fechada.
- [x] Limites persistidos de desafio OTP, expiração de pedido não iniciado, teste de lease/isolamento preparado, aviso de privacidade atualizado.
- [x] 22 suítes JS e fixtures de navegador locais aprovadas com mocks.
- [ ] Executar 017/018/019 no Supabase real e publicar em modo restrito/desativado.
- [ ] Criar conta Google exclusiva descartável e validar OTP, expiração, cancelamento, exclusão e auditoria 020 antes/depois.
- [ ] Revisar concorrência de uploads, abuso distribuído, atendimento e privacidade antes de ativação geral explícita.
- [ ] Homologar e encerrar V9, iniciar V10.0 Public Collection & Sharing.

### V9.0.8.5 — Central Security Switch
- [x] Autorização central por conta e modo, desativada por padrão.
- [x] Bloqueio dos nomes RPC legados e restrição dos internos.
- [x] Pausa preserva cancelamento, status e lease release, sem desbloquear exclusões iniciadas.
- [x] Testes JS e Chromium simulados.
- [ ] SQL 021–023 em produção, rotação da chave exclusiva de exclusão e homologação do switch.
- [ ] Validação de upload concorrente e revisão de liberação; não confundir homologação controlada com auditoria de segurança integral.
- V10: priorizar MVP de compartilhamento privado por padrão e links revogáveis, sem exposição de IDs privados, e-mail, custos ou dados de outros fichários. Adiar recursos sociais não essenciais.

## V9.0.9 — Binder Experience (candidata à homologação)
- Busca contextual no cabeçalho, grades variáveis, uma/duas páginas, modo tela cheia, remoção segura de páginas vazias.
- Formato de coleção v2 com proteção de downgrade, compatibilidade de importação v1 e Smart Merge conservador.
- Próximo: homologação, revisão de design com o usuário, V10 (perfil público e compartilhamento), publicação ampla após aprovação.

## V9.1.0 — Design Pass
- [x] V9.0.9: usuário confirmou funcionamento das novas funcionalidades; sem checklist individual novo.
- [x] Polimento: marca Cardfólio, avatar, créditos MYP, Wishlist no rodapé, ferramentas avançadas, backup no fichário, subtotal BRL completo, paginação, cor, capa e câmbio automático.
- [ ] Homologação em produção (inclui WebGL, FX real e perfil autenticado).
- [ ] Revisão de segurança e acesso para beta fechado (até 10 convidados); sem considerar OAuth em modo teste como restrição de cadastro por e-mail.
- [ ] Design geral aprovado pelo usuário, V10 com perfil/compartilhamento opcional privado por padrão, documentação e release. API MYP nacional aguarda autorização e não bloqueia beta.

## V9.1.1 — Design Refinements
- [x] Ajustes solicitados de ordem dos botões, acento, hover, cabeçalho e rodapé.
- [ ] Conferência visual no site publicado e beta fechado após revisão de segurança.

## V9.1.2 — Page Navigation Fix
- Navegação +/- por grupo visível; entrada direta preservada.
- Homologação em produção pendente; sem alteração de infraestrutura.

## V9.1.3 — Card Detail Spacing
- [x] Mais espaço na ficha da carta, mantendo a ordem e ações existentes.
- [ ] Conferência no site publicado; integração MYP real inalterada.

## V9.1.4 — Card Detail Viewer
- [x] Arte fixa no desktop, coluna única no mobile, scrollbar temática e espaçamento preservado.
- [ ] Homologação no site publicado, incluindo dispositivos reais e MYP.


## V10.1.0 — Final Security Review (candidata ao beta)

Orçamento compartilhado das rotas de catálogo, token de escopo restrito, quota de novos objetos Storage, limite de payload e atualização pontual do SDK. Instalação e limitações: [SECURITY-BETA.md](SECURITY-BETA.md). Próximo: V10.2 — convites de beta, política de privacidade, termos e monitoramento.


## V10.1.1 — Social Password Recovery

Permite solicitar o link de recuperação para a própria conta com e-mail confirmado, inclusive contas exclusivamente Google. A identidade `email` não é prova de existência de senha. Mantém a recuperação existente, os bloqueios durante exclusão e o UUID da conta. Nenhuma migração ou nova credencial. Validar envio real, definição de senha, login por senha e Google na mesma conta e preservação da coleção antes de homologar.

## V10.2.0 — Closed Beta Release

- [x] Código da lista de convites, hook, auditoria e operação administrativa.
- [x] Páginas de termos, privacidade e ajuda (minutas) + configuração de contato.
- [ ] SQL e hook homologados no Supabase real, cadastro permitido/negado por Google e senha.
- [ ] Identidade do responsável, contato e revisão das minutas/aceite.
- [ ] Firewall, deployments antigos, revisão de credenciais, Auth e consumo.
- [ ] Beta fechado (até dez novos endereços convidados) e monitoramento.
- [ ] API MYP Cards autorizada externamente; não bloqueia beta.

- V10.2.1: prévias manuais autorizadas por carta e formulário incorporado (aguarda homologação). Google: teste real de criação autorizada e rejeitada ainda pendente.

- V10.2.2: alternativa direta ao Forms no celular e fallback sempre visível no desktop; homologação real mobile pendente.

- V10.2.3: correção pontual do relay de imagens Pokémon SBrauble para renderização 3D; homologação real pendente. Preparação do beta pausada a pedido do responsável.

- V10.2.6 — migração de domínio: patch local; homologação real pendente. Não altera schema, permissões ou configuração de feedback.

- V10.2.7 — public SBrauble Pokémon image allowlist aligned across SQL, JavaScript and CSP. Local tests; production SQL and rendering pending. LigaOnePiece directory pending exact source URL.


## V10.2.8 — One Piece External Images Fix
SQL 052 + proxy privado + lista pública JS + CSP: acrescenta somente `https://repositorio.sbrauble.com/arquivos/in/onepiece/` com caminho numérico e arquivo JPEG/PNG/WebP, preserva Pokémon. URLs canônicas sem credenciais, porta, query, fragmento ou caminho fora do diretório. Sem alterações de dados, RLS, Storage ou limites. Execute SQL 052 antes de publicar; valide Brook e regressão Pokémon em produção. Testes locais usam rede simulada.
