# IBNJS Worship

Monorepo pnpm para gestão de equipes, integrantes, repertório, escalas e cultos.

## Deploy e CI

O build de produção acontece na Vercel ou no GitHub Actions; nenhum build local é necessário. A Vercel pode gerar previews em Pull Requests e publicar em produção no merge para `main`.

Crie dois projetos apontando para este repositório:

- **ibnjs-worship-api**: Root Directory `apps/api`; habilite acesso a arquivos fora do diretório raiz. Configure `DATABASE_URL`, `DIRECT_URL`, `GOOGLE_CLIENT_ID` e `CORS_ORIGIN`. `GLOBAL_ADMIN_EMAIL` é opcional e por padrão é `andressaavarela@gmail.com`.
- **ibnjs-worship-web**: Root Directory `apps/web`. Configure `VITE_GOOGLE_CLIENT_ID`; o rewrite de `/api/*` encaminha chamadas para `https://ibnjs-worship-api.vercel.app/api/*`.

O browser usa `/api` no próprio domínio: Vite encaminha para `http://localhost:3000` localmente e a Vercel encaminha para `ibnjs-worship-api.vercel.app` em produção. Se o domínio Vercel da API for diferente, atualize `apps/web/vercel.json` e publique novamente. Para acessos diretos ao domínio da API, configure `CORS_ORIGIN` com o domínio exato da web e `http://localhost:5173`; origins Preview do projeto `ibnjs-worship-web` também são permitidas.

Os build commands e rewrites estão nos respectivos `vercel.json`. O workflow `CI` valida os pacotes em PRs e pushes para `main`. O workflow manual `Database migrations` executa `prisma migrate deploy` fora do build, usando os secrets `DATABASE_URL` e `DIRECT_URL` do GitHub.

Para o Neon, use a URL pooled em `DATABASE_URL` com `connection_limit=1` e a URL direta em `DIRECT_URL` para migrations. Armazene URLs de banco como secrets; nunca versione `.env`.

## Execução local opcional

O ambiente local não é necessário para build ou deploy. Para desenvolvimento, inicie a API em `localhost:3000`, configure `GOOGLE_CLIENT_ID` e `VITE_GOOGLE_CLIENT_ID`, e autorize `http://localhost:5173` no cliente OAuth do Google. `VITE_API_URL` pode permanecer `/api`.

## Login Google

O login usa Google Identity Services e não exige um provedor pago. No Google Cloud Console, crie um OAuth Client ID do tipo **Web application** e adicione as origens JavaScript autorizadas da web em produção e `http://localhost:5173` para desenvolvimento. Use o mesmo Client ID em `GOOGLE_CLIENT_ID` na API e `VITE_GOOGLE_CLIENT_ID` na web; o Client ID é público, não é uma chave secreta. Configure a tela de consentimento OAuth e publique o app conforme a política de acesso escolhida.

Usuários existentes podem vincular a conta Google pelo mesmo e-mail verificado. No primeiro acesso, **Criar equipe** cria uma equipe com papel de administrador; **Solicitar acesso** cria uma associação pendente na equipe escolhida com papel somente leitura. Enquanto pendente, a pessoa pode consultar a agenda, sem ver setlist/repertório. Um administrador pode aprovar como músico, bloquear ou remover a associação. Aplique também a migration `20261219030000_membership_access_and_song_files` pelo workflow manual **Database migrations**.

A conta Google verificada `andressaavarela@gmail.com` é administradora global: pode renomear/apagar equipes e gerenciar associações de todas as equipes em **Administração global**. É possível substituir esse e-mail configurando `GLOBAL_ADMIN_EMAIL` no backend.

O ID token Google fica somente em memória enquanto a aba está aberta e é validado pela API em cada requisição. Senhas não são coletadas nem armazenadas; tokens não são gravados no banco, `localStorage`, `sessionStorage` ou cookies. Ao recarregar ou fechar a aba, a pessoa precisa autenticar novamente. O banco conserva apenas o ID Google (`sub`), nome e e-mail necessários para identificar a conta.

## Repertório

Pesquise por título ou artista e alterne a ordenação alfabética A–Z/Z–A. YouTube e Spotify são campos de referência separados e opcionais; links adicionais também podem ser incluídos. Na interface, **Exportar JSON** baixa o catálogo completo no formato versionado `ibnjs-worship-song-library` (versão 1), incluindo links e cifras/partituras anexadas em base64. **Importar JSON** aceita esse formato e cadastra as músicas na equipe ativa; as músicas são enviadas uma a uma, então, se uma entrada falhar, a interface informa quantas já foram importadas.

## Estrutura

- `apps/api`: Fastify, endpoints modulares e Prisma.
- `apps/web`: React, Vite e telas por funcionalidade.
- `packages/shared`: schemas Zod e tipos usados pela API e web.

O primeiro acesso com Google pode criar uma equipe e conceder papel de administrador. Chamadas protegidas enviam o ID token Google como Bearer e a equipe ativa em `x-ministry-id`; a API verifica identidade, estado da associação e permissão em cada requisição. Arquivos de cifra/partitura PDF, DOC e DOCX são armazenados no Postgres com limite de 3 MB por arquivo; planeje a cota do banco de acordo com o uso. Verifique a disponibilidade da API em `/api/health` antes de testar o login.

## Repertório portátil

A lista pode ser pesquisada por título/artista e ordenada A–Z ou Z–A. YouTube e Spotify são referências independentes e opcionais; links adicionais também são aceitos. **Exportar JSON** inclui todas as músicas da equipe e cifra/partitura anexada em base64. O arquivo segue o formato `ibnjs-worship-song-library`, versão `1`; **Importar JSON** valida esse formato e cadastra cada música na equipe ativa. Como os arquivos são limitados a 3 MB e enviados um por requisição, a interface informa se a importação parou após algum item.
