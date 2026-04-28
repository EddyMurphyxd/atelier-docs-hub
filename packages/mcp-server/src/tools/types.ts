import type { z, ZodRawShape } from 'zod';
import type { BackendClient } from '../backend/client.js';

export interface ToolContext {
  backend: BackendClient;
  apiKey: string;
  frontendBaseUrl: string;
}

export interface ToolDefinition<Shape extends ZodRawShape> {
  name: string;
  title: string;
  description: string;
  inputSchema: Shape;
  handler(input: z.infer<z.ZodObject<Shape>>, ctx: ToolContext): Promise<unknown>;
}
