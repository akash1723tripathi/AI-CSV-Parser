const { GoogleGenAI } = require("@google/genai");

async function checkModels() {
  const fs = require("fs");
  const path = require("path");
  
  const envPath = path.join(__dirname, "..", ".env.local");
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, "utf-8");
    for (const line of envContent.split("\n")) {
      const match = line.match(/^\s*([^#=\s]+)\s*=\s*(.*)\s*$/);
      if (match) {
        process.env[match[1]] = match[2].replace(/'|"/g, "").trim();
      }
    }
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const ai = new GoogleGenAI({ apiKey });
  
  try {
    console.log("Listing models...");
    let pageToken;
    let count = 0;
    do {
      const response = await ai.models.list({ pageToken, pageSize: 100 });
      for (const m of response.models || []) {
        console.log(`- ${m.name}`);
        count++;
      }
      pageToken = response.nextPageToken;
    } while (pageToken);
    console.log(`Total models found: ${count}`);
  } catch (err) {
    console.error("Error:", err.message);
  }
}

checkModels();
