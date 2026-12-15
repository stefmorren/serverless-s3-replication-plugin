import type { Bucket, Options, ReplicationMap } from './types'
import { getBucketName, getRegion } from './config'

function buildReplicationMap (options: Options) {
  const map: ReplicationMap = new Map()

  function append (source: Bucket, targets: readonly Bucket[]) {
    const name = getBucketName(source)
    let entry = map.get(name)
    if (!entry) {
      entry = { rules: [], targetBucketConfigs: [], region: getRegion(source) }
      map.set(name, entry)
    }
    for (const target of targets) {
      entry.targetBucketConfigs.push(target)
      entry.rules.push({
        Destination: { Bucket: 'arn:aws:s3:::' + getBucketName(target) },
        Status: 'Enabled',
        Priority: entry.rules.length,
        Filter: { Prefix: '' },
        DeleteMarkerReplication: { Status: 'Enabled' }
      })
    }
  }

  const group = options.bidirectionalReplicationBuckets || []
  for (const source of group) append(source, group.filter(target => target !== source))
  for (const route of options.singleDirectionReplication || []) append(route.sourceBucket, route.targetBuckets)
  return map
}

export { buildReplicationMap }
