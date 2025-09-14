import { config } from 'dotenv';
config();

// Start the MCP server
import '../mcp/server';

console.log('[dev] MCP server started');
