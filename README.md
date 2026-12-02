# ISPN websites

Monorepo for the websites of the International Society for Phylogenetic Nomenclature (ISPN):

- **phylonames.org**: the Society site and the PhyloCode (`apps/phylonames`)
- **phyloregnum.org**: RegNum, the registration database (`apps/phyloregnum`)

See [docs/REBUILD_PLAN.md](docs/REBUILD_PLAN.md) for the plan behind this repository.

## Layout

```
apps/
  phylonames/       phylonames.org: Society pages and the Code (Next.js, statically generated)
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

Requires Node.js 24 (see `.nvmrc`) and Yarn 4 (version pinned in `package.json`; run `corepack enable` once and Yarn picks it up).

```sh
yarn install
yarn dev          # phylonames on :3000, phyloregnum on :3001
```

Run one app only:

```sh
yarn workspace @ispn/phylonames dev
```

## Commands

| Command          | What it does                              |
| ---------------- | ----------------------------------------- |
| `yarn dev`       | Start every app in development mode       |
| `yarn build`     | Build everything                          |
| `yarn lint`      | Lint every workspace                      |
| `yarn typecheck` | Type-check every workspace                |
| `yarn verify`    | Lint, type-check and build (what CI runs) |
| `yarn format`    | Format with Prettier                      |

## Deployment

Each app deploys separately (planned: one Vercel project per app, with the root directory set to
`apps/phylonames` or `apps/phyloregnum`).

## License

MIT. See [LICENSE](LICENSE).
