# Contributing

Use Node.js 24 for local development. Run `npm ci` and `npm run check`. Individual checks
are `npm run lint`, `npm run typecheck` and `npm test`. The type checker reads
strict TypeScript without emitting files. Jest runs against source. Run
`npm run build` for clean CommonJS output and declarations in `dist/`.
`npm pack` runs this build automatically.
See [local development](readme.md#local-development) for coverage refreshes.

Use the SDK v3 command mocks in `__mocks__/clients.ts` through `tests/setup.ts`.
Keep AWS mocked and credentials out of tests, logs, fixtures and workflows.
Obtain explicit approval for each deployment and confirm the account, region,
existing replication rules and rollback plan before making changes.
Update [examples](examples/) and tests when changing configuration or defaults.

Review changes to [IAM permissions](docs/iam-permissions.md) against the exact
trust principal, actions, object paths, role names and write order in the tests.
Check for shared policy overwrites and replacement of existing replication rules.
Review workflow permissions, action pins and any new secret access.

Dependabot checks npm and Actions weekly. Review SDK and permission changes
manually, including transitive lockfile changes. Keep major updates separate.
Require a clean installation and passing CI before merging dependency updates.
No automatic merging is configured by these workflows.
