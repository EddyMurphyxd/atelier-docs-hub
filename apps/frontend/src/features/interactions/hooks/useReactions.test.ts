import { describe, it, expect } from 'vitest';
import { __test__ } from './useReactions';
import type { ReactionSummary } from '../types';

const { applyOptimistic } = __test__;

function emptySummary(): ReactionSummary {
  return {
    counts: [
      { emoji: 'LOVE', count: 0, userReacted: false },
      { emoji: 'THUMBSUP', count: 0, userReacted: false },
      { emoji: 'QUESTION', count: 0, userReacted: false },
    ],
    userReaction: null,
  };
}

describe('applyOptimistic', () => {
  it('adds a reaction when user had none', () => {
    const next = applyOptimistic(emptySummary(), 'LOVE');
    expect(next.userReaction).toBe('LOVE');
    expect(next.counts.find((c) => c.emoji === 'LOVE')!.count).toBe(1);
    expect(next.counts.find((c) => c.emoji === 'LOVE')!.userReacted).toBe(true);
  });

  it('removes a reaction when clicking the active one', () => {
    const prev: ReactionSummary = {
      counts: [
        { emoji: 'LOVE', count: 3, userReacted: true },
        { emoji: 'THUMBSUP', count: 1, userReacted: false },
        { emoji: 'QUESTION', count: 0, userReacted: false },
      ],
      userReaction: 'LOVE',
    };
    const next = applyOptimistic(prev, 'LOVE');
    expect(next.userReaction).toBeNull();
    expect(next.counts.find((c) => c.emoji === 'LOVE')!.count).toBe(2);
    expect(next.counts.find((c) => c.emoji === 'LOVE')!.userReacted).toBe(false);
  });

  it('switches reactions: decrements previous, increments new', () => {
    const prev: ReactionSummary = {
      counts: [
        { emoji: 'LOVE', count: 3, userReacted: true },
        { emoji: 'THUMBSUP', count: 1, userReacted: false },
        { emoji: 'QUESTION', count: 0, userReacted: false },
      ],
      userReaction: 'LOVE',
    };
    const next = applyOptimistic(prev, 'THUMBSUP');
    expect(next.userReaction).toBe('THUMBSUP');
    expect(next.counts.find((c) => c.emoji === 'LOVE')!.count).toBe(2);
    expect(next.counts.find((c) => c.emoji === 'LOVE')!.userReacted).toBe(false);
    expect(next.counts.find((c) => c.emoji === 'THUMBSUP')!.count).toBe(2);
    expect(next.counts.find((c) => c.emoji === 'THUMBSUP')!.userReacted).toBe(true);
  });

  it('never drops a count below zero', () => {
    const prev: ReactionSummary = {
      counts: [
        { emoji: 'LOVE', count: 0, userReacted: true },
        { emoji: 'THUMBSUP', count: 0, userReacted: false },
        { emoji: 'QUESTION', count: 0, userReacted: false },
      ],
      userReaction: 'LOVE',
    };
    const next = applyOptimistic(prev, 'LOVE');
    expect(next.counts.find((c) => c.emoji === 'LOVE')!.count).toBe(0);
  });
});
