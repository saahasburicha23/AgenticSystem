import { z } from "zod";
import { callLLM } from "../llm/client";
import { ExtractionResult, GraphNode, GraphEdge, PaperInput } from "../types";

const nodeSchema = z.object({
  node_type: z.string(),
  label: z.string(),
  canonical_id: z.string().nullable().optional(),
  properties: z.record(z.any()).optional()
});

const edgeSchema = z.object({
  src_label: z.string(),
  dst_label: z.string(),
  edge_type: z.string(),
  properties: z.record(z.any()).optional()
});

const extractionSchema = z.object({
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema)
});

export async function extractGraphFromPaper(
  paper: PaperInput
): Promise<ExtractionResult> {
  const truncatedBody =
    paper.fullText.length > 8000
      ? paper.fullText.slice(0, 8000)
      : paper.fullText;

  const prompt = `
You are an expert AI research assistant. Read the following paper about Gaussian Splatting
and extract a knowledge graph.

Return ONLY valid JSON with this exact shape:

{
  "nodes": [
    {
      "node_type": "paper" | "concept" | "author" | "method" | "dataset" | "metric",
      "label": "string",
      "canonical_id": "optional string or null",
      "properties": { "optional": "metadata" }
    }
  ],
  "edges": [
    {
      "src_label": "label of source node (must match a node.label)",
      "dst_label": "label of destination node",
      "edge_type": "introduces" | "improves_on" | "extends" | "evaluates" | "uses" | "authored_by",
      "properties": { "optional": "metadata such as rationale or evidence quote" }
    }
  ]
}

Guidelines:
- Create at least one "paper" node representing THIS paper.
- Include concept nodes for key ideas (e.g. "3D Gaussian Splatting", "radiance field").
- Use "improves_on" edges from newer methods to baselines they improve.
- Use "authored_by" edges from the paper node to author nodes.
- Use concise, stable labels so other papers can reference the same concepts later.

PAPER METADATA
Title: ${paper.title}
Abstract: ${paper.abstract ?? "N/A"}
Venue: ${paper.venue ?? "N/A"}
Year: ${paper.year ?? "N/A"}
External IDs: arXiv=${paper.arxivId ?? "N/A"}, DOI=${paper.doi ?? "N/A"}

PAPER BODY (truncated if long):
${truncatedBody}
`;

  const raw = await callLLM(prompt);

  // Strip optional ```json ``` fences if the model includes them
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/, "")
    .trim();

  let parsed: any;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    console.error("Failed to parse LLM JSON. Raw response:\n", raw);
    throw new Error(`Could not parse LLM response as JSON: ${(err as Error).message}`);
  }

  const validated = extractionSchema.parse(parsed);

  const nodes: GraphNode[] = validated.nodes;
  const edges: GraphEdge[] = validated.edges;

  return { nodes, edges };
}
