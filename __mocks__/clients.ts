import type { HeadBucketCommandInput, PutBucketReplicationCommandInput } from '@aws-sdk/client-s3'
import type { CreateRoleCommandInput, PutRolePolicyCommandInput } from '@aws-sdk/client-iam'

export const sts = { getCallerIdentity: jest.fn() }
export const iam = {
  createRole: jest.fn<Promise<object>, [CreateRoleCommandInput]>(),
  putRolePolicy: jest.fn<Promise<object>, [PutRolePolicyCommandInput]>()
}
export const s3 = {
  headBucket: jest.fn<Promise<void>, [HeadBucketCommandInput]>(),
  putBucketReplication: jest.fn<Promise<object>, [PutBucketReplicationCommandInput]>()
}

export const commands: object[] = []
function client (operations: Record<string, (input: never) => unknown>) {
  return jest.fn((config: { region: string, credentials: () => Promise<unknown> }) => ({
    config,
    destroy: jest.fn(),
    send (command: { input: never }) {
      commands.push(command)
      const method = command.constructor.name.replace(/Command$/, '').replace(/^./, c => c.toLowerCase())
      return operations[method](command.input)
    }
  }))
}

export const IAM = client(iam)
export const S3 = client(s3)
export const STS = client(sts)

beforeEach(() => {
  jest.clearAllMocks()
  commands.length = 0
  for (const operation of Object.values({ ...sts, ...s3, ...iam })) operation.mockReset()
  sts.getCallerIdentity.mockResolvedValue({ Account: 'account' })
})

afterEach(() => {
  for (const service of [IAM, S3, STS]) {
    for (const result of service.mock.results) expect(result.value.destroy).toHaveBeenCalledTimes(1)
  }
})
