const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf-8');

// The pattern to match is typically:
// const cleanJson = extractCleanJson(something);
// res.json({ result: cleanJson });
// Or similar if/else blocks.
// I'll replace each known occurrence.

// For autofill-company
const oldAutofill = `      const cleanJson = extractCleanJson(response.text);
      res.json({ result: cleanJson });`;
const newAutofill = `      const cleanJson = extractCleanJson(response.text);
      let parsed = cleanJson;
      try { parsed = JSON.parse(cleanJson); } catch (e) {}
      res.json({ result: parsed });`;
code = code.replace(oldAutofill, newAutofill);

// For generate-icp
const oldIcp = `      const cleanJson = extractCleanJson(textResult);
      if (cleanJson) {
        res.json({ result: cleanJson });
      }`;
const newIcp = `      const cleanJson = extractCleanJson(textResult);
      if (cleanJson) {
        let parsed = cleanJson;
        try { parsed = JSON.parse(cleanJson); } catch (e) {}
        res.json({ result: parsed });
      }`;
code = code.replace(oldIcp, newIcp);

// For research-account
const oldResearch = `      const cleanJson = extractCleanJson(textResult);
      if (cleanJson) {
        res.json({ result: cleanJson });
      }`;
const newResearch = `      const cleanJson = extractCleanJson(textResult);
      if (cleanJson) {
        let parsed = cleanJson;
        try { parsed = JSON.parse(cleanJson); } catch (e) {}
        res.json({ result: parsed });
      }`;
code = code.replace(oldResearch, newResearch);

// For sales-outreach-strategy
const oldStrategy = `      const cleanJson = extractCleanJson(textResult);
      if (cleanJson) {
        res.json({ result: cleanJson });
      }`;
const newStrategy = `      const cleanJson = extractCleanJson(textResult);
      if (cleanJson) {
        let parsed = cleanJson;
        try { parsed = JSON.parse(cleanJson); } catch (e) {}
        res.json({ result: parsed });
      }`;
code = code.replace(oldStrategy, newStrategy);

fs.writeFileSync('server.ts', code);
console.log('Patched all JSON endpoints');
