# Working on the S3 replication plugin

- `src/index.ts` exports the Serverless plugin, registers the custom schema and binds `after:deploy:deploy`.
- `src/helper.ts` orchestrates the hook and supplies AWS SDK v3 clients.
- `src/credentials.ts` adapts Serverless credentials without ambient fallback.
- `src/config.ts` validates options. `src/replication.ts` builds ordered rules without AWS.
- `src/iam.ts` writes roles and policies. `src/s3.ts` checks buckets and writes replication.
- `src/types.ts` describes shared TypeScript types. Run `npm run typecheck` after edits.
- `tests/config.test.ts` checks examples and validation. `tests/replication.test.ts` checks pure rule ordering.
- `tests/helper.test.ts` checks the resulting configuration maps with mocked AWS services.

Run `npm run build` to compile declarations and CommonJS into `dist/`.
Use CommonJS and StandardJS. Preserve compatibility with existing Serverless YAML.
Update the examples in [readme.md](readme.md) and corresponding tests whenever
configuration keys, defaults or deployment behavior change.

Install locked dependencies with `npm ci`. Keep AWS SDK calls mocked so unit tests
run offline without credentials. Never deploy without explicit authorization.

Originally `npm test` ran StandardJS, Jest with coverage and then make-coverage-badge,
rewriting both tracked files in `coverage/`.
Now use `npm test` for Jest alone or `npm run check` for lint, type checking and tests.
Run `npm run coverage:refresh` only when intentionally refreshing the tracked
summary and badge. See [local development](readme.md#local-development).

`tests/deploy.test.ts` exercises the schema and hook through a fake Serverless
instance. Configure SDK responses in tests using the shared manual mock in
`__mocks__/clients.ts`. It resets call history and responses before each test.
