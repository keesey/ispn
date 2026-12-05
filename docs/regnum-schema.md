# RegNum data model

The data model for the new RegNum, in `packages/regnum-schema`. It is designed from the
_PhyloCode_ (version 6), Article 8 and Appendix A, and the articles they rely on (9, 10, 11, 13,
15, 17–20). It is not a port of the old schema. This note explains the main decisions, and records
the answers to the questions raised while designing it.

- `src/model.ts`: the model as Zod schemas, with the TypeScript types inferred from them. One
  definition serves the forms, the API, and its OpenAPI description (`registrationJsonSchema()`
  turns it into JSON Schema, with descriptions citing the Code).
- `src/validate.ts`: the Code's rules. `checkRegistration` checks data from outside, first against
  the schema, then against the rules.

## What a registration number identifies

A registration number identifies a **registration**, not a name. There are two kinds:

- **Name registrations** establish a name with its definition: a new clade name, a converted
  clade name, or a replacement name (Arts. 9.1, 9.2, 13.6).
- **Emendation registrations** register a changed definition for a name that is already
  registered. Article 15.9 requires emendations to be registered. Each one records whether it is
  restricted (needs CPN approval) or unrestricted (Arts. 15.8–15.14).

Spelling does not identify anything on its own. Homonyms are separate registrations, and when two
share a publication date the lower registration number has precedence (Arts. 13.4, 14.3).

## Registration numbers and status

Article 8.1: a name submitted before publication gets a **temporary** number, which becomes
**permanent** once the work is published and the author confirms the registered definition matches
the published one. Appendix A says "accepted for publication" instead; RegNum follows Article 8.1,
as the body of the Code governs and the appendix is provisional. The temporary number itself
becomes permanent; there is one number per registration, with a `permanent` flag. Numbers of
withdrawn or rejected registrations are never reused. Existing numbers are imported unchanged.

A registration moves through these statuses: `draft` → `submitted` → (`returned` ↔ `submitted`)
→ `registered` (temporary number) → `published` (permanent number). It can also end as `rejected`,
or as `withdrawn` at the submitter's request before publication (Art. 8.2). Every change is kept
with its date, who made it, and the reviewer's comment.

**Registered and published registrations are public**, as submitted names are on the current
site; Rec. 8B expects people to be able to find registered names that may never have been
published. A registration with a temporary number is clearly marked as not yet published. Drafts,
submissions awaiting review, and returned, rejected and withdrawn registrations are private, and
so are authors' contact details.

The old site's statuses map onto these: its "submitted" names (public, awaiting approval after
publication) are `registered`; its "accepted" names are `published`.

## Names

A name has its spelling, its type (new, converted, replacement) and, if the CPN has acted on it,
its status as conserved or suppressed. Suppression of a heterodefinitional synonym can be
conditional (Arts. 15.3–15.7). That status names the CPN decision and the other names involved.

- **Converted names** carry the preexisting name: its spelling, authors, original publication,
  governing code (or "none", for names no code governs) and links to taxonomic databases
  (App. A; Art. 9.15).
- **Replacement names** carry the replaced name's registration number and citation (Art. 13.7)
  and their own nominal authors (Art. 19.3).

Spelling is checked against Article 17.1: one word, an initial capital, Latin letters only, and a
hyphen only in the permitted forms (Pan-, Apo-, Recs. 10D and 10F).

## Definitions

A definition has:

- its type: minimum-clade, maximum-clade, apomorphy-based, their crown-clade versions,
  maximum-total-clade, crown-based total-clade, directly-specified-ancestor (used by one existing
  record), or ad hoc with a description of the kind of definition, since Art. 9.4 allows
  categories beyond those it describes (Arts. 9.4–9.10);
- the verbatim text, in English or Latin (Art. 9.3);
- the optional standard abbreviated form (Rec. 9.4A);
- a qualifying clause if part of the definition (Art. 11.12);
- its specifiers;
- reference phylogenies in order, the first being the primary one, or a statement about the distribution of
  apomorphies (Art. 9.13; Rec. 9.13B).

**Specifiers** are species, specimens or apomorphies (Art. 11.1), each with the fields Appendix A
requires. A specimen is either a type specimen or another specimen:

| Kind                 | Required                                                                                  | Source                  |
| -------------------- | ----------------------------------------------------------------------------------------- | ----------------------- |
| Species              | name, author, year, governing code                                                        | Art. 11.3, App. A       |
| Specimen: type       | the species name it typifies, that name's author, year and governing code                 | Art. 11.5, App. A       |
| Specimen: not a type | repository, collection data, and a description or image or reference to a published image | Arts. 11.7–11.9, App. A |
| Apomorphy            | description                                                                               | Art. 11.1, App. A       |

Each specifier is internal or external (apomorphies are always internal; Art. 11.2), may be marked
extant or extinct for crown-clade definitions (Arts. 9.9, 9.11), and keeps links to the outside
database records it was matched to.

Two corrections to how the old RegNum stores definitions:

- **Crown-based total-clade definitions** (the _Pan-_ names) refer to a registered crown-clade
  name, not to a specifier (Arts. 10.4, 10.5). The old site stores the crown clade as a "crown"
  specifier. The model gives the definition a `crownClade` reference instead.
- **Apomorphy specifiers**: the old site stores the apomorphy and the species that has it as one
  row ("Seeds" in _Magnolia tripetala_). Under Article 11.1 these are two specifiers, the apomorphy
  and an internal species, and the model keeps them as two.

## People, publications and annotations

- **Authors** of a registration have a name and contact details: email (required for each
  author, as App. A now reads; see the proposed revision below), mailing address, phone, fax,
  home page (App. A), plus an optional ORCID. Contact details are private:
  never shown on the site or returned by the public API. Rec. 8B expects them to help people
  reach a registrant, so the administrator can use them.
- **Publications** have every element Art. 9.16 requires of a "direct and unambiguous" citation:
  authors' surnames in full and initials, year, title, journal, editors, book title, pages, and
  plate or figure. Also DOI and URL. Dates are a year or a fuller date (Art. 5), with an optional
  letter telling apart works by the same authors in the same year (the "a" of Cope 1871a).
- **Annotations** are dated administrator notes, of the kinds the Code calls for: a corrected
  definition or spelling (Notes 8.3.1, 8.4.1, 8.5.1, 18.5.1), an error in the protologue, and
  conservation or suppression (Arts. 15.3, 22.7).
- **Attachments**: images of specimens and apomorphies, which are public (with authorization for
  copyrighted images; Art. 11.9), and an optional copy of the publication, which only the submitter
  and reviewers can see.

RegNum does not record what the Code requires of a protologue but Appendix A doesn't list: the
clade's hypothesized composition (Art. 9.14) and the rationale for the choice of name (Recs. 10.1A,
10.1B). They stay in the publication.

## Validation

The schemas check the shape of the data: which fields exist, their types and allowed values. They
do not check that what the Code requires is filled in (text may be empty and governing codes
unset), so an incomplete draft still parses. For the same reason, a publication's date and
disambiguating letter are plain text in the schemas, and `validateRegistration` checks their
formats, so a mistyped one doesn't stop a draft from saving.

`validateRegistration` checks a registration against the Code and returns issues citing the
provision behind each one: errors for what an Article or a mandatory field of Appendix A requires,
warnings for Recommendations and for things a reviewer should look at. It checks:

- spelling (Art. 17.1), that a new _Pan-_ name has a crown-based total-clade definition
  (Arts. 10.3, 10.5), and that no _Pan-_ name's definition has a qualifying clause (Art. 10.5);
- the fields required for each kind of name, specifier, emendation and author;
- that the specifiers suit the definition type (Arts. 9.5–9.7, 10.4, 11.1, 11.2);
- non-extant internal specifiers of crown-clade definitions (Art. 9.11);
- a reference phylogeny or apomorphy statement (Art. 9.13);
- a full publication reference and permanent number once published (Art. 8.1).

Checks that need the whole database belong in the application: a warning when a spelling or
definition matches an existing registration (App. A, Rec. 8.1B), and that a replaced name refers
to a real registration. `checkCrownClade` checks the crown clade of a crown-based total-clade
definition once the application has looked it up by number: that it is a registered name
(Arts. 10.4, 10.5), and that a _Pan-_ name is formed from it (Art. 10.3). The submission form
and `submitRegistration` both run it.

## Checked against the existing records

`yarn workspace @ispn/migrate regnum:check` converts the 752 records in the snapshot of the
current site into this model and checks them against the schema and the rules. All of them fit the
schema. What fails the rules is missing or inconsistent data, some of it because the old site
does not show everything publicly:

- **All 752** lack authors' email addresses. The old database never recorded them (its export
  has only authors' names), so no existing record can meet App. A as written; see the proposed
  revision below.
- **518** list fewer specifiers than their definition type needs (279 maximum-clade, 239
  minimum-clade). The old site's public view shows only some specifiers; the export should be
  checked for the rest.
- **27** converted names lack the preexisting name's publication, and **15** its author (e.g.
  115, _Pan-Amphisbaenia_, which records only the code).
- **30** apomorphy specifiers have no governing code for the species, which the old form did not
  collect.
- **15** records have no reference phylogeny, and **4** have no definition text (121
  _Pan-Serpentes_, 175 _Archosauromorpha_, 241 _Nematoda_, 395 _Podargiformes_).
- **4** have a definition type that does not match their definition:
  - 32 _Convolvulaceae_ and 404 _Pan-Aves_ are labeled "Crown Based - Total Clade", but their
    definitions are minimum-clade and maximum-clade definitions;
  - 176 _Pan-Archosauria_ and 258 _Pan-Primates_ are labeled "Maximum Total Clade", but are
    defined by reference to their crown clades.
- **Governing codes** are wrong in 38 records of the old database (including drafts and
  submissions), animals marked as botanical (ICBN) and plants, algae and fungi as zoological.
  Corrections in `tools/migrate/data` fix them:
  - preexisting names of animals under the botanical code: 13 _Anthracosauria_, 44
    _Feliformia_, 199 _Siluriformes_, 238 _Chiroptera_, 257 _Xenarthra_, 278 _Cryptodira_;
  - preexisting names of algae, fungi and plants under the zoological code: 26 _Charophyta_, 35
    _Dikarya_, 55 _Labiatae_;
  - animal specifiers under the botanical code, mostly pterosaurs, dinosaurs and crocodilians:
    255, 263, 273, 329, 343, 354, 405, 407, 408, 694 _Unenlagiinia_, 700, 1030, 1032, 1033,
    1034, 1038, 1087, 1092, 1145, 1181, 1183, 1184, 1208, 1209;
  - plant, alga and fungus specifiers under the zoological code: 8 _Amorphea_, 27
    _Chlorophyta_, 37 _Discoba_, 72 _Opisthokonta_, 92 _Sar_ (_Arabidopsis_, _Neurospora_,
    _Chara_, _Chlamydomonas_).

  Ambiregnal protists are left as their authors coded them, e.g. _Monosiga_ and _Dictyostelium_
  under the ICZN, and _Opisthokonta_ itself under the botanical code, in 72.

- **3** name fields hold a whole name string, by the same authors: 847 "Thoracotremata B.
  Guinot, 1977 [L. A. Jennings et al. 2023] converted clade name", and likewise 848
  _Heterotremata_ and 849 _Potamoidea_. 847's species specifier also has the apomorphy's source
  as its authority (Guinot 1978) rather than (De Haan 1833).
- **6** names shown publicly cite their protologue as "Submitted" rather than published: 327
  _Neodobenia_, 374 _Dusignathinae_, 375 _Odobenidae_, 376 _Odobeninae_, 377 _Odobenini_, 590
  _Ankylosaurinae_. They are imported as registered with temporary numbers, and shown as not
  yet published until their publication is confirmed.
- **1** name shown as published was never published: 187 _Orbiculariae_ was registered for
  _Phylonyms_ (2020) and marked published with the rest of that volume's names, but it isn't
  in the book, nor published elsewhere as far as is known. It is imported as registered, with a
  temporary number and no publication (a correction in `tools/migrate/data`). The authors (M.
  Kuntner and I. Agnarsson) may want to withdraw it, since the group has since been found not
  to be a clade.
- **5** _Phylonyms_ chapters are cited by the book alone, without their authors, title or pages
  (73 _Orobanchaceae_, 130 _Florideophyceae_, 131 _Ahnfeltiophycidae_, 187, 265 _Bovinae_). The
  importer completes them from the records, and corrections add their pages.
- **1** published name had no publication reference: 387 _Caprimulgi_, published by Chen & Field
  (2020) with the rest of that paper's names. A correction adds the publication. (813
  _Gondwanamorpha_ and 1066 _Anhanguerinae_ have none either, but they are marked not yet
  published, so none is expected.)

These are worth sending to the Registration Committee and FLMNH before migration, since some need
a person who knows the names to fix them.

## Decisions

Questions raised in the first draft of this note, with their answers:

1. **Are names with temporary numbers public?** Yes, marked as not yet published, as on the
   current site. (First answered "no", before it was clear the current site shows them.)
2. **When does a number become permanent?** On publication (Art. 8.1).
3. **Is a temporary number kept when it becomes permanent?** Yes.
4. **Definition types:** the listed types plus ad hoc definitions, which the Code allows, though
   they may never be used in practice.
5. **Composition and rationale for the choice of name:** not recorded.
6. **Validation library:** Zod.

## Proposed revision: authors' email addresses (App. A)

_Proposed, not adopted. Nothing in RegNum depends on it: the validator applies App. A as it now
reads._

**Current text.** App. A's data fields begin: "Contact information (for each author): name\*,
mailing address, phone number, fax number, email address\*, home page URL", the asterisks marking
mandatory data. Every author's email address is therefore required.

**Proposed text.** "Contact information (for each author): name\*, mailing address, phone number,
fax number, email address, home page URL. One author must be designated the corresponding author,
and that author's email address is required\*."

**Why.**

- RegNum needs a way to reach someone responsible for a registration (Rec. 8B), not every
  co-author. One corresponding author is what journals require.
- Collecting co-authors' addresses, often without their knowledge, raises privacy concerns, and
  keeping them current is impractical.
- The old RegNum never stored authors' emails. None of the 752 existing registrations meets the
  current text, and none can be made to without contacting every author.
- App. A "may be revised more frequently than the main body of the code and without a formal
  meeting of the CPN" (App. A, introduction), so this needs no change to the Code itself.

**If adopted.**

- The data model marks one author as the corresponding author.
- The validator requires that author's email, and the others' becomes optional.
- At the cutover, a registration's corresponding author can be given the submitter's email from
  the old database's user accounts. Registrations older than those accounts would have none.

## Question for the Council: specifiers in qualifying clauses

_Open. RegNum follows the provisional reading below until the Council answers._

**Question.** Do the species, specimens, and clades named in a qualifying clause (Art. 11.12)
count as specifiers? If they do, are they internal or external? The answer decides how RegNum
records a definition's specifiers, whether Art. 11.3 requires authors and years for the species
in such clauses, and how the definition is abbreviated.

**1. Species excluded by a qualifying clause.** In "the clade originating in the most recent
common ancestor of A, B, and C, provided that it does not include Y or Z", are Y and Z external
specifiers?

The Code suggests they are, but never says so outright:

- Note 9.6.2 speaks of "a minimum-clade definition with multiple external specifiers, including
  those used in qualifying clauses".
- Art. 11.2 defines an external specifier as "a species or specimen that is explicitly excluded
  from" the clade, and allows external specifiers in minimum-clade definitions "to prevent use of
  a name under certain hypotheses", which is the purpose of a qualifying clause (Art. 11.12).
- Art. 11.12, Ex. 1 cites the excluded species with their authors and years, as Art. 11.3
  requires of specifiers, and abbreviates them like specifiers: "min ∇ (A & B & C) | ~ (X ∨ Y ∨ Z)".
- But Arts. 11.12 and 11.13 never call them specifiers, and Art. 11.13 presents external
  specifiers in a minimum-clade definition as an alternative to a qualifying clause.

RegNum's records disagreed. Six minimum-clade definitions recorded species their qualifying
clauses exclude as internal specifiers: 609 _Elasmaria_, 611 _Euhadrosauria_, 612
_Euiguanodontia_, 624 _Hypsilophodontia_, 626 _Iguanodontia_, and 643 _Pachycephalosauridae_.
Others, such as 292 _Ungulata_, 650 _Saurolophinae_, and 657 _Thescelosauridae_, listed them as
external. All are now recorded as external specifiers, which an answer of "no" would undo.

**2. Clades named in a qualifying clause.** What counts as a specifier when a clause names a clade
rather than a species? Seven registrations have clauses of this kind:

- "within _Ornithopoda_" (604 _Clypeodonta_)
- "within _Hypsilophodontidae_ or _Thescelosauridae_" (641 _Orodrominae_, 658 _Thescelosaurinae_)
- "outside _Hypsilophodontidae_ or _Thescelosauridae_" (628 _Jeholosauridae_)
- "within _Ankylosauridae_ or _Nodosauridae_" (646 _Polacanthinae_)
- "Provided it does not nest within _Azhdarchidae_ nor _Thalassodrominae_." (576 _Alanqidae_)
- "Provided it is included in _Tapejarini_ Andres et al. 2014 [Andres, 2021]." (976
  _Caiuajarina_)

Clades cannot be specifiers (Art. 11.1, Note 11.1.1). Such a clause could be read in three ways:

- **(a)** It depends on the named clade's definition. Its specifiers would act as specifiers of
  this definition too, which makes the definition change if that one does.
- **(b)** The clade name stands for some species in it, perhaps its type species, which would
  then be the specifier. Some of these records list such species as external specifiers. For
  example, 641 lists _Hypsilophodon foxii_ and _Thescelosaurus neglectus_.
- **(c)** It contributes no specifiers, and isn't allowed as written.

The Code gives no form for abbreviating these clauses either.

**Provisional reading in RegNum.** Species that a qualifying clause excludes are cited after the
rest in the abbreviated definition, in the form of Art. 11.12, Ex. 1. Clauses that name clades
are not abbreviated, and those records are unchanged until the Council answers.

## Question for the Council: panclade names with maximum-clade definitions

_Open. RegNum records these definitions as registered until the Council decides._

**Question.** Three established panclade names have maximum-clade definitions rather than
definitions that refer to their crown clades. Should their definitions be emended to the form
of Art. 10.5? If so, how?

| No. | Name | Registered definition | Crown clade in RegNum |
| --- | --- | --- | --- |
| 74 | _Pan-Amniota_ | "The largest total clade containing _Homo sapiens_ Linnaeus 1758 (_Amniota_) but not _Pipa pipa_ Linnaeus 1758 (_Pipidae_), _Caecilia tentaculata_ Linnaeus 1758, and _Siren lacertina_ Österdam 1766 (_Sirenidae_)." | _Amniota_ (7) |
| 399 | _Pan-Apodiformes_ | "The total clade containing _Apus apus_ (Linnaeus, 1758) (_Apodiformes_) but not _Caprimulgus europaeus_ Linnaeus, 1758, _Steatornis caripensis_ Humboldt, 1817, _Nyctibius grandis_ (Gmelin, 1789), _Podargus strigoides_ (Latham, 1801), and _Aegotheles cristatus_ (Shaw, 1790)." (families omitted here) | _Apodiformes_ (288) |
| 404 | _Pan-Aves_ | "The most inclusive clade containing _Vultur gryphus_ Linnaeus, 1758 (_Aves_), but not _Crocodylus niloticus_ Laurenti, 1768 (_Crocodylia_)" | _Aves_ (113) |

**Why they may be incorrect.**

- Art. 10.5 says "the definition of a panclade name is formulated through reference to its
  corresponding crown clade". It gives the forms "the total clade composed of the crown clade X
  and all extinct organisms or species that share a more recent common ancestor with X than with
  any extant organisms or species that are not members of X", and "the total clade of the crown
  clade X". The specifiers are implicit (Note 10.5.2).
- These three instead name specifiers directly. Their clades can differ from the total clades of
  the crown clades whose names they are formed from. That happens when an extant species outside
  the crown clade is closer to it than the external specifiers are. Two examples:
  - _Pan-Aves_ excludes only _Crocodylus niloticus_.
  - _Pan-Apodiformes_ excludes only five caprimulgiform species.
- The _Pan-Aves_ definition doesn't say it names a total clade: "the most inclusive clade".
- Art. 10.3 says panclade names "may only be used to designate total clades". Note 10.3.1 says
  some panclade names are preexisting names.

**How they might be emended.** Rewriting each one as "the total clade of the crown clade X"
changes its definition type, from maximum-clade to one defined by reference to a crown clade. An
unrestricted emendation must keep the same definition type (Art. 15.11). This would therefore be
a restricted emendation (Art. 15.10), which needs approval by the CPN (Art. 22). Alternatively, the
Council may decide that Art. 10.5 makes these definitions invalid as registered. In that case,
RegNum could record the corrected definitions without an emendation.

**Related.** Two other published records had the Art. 10.5 wording but were recorded with the
wrong type: 176 _Pan-Archosauria_ and 258 _Pan-Primates_. RegNum has corrected those as data
errors.

## Question for the Council: genera cited in place of species

_Open. RegNum records the type species as the specifiers until the Council decides._

**Question.** Several definitions cite genera or other clades where specifiers would go. Does a
definition that cites a genus thereby cite its type species as a specifier? Or does it lack that
specifier?

**The cases.** RegNum 415, _Panhynobia_ (Jia, Anderson & Gao 2021):

> "The largest total clade containing _Neimengtriton daohugouensis_, com. nov. (Middle Jurassic);
> _Linglongtriton daxishanensis_ (Late Jurassic); and _Liaoxitriton zhongjiani_, _Nuominerpeton
> aquilonaris_, and _Regalerpeton weichangensis_ (all Early Cretaceous) and _Hynobius_ (extant),
> but not _Andrias_ (extant) and _Cryptobranchus_ (extant)."

Its only extant reference points are the genera _Hynobius_, _Andrias_ and _Cryptobranchus_.
RegNum records their type species as its specifiers, with the definition left as published:

- internal: _Hynobius nebulosus_ Temminck & Schlegel 1838
- external: _Andrias japonicus_ Temminck 1836
- external: _Cryptobranchus alleganiensis_ (Daudin 1803)

RegNum 559, _Neostrombini_ (Liverani, Dekkers & Maxwell 2021), is a second case:

> "The clade has the characteristics outlined in the diagnosis, and contains _Canarium_
> Schumacher, 1817, _Maculastrombus_ n. gen., _Neostrombus_ n. gen., _Tridentarius_ Kronenberg
> and Vermeij, 2002 and _Terestrombus_ Kronenberg and Vermeij, 2002 and taxa more closely related
> to them than other members of _Strombidae_ Rafinesque, 1815."

It cites no species at all. RegNum records as its internal specifiers the type species that the
same protologue gives for the five genera, in the genera's own definitions, in their combinations
with those genera:

- _Canarium urceus_ (Linnaeus 1758) (_Canarium_)
- _Maculastrombus maculatus_ (Sowerby II 1842) (_Maculastrombus_)
- _Neostrombus fusiformis_ (Sowerby II 1842) (_Neostrombus_)
- _Tridentarius dentatus_ (Linnaeus 1758) (_Tridentarius_)
- _Terestrombus fragilis_ (Röding 1798) (_Terestrombus_)

If the genera don't stand in for their type species, it has no specifiers.

_Neostrombinae_ (567) and _Neoaligerinae_ (568) (Maxwell & Rymer 2021, _The Festivus_ 53(1): 47)
go further: they cite tribes, and each excludes the other subfamily. Neither names a species.
RegNum records as their internal specifiers those of the tribes they cite (_Dolomenini_ and
_Neostrombini_; _Aligerini_ and _Persististrombini_). As external specifiers it records the
species of the submitter's abbreviation for _Neostrombinae_, "Strombus pulchellus & Strombus
fusiformis ~ Strombus gallus". This raises the same question for tribes as for genera. It also
brings in two extinct species, _Antestrombus chipolanus_ and _Edpetuchistrombus aldrichi_, as
internal specifiers of a minimum-crown-clade definition. Its exclusion of
"other members of _Strombidae_" is a separate question (below).

**The provisions.**

- Art. 11.1: "Specifiers are species, specimens, or apomorphies".
- Note 11.1.1: "subordinate clades cannot be specifiers". But they "may be cited … to clarify the
  phylogenetic position" of a specifier.
- Art. 11.10 already ties a genus name to its type species, for a clade name based on the genus.
  It requires that type species as an internal specifier. That supports reading a cited genus as
  its type species. But the Article doesn't say a genus name may stand in for the species.

**What the answer decides.**

- If a genus implicitly cites its type species, the definition has its specifiers. Then RegNum's
  record is right.
- If it doesn't, the definition has no extant specifiers, and only one internal (_Hynobius_). It
  would need emending.
- The five fossil species are cited without authorities. RegNum records them as internal
  specifiers, with the authorities from the protologue's references.

**Related.** _Panhynobia_ isn't a panclade name in the sense of Art. 10.3, which would be
"Pan-Hynobia". Its definition is a maximum-total-clade definition.

## Question for the Council: _Neostrombini_, defined by excluding its own family

_Open. RegNum records the definition as a minimum-clade definition until the Council decides._

**Question.** Is the definition of _Neostrombini_ (RegNum 559) valid? If not, how should it be
corrected?

> "The clade has the characteristics outlined in the diagnosis, and contains _Canarium_
> Schumacher, 1817, _Maculastrombus_ n. gen., _Neostrombus_ n. gen., _Tridentarius_ Kronenberg
> and Vermeij, 2002 and _Terestrombus_ Kronenberg and Vermeij, 2002 and taxa more closely related
> to them than other members of _Strombidae_ Rafinesque, 1815."
> (Liverani, Dekkers & Maxwell 2021, _The Festivus_ 53(1): 28)

**Why it may be invalid.**

1. It excludes a clade, "other members of _Strombidae_", in place of external specifiers. Under
   Art. 11.2, an external specifier is a species or specimen. Note 11.1.1 says subordinate
   clades can't be specifiers, and the same reasoning applies to a family.
2. _Neostrombini_ is a subclade of _Strombidae_. Read literally, the clade of taxa closer to the
   five genera than to members of _Strombidae_ excludes the genera themselves, so it is empty.
   The authors evidently meant the other members of _Strombidae_ outside _Neostrombini_.
3. Its wording ("taxa more closely related to them than …") is that of a maximum-clade
   definition, but it names no external species. RegNum records it as a minimum-clade definition
   of the five genera's type species. That is the only form its specifiers support, though it is
   probably not what the authors meant.

**What correcting it would take.** A maximum-clade definition needs external specifiers. Picking
them means choosing species of _Strombidae_ outside _Neostrombini_, which the protologue doesn't
name. RegNum hasn't made that choice. It could be done by an emendation, which would be a
restricted emendation if the definition type changes (Arts. 15.10, 15.11).

**Another case.** _Neostromboidae_ (565), as Maxwell & Rymer 2021 quote it from Maxwell et al.
2019, contains "taxa more closely related to _Strombus pugilis_ Linné, 1758 (_Strombidae_),
_Terebellum terebellum_ (Linné, 1758) (_Seraphsidae_) and _Tibia fusus_ (Linné, 1758)
(_Rostellariidae_) than _Struthiolariidae_ Gabb, 1868 and _Aporrhaidae_ Gray, 1850". It excludes
two families and no species. RegNum records it provisionally as a maximum-crown-clade definition
(see "the definition type of _Neoaligerinae_", below). For now, it records as external specifiers
the type species of the families' type genera: _Struthiolaria nodulosa_ Lamarck 1816
(_Struthiolariidae_) and _Aporrhais quadrifidus_ da Costa 1778 (_Aporrhaidae_). Without them, a
maximum-crown-clade definition would name the crown clade of all extant life, as _Biota_'s does.

**Related.** Its internal specifiers are genera, cited in place of their type species: see
"genera cited in place of species", above.

## Question for the Council: _Neostrombini_ and its registration number

_Open. RegNum records it as published until the Council decides._

**Question.** Is _Neostrombini_ (RegNum 559) established? Its protologue (Liverani, Dekkers &
Maxwell 2021, _The Festivus_ 53(1): 26–43) doesn't cite a registration number. The article
doesn't mention RegNum or registration anywhere.

**The provisions.** To be established, a name must "be registered as provided for in Article 8,
and the registration number be cited in the protologue" (Art. 7.2(e)). The registration number is
among what the protologue must include (Art. 7.2(g)).

**Other names.** The same article is the protologue of _Neostrombus_ (562), _Terestrombus_ (563)
and _Tridentarius_ (564), and probably of _Maculastrombus_ (561), whose citation lacks its DOI.
They would share the problem.

Maxwell & Rymer 2021 (_The Festivus_ 53(1): 44–51, doi 10.54173/f531044), in the same issue,
doesn't cite registration numbers either. It is the protologue of _Neostrombinae_ (567) and
_Neoaligerinae_ (568), and RegNum cites it for _Strombidae_ (566) and _Neostromboidae_ (565).
For _Neostromboidae_ it quotes the "Original Definition" of Maxwell et al. 2019, so its
protologue may be that earlier work.

RegNum hasn't checked the third _Festivus_ article in which these authors named clades (doi
10.54173/F533192, 25 more names).

**If it isn't established.** RegNum would take these records back to registered, with temporary
numbers, as it has for other names registered for a work they never appeared in (Arts. 7.2,
8.1). The authors could then establish the names in a new publication that cites the numbers.

**Related.** Its definition may also be invalid: see "_Neostrombini_, defined by excluding its
own family", above.


## Question for the Council: the definition type of _Neoaligerinae_

_Open. RegNum records it provisionally as a maximum-crown-clade definition._

**Question.** Which type of definition is that of _Neoaligerinae_ (RegNum 568), and of seven similar
ones?

> "Contains all recent taxa of the most common ancestors of _Aligerini_ Maxwell, Dekkers, Rymer and
> Congdon, 2020 and _Persististrombini_ Maxwell, Dekkers, Rymer and Congdon, 2020 and does not
> include those ancestors more closely related to members of _Neostrombinae_ n. subfam. (Figure 4)."
> (Maxwell & Rymer 2021, _The Festivus_ 53(1): 47)

It can be read two ways:

- **Maximum-crown-clade.** The crown clade of the tribes' members, excluding everything closer to
  _Neostrombinae_. "Does not include those ancestors more closely related to …" reads as the
  exclusion of a maximum-clade definition (Art. 9.10).
- **Minimum-crown-clade with a qualifying clause.** "All recent taxa of the most common ancestors"
  of the two tribes is a minimum-crown-clade definition (Art. 9.9). The exclusion of
  _Neostrombinae_ would then be a qualifying clause, so the name doesn't apply if the clade
  includes it (Art. 11.12).

The two can name different clades. The minimum crown clade of the tribes may be smaller than the
maximum crown clade.

RegNum records it as a maximum-crown-clade definition for now. It was submitted as a
minimum-crown-clade definition. So were five others from the same authors, which RegNum also
records provisionally as maximum-crown-clade definitions:

- _Neostrombinae_ (567): "Contains all recent and ancestors of … and does not include those
  ancestors more closely related to members of _Neoaligerinae_".
- _Maculastrombus_ (561), _Neostrombus_ (562), _Terestrombus_ (563) and _Tridentarius_ (564):
  "contains [its type species] and taxa more closely related to it than to other members of the
  _Neostrombini_". These don't say "recent", so they could also be maximum-clade definitions.
- _Neostromboidae_ (565) and _Strombidae_ (566): "contains taxa more closely related to [species]
  than to [others]". These don't say "recent" either. _Neostromboidae_ excludes only families,
  so RegNum records the type species of their type genera as its external specifiers (see
  "_Neostrombini_, defined by excluding its own family").

**Related.** Both definitions cite clades in place of species, and their protologue cites no
registration numbers: see the items above.

## Question for the Council: the qualifying clause of _Neoclavifera_

_Open. RegNum records the qualifying clause as registered._

**Question.** Does the qualifying clause of _Neoclavifera_ (RegNum 753) contradict itself? If so,
how should it be read?

The definition is apomorphy-based. Its apomorphy is the "secondary olistheter" (a locking
mechanism in the female ovipositor), as exhibited by _Dolichopoda linderi_ and _Homogryllacris
artinii_. Its qualifying clause:

> "The name _Neoclavifera_ shall be considered as invalid as that of a taxon if it occurs that
> (i) the defining character state was acquired by the cladotypes / specifiers convergently,
> (ii) the defining character state is a plesiomorphy, (iii) the cladotypes / specifiers belong
> to a single species and/or (iv) the defining character state does not occur in the specifiers
> (unless it is secondarily lost)."

**The apparent contradiction.** Condition (iv) excepts a specifier that has secondarily lost the
defining character state. But a specifier that has lost it shows the state's absence, which is
the plesiomorphic condition, and condition (ii) makes the name invalid if the defining state is a
plesiomorphy. If a specifier is found to lack the olistheter through secondary loss, it is
unclear which condition governs, or whether the name applies.

**Related.** Art. 11.12 allows qualifying clauses that specify conditions under which a name
doesn't apply. Art. 9.7 describes apomorphy-based definitions.
