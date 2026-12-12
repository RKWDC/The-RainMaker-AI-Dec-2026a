const fs = require('fs');
const path = require('path');

const serverFile = path.join(__dirname, 'server.ts');
let code = fs.readFileSync(serverFile, 'utf8');

const endpoints = `
  app.post("/api/gemini/get-zip-code", async (req, res) => {
    try {
      const { location } = req.body;
      if (!location) return res.status(400).json({ error: "location required" });

      const prompt = \`Extract just the primary 5-digit ZIP code for the following location: "\${location}". Return only the 5-digit zip code as a string, no additional text or quotes. If it's a general region, return the most prominent zip code in that region.\`;

      const ai = new (require('@google/genai').GoogleGenAI)({ apiKey: process.env.GEMINI_API_KEY });
      const geminiRes = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: { temperature: 0.1 }
      });
      
      const zip = geminiRes.text?.trim() || "";
      res.json({ result: zip.replace(/[^0-9]/g, '').slice(0, 5) });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Failed to get zip code" });
    }
  });

  app.post("/api/gemini/enrich-investor", async (req, res) => {
    try {
      const { name } = req.body;
      if (!name) return res.status(400).json({ error: "name required" });

      const prompt = \`Research the venture capital firm or investor named "\${name}".
Return a JSON object with the following fields:
- headquarters (string)
- website (string)
- stages (array of strings, e.g. ["Seed", "Series A"])
- sectors (array of strings)
- minCheck (number, e.g. 500000)
- maxCheck (number, e.g. 5000000)
- latestAnnouncement (string, a 1-sentence summary of a recent investment or fund raised)
Return only raw JSON, no markdown formatting.\`;

      const ai = new (require('@google/genai').GoogleGenAI)({ apiKey: process.env.GEMINI_API_KEY });
      const geminiRes = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: { temperature: 0.2, responseMimeType: "application/json" }
      });
      
      res.json({ result: geminiRes.text });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Failed to enrich investor" });
    }
  });

  app.post("/api/gemini/discover-investors", async (req, res) => {
    try {
      const { location, count, excludeNames } = req.body;
      const prompt = \`Identify \${count || 5} active venture capital funds or institutional investors headquartered in or near "\${location}".
Exclude the following firms: \${(excludeNames || []).join(', ')}.
Return a JSON array of objects, each with:
- name (string)
- investorTypes (array of strings, e.g. ["Venture Capital"])
- headquarters (string)
- stages (array of strings)
- sectors (array of strings)
- website (string)
- minCheck (number)
- maxCheck (number)
- latestAnnouncement (string)
Return only raw JSON, no markdown.\`;

      const ai = new (require('@google/genai').GoogleGenAI)({ apiKey: process.env.GEMINI_API_KEY });
      const geminiRes = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: { temperature: 0.3, responseMimeType: "application/json" }
      });
      
      res.json({ result: geminiRes.text });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Failed to discover investors" });
    }
  });

  app.post("/api/gemini/research-investor", async (req, res) => {
    try {
      const { name, currentData } = req.body;
      const prompt = \`Deep dive research on the venture capital firm "\${name}".
Current known data: \${JSON.stringify(currentData)}.
Return a JSON object with updated/refined fields (fill in missing data or correct inaccurate data):
- headquarters (string)
- website (string)
- investorTypes (array of strings)
- stages (array of strings)
- sectors (array of strings)
- minCheck (number)
- maxCheck (number)
- latestAnnouncement (string)
Return only raw JSON, no markdown.\`;

      const ai = new (require('@google/genai').GoogleGenAI)({ apiKey: process.env.GEMINI_API_KEY });
      const geminiRes = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: { temperature: 0.2, responseMimeType: "application/json" }
      });
      
      res.json({ result: geminiRes.text });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Failed to research investor" });
    }
  });

  app.post("/api/gemini/research-announcement", async (req, res) => {
    try {
      const { name } = req.body;
      const prompt = \`Find the most recent major announcement, fund raise, or investment made by the venture firm "\${name}".
Return a JSON object with a single field:
- latestAnnouncement (string, a concise 1-sentence summary)
Return only raw JSON, no markdown.\`;

      const ai = new (require('@google/genai').GoogleGenAI)({ apiKey: process.env.GEMINI_API_KEY });
      const geminiRes = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: { temperature: 0.2, responseMimeType: "application/json" }
      });
      
      res.json({ result: geminiRes.text });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Failed to research announcement" });
    }
  });
`;

if (!code.includes('app.post("/api/gemini/get-zip-code"')) {
  // Find where to insert (before the Vite middleware or status endpoints)
  code = code.replace(/app\.get\("\/api\/status"/, endpoints + '\n  app.get("/api/status"');
  fs.writeFileSync(serverFile, code);
  console.log('Endpoints added.');
} else {
  console.log('Endpoints already exist.');
}
