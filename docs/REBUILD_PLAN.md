# ISPN Websites Rebuild Plan

Draft of 30 November 2026. High-level plan for rebuilding the three websites of the International Society for Phylogenetic Nomenclature (ISPN) in one new monorepo.

## 1. Scope and decisions

Sites in scope:

- **Society site**, phylonames.org (currently [keesey/phylonames](https://github.com/keesey/phylonames)).
- **PhyloCode**, phylonames.org/code (currently [keesey/phylocode](https://github.com/keesey/phylocode)).
- **RegNum**, phyloregnum.org (currently [FLMNH-Informatics/regnum-prod](https://github.com/FLMNH-Informatics/regnum-prod); the older [phyloregnum](https://github.com/FLMNH-Informatics/phyloregnum) repo is a stale 2017 snapshot).

Decisions made:

- One new monorepo, named `ispn`, holds all three sites.
- RegNum is rewritten from scratch. It will not remain a Ruby on Rails app.
- RegNum stack: TypeScript, Next.js, PostgreSQL.
- RegNum moves to hosting controlled by ISPN.
- RegNum keeps its own domain, phyloregnum.org.
- The Code stays inside phylonames.org. Its pages are statically generated.
- The Society site is built with Next.js as well, so both apps share one framework and one set of components.

Recommendations still to confirm:

- Host both sites on Vercel (section 4).
- Use a Git-backed CMS for Society content (section 5).

## 2. Current state

### Society site

- Built with punch (unmaintained), Bootstrap 3, and jQuery. Content is JSON in `contents/`, templates are Mustache.
- Hosted on an S3 website endpoint with Route 53 DNS. There is no HTTPS. The domain is registered at GoDaddy.
- Deployed by hand. The live site is one commit behind the repository.
- Content that changes: news (about 40 items), literature (8 categories of citations), officers, council, committees, membership types with PayPal buttons.

### PhyloCode

- About 45 hand-written HTML pages, each with the full site and Code navigation duplicated. Built with gulp 4.
- Deployed to the same S3 bucket from a local credentials file.
- Also owns `/events` and `/documents`, plus legacy redirect stubs (`art8.html` and similar) from the old phylocode.org.
- phylocode.org redirects to `http://phylonames.org/`. Like phylonames.org, it is registered at GoDaddy with DNS in Route 53. Only phylocode.org and www.phylocode.org resolve.

### RegNum

- Rails 8.1 on MySQL 8, hosted at the University of Florida, maintained by FLMNH. DNS is at GoDaddy.
- The data model dates from 2012. Authors, specifiers, and citations are serialized blobs in text columns of one `submissions` table.
- About 40 other tables exist. Many belong to an earlier normalized design or to a phenotype and ontology module; in the 2013 dump only eight tables held any rows.
- The front end is jQuery UI and Knockout.
- There is no public API. CSV, JSON, and SQL exports exist but are restricted to editors and admins.
- Registration numbers are the plain integer IDs of submissions.

### Logo palette

Taken from the PhyloCode logo SVG:

- `#08527b`: frame and wordmark. Primary color.
- `#4888ad` to `#b2eced`: gradient on the branches. Secondary colors.
- `#9cadf7`, `#ce84ef`, `#b5ffff`: the three nested clades. Accents only; too light for text.
- `#04293d`: darker shade already used in the Code stylesheet.

## 3. Monorepo

TypeScript throughout, Yarn workspaces, Turborepo, GitHub Actions for checks. Each app deploys separately.

```
ispn/
  apps/
    phylonames/       phylonames.org: Society pages and the static Code
    phyloregnum/      phyloregnum.org: web app and public API
  packages/
    ui/               design tokens, base CSS, shared header, footer, logo
    regnum-schema/    registration data model, validation, OpenAPI description
  content/
    code/             text of the PhyloCode
    society/          news, literature, people, events, documents
  tools/
    migrate/          one-off importers for all three legacy sites
```

The three old repositories are archived with a pointer to `ispn` once each site has cut over. History starts fresh in the monorepo.

## 4. Hosting

Recommendation: a new Vercel team for both apps, with a managed PostgreSQL database for RegNum.

Why Vercel over AWS:

- HTTPS, CDN, previews for every pull request, and rollbacks need no setup. On AWS these mean CloudFront, certificates, a container service, a database instance, and infrastructure code that a volunteer has to keep patched.
- Vercel builds Next.js and supports it first. Monorepos with Turborepo are a standard setup.
- Next.js and PostgreSQL are both portable, so moving to AWS or elsewhere later remains possible.

Why Vercel over Netlify:

- Netlify runs Next.js through an adapter that tends to trail new Next.js features. For a static-only site the two would be equal.
- Netlify's Pro plan lists unlimited members at the same price, which is its main advantage if many people need dashboard access.

Estimated running costs, at list prices checked 30 November 2026:

- About $35 per month, or $420 per year, with a range of $22 to $43 per month.
- Vercel Pro: $20 per month for one developer seat, including a $20 usage credit. Each further developer seat is $20 per month; viewer seats are free.
- Neon PostgreSQL for RegNum: billed by usage, about $15 per month for a small database, between $2 and $22 depending on how often it is active.
- File storage: under $1 per month.
- Free at this size: Pages CMS, Resend email (up to 100 emails a day), ORCID sign-in, the external lookup services, and GitHub for a public repository.
- Until RegNum development reaches a preview deployment, the only cost is Vercel's $20 per month.
- Not included: development and maintenance labor, and the domain registration charges, which do not change. The Route 53 charges (about $0.50 per hosted zone per month) end once DNS moves to Vercel.

To confirm before signing up:

- Whether Vercel's free Hobby tier may be used for a society's site. The estimate assumes it may not.
- That low-traffic usage stays inside Vercel's included credit. Lower the default $200 on-demand budget when creating the team.

Supporting services:

- **Database:** managed PostgreSQL (Neon through the Vercel Marketplace), with point-in-time recovery.
- **Files:** object storage for uploaded specifier images and publication copies.
- **Email:** Resend sends RegNum's account and status notifications. Forward Email (free plan) forwards role addresses such as support@phylonames.org and support@phyloregnum.org to personal inboxes. The two do not conflict: Resend's records sit on the `send.` subdomain, Forward Email's on the root.
  - Forwarding records, at the root of each domain: MX `mx1.forwardemail.net` and `mx2.forwardemail.net` (priority 0), and a TXT record `forward-email=support:<destination address>`, with further aliases separated by commas. On the free plan these records are public, so destination addresses can be read from DNS. This is accepted. Check Forward Email's current instructions, including SPF, when adding them.
  - Replying as support@ is not needed, so no paid plan.
  - phylonames.org: forwarding is set up now, in Vercel DNS. The RegNum beta sends from a phylonames.org address until cutover.
  - phyloregnum.org: its Resend and forwarding records are added when its DNS moves, at cutover. Its current MX records point to GoDaddy mail (`secureserver.net`); ask FLMNH whether any addresses there are in use before replacing them.
- **DNS:** phylonames.org and phylocode.org move from Route 53 to Vercel DNS: at GoDaddy, their nameservers change to `ns1.vercel-dns.com` and `ns2.vercel-dns.com`. Vercel can only issue the certificate for the wildcard \*.phylocode.org when it serves the domain's DNS. Before the switch, every record still in use that is not for the website is recreated in Vercel, starting from an export of each Route 53 zone. The ImprovMX mail records of phylonames.org (MX, and SPF in TXT) are not carried over: @phylonames.org email is set up again with Forward Email (see Email above). The Route 53 zones are deleted after the switch has settled. phyloregnum.org needs a DNS change by whoever controls its GoDaddy account.

## 5. Society site and PhyloCode

- Next.js, statically generated. No database and no runtime dependencies.
- Code pages become content files rendered through one layout, with the navigation generated from the table of contents.
- Every existing Code URL and anchor is preserved. The old redirect stubs become permanent HTTP redirects in the Next.js config. The Code is cited by these addresses.
- `/events` and `/documents` and all PDFs move over unchanged.
- PayPal membership buttons are kept as they are.
- www.phylonames.org is the main address. HTTP redirects to HTTPS. phylonames.org, phylocode.org, and every subdomain of phylocode.org redirect permanently to www.phylonames.org, keeping the path, so old phylocode.org links reach the legacy redirects. These are domain redirects set in the Vercel project, not in the Next.js config.

Content management:

- Editors will mostly be biologists, not software engineers. They must not need GitHub accounts or any knowledge of Git.
- A Git-backed CMS, Pages CMS, gives editors a web form for news, literature, officers and committees, events, and documents.
- Editors are invited by email and sign in without a GitHub account. The hosted service is free; the software is MIT-licensed and can be self-hosted if the service ever goes away.
- Saving commits to the repository and triggers an automatic build and deploy, typically within a couple of minutes. No developer is involved.
- Content stays as plain files in the monorepo, so switching editors later does not require a content migration.
- To test in phase 1: model the literature list and the officers list in Pages CMS and have one intended editor try it.
- Not chosen: Sveltia and Decap, which require every editor to have a GitHub account unless a separate sign-in service is added.
- Fallback if Pages CMS falls short: a database-backed CMS such as Payload inside the Next.js app. This adds a runtime dependency to the Society site.

## 6. RegNum rewrite

### Features to carry over

- Public search and public record pages for accepted names.
- Accounts with roles: user, reviewer, admin. New accounts currently need admin approval.
- Submission form: name, new or converted, authors, preexisting name details, definition type, specifiers, definition text, qualifying clause, citations, comments.
- Nine definition types, including crown and total clade variants that refer to other registered names as specifiers.
- Drafts, submission, and review: unsubmitted, submitted, returned, accepted, rejected, with status history and reviewer comments.
- Duplicate name check during submission.
- User administration.
- Lookups against outside databases while entering specifiers and reference phylogenies. The current app uses NCBI Taxonomy, TreeBASE, and the defunct uBio. See "External lookups" below for the new set.

To confirm with FLMNH before dropping:

- The phenotype, character, and ontology module.
- The opt-in and opt-out distinction between submissions and reviewers.

### Requirements from the Code

The data model is designed from [Article 8](http://phylonames.org/code/articles/8/) and [Appendix A](http://phylonames.org/code/appendices/a/), not ported from the old schema. Items that appear missing or incomplete today:

- Temporary and permanent registration numbers. A number becomes permanent when the author supplies the full publication reference and confirms the published definition matches (Art. 8.1).
- Changing or withdrawing an unpublished name at the submitter's request (Art. 8.2).
- Administrator annotations recording corrections and disagreements with the protologue (Notes 8.3.1, 8.4.1, 8.5.1).
- Warning when a name's spelling or definition matches an existing registration (Appendix A, part I).
- Status of a definition as emended, and of a name as conserved or suppressed.
- Replaced name, for replacement names.
- Contact details for each author.
- Full specifier data by kind: species, type specimen, other specimen, apomorphy, each with its required fields and governing code.

### External lookups

Sources:

- **NCBI Taxonomy:** names of extant species. Carried over.
- **TreeBASE:** reference phylogenies. Carried over.
- **GBIF:** species names with authorship and year from its taxonomic backbone, and specimen records for specimen specifiers.
- **Paleobiology Database:** fossil taxa, which NCBI covers poorly, with authorship and year.
- **Open Tree of Life:** name matching to its taxonomy, which cross-references NCBI and GBIF identifiers, and published studies as reference phylogenies.
- uBio is dropped.

Design:

- One common interface for all sources, so more can be added later.
- Requests go through RegNum's server, with caching, so the form does not depend on each service's browser access rules or rate limits.
- A lookup fills in the form; the submitter can still enter everything by hand when a source has no match or is down.
- Each specifier and reference phylogeny stores the source, identifier, and URL it was matched to. This covers the "URL of taxonomic database" fields in Appendix A, and the identifiers are returned by the API.

### File uploads

- The current app has a table for files attached to a submission's citations, meant for a PDF copy of the cited publication. Upload appears to be disabled: the upload form and the model's file handling are commented out, and FLMNH has open issues about it.
- New RegNum: images for specimen and apomorphy specifiers. Appendix A allows an image in place of a description for a non-type specimen.
- New RegNum: an optional copy of the publication, visible only to the submitter and reviewers, for checking that the published definition matches the registered one. Public records link to the publication by DOI and never serve the copy.

### Stack

- Next.js for the web interface and the API routes.
- PostgreSQL with a normalized schema: names, definitions, specifiers, citations, authors, attachments, status events, annotations.
- Schema and validation defined once in `packages/regnum-schema` and used by the forms, the API, and the generated OpenAPI description.
- Sign-in with ORCID, plus email links as a fallback. No passwords are stored.
- An audit trail for every change to a registered record.

### Open API

Not part of the initial launch: it follows once the new RegNum is live (phase 7).

- Public, read-only, versioned under `/api/v1`. No key needed for reads.
- The same names as the public pages: published names, and registered names not yet published,
  marked as such. Drafts and submissions under review stay private to their submitters and
  reviewers.
- Lookup by registration number and by name.
- Search by name, author, definition type, specifier, and governing code.
- JSON, described by an OpenAPI document with browsable documentation.
- Open to browser requests from other sites, with pagination and rate limits.
- A bulk download of all published records, regenerated on a schedule.
- Data licensed CC0 (decided December 2026), as is usual for registries.

### Migration

- FLMNH supplies a full database export, plus any uploaded citation files still on the server. There may be few or none.
- An importer in `tools/migrate` parses the serialized authors, specifiers, and citations into the new tables. Expect manual cleanup of irregular records.
- Existing registration numbers are kept exactly.
- Existing public URLs (`/search/:id`, `/name/:id`) redirect to the new record pages.
- Users re-claim their accounts by verifying the email address on file: signed in with ORCID, they ask for a one-time link sent to that address, or claim it on the account page if their ORCID record lists the address, public and verified by ORCID. The old account's submissions then become theirs. To find more, `regnum:orcid-match` looks up the old addresses in ORCID's public registry and lists candidate iDs for administrators to check. Administrators link the rest by ORCID iD at `/review/accounts` (addresses that no longer work; submitters whose old accounts were deleted). Password hashes are not carried over. See `packages/regnum-db/src/legacy.ts`.
- The cutover is rehearsed at least once against a fresh export. On the day: freeze the old site, run the import, verify counts and spot checks, switch DNS.

## 7. Phases

1. **Foundation.** Create the monorepo, tooling, and the Vercel team. Build `packages/ui` from the logo palette and prototype it on a Society page, a Code article, and a RegNum record page.
2. **Society and Code.** Migrate content, add the CMS, deploy with HTTPS, cut over phylonames.org and phylocode.org. Archive the two old repositories.
3. **RegNum design.** Confirm the feature inventory with FLMNH and the Committee on Phylogenetic Nomenclature. Finalize the schema against Appendix A. Obtain a first data export.
4. **RegNum read side.** Importer, public record pages, search. This can run on a preview address against a data snapshot while the old site stays live.
5. **RegNum write side.** Sign-in, submission form, review workflow, administrator tools, notifications.
6. **Cutover.** Migration rehearsal, user communication, DNS switch, redirects. Archive the old application.
7. **RegNum API.** API v1, its documentation, and the bulk download, after the initial launch.

Phases 2 and 3 can overlap.

## 8. Risks and open questions

- **FLMNH handover.** The plan assumes FLMNH provides the production database and the phyloregnum.org domain. The first export is needed at the start of phase 3.
- **Parallel development.** FLMNH is still actively changing the current app. Agree on a freeze date for schema changes so the importer has a fixed target.
- **Registry continuity.** RegNum is the official registry under the Code. Downtime, lost records, or changed registration numbers would affect published nomenclature. The rehearsal and verification steps exist for this.
- **Operations.** Someone at ISPN must own the Vercel team, database backups, and reviewer and admin accounts after launch.
- **Email.** Decide which role addresses besides support@ are needed, and where each forwards. See section 4.
- **Editors.** Confirm who will edit Society content and whether GitHub accounts are acceptable for them.
- **Old repository leak.** The public `phyloregnum` repo contains a 2013 database dump with four user emails and password hashes. FLMNH should remove it and reset those passwords now, independent of the rewrite.
