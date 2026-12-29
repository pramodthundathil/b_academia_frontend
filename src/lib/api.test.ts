import { afterEach, expect, test, vi } from 'vitest'
import { api } from './api'

const tooMany = (wait: string) => new Response(JSON.stringify({ error: { code: 'throttled', message: 'Too many.' } }), { status: 429, headers: { 'Retry-After': wait } })
const good = () => new Response('{"id":1}', { status: 200 })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('a read waits as long as the server asks, then tries once more', async () => {
  vi.useFakeTimers()
  const fetch = vi.fn().mockResolvedValueOnce(tooMany('5')).mockResolvedValueOnce(good())
  vi.stubGlobal('fetch', fetch)
  const answer = api.get('/thing/')
  await vi.advanceTimersByTimeAsync(4900)
  expect(fetch).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1200)
  expect(await answer).toEqual({ id: 1 })
})

test('a long wait is reported, and a change is never sent twice', async () => {
  const fetch = vi.fn().mockImplementation(async () => tooMany('45'))
  vi.stubGlobal('fetch', fetch)
  await expect(api.get('/thing/')).rejects.toMatchObject({ status: 429 })
  fetch.mockImplementation(async () => tooMany('1'))
  await expect(api.post('/thing/')).rejects.toMatchObject({ status: 429 })
  expect(fetch).toHaveBeenCalledTimes(2)
})
