# IBNJS Worship

Monorepo pnpm para gestão de ministérios, integrantes, repertório, escalas e cultos.

## Deploy e CI

O build de produção acontece na Vercel ou no GitHub Actions; nenhum build local é necessário. A Vercel pode gerar previews em Pull Requests e publicar em produção no merge para `main`.

Crie dois projetos apontando para este repositório:

- **louveapp-api**: Root Directory `apps/api`; habilite acesso a arquivos fora do diretório raiz. Configure `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_ID` e `CORS_ORIGIN`.
- **louveapp-web**: Root Directory `apps/web`. Configure `VITE_API_URL` com a URL pública da API, incluindo `/api`, e `VITE_GOOGLE_CLIENT_ID`.

No projeto da API, configure `CORS_ORIGIN` com a URL exata do domínio de produção da web. Em deployments Preview, a API também aceita origens do projeto `louveapp-web` no domínio `vercel.app`.

Os build commands e rewrites estão nos respectivos `vercel.json`. O workflow `CI` valida os pacotes em PRs e pushes para `main`. O workflow manual `Database migrations` executa `prisma migrate deploy` fora do build, usando os secrets `DATABASE_URL` e `DIRECT_URL` do GitHub.

Para o Neon, use a URL pooled em `DATABASE_URL` com `connection_limit=1` e a URL direta em `DIRECT_URL` para migrations. Armazene variáveis de produção como secrets; nunca versione `.env` nem reutilize `JWT_SECRET` entre ambientes.

## Execução local opcional

O ambiente local não é necessário para build ou deploy. Se for útil para desenvolvimento, instale pnpm 9, copie `.env.example` para `.env`, execute `docker compose up -d`, `pnpm install`, `pnpm db:generate`, `pnpm db:migrate` e `pnpm dev`. Crie também `apps/web/.env.local` com `VITE_API_URL=http://localhost:3000/api`.

## Login Google

O login usa Google Identity Services e não exige um provedor pago. No Google Cloud Console, crie um OAuth Client ID do tipo **Web application** e adicione as origens JavaScript autorizadas da web em produção e `http://localhost:5173` para desenvolvimento. Use o mesmo Client ID em `GOOGLE_CLIENT_ID` na API e `VITE_GOOGLE_CLIENT_ID` na web; o Client ID é público, não é uma chave secreta. Configure a tela de consentimento OAuth e publique o app conforme a política de acesso escolhida.

Usuários existentes podem vincular a conta Google pelo mesmo e-mail verificado. No primeiro acesso, selecione **Criar ministério**, informe o nome do ministério e continue com Google; a conta será criada como administradora. A migration `20261219010000_google_auth` torna a senha opcional para contas Google e registra o identificador Google. Aplique-a com o workflow manual **Database migrations** antes de habilitar o login em produção.

## Estrutura

- `apps/api`: Fastify, endpoints modulares e Prisma.
- `apps/web`: React, Vite e telas por funcionalidade.
- `packages/shared`: schemas Zod e tipos usados pela API e web.

O registro cria o primeiro ministério e concede papel de administrador ao usuário. Chamadas protegidas enviam o JWT como Bearer e o ministério ativo em `x-ministry-id`; a API verifica a associação e a permissão em cada requisição.
