export interface GraphNode {
    node_type: string;
    label: string;
    canonical_id?: string | null;
    properties?: Record<string, any>;
  }
  
  export interface GraphEdge {
    src_label?: string;
    dst_label?: string;
    edge_type: string;
    src_id?: string;
    dst_id?: string;
    properties?: Record<string, any>;
  }
  
  export interface ExtractionResult {
    nodes: GraphNode[];
    edges: GraphEdge[];
  }
  
  export interface PaperInput {
    title: string;
    abstract?: string | null;
    fullText: string;
    arxivId?: string | null;
    doi?: string | null;
    year?: number | null;
    venue?: string | null;
    pdfUrl?: string | null;
  }
  