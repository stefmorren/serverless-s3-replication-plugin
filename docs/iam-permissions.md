# Replication roles

The deploying identity calls STS GetCallerIdentity, S3 HeadBucket and
PutBucketReplication, and IAM CreateRole and PutRolePolicy. These API calls
describe the implementation, not a complete deployment permission policy.

Each source defaults to `${serviceName}-${sourceRegion}-${sourceBucket}-s3-rep-role`.
An override uses `${replicationRolePrefixOverride}-${sourceRegion}-s3-rep-role`.
Two sources with the same override and region share one role and inline policy
name. The last policy can overwrite the earlier source's access.

New roles trust `s3.amazonaws.com` for `sts:AssumeRole`. On EntityAlreadyExists,
the plugin keeps the existing trust policy and writes the inline policy
`s3-replication-policy`. Review the existing role before reusing a name.

| Resource | Allowed actions |
| --- | --- |
| Source bucket ARN | s3:GetReplicationConfiguration, s3:ListBucket |
| Source objects (`/*`) | s3:GetObjectVersionForReplication, s3:GetObjectVersionAcl, s3:GetObjectVersionTagging |
| Target objects (`/*`) | s3:ReplicateObject, s3:ReplicateDelete, s3:ReplicateTags |
