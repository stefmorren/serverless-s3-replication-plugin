import type { Bucket, ReplicationMap } from './types'
import { IAMClient, CreateRoleCommand, PutRolePolicyCommand, CreateRoleCommandInput, PutRolePolicyCommandInput } from '@aws-sdk/client-iam'
import { getBucketName } from './config'

const S3_PREFIX = 'arn:aws:s3:::'
const TAG = 'SLS-S3-REPLICATION-PLUGIN'
const REPLICATION_ROLE_SUFFIX = 's3-rep-role'

async function createOrUpdateS3ReplicationRole (
  iam: IAMClient,
  serviceName: string,
  prefixOverride: string | undefined,
  sourceBucket: string,
  targetBucketConfigs: Bucket[],
  sourceRegion: string
) {
  const defaultRoleName = `${serviceName}-${sourceRegion}-${sourceBucket}-${REPLICATION_ROLE_SUFFIX}`
  const roleName = prefixOverride ? `${prefixOverride}-${sourceRegion}-${REPLICATION_ROLE_SUFFIX}` : defaultRoleName
  const createRoleRequest: CreateRoleCommandInput = {
    RoleName: roleName,
    AssumeRolePolicyDocument: getAssumeRolePolicyDocument(),
    Tags: [{
      Key: TAG,
      Value: TAG
    }]
  }

  try {
    await iam.send(new CreateRoleCommand(createRoleRequest))
  } catch (e) {
    const name = (e as { name?: string } | null)?.name
    if (name !== 'EntityAlreadyExists' && name !== 'EntityAlreadyExistsException') throw e
  }

  const putRolePolicyRequest: PutRolePolicyCommandInput = {
    RoleName: roleName,
    PolicyName: 's3-replication-policy',
    PolicyDocument: getPolicyDocument(sourceBucket, targetBucketConfigs)
  }

  await iam.send(new PutRolePolicyCommand(putRolePolicyRequest))

  return roleName
}

function getPolicyDocument (sourceBucket: string, targetBucketConfigs: Bucket[]) {
  const targetBucketArns = []

  for (const targetBucketConfig of targetBucketConfigs) {
    targetBucketArns.push(
      `${S3_PREFIX}${getBucketName(targetBucketConfig)}/*`
    )
  }

  return JSON.stringify({
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Action: ['s3:GetReplicationConfiguration', 's3:ListBucket'],
        Resource: [`${S3_PREFIX}${sourceBucket}`]
      },
      {
        Effect: 'Allow',
        Action: [
          's3:GetObjectVersionForReplication',
          's3:GetObjectVersionAcl',
          's3:GetObjectVersionTagging'
        ],
        Resource: [`${S3_PREFIX}${sourceBucket}/*`]
      },
      {
        Effect: 'Allow',
        Action: [
          's3:ReplicateObject',
          's3:ReplicateDelete',
          's3:ReplicateTags'
        ],
        Resource: targetBucketArns
      }
    ]
  })
}

function getAssumeRolePolicyDocument () {
  return JSON.stringify({
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: {
          Service: ['s3.amazonaws.com']
        },
        Action: ['sts:AssumeRole']
      }
    ]
  })
}

async function createReplicationRoleForEachBucket (iam: IAMClient, serviceName: string, prefixOverride: string | undefined, replicationConfigMap: ReplicationMap) {
  for (const [sourceBucket, sourceReplicationConfig] of replicationConfigMap) {
    sourceReplicationConfig.role = await createOrUpdateS3ReplicationRole(iam, serviceName, prefixOverride, sourceBucket, sourceReplicationConfig.targetBucketConfigs, sourceReplicationConfig.region)
  }
}

export { createReplicationRoleForEachBucket }
