-- Graph nodes
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS nodes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    node_type TEXT NOT NULL,          -- 'paper', 'concept', 'author', 'method', 'dataset', 'metric', ...
    label TEXT NOT NULL,
    canonical_id TEXT,
    properties JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_nodes_type_label
    ON nodes(node_type, label);

CREATE INDEX IF NOT EXISTS idx_nodes_type ON nodes(node_type);
CREATE INDEX IF NOT EXISTS idx_nodes_label_trgm
    ON nodes USING GIN (label gin_trgm_ops);

-- Graph edges
CREATE TABLE IF NOT EXISTS edges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    src_id UUID NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
    dst_id UUID NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
    edge_type TEXT NOT NULL,          -- 'introduces', 'improves_on', 'extends', 'evaluates', 'uses', 'authored_by', ...
    properties JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_edges_src ON edges(src_id);
CREATE INDEX IF NOT EXISTS idx_edges_dst ON edges(dst_id);
CREATE INDEX IF NOT EXISTS idx_edges_type ON edges(edge_type);

-- Papers table (1–1 with a 'paper' node)
CREATE TABLE IF NOT EXISTS papers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    node_id UUID NOT NULL UNIQUE REFERENCES nodes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    abstract TEXT,
    venue TEXT,
    year INT,
    doi TEXT,
    arxiv_id TEXT,
    pdf_url TEXT,
    full_text TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_papers_title_trgm
    ON papers USING GIN (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_papers_arxiv_id ON papers(arxiv_id);

-- Ingestion runs (for auditing / debugging)
CREATE TABLE IF NOT EXISTS ingestion_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source TEXT NOT NULL,          -- 'manual', 'arxiv', 'local_json', etc.
    paper_external_id TEXT,
    status TEXT NOT NULL,          -- 'pending', 'success', 'error'
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- Raw LLM extraction events per run
CREATE TABLE IF NOT EXISTS extraction_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ingestion_run_id UUID NOT NULL REFERENCES ingestion_runs(id) ON DELETE CASCADE,
    llm_model TEXT NOT NULL,
    prompt TEXT NOT NULL,
    raw_response JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
