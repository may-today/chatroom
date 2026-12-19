import type { ChatUser } from '../shared/protocol'

/**
 * - pass: broadcast as-is
 * - mask: broadcast `text` instead (e.g. "***" from a cloud moderation API)
 * - shadow: echo only to the sender, never stored or broadcast
 */
export type MessageVerdict = { action: 'pass' } | { action: 'mask'; text: string } | { action: 'shadow' }

/** Moderation pipeline seam; async so a remote service (e.g. Tencent TMS) can be plugged in later. */
export interface Moderator {
  allowName(name: string): Promise<boolean>
  checkMessage(text: string, user: ChatUser): Promise<MessageVerdict>
}

/** Newline- or comma-separated list → unique lowercase keywords. */
export function parseKeywords(text: string): string[] {
  return [...new Set(text.split(/[\n,]/).map((k) => k.trim().toLowerCase()).filter(Boolean))]
}

/** Case-insensitive substring match against the current keyword list (read on every check, so edits apply live). */
export function createKeywordModerator(keywords: () => readonly string[]): Moderator {
  const hit = (value: string) => {
    const lower = value.toLowerCase()
    return keywords().some((k) => lower.includes(k))
  }
  return {
    async allowName(name) {
      return !hit(name)
    },
    async checkMessage(text) {
      return hit(text) ? { action: 'shadow' } : { action: 'pass' }
    },
  }
}
