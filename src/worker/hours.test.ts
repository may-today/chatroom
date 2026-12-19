import { describe, expect, test } from 'bun:test'
import { describeOpenHours, isOpen, nextTransition, parseOpenHours, previousTransition } from './hours'

const shanghai = (iso: string) => Date.parse(`${iso}+08:00`)

describe('opening hours', () => {
  const hours = parseOpenHours('23-4', 'Asia/Shanghai')

  test('range wrapping midnight is open on both sides of it and closed at its end', () => {
    expect(isOpen(hours, shanghai('2026-12-19T22:59:59'))).toBe(false)
    expect(isOpen(hours, shanghai('2026-12-19T23:00:00'))).toBe(true)
    expect(isOpen(hours, shanghai('2026-12-20T03:59:59'))).toBe(true)
    expect(isOpen(hours, shanghai('2026-12-20T04:00:00'))).toBe(false)
  })

  test('next transition is the exact local opening / closing instant', () => {
    expect(nextTransition(hours, shanghai('2026-12-19T12:34:56'))).toBe(shanghai('2026-12-19T23:00:00'))
    expect(nextTransition(hours, shanghai('2026-12-20T01:00:00'))).toBe(shanghai('2026-12-20T04:00:00'))
    // Exactly at a boundary the next change is the following one, never the current instant.
    expect(nextTransition(hours, shanghai('2026-12-19T23:00:00'))).toBe(shanghai('2026-12-20T04:00:00'))
  })

  test('previous transition is the start of the current period, across midnight too', () => {
    expect(previousTransition(hours, shanghai('2026-12-20T01:30:00'))).toBe(shanghai('2026-12-19T23:00:00'))
    expect(previousTransition(hours, shanghai('2026-12-19T12:34:56'))).toBe(shanghai('2026-12-19T04:00:00'))
    // Exactly at a boundary the period has just begun.
    expect(previousTransition(hours, shanghai('2026-12-19T23:00:00'))).toBe(shanghai('2026-12-19T23:00:00'))
    expect(previousTransition(parseOpenHours('0-24', 'Asia/Shanghai'), Date.now())).toBeNull()
  })

  test('multiple ranges and a range ending at 24', () => {
    const split = parseOpenHours('12-14, 20-24', 'Asia/Shanghai')
    expect(isOpen(split, shanghai('2026-12-19T13:30:00'))).toBe(true)
    expect(isOpen(split, shanghai('2026-12-19T23:59:00'))).toBe(true)
    expect(isOpen(split, shanghai('2026-12-20T00:00:00'))).toBe(false)
    expect(describeOpenHours(split)).toBe('12:00–14:00、20:00–24:00')
  })

  test('empty spec is always open; full-day range never transitions', () => {
    expect(parseOpenHours('', 'Asia/Shanghai')).toBeNull()
    expect(isOpen(null, 0)).toBe(true)
    expect(nextTransition(parseOpenHours('0-24', 'Asia/Shanghai'), Date.now())).toBeNull()
  })

  test('malformed specs and unknown zones throw', () => {
    for (const spec of ['23', '4-4', '25-3', '1-25', 'a-b']) {
      expect(() => parseOpenHours(spec, 'Asia/Shanghai')).toThrow()
    }
    expect(() => parseOpenHours('23-4', 'Mars/Olympus')).toThrow()
  })
})
