# Infra

No hosted services provisioned. Local Postgres via docker-compose is optional
for schema work (migrations in packages/db/migrations; check with
`npm run check:migrations`). Production hosting, database, auth, email and
domain require Eb approval and spend. Required production env names are in
.env.example; values belong in hosting secrets only.
