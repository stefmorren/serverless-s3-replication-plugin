export type Bucket = Record<string, string>
export type Route = { sourceBucket: Bucket, targetBuckets: readonly Bucket[] }
export type Options = {
  singleDirectionReplication?: Route[],
  bidirectionalReplicationBuckets?: Bucket[],
  replicationRolePrefixOverride?: string
}
export type Entry = {
  rules: import('@aws-sdk/client-s3').ReplicationRule[],
  targetBucketConfigs: Bucket[],
  region: string,
  role?: string
}
export type ReplicationMap = Map<string, Entry>
export type Serverless = {
  service: { custom: { s3ReplicationPlugin: Options }, getServiceName(): string },
  cli: { log(message: string): void },
  configSchemaHandler: { defineCustomProperties(schema: object): void },
  getProvider(name: 'aws'): { region: string, getCredentials(): ProviderCredentials }
}

interface Credentials {
  accessKeyId?: string
  secretAccessKey?: string
  sessionToken?: string
  expiration?: Date
  expireTime?: Date | null
  getPromise?: () => Promise<void>
  get?: (callback: (error?: Error | null) => void) => void
}

type CredentialResult = Credentials | { credentials: Credentials }
export type ProviderCredentials = CredentialResult | (() => Promise<CredentialResult>)
