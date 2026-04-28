import type { ReactionEmoji } from '../value-objects/reaction-emoji.js';

export interface Reaction {
  id: string;
  contentId: string;
  userId: string;
  emoji: ReactionEmoji;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReactionCount {
  emoji: ReactionEmoji;
  count: number;
  userReacted: boolean;
}

export interface ReactionSummary {
  counts: ReactionCount[];
  userReaction: ReactionEmoji | null;
}
