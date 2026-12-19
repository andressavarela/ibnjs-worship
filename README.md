# IBNJS Worship

Monorepo pnpm para gestão de ministérios, integrantes, repertório, escalas e cultos.

## Deploy e CI

O build de produção acontece na Vercel ou no GitHub Actions; nenhum build local é necessário. A Vercel pode gerar previews em Pull Requests e publicar em produção no merge para `main`.

Crie dois projetos apontando para este repositório:

- **ibnjs-worship-api**: Root Directory `apps/api`; habilite acesso a arquivos fora do diretório raiz. Configure `DATABASE_URL`, `DIRECT_URL`, `GOOGLE_CLIENT_ID` e `CORS_ORIGIN`.
- **ibnjs-worship-web**: Root Directory `apps/web`. Configure `VITE_GOOGLE_CLIENT_ID`; o rewrite de `/api/*` encaminha chamadas para `https://ibnjs-worship-api.vercel.app/api/*`.

O browser usa `/api` no próprio domínio: Vite encaminha para `http://localhost:3000` localmente e a Vercel encaminha para `ibnjs-worship-api.vercel.app` em produção. Se o domínio Vercel da API for diferente, atualize `apps/web/vercel.json` e publique novamente. Para acessos diretos ao domínio da API, configure `CORS_ORIGIN` com o domínio exato da web e `http://localhost:5173`; origins Preview do projeto `ibnjs-worship-web` também são permitidas.

Os build commands e rewrites estão nos respectivos `vercel.json`. O workflow `CI` valida os pacotes em PRs e pushes para `main`. O workflow manual `Database migrations` executa `prisma migrate deploy` fora do build, usando os secrets `DATABASE_URL` e `DIRECT_URL` do GitHub.

Para o Neon, use a URL pooled em `DATABASE_URL` com `connection_limit=1` e a URL direta em `DIRECT_URL` para migrations. Armazene URLs de banco como secrets; nunca versione `.env`.

## Execução local opcional

O ambiente local não é necessário para build ou deploy. Para desenvolvimento, inicie a API em `localhost:3000`, configure `GOOGLE_CLIENT_ID` e `VITE_GOOGLE_CLIENT_ID`, e autorize `http://localhost:5173` no cliente OAuth do Google. `VITE_API_URL` pode permanecer `/api`.

## Login Google

O login usa Google Identity Services e não exige um provedor pago. No Google Cloud Console, crie um OAuth Client ID do tipo **Web application** e adicione as origens JavaScript autorizadas da web em produção e `http://localhost:5173` para desenvolvimento. Use o mesmo Client ID em `GOOGLE_CLIENT_ID` na API e `VITE_GOOGLE_CLIENT_ID` na web; o Client ID é público, não é uma chave secreta. Configure a tela de consentimento OAuth e publique o app conforme a política de acesso escolhida.

Usuários existentes podem vincular a conta Google pelo mesmo e-mail verificado. No primeiro acesso, selecione **Criar ministério**, informe o nome do ministério e continue com Google; a conta será criada como administradora. Aplique as migrations `20261219010000_google_auth` e `20261219020000_google_only_auth` pelo workflow manual **Database migrations** antes de habilitar o login em produção.

O ID token Google fica somente em memória enquanto a aba está aberta e é validado pela API em cada requisição. Senhas não são coletadas nem armazenadas; tokens não são gravados no banco, `localStorage`, `sessionStorage` ou cookies. Ao recarregar ou fechar a aba, a pessoa precisa autenticar novamente. O banco conserva apenas o ID Google (`sub`), nome e e-mail necessários para identificar a conta.

## Estrutura

- `apps/api`: Fastify, endpoints modulares e Prisma.
- `apps/web`: React, Vite e telas por funcionalidade.
- `packages/shared`: schemas Zod e tipos usados pela API e web.

O primeiro acesso com Google pode criar o ministério e concede papel de administrador. Chamadas protegidas enviam o ID token Google como Bearer e o ministério ativo em `x-ministry-id`; a API verifica a identidade, associação e permissão em cada requisição. Verifique a disponibilidade da API em `/api/health` antes de testar o login.
