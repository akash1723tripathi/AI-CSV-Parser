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
    const response = await ai.models.list();
    console.log("Flash models supporting generateContent:");
    for (const m of response.models || []) {
      const name = m.name.toLowerCase();
      const hasFlash = name.includes("flash");
      const supportsGen = m.supportedActions && m.supportedActions.includes("generateContent");
      if (hasFlash && supportsGen) {
        console.log(`- ${m.name}`);
      }
    }
  } catch (err) {
    console.error("Error:", err.message);
  }
}

checkModels();
