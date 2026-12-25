# Cardfólio V10.2.6 — migração de domínio

Novo: https://cardfoliotcg.vercel.app/. Anterior: https://cardfolio-vercel.vercel.app/.

Base reconstruída: V10.2.1 completa + patches 10.2.2, 10.2.3, 10.2.4 revisada e 10.2.5. Não substitua beta-config.js nem feedback-config.js. Nenhuma nova variável ou migração SQL.

1. Antes do deploy, confirme os dois domínios no mesmo projeto, URL de redirecionamento no Supabase e origens no Google. Mantenha o callback do Supabase. Exporte dados do modo visitante e confirme que não há alterações pendentes na nuvem. Mantenha a exclusão central desabilitada.
2. Publique primeiro o ZIP do widget no repositório independente, mantendo o domínio cardfolio-myp-widget.vercel.app. Depois publique o ZIP incremental principal. Não misture os dois pacotes.
3. Em Authentication > URL Configuration, altere Site URL para https://cardfoliotcg.vercel.app/ e mantenha ambas Redirect URLs durante a transição. Revise templates de e-mail para evitar URL fixa antiga; preserve ConfirmationURL/Token. No Google Branding, revise homepage, privacidade e termos para o novo domínio; mantenha o antigo durante a transição se necessário. Não altere Client Secret ou callback.
4. Teste em janela anônima e celular: login e recuperação, cadastro convidado e não convidado, Google, mesma conta/coleção, edição/sync, imagens, widget, feedback, links compartilhados antigos e novos, exclusão apenas em conta descartável. Sessão e dados locais são separados por origem; não copie tokens, use login/backup. Compartilhamentos usam a origem de publicação atual.
5. Wishlist LigaFest: o link de ida do Cardfólio já é correto. Atualize o link de volta no código original do Wishlist, não no backup incompleto. Preserve as outras funções e firewall. Se o domínio antigo redirecionar depois, o link antigo também pode continuar funcionando.
6. Após testar e exportar dados locais do endereço antigo, pode configurar redirecionamento temporário 307 no Vercel do antigo para o novo. Teste caminhos, parâmetros e fragmentos dos links compartilhados sem revelar tokens. Se não funcionar, reverta o redirect e mantenha os dois domínios. Depois de confirmar a transição, revise a retirada das origens antigas em um patch separado. Não remova o domínio antigo.
7. Rollback: desfaça apenas o redirecionamento, restaure o Site URL anterior e use o código da V10.2.5 e widget V1.1 se necessário. Não restaure o banco nem importe backup sobre uma coleção atual sem verificar.
