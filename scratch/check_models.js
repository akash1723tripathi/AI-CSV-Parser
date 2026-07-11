const { GoogleGenAI } = require("@google/genai");

async function checkModels() {
  const fs = require("fs");
  const path = require("path");
  
  // Load .env.local manually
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
  if (!apiKey) {
    console.error("No API key found in env!");
    return;
  }
  
  const ai = new GoogleGenAI({ apiKey });
  
  console.log("Checking available models...");
  try {
    const response = await ai.models.list();
    console.log("Full response:", JSON.stringify(response, null, 2));
  } catch (err) {
    console.error("Error listing models:", err.message || err);
  }
}

checkModels();
