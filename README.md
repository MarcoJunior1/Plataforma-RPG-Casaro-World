# Salgueiral VTT — Plataforma RPG Casaro World

Plataforma web multiplayer em tempo real (estilo Owlbear Rodeo / Foundry VTT) construída com **Vite** + **Supabase Realtime**.

## Estrutura do Projeto
- `index.html`: Ponto de entrada da aplicação Vite.
- `src/main.js`: Motor do mapa procedural, iluminação dinâmica, pathfinding, áudio posicional, rolagem de dados, iniciativa e sincronização multiplayer.
- `src/lib/supabase.js`: Cliente Supabase lendo `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (com fallback na interface de login).
- `src/data/images.js`: Avatares dos personagens/NPCs.
- `src/data/tracks.js`: Trilhas musicais carregadas sob demanda (code-splitting).
- `src/styles/main.css`: Estilos da interface medieval e modais.
- `supabase_setup.sql`: Script SQL único para configurar todas as tabelas, RLS e Realtime no Supabase.
- `.env.example`: Modelo das variáveis de ambiente.

## Rodando Localmente
```bash
npm install
cp .env.example .env
# Preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env
npm run dev
```

## Build de Produção (Compatível com Vercel, Netlify, Cloudflare Pages, GitHub Pages)
```bash
npm run build
```
O resultado pronto para publicação será gerado na pasta `dist/`.
