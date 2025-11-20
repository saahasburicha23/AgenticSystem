import dotenv from "dotenv";

dotenv.config();

export const CONFIG = {
  // Example: postgres://user:password@localhost:5432/agentic_system
  pgUrl:
    process.env.PG_CONNECTION_STRING ??
    "postgres://postgres:postgres@localhost:5432/agentic_system",

  // Your LLM provider API key (OpenAI, etc.)
  llmApiKey: process.env.LLM_API_KEY ?? "",

  // Default LLM model name
  llmModel: process.env.LLM_MODEL ?? "gpt-4.1-mini"
};
