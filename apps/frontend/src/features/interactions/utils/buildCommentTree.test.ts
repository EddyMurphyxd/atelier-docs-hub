import { describe, it, expect } from 'vitest';
import { buildCommentTree } from './buildCommentTree';
import type { Comment } from '../types';

function mk(id: string, parentId: string | null, createdAt: string): Comment {
  return {
    id,
    contentId: 'c1',
    authorId: 'u1',
    parentId,
    body: id,
    sanitizedBody: `<p>${id}</p>`,
    editedAt: null,
    deletedAt: null,
    createdAt,
    updatedAt: createdAt,
  };
}

describe('buildCommentTree', () => {
  it('returns an empty array when input is empty', () => {
    expect(buildCommentTree([])).toEqual([]);
  });

  it('nests replies under their parent', () => {
    const flat = [
      mk('a', null, '2026-04-23T10:00:00Z'),
      mk('a1', 'a', '2026-04-23T10:05:00Z'),
      mk('b', null, '2026-04-23T10:02:00Z'),
    ];
    const tree = buildCommentTree(flat);
    expect(tree.map((n) => n.id)).toEqual(['a', 'b']);
    expect(tree[0]!.children.map((n) => n.id)).toEqual(['a1']);
    expect(tree[1]!.children).toEqual([]);
  });

  it('sorts siblings by createdAt ascending at every depth', () => {
    const flat = [
      mk('a', null, '2026-04-23T10:00:00Z'),
      mk('a2', 'a', '2026-04-23T10:10:00Z'),
      mk('a1', 'a', '2026-04-23T10:05:00Z'),
    ];
    const tree = buildCommentTree(flat);
    expect(tree[0]!.children.map((n) => n.id)).toEqual(['a1', 'a2']);
  });

  it('caps depth at 3 for deeply nested chains', () => {
    const flat = [
      mk('r', null, '2026-04-23T10:00:00Z'),
      mk('c1', 'r', '2026-04-23T10:01:00Z'),
      mk('c2', 'c1', '2026-04-23T10:02:00Z'),
      mk('c3', 'c2', '2026-04-23T10:03:00Z'),
      mk('c4', 'c3', '2026-04-23T10:04:00Z'),
    ];
    const tree = buildCommentTree(flat);
    const deepest = tree[0]!.children[0]!.children[0]!.children[0]!.children[0]!;
    expect(deepest.depth).toBe(3);
  });

  it('treats a comment with a missing parent as a root', () => {
    const flat = [mk('orphan', 'ghost', '2026-04-23T10:00:00Z')];
    const tree = buildCommentTree(flat);
    expect(tree.map((n) => n.id)).toEqual(['orphan']);
  });
});
