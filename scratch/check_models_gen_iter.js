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
    console.log("Listing models via async generator...");
    const list = await ai.models.list();
    let count = 0;
    for await (const m of list) {
      console.log(`- ${m.name}`);
      count++;
    }
    console.log(`Total models iterated: ${count}`);
  } catch (err) {
    console.error("Error:", err.message);
  }
}

checkModels();
