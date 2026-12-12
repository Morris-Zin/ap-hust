-- Autosave rewrites attempts.answers many times per attempt. Leave free space
-- in each page so those updates stay HOT (no index writes), and vacuum the
-- table more eagerly so dead row versions do not pile up during busy exams.
alter table attempts set (
  fillfactor = 80,
  autovacuum_vacuum_scale_factor = 0.02,
  autovacuum_analyze_scale_factor = 0.05
);
