# V10.0.4 — Cover Authorization Fix

- Aguarda até cinco segundos por sincronização transitória, sem mudar a revisão autorizada; identifica falhas locais e retornos conhecidos da RPC. Não repete automaticamente a operação de publicação. Nenhuma alteração nas permissões SQL ou Storage. Diagnóstico 033 opcional, somente leitura. Homologação real pendente.

# V10.0.3 — Shared Custom Covers

- Run `supabase/031_shared_custom_covers.sql` then `032_shared_covers_isolation_test.sql` with sharing disabled; the second rolls back all changes. Do not deploy if either fails.
- In the public binder sharing modal, save visibility as public, then explicitly authorize the cover. This includes future covers; every binder starts without consent.
- A local canvas produces a small JPEG (≤32,000 base64 characters), stored in a separate private SQL table. Only the current derivative is returned in the authorized public profile RPC. No private Storage URLs, new bucket or admin key. An original change invalidates the derivative at commit. The owner app refreshes it after successful sync; failures fall back to catalog art/colored binder, retry on subsequent sync. No background server task. Revocation, unlisting, binder/account deletion cascade; prior copies remain outside our control.
- Public card art and price controls are unchanged. Older clients cannot create cover consent; unlisting through them also removes it.
- On emergency, disable `cardfolio_sharing_control` and reload the profile. Back up before migrations. SQL real execution required.

# V10.0.2 — Public Binder Cards

Execute `supabase/030_public_binder_cards.sql` integralmente (PASS esperado) antes de publicar. Perfil público com fichários fechados, cor da capa, primeira imagem de catálogo autorizada como miniatura, contagem de cartas reais e páginas, formato e subtotal opcional. Capas/avatares personalizados permanecem privados. Valores BRL e USD separados; cartas sem preço explicitadas. A leitura do perfil usa a mesma projeção de cartas da leitura individual; fichários não listados continuam fora do perfil. Nenhum novo grant de tabela, token, variável ou chave. Teste SQL real pendente; testes JS e navegador usam RPC simulada.

---

# V10.0.1 — Sharing Image Fix

Execute `supabase/028_sharing_catalog_images.sql` integralmente (PASS esperado); ela mantém as permissões e apenas normaliza o sufixo numérico de URLs Scryfall. `029_sharing_image_diagnostic.sql` é diagnóstico opcional, somente leitura, sem tokens. Publique os arquivos alterados, atualize o link e selecione explicitamente “Exibir no perfil público” para listar o fichário; links não listados continuam ocultos. Fotos privadas e URLs com credenciais continuam bloqueadas. O SQL precisa ser validado no Supabase real.

---

# V10.0 — Public Collection & Sharing (candidata à homologação)

Base V9.1.4. Compartilhamento opcional, privado por padrão, com visualizador HTML independente e somente leitura. O design e fichário 3D privados continuam intactos. **Não é liberação pública do cadastro.**

## Implantação segura

1. Exportar backups e fechar abas que editam as coleções. Executar `supabase/025_public_sharing.sql` (migração transacional). Ela não publica dados e instala um controle global inicialmente desligado.
2. Executar `026_public_sharing_audit.sql`: 12 verificações `true` esperadas, antes de qualquer publicação. Executar `027_public_sharing_isolation_test.sql` em um único lote: `PASS` esperado. O teste usa duas contas confirmadas existentes e substitui temporariamente suas bibliotecas por fixtures dentro de uma transação revertida. Não executa exclusão real de usuários/arquivos nem chamadas externas. Se houver erro, parar e executar `ROLLBACK;` na sessão de teste, se necessário. Evitar editar coleções durante o teste. A auditoria 026 é inicial: a verificação de tabelas vazias deixa de ser verdadeira após publicação intencional.
3. Somente depois de 025–027 aprovadas, enviar atualização ao GitHub; conferir deployment. Nenhuma variável nova, nova chave ou mudança no bucket. `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` existentes são reaproveitadas. O exportador de dados pessoais depende da nova RPC, portanto instalar a migração antes do front-end.
4. Confirmar acesso e salvamento normais; o botão de compartilhar deve informar que o recurso está desativado. Depois da aprovação, em uma etapa controlada, habilitar `UPDATE public.cardfolio_sharing_control SET enabled=true WHERE singleton;` e testar usando fichário fictício. Isso permite que qualquer conta confirmada existente opte por compartilhar; não torna fichários públicos automaticamente. Não liberar cadastro geral ainda.
5. Desativação emergencial: `UPDATE public.cardfolio_sharing_control SET enabled=false WHERE singleton;` Sem redeploy. Interrompe novas leituras/publicações, não recupera dados já vistos ou requisições em andamento. Revogações continuam possíveis por conta não congelada. Ao reativar, autorizações ainda existentes voltam a funcionar. Para revogar permanentemente, usar os controles do proprietário.

## Uso

- Ícone de compartilhar no cabeçalho do fichário ou Minha conta → Perfil público e compartilhamento. Privado / por link / listado no perfil público. Perfil usa nome público independente; não use e-mail. A ativação do perfil não publica automaticamente nenhum fichário.
- Os links usam `/compartilhar#f=<token>` e `/compartilhar#p=<token>`. Tokens aleatórios independentes dos IDs de conta; fragmento não é enviado na URL HTTP, mas o token é enviado no corpo da RPC. Não compartilhar links que se deseja manter reservados. Qualquer pessoa com link pode repassá-lo. A página evita indexação, sem garantia de que outros sites não publiquem o link.
- Publicação requer coleção sincronizada e revisão correspondente no banco. A leitura é uma projeção da versão salva atual, inclusive mudanças futuras. Importar um backup que mantenha o mesmo ID de um fichário compartilhado pode atualizar o conteúdo público; revogar antes de importar caso queira evitar isso. Remover o fichário ou duplicar seu ID invalida a autorização. Remover perfil revoga os fichários listados; os não listados permanecem. Alterar modo de visibilidade ou gerar novo link invalida o token anterior. Desativar preços retira valores da resposta de leitura, não só da interface.
- Visualização HTML pública responsiva, uma/duas páginas, formatos 1×1–4×4, busca por campos da carta, detalhe somente leitura. Sem WebGL, drag & drop, cópia/backup de terceiros, MYP embed ou funções de escrita. Imagens de catálogos em domínios aprovados (podem falhar); originais de catálogo podem substituir arte privada. Capas/avatares/fotos personalizadas não são publicados; perfil usa iniciais. Valores opcionais em BRL (manual ou MYP API autorizada quando houver dados), ou USD de referência, sem somar moedas ou converter no visualizador. Custos privados nunca entram na projeção.
- O visitante não usa sessão nem localStorage do aplicativo; usa a chave publicável via `apikey` no endpoint REST, com `POST` e `cache: no-store`. Não há uso da chave administrativa. Tabelas de compartilhamento sem grants diretos, funções auxiliares privadas. RPC proprietária deriva usuário de `auth.uid()`; bloqueia publicação quando a conta está congelada para exclusão. A leitura oculta links durante exclusão pendente (até cancelamento/expiração) e FKs removem autorizações quando Auth é excluído. Exportação pessoal inclui preferências sem tokens. Backup importável segue inalterado.
- Limitações: o cliente não controla cópias já obtidas; metadados de conexão e logs dos fornecedores são externos. A proteção distribuída contra abuso, a configuração do beta fechado, revisão de dependências/PKCE e política de privacidade definitiva pertencem à revisão seguinte. O SQL ainda não foi executado em PostgreSQL real nesta preparação; não habilitar até passar na auditoria e teste de isolamento. Testes JS e Chromium são locais, com API simulada e sem WebGL. Antes de abrir o beta, testar revogação e ausência de dados privados nas respostas reais de rede.

---

# Cardfolio V6 — Three.js

Migração experimental da V5. Preserva a chave localStorage e o formato JSON.

## Executar

Use `python -m http.server 8000` nesta pasta e abra http://localhost:8000. É necessária conexão à internet para carregar Three.js 0.170.0 via jsDelivr e consultar catálogos. Para publicar, envie os arquivos da raiz ao GitHub e importe o repositório na Vercel (framework Other, sem build). Não há chaves necessárias nesta versão.

## Controles

Arraste a capa ou área fora das cartas para girar; arraste espaço vazio para virar; Alt + arrastar carta preenchida para virar; arraste carta preenchida para reorganizar; clique para abrir; setas laterais para navegar. Centralizar restaura a orientação.

## Catálogos

Magic (Scryfall), Pokémon (TCGdex), Yu-Gi-Oh! (YGOPRODeck), Digimon (digimoncard.io), One Piece (OPTCG API), Lorcana (Lorcana API). Outros jogos: cadastro manual. APIs externas podem mudar ou bloquear CORS; integrações não verificadas ao vivo. Preços nacionais continuam manuais, sem integração Liga.

## Validação

Sintaxe JavaScript e smoke test legado passaram. Ambiente sem acesso à rede npm/CDN: Three.js e catálogos não puderam ser executados nesta sessão. A geometria e os gestos precisam de teste real em navegador. Se CDN falhar, a interface antiga permanece com navegação por setas sem animação. Exporte backup antes de migrar de domínio.

## V6.1
- Atualize todos os arquivos na raiz do repositório conectado à Vercel, inclusive `api/card-image.js` (preserve a pasta `api`). Não é necessário criar outro projeto.
- A capa externa usa uma textura compartilhada com coordenadas UV repartidas entre as capas e a lombada. Imagens são recortadas proporcionalmente.
- A folha animada usa integração incremental por coluna, alinhamento dos extremos e separação de profundidade das folhas inferiores.
- Imagens tentam URL original, alternativa de resolução/formato e, em HTTPS, relay restrito a hosts de catálogos conhecidos. O relay não aceita redirecionamentos nem arquivos acima de 5 MB. Cartas sem imagem no catálogo continuam com placeholder.
- Testes locais: sintaxe JS e smoke test de gerenciamento. WebGL e APIs externas não foram validados em navegador. Teste especialmente Luffy e as duas edições de Turtwig após publicar.

## V6.2
Corrige profundidade das folhas durante a virada: página parada permanece na posição original; folha inferior e móvel ficam acima do revestimento. Catálogo Pokémon tolera falha individual de detalhes. Imagens ausentes continuam sem substituição por outra edição. Validação WebGL pendente.

## V6.3
- Virada mantém comprimento da malha e reutiliza folhas/texturas no final.
- Arraste visual com prévia da carta e destaque do destino.
- Validação WebGL em produção pendente.

V6.5: atualização de texturas sem reconstruir o modelo durante movimentação; atualização da matriz da câmera antes do raycast; versões explícitas dos scripts. Validação WebGL pendente.

## V6.6
Corrige raycasting recursivo sobre marcadores de arraste; remove marcadores antes de identificar destino. Teste simulado: node tests/picking.js. Validação WebGL pendente.

### V6.7
Arraste entre páginas: mantenha a carta sobre uma seta por 650 ms. Soltar durante a virada cancela a movimentação.

## V7.0 — Catálogos e filtros

Configure `APITCG_API_KEY` em Vercel > Project > Settings > Environment Variables (Production), e faça redeploy. Chave gratuita em https://apitcg.com/register. Não coloque a chave no GitHub. Os novos catálogos usam `/api/catalog-search`; Weiss Schwarz permanece manual. Dragon Ball Masters e Fusion World são separados. Os filtros de coleção e número operam sobre os resultados retornados (até 100 na API nova); não são uma busca global. Idioma desconhecido não é presumido inglês. Pokémon consulta o idioma selecionado ou inglês por padrão. A chave e as chamadas reais ainda precisam ser validadas. A API tem limite gratuito de 1000 consultas/mês compartilhadas; monitore o uso antes de divulgar o site. Documentação: https://docs.apitcg.com/.

### V7.0.2
Normalização de imagens Digimon e fallback por código para arte base quando ausente. Variantes sem URL não são inferidas. Validação externa pendente.

### V7.0.3
Digimon: endpoint documentado e identificador id; imagem padrão Bandai por código. Cartas antigas sem código exigem identificação manual.

## V7.1
Upload JPG/PNG/WebP até 10 MB, compressão JPEG local, substituição por URL e restauração da imagem original. Imagens integram o backup JSON. Limite de armazenamento local permanece.

## V7.2 — Gestão da coleção
Painel Minha coleção: estatísticas por escopo, busca interna, ordenação com prévia e desfazer na sessão. Cartas de demonstração excluídas dos valores.

## V8.1 experimental — mercado brasileiro
Consulta individual de Magic via API oficial [MYP Cards](https://mypcards.com), com confirmação manual da impressão. Menor oferta em BRL, média informativa, sem filtro de acabamento, idioma ou conservação. Prioridade: manual, nacional, internacional. Sem ofertas não significa zero. Token opcional `MYPCARDS_API_TOKEN` na Vercel (header X-Api-Token). Cache de cinco minutos e limite conservador por instância, não global. Widget oficial isolado em iframe, sujeito a validação real. Dados e vínculo persistidos no backup. API e widget ainda não testados ao vivo neste ambiente.

### V8.1.1 — MYP Cards
Consulta pelo servidor com tentativa direta opcional (depende de CORS e autorização do fornecedor). Vinculação manual por ID não importa preços; preserva a referência internacional ou manual. Widget oficial permanece isolado em iframe. Resultados exibem preços por idioma/acabamento quando fornecidos, mas a cotação vinculada continua geral da impressão. Token permanece exclusivamente no servidor. Integração real e widget exigem homologação.

### V8.1.2 — widget oficial
Remove a consulta direta bloqueada por CORS e o iframe próprio. O script oficial é carregado sob demanda; a renderização e reabertura precisam de homologação real. O vínculo manual exige confirmação da impressão e não atribui preço. A API via Vercel continua pendente de autorização; dados fornecidos por [MYP Cards](https://mypcards.com).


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

## V9.0.1 — Database Foundation
Base opcional Supabase, sem login ou sincronização no frontend. Execute `supabase/001_library.sql` uma vez em um projeto novo. Configure `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` na Vercel (nunca uma chave secreta). Após redeploy, `/api/cloud-status` verifica apenas o endpoint Auth, não a tabela nem as políticas. O armazenamento local permanece intacto. A tabela guarda um snapshot JSON por usuário com RLS e revisão automática; migração, conflitos e imagens em Storage serão tratados em versões posteriores.

### V9.0.2 — Account & Authentication
Optional account dialog using Supabase Auth via pinned supabase-js CDN module. Configure Authentication URL Configuration: Site URL and allowed redirect URL `https://cardfolio-vercel.vercel.app/`. Enable email provider and email confirmation. Existing Vercel variables are reused; `/api/auth-config` returns only the public project URL and publishable key. No SQL migration or collection upload in this release. Local collections remain visible to anyone using the same browser profile, independent of account. Test email delivery, recovery, session and mobile UI in production; default Supabase email service may restrict recipients/rate. CDN failure leaves local mode available.

### V9.0.3 — Account Isolation & Cloud Migration
Authenticated collections use `cardfolio_libraries`, with explicit first-access copy or empty collection. Guest storage remains separate. Writes are serialized and revision-checked; failures retain a per-account pending draft in sessionStorage when possible. Export a JSON backup before updating and before resolving conflicts. Account transitions reload the page. No new SQL or environment variables. Verify real RLS and two-account behavior before production use. Pending drafts are not encrypted and may be accessible to someone with browser developer tools; this is not a shared-device privacy guarantee. Cross-device live updates and image storage remain future work.


### V9.0.4 — Cross-Device Sync & Cloud Experience
Indicador responsivo, sincronização manual e consulta remota a cada 15 segundos enquanto a página está visível, tentativa após reconexão, proteção por revisão. Atualizações remotas são adiadas durante formulários e gestos. Sem Realtime WebSocket; homologação real pendente.


### V9.0.4.1 — Realtime Sync
- Notificações UPDATE do Supabase filtradas por usuário, com leitura autorizada e contingência de 15 segundos.
- Ficha aberta acompanha a carta pelo ID; edição e gestos continuam protegidos.
- Habilitar public.cardfolio_libraries na publicação supabase_realtime; manter RLS.
- Homologação em dispositivos reais pendente.

### V9.0.4.2 — Smart Sync
Mesclagem de três versões por ID da carta, separando posição e campos. Alterações incompatíveis permanecem pendentes; exporte um backup antes de recarregar. Não há resolução interativa por campo nesta versão. Nenhuma alteração SQL necessária. Testes simulados em `tests/smart-merge.js`.

### V9.0.5 — Cloud Image Storage

Base: V9.0.4.2, homologada pelo usuário (25/25). Instale em todas as abas/dispositivos antes de editar uma coleção migrada. Exporte um JSON portátil pela V9.0.4.2 antes do deployment. Uma versão anterior não entende `cf-image:v1:` e pode remover imagens ao salvar; não faça downgrade com a coleção migrada sem restaurar um backup portátil.

- Bucket privado `cardfolio-images` (5 MiB, JPEG/PNG/WebP), já configurado no Supabase. Políticas SELECT/INSERT/DELETE restritas à primeira pasta igual a `auth.uid()`; não se usa UPDATE, service role, URL pública ou URL assinada.
- O novo `image-storage.js` converte apenas JPEGs incorporados gerados pela compressão já existente no app. Caminhos imutáveis `<uuid>/cards/<sha256>.jpg` e `<uuid>/covers/<sha256>.jpg`, sem upsert. Cada novo arquivo é baixado com a sessão autenticada e verificado por hash antes de o JSON receber uma referência. Imagens idênticas na mesma categoria são deduplicadas; URLs HTTPS externas permanecem como antes. Até quatro operações de imagem simultâneas, com cache em memória da sessão.
- No banco ficam referências `cf-image:v1:`. Antes de normalizar, renderizar, mesclar ou exportar, o módulo reconstitui os JPEGs originais; hashes não são URLs de acesso. Nenhuma mudança no formato de backup portátil. Backups antigos continuam importáveis; o limite de importação de 10 MiB permanece. A coleção visitante continua local.
- Migração explícita: faça backup, feche abas antigas, atualize ambos os dispositivos, entre na conta de teste e clique em **Migrar imagens** na barra de sincronização. Salvamentos normais também tentam migrar JPEGs incorporados. Não há migração ao simples login. Se um upload ou verificação falhar, o JPEG permanece incorporado na gravação, com aviso para tentar novamente. Se a gravação da coleção falhar, mantém a proteção de pendências já existente. Um download remoto indisponível impede aplicar a revisão, em vez de substituir imagens por vazio; na abertura inicial pode impedir carregar a conta até a recuperação.
- A ficha aberta atualiza somente o número do espaço quando a carta não mudou, evitando recriar imagem e widget MYP Cards em movimentação remota; ganhos mobile precisam ser medidos.
- Arquivos antigos ficam retidos mesmo após troca/exclusão da carta/capa; limpeza automática adiada por segurança de concorrência e referências. Não apagar objetos manualmente enquanto houver coleções/revisões/pendências que possam utilizá-los. Não é cache offline persistente de Storage: uma sessão já aberta conserva os JPEGs em memória; a abertura inicial continua dependendo da nuvem. Backups e rascunhos locais ainda carregam imagens e estão sujeitos a limites de memória/armazenamento do navegador.
- Atualize na raiz: index.html, app.js, auth.js, auth.css, cloud.js, image-storage.js, README.md e ROADMAP.md; adicione tests/image-storage.js. Não há mudança de API/env nem SQL adicional para o bucket previamente configurado.
- Testes locais: 13 scripts de teste Node, incluindo simulação de Storage e CAS, migração, deduplicação, integridade dos bytes, fallback, isolamento de referências, sincronização e backup hidratado. Não são testes de integração Supabase, RLS, CDN, compressão visual ou WebGL reais. Homologar em conta de teste antes da coleção principal.

### V9.0.5.1 — Storage Lifecycle & Optimization (histórico; substituída pela recuperação V9.0.5.2)

Base: V9.0.5. Upload real e substituição no fichário confirmados pelo usuário; homologação integral de V9.0.5 ainda não registrada no checklist. Exporte um backup portátil e feche as abas antigas em todos os dispositivos. Execute `supabase/002_storage_lifecycle.sql` no SQL Editor do projeto antes de publicar a atualização. A migração é transacional e não exclui arquivos. Mantenha o bucket privado e as três políticas originais; a migração adiciona políticas restritivas de INSERT/DELETE/UPDATE e proteção de referências no banco. Nenhuma chave administrativa nem variável de ambiente nova.

- Minha conta → Meu armazenamento: contagem e bytes dos JPEGs gerenciados, cartas/capas em uso e arquivos sem referências. **Atualizar** consulta o banco; **Limpar arquivos não utilizados** confirma e remove até 100 objetos por execução, inclusive órfãos de versões anteriores. Repita se houver mais. Arquivos externos não são contabilizados.
- Limpeza automática: marca órfãos na primeira verificação e aguarda 24 horas; verificações após salvamento (limitadas a uma por 30 segundos) e a cada 5 minutos enquanto a aplicação está aberta, visível e online, sem diálogos nem salvamentos pendentes. Não é cron de servidor e não ocorre com o site fechado. Limpeza manual pode dispensar a espera, após confirmação.
- Todas as referências salvas, incluindo originais, capas e imagens compartilhadas, são protegidas. RPC autenticada calcula o conjunto sem referências a partir da revisão atual, serializa publicação/aposentadoria por conta e aposenta nomes antes de remover bytes pela API Storage. O trigger impede gravar referência aposentada, inexistente ou de outra conta. Nunca remova linhas de storage.objects por SQL nem apague arquivos manualmente pelo painel administrativo. Nomes aposentados são mantidos em tabela privada; o cliente cria uma nova geração do nome (sufixo -1, -2...) se precisar reenviar os mesmos bytes. Até três novas tentativas de gravação em caso de corrida CF001, depois preserva pendência. Falha no RPC de aposentadoria mantém JPEGs inline ao salvar. Falhas de remoção serão tentadas novamente.
- Atualize na raiz: index.html, auth.js, auth.css, cloud.js, image-storage.js, storage-lifecycle.js, README.md e ROADMAP.md. Adicione tests/storage-lifecycle.js e supabase/002_storage_lifecycle.sql. Não faça downgrade sem backup portátil: versões antigas não reconhecem novas gerações dos nomes.
- Testes locais: 14 scripts Node e verificação de sintaxe JavaScript. Nova suíte usa RPC/Storage simulados para testar proteção de imagens compartilhadas/originais, retenção, limpeza, reenvio por dispositivo antigo, falhas e corrida com gravação. SQL e políticas não foram executados em PostgreSQL/Supabase real neste ambiente; validar migração e isolamento em duas contas antes de testar na principal. RLS adversarial e cache offline persistente continuam pendentes. Tombstones crescem com o uso; monitorar em versão futura. Não há tarefa automática com app fechado.


## V9.0.5.2 — Emergency Recovery
Execute `supabase/003_storage_recovery.sql` before deploying. Cleanup suspended in UI and database; no existing files deleted. Existing image references are preserved when Storage fails. Recover portable backup before reloading. Partial recovery exports with unresolved references are not portable. Storage paths are verified anew on save. Real Supabase validation pending.

## V9.0.5.3 — Safe Storage Lifecycle (candidata)

Base: recuperação V9.0.5.2. Antes de instalar: exporte um backup JSON portátil, confirme que não há imagens indisponíveis nem gravações pendentes e feche as abas antigas em todos os dispositivos. A V9.0.5.2 preserva referências indisponíveis, mas um arquivo de recuperação com essas referências não é um backup portátil. Não faça downgrade para versões sem Storage.

1. Execute somente `supabase/004_safe_storage_lifecycle.sql` no SQL Editor após a 003 já aplicada. A migração não exclui nenhum arquivo e não reinstala o gatilho `cardfolio_image_guard`. O RPC destrutivo da V9.0.5.1 continua desabilitado. Não reexecute a 002.
2. Atualize `index.html`, `auth.js`, `cloud.js`, `README.md`, `ROADMAP.md`; adicione `safe-storage.js`, `tests/safe-storage.js`, `supabase/004_safe_storage_lifecycle.sql` e o script opcional `supabase/disable_safe_cleanup.sql`. Sem alterações de variáveis de ambiente, bucket ou políticas originais de acesso por conta. Atualize ambos os dispositivos após o deployment.
3. Teste primeiro em uma conta secundária: login e salvamento normais antes de testar qualquer exclusão. Abra Minha conta → Meu armazenamento → Atualizar. O painel mostra somente JPEGs gerenciados pelo Cardfolio na pasta da conta. A consulta de prévia não modifica arquivos. A limpeza é exclusivamente manual, limitada aos 25 caminhos exibidos na prévia; objetos criados nos últimos 10 minutos são protegidos. Não há espera adicional de 10 minutos a partir da exclusão da carta: o prazo é contado da criação do arquivo. Não é necessário clicar em Migrar imagens para excluir uma carta ou um fichário. Não há exclusão automática nesta versão.
4. A autorização de limpeza verifica a revisão atual e todas as referências do documento, inclusive originais, versos, imagens compartilhadas e capas. Uma mudança de revisão invalida a confirmação. O SQL só aposenta nomes, e a exclusão física usa a API Storage. Uma política restritiva revalida referências antes de autorizar a remoção. Uma falha pode deixar um arquivo aposentado ainda armazenado; consulte novamente antes de repetir a limpeza.
5. O RPC de publicação usa o mesmo bloqueio transacional por conta da aposentadoria. Ele não consulta a disponibilidade de arquivos nem exige que existam. Se uma referência aposentada disputar o salvamento, a coleção é gravada com os dados hidratados originais, inline. Se o RPC falhar, o cliente tenta a gravação original com controle de revisão (CAS); pode haver temporariamente mais dados no JSON. Nenhuma rotina de limpeza é executada no caminho de salvamento, nem é necessário abrir o painel para salvar. Uma referência indisponível sem bytes locais permanece preservada, não recuperada magicamente. Uma publicação concorrente de um cliente antigo, acesso administrativo direto, ou referência indisponível reintroduzida por dispositivo desatualizado não tem garantia absoluta de recuperação dos bytes. Por isso, mantenha a versão atual em todos os dispositivos, não apague pelo painel Supabase e mantenha backups. O botão de limpeza fica desabilitado quando o dispositivo detecta imagens indisponíveis ou gravações pendentes.
6. Se houver problemas, não repita a limpeza. Execute `supabase/disable_safe_cleanup.sql` (somente contingência) para bloquear novas autorizações e exclusões autenticadas sem reintroduzir o gatilho de imagens ou modificar coleções. Não é uma etapa da instalação normal. Um pedido de exclusão já enviado pode concluir; o script não restaura bytes excluídos.

Validação local: 16 scripts Node, incluindo nova suíte com mocks de RPC/Storage/CAS, verificação de sintaxe JavaScript e integridade dos ZIPs. Os mocks não provam a execução real das funções SQL, nem a política Storage/RLS, concorrência real ou comportamento do navegador. Não há PostgreSQL disponível neste ambiente; tentativa de obter um banco de teste local via npm falhou por DNS. Homologação obrigatória na conta de teste antes da coleção principal. Limpeza automática, auditoria adversarial de RLS e resolução interativa de conflitos continuam pendentes.

### V9.0.5.4 — Automatic Storage Lifecycle

Base V9.0.5.3: diagnóstico SQL e limpeza manual de uma imagem de carta e uma capa sem uso confirmados pelo usuário, com capa da outra conta preservada. Antes de publicar, exporte um backup portátil (sem imagens indisponíveis), feche abas antigas e execute somente `supabase/005_automatic_storage_preview.sql` após 004. Esta migração altera apenas a consulta de prévia (adiciona `nextEligibleInSeconds`); não reinstala gatilhos, não muda permissões de DELETE/INSERT, nem apaga objetos. Não reexecute 002. Nenhuma nova variável de ambiente.

- Em Minha conta → Meu armazenamento, ative **Ativar limpeza automática neste dispositivo** após a confirmação. Desativada por padrão, preferência local por conta/navegador (sincronizada entre abas pelo evento storage). Recomenda-se ativar primeiro somente na conta de teste e em um dispositivo; o servidor já valida a revisão e as referências novamente. Web Locks, quando disponível, evita ciclos automáticos simultâneos entre abas do mesmo navegador; a autorização no banco continua necessária. Não é trava global entre dispositivos.
- Ciclo a cada 60 s (primeira verificação aproximadamente 7,5 s após inicialização do serviço, quando a conta estiver pronta), somente página visível, online, sem edição/gesto, leitura, gravação, conflito ou imagem indisponível. Abas com versão antiga e dispositivos com rascunhos ainda não enviados não são detectáveis globalmente; atualize todos e mantenha backup. O lote usa o mecanismo manual 004, até 25 arquivos com idade de upload >=10 min e sem referência na coleção confirmada. Não é uma tarefa agendada no servidor; com o site fechado nada é removido. A idade não reinicia ao excluir uma carta antiga.
- Indicadores mostram quantidade em espera, elegíveis e tempo estimado até a próxima elegibilidade, calculado no banco e exibido localmente. O painel aberto atualiza periodicamente mesmo com automática desativada. A contagem não garante a hora da exclusão: a próxima verificação depende das condições de segurança. Nenhuma migração manual de imagens é necessária para excluir cartas.
- A operação de manutenção não chama a gravação da coleção, não reinstala o gatilho de imagens e não altera a revisão da biblioteca. Falha de prévia ou revisão desatualizada adia o ciclo; remoção parcial/não confirmada desativa a automática neste navegador até reativação explícita. Desativar cancela novas solicitações; uma remoção já enviada pode terminar. Timeout de remoção de 15 s é apenas um limite de espera do cliente, não garantia de cancelamento no servidor. Verifique o Storage após resultado incerto. Limpeza manual permanece disponível.
- Contingência: desative a opção e, se necessário, execute `supabase/disable_safe_cleanup.sql` da V9.0.5.3 para suspender autorizações de limpeza no banco; não recupera bytes já removidos. Preserve o backup e não apague objetos pelo painel administrativo. A correção 003 continua vigente. Falha na nova consulta não impede o salvamento. Riscos residuais da V9.0.5.3: rascunho de outro dispositivo não conhecido pelo banco, fallback direto de gravação CAS e perda de bytes sem cópia local. Não é uma garantia absoluta contra corridas distribuídas. Auditoria adversarial/RLS real pendente.
- Arquivos raiz alterados: index.html, auth.js, auth.css, cloud.js, safe-storage.js, README.md, ROADMAP.md. Novo: automatic-storage.js, tests/automatic-storage.js, supabase/005_automatic_storage_preview.sql. 17 scripts Node aprovados, incluindo simulados de ativação, pausa, revisão concorrente, desativação antes da remoção, falha, contagem regressiva e prontidão da coleção. SQL real e navegador/Supabase reais ainda precisam de homologação.

### V9.0.6 — Security & Privacy (primeira etapa)

Base: V9.0.5.4 (limpeza automática validada pelo relato do usuário). Não altera intervalo de limpeza, retenção, Smart Merge, Realtime ou o mecanismo de recuperação de imagens.

**Instalação:** exportar backups portáteis de cada conta e fechar abas antigas. Executar `supabase/006_security_hardening.sql` no SQL Editor do Supabase; depois `007_security_audit.sql` (15 verificações de catálogo, todas devem retornar true). Se houver erro ou false, interromper a atualização e investigar. Executar `008_security_isolation_test.sql` com duas contas de teste existentes, cada uma com coleção e pelo menos uma imagem privada no Storage (o script seleciona as duas primeiras contas por UUID; se houver outras contas, adaptar a seleção para as contas de teste). O script simula roles no PostgreSQL, verifica leituras próprias e nega leituras cruzadas, acesso anônimo e RPC de gravação com proprietário divergente; não imprime UUIDs nem conteúdo das coleções. Não é um teste ponta a ponta de HTTP/Realtime. Não executar novamente as migrações antigas.

Publicar os arquivos alterados mantendo a estrutura de pastas. O commit novo `cardfolio_secure_commit` exige o UUID da sessão originalmente carregada e verifica a identidade no servidor antes de chamar o procedimento anterior. A função antiga perde a permissão de chamada direta por authenticated. Se uma aba antiga continuar aberta, ela poderá usar o fallback direto com imagem incorporada; atualizar todas as abas. Em falha de autorização 42501, o cliente novo não tenta fallback. O cliente preserva rascunhos ao detectar mudança de conta durante uma gravação; eles permanecem no sessionStorage e não são criptografados.

O SQL acrescenta políticas restritivas de propriedade e de bloqueio anônimo (sem mudar políticas permissivas de base nem recriar o gatilho de imagens). O bucket deve permanecer privado. O teste de catálogo verifica a estrutura; os testes de roles são necessários para a homologação. Não há mudança de chaves nem de variáveis de ambiente.

O `vercel.json` acrescenta CSP, bloqueio de objetos e frames externos, nosniff, política de referenciador e permissões de sensores. A CSP da página principal restringe scripts a código próprio e jsDelivr. O widget MYP Cards roda em `myp-widget.html`, em iframe sandbox allow-scripts sem allow-same-origin; não se passa token, e-mail ou coleção ao widget. A API visual pode não funcionar se o fornecedor não aceitar o contexto isolado; mantenha o link ao marketplace e não retire o sandbox como solução. Validar no navegador real antes de homologar. Os proxies com credenciais rejeitam redirecionamentos; o relay de imagens mantém lista de hosts e limita o comprimento da URL. Uploads de cartas e capas verificam MIME, 10 MB e 40 megapixels após decodificação. O limite de pixels não impede todo consumo de memória antes da decodificação.

`privacidade.html` é aviso técnico preliminar, não política jurídica final. O responsável ainda deve fornecer identificação, contato, bases legais, retenção e procedimentos de exclusão de conta. Sessões continuam no navegador e dependências CDN continuam confiáveis pelo código; auditoria de CVEs e migração de sessão a cookies HttpOnly não foram realizadas. Rotas públicas precisam de rate limiting distribuído antes de expansão pública; os limites existentes do MYP são por instância.

**Validação local:** 18 suítes JS (17 anteriores + security.js) e sintaxe. `tests/browser-security.py` requer Python Playwright/Chromium; tentativa local bloqueada por ERR_BLOCKED_BY_ADMINISTRATOR ao abrir o servidor de testes, portanto não homologado. SQL não executado em PostgreSQL real neste ambiente. Verificar login/cadastro/recuperação, troca de conta e abas, catálogos, widget, capa e imagem, backup, Realtime, Smart Merge, limpeza, mobile, console CSP e cabeçalhos no deployment real. Não compartilhar tokens, senhas ou dados de usuários. Login Google continua para a próxima etapa, após segurança validada.

### V9.0.6.1 — MYP Cards Compatibility Fix
A V9.0.6 isolava o embed com origem opaca, rejeitada por frame-ancestors do fornecedor. A nova arquitetura usa um segundo projeto estático, sem credenciais, em `https://cardfolio-myp-widget.vercel.app`. O iframe permite scripts e sua origem real apenas nesse domínio distinto. A CSP principal restringe frame-src ao domínio do widget, impede scripts MYP na origem autenticada e mantém frame-ancestors self. Os arquivos legados do widget foram desativados. A página do widget restringe seus ancestrais ao Cardfolio de produção. Não há mudanças de Supabase, autenticação, Storage, Smart Merge ou preços.

**Instalação:** publicar primeiro o pacote separado Cardfolio_MYP_Widget_V1 no Vercel; verificar propriedade do domínio exato e testar `/?id=65127`. Se o domínio diferir, ajustar `app.js` e `vercel.json` antes de publicar o patch principal. Nunca apontar para a própria origem do Cardfolio. Validar cotação no PC/celular e fallback marketplace. Teste real do fornecedor pendente. Limpeza manual da V9.0.6 permanece não testada nesta rodada (arquivo removido automaticamente).

### V9.0.6.2 — MYP Cards Layout & Links
O usuário confirmou cotação no desktop/mobile na V9.0.6.1, mas relatou espaço em branco e botão do fornecedor sem ação. Atualizar primeiro os três arquivos `index.html`, `widget.js`, `widget.css` no repositório independente (V1.1); depois `app.js`, `index.html`, README, ROADMAP e testes no repositório principal. Sem SQL, variáveis ou alterações de auth/storage. O iframe permite popups e que as novas abas não herdem o sandbox; a navegação superior continua bloqueada e a origem separada continua obrigatória. O widget centraliza seus elementos e envia somente a altura via postMessage ao Cardfolio. O pai valida origem, janela do iframe ativo, tipo e inteiro e limita a altura a 48–480 px. A altura real interna de um iframe do fornecedor não pode ser lida por política de mesma origem; eventual margem interna depende do fornecedor. Se o navegador bloquear a nova aba, o link alternativo do marketplace continua disponível. Validar no desktop e celular.

Validação local V9.0.6.2: 19 suítes JavaScript passaram; teste de integração Chromium bloqueado por ERR_BLOCKED_BY_ADMINISTRATOR, não homologado.

### V9.0.7 — Social Login (Google)

Base V9.0.6.2 homologada pelo usuário (10/10). O botão Google aparece em Entrar e Criar conta somente na origem de produção `https://cardfolio-vercel.vercel.app`. Usa Supabase `signInWithOAuth`, redirecionamento de página completa, seleção de conta e validação da URL de autorização. A sessão continua no SDK e a coleção continua vinculada ao UUID autenticado. Não mescla coleções por e-mail nem habilita vinculação manual. Mantém o fluxo implícito existente para não alterar a recuperação por e-mail nesta etapa; migração para PKCE requer testes específicos de recuperação e confirmação. Nenhum acesso a Gmail/Drive, nenhum segredo do Google no frontend.

Configuração antes de publicar:
1. Google Cloud: projeto Cardfolio, Google Auth Platform → Branding / Audience / Data Access. Use External em Testing para a homologação; adicione as contas Google de teste e configure apenas openid, userinfo.email e userinfo.profile. Use seus dados reais de contato. Antes de abrir ao público, revise requisitos de publicação/verificação e política de privacidade.
2. Google Auth Platform → Clients → Web application: origem autorizada `https://cardfolio-vercel.vercel.app` e URI de redirecionamento exata copiada do provedor Google no Supabase (`https://<project-ref>.supabase.co/auth/v1/callback`).
3. Supabase Authentication → Sign In / Providers → Google: habilite e informe Client ID e Client Secret diretamente no painel. Não habilite skip nonce ou manual linking. Authentication → URL Configuration: Site URL e Redirect URL `https://cardfolio-vercel.vercel.app/`. Não altere as outras configurações de e-mail nem políticas RLS. Nenhuma variável nova no Vercel.
4. Atualize os arquivos, confirme o deployment, teste primeiro com a conta secundária de e-mail confirmado. Exporte backup, registre UUID em Authentication → Users (ou use 009 somente leitura), saia, entre com Google do mesmo e-mail, confirme UUID e coleção. Teste nova conta Google distinta, cancelamento, login e recuperação por senha, visitante, mobile e regressões. Se surgir outro UUID inesperado, não importe ou mescle: interrompa e diagnostique. Não compartilhe tokens/segredos nem a URL do callback com fragmentos de sessão.
5. Contingência: desabilite Google no Supabase e restaure os arquivos da V9.0.6.2, sem excluir identidades ou coleções. Desabilitar provedor não revoga automaticamente sessões já emitidas. Os dados das contas Google continuam no banco.

Referências: https://supabase.com/docs/guides/auth/social-sign-in/auth-google ; https://supabase.com/docs/guides/auth/auth-identity-linking ; https://supabase.com/docs/guides/auth/redirect-urls . Testes locais são mocks/estáticos, não provam OAuth real. Manual linking entre e-mails diferentes e exclusão de conta não implementados. Limpeza manual V9.0.6 ainda não repetida.

### V9.0.7.1 — Google Button Layout

Correção visual: a regra global `svg{width:100%;height:100%}` de styles.css prevalecia sobre os atributos SVG de 20 px do botão Google. O CSS do botão agora limita o ícone a 20 × 20 px, reserva sua largura no flex e permite a quebra do texto em telas estreitas. O HTML atualiza a versão do auth.css e envolve o texto em span. Nenhuma alteração no JavaScript OAuth, Supabase, Google Cloud, Vercel ou projeto MYP Cards. O usuário confirmou login Google nas duas contas existentes, com os UUIDs originais e bibliotecas presentes. A terceira conta sem Google é esperada. Homologação visual e demais fluxos OAuth pendentes.

Atualizar `index.html`, `auth.css`, `README.md`, `ROADMAP.md` e adicionar `tests/google-button-layout.py`. Teste de layout local: `python tests/google-button-layout.py` (Playwright e Chromium instalados, sem serviços externos).

## V9.0.8 — Account Experience (private profile)

Base: V9.0.7.1, 23/23 user acceptance tests approved. First account-center phase: collapsible profile, security, collection, storage and backup sections. The Google and email login flows, collection format, RLS for existing resources, Storage cleanup and MYP widget are unchanged.

Installation: back up and close older tabs. Execute `supabase/010_private_profiles.sql` once in SQL Editor, then `011_profile_audit.sql` (six true rows), then `012_profile_isolation_test.sql` (PASS, requires two existing accounts with saved collections; temporary profile writes are rolled back). Do not proceed on SQL errors. Upload the changed files together, deploy and refresh. No new credentials, environment variables or bucket.

Profile is private, keyed by the existing Auth UUID. The table is independent of collections. Existing users do not need migration; the first save creates a row. Name up to 80 characters, initials by default. Google photo is optional and only fetched from an allowed HTTPS Google photo hostname if selected. A custom JPG/PNG/WebP up to 5 MiB is center-cropped and converted to a 256px JPEG, at most 100000 data-URI characters; the database stores only this thumbnail, not the source file. Switching to initials or Google removes the previous custom thumbnail from the current row. No public profile or admin key. The profile is not included in collection JSON backups. Profile changes on another device appear after reopening or reloading the profile, not via Realtime. Concurrent profile saves use last-write-wins. Security section displays linked identity methods, not a guarantee of a configured password; password changes reuse the verified email recovery flow and existing email delivery limits. Collection stats are from the currently loaded library, excluding demo cards in the real-card count; occupancy includes occupied example slots.

Account deletion, email change, identity linking/unlinking, public sharing and additional preferences are intentionally deferred to dedicated implementations. No new SQL policies for the existing tables. Local tests: all JS suites; browser fixtures for the Google button and account center at 320/375/440/768/1280px with simulated API, actual avatar conversion and removal at 375px. SQL/RLS tests must be executed on the real Supabase; no production deployment performed here.

## V9.0.8.1 — Profile & Mobile Modal Fix

Base V9.0.8: user reported 34/36 checked tests (explicit photo removal and MYP Cards widget not checked); mobile works with a background scrolling issue. SQL 010/011/012 and deployment marked approved. Existing avatar replacement/mode change worked. This patch adds an explicit `Remover foto` button for custom/Google modes, which selects initials and clears the draft custom thumbnail; the user must save the profile to persist the change. Saving initials stores `avatar_data=null` in the current profile row and does not modify the Google account's photo. Failed new image preparation preserves a previously selected valid custom image. No schema or authorization changes.

All six native dialogs use a shared scroll lock (`modal-scroll.js` and CSS). The background body is fixed at its original scroll offset until the last dialog closes, including stacked dialogs. Dialog content remains scrollable; normal outside tap dismissal and Escape are preserved. Closing restores the saved page position. No changes to binder rotation, drag-and-drop, auth flow, storage or widget provider. Upload patch files together and refresh; no SQL, Vercel env or Google Cloud changes.

Local validation: 21 JS suites; existing Google button and account center browser fixtures at five widths; explicit photo removal with simulated profile API; `python tests/modal-scroll.py` uses real CSS/script and six dialog IDs with tall fixture content, Chromium touch gestures (375x760, 844x390) and desktop wheel (1280x800), stacked dialog Escape and outside dismissal. Actual device browser (including iOS Safari), deployed app and real profile API remain to be homologated. Widget isolation static/mock test uses the existing V1.1 widget directory; the widget project itself is unchanged.


## V9.0.8.2 — Account Management & Data Control

Base V9.0.8.1 homologada (19/19). Exportação pessoal separada do backup importável: identidade básica (UUID, e-mail, data de criação, provedores), perfil privado e coleção carregada, sem tokens/credenciais. O arquivo indica pendências locais e referências privadas indisponíveis.

Instalação inicial: backup, fechar abas, executar 013_account_deletion.sql (instala fila privada, políticas de escrita e RPCs; não exclui dados), 014_account_deletion_audit.sql (6 true), 015_account_deletion_isolation_test.sql (PASS; duas contas salvas; todas as mudanças revertidas). Publicar os arquivos com a exclusão desativada. Não execute novamente migrações antigas.

### Ativação controlada da exclusão

A rota é desativada por padrão e a ativação nesta versão é restrita a um UUID descartável. Antes de ativar, valide o SQL real, a exportação e regressões. Configure no Supabase Authentication → Email Templates → Magic Link um template que contenha `{{ .Token }}` (código de uso único). Preserve o template anterior; não altere os templates de cadastro/recuperação. Teste entrega de código com conta descartável. O SMTP padrão tem limites e pode não enviar para usuários fora da equipe; configure SMTP próprio antes de disponibilidade pública. Não habilite para usuários reais sem validar o envio, inclusive para conta somente Google.

No Vercel do Cardfolio principal, configure três variáveis exclusivamente servidor/Production: `SUPABASE_ACCOUNT_ADMIN_KEY` (nova chave `sb_secret_` do mesmo projeto, Secret/Sensitive, nunca no navegador/GitHub/chat) `CARDFOLIO_ACCOUNT_DELETION=enabled` e `CARDFOLIO_DELETION_TEST_USER` (UUID exato da conta descartável). A versão não permite iniciar/finalizar exclusão em outras contas mesmo com a flag ativa. A futura liberação geral exige uma revisão separada. Não use prefixo público. Não inclua a chave no projeto MYP. Faça redeploy. Sem chave, flag e UUID de teste válidos, o endpoint não executa exclusões. A chave tem privilégios administrativos amplos; antes de abrir a função ao público, revisar limites de abuso, logs, sessão, concorrência e retenção.

Fluxo: verificar disponibilidade, enviar código de e-mail, marcar ciência e digitar EXCLUIR, confirmar solicitação, aguardar 60s, confirmar exclusão definitiva. Até iniciar a remoção é possível cancelar. Depois, só retomar. O servidor verifica o bearer no Supabase e valida o OTP para o mesmo UUID; a sessão temporária de prova é revogada localmente. A fila congela gravações da conta solicitante; os demais usuários continuam normais. O servidor trabalha em lotes de até 50 arquivos, somente do prefixo exato do UUID no bucket cardfolio-images, utilizando Storage API e confirmando que não restam arquivos antes de chamar a API admin de exclusão definitiva do Auth. O FK ON DELETE CASCADE remove perfil, coleção, GC e fila. Se houver mais arquivos ou falha parcial, retome; a operação não é reportada como concluída. A espera reduz, mas não elimina, corridas de uploads em andamento; não utilize outras abas/dispositivos durante exclusão. Objetos pertencentes ao usuário em outros buckets não são excluídos automaticamente; se impedirem a exclusão, revisar administrativamente. Não exclua metadata storage.objects por SQL. Não desligue a feature enquanto existirem solicitações iniciadas sem plano de recuperação. Para interromper novas operações, desative a flag e redeploy; com a chave mantida, consultas de estado e cancelamento antes da remoção ainda funcionam; a retomada destrutiva exige reativação. Nunca cancelar depois de started_at.

Teste exclusivamente em conta descartável com um perfil, fichário, capa e cartas, e uma segunda conta intacta. Verifique a fila e permissões, cancelamento, falha parcial, exclusão e ausência de referências. A conta Google externa não é excluída. Backups baixados, dados locais visitante e retenção de infraestrutura não são removidos por esta operação.

Limitações: SQL e API real de Auth/Storage não executados neste ambiente. Não existe worker em segundo plano; o usuário retoma manualmente. O bloqueio por RLS não é um lock distribuído de todos os uploads já em trânsito; manter a função desabilitada até homologar. Códigos OTP podem não ser enviados para contas somente Google dependendo do provedor/configuração; nesses casos, disponibilizar processo administrativo de atendimento antes de abrir ao público. A página de privacidade ainda é aviso técnico, não política legal completa.

## V9.0.8.3 — Deletion Review UX

Base V9.0.8.2: infraestrutura/exportação 16/16, SMTP 6/6 e ativação restrita 8/8 aprovados; homologação de exclusão definitiva ainda pendente. Durante o estado `waiting`, o modal de conta pode ser fechado normalmente; a coleção carregada, fichários, páginas, fichas de cartas, painel de coleção e exportação ficam disponíveis para consulta. A troca de fichário durante esse estado é local à navegação e não é persistida. Guardas locais bloqueiam as mutações e as políticas SQL existentes continuam a impor a restrição de escrita. O aviso de solicitação pendente dá acesso ao modal e mantém a contagem de espera visível. É possível cancelar mesmo após os 60 segundos, enquanto a remoção não foi iniciada. O prazo não dispara exclusão automática: há uma confirmação final explícita. Após iniciar a remoção (`busy`/`deleting`), o bloqueio integral retorna e a operação só pode ser retomada; em caso de resposta incerta, confira o estado antes de tentar novamente. Nenhuma alteração na API de exclusão, migrations, restrição por UUID, OTP ou variáveis de ambiente. Não abrir a função para outras contas ainda. Antes de aplicar, cancelar a solicitação de teste ativa, se houver, e fechar versões antigas; publicar o patch e recarregar. Testes locais: 22 suítes JS, Chromium com HTML e módulos reais e backend simulado em 375/1280px (`tests/deletion-review.py`, sem WebGL), fixtures de perfil em 5 larguras e dados/OTP em 3 larguras. Não executa exclusão real. Dispositivos reais, Realtime, Storage e fluxo de remoção final permanecem sujeitos à homologação.


## V9.0.8.4 — Account Deletion Final Release (candidata)

Base V9.0.8.3: usuário aprovou 59/59 testes funcionais e query 016 antes/depois; a conta descartável por e-mail foi removida, as outras cinco preservaram fingerprints. Esta versão NÃO libera globalmente por padrão.

1. Exporte backups, feche abas antigas e confira que não há solicitação iniciada. No Vercel, Production, mantenha o UUID descartável antigo (já excluído); para pausa explícita, configure `CARDFOLIO_ACCOUNT_DELETION=disabled` e faça redeploy. Nunca remova a chave enquanto uma exclusão iniciada precisar de retomada.
2. Execute 017 (migração não destrutiva), 018 (8 true) e 019 (PASS; transação revertida). A antiga 015 é histórica e não deve ser executada como teste do novo fluxo, pois não simula o desafio OTP. Não reaplique 013. Se qualquer verificação falhar, mantenha a exclusão desativada.
3. Publique apenas os arquivos do ZIP de atualização, mantendo as variáveis existentes. Verifique login, exportação, salvamento, modo visitante e ausência de exclusão para as contas reais. A chave `SUPABASE_ACCOUNT_ADMIN_KEY` fica exclusivamente no servidor.
4. Crie uma NOVA conta descartável exclusivamente Google (novo e-mail autorizado nos usuários de teste do Google Cloud; não cadastrar senha). Confirme em Authentication > Users que o UID é novo e a identidade inicial é Google, registre o UID, prepare perfil, coleção e imagens fictícias, execute 020 com esse UID e guarde o resultado. Não use uma conta real.
5. No Vercel, configure `CARDFOLIO_DELETION_TEST_USER` com esse novo UID e `CARDFOLIO_ACCOUNT_DELETION=test`, exclusivamente Production; redeploy. `enabled` é alias legado de `test`. Confirme que só essa conta tem disponibilidade. Teste código inválido, código válido, reflexão, cancelamento, expiração de solicitação após 15 min, novo pedido e exclusão definitiva. Execute 020 novamente e confirme ausência de todos os dados, inclusive challenge_rows=0, e fingerprints intactos das outras contas. Se OTP para conta Google não funcionar, NÃO liberar `all`; mantenha modo restrito e trate a reautenticação social separadamente.
6. Somente após homologação real, revisão de concorrência/abuso e plano de atendimento: para modo geral, defina explicitamente `CARDFOLIO_ACCOUNT_DELETION=all` e remova `CARDFOLIO_DELETION_TEST_USER` no mesmo conjunto de alterações, redeploy. `all` com UUID preenchido, valores desconhecidos e `test` sem UUID falham fechados. Para suspender novos pedidos e remoções, configure `disabled` e redeploy (status/cancelamento ainda disponíveis com chave; remoções iniciadas precisam de retomada autorizada). Não reaplique SQL histórico para rollback: a API anterior não entende o desafio obrigatório.

Proteções: limite por conta persistido de três envios e cinco verificações por janela fixa de 15 min, intervalo de 60s entre envios, desafio de até 10 min desde o envio reservado (sujeito à validade do OTP do Supabase). Tentativas e envio que falham no serviço externo também consomem quota. Solicitação verificada expira após 15 min se ainda não iniciada; não há exclusão automática. A trava de escrita expira no banco; a UI consulta o servidor antes de desbloquear. Uma exclusão iniciada nunca é liberada por prazo ou cancelada; retoma em lotes, lease de 120s e execução Vercel de até 60s. A identidade de destino vem de Auth, não do corpo. A verificação OTP é genérica do Supabase, não um código criptograficamente dedicado à operação; o desafio local exige solicitação recente e a API valida a mesma identidade. Limites adicionais do Supabase/SMTP se aplicam.

Validação local: 22 suítes JS (widget com ZIP oficial V1.1 extraído), fixtures Chromium de dados/expiração 320/375/1280px e revisão 375/1280px, backend simulado; SQL 017–019 não executado neste ambiente. Não houve alteração em produção. Limitações pendentes: comportamento real de OTP em conta somente Google, corridas de uploads já em trânsito/gravadores fora da API, sessões antigas, abuso distribuído (não há limite global por IP na API), falhas de infraestrutura e atendimento manual. A auditoria de Storage verifica metadados, não o disco físico do provedor. Antes de abrir o serviço ao público, rever política de privacidade completa, dependências, SMTP e limites de abuso.

## V9.0.8.5 — Central Security Switch

Patch de segurança, sem novos recursos de coleção. A exclusão depende da interseção entre a configuração do deployment e uma autorização consultada a cada etapa no Supabase. A migração 021 inicia em `disabled`, renomeia os RPCs legados e revoga a execução direta dos internos; versões anteriores não conseguem usar os nomes antigos. Status, cancelamento de solicitações não iniciadas e liberação de lease continuam possíveis quando pausado. A remoção de arquivos e a exclusão Auth continuam pela API oficial, não por SQL.

### Publicação segura
1. Backups, fechar abas antigas, alterar `CARDFOLIO_ACCOUNT_DELETION=disabled` no Vercel Production e fazer redeploy. Não prossiga se houver exclusão já iniciada; resolva-a com o fluxo existente antes de migrar.
2. SQL Editor: executar 021 (instalação), 022 (10 verificações true), 023 (PASS; transação revertida, sem excluir contas ou arquivos). Não reaplicar 013/017 nem os testes antigos que usam os nomes desativados. 020 continua disponível para auditorias.
3. Após auditoria, criar nova secret key `cardfolio-account-admin-v85` no Supabase (não reutilizar nem expor segredo), substituir `SUPABASE_ACCOUNT_ADMIN_KEY` no Vercel Production. Definir `CARDFOLIO_ACCOUNT_DELETION=all`, remover somente `CARDFOLIO_DELETION_TEST_USER`. O banco continua desativado e impede novas solicitações. Atualizar arquivos V9.0.8.5 no GitHub e confirmar deployment Ready. Verificar que exclusão está indisponível nas contas reais. Revogar a chave antiga exclusiva `cardfolio-account-admin`, **não** a default; conferir que o novo deployment segue funcional. A rotação impede que deployments antigos continuem a usar a antiga credencial administrativa.
4. Somente após confirmação dos testes funcionais anteriores e revisão dos resultados de 022/023: habilitar o controle central por SQL, em transação separada. Não iniciar exclusão nas contas reais para testar disponibilidade. Para nova homologação destrutiva, usar uma conta descartável e modo central `test` com UUID dessa conta.

```sql
-- LIBERAÇÃO (execute somente quando for explicitamente autorizada)
UPDATE public.cardfolio_deletion_control SET mode='all',test_user=NULL WHERE singleton;
SELECT mode,test_user FROM public.cardfolio_deletion_control;
```

```sql
-- EMERGÊNCIA: pausa novas autorizações imediatamente, sem redeploy
UPDATE public.cardfolio_deletion_control SET mode='disabled',test_user=NULL WHERE singleton;
SELECT mode,test_user FROM public.cardfolio_deletion_control;
```

A pausa não desfaz uma remoção já enviada ao Storage/Auth, nem cancela solicitações automaticamente. Uma exclusão já iniciada permanece bloqueada até retomada autorizada e não pode ser cancelada; uma solicitação não iniciada pode ser cancelada ou expira normalmente. Em falha grave, revogar a chave dedicada também impede novas chamadas privilegiadas; isso interrompe status/cancelamento até restaurar uma chave válida. Não reabilitar RPCs legados em rollback de frontend. O switch central não substitui a segurança da chave administrativa, nem elimina a janela entre a autorização SQL e a chamada externa. O cenário de upload simultâneo ainda requer validação específica. As auditorias SQL não inspecionam backups ou armazenamento físico interno do provedor.

Validação local: 22 suítes JS; testes Chromium de conta/dados (320, 375, 1280 px) e revisão de exclusão (375, 1280 px) com serviços simulados; SQL de instalação e auditoria ainda precisa ser executado no Supabase real. O MYP independente não foi alterado.

## V9.0.9 — Binder Experience

- Busca local ao fichário por nome armazenado, coleção, código da edição, número, TCG, raridade, idioma e condição. Aceita termos parciais e ignora acentos. Selecionar um resultado abre a página e a ficha da carta. Não traduz automaticamente nomes entre idiomas.
- Tamanhos 1×1, 2×2, 3×3 e 4×4 por página. Fichários antigos continuam 3×3. A alteração preserva as cartas, IDs, posições absolutas e ordem, recalculando a paginação. Mantém o número de páginas quando possível e amplia quando necessário para acomodar as cartas; somente espaços vazios finais podem ser descartados. Limite de 3600 espaços por fichário.
- Visualização de 1 ou 2 páginas, preferência local do navegador; modo Tela cheia ocupa a janela do navegador. Em uma página, a transição é direta; duas páginas mantêm a animação 3D. Uma última página sem par tem lado direito vazio e não interativo. As setas e o campo Ir à página permitem navegar.
- Adicionar páginas acrescenta uma no modo individual ou duas no modo duplo. Remover página permite indicar qualquer página vazia, preserva pelo menos uma página e renumera as seguintes. Nenhuma carta é removida por essa operação.
- Backup JSON v2 inclui gridSize; a nova versão importa backups v1. O banco passa a aceitar versões 1 e 2 e impede downgrade de uma coleção v2 por versões antigas do app. Feche abas antigas e atualize todos os dispositivos. Não faça rollback do front-end para v9.0.8.5 após salvar dados v2; use a nova versão com backup prévio, sem sobrescrever dados novos inadvertidamente.
- Smart Merge preserva mudanças compatíveis e sinaliza conflito conservadoramente quando a estrutura das páginas e os cartões são alterados simultaneamente.

### Implantação
1. Exporte backup das coleções, aguarde sincronização e feche as abas antigas em todos os dispositivos.
2. Execute `supabase/024_binder_layout_version.sql` no SQL Editor. Não altera linhas existentes, RLS, Storage ou autenticação. Em caso de erro, não publique.
3. Envie os arquivos do ZIP de atualização, preservando as pastas, e aguarde o deployment. Atualize o cache nos dispositivos.
4. Teste em fichário descartável antes de redimensionar coleções reais. Confirme a sincronização, backup v1/v2, pesquisa, navegação, drag & drop, e bloqueio de alterações durante solicitação de exclusão.

Validação local: 22 suítes JS aprovadas (inclui teste MYP com o pacote independente original); Chromium HTML/CSS/JS sem WebGL em 320, 375, 768 e 1280 px, e regressão de exclusão em 375/1280 px com API simulada. Migração SQL e renderização WebGL em produção ainda precisam ser homologadas. Não foram feitos deploys nem alterações em bancos reais. A publicação ampla fica para depois do trabalho de design e da V10.

## V9.1.0 — Design Pass (beta fechado)

- Marca visual Cardfólio, com acento lilás e sem ponto final; nome técnico dos repositórios e URLs permanece inalterado.
- Avatar e nome no cabeçalho; em telas pequenas, apenas avatar/iniciais. Reutiliza o perfil privado existente, carrega na inicialização e atualiza após salvar. Não grava perfil em cache separado.
- Atalho TCG Wishlist Manager no rodapé, em nova aba. Crédito MYP Cards identifica cotações via widget, não implica acesso à API nacional.
- Importar/exportar realocados ao cabeçalho do fichário; o backup ainda abrange **toda a coleção**. Importação ainda substitui a coleção após confirmação. A central Minha conta mantém seus atalhos.
- Estrela abre ferramentas avançadas (sincronização, migração, verificação e taxa de câmbio). Status de salvamento e alertas de imagens permanecem visíveis; a sincronização automática é a mesma.
- Valor de referência em BRL integral; informa separadamente a quantidade sem preço. Valores conhecidos continuam obedecendo à precedência existente: manual, API MYP autorizada, USD convertido.
- Conversão automática Frankfurter: referência diária, consulta na inicialização/foco/reconexão quando cache tem mais de seis horas; fallback para última taxa local disponível, marcada com data ou data desconhecida. Não é cotação em tempo real. Nenhuma taxa fictícia se não houver referência disponível. Campo de câmbio manual retirado da personalização.
- Controles de paginação centralizados, botões +/- e entrada numérica/Enter. No modo duplo, selecionar a página par mantém seu número, mostrando o par correto; um novo incremento avança normalmente. Modos de visualização, tamanhos e WebGL não foram alterados.
- Cor personalizada em botão circular (seletor nativo do navegador); botão de upload da capa combina com Remover imagem. Presets mantidos.

### Implantação
Backup JSON antes de atualizar, substituir somente os arquivos do ZIP de atualização e aguardar o deployment. Nenhuma nova query ou variável de ambiente. Não alterar a infraestrutura nem o widget MYP independente. Confirmar a interface e o funcionamento em PC/celular, avatar em contas diferentes, backup, câmbio real e navegação WebGL.

Validação local: 22 suítes JS (teste MYP usa ZIP original independente), fixture de design com HTML/CSS/JS e APIs simuladas em 320/375/768/1280 px, fixture de fichário nos mesmos tamanhos e perfil em 320/375/440/768/1280 px. Sem deployment real, cotação real ou WebGL no teste de design. O beta para até dez amigos é objetivo posterior, condicionado à revisão de segurança, configuração de acesso e homologação; não equivale à abertura pública.

## V9.1.1 — Design Refinements

- Adicionar e remover páginas lado a lado, seguidos por Importar e Exportar; mesmos IDs e ações.
- Acento lilás alinhado usando o glifo nativo `ó` com o corpo do `o` branco.
- Hover e foco de teclado nas ferramentas avançadas.
- Três botões principais com largura e altura iguais; avatar continua visível no mobile.
- Créditos em linha abaixo da assinatura do rodapé; Wishlist permanece no canto.
- Alterações apenas de apresentação, sem migração SQL, credenciais ou alterações em JS de produção. Atualize os arquivos do ZIP e recarregue o navegador.

## V9.1.2 — Page Navigation Fix

- Botões +/- e setas do teclado no campo Ir à página avançam ou retornam pelo grupo visível: 1 página no modo individual e 2 no modo duplo (1–2 → 3–4 → 5–6).
- Digitação direta continua aceitando o número literal da página, inclusive números pares. Os botões são desativados nos limites do grupo visível, inclusive última página ímpar.
- Sem alteração de dados, Supabase, sincronização ou WebGL. Atualize os arquivos e recarregue o navegador.

## V9.1.3 — Card Detail Spacing

- Espaçamento vertical entre título, preço, aquisição, mercado brasileiro, widget, dados e ações na ficha da carta. Botões e links com mais espaço; layout de coluna única até 600 px.
- CSS restrito a `#detailsDialog`; nenhuma alteração de JavaScript de produção, integração MYP, dados ou infraestrutura. Atualize `styles.css` e `index.html` (nova versão do CSS).
- Teste de navegador: `python tests/card-detail-spacing.py` (Chromium/Playwright, APIs e widget simulados, sem WebGL).

## V9.1.4 — Card Detail Viewer

- Desktop: ficha até 900 px, arte alinhada ao topo e fixa durante a rolagem dos detalhes; carta limitada à altura útil do modal, inclusive em telas baixas.
- Mobile (até 700 px): carta acima dos detalhes, com altura proporcional à tela; rolagem única e natural, sem painel preso que ocupe a tela inteira.
- Barra de rolagem fina e roxa, com trilho escuro e cantos arredondados nos navegadores compatíveis. Mantém o comportamento nativo em dispositivos touch.
- CSS restrito ao modal da ficha, sem alterações em JavaScript de produção, MYP, dados ou infraestrutura. Atualize `index.html` e `styles.css` e recarregue.
- Testes: `python tests/card-detail-viewer.py` e `python tests/card-detail-spacing.py` (Chromium/Playwright, APIs simuladas).


## V10.1.0 — Final Security Review (candidata ao beta)

Orçamento compartilhado das rotas de catálogo, token de escopo restrito, quota de novos objetos Storage, limite de payload e atualização pontual do SDK. Instalação e limitações: [SECURITY-BETA.md](SECURITY-BETA.md). Próximo: V10.2 — convites de beta, política de privacidade, termos e monitoramento.


## V10.1.1 — Social Password Recovery

Permite solicitar o link de recuperação para a própria conta com e-mail confirmado, inclusive contas exclusivamente Google. A identidade `email` não é prova de existência de senha. Mantém a recuperação existente, os bloqueios durante exclusão e o UUID da conta. Nenhuma migração ou nova credencial. Validar envio real, definição de senha, login por senha e Google na mesma conta e preservação da coleção antes de homologar.

## V10.2.0 — Closed Beta Release (candidata)

Instala allowlist privada de até dez endereços para novos cadastros via Before User Created Auth Hook, preservando usuários existentes e visitante. O hook precisa ser habilitado no painel, após `038` e `039`; a gestão de convites usa `040` somente no SQL Editor. Termos, política e feedback por e-mail são minutas até preencher `beta-config.js` e revisar. Sem nova variável de ambiente. Consulte [BETA-RELEASE.md](BETA-RELEASE.md) para instalação, segurança, aceite, testes e contingência. Não enviar convites antes das validações reais.

## V10.2.1 — Imagens manuais e feedback
Execute 041 e 042 com compartilhamento desligado. Autorize individualmente a imagem de upload no diálogo de compartilhamento; originais, URLs privadas e futuras imagens não são publicados. Máximo de 75 prévias JPEG por conta. Configure feedback-config.js com URL de respondente do Google Forms, mantendo beta-config.js existente. Veja BETA-RELEASE.md.

## V10.2.2 — Feedback mobile
Em telas estreitas ou dispositivos com ponteiro coarse, o feedback abre diretamente no Google Forms, na mesma aba. Desktop mantém a incorporação opcional e link direto visível antes do carregamento. Preserve feedback-config.js e beta-config.js já configurados. Sem mudanças no banco ou CSP.

## V10.2.3 — Imagens por URL no fichário 3D
O relay de imagens agora permite o diretório público `repositorio.sbrauble.com/arquivos/in/pokemon_bkp/cd/` para arquivos JPEG, PNG e WebP, preservando os limites e bloqueios existentes. O fichário 3D já usa esse relay quando o carregamento CORS direto falha. URLs externas de outros domínios sem CORS podem exigir upload manual; não há proxy genérico. Nenhuma alteração na autorização de compartilhamento público ou no Storage. Validar a URL real em produção após deploy; testes locais usam respostas simuladas.

## V10.2.6 — Domain Migration
Domínio oficial: https://cardfoliotcg.vercel.app/. Durante a transição, https://cardfolio-vercel.vercel.app/ permanece autorizado. OAuth retorna à origem exata que iniciou o fluxo; API de exclusão aceita somente as duas origens HTTPS exatas. O widget independente V1.2 autoriza ambas. Consulte DOMAIN-MIGRATION.md.

## V10.2.7 — Public external Pokémon images
Execute SQL 051, then deploy compartilhar.html and sharing-view.js together. Public binder, card detail and shelf now accept the same verified SBrauble Pokémon image directory already supported by the private 3D relay. Public requests are direct HTML image requests, not new proxy traffic. Only canonical HTTPS catalog image URLs with no query or fragment are accepted; private upload previews retain individual consent. Existing shares and libraries are not rewritten. LigaOnePiece/Brook source URL still needs to be identified; use local image upload as an interim option.


## V10.2.8 — One Piece External Images Fix
SQL 052 + proxy privado + lista pública JS + CSP: acrescenta somente `https://repositorio.sbrauble.com/arquivos/in/onepiece/` com caminho numérico e arquivo JPEG/PNG/WebP, preserva Pokémon. URLs canônicas sem credenciais, porta, query, fragmento ou caminho fora do diretório. Sem alterações de dados, RLS, Storage ou limites. Execute SQL 052 antes de publicar; valide Brook e regressão Pokémon em produção. Testes locais usam rede simulada.
