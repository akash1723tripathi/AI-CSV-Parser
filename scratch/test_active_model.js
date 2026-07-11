const { GoogleGenAI } = require("@google/genai");

async function testModels() {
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
  
  const candidateModels = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-flash-latest",
    "gemini-3.5-flash"
  ];
  
  console.log("Testing candidate models for content generation...");
  for (const m of candidateModels) {
    try {
      const res = await ai.models.generateContent({
        model: m,
        contents: "Respond with the word: success"
      });
      console.log(`✅ Model '${m}' works! Response:`, res.text.trim());
      process.exit(0); // Exit on first working model
    } catch (err) {
      console.log(`❌ Model '${m}' failed:`, err.message.slice(0, 150));
    }
  }
}

testModels();
