# Deploy na VPS

Roteiro para subir o PFP Generator numa VPS Linux (Ubuntu/Debian) com Docker.
Comandos como usuário de deploy com `sudo`, a partir de `New/pfp-vps/`, salvo indicação.

```
Internet ──▶ Caddy (80/443, TLS) ──▶ /            frontend estático
                                 ├─▶ /media/*     imagens no disco (só leitura)
                                 └─▶ /api, /health ──▶ app:3000 ──▶ mysql (rede interna)
                                                          └──▶ API do Gemini
```

Só o Caddy publica portas. App e MySQL não são alcançáveis de fora.

## 1. Antes de começar

- Domínio com registro A/AAAA apontando para a VPS (o Caddy emite o certificado no primeiro `up`; sem DNS, falha).
- VPS com 2 GB de RAM ou mais (MySQL + Node + build do frontend).
- Chave da API do Gemini e o **modelo de imagem vigente** — confira a página de *deprecations* e a de preços da API do Gemini. O `gemini-2.5-flash-image`, que era o padrão deste projeto, está em desligamento.

## 2. Preparar o host

```bash
# Usuário de deploy, sem login de root nem senha por SSH
sudo adduser deploy && sudo usermod -aG sudo deploy
sudo rsync -a ~/.ssh /home/deploy/ && sudo chown -R deploy:deploy /home/deploy/.ssh
# TESTE o login como "deploy" em outro terminal ANTES do próximo passo.
printf 'PermitRootLogin no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\n' \
  | sudo tee /etc/ssh/sshd_config.d/99-hardening.conf
sudo sshd -t && sudo systemctl reload ssh

# Firewall: só SSH, HTTP e HTTPS
sudo ufw default deny incoming && sudo ufw default allow outgoing
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443
sudo ufw enable

# Correções de segurança automáticas e bloqueio de força bruta no SSH
sudo apt-get update && sudo apt-get install -y unattended-upgrades fail2ban
sudo dpkg-reconfigure -plow unattended-upgrades
```

Instale o Docker Engine + plugin Compose pelo repositório oficial (docs.docker.com/engine/install).

> **Docker ignora o UFW.** Uma porta publicada com `ports:` fica aberta para a internet mesmo com o UFW negando. Por isso o compose só publica 80/443 — não adicione `ports:` a outros serviços.

## 3. Código e lockfiles

```bash
sudo install -d -o deploy -g deploy /opt/pfp
git clone <seu-repositorio> /opt/pfp && cd /opt/pfp
```

Os Dockerfiles usam `npm ci`, que exige `package-lock.json`. Se o repositório ainda não tiver os dois lockfiles, gere-os uma vez na sua máquina e faça commit:

```bash
npm install --package-lock-only                       # raiz (frontend)
(cd New/pfp-vps && npm install --package-lock-only)   # backend
```

## 4. Configuração e segredos

```bash
cd /opt/pfp/New/pfp-vps
cp .env.example .env && chmod 600 .env
openssl rand -hex 24    # rode duas vezes: MYSQL_PASSWORD e MYSQL_ROOT_PASSWORD
nano .env               # DOMAIN, ACME_EMAIL, GEMINI_API_KEY, GEMINI_IMAGE_MODEL, senhas
```

Na chave do Gemini (console do Google): restrinja a chave à *Generative Language API* e ao IP da VPS, e configure alerta de orçamento. O teto local é `RATE_LIMIT_DAILY_GLOBAL` (gasto/dia ≈ esse número × preço por imagem).

## 5. Imagens: diretório de mídia e referências

```bash
# O app roda como uid 1001 e precisa escrever aqui.
# (data/media/logos fica vazia: é só o ponto de montagem de assets/logos.)
sudo install -d -o 1001 -g 1001 data/media data/media/generated data/media/branded data/media/logos

# Os logos do seletor já vêm no repositório, em assets/logos/ (ver LogoCompositor.ts).

# Referências de estilo (entram na imagem do app no build)
cp /caminho/estilos/*.png server/assets/references/style/
cp ../../assets/zepe-reference.jpg server/assets/references/zepe.jpg

# Logo do site (hoje vem da CDN da Manus) → vira arquivo do próprio frontend
curl -fL -o ../../client/public/logo.png \
  "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/qjMeQmnPqcHddvlV.png"
```

## 6. Subir

```bash
docker compose up -d --build
docker compose ps                  # migrate deve terminar com "Exited (0)"
docker compose logs -f web app     # acompanhe a emissão do certificado
```

## 6b. VPS que já tem nginx (outro site nas portas 80/443)

Se `sudo ss -tlnp | grep -E ':(80|443)\s'` mostrar o nginx, **não** desative: ele
serve outros sites. O PFP Generator fica atrás dele:

```
Internet ──▶ nginx (80/443, TLS de todos os sites)
               ├─▶ outro-site.com
               └─▶ SEU_DOMINIO ──▶ Caddy (127.0.0.1:8080) ──▶ app
```

1. No `.env`, descomente a linha abaixo. O `DOMAIN` continua sendo o domínio do
   serviço (o app monta as URLs das imagens com ele); o `ACME_EMAIL` não é usado
   neste modo, mas precisa estar preenchido.
   ```
   COMPOSE_FILE=docker-compose.yml:deploy/compose.behind-nginx.yml
   ```
2. Suba e confira que o Caddy responde **só no localhost**:
   ```bash
   docker compose up -d --build
   curl -fsS http://127.0.0.1:8080/health          # {"status":"ok"}
   sudo ss -tlnp | grep 8080                        # deve mostrar 127.0.0.1:8080, nunca 0.0.0.0
   ```
3. Instale o bloco do nginx (veja antes onde ficam os sites:
   `ls /etc/nginx/sites-enabled /etc/nginx/conf.d`):
   ```bash
   sudo cp deploy/nginx/pfp.conf /etc/nginx/sites-available/pfp
   sudo sed -i 's/SEU_DOMINIO/pfp.seudominio.com/' /etc/nginx/sites-available/pfp
   sudo ln -s /etc/nginx/sites-available/pfp /etc/nginx/sites-enabled/pfp
   sudo nginx -t && sudo systemctl reload nginx     # o -t protege os outros sites
   ```
4. Certificado (com o DNS já apontando para a VPS):
   ```bash
   sudo certbot --nginx -d pfp.seudominio.com --redirect
   ```
   O certbot acrescenta o HTTPS ao bloco e o redirecionamento de HTTP.
5. Siga para a conferência abaixo e verifique também, **de fora da VPS**, que a
   porta 8080 está fechada: `nc -zv -w3 SEU_DOMINIO 8080`.

O nginx sobrescreve o `X-Forwarded-For` com o IP de quem conectou, o Caddy
acrescenta o do nginx e o app confia em 2 saltos (`TRUST_PROXY_HOPS=2`). Não troque
o `$remote_addr` do bloco por `$proxy_add_x_forwarded_for`: o cliente passaria a
escolher o próprio IP e o limite de uso deixaria de valer.

## 6c. Gerar com os créditos do AI Gateway (catálogo da Cloudflare)

Com `IMAGE_PROVIDER=cloudflare-catalog`, o app usa um modelo de terceiros do catálogo da Cloudflare (padrão: FLUX 3 Image Klein, ~US$ 0,01 por imagem), pago com os créditos pré-pagos do AI Gateway, sem a mensalidade do Workers Paid.

1. Em **AI → AI Gateway**, crie ou escolha um gateway, deixe **Workers AI billing = Unified billing**, carregue créditos e configure o **spend limit**.
2. No `.env`:
   ```bash
   IMAGE_PROVIDER=cloudflare-catalog
   CLOUDFLARE_AI_GATEWAY_ID=pfp-generator
   ```
   O token (`CLOUDFLARE_API_TOKEN`) precisa de **Account → Workers AI → Read**. A permissão de AI Gateway não é usada.
3. `docker compose up -d app`.

Como funciona e o que protege:
- O modelo só aceita imagens de entrada (referência de estilo, avatar a editar) **por URL**. O app as publica em `https://SEU_DOMINIO/api/input/<id aleatório>.png` só enquanto a chamada dura e as tira do ar em seguida (ver `server/http/InputImageHost.ts`). Por isso o site precisa estar no ar em HTTPS; com `localhost` o app nem sobe.
- As referências de estilo e os prompts passam a ir também para a Black Forest Labs, não só para a Cloudflare.
- A imagem pronta volta como link temporário. O app só baixa de `CLOUDFLARE_RESULT_HOSTS` (padrão `bfl.ai`), por HTTPS, sem seguir redirecionamentos e com tamanho máximo (proteção contra SSRF).
- Teste na VPS com `curl -4`: se o token tiver filtro de IP só com o IPv4, o `curl` sem `-4` sai por IPv6 e leva 401 (código 10000).

## 7. Conferir

```bash
curl -fsS https://SEU_DOMINIO/health                     # {"status":"ok"}
curl -sI  https://SEU_DOMINIO/ | grep -i -E 'strict-transport|content-security'
curl -s -o /dev/null -w '%{http_code}\n' https://SEU_DOMINIO/media/logos/brandmark-yellow.png   # 200
# De FORA da VPS — estas portas devem estar fechadas:
nc -zv -w3 SEU_DOMINIO 3000; nc -zv -w3 SEU_DOMINIO 3306
```

Depois gere um avatar pelo site, aplique um logo e edite — isso exercita Gemini, disco e banco de ponta a ponta.

## 8. Operação

| Tarefa | Comando |
|---|---|
| Atualizar | `git pull && docker compose up -d --build` (migrations rodam sozinhas) |
| Logs | `docker compose logs -f --tail=200 app` |
| Backup diário | cron: `15 3 * * * /opt/pfp/New/pfp-vps/deploy/backup.sh >> /var/log/pfp-backup.log 2>&1` |
| Restaurar banco | `gunzip -c backups/db-XXXX.sql.gz \| docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot "$MYSQL_DATABASE"'` |
| Trocar a chave do Gemini | edite `.env`, depois `docker compose up -d app` |
| Atualizar imagens base | `docker compose pull mysql && docker compose build --pull && docker compose up -d` |

- O `backup.sh` guarda os arquivos em `backups/` **na própria VPS** e apaga composições antigas de `media/branded/`. Envie os backups para fora da máquina e teste uma restauração.
- Monitore `https://SEU_DOMINIO/health` com um serviço externo de uptime e acompanhe o gasto no console do Google.
- Os limites de uso ficam em memória: reiniciar o `app` zera os contadores do dia.