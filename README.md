# ISPN websites

Monorepo for the websites of the International Society for Phylogenetic Nomenclature (ISPN):

- **phylonames.org**: the Society site and the PhyloCode (`apps/phylonames`)
- **phyloregnum.org**: RegNum, the registration database (`apps/phyloregnum`)

See [docs/REBUILD_PLAN.md](docs/REBUILD_PLAN.md) for the plan behind this repository.

## Layout

```
apps/
  phylonames/       phylonames.org: Society pages and the static Code (Next.js, static export)
  phyloregnum/      phyloregnum.org: web app and public API (Next.js)
packages/
  ui/               design tokens, base CSS, shared header, footer, logo
  regnum-schema/    registration data model, validation, OpenAPI description
content/
  code/             text of the PhyloCode
  society/          news, literature, people, events, documents
tools/
  migrate/          one-off importers for the legacy sites
docs/               planning documents
```

## Getting started

Requires Node.js 24 (see `.nvmrc`) and pnpm (version pinned in `package.json`; `corepack enable` will pick it up).

```sh
pnpm install
pnpm dev          # phylonames on :3000, phyloregnum on :3001
```

Run one app only:

```sh
pnpm --filter @ispn/phylonames dev
```

## Commands

| Command          | What it does                              |
| ---------------- | ----------------------------------------- |
| `pnpm dev`       | Start every app in development mode       |
| `pnpm build`     | Build everything                          |
| `pnpm lint`      | Lint every workspace                      |
| `pnpm typecheck` | Type-check every workspace                |
| `pnpm check`     | Lint, type-check and build (what CI runs) |
| `pnpm format`    | Format with Prettier                      |

## Deployment

Each app deploys separately (planned: one Vercel project per app, with the root directory set to
`apps/phylonames` or `apps/phyloregnum`).

## License

MIT. See [LICENSE](LICENSE).
