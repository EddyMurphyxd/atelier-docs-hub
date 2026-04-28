import type { Comment, CommentNode } from '../types';

const MAX_RENDER_DEPTH = 3;

export function buildCommentTree(comments: Comment[]): CommentNode[] {
  const byId = new Map<string, CommentNode>();
  for (const c of comments) {
    byId.set(c.id, { ...c, children: [], depth: 0 });
  }

  const roots: CommentNode[] = [];
  for (const node of byId.values()) {
    if (node.parentId && byId.has(node.parentId)) {
      const parent = byId.get(node.parentId)!;
      node.depth = Math.min(parent.depth + 1, MAX_RENDER_DEPTH);
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const byCreated = (a: CommentNode, b: CommentNode): number =>
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();

  const sortRecursive = (nodes: CommentNode[]): void => {
    nodes.sort(byCreated);
    for (const n of nodes) sortRecursive(n.children);
  };
  sortRecursive(roots);

  return roots;
}
