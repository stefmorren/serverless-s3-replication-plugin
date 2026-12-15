import type { Bucket, Options } from './types'
const nonBlank = { type: 'string', pattern: '\\S' }
const bucket = {
  type: 'object',
  minProperties: 1,
  maxProperties: 1,
  propertyNames: { pattern: '\\S' },
  additionalProperties: nonBlank
}

const schema = {
  type: 'object',
  required: ['s3ReplicationPlugin'],
  properties: {
    s3ReplicationPlugin: {
      type: 'object',
      properties: {
        singleDirectionReplication: {
          type: 'array',
          items: {
            type: 'object',
            required: ['sourceBucket', 'targetBuckets'],
            properties: {
              sourceBucket: bucket,
              targetBuckets: { type: 'array', minItems: 1, items: bucket }
            }
          }
        },
        bidirectionalReplicationBuckets: {
          type: 'array',
          items: bucket,
          anyOf: [{ maxItems: 0 }, { minItems: 2 }]
        },
        replicationRolePrefixOverride: { type: 'string' }
      }
    }
  }
}

function requireValid (condition: unknown, path: string, message: string) {
  if (!condition) throw new Error(`custom.s3ReplicationPlugin${path}: ${message}`)
}

function isObject (value: unknown) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validateBucket (value: Bucket, path: string) {
  requireValid(isObject(value) && Object.keys(value).length === 1, path, 'expected one region-to-bucket mapping')
  const [[region, name]] = Object.entries(value)
  requireValid(region.trim(), path, 'expected a nonempty region')
  requireValid(typeof name === 'string' && name.trim(), path + '.' + region, 'expected a nonempty bucket name')
  return name
}

function validateOptions (options: Options) {
  requireValid(isObject(options), '', 'expected an object')
  const { singleDirectionReplication: routes = [], bidirectionalReplicationBuckets: group = [], replicationRolePrefixOverride: prefix } = options
  requireValid(prefix === undefined || typeof prefix === 'string', '.replicationRolePrefixOverride', 'expected a string')
  requireValid(Array.isArray(routes), '.singleDirectionReplication', 'expected an array')
  for (const [i, route] of routes.entries()) {
    const path = `.singleDirectionReplication[${i}]`
    requireValid(isObject(route), path, 'expected a route object')
    const source = validateBucket(route.sourceBucket, path + '.sourceBucket')
    requireValid(Array.isArray(route.targetBuckets) && route.targetBuckets.length, path + '.targetBuckets', 'expected a nonempty array')
    for (const [j, target] of route.targetBuckets.entries()) {
      const targetPath = path + '.targetBuckets[' + j + ']'
      requireValid(validateBucket(target, targetPath) !== source, targetPath, 'cannot replicate to the source bucket')
    }
  }
  const path = '.bidirectionalReplicationBuckets'
  requireValid(Array.isArray(group) && group.length !== 1, path, 'expected an empty array or at least two buckets')
  const names = new Set<string>()
  for (const [i, entry] of group.entries()) {
    const entryPath = path + '[' + i + ']'
    const name = validateBucket(entry, entryPath)
    requireValid(!names.has(name), entryPath, 'duplicate bucket would replicate to itself')
    names.add(name)
  }
}

function getBucketName (bucketConfig: Bucket) {
  return Object.values(bucketConfig)[0]
}

function getRegion (bucketConfig: Bucket) {
  return Object.keys(bucketConfig)[0]
}

export { schema, validateOptions, getBucketName, getRegion }
