# Salgueiral VTT — Guia de Configuração (Vite + Supabase)

## 1. Banco de Dados no Supabase
1. Acesse [https://supabase.com](https://supabase.com) e crie um novo projeto gratuito (região recomendada: **South America (São Paulo)**).
2. Abra **SQL Editor → New query**.
3. Cole **todo** o conteúdo de `supabase_setup.sql` e clique em **Run**.
4. Vá em **Project Settings → API** (ou **Data API / API Keys**) e copie:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon / public key**

## 2. Configurar Credenciais
- **Localmente:** crie um arquivo `.env` a partir de `.env.example`:
  ```env
  VITE_SUPABASE_URL=https://seu-projeto.supabase.co
  VITE_SUPABASE_ANON_KEY=sua-chave-anon-aqui
  ```
- **Na hospedagem (Vercel, Netlify, Cloudflare Pages, etc.):** adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` nas variáveis de ambiente do projeto.
- *(Opcional)* Também é possível colar URL e Anon Key direto no botão **"Configurar Supabase"** na tela de login.

## 3. Acessos e Permissões
- **Jogadores (`Breno`, `Antônio`, `Arthur`, `Kauã`, `Beto`):** entram clicando no nome (sem senha), criam **no máximo 1 token**, movem apenas o próprio token e não acessam ferramentas do Mestre.
- **Mestre:** entra com a senha `casaroMestre07` e tem controle completo de tokens, portas, cenas, névoa, iniciativa, trilha sonora da mesa e rolagens ocultas.
- **Rolagem de Dados:** escolha **🌐 Pública (todos veem)** ou **🔒 Oculta (só Mestre vê)** antes de rolar.
