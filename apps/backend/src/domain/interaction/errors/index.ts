export class CommentNotFoundError extends Error {
  constructor(id: string) {
    super(`Comment ${id} not found`);
    this.name = 'CommentNotFoundError';
  }
}

export class CommentForbiddenError extends Error {
  constructor() {
    super('Not allowed to modify this comment');
    this.name = 'CommentForbiddenError';
  }
}

export class CommentAlreadyDeletedError extends Error {
  constructor() {
    super('Comment has already been deleted');
    this.name = 'CommentAlreadyDeletedError';
  }
}

export class CommentDepthExceededError extends Error {
  constructor() {
    super('Maximum comment nesting depth (5) exceeded');
    this.name = 'CommentDepthExceededError';
  }
}

export class InvalidReactionEmojiError extends Error {
  constructor(value: string) {
    super(`Invalid reaction emoji: ${value}. Allowed: LOVE, THUMBSUP, QUESTION`);
    this.name = 'InvalidReactionEmojiError';
  }
}
