# **App Name**: SanitizeAI

## Core Features:

- Text Input: Allows users to input free-form text for sanitization.
- Sanitization Intent Selection: Allows users to select a sanitization intent (e.g., 'Anonymize PII').
- Intelligent Tool Selection: Uses Google Gemini 2.5 Pro as a tool to pick the correct sanitization tool using a Model Context Protocol.
- MCP Server Execution: Executes the selected tool on a stand-alone Model Context Protocol (MCP) server.
- Streaming Progress: Streams the progress of the sanitization back to the browser using React Server Components.
- View Raw Output: Offers a feature to view the raw, unsanitized text for comparison.

## Style Guidelines:

- Primary color: Soft lavender (#E6E6FA) to represent data privacy and cleanliness.
- Background color: Light gray (#F5F5F5), creating a clean, neutral backdrop.
- Accent color: Deep purple (#4B0082) for interactive elements, drawing focus and representing security.
- Body and headline font: 'Inter', a grotesque-style sans-serif, for a modern and neutral look suitable for both headlines and body text.
- Note: currently only Google Fonts are supported.
- Use simple, clear icons to represent data types and actions. Opt for outlined icons for a cleaner aesthetic.
- A clean, intuitive layout that clearly separates input, action, and output areas is required.