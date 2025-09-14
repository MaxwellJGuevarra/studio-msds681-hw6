// src/mcp/client.ts
// A minimal MCP client, sufficient for this demo.
// A full SDK is available at https://github.com/ModelContext/mcp-sdk-js
import { z, ZodType } from 'zod';

export class Client {
  private _info: { name: string; version: string };
  private _url: string = '';
  private _transport: 'http' = 'http'; // only http for now
  private _sessionId: string = '';

  constructor(info: { name: string; version: string }) {
    this._info = info;
  }

  async connect(opts: { url: string; transport: 'http' }): Promise<void> {
    this._url = opts.url;
    this._transport = opts.transport;
  }

  private async _sendRequest(
    method: string,
    params: any = {}
  ): Promise<any> {
    const headers = { 'Content-Type': 'application/json' };
    const body = JSON.stringify({
      mcp_version: '1.0',
      id: `${Date.now()}`,
      method,
      params,
      client: { ...this._info, session_id: this._sessionId },
    });
    const response = await fetch(this._url, { method: 'POST', headers, body });
    if (!response.ok)
      throw new Error(`HTTP error! status: ${response.status}`);
    const json = await response.json();
    if (json.error) throw new Error(json.error.message);
    return json.result;
  }

  async listTools(): Promise<{
    tools: Array<{
      name: string;
      description: string;
      inputSchema: ZodType;
      outputSchema: ZodType;
    }>;
  }> {
    const res = await this._sendRequest('mcp_tool_list');
    return {
      tools: res.tools.map((t: any) => ({
        ...t,
        inputSchema: z.object(this._jsonSchemaToZod(t.input_schema)),
        outputSchema: z.object(this._jsonSchemaToZod(t.output_schema)),
      })),
    };
  }

  async callTool(params: { name: string; arguments: any }): Promise<any> {
    return this._sendRequest('mcp_tool_call', params);
  }

  // A very basic converter from JSON Schema to Zod.
  private _jsonSchemaToZod(schema: any): Record<string, ZodType> {
    const zodSchema: Record<string, ZodType> = {};
    for (const key in schema.properties) {
      const prop = schema.properties[key];
      switch (prop.type) {
        case 'string':
          zodSchema[key] = z.string();
          break;
        case 'number':
          zodSchema[key] = z.number();
          break;
        case 'boolean':
          zodSchema[key] = z.boolean();
          break;
        // ... add other types as needed
        default:
          zodSchema[key] = z.any();
      }
    }
    return zodSchema;
  }
}
