const extractCleanJson = (text) => {
    if (!text) return "";
    const blocks = Array.from(text.matchAll(/```(?:json)?\s*([\s\S]*?)\s*```/gi));
    if (blocks.length > 0) {
      return blocks[blocks.length - 1][1].trim();
    }
    return text.trim();
  };

const input = `tool_code
print(google_search.search(queries=["venture capital firms", "top VC firms"]))
\`\`\`

thought
I will search for the firms.

\`\`\`json
[
  { "name": "Early Light" }
]
\`\`\`
`;
console.log("Extracted: ", extractCleanJson(input));
