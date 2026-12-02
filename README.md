<div align="center">

# Zcash PFP Generator

Generate your own Zcash cypherpunk profile picture with AI: bold line art, black background, a golden halo and the Zcash badge on the hoodie.

🌐 **[zcashpfp.xyz](https://www.zcashpfp.xyz)**

</div>

## How it works

1. Pick the avatar's traits (archetype, hair, skin tone and so on).
2. The backend builds a prompt from your choices and sends it, together with a set of style reference images, to the Gemini image API.
3. You get a square avatar in the same style as the original Zcash Brasil collection, and can edit it a few more times.

No account is needed: each visitor is identified by an anonymous session.

## Repository layout

| Path | What it holds |
|---|---|
| `client/` | Frontend: React, Vite, Tailwind, shadcn/ui and tRPC |
| `New/pfp-vps/` | Backend for a VPS: Express + tRPC, MySQL (Drizzle), local or S3 storage, Docker |
| `New/pfp-vps/docs/` | Backend README, architecture and security notes |
| `New/pfp-vps/deploy/` | Production deploy guide (Caddy or Nginx, backups) |
| `avatar-style-guide.md` | The art style every avatar must follow |
| `DECISIONS.md` | Architecture decision records |

## Run locally

Frontend:

```bash
npm install
npm run dev
```

Backend (needs a [Gemini API key](https://aistudio.google.com/apikey)):

```bash
cd New/pfp-vps
cp .env.example .env
npm install
npm run db:migrate
npm run dev
```

To run everything with Docker, or to deploy on a VPS, follow [`New/pfp-vps/deploy/DEPLOY.md`](New/pfp-vps/deploy/DEPLOY.md).

## License

[MIT](LICENSE).

---

Made by [Zcash Brasil](https://github.com/zcashbr).
