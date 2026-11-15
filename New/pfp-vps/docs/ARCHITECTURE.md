# Arquitetura

O backend segue uma **Clean Architecture leve** com POO e injeção de dependência. A regra central: as dependências apontam "para dentro" — a lógica de negócio não conhece infraestrutura.

```
HTTP (tRPC)  →  Services  →  Domain
                   ↓            ↑
              Repositories   Providers (infra trocável)
```

## Camadas

### `config/`
`env.ts` — ponto único de leitura de `process.env`, validado com Zod. Se faltar variável, o app falha no boot com mensagem clara. Nada de segredo é logado.

### `providers/` — infraestrutura trocável (o que resolve o lock-in)
Cada provider é uma **interface** + uma **implementação concreta**:

- `ImageProvider` (interface) → `gemini/GeminiImageProvider` (Gemini direto).
- `StorageProvider` (interface) → `minio/MinioStorageProvider` (MinIO/S3).

O resto do código depende só das interfaces. Trocar Gemini por outro provedor = escrever uma nova classe; nenhuma regra de negócio muda.

### `domain/` — regras puras, sem I/O
- `PromptBuilder` — monta o prompt a partir dos filtros (puro, testável).
- `PromptSanitizer` — remove termos proibidos do prompt do usuário (com o bug de bypass do original **corrigido**).
- `AvatarHasher` — hash único por avatar.
- `ReferenceAssets` — carrega as imagens de referência do disco (elimina a dependência do `manuscdn`).
- `promptDictionaries` — os dados (dicionários de estilo/arquétipo).

### `repositories/` — acesso a dados
- `schema.ts` — schema Drizzle (só a tabela `avatars`; a `users` do OAuth foi removida).
- `AvatarRepository` — encapsula todo o acesso ao MySQL. O serviço nunca fala com o Drizzle direto.

### `services/` — orquestração (casos de uso)
- `AvatarService` — coordena o fluxo (validar → prompt → gerar → salvar no storage → persistir). Recebe **tudo por injeção**; não conhece detalhes de infraestrutura.
- `LogoCompositor` — compõe brandmarks sobre o avatar (sharp), com o storage injetado.

### `http/` — transporte fino
- `context.ts` — contexto tRPC (extrai o IP para rate limiting; sem OAuth).
- `router.ts` — routers tRPC: validam input (Zod), aplicam rate limiting e chamam o serviço. Sem lógica de negócio.
- `rateLimiter.ts` — limitador por sessão+IP (proteção de custo/abuso).
- `container.ts` — o **composition root**: o único lugar que escolhe implementações concretas e as injeta.

## Fluxo de uma geração

1. `router.generate` valida o input com Zod e passa pelo rate limiter.
2. Chama `AvatarService.generate`.
3. O serviço monta o prompt (`PromptBuilder`), escolhe a referência (`ReferenceAssets`), chama o `ImageProvider`.
4. Salva os bytes no `StorageProvider`, grava o registro via `AvatarRepository`.
5. Devolve o avatar + contadores.

Em nenhum ponto o serviço sabe que o provider é Gemini ou que o storage é MinIO — isso só é decidido no `container.ts`.

## Por que o trabalho ficou no backend

O acoplamento com a Manus, os bugs de segurança e a lógica de negócio estavam **todos no backend**. O frontend (50+ componentes de UI, `Generator.tsx`) é, na prática, independente de plataforma — precisa apenas de pequenos ajustes de conexão (ver README). Refatorar as ~21 mil linhas inteiras traria risco sem valor proporcional.
