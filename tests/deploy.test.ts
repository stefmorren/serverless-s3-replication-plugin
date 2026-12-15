import Plugin = require('../src')

import { EntityAlreadyExistsException } from '@aws-sdk/client-iam'
import type { Options, ProviderCredentials } from '../src/types'
import { iam, s3, sts, commands, STS, S3, IAM } from '../__mocks__/clients'

const bucket = (name: string) => ({ 'eu-west-1': name })
const route = (source: string, ...targets: string[]) => ({
  sourceBucket: bucket(source),
  targetBuckets: targets.map(bucket)
})
const config = { singleDirectionReplication: [route('source', 'target')] }

function plugin (options: Options = config, credentials: ProviderCredentials = { accessKeyId: 'test', secretAccessKey: 'test' }) {
  const defineCustomProperties = jest.fn()
  const instance = new Plugin({
    configSchemaHandler: { defineCustomProperties },
    cli: { log: jest.fn() },
    getProvider: () => ({ region: 'eu-west-1', getCredentials: () => credentials }),
    service: {
      getServiceName: () => 'service',
      custom: { s3ReplicationPlugin: options }
    }
  })
  return { defineCustomProperties, deploy: instance.hooks['after:deploy:deploy'] }
}

function expectNoWrites () {
  expect(iam.createRole).not.toHaveBeenCalled()
  expect(iam.putRolePolicy).not.toHaveBeenCalled()
  expect(s3.putBucketReplication).not.toHaveBeenCalled()
}

test.each([
  ['source', 'NotFound'],
  ['target', 'NotFound'],
  ['target', 'BadRequest']
])('skips all writes when %s returns %s', async (missing, code) => {
  s3.headBucket.mockImplementation(async ({ Bucket }) => {
    if (Bucket === missing) throw Object.assign(new Error(), { name: code })
  })
  const { deploy } = plugin({ singleDirectionReplication: [route('other', 'backup'), route('source', 'target')] })
  await expect(deploy()).resolves.toEqual(new Map())
  expect(s3.headBucket).toHaveBeenCalledWith({ Bucket: missing, ExpectedBucketOwner: 'account' })
  expectNoWrites()
})

test('propagates bucket access denial before writing', async () => {
  const error = Object.assign(new Error(), { name: 'AccessDenied' })
  s3.headBucket.mockRejectedValueOnce(error)
  await expect(plugin().deploy()).rejects.toBe(error)
  expectNoWrites()
})

test.each<[keyof typeof iam | 'putBucketReplication', number, number, number]>([
  ['createRole', 1, 0, 0],
  ['putRolePolicy', 1, 1, 0],
  ['putBucketReplication', 2, 2, 1]
])('propagates %s failure and stops subsequent writes', async (method, roles, policies, replications) => {
  const error = new Error(method)
  const operation = ({ ...iam, ...s3 })[method]
  operation.mockRejectedValueOnce(error)
  const { deploy } = plugin({ bidirectionalReplicationBuckets: [bucket('one'), bucket('two')] })
  await expect(deploy()).rejects.toBe(error)
  expect(iam.createRole).toHaveBeenCalledTimes(roles)
  expect(iam.putRolePolicy).toHaveBeenCalledTimes(policies)
  expect(s3.putBucketReplication).toHaveBeenCalledTimes(replications)
})

function expectedWrites (source: string, targets: string[], role = `service-eu-west-1-${source}-s3-rep-role`) {
  const arn = (name: string) => 'arn:aws:s3:::' + name
  return {
    policy: {
      RoleName: role,
      PolicyName: 's3-replication-policy',
      PolicyDocument: {
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Action: ['s3:GetReplicationConfiguration', 's3:ListBucket'],
            Resource: [arn(source)]
          },
          {
            Effect: 'Allow',
            Action: ['s3:GetObjectVersionForReplication', 's3:GetObjectVersionAcl', 's3:GetObjectVersionTagging'],
            Resource: [arn(source) + '/*']
          },
          {
            Effect: 'Allow',
            Action: ['s3:ReplicateObject', 's3:ReplicateDelete', 's3:ReplicateTags'],
            Resource: targets.map(name => arn(name) + '/*')
          }
        ]
      }
    },
    replication: {
      Bucket: source,
      ReplicationConfiguration: {
        Role: 'arn:aws:iam::account:role/' + role,
        Rules: targets.map((name, priority) => ({
          Destination: { Bucket: arn(name) },
          Priority: priority,
          Status: 'Enabled',
          Filter: { Prefix: '' },
          DeleteMarkerReplication: { Status: 'Enabled' }
        }))
      }
    }
  }
}

function expectWrites (...writes: Array<ReturnType<typeof expectedWrites>>) {
  expect(iam.putRolePolicy.mock.calls.map(([request]) => ({
    ...request, PolicyDocument: JSON.parse(request.PolicyDocument ?? '')
  }))).toEqual(writes.map(write => write.policy))
  expect(s3.putBucketReplication.mock.calls).toEqual(writes.map(write => [write.replication]))
}

test('repeats the same writes when the role already exists on redeploy', async () => {
  const { deploy } = plugin({ singleDirectionReplication: [route('source', 'target', 'backup')] })
  await deploy()
  iam.createRole.mockRejectedValueOnce({ name: 'EntityAlreadyExists' })
  await deploy()
  const expected = expectedWrites('source', ['target', 'backup'])
  expectWrites(expected, expected)
  expect(iam.createRole).toHaveBeenCalledTimes(2)
  for (const [request] of iam.createRole.mock.calls) {
    expect(request.RoleName).toBe(expected.policy.RoleName)
    expect(JSON.parse(request.AssumeRolePolicyDocument ?? '')).toEqual({
      Version: '2012-10-17',
      Statement: [{
        Effect: 'Allow',
        Principal: { Service: ['s3.amazonaws.com'] },
        Action: ['sts:AssumeRole']
      }]
    })
  }
})

// Characterize unsafe behavior so fixes can deliberately change these expectations.
test('hybrid routes retain duplicate destinations and policy resources', async () => {
  await plugin({
    bidirectionalReplicationBuckets: [bucket('one'), bucket('two')],
    singleDirectionReplication: [route('one', 'two', 'three')]
  }).deploy()
  expectWrites(expectedWrites('one', ['two', 'two', 'three']), expectedWrites('two', ['one']))
})

test('same-region prefix override writes two policies under the same name and role', async () => {
  await plugin({
    replicationRolePrefixOverride: 'shared',
    singleDirectionReplication: [route('one', 'first'), route('two', 'second')]
  }).deploy()
  const role = 'shared-eu-west-1-s3-rep-role'
  expectWrites(expectedWrites('one', ['first'], role), expectedWrites('two', ['second'], role))
})

test('checks both endpoints before IAM and replication writes', async () => {
  await plugin().deploy()
  expect(commands.map(command => command.constructor.name)).toEqual([
    'GetCallerIdentityCommand', 'HeadBucketCommand', 'GetCallerIdentityCommand', 'HeadBucketCommand',
    'CreateRoleCommand', 'PutRolePolicyCommand', 'GetCallerIdentityCommand', 'PutBucketReplicationCommand'
  ])
})

test('missing STS account stops the first bucket check', async () => {
  sts.getCallerIdentity.mockResolvedValueOnce({})
  await expect(plugin().deploy()).rejects.toThrow('STS returned no account ID')
  expect(s3.headBucket).not.toHaveBeenCalled()
  expectNoWrites()
})

test.each([400, 404])('skips all writes for an unnamed HTTP %i response', async httpStatusCode => {
  s3.headBucket.mockRejectedValueOnce({ $metadata: { httpStatusCode } })
  await expect(plugin().deploy()).resolves.toEqual(new Map())
  expectNoWrites()
})

test('HTTP 403 takes precedence over a misleading error name', async () => {
  const error = { name: 'NotFound', $metadata: { httpStatusCode: 403 } }
  s3.headBucket.mockRejectedValueOnce(error)
  await expect(plugin().deploy()).rejects.toBe(error)
  expectNoWrites()
})

test('continues after the modeled IAM existing role exception', async () => {
  iam.createRole.mockRejectedValueOnce(new EntityAlreadyExistsException({
    message: 'existing role', $metadata: { httpStatusCode: 409 }
  }))
  await plugin().deploy()
  expectWrites(expectedWrites('source', ['target']))
})

test('unrelated IAM conflicts stop the deployment', async () => {
  const error = { name: 'ConcurrentModification', $metadata: { httpStatusCode: 409 } }
  iam.createRole.mockRejectedValueOnce(error)
  await expect(plugin().deploy()).rejects.toBe(error)
  expect(iam.putRolePolicy).not.toHaveBeenCalled()
  expect(s3.putBucketReplication).not.toHaveBeenCalled()
})

test('all clients use the configured region and Serverless session', async () => {
  const keys = { accessKeyId: 'test', secretAccessKey: 'test', sessionToken: 'session' }
  await plugin(config, { credentials: keys }).deploy()
  for (const service of [STS, IAM, S3]) {
    const [options] = service.mock.calls[0]
    expect(options.region).toBe('eu-west-1')
    await expect(options.credentials()).resolves.toEqual(keys)
  }
})
