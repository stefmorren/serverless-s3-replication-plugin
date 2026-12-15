# Serverless S3 replication plugin
[![serverless](http://public.serverless.com/badges/v3.svg)](http://www.serverless.com)
![Coverage Status](https://raw.githubusercontent.com/stefmorren/serverless-s3-replication-plugin/main/coverage/badge.svg?branch=master)

This is a serverless plugin to easily setup replications between AWS S3 buckets. The plugin allows you to set up single direction and/or bidirectional replication.

The plugin checks buckets once after deployment. A missing bucket skips all
writes until a later deployment. Each source gets a role by default.
**Existing replication rules can be replaced.** The plugin writes the complete
configuration without first reading it.

See the [deployment lifecycle](docs/architecture.md), [rule ordering and validation](docs/replication-rules.md)
and [IAM permissions](docs/iam-permissions.md). YAML examples cover
[single direction](examples/single.yml), [bidirectional](examples/bidirectional.yml),
[hybrid](examples/hybrid.yml) and [role prefix override](examples/prefix.yml).

## Install
**Breaking change in 2.0.0** — Run the Serverless CLI on Node.js 22.13.0 or newer.
Upgrade local and CI environments before installing v2. No YAML changes are required.
The package includes compiled CommonJS and TypeScript declarations.

`npm install --save-dev serverless-s3-replication-plugin`

## Usage
1. Configure the plugin in your `serverless.yml`

```yaml
plugins:
- serverless-s3-replication-plugin
```
2. Add the configuration for the plugin

2.1. Single direction replication example
```yaml
custom:
  s3ReplicationPlugin:
    singleDirectionReplication:
      - sourceBucket:
          eu-west-1: my-bucket-jlsadjklsd-eu-west-1
        targetBuckets:
          - eu-west-2: my-bucket-jlsadjklsd-eu-west-2
          - eu-west-1: my-bucket-jlsadjklsd-sec-eu-west-1
      - sourceBucket:
          eu-central-1: my-bucket-jlsadjklsd-eu-central-1
        targetBuckets:
          - eu-west-1: my-bucket-jlsadjklsd-eu-west-1
```

2.2. Bidirectional replication example
```yaml
custom:
  s3ReplicationPlugin:
    bidirectionalReplicationBuckets:
      - eu-west-1: my-bucket-jlsadjklsd-eu-west-1
      - eu-central-1: my-bucket-jlsadjklsd-eu-central-1
      - us-east-1: my-bucket-jlsadjklsd-us-east-1
```

2.3. Hybrid architecture with bidirectional and single direction replication

This example retains a duplicate route from eu-central-1 to eu-west-1.
Remove that single-direction route before deploying.
```yaml
custom:
  s3ReplicationPlugin:
    singleDirectionReplication:
      - sourceBucket:
          eu-west-1: my-bucket-jlsadjklsd-eu-west-1
        targetBuckets:
          - eu-west-2: my-bucket-jlsadjklsd-eu-west-2
          - eu-west-1: my-bucket-jlsadjklsd-sec-eu-west-1
      - sourceBucket:
          eu-central-1: my-bucket-jlsadjklsd-eu-central-1
        targetBuckets:
          - eu-west-1: my-bucket-jlsadjklsd-eu-west-1
    bidirectionalReplicationBuckets:
      - eu-west-1: my-bucket-jlsadjklsd-eu-west-1
      - eu-central-1: my-bucket-jlsadjklsd-eu-central-1
      - us-east-1: my-bucket-jlsadjklsd-us-east-1
```

## Overriding the S3 Replication Role name
The default value of the Replication Role is: `${serviceName}-${sourceRegion}-${sourceBucket}-s3-rep-role`.
In most cases this default value will work without issue. But if your `serviceName` or `sourceBucket` are long, IAM role creation can fail with an error similar to:

```
Error:
ValidationError: 1 validation error detected: Value 'your-long-service-name-eu-west-1-your-long-s3-bucket-name-s3-rep-role' at 'roleName' failed to satisfy constraint: Member must have length less than or equal to 64
```

To resolve this issue, you can use the `replicationRolePrefixOverride` configuration to set a default prefix value, which will use the following format: `${replicationRolePrefixOverride}-${sourceRegion}-s3-rep-role`.

```yaml
custom:
  s3ReplicationPlugin:
    singleDirectionReplication:
      - sourceBucket:
          eu-west-1: my-bucket-jlsadjklsd-eu-west-1
        targetBuckets:
          - eu-west-2: my-bucket-jlsadjklsd-eu-west-2
          - eu-west-1: my-bucket-jlsadjklsd-sec-eu-west-1
    replicationRolePrefixOverride: "my-prefix"
```

This example creates only `my-prefix-eu-west-1-s3-rep-role`. Targets alone
do not get roles. Avoid sharing a prefix across sources in the same region
because the last inline policy can overwrite the previous one.

## Local development

Use Node.js 24 for local development. Run `npm ci` and then `npm run check`
for linting, TypeScript checks and offline Jest tests with mocked AWS calls.
Run `npm run build` followed by `npm run test:smoke` to verify that the
compiled package loads and registers its schema and deployment hook.

CI runs these checks on Node.js 22.13.0, 24 and 26. We use `@types/node` 22
to help catch accidental use of newer Node.js APIs during development.
See [contributing](CONTRIBUTING.md) for individual commands.

Use `npm run coverage:refresh` to update both tracked outputs. It runs
`npm run test:coverage` to write `coverage/coverage-summary.json`, then
`npm run coverage:badge` to generate `coverage/badge.svg` from that summary.
Badge generation needs network access to Shields.io.
