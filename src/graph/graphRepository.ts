import { v4 as uuidv4 } from "uuid";
import { withClient } from "../db";
import { ExtractionResult, GraphEdge, GraphNode, PaperInput } from "../types";

/**
 * Upsert a node using (node_type, label) as a natural key.
 * Returns the node's ID.
 */
async function upsertNode(client: any, node: GraphNode): Promise<string> {
  const res = await client.query(
    `
    INSERT INTO nodes (id, node_type, label, canonical_id, properties)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (node_type, label) DO UPDATE
      SET properties = nodes.properties || EXCLUDED.properties
    RETURNING id
    `,
    [
      uuidv4(),
      node.node_type,
      node.label,
      node.canonical_id ?? null,
      node.properties ?? {}
    ]
  );

  return res.rows[0].id as string;
}

/**
 * Insert a single edge. Assumes src_id and dst_id are already resolved.
 */
async function insertEdge(client: any, edge: GraphEdge): Promise<string> {
  if (!edge.src_id || !edge.dst_id) {
    throw new Error("insertEdge requires src_id and dst_id");
  }

  const res = await client.query(
    `
    INSERT INTO edges (id, src_id, dst_id, edge_type, properties)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id
    `,
    [uuidv4(), edge.src_id, edge.dst_id, edge.edge_type, edge.properties ?? {}]
  );

  return res.rows[0].id as string;
}

/**
 * Persist the extraction result:
 * - upsert all nodes
 * - create/update the paper row
 * - create all edges
 * - mark the ingestion run as success/failure
 */
export async function persistExtraction(
  runId: string,
  paper: PaperInput,
  extraction: ExtractionResult
): Promise<void> {
  await withClient(async (client) => {
    await client.query("BEGIN");

    try {
      // 1) Upsert all nodes, track label -> id
      const labelToId = new Map<string, string>();

      for (const node of extraction.nodes) {
        const id = await upsertNode(client, node);
        labelToId.set(node.label, id);
      }

      // 2) Ensure this paper has a 'paper' node + row in papers table
      const paperLabel = paper.title;
      let paperNodeId = labelToId.get(paperLabel);

      if (!paperNodeId) {
        paperNodeId = await upsertNode(client, {
          node_type: "paper",
          label: paperLabel,
          canonical_id: paper.arxivId ?? paper.doi ?? null,
          properties: {
            venue: paper.venue,
            year: paper.year
          }
        });
        labelToId.set(paperLabel, paperNodeId);
      }

      await client.query(
        `
        INSERT INTO papers (
          node_id, title, abstract, venue, year, doi, arxiv_id, pdf_url, full_text
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (node_id) DO UPDATE
          SET abstract = EXCLUDED.abstract,
              venue   = EXCLUDED.venue,
              year    = EXCLUDED.year,
              doi     = EXCLUDED.doi,
              arxiv_id = EXCLUDED.arxiv_id,
              pdf_url = EXCLUDED.pdf_url,
              full_text = EXCLUDED.full_text
        `,
        [
          paperNodeId,
          paper.title,
          paper.abstract ?? null,
          paper.venue ?? null,
          paper.year ?? null,
          paper.doi ?? null,
          paper.arxivId ?? null,
          paper.pdfUrl ?? null,
          paper.fullText
        ]
      );

      // 3) Insert edges (skip any that reference missing labels)
      for (const e of extraction.edges) {
        const srcId = labelToId.get(e.src_label!);
        const dstId = labelToId.get(e.dst_label!);

        if (!srcId || !dstId) {
          console.warn("Skipping edge with unresolved labels", e);
          continue;
        }

        await insertEdge(client, {
          ...e,
          src_id: srcId,
          dst_id: dstId
        });
      }

      // 4) Mark run as success
      await client.query(
        `UPDATE ingestion_runs
         SET status = 'success', completed_at = NOW()
         WHERE id = $1`,
        [runId]
      );

      await client.query("COMMIT");
    } catch (err) {
      // Mark run as error and rollback
      await client.query(
        `UPDATE ingestion_runs
         SET status = 'error',
             error_message = $2,
             completed_at = NOW()
         WHERE id = $1`,
        [runId, (err as Error).message]
      );
      await client.query("ROLLBACK");
      throw err;
    }
  });
}
