import type { ChatUser } from '../shared/protocol'

/**
 * - pass: broadcast as-is
 * - mask: broadcast `text` instead (e.g. "***" from a cloud moderation API)
 * - shadow: echo only to the sender, never stored or broadcast
 */
export type MessageVerdict = { action: 'pass' } | { action: 'mask'; text: string } | { action: 'shadow' }

export interface Moderator {
  allowName(name: string): Promise<boolean>
  checkMessage(text: string, user: ChatUser): Promise<MessageVerdict>
}

/** Newline- or comma-separated list → unique lowercase keywords. */
export function parseKeywords(text: string): string[] {
  return [...new Set(text.split(/[\n,]/).map((k) => k.trim().toLowerCase()).filter(Boolean))]
}

/** Check live keywords first. Only messages have a minimum length for TMS. */
export function createModerator(keywords: () => readonly string[], tmsCheck?: (text: string) => Promise<boolean>): Moderator {
  const hit = (value: string) => {
    const lower = value.toLowerCase()
    return keywords().some((k) => lower.includes(k))
  }
  return {
    async allowName(name) {
      if (hit(name)) return false
      return !tmsCheck || tmsCheck(name)
    },
    async checkMessage(text) {
      if (hit(text)) return { action: 'shadow' }
      if (tmsCheck && Array.from(text).length >= 2 && !(await tmsCheck(text))) return { action: 'mask', text: '***' }
      return { action: 'pass' }
    },
  }
}
