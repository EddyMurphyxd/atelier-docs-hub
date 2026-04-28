export type ReactionEmoji = 'LOVE' | 'THUMBSUP' | 'QUESTION';

export const REACTION_EMOJI_DISPLAY: Record<ReactionEmoji, string> = {
  LOVE: '😍',
  THUMBSUP: '👍',
  QUESTION: '❓',
};

export const REACTION_EMOJI_LABEL: Record<ReactionEmoji, string> = {
  LOVE: 'Love it',
  THUMBSUP: 'Looks OK',
  QUESTION: 'Got questions',
};

export const REACTION_EMOJI_ORDER: ReactionEmoji[] = ['LOVE', 'THUMBSUP', 'QUESTION'];

export interface ReactionCount {
  emoji: ReactionEmoji;
  count: number;
  userReacted: boolean;
}

export interface ReactionSummary {
  counts: ReactionCount[];
  userReaction: ReactionEmoji | null;
}

export interface Comment {
  id: string;
  contentId: string;
  authorId: string;
  authorEmail?: string;
  parentId: string | null;
  body: string;
  sanitizedBody: string;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CommentNode extends Comment {
  children: CommentNode[];
  depth: number;
}
