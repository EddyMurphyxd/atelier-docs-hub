import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from '@aws-sdk/client-bedrock-runtime';
import { z } from 'zod';
import type { ILLMPort, ParseResult, ConversationTurnSummary } from '../../domain/search/conversational/ports/llm.port.js';
import { logger } from '../logging/logger.js';

const TIMEOUT_MS = 5_000;

const filtersSchema = z.object({
  filters: z
    .object({
      keywords: z.array(z.string()).default([]),
      contentType: z.enum(['IMAGE', 'DOCUMENT', 'CODE', 'TEXT', 'MARKDOWN']).nullable().default(null),
      authorName: z.string().nullable().default(null),
      tags: z.array(z.string()).default([]),
      dateRange: z
        .object({ from: z.string().nullable(), to: z.string().nullable() })
        .nullable()
        .default(null),
    })
    .nullable(),
  clarification: z.string().nullable(),
});

const SYSTEM_PROMPT = `You are a search filter extractor for an AI content platform.
Given a natural language query and optional conversation context, extract structured search filters as JSON.
Return ONLY valid JSON matching this exact schema — no prose, no markdown fences:

{
  "filters": {
    "keywords": ["string"],
    "contentType": "IMAGE" | "DOCUMENT" | "CODE" | "TEXT" | "MARKDOWN" | null,
    "authorName": "string" | null,
    "tags": ["string"],
    "dateRange": { "from": "ISO8601_date" | null, "to": "ISO8601_date" | null } | null
  } | null,
  "clarification": "string" | null
}

Rules:
- If you can extract filters, set "filters" and set "clarification" to null.
- If the query is too vague to search, set "clarification" to a helpful question and set "filters" to null.
- Never set both "filters" and "clarification" to non-null values.
- Resolve relative dates (e.g. "last week") to absolute ISO 8601 dates.`;

export class BedrockLLMAdapter implements ILLMPort {
  private readonly client: BedrockRuntimeClient;
  private readonly modelId: string;

  constructor(region: string = process.env.AWS_REGION ?? 'us-east-1') {
    this.client = new BedrockRuntimeClient({ region });
    this.modelId =
      process.env.BEDROCK_SEARCH_MODEL ?? 'anthropic.claude-haiku-4-5-20251001';
  }

  async parseQuery(query: string, context: ConversationTurnSummary[]): Promise<ParseResult> {
    const contextSummary =
      context.length > 0
        ? `\nPrior turns (most recent last):\n${context
            .slice(-10)
            .map((t) => `- Query: "${t.query}" → filters: ${JSON.stringify(t.extractedFilters)}`)
            .join('\n')}`
        : '';

    const userMessage = `Query: "${query}"${contextSummary}\nToday's date: ${new Date().toISOString().slice(0, 10)}`;

    const body = JSON.stringify({
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens: 512,
      temperature: 0,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: [{ type: 'text', text: userMessage }] }],
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const cmd = new InvokeModelCommand({
        modelId: this.modelId,
        contentType: 'application/json',
        accept: 'application/json',
        body,
      });

      const response = await this.client.send(cmd, { abortSignal: controller.signal });
      const text = new TextDecoder().decode(response.body);
      const parsed = JSON.parse(text) as { content: Array<{ text: string }> };
      const rawText = parsed.content[0]?.text ?? '';

      return this.parseResponse(rawText);
    } catch (err) {
      const reason = err instanceof Error && err.name === 'AbortError' ? 'timeout' : 'bedrock-error';
      logger.warn({ err, reason }, 'LLM parse failed, fallback will activate');
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  private parseResponse(raw: string): ParseResult {
    try {
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) throw new Error('no JSON found');
      const obj = filtersSchema.parse(JSON.parse(match[0]));

      if (obj.clarification) {
        return { kind: 'clarification', clarification: obj.clarification };
      }
      if (obj.filters) {
        return { kind: 'filters', filters: obj.filters };
      }
    } catch (err) {
      logger.warn({ err, raw }, 'failed to parse LLM response');
    }
    throw new Error('unparseable LLM response');
  }
}
