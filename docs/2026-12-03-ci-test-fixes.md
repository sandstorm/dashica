# CI test fixes (2026-12-03)

The ClickHouse tests failed in CI. This is what changed and why.

## Test ClickHouse 25.3.2 → 26.10.2

`docker-compose.yml`, `docker-compose.dev.yml`, `deployment/local-dev/clickhouse/Dockerfile`

Update Clickhouse since prod instances are running on 26.x

## Example data from S3 with `NOSIGN`

`deployment/local-dev/clickhouse/03_example_data_for_dashboards.sql`

26.10 refuses `s3()` with the server's own credentials. The setup script failed, and the container stops when a setup
script fails, so the tests got `connection refused`. The bucket is public: `NOSIGN` reads it without credentials.

## "Add filter" dropped computed fields ending in a number (bug)

`lib/dashboard/sql/fields.go` (`IsConstantColumn`)

`IsConstantColumn` skips constants like `'darkred' AS color`, which filter nothing. Its regular expression also
matched the end of an expression: `toUInt16(status) + 1 AS next` read as ` 1 AS next`. Such fields of SQL files were
missing from "add filter". A literal now counts only right after `SELECT` (`DISTINCT`) or a comma.

## The fields test needs a table with `timestamp`

`lib/dashboard/widget/fields_e2e_test.go`

Every filtered chart query compares `timestamp` (`lib/httpserver/time_range.go`). `system.one` has none, so the
`DESCRIBE` of the computed fields failed, and the handler answered `computed: []`, since it only logs that error. The
test uses `mv_caddy_accesslog` from the test data.

## Alert store test dates within the TTL

`lib/alerting/alert_result_store_test.go`

`dashica_alert_events` keeps an event for 365 days (`TTL`). The test wrote fixed dates from April 2025, now older than
that; 26.10 drops such rows on insert, 25.3 only on a merge. The test's dates are now a week before the run.

## `SETTINGS readonly = 0` keeps `readonly=2`

`lib/httpserver/rows_e2e_test.go`, `docs/2026-10-30-perspective.md`

The tests expected `READONLY` (164). An edited query runs inside `SELECT * FROM (<text>) LIMIT n`, and in that
subquery ClickHouse ignores the clause without an error; the query stays read-only. The tests now check that
`getSetting('readonly')` answers 2.

## Locally

The test data in `deployment/local-dev/clickhouse/test_prod_dumps/` is in Git LFS. Without `git lfs pull` the setup
scripts fail and tables such as `dashica_alert_events` are missing. After `git lfs pull` or a version change,
recreate the container: `docker compose down && docker compose up -d clickhouse`.
