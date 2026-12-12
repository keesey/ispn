-- Taxonomic and nomenclatural databases, and their namespaces. Resolvers follow PhyloPic's where
-- it has one. TreeBASE's taxon URLs no longer resolve, so it has none: its identifiers are kept.
INSERT INTO "taxonomic_databases" ("name", "abbreviation", "url") VALUES
  ('Catalogue of Life', 'COL', 'https://www.catalogueoflife.org/'),
  ('Global Biodiversity Information Facility', 'GBIF', 'https://www.gbif.org/'),
  ('Index Fungorum', 'IF', 'https://www.indexfungorum.org/'),
  ('International Plant Names Index', 'IPNI', 'https://www.ipni.org/'),
  ('National Center for Biotechnology Information', 'NCBI', 'https://www.ncbi.nlm.nih.gov/'),
  ('Open Tree of Life', 'OTOL', 'https://tree.opentreeoflife.org/'),
  ('Paleobiology Database', 'PBDB', 'https://paleobiodb.org/'),
  ('TreeBASE', 'TreeBASE', 'https://treebase.org/'),
  ('Tropicos', 'Tropicos', 'https://www.tropicos.org/'),
  ('World Register of Marine Species', 'WoRMS', 'https://www.marinespecies.org/'),
  ('ZooBank', 'ZooBank', 'https://zoobank.org/');
--> statement-breakpoint
INSERT INTO "taxonomic_namespaces" ("database_id", "name", "resolver")
SELECT d."id", v."name", v."resolver"
FROM (VALUES
  ('COL', 'Taxa', 'https://www.catalogueoflife.org/data/taxon/%s'),
  ('GBIF', 'Species', 'https://www.gbif.org/species/%s'),
  ('IF', 'Names', 'https://www.indexfungorum.org/Names/NamesRecord.asp?RecordID=%s'),
  ('IPNI', 'Names', 'https://www.ipni.org/n/%s'),
  ('NCBI', 'Taxonomy', 'https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?id=%s'),
  ('OTOL', 'Taxonomy', 'https://tree.opentreeoflife.org/taxonomy/browse?id=%s'),
  ('PBDB', 'Taxa', 'https://paleobiodb.org/classic/basicTaxonInfo?taxon_no=%s'),
  ('TreeBASE', 'Taxa', NULL),
  ('Tropicos', 'Names', 'https://www.tropicos.org/name/%s'),
  ('WoRMS', 'Taxa', 'https://www.marinespecies.org/aphia.php?p=taxdetails&id=%s'),
  ('ZooBank', 'Nomenclatural Acts', 'https://zoobank.org/NomenclaturalActs/%s')
) AS v ("abbreviation", "name", "resolver")
JOIN "taxonomic_databases" d ON d."abbreviation" = v."abbreviation";
--> statement-breakpoint
-- Species specifiers' links from the old RegNum, where one names a record in a namespace above:
-- NCBI Taxonomy IDs ("9606" or "NCBI:txid9606"), TreeBASE taxon IDs, and Tropicos, PBDB and
-- ZooBank URLs. uBio no longer exists and is left out, as are links to publications, sequences
-- and specimens. Where a specifier has more than one, the first in the order below. The "links"
-- column is unchanged.
WITH "candidates" AS (
  SELECT
    s."id",
    c."abbreviation",
    c."namespace",
    c."external_id",
    c."preference"
  FROM "specifiers" s
  CROSS JOIN LATERAL jsonb_array_elements(s."links") AS l ("link")
  CROSS JOIN LATERAL (VALUES
    (1, 'NCBI', 'Taxonomy',
      CASE WHEN l."link"->>'source' = 'ncbi' AND coalesce(l."link"->>'url', '') !~ '/nuccore/'
        THEN substring(l."link"->>'id' FROM '^(?:NCBI:txid)?([0-9]+)$') END),
    (2, 'Tropicos', 'Names',
      substring(l."link"->>'url' FROM '^https?://(?:www\.)?tropicos\.org/name/([0-9]+)')),
    (3, 'PBDB', 'Taxa',
      substring(l."link"->>'url' FROM '^https?://paleobiodb\.org/.*[?&]taxon_no=([0-9]+)')),
    (4, 'ZooBank', 'Nomenclatural Acts',
      translate(substring(l."link"->>'url' FROM '^urn:lsid:zoobank\.org:act:(.+)$'), '–', '-')),
    (5, 'TreeBASE', 'Taxa',
      CASE WHEN l."link"->>'source' = 'treebase' THEN l."link"->>'id' END)
  ) AS c ("preference", "abbreviation", "namespace", "external_id")
  WHERE s."kind" = 'species' AND c."external_id" IS NOT NULL
),
"chosen" AS (
  SELECT DISTINCT ON ("id") * FROM "candidates" ORDER BY "id", "preference"
)
UPDATE "specifiers" s
SET "external_namespace_id" = n."id", "external_id" = ch."external_id"
FROM "chosen" ch
JOIN "taxonomic_databases" d ON d."abbreviation" = ch."abbreviation"
JOIN "taxonomic_namespaces" n ON n."database_id" = d."id" AND n."name" = ch."namespace"
WHERE s."id" = ch."id";
