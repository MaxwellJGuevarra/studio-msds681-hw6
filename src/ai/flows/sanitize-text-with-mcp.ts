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

// Define a schema for the AI's desired tool call
const ToolCallOutputSchema = z.object({
  toolName: z.string().describe('The name of the single tool to be called.'),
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

  const llmResp = await ai.generate({
    model: 'googleai/gemini-2.5-pro',
    prompt:
      `You are an assistant that picks exactly ONE tool from the list below ` +
      `to satisfy the user's request.\n\n` +
      `User request: "${sanitizationRequest}"\n` +
      `User text (first 200 chars): "${userText.slice(0, 200)}"\n\n` +
      `Available tools:\n` +
      toolList.tools.map((t) => ` - ${t.name}: ${t.description}`).join('\n') +
      `\n\n` +
      `Respond with the name of the best tool to use.`,
    output: {
      schema: ToolCallOutputSchema,
    },
  });

  const selectedToolName = llmResp.output?.toolName;
  if (!selectedToolName) {
    throw new Error('Model did not select a tool');
  }

  // Verify the selected tool exists
  const toolExists = toolList.tools.some((t) => t.name === selectedToolName);
  if (!toolExists) {
    throw new Error(`Model selected an invalid tool: ${selectedToolName}`);
  }

  onProgress?.('tool_exec_start');
  const result = await client.callTool({
    name: selectedToolName,
    arguments: { text: userText }, // Pass the original text to the selected tool
  });
  onProgress?.('tool_exec_finish');

  return {
    sanitizedText: (result as any).sanitizedText,
    toolUsed: selectedToolName,
  };
}
