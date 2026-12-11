# Agenda SSA

Guia de festas e eventos em Salvador. Site estático (HTML, CSS e JavaScript) com o Supabase guardando os eventos e as sugestões do público.

- **Agenda:** eventos por dia, com busca e filtros por dia, fim de semana, categoria, bairro e "só grátis".
- **Sugerir evento:** qualquer visitante envia, sem login. A sugestão fica pendente.
- **Moderação** (`/#admin`): login do organizador para aprovar, editar, recusar sugestões e cadastrar eventos.

## Como publicar (uma vez só, tudo gratuito)

### 1. Banco de dados (Supabase)
1. Crie uma conta em https://supabase.com e um projeto novo (região São Paulo).
2. Abra **SQL Editor > New query**, cole o conteúdo de `supabase/schema.sql`, troque `SEU_EMAIL_AQUI` pelo seu e-mail e clique **Run**.
3. Numa nova query, cole `supabase/seed_verao.sql` e clique **Run** (carrega a agenda Verão em Salvador 26/27).
4. Em **Authentication > Users > Add user**, crie seu usuário com o mesmo e-mail e uma senha (marque "Auto confirm").
5. Em **Authentication > Sign In / Providers**, desligue "Allow new users to sign up", para ninguém mais criar conta.
6. Em **Project Settings > API Keys** (ou **Data API**), copie a **Project URL** e a **publishable/anon key**.

### 2. Conectar o site
Edite `config.js` e cole a URL e a chave. Essa chave é pública por natureza; quem protege os dados são as regras do `schema.sql`.

### 3. Hospedagem (Vercel)
1. Entre em https://vercel.com com sua conta do GitHub.
2. **Add New > Project**, escolha o repositório `agenda-ssa` e clique **Deploy** (não precisa mudar nada).
3. O site fica em `agenda-ssa.vercel.app` (ou parecido). A cada alteração no GitHub, a Vercel publica de novo sozinha.
4. Com o endereço final, troque `og.png` em `index.html` (na linha `og:image`) pelo endereço completo, por exemplo `https://agenda-ssa.vercel.app/og.png`. Sem isso, o WhatsApp pode não mostrar a imagem.

## Arquivos
- `index.html`, `ui.js`: o site (estrutura e telas).
- `styles.css`: o visual. As regras dele estão em `DESIGN.md`.
- `agenda-core.js`: regras de data, busca e agrupamento, sem nada de tela.
- `tests/`: testes dessas regras. Para rodar: `node --test` (Node 20 ou mais novo, sem instalar nada).
- `favicon.svg`, `og.png`: ícone da aba e imagem que aparece ao compartilhar o link.
- `api-supabase.js`: leitura e gravação no Supabase.
- `config.js`: endereço e chave pública do Supabase.
- `supabase/schema.sql`: tabelas e regras de acesso.
- `supabase/seed_verao.sql`: agenda inicial.
- `data/verao.py`: lista da agenda inicial (gera o seed).
