import type { Options, ReplicationMap } from './types'
import { S3Client, HeadBucketCommand, PutBucketReplicationCommand, PutBucketReplicationCommandInput } from '@aws-sdk/client-s3'
import { getBucketName } from './config'

type Clients = { s3: S3Client, getAccountId: () => Promise<string> }

async function allSpecifiedBucketsExist ({ s3, getAccountId }: Clients, options: Options, onMissing: (bucket: string) => void) {
  const buckets = (options.singleDirectionReplication || [])
    .flatMap(route => [route.sourceBucket, ...route.targetBuckets])
    .concat(options.bidirectionalReplicationBuckets || [])

  let complete = true
  for (const entry of buckets) {
    const Bucket = getBucketName(entry)
    const ExpectedBucketOwner = await getAccountId()
    try {
      await s3.send(new HeadBucketCommand({ Bucket, ExpectedBucketOwner }))
    } catch (error) {
      const failure = error as { name?: string, $metadata?: { httpStatusCode?: number } } | null
      const status = failure?.$metadata?.httpStatusCode
      const unavailable = status === undefined
        ? failure?.name === 'NotFound' || failure?.name === 'BadRequest'
        : status === 400 || status === 404
      if (!unavailable) throw error
      onMissing(Bucket)
      complete = false
    }
  }
  return complete
}

async function putBucketReplications ({ s3, getAccountId }: Clients, map: ReplicationMap) {
  for (const [source, entry] of map) {
    if (!entry.role) throw new Error('Missing replication role for ' + source)
    const request: PutBucketReplicationCommandInput = {
      Bucket: source,
      ReplicationConfiguration: {
        Role: `arn:aws:iam::${await getAccountId()}:role/${entry.role}`,
        Rules: entry.rules
      }
    }
    await s3.send(new PutBucketReplicationCommand(request))
  }
}

export { allSpecifiedBucketsExist, putBucketReplications }
