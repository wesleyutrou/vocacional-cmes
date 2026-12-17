# Vocacional CMES

Sistema da Pastoral Vocacional dos Carmelitas Mensageiros do Espírito Santo.
Gratuito: Supabase (banco e login) + GitHub Pages (hospedagem).

## O que tem

- **Inscrição pública** (`#/inscricao`): a Ficha 1 em formato de conversa, uma pergunta por vez; o jovem envia a foto e a pré-triagem é automática (idade 17–32, ensino médio, vocação regressa).
- **Pré-ficha por link único** (`#/pre-ficha/...`): confirmação de presença, comprovante, chegada e como vai chegar (com vídeo-guia), dados objetivos e termo LGPD.
- **Acompanhador**: boas-vindas do dia, iniciar atendimentos, meus vocacionados, histórico, presença, folha (foto ou leitura por voz bloco a bloco), verificação dos blocos em branco e alertas.
- **Gestão (Frei Douglas e Frei Alex)**: triagem com Aprovar ou Não aprovar abrindo o WhatsApp com a mensagem pronta, distribuição entre acompanhadores, observações, impressão da folha frente e verso, calendário e números do processo.
- **Administrador**: equipe, calendário e números, sem acesso ao conteúdo das fichas.

## Passo a passo para colocar no ar

### 1. Supabase
1. Crie um projeto na região **South America (São Paulo)**.
2. Abra **SQL Editor › New query**, cole todo o arquivo `supabase/schema.sql` e clique em **Run**.
3. Em **Authentication › Sign In / Providers**, desligue **Allow new users to sign up** (só o administrador convida pessoas).
4. Em **Authentication › URL Configuration**, coloque em **Site URL** o endereço do app, por exemplo `https://wesleyutrou.github.io/vocacional-cmes/`, e adicione o mesmo endereço em **Redirect URLs**.

### 2. GitHub
1. Em **Settings › Secrets and variables › Actions**, crie dois segredos:
   - `VITE_SUPABASE_URL` = Project URL do Supabase
   - `VITE_SUPABASE_ANON_KEY` = chave **anon public** do Supabase
   (Nunca use a chave `service_role`.)
2. Em **Settings › Pages**, em **Source**, escolha **GitHub Actions**.
3. Qualquer envio para a branch `main` publica o app. A tarefa **Manter o Supabase ativo** roda todo dia sozinha.

### 3. Primeiro acesso (administrador)
1. No Supabase, **Authentication › Users › Invite user** com o seu e-mail. Abra o link recebido e crie a senha.
2. No **SQL Editor**, rode (trocando o e-mail):
   ```sql
   update public.profiles set papel = 'admin', ativo = true, nome = 'Frei Wesley'
   where id = (select id from auth.users where email = 'SEU-EMAIL@exemplo.com');
   ```
3. Convide os freis do mesmo jeito. Depois, no app, aba **Equipe**, defina nome, papel (Acompanhador, Superior, Secretário) e marque **Acesso liberado**.

### 4. Ajustes da pastoral
Edite `src/lib/config.js`: WhatsApp vocacional, chave PIX, links dos vídeos de chegada (YouTube não listado), textos das mensagens e os 9 blocos da conversa.

### 5. WhatsApp e site
- **Mensagem de saudação** do WhatsApp Business: coloque o link `https://SEU-ENDERECO/#/inscricao`.
- **Site**: na página de vocação, um botão "Quero fazer o discernimento" com esse link, ou a ficha embutida:
  ```html
  <iframe src="https://SEU-ENDERECO/#/inscricao" style="width:100%;min-height:1600px;border:0" title="Inscrição vocacional"></iframe>
  ```

## Site de apresentação (`site/`)
Landing page da Pastoral Vocacional com a montanha e a trilha animadas (feita sobre o kit Trilha). É publicada junto com o app em `https://SEU-ENDERECO/site/` e todos os botões levam à inscrição.
- Textos: `site/index.html`. O que ainda falta da pastoral está marcado como `[preencher]`.
- Testar: `cd site && npm install && npm run dev`.
- Cenário novo inspirado na Subida do Monte Carmelo: `site/receitas/LEIA.md`.

## Privacidade (LGPD)
- As regras de acesso ficam no próprio banco: cada acompanhador vê só os seus vocacionados; superior e secretário veem todos; o administrador não lê as fichas.
- Fotos, comprovantes e folhas ficam em armazenamento privado.
- O código é público; os dados não. Nenhuma senha ou chave secreta fica no código.

## Para testar no computador
```bash
cp .env.example .env.local   # preencha a URL e a chave anon
npm install
npm run dev
```
