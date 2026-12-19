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
