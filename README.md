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
