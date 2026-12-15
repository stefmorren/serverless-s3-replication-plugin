import type { ProviderCredentials } from './types'

// Keep the provider's refresh methods bound to their original object.
export function credentialProvider (source: ProviderCredentials) {
  return async () => {
    const credentials = typeof source === 'function' ? await source() : source
    const keys = credentials && 'credentials' in credentials ? credentials.credentials : credentials
    if (keys?.getPromise) await keys.getPromise()
    else if (keys?.get) {
      await new Promise<void>((resolve, reject) => {
        keys.get?.(error => error ? reject(error) : resolve())
      })
    }
    if (!keys?.accessKeyId || !keys.secretAccessKey) {
      throw new Error('Serverless AWS provider returned incomplete credentials')
    }
    return {
      accessKeyId: keys.accessKeyId,
      secretAccessKey: keys.secretAccessKey,
      sessionToken: keys.sessionToken,
      expiration: keys.expiration ?? keys.expireTime ?? undefined
    }
  }
}
