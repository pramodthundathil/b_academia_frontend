import { expect, test } from 'vitest'
import type { WhatsAppMessage } from '../../lib/types'
import { fill, joined } from './whatsapp'

test('fills the blanks of a template and leaves empty ones', () => {
  expect(fill('Hi {{1}}, {{ 2 }} starts', 'body', { body_1: 'Asha', body_2: ' ', header_2: 'x' })).toBe('Hi Asha, {{ 2 }} starts')
})

test('joins pages without repeating a message', () => {
  const m = (id: string, at: number, status = 'sent') => ({ id, created_at: `2027-01-02T10:0${at}:00Z`, status }) as WhatsAppMessage
  const all = joined([m('b', 2), m('a', 1)], [m('c', 3), m('b', 2, 'read')])
  expect(all.map((x) => x.id + x.status)).toEqual(['asent', 'bread', 'csent'])
})
