import { buildReplicationMap } from '../src/replication'

test('hybrid merges preserve source order and leave input arrays intact', () => {
  const a = { west: 'a' }
  const b = { east: 'b' }
  const targets = Object.freeze([{ north: 'c' }])
  const map = buildReplicationMap({
    bidirectionalReplicationBuckets: [a, b],
    singleDirectionReplication: [{ sourceBucket: a, targetBuckets: targets }]
  })
  expect([...map.keys()]).toEqual(['a', 'b'])
  expect(map.get('a')?.targetBucketConfigs).toEqual([b, ...targets])
  expect(map.get('a')?.rules.map(rule => rule.Priority)).toEqual([0, 1])
  expect(map.get('b')?.rules[0].Priority).toBe(0)
})
