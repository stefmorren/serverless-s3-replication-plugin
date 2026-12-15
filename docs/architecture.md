# Deployment lifecycle

The CommonJS entry point in [index.ts](../src/index.ts) registers the custom
schema and binds `after:deploy:deploy` to `setupS3Replication` in
[helper.ts](../src/helper.ts). Each invocation runs once.

1. [config.ts](../src/config.ts) validates options before client construction.
   Empty options or empty top-level arrays return an empty map.
2. AWS SDK v3 clients use the Serverless provider's region and
   [credentials](../src/credentials.ts). Direct and nested credentials retain
   session tokens and expiration. Refresh errors and incomplete credentials
   propagate without falling back to the default AWS credential chain. [s3.ts](../src/s3.ts)
   checks single-direction sources and targets first, then the bidirectional
   list. Each HeadBucket uses the STS caller account as ExpectedBucketOwner.
   NotFound or BadRequest (including HTTP 404 or 400 without a name) skips all writes for this invocation. There is no
   polling. Deploy again when the buckets are ready. Access denial propagates.
3. [replication.ts](../src/replication.ts) builds the ordered [rules](replication-rules.md).
4. [iam.ts](../src/iam.ts) creates or reuses each [role](iam-permissions.md)
   and writes its inline policy. All role operations finish before S3 writes.
5. The plugin writes one replication configuration per source and returns
   the source map. An error stops subsequent operations. Earlier writes remain.

The hook destroys all clients it creates, including on skipped writes and failures.
