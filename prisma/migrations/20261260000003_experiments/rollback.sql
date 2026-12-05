-- Rollback for 20261260000003_experiments.
-- Drops only the two tables this migration created, child first.
DROP TABLE IF EXISTS "ExperimentExposure";
DROP TABLE IF EXISTS "Experiment";
