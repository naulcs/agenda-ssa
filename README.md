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

### 3. Hospedagem (GitHub Pages)
1. No repositório, abra **Settings > General**, desça até **Danger Zone > Change visibility** e deixe **Public** (o Pages grátis só publica repositório público).
2. Abra **Settings > Pages**. Em **Build and deployment**, escolha **Deploy from a branch**, a branch **main**, a pasta **/ (root)**, e clique **Save**.
3. Em um ou dois minutos, o site fica em https://naulcs.github.io/agenda-ssa/ (o endereço principal hoje é https://agenda-ssa.vercel.app). Cada envio para o `main` publica de novo sozinho.
4. A imagem de compartilhar (`og:image` no `index.html`) já aponta para esse endereço. Se o site mudar de endereço, troque lá também.

Se preferir manter o repositório privado, dá para usar a Vercel: entre em https://vercel.com com a conta do GitHub, **Add New > Project**, escolha `agenda-ssa` e clique **Deploy**.

### 4. Aviso por e-mail de sugestão nova (opcional)
1. Crie uma conta grátis em https://resend.com com o **mesmo e-mail** que está na tabela `admins`.
2. No Resend, **API Keys > Create API Key** (permissão *Sending access*). Copie a chave, que começa com `re_`.
3. No Supabase, **SQL Editor > New query**, rode `select vault.create_secret('re_SUA_CHAVE', 'resend_api_key');`. A chave fica no cofre do banco, nunca no GitHub.
4. Numa consulta nova, cole o conteúdo de `supabase/aviso_email.sql` e clique **Run**.
5. Envie uma sugestão pelo site. O e-mail chega em até um minuto (olhe também o spam). Se não chegar, rode `select status_code, content from net._http_response order by created desc limit 3;` para ver a resposta do Resend.

### 5. Trava contra eventos repetidos
No SQL Editor, cole o conteúdo de `supabase/repetidos.sql` e clique **Run**. O banco passa a recusar evento ou sugestão com o mesmo nome, nas mesmas datas e no mesmo local de um evento já publicado (e sugestão igual a outra que ainda espera moderação). Nomes parecidos não são travados: o site avisa e você decide. Depois disso, não rode o `seed_verao.sql` de novo, porque os eventos dele já existem.

### Importar muitos eventos de uma vez
Na moderação, clique **Importar planilha** e escolha um arquivo CSV (Excel: *Salvar como > CSV*; Google Planilhas: *Arquivo > Fazer download > CSV*). Ali há uma planilha modelo para baixar. Colunas: `titulo` e `data` (obrigatórias), `data_fim`, `hora`, `categoria`, `local`, `bairro`, `preco`, `gratuito` (sim/não), `link`, `descricao`. Datas como `20/01/2027` ou `2027-01-20`; horários como `20h` ou `20:30`. Antes de gravar, o site mostra cada linha como nova, parecida, repetida ou com erro; só entram as novas e as parecidas que você marcar.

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
