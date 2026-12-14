# Salgueiral VTT — Plataforma RPG Casaro World

Plataforma web multiplayer em tempo real (estilo Owlbear Rodeo / Foundry VTT) construída com **Vite** + **Supabase Realtime**, pronta para deploy na **Vercel**.

## Estrutura do Projeto
- `index.html`: Ponto de entrada da aplicação Vite.
- `src/main.js`: Motor do mapa procedural, iluminação dinâmica, pathfinding, áudio posicional, rolagem de dados, iniciativa e sincronização multiplayer.
- `src/lib/supabase.js`: Cliente Supabase configurado para o projeto (com suporte a variáveis `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`).
- `src/data/images.js`: Avatares dos personagens/NPCs.
- `src/data/tracks.js`: Trilhas musicais carregadas sob demanda (code-splitting).
- `src/styles/main.css`: Estilos da interface medieval e modais.
- `vercel.json`: Configuração de build e rotas SPA para a Vercel.
- `supabase_setup.sql`: Script SQL único para configurar todas as tabelas, RLS e Realtime no Supabase.

## Rodando Localmente
```bash
npm install
npm run dev
```

## Deploy na Vercel
1. Acesse [https://vercel.com/new](https://vercel.com/new).
2. Importe o repositório `MarcoJunior1/Plataforma-RPG-Casaro-World`.
3. A Vercel detecta automaticamente o `vercel.json` (`Vite`, build `npm run build`, saída `dist`). Clique em **Deploy**.
4. *(Opcional)* Caso queira sobrescrever as chaves do Supabase por ambiente, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em **Settings → Environment Variables**.
