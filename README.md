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

Each app is its own project in the ISPN team on Vercel, with its root directory set to
`apps/phylonames` or `apps/phyloregnum`. Pushing to `main` deploys to production.

### RegNum beta

Until launch, the `phyloregnum` project's production deployment is a public beta at
https://phyloregnum.vercel.app. Only `main` deploys (see `apps/phyloregnum/vercel.json`), and
Deployment Protection covers previews only.

- **Database:** Neon (`regnum-db`, Free plan, `iad1`) from the Vercel Marketplace, connected to
  Production only. It holds the FLMNH dump. Pages read the database at build time, so migrate it
  before pushing a schema change. Its environment variables are Sensitive, so `vercel env pull`
  leaves them empty: copy the unpooled connection string from the database's page under Storage
  in the Vercel dashboard (or from the Neon console), and pass it in without saving it:

  ```sh
  DATABASE_URL='<unpooled connection string>' yarn workspace @ispn/regnum-db db:migrate
  ```

- **Sign-in:** the beta uses the same orcid.org client as local development, with
  `https://phyloregnum.vercel.app/api/auth/callback/orcid` among its redirect URIs.
- **Email:** Resend, sending from a phylonames.org address until launch (set `RESEND_API_KEY`
  and `REGNUM_MAIL_FROM` for Production). Until they are set, the claim-by-link form is hidden. People can still claim an old account
  whose address their ORCID record lists (public and verified), and administrators can link the
  rest. `yarn workspace @ispn/migrate regnum:orcid-match <out.csv>` (with the Neon
  `DATABASE_URL`) lists ORCID records that publicly list old accounts' addresses, for
  administrators to check and link. The CSV holds private addresses: write it outside the
  repository.

At launch:

1. Freeze the old site, take a fresh dump, and rerun `db:migrate` and `regnum:import` against
   Neon. The import replaces every record, so beta submissions are lost. It keeps old accounts
   and their claims.
2. Move Neon to a paid plan for longer point-in-time recovery.
3. Replace `AUTH_SECRET` (signs out every beta session), and switch `AUTH_ORCID_ID` and
   `AUTH_ORCID_SECRET` to an orcid.org client owned by ISPN.
4. Add phyloregnum.org to the project and change its DNS. Add its Resend records and its Forward
   Email records (see the plan, section 4), and switch `REGNUM_MAIL_FROM` to a phyloregnum.org
   address.

## License

MIT. See [LICENSE](LICENSE).
