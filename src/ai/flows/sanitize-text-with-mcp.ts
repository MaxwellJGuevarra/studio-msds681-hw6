// src/ai/flows/sanitize-text-with-mcp.ts
'use server';
/**
 * @fileOverview This file defines a Genkit flow that intelligently selects and applies a sanitization tool
 * from an MCP server to a given text based on a user-specified sanitization request.
 *
 * @exports sanitizeTextWithMCP - The main function to sanitize text with MCP.
 */

import { z } from 'zod';
import { ai } from '../../lib/ai';
import { Client } from '../../mcp/client';

const inputSchema = z.object({
  text: z.string(),
  sanitizationRequest: z.string(), // free-form user intent
});
type Input = z.infer<typeof inputSchema>;

const outputSchema = z.object({
  sanitizedText: z.string(),
  toolUsed: z.string(),
});
type Output = z.infer<typeof outputSchema>;

// Define a schema for the AI's response, which includes the sanitized text and the tool it decided to use.
const SanitizationResponseSchema = z.object({
  sanitizedText: z.string().describe('The resulting text after sanitization.'),
  toolUsed: z.string().describe('The name of the single tool that was used.'),
});

export async function sanitizeTextWithMCP(
  raw: Input,
  onProgress?: (step: string) => void
): Promise<Output> {
  onProgress?.('mcp_connect_start');
  const client = new Client({ name: 'SanitizeAI-Web', version: '1.0.0' });

  const url = `http://0.0.0.0:${process.env.MCP_PORT ?? 9003}/mcp`;
  await client.connect({ url, transport: 'http' });
  onProgress?.('mcp_connect_finish');

  onProgress?.('list_tools');
  const toolList = await client.listTools();

  onProgress?.('select_tool');
  const { text: userText, sanitizationRequest } = inputSchema.parse(raw);

  // Combine tool selection and execution into a single LLM call.
  onProgress?.('tool_exec_start');
  const llmResp = await ai.generate({
    model: 'googleai/gemini-2.5-pro',
    prompt:
      `You are an assistant that sanitizes text. First, you must select exactly ONE tool from the list below ` +
      `to satisfy the user's request. Then, apply the logic of that tool to the user's text to produce the sanitized output.\n\n` +
      `User request: "${sanitizationRequest}"\n` +
      `User text: "${userText}"\n\n` +
      `Available tools:\n` +
      toolList.tools.map((t) => ` - ${t.name}: ${t.description}`).join('\n') +
      `\n\n` +
      `Respond with the sanitized text and the name of the tool you used.`,
    output: {
      schema: SanitizationResponseSchema,
    },
  });
  onProgress?.('tool_exec_finish');

  const output = llmResp.output;
  if (!output) {
    throw new Error('Model did not return the expected output');
  }

  return {
    sanitizedText: output.sanitizedText,
    toolUsed: output.toolUsed,
  };
}
