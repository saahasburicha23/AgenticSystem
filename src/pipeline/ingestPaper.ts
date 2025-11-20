import { v4 as uuidv4 } from "uuid";
import { withClient } from "../db";
import { PaperInput } from "../types";
import { extractGraphFromPaper } from "../agents/paperAgent";
import { persistExtraction } from "../graph/graphRepository";

/**
 * Create a new ingestion_runs row in 'pending' state.
 */
async function createIngestionRun(
  source: string,
  externalId?: string
): Promise<string> {
  return withClient(async (client) => {
    const id = uuidv4();

    await client.query(
      `
      INSERT INTO ingestion_runs (id, source, paper_external_id, status)
      VALUES ($1, $2, $3, 'pending')
      `,
      [id, source, externalId ?? null]
    );

    return id;
  });
}

/**
 * Mark an ingestion run as errored, used if something fails
 * before persistExtraction runs.
 */
async function markRunError(runId: string, errorMessage: string): Promise<void> {
  await withClient(async (client) => {
    await client.query(
      `
      UPDATE ingestion_runs
      SET status = 'error',
          error_message = $2,
          completed_at = NOW()
      WHERE id = $1
      `,
      [runId, errorMessage]
    );
  });
}

/**
 * High-level pipeline:
 * 1. Create ingestion run
 * 2. Call LLM-based agent to extract nodes/edges
 * 3. Persist them into Postgres (nodes, edges, papers)
 * 4. Mark run as success or error
 */
export async function ingestPaper(
  paper: PaperInput,
  source: string = "manual"
): Promise<void> {
  const externalId = paper.arxivId ?? paper.doi ?? paper.title;
  const runId = await createIngestionRun(source, externalId);

  console.log(`Started ingestion run ${runId} for paper: ${paper.title}`);

  try {
    // Step 2: Call agent (LLM) to extract graph
    const extraction = await extractGraphFromPaper(paper);

    // Step 3: Persist all into Postgres
    await persistExtraction(runId, paper, extraction);

    console.log(`Ingestion run ${runId} completed successfully.`);
  } catch (err) {
    console.error(`Ingestion run ${runId} failed:`, err);
    await markRunError(runId, (err as Error).message);
  }
}
