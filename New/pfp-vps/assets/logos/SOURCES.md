# Origem dos logos

Todos os PNGs desta pasta têm fundo transparente e no máximo 1024 px no maior lado.
São marcas registradas dos respectivos projetos, usadas como selos opcionais da
comunidade. Para adicionar um logo: coloque o PNG aqui (nome só com a-z, 0-9 e
hífen) e acrescente uma linha ao catálogo em `server/services/LogoCompositor.ts`.

## Brand kit da Zcash
`brandmark-*`, `secondary-brandmark-*`, `primary-logo-*`, `secondary-logo-*`
(22 arquivos): brand kit oficial da Zcash, renomeados para minúsculas com hífen.

## Comunidades e projetos (baixados dos repositórios oficiais no GitHub em 15/11/2026)

| Arquivo | Origem | Tratamento |
|---|---|---|
| `zechub-blue.png` | `ZecHub/zechub` → `ZecHubBlue.png` | reduzido de 4500 px |
| `zechub-white.png` | o mesmo arquivo | **derivado**: recolorido para branco |
| `zingo.png` | `zingolabs/zingo-mobile` → `assets/img/logobig-zingo.png` | nenhum |
| `brave.png` | `brave/brave-core` → `components/brave_welcome_ui/components/images/lion_logo.svg` | SVG convertido para PNG |
| `zodl-vertical-black.png` | `zodl-inc/zodl-android` → `ui-design-lib/.../drawable/app_logo.png` | nenhum |
| `zodl-vertical-white.png` | `zodl-inc/zodl-android` → `ui-design-lib/.../drawable-night/app_logo.png` | nenhum |
| `zodl-black.png`, `zodl-white.png` | os dois acima | recortado só o símbolo, sem o texto |
| `zodl-black-circle.png` | `zodl-inc/zodl-android` → `ui-lib/.../ironwood/drawable/ic_ironwood_zodl_logos.xml` | vetor Android convertido; só o círculo da esquerda |
| `zodl-white-circle.png` | o mesmo vetor | **derivado**: cores invertidas |

## Enviados pelo mantenedor do projeto (15/11/2026)

| Arquivo | Tratamento |
|---|---|
| `zcash-foundation.png` | bordas aparadas |
| `zkavclub-red.png` | **fundo preto removido** (alfa pelo canal vermelho; cor `#cd181d`) |
| `zkavclub-white.png` | **fundo vermelho removido** (alfa pela luminosidade; cor branca) |
| `zcash-brazil.png` | bordas aparadas; original tem só 96 px, fica borrado em escala alta |
| `vizor.png`, `vizor-horizontal.png` | bordas aparadas; o texto do horizontal é preto (some em fundo escuro) |

## Ainda faltam (do catálogo original)
Shielded Labs, Zcash en Español, Privacy is Normal e ZODL horizontal (preto e
branco). O Zashi virou Zodl em fevereiro de 2026, então foi substituído pelos
logos do ZODL.