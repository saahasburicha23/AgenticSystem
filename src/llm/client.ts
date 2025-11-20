import { CONFIG } from "../config";

export async function callLLM(prompt: string): Promise<string> {
  if (!CONFIG.llmApiKey) {
    throw new Error("LLM_API_KEY is not set in environment variables");
  }

  // Call the OpenAI Chat Completions API
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${CONFIG.llmApiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: CONFIG.llmModel,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2
    })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`LLM API error (${response.status}): ${text}`);
  }

  const json = await response.json();
  const output = json.choices?.[0]?.message?.content;

  if (!output) {
    throw new Error("LLM returned no message content");
  }

  return output;
}
