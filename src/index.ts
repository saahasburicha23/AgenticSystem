import fs from "fs";
import path from "path";
import { ingestPaper } from "./pipeline/ingestPaper";
import { PaperInput } from "./types";

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.error("Usage: npm run dev <paper-json-path>");
    process.exit(1);
  }

  const filePath = path.resolve(args[0]);

  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(filePath, "utf8");

  let paper: PaperInput;
  try {
    paper = JSON.parse(raw);
  } catch (err) {
    console.error("Failed to parse JSON from file:", err);
    process.exit(1);
    return;
  }

  console.log(`Ingesting paper: ${paper.title}`);

  try {
    await ingestPaper(paper, "local_json");
    console.log("Done.");
  } catch (err) {
    console.error("Ingestion failed:", err);
    process.exit(1);
  }
}

main();
