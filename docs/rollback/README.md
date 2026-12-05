# Rollback plan

There is no verified database backup. Every migration in this repo therefore has to be reversible on paper and in practice, and the app has to be able to run on the newer schema.

## Two kinds of rollback

**App rollback (the common case).** Every migration here is additive: it creates new tables and indexes and never alters or drops an existing column. A previous build runs unchanged on the newer schema, because it simply does not know the new tables exist. So rolling back a deploy is: redeploy the previous build, leave the schema in place. No data is lost and nothing has to be dropped under pressure.

**Schema rollback (rare, deliberate).** Only when a migration has to be undone on purpose. Each file in this directory drops exactly what its migration created, in one transaction, and also removes the row from `_prisma_migrations` so the migration can be applied again later.

## Files

| Migration | Rollback file | What it undoes |
| --- | --- | --- |
| 20261251000000_community_creator_knowledge | `20261251000000_community_creator_knowledge.sql` | drops 11 community/creator/help tables |
| 20261260000000_command_center | `20261260000000_command_center.sql` | drops 5 command-center tables |

## How each file was checked

Applying a migration and its rollback inside one transaction against the production database and then rolling the transaction back: the DDL runs for real, nothing is committed, and the schema afterwards is byte-for-byte what it was before. That is the strongest check available without a spare database.
