"""Register the database harness; integration tests use an isolated, migrated Postgres database."""

pytest_plugins = ['tests.database']
