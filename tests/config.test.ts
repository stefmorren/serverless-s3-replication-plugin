import fs = require('fs')
import yaml = require('js-yaml')
import Ajv from 'ajv'
import Plugin = require('../src')

import * as aws from '../__mocks__/clients'

function setup (options: unknown) {
  const defineCustomProperties = jest.fn()
  const instance = new Plugin({
    configSchemaHandler: { defineCustomProperties },
    cli: { log: jest.fn() },
    getProvider: () => ({ region: 'eu-west-1', getCredentials: () => ({ accessKeyId: 'test', secretAccessKey: 'test' }) }),
    service: { custom: { s3ReplicationPlugin: options as import('../src/types').Options }, getServiceName: () => 'demo' }
  })
  return { schema: defineCustomProperties.mock.calls[0][0], deploy: instance.hooks['after:deploy:deploy'] }
}

function loadExample (text: string) {
  return yaml.load(text) as { custom: { s3ReplicationPlugin: import('../src/types').Options } }
}

const validate = new Ajv().compile(setup({}).schema)
const sourceBucket = { west: 'one' }
const route = (entry: unknown) => ({ singleDirectionReplication: [entry] })
const targets = (...targetBuckets: unknown[]) => route({ sourceBucket, targetBuckets })

test.each([['single', 2], ['bidirectional', 3], ['hybrid', 3], ['prefix', 1]])('accepts %s example', async (name, count) => {
  const { custom } = loadExample(fs.readFileSync(`examples/${name}.yml`, 'utf8'))
  const readme = fs.readFileSync('readme.md', 'utf8')
  const snippets = [...readme.matchAll(/```yaml\n(custom:[\s\S]*?)```/g)]
  expect(snippets.map(match => loadExample(match[1]).custom)).toContainEqual(custom)
  expect(validate(custom)).toBe(true)
  const result = await setup(custom.s3ReplicationPlugin).deploy()
  expect(result.size).toBe(count)
  if (name === 'prefix') expect(result.values().next().value?.role).toBe('my-prefix-eu-west-1-s3-rep-role')
})

function expectNoAws () {
  for (const service of [aws.STS, aws.S3, aws.IAM]) expect(service).not.toHaveBeenCalled()
}

test.each([{}, { singleDirectionReplication: [], bidirectionalReplicationBuckets: [] }])('empty options skip AWS %j', async options => {
  expect(validate({ s3ReplicationPlugin: options })).toBe(true)
  await expect(setup(options).deploy()).resolves.toEqual(new Map())
  expectNoAws()
})

test.each<[unknown, string, boolean?]>([
  [undefined, ''],
  [null, ''],
  [{ singleDirectionReplication: {} }, '.singleDirectionReplication'],
  [route(null), '.singleDirectionReplication[0]'],
  [route({ targetBuckets: [sourceBucket] }), '.singleDirectionReplication[0].sourceBucket'],
  [route({ sourceBucket }), '.singleDirectionReplication[0].targetBuckets'],
  [targets(), '.singleDirectionReplication[0].targetBuckets'],
  [targets({}), '.singleDirectionReplication[0].targetBuckets[0]'],
  [targets({ west: 'a', east: 'b' }), '.singleDirectionReplication[0].targetBuckets[0]'],
  [targets({ ' ': 'a' }), '.singleDirectionReplication[0].targetBuckets[0]'],
  [targets({ east: ' ' }), '.singleDirectionReplication[0].targetBuckets[0].east'],
  [{ bidirectionalReplicationBuckets: [sourceBucket] }, '.bidirectionalReplicationBuckets'],
  [{ bidirectionalReplicationBuckets: [sourceBucket, { east: 1 }] }, '.bidirectionalReplicationBuckets[1].east'],
  [{ replicationRolePrefixOverride: 1 }, '.replicationRolePrefixOverride'],
  [targets(sourceBucket), '.singleDirectionReplication[0].targetBuckets[0]', true],
  [{ bidirectionalReplicationBuckets: [sourceBucket, sourceBucket] }, '.bidirectionalReplicationBuckets[1]', true]
])('rejects %j before AWS', async (options, path, shapeValid = false) => {
  expect(validate({ s3ReplicationPlugin: options })).toBe(shapeValid)
  await expect(setup(options).deploy()).rejects.toThrow('custom.s3ReplicationPlugin' + path + ':')
  expectNoAws()
})
