// src/mcp/server.ts
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { z, ZodType } from 'zod';
import { ai } from '../lib/ai';
import { definePrompt } from '@genkit-ai/ai';
import { zodToJsonSchema } from 'zod-to-json-schema';

// Define a minimal, local MCP server implementation
class McpServer {
  private info: any;
  private capabilities: any;
  private tools: Map<string, any> = new Map();

  constructor(info: any, capabilities: any) {
    this.info = info;
    this.capabilities = capabilities;
  }

  addTool(tool: any) {
    this.tools.set(tool.name, tool);
  }

  async handleRequest(req: any, context: any) {
    const { method, params } = req;
    switch (method) {
      case 'mcp_tool_list':
        return {
          result: {
            tools: Array.from(this.tools.values()).map(
              ({ name, description, inputSchema, outputSchema }) => ({
                name,
                description,
                input_schema: zodToJsonSchema(inputSchema),
                output_schema: zodToJsonSchema(outputSchema),
              })
            ),
          },
        };
      case 'mcp_tool_call':
        const tool = this.tools.get(params.name);
        if (!tool) throw new Error(`Tool not found: ${params.name}`);
        const result = await tool.execute(params.arguments, context);
        return { result };
      default:
        throw new Error(`Unknown method: ${method}`);
    }
  }
}

const PORT = Number(process.env.MCP_PORT ?? 9003);

/* ---------- helper to register one sanitisation tool ---------- */
function addSanitizationTool(
  server: McpServer,
  name: string,
  description: string,
  systemPrompt: string
) {
  server.addTool({
    name,
    description,
    inputSchema: z.object({ text: z.string() }),
    outputSchema: z.object({ sanitizedText: z.string() }),
    execute: async ({ text }: { text: string }) => {
      const prompt = definePrompt(
        {
          name: `${name}Prompt`,
          inputSchema: z.object({ text: z.string() }),
          outputSchema: z.object({ sanitizedText: z.string() }),
          model: 'googleai/gemini-2.5-pro',
        },
        async (input) => ({
          system: systemPrompt,
          messages: [{ role: 'user', content: input.text }],
        })
      );

      const res = await prompt({ text });
      return { sanitizedText: res.sanitizedText };
    },
  });
}

/* ---------- create MCP server ---------- */
const server = new McpServer(
  { name: 'SanitizeAIServer', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

/* ---------- register concrete tools ---------- */
addSanitizationTool(
  server,
  'anonymize_pii',
  'Anonymises names, emails, phone numbers, addresses, dates of birth, etc.',
  'You are a PII anonymiser. Return only the anonymised text.'
);

addSanitizationTool(
  server,
  'redact_financial',
  'Redacts IBAN, credit-card numbers, crypto wallets, sort codes, etc.',
  'You are a financial-data redactor. Return only the redacted text.'
);

/* ---------- expose over plain HTTP ---------- */
const app = express();
app.use(cors({ origin: '*' })); // dev only
app.use(express.json());

app.post('/mcp', (req, res, next) => {
  server
    .handleRequest(req.body, { sessionId: req.ip })
    .then((resp) => res.json(resp))
    .catch(next);
});

createServer(app).listen(PORT, () =>
  console.log(`[MCP] SanitizeAIServer listening on :${PORT}`)
);
