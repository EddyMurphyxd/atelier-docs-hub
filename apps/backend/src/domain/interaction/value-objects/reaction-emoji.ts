export const ReactionEmoji = {
  LOVE: 'LOVE',
  THUMBSUP: 'THUMBSUP',
  QUESTION: 'QUESTION',
} as const;

export type ReactionEmoji = (typeof ReactionEmoji)[keyof typeof ReactionEmoji];

export const REACTION_EMOJI_DISPLAY: Record<ReactionEmoji, string> = {
  LOVE: '😍',
  THUMBSUP: '👍',
  QUESTION: '❓',
};

export function isReactionEmoji(value: string): value is ReactionEmoji {
  return Object.values(ReactionEmoji).includes(value as ReactionEmoji);
}
