// src/mcp/server.ts
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/server';
import { ai } from '../lib/ai'; // your Genkit instance
import { definePrompt } from '@genkit-ai/ai';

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
    execute: async ({ text }) => {
      const prompt = definePrompt(
        {
          name: `${name}Prompt`,
          inputSchema: z.object({ text: z.string() }),
          outputSchema: z.object({ sanitizedText: z.string() }),
          model: 'googleai/gemini-2.5-pro',
        },
        async (input) => ({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: input.text },
          ],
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
  'You are a PII anonymiser.  Return only the anonymised text.'
);

addSanitizationTool(
  server,
  'redact_financial',
  'Redacts IBAN, credit-card numbers, crypto wallets, sort codes, etc.',
  'You are a financial-data redactor.  Return only the redacted text.'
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
