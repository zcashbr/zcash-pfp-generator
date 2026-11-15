# PFP Generator — Backend para VPS

Backend do gerador de avatares, **desacoplado da plataforma Manus** e pronto para rodar numa VPS via Docker. Substitui os serviços proprietários da Manus por alternativas self-hosted / públicas:

| Antes (Manus) | Agora |
|---|---|
| Proxy "Forge" de geração de imagem | **API pública do Gemini** (chave própria) |
| Proxy "Forge" de storage | **MinIO** (S3-compatível, self-hosted) |
| OAuth da plataforma Manus | **Removido** — identidade = `sessionId` anônimo |
| Imagens de referência no `manuscdn.com` | **Arquivos locais** no seu storage |

---

## Pré-requisitos

- Docker e Docker Compose
- Uma **chave da API do Gemini** (https://aistudio.google.com/apikey)

## Deploy em produção (VPS)

O passo a passo completo — preparação do host, DNS/TLS, assets, backup e operação — está em **`deploy/DEPLOY.md`**. Resumo:

```bash
cp .env.example .env && chmod 600 .env   # domínio, chave do Gemini, senhas
docker compose up -d --build             # Caddy + app + MySQL; as migrations rodam sozinhas
```

O site fica em `https://SEU_DOMINIO`, a API tRPC em `/api/trpc`, o healthcheck em `/health` e as imagens em `/media`. Só o Caddy publica portas (80/443); app e banco ficam na rede interna.

> O storage padrão agora é um diretório local servido pelo Caddy (`STORAGE_DRIVER=local`). O provider S3 continua disponível com `STORAGE_DRIVER=s3`. As seções abaixo que citam MinIO/`mc` valem apenas para esse modo.

## Rodando o backend localmente (sem Docker)

```bash
cp .env.example .env   # aponte DATABASE_URL/S3_* para serviços acessíveis
npm install
npm run db:migrate
npm run dev            # hot reload
```

---

## Assets de referência (obrigatório para boa qualidade)

As imagens de referência que davam consistência de estilo aos avatares **não vêm neste pacote** (eram URLs da Manus). Você precisa colocá-las em `server/assets/references/`:

```
server/assets/references/
├── style/          # as ~10 imagens-base de estilo (*.png)
└── zepe.jpg        # a referência do mascote ZEPE
```

A referência do ZEPE está no projeto original em `assets/zepe-reference.jpg` — copie-a para `server/assets/references/zepe.jpg`. As imagens de estilo você extrai dos avatares-base que já usava.

> Se a pasta estiver vazia, a geração ainda funciona, só sem a "âncora" de estilo (o log avisa).

## Logos (brandmarks)

O picker de logos espera PNGs (fundo transparente) hospedados na base pública `LOGO_ASSETS_BASE_URL`. Com o MinIO padrão, envie-os para o prefixo `logos/` do bucket:

```bash
# exemplo usando o cliente mc do MinIO
mc alias set local http://localhost:9000 minioadmin SUA_SENHA
mc cp ./meus-logos/*.png local/pfp-avatars/logos/
```

Os nomes dos arquivos devem bater com o catálogo (ex.: `zcash-yellow.png`, `zashi.png`, `zodl-black.png`, ...). A lista completa está em `server/services/LogoCompositor.ts`.

---

## Frontend

Este pacote contém o **backend**. Para ligar o frontend original a ele, use os patches prontos em **`client-patches/`** — são ajustes mínimos (2 arquivos a substituir + limpeza opcional do OAuth). O passo a passo está em `client-patches/README.md`.

Resumo: o `Generator.tsx` já roda 100% por `sessionId` anônimo, então o OAuth da Manus já era código morto no caminho de renderização. Basta reapontar o cliente tRPC (`trpc.ts`) e remover o redirect de login (`main.tsx`).

## Comandos úteis

```bash
npm run build       # compila TypeScript para dist/
npm run start       # roda o build de produção
npm run typecheck   # checagem de tipos sem emitir
npm run db:generate # gera nova migration a partir do schema
npm run db:migrate  # aplica migrations pendentes
```

## Estrutura

Veja `docs/ARCHITECTURE.md` para a explicação das camadas e `docs/SECURITY.md` para as correções de segurança e a nota sobre o free tier do Gemini.