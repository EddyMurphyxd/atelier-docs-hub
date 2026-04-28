import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';
import type { IMarkdownSanitizer } from '../../../domain/interaction/ports/markdown-sanitizer.js';

const ALLOWED_TAGS: sanitizeHtml.IOptions['allowedTags'] = [
  'p', 'br', 'strong', 'em', 'code', 'pre', 'blockquote',
  'ul', 'ol', 'li', 'a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
];

const ALLOWED_ATTRIBUTES: sanitizeHtml.IOptions['allowedAttributes'] = {
  a: ['href'],
};

export class MarkedSanitizeHtmlSanitizer implements IMarkdownSanitizer {
  sanitize(rawMarkdown: string): string {
    const html = marked.parse(rawMarkdown, { async: false }) as string;
    return sanitizeHtml(html, {
      allowedTags: ALLOWED_TAGS,
      allowedAttributes: ALLOWED_ATTRIBUTES,
    });
  }
}
