-- Only a converted name's preexisting name is in taxonomic databases: a new clade name or a
-- replacement name is in none but RegNum.
DELETE FROM "name_taxonomic_records"
WHERE "registration_id" IN (SELECT "registration_id" FROM "names" WHERE "type" <> 'converted');
