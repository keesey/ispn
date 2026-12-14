# RegNum submission flows

The ways a registration moves through RegNum, from the submitter's first draft to a permanent
number, as a map for automated tests. Each flow cites the provisions of the _PhyloCode_ (version 6) it carries out: Article 8 and Appendix A, and the articles they rely on. See
[regnum-schema.md](regnum-schema.md) for the data model and its validation.

There are no tests yet. The last section suggests where each flow is best tested.

## The lifecycle

```
draft ──submit──▶ submitted ──register──▶ registered ──publish──▶ published
  ▲                   │  │                   │  (temporary no.)       (permanent no.)
  └──── returned ◀────┘  └──▶ rejected       └──▶ withdrawn
        (submitter revises and resubmits)
```

- **Submitters** create drafts, edit them while they are `draft` or `returned`
  (`EDITABLE_STATUSES`), and submit them. Once a name is `registered`, they can change only its
  publication.
- **Reviewers** make only the changes in `REVIEW_TRANSITIONS`: `submitted → registered |
returned | rejected`, and `registered → published | withdrawn`. Returning, rejecting and
  withdrawing need a comment; publishing needs a complete publication.
- **Numbers** are given on first registration, never reused, and made permanent on publication.

## The flows

### F1. Register a new clade name (Art. 8.1; App. A)

Sign in with ORCID, open `/submit/new` (the person signed in is the first author), save a draft,
then submit (`saveDraftAction`, `submitAction`).

Test:

- a blank or incomplete draft saves;
- submitting runs `validateRegistration` and `checkCrownClade`, and refuses if there are errors;
- when submitting fails, the draft is still saved;
- a submitted registration can't be edited;
- the limit of 50 drafts at once (`MAX_DRAFTS`);
- someone else's registration id gives "No such registration."

### F2. Register a converted clade name (Art. 9.15; App. A)

As F1, plus the preexisting name: its spelling, authors, original publication and governing code
(or "none").

Test:

- the preexisting name's authors kept the same as its publication's, unless the submitter checks
  that they differ;
- a botanical parenthetical author ("_Arctocrania_ (Endlicher 1839) Reichenbach 1841");
- people left blank removed on saving;
- "Find" in the taxonomic databases (`findTaxonomicRecords`).

### F3. Register a panclade name: a crown-based total-clade definition (Arts. 10.3–10.5)

The submitter gives the crown clade's registration number; the form looks its name up and fills
in "The total clade of the crown clade _X_", unless the submitter has written something else.

Test:

- the number must belong to a `registered` or `published` name;
- the name must be `Pan-` and the crown clade's name;
- a panclade name's definition has no qualifying clause;
- a new `Pan-` name must have a crown-based total-clade definition;
- the server checks the crown clade again on submitting.

### F4. Definitions and their specifiers (Arts. 9.4–9.13, 11; App. A)

The largest matrix: whether the specifiers suit the definition type.

| Definition type                     | Specifiers                                                                                     |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| Minimum-clade                       | At least two internal; no apomorphies                                                          |
| Minimum-crown-clade                 | At least one internal; no apomorphies                                                          |
| Maximum-clade                       | At least one internal and one external, or "extinct" as the qualifying clause for the external |
| Maximum-crown-clade                 | As maximum-clade; without externals, a warning ("all extant life"), not an error               |
| Maximum-total-clade                 | As maximum-clade                                                                               |
| Apomorphy-based, and its crown form | Exactly one apomorphy and at least one internal species or specimen                            |
| Crown-based total-clade             | None: the crown clade's registration number (F3)                                               |
| Ad hoc                              | A description of the kind of definition                                                        |

Each kind of specifier has its required fields: a species, a type specimen, a specimen that is
not a type, and an apomorphy (always internal). Crown-clade definitions are also checked for
internal specifiers that are not extant (Art. 9.11), and crown and total clades can't be extinct.

### F5. Reference phylogeny (Art. 9.13; App. A)

A publication (with its figure or tree), a URL, or an accession number with the repository's name
and URL; or, instead, a statement of the distribution of apomorphies. Several may be given in
order, the first being the primary one (Rec. 9.13B). Web addresses must be http or https.

### F6. Publication (Arts. 8.1, 9.16)

The checkbox "The work establishing this name is already published or in press", and the
publication's fields.

Test:

- importing a citation in BibTeX, RIS, CSL JSON, EndNote or NBIB (`parseCitation`);
- the date as YYYY, YYYY-MM or YYYY-MM-DD, and the disambiguating letter;
- `missingFromPublication` for each type of publication.

### F7. Same-spelling warning (App. A; Rec. 8.1B)

After saving, the form lists other registrations of a name spelled the same, ignoring case
(`findSameSpelling`). Only `submitted`, `returned`, `registered` and `published` registrations are
compared.

### F8. Review: register, return or reject (Art. 8.1; App. A)

Test:

- only reviewers reach `/review`; anyone else gets "not found";
- registering gives the next number, and two reviewers registering at once get different ones;
- each change not in `REVIEW_TRANSITIONS` fails with the error "transition";
- a return or rejection without a reason fails with the error "reason";
- the registration appears on or leaves the public pages accordingly.

### F9. Revise a returned registration (App. A)

The reviewer's comments show on `/submit`; the submitter revises and resubmits. The history
records every change.

### F10. Add or correct the publication of a registered name (Art. 8.1)

At `/submit/[id]`, a registered name's submitter sees only the publication form
(`savePublicationAction`).

Test:

- it is refused for any status but `registered`;
- the old publication is deleted when replaced;
- the public record is refreshed.

### F11. Confirm publication: the number becomes permanent (Art. 8.1)

A reviewer changes `registered` to `published`. This is refused until `missingFromPublication`
finds nothing missing. The number stays the same and becomes permanent.

### F12. Withdraw (Art. 8.2)

A reviewer changes `registered` to `withdrawn`, giving a reason. The name leaves the public pages,
and its number is not reused.

### F13. Claim an old RegNum account

Not from the Code, but it decides whose registrations are whose.

- By a link sent by email: the page says the same whether or not an account has the address; the
  link works once, for an hour; at most 5 requests a day.
- By the ORCID record: the address must be public and verified there.
- By an administrator, at `/review/accounts`.

Test that once an account is claimed, its registrations appear on `/submit`, and its drafts can
be edited.

## What the Code provides for that RegNum doesn't do yet

Questions to settle before testing these:

1. **Emendations** (Arts. 15.8, 15.9): the model and validator have them, but nothing submits
   one.
2. **Replacement names** (Art. 13.7): the model has them, but the form offers only new and
   converted names.
3. **A number issued at once** (App. A): App. A says a name submitted after its work is accepted
   gets its number immediately. RegNum always sends it through review; probably intended, but
   worth confirming.
4. **Changes at the submitter's request** (Art. 8.2): once a name is registered, its submitter
   can't change its definition or ask for it to be withdrawn; only a reviewer can withdraw it.
5. **Corrections and annotations** (Arts. 8.3–8.5; Notes 8.3.1, 8.4.1, 8.5.1): the model has
   annotations, but administrators have no way to add them.
6. **Conservation and suppression** (Arts. 15.3–15.7): nothing sets them, and `saveDraft` clears
   them on purpose.
7. **Same-definition warning** (App. A; Rec. 8.1B): only the same spelling is warned about, not
   the same definition.
8. **One month before submission for publication** (Rec. 8.1A): not checked; it could be a
   warning for reviewers.
9. **Deleting a draft**: not possible.

## Where to test each flow

- **Unit tests** (Vitest), no database: `validate.ts` (F3–F5, and the quickest place for the F4
  matrix), `parseCitation`, `species.ts`, `parseOrcid`, `reviewErrorMessage`.
- **Database tests**: `saveDraft`, `submitRegistration`, `savePublication`, `changeStatus` and the
  claim functions in `legacy.ts`, against a throwaway PostgreSQL database migrated with Drizzle.
  These cover ownership, the allowed changes of status, numbering when reviewers act at once, and
  deleting replaced publications: the heart of F1 and F8–F13.
- **End-to-end tests** (Playwright): one per flow through the pages. These need a way to sign in
  without ORCID. The pages exist only when `AUTH_ORCID_ID` and `AUTH_ORCID_SECRET` are set, so
  tests need a sign-in provider for tests only, or session cookies made with `AUTH_SECRET`.

The database tests are the place to start: that is where the workflow lives, and they don't wait
on the question of signing in. The F4 matrix can then be filled in with fixtures, made for the
purpose or taken from the 752 imported records.
