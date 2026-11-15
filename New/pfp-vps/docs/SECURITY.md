# Segurança (AppSec / SecOps)

Registro das correções feitas na refatoração e das práticas adotadas.

## Correções de vulnerabilidades do código original

### 1. [CRÍTICO] Bypass total do sanitizador de prompt
O `sanitizeCustomPrompt` original limpava uma cópia da string mas **retornava o texto original não filtrado**:

```ts
let sanitized = customPrompt.toLowerCase();   // limpa a cópia
for (...) sanitized = sanitized.replace(...);
return allowedPrefix + customPrompt.trim();   // usa o ORIGINAL!
```

Resultado: a filtragem de termos bloqueados não tinha efeito nenhum — qualquer usuário podia injetar termos proibidos no prompt final ("teatro de segurança").
**Correção:** `PromptSanitizer` agora filtra e retorna o **texto filtrado**, com fronteira de palavra (`\b`), ordenando os termos do mais longo para o mais curto e escapando caracteres de regex.

### 2. Falta de rate limiting
Todos os endpoints eram públicos e cada geração/edição custa dinheiro de API. Sem limite → risco de abuso, DoS e esgotamento do free tier.
**Correção:** `RateLimiter` por `sessão+IP` aplicado nas operações caras (`generate`/`edit`).

### 3. Delete que mascarava falhas (IDOR-adjacent)
O `deleteAvatarById` original tinha um `try/catch` que retornava `true` mesmo quando **nada** era apagado — inclusive ao tentar apagar avatar de outra sessão.
**Correção:** `deleteOwned` só retorna `true` se `affectedRows > 0`. A verificação de posse (`sessionId`) continua no `WHERE`.

### 4. Verificação de posse em edit/undo
`AvatarService.edit` e `.undo` agora checam que o avatar pertence à sessão antes de agir, impedindo manipular avatares de terceiros passando um `id` qualquer.

### 5. Body limit de 50mb → 1mb
O Express original aceitava JSON de até 50mb globalmente — um vetor de DoS. O backend só troca JSON pequeno; reduzimos para 1mb.

### 6. Segredo fora da URL
A chamada ao provedor de imagem envia a chave no header (`x-goog-api-key`), **não** na querystring. Chaves em URL vazam em logs de acesso e históricos.

### 7. Sem port-scanning
Removido o `findAvailablePort` (que testava 20 portas). Em container a porta é fixa; escanear mascara erros de configuração.

## Práticas adotadas

- **Fail-fast de configuração:** `env.ts` valida tudo com Zod no boot; falta de variável derruba o processo com mensagem clara.
- **Validação de toda entrada:** os routers validam 100% dos inputs com Zod (enums restringem valores; strings têm limite de tamanho).
- **Container não-root:** a imagem Docker roda como `appuser` (uid 1001).
- **Banco não exposto:** no compose, o MySQL não publica portas — fica só na rede interna.
- **Segredos fora do versionamento:** `.env` está no `.gitignore`; só o `.env.example` (sem valores reais) é versionado.
- **Menos superfície:** removida toda a stack de OAuth da Manus e a tabela `users`.

## Nota importante: free tier do Gemini mudou

Em **dezembro de 2025**, o Google reduziu drasticamente (~92%) o free tier de geração de **imagem** da API Gemini; em meados de 2026 os modelos de imagem apareciam como **pagos**. Custos aproximados por imagem observados: ~US$ 0,039 (Gemini 2.5 Flash Image) ou ~US$ 0,02 (Imagen 4 Fast).

Implicações:
- **Verifique o modelo e o preço atuais** no painel do Google antes de subir em produção. O modelo é configurável via `GEMINI_IMAGE_MODEL`, justamente para trocar sem mexer no código.
- O **rate limiting** deixa de ser só anti-abuso e passa a ser **controle de custo** — ajuste `RATE_LIMIT_*` conforme seu orçamento.
- A abstração `ImageProvider` existe para permitir trocar de provedor (ou de modelo) rapidamente se a economia exigir.

> Datas/preços acima podem ter mudado. Confirme no provedor antes de decisões de custo.

## Recomendações para produção

- Coloque um **reverse proxy com TLS** (nginx/traefik/Caddy) na frente do app e do MinIO.
- Feche o **console do MinIO** (porta 9001) se não for usar.
- Troque **todas** as senhas do `.env.example`.
- Para múltiplas instâncias do app, troque o `RateLimiter` em memória por um baseado em **Redis** (a interface já isola isso).
- Faça **backup** dos volumes `mysql_data` e `minio_data`.
