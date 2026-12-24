# Cardfólio V10.2.0 — Closed Beta Release

Base V10.1.1 homologada. Pacote candidato; não habilita automaticamente o hook nem libera convites.

## 1. Fechar cadastro antes de instalar

- Backup JSON das contas, guardar ZIP estável e revisar Supabase Security Advisor. Em Authentication → configurações gerais, desative temporariamente Allow new users to sign up; mantenha confirmação de e-mail ativada, login Google/e-mail habilitados, anonymous sign-ins desligados. Contas existentes devem continuar funcionando. Não alterar SMTP ou URLs de redirecionamento.
- Em SQL Editor, execute `038_closed_beta_invites.sql` integralmente; depois `039_closed_beta_audit.sql` integralmente, antes de convidar alguém. Esperado: seis true e PASS (o editor pode mostrar apenas o último resultado). O teste substitui temporariamente as linhas de convite em uma transação revertida; não cria/exclui contas nem modifica coleções. Não execute trechos separados.
- Authentication → Auth Hooks → Before User Created → Postgres (schema public, função `cardfolio_before_user_created`) → habilitar e salvar. Se existir hook diferente, não o substitua sem conciliar as regras. O SQL sozinho não ativa o hook. A função recebe o evento Auth e usa uma allowlist privada com dez slots. Não requer nova chave.
- Com hook ativo e tabela vazia, reative Allow new users to sign up; confirme bloqueio de e-mail e Google não convidados. Para testar Google, inclua um Gmail descartável somente na audiência de testes do Google Cloud, **não** na allowlist Supabase, para distinguir a rejeição do hook de uma rejeição do Google. Verifique Auth Logs/Users, sem enviar dados pessoais ao chat. Confirme login de contas existentes. Se falhar, desative novos cadastros imediatamente e mantenha o hook ativo até revisar.
- Convites só depois da revisão operacional e jurídica mínima abaixo. Use `040_beta_invites_admin.sql` no SQL Editor: o arquivo é somente leitura, descomente/edite o INSERT para cada amigo, com slot diferente e e-mail exato; nunca commite o arquivo preenchido. Não recicle slots durante o beta. Google Cloud → Audience → Test users: mantenha o app em Testing e adicione também os Gmail dos convidados, preservando contas atuais. Google Testing por si só não é uma proteção suficiente para o cadastro do Cardfólio. Os slots limitam endereços autorizados simultaneamente; contas existentes não são removidas nem contabilizadas. Remover ou pausar um convite bloqueia uma futura criação, não revoga uma conta já criada. Para suspensão individual use a administração Auth, com procedimento de suporte e preservação dos direitos aplicáveis.

## 2. Configuração de contato e publicação

- Antes de convidar, preencha `beta-config.js` com nome real do controlador e e-mail de atendimento monitorado, revise `termos.html` e `privacidade.html` (bases legais, transferências internacionais, prazos reais, fornecedores). Só então defina `reviewed: true`. São minutas, não parecer jurídico. Não use dados dos amigos no arquivo público. Adotamos beta gratuito para adultos; confirme essa condição. Convide somente após compartilhar os termos e política e obter aceite por escrito em canal privado; o software não grava aceite nem impõe idade por verificação técnica. O e-mail deve ser acessível inclusive a quem perdeu a conta. Na V10.2.1, feedback usa formulário Google incorporado mediante clique; respostas ficam no Google, não no banco Cardfólio. Configure o URL em feedback-config.js e mantenha a planilha privada. Teste recebimento e monitore o canal. Retire convites quando não necessários e trate pedidos de exclusão também na lista administrativa e correspondência; a exclusão automática da conta não apaga esses dados administrativos.
- Atualize os arquivos do ZIP incremental em suas pastas; não alterar variáveis do Vercel. Faça deployment normal e Ctrl+F5. Confirme links no rodapé, Minha conta e visualizador público. Com contato vazio, as páginas exibem aviso de minuta e feedback desabilitado. O estado `reviewed` é só uma sinalização da interface, não um bloqueio do servidor. A segurança da entrada depende do hook no Supabase.

## 3. Antes de enviar qualquer convite real

- Vercel Settings → Deployment Protection: Standard Protection + Vercel Authentication, se disponível; testar em aba anônima que a URL canônica continua acessível e que URLs geradas de versões antigas estão bloqueadas. Não ativar proteção de toda a produção se desejar compartilhamento sem login. Remover aliases/exceções antigos que exponham versões desprotegidas e verificar links compartilhados de proteção. Não apagar a versão estável antes de guardar backup.
- Firewall → conferir regras atuais, manter proteções e configurar limite por IP em `/api/` se o plano permitir (começar em 120/60s, monitorar falsos positivos; não substituir regras do LigaFest). Se indisponível, manter os limites SQL V10.1 e verificar opções, sem alegar que WAF está configurado. Revisar rotação APITCG se deployments antigos continuarem públicos. Chave administrativa dedicada já foi rotacionada; não mostrar credenciais. Verificar GitHub histórico com scanner de segredos e rotacionar qualquer segredo exposto. Não adicionar `.env` ou backups ao repo.
- Supabase Auth → rate limits: revisar envios, recuperação e cadastros para o SMTP configurado; evitar enviar todos os convites de uma vez. CAPTCHA é pendente (habilitar sem integrar ao formulário quebraria login/cadastro). Confirmar proteção de novos cadastros e limites com poucos testes controlados. Não abrir cadastro geral.
- Conferir `037_beta_usage.sql`, métricas de Storage, DB/egress/Auth, Vercel Usage, logs de erro e limites de fornecedor. Conferir 1 MB por arquivo, 75 objetos/conta, 700 no bucket, 8 MiB por coleção (V10.1). Não são garantias de custo zero. Rever periodicamente durante o beta. Manter backup JSON local dos convidados e plano de recuperação.
- Testar cadastro convidado por senha e Google (usar um slot real controlado ou reservar slot para teste; não reutilizar e-mail da conta real). Confirmar UUID, coleção, recuperação e login. Testar que e-mail não convidado não cria conta nos dois fluxos; tentativa direta via Auth deve ser rejeitada pelo hook. Testar visitante e visualização compartilhada sem login, isolamento, revogação e exclusão apenas com conta descartável. Para o Google, se não houver conta inédita disponível, realizar piloto controlado com o primeiro convidado antes dos demais; não marcar o teste como aprovado sem evidência.

## 4. Emergência

- Suspender novos cadastros: desativar Allow new users to sign up. Não desabilitar o hook para corrigir um erro enquanto cadastro estiver aberto.
- Compartilhamento: `UPDATE public.cardfolio_sharing_control SET enabled=false WHERE singleton;` (bloqueia consultas futuras, não cópias).
- Exclusão: `UPDATE public.cardfolio_deletion_control SET mode='disabled', test_user=NULL WHERE singleton;` (não desfaz operações externas já enviadas).
- Catálogos: suspender orçamento conforme SECURITY-BETA.md; não apagar coleções. Se necessário, usar rollback compatível com esquema e testar em ambiente controlado. O ZIP V10.1.1 preserva o código, não restaura banco nem Storage; não é backup dos dados.

## Referências

- https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook
- https://supabase.com/docs/guides/auth/auth-hooks
- https://vercel.com/docs/deployment-protection
- https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting
- https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares
- https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm

### V10.2.1
Google Forms: crie formulário publicado para respondentes, desative resumo público e coleta automática de e-mails, não exija login nem upload de arquivos; mantenha respostas e planilha privadas. Use o endereço https://docs.google.com/forms/d/e/ID/viewform no feedback-config.js. Não substitua beta-config.js configurado. Revise novamente a política de privacidade, confirme envio de teste e retenção. O formulário é acessível por link; não é um mecanismo de autenticação do Cardfólio.

### V10.2.2
No celular, o botão de feedback abre o Google Forms como página principal do navegador, evitando iframe. No desktop, permanece a opção incorporada com link direto visível desde o início. Não substituir os arquivos configurados beta-config.js e feedback-config.js. Testar envio real no celular.
