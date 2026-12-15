import { credentialProvider } from '../src/credentials'

const keys = { accessKeyId: 'test', secretAccessKey: 'test' }

test('refreshes nested credentials before reading keys and expiration', async () => {
  const expireTime = new Date()
  const credentials = {
    ...keys,
    expireTime,
    sessionToken: '',
    async getPromise () { this.sessionToken += 'new' }
  }
  const resolve = credentialProvider({ credentials })
  expect(await resolve()).toEqual({ ...keys, sessionToken: 'new', expiration: expireTime })
  expect((await resolve()).sessionToken).toBe('newnew')
})

test('waits for callback refresh and propagates errors', async () => {
  const error = new Error('refresh failed')
  const resolve = credentialProvider({ ...keys, get: done => done(error) })
  await expect(resolve()).rejects.toBe(error)
})

test('uses the supplied async provider on each resolution', async () => {
  const provider = jest.fn().mockResolvedValue(keys)
  const resolve = credentialProvider(provider)
  await expect(resolve()).resolves.toEqual(keys)
  await resolve()
  expect(provider).toHaveBeenCalledTimes(2)
})

test.each([{}, { accessKeyId: 'test' }, { ...keys, credentials: {} }])('rejects incomplete provider credentials', async source => {
  await expect(credentialProvider(source)()).rejects.toThrow('incomplete credentials')
})
