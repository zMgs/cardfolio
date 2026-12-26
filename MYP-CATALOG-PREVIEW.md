# V10.3.1 — integração MYP Cards (Preview)
- Mesma biblioteca, busca complementar explícita pelo nome exato, Magic/Pokémon/One Piece. Catálogos existentes mantidos.
- Somente variantes Normal/Foil com idioma identificado, sem inferir condição real. Preço NM de referência por combinação. Imagem MYP na busca, não persistida nesta fase: a lista de hosts da biblioteca pública não inclui MYP. Seleção avisa antes de gravar uma carta sem arte. Não aplicar SQL nem promover o Preview.
- Chave MYPCARDS_API_KEY protegida no servidor; mantém orçamento compartilhado e limites locais existentes; não contorna erros. Atribuição visível.
- Preview completo depende de Supabase de homologação configurado (SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY e CARDFOLIO_CATALOG_BUDGET_TOKEN) com esquema/limites existentes e dados de teste. Não copiar segredos de produção automaticamente. Catálogos alternativos permanecem disponíveis conforme configuração.
- Testes: node tests/mypcards.js; node tests/myp-catalog.js; testes de navegador e compartilhamento existentes. Validar falhas, buscas parciais, idioma, foil, imagens antigas, celular e dados privados antes da publicação.
