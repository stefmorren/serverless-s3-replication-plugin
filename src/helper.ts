import type { Serverless, ReplicationMap } from './types'
import { styleText } from 'node:util'
import { STSClient, GetCallerIdentityCommand } from '@aws-sdk/client-sts'
import { IAMClient } from '@aws-sdk/client-iam'
import { S3Client } from '@aws-sdk/client-s3'
import { credentialProvider } from './credentials'
import { validateOptions, getBucketName } from './config'
import { buildReplicationMap } from './replication'
import { createReplicationRoleForEachBucket } from './iam'
import { allSpecifiedBucketsExist, putBucketReplications } from './s3'

const LOG_PREFIX = 'SLS-S3-REPLICATION-PLUGIN:'

async function setupS3Replication (serverless: Serverless): Promise<ReplicationMap> {
  const { service, cli } = serverless
  const options = service.custom?.s3ReplicationPlugin
  validateOptions(options)
  if (!options.singleDirectionReplication?.length && !options.bidirectionalReplicationBuckets?.length) return new Map()

  cli.log(`${LOG_PREFIX} Starting setting up the S3 Replication`)
  const provider = serverless.getProvider('aws')
  const config = { credentials: credentialProvider(provider.getCredentials()), region: provider.region }
  const sts = new STSClient(config)
  let s3: S3Client | undefined
  let iam: IAMClient | undefined
  try {
    s3 = new S3Client(config)
    const clients = {
      s3,
      async getAccountId () {
        const identity = await sts.send(new GetCallerIdentityCommand({}))
        if (!identity.Account) throw new Error('STS returned no account ID')
        return identity.Account
      }
    }
    const ready = await allSpecifiedBucketsExist(clients, options, bucket => {
      cli.log(`${LOG_PREFIX} ${styleText('red', bucket)} unavailable. Skipping replication for this deployment.`)
    })
    if (!ready) return new Map()

    const map = buildReplicationMap(options)
    for (const [source, entry] of map) {
      for (const target of entry.targetBucketConfigs) {
        cli.log(`${LOG_PREFIX} Creating replication rule between ${styleText('green', source)} and ${styleText('green', getBucketName(target))} S3 buckets`)
      }
    }
    iam = new IAMClient(config)
    await createReplicationRoleForEachBucket(
      iam, service.getServiceName(), options.replicationRolePrefixOverride, map
    )
    await putBucketReplications(clients, map)
    cli.log(`${LOG_PREFIX} Finished S3 replication plugin`)
    return map
  } finally {
    iam?.destroy()
    s3?.destroy()
    sts.destroy()
  }
}

export { setupS3Replication }
