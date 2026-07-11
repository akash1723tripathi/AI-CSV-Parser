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
    console.log("Listing models via iterator...");
    const response = await ai.models.list();
    // Print the keys of response to see how to access it
    console.log("Keys:", Object.keys(response));
    if (response.models) {
      console.log("Found models array of length:", response.models.length);
      response.models.slice(0, 10).forEach(m => console.log(`- ${m.name}`));
    }
  } catch (err) {
    console.error("Error:", err.message);
  }
}

checkModels();
