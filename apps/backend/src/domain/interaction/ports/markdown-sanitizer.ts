export interface IMarkdownSanitizer {
  sanitize(rawMarkdown: string): string;
}
