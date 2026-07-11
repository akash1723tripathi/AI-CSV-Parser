const fs = require("fs");
const path = require("path");

async function runTest() {
  console.log("Starting End-to-End API Integration Test...");

  const csvPath = path.join(__dirname, "..", "public", "sample-lead-export.csv");
  if (!fs.existsSync(csvPath)) {
    console.error("Error: sample CSV not found at", csvPath);
    process.exit(1);
  }

  console.log("Reading CSV file...");
  const csvBuffer = fs.readFileSync(csvPath);

  // 1. Test POST /api/import/parse
  console.log("\n--- Testing Phase 5: POST /api/import/parse ---");
  
  // Construct a multipart/form-data request manually in Node
  const boundary = "----TestBoundary" + Math.random().toString(36).slice(2);
  const header = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="sample-lead-export.csv"\r\nContent-Type: text/csv\r\n\r\n`;
  const footer = `\r\n--${boundary}--\r\n`;
  
  const payload = Buffer.concat([
    Buffer.from(header, "utf-8"),
    csvBuffer,
    Buffer.from(footer, "utf-8")
  ]);

  const parseResponse = await fetch("http://localhost:3000/api/import/parse", {
    method: "POST",
    headers: {
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
    },
    body: payload
  });

  const parseJson = await parseResponse.json();
  if (!parseResponse.ok || !parseJson.success) {
    console.error("Parse route failed:", parseResponse.status, parseJson);
    process.exit(1);
  }

  console.log("Parse successful!");
  console.log(`Columns found: ${parseJson.data.columns.join(", ")}`);
  console.log(`Total rows parsed: ${parseJson.data.totalRows}`);
  if (parseJson.data.warnings?.length > 0) {
    console.log("Warnings:", parseJson.data.warnings);
  }

  // 2. Test POST /api/import/extract
  console.log("\n--- Testing Phase 4/5: POST /api/import/extract ---");
  console.log("Sending rows to LLM mapper...");

  const extractStart = Date.now();
  const extractResponse = await fetch("http://localhost:3000/api/import/extract", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ rows: parseJson.data.rows })
  });

  const extractJson = await extractResponse.json();
  const extractDuration = ((Date.now() - extractStart) / 1000).toFixed(1);

  if (!extractResponse.ok || !extractJson.success) {
    console.error(`Extract route failed (${extractResponse.status}):`, JSON.stringify(extractJson, null, 2));
    process.exit(1);
  }

  console.log(`Extract successful in ${extractDuration}s!`);
  console.log(`Imported: ${extractJson.data.totalImported} records`);
  console.log(`Skipped: ${extractJson.data.totalSkipped} records`);
  
  console.log("\n--- Sample Imported Record ---");
  if (extractJson.data.imported.length > 0) {
    console.log(JSON.stringify(extractJson.data.imported[0], null, 2));
  } else {
    console.log("None");
  }

  console.log("\n--- Sample Skipped Record ---");
  if (extractJson.data.skipped.length > 0) {
    console.log(JSON.stringify(extractJson.data.skipped[0], null, 2));
  } else {
    console.log("None");
  }
}

runTest().catch((err) => {
  console.error("Test execution error:", err);
  process.exit(1);
});
