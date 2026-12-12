const extractCleanJson = (text) => {
    if (!text) return "";
    
    // First, try to find a ```json block
    const jsonBlocks = Array.from(text.matchAll(/```json\s*([\s\S]*?)\s*```/gi));
    if (jsonBlocks.length > 0) {
      return jsonBlocks[jsonBlocks.length - 1][1].trim();
    }
    
    // Fallback: match any ``` block
    const blocks = Array.from(text.matchAll(/```\s*([\s\S]*?)\s*```/gi));
    if (blocks.length > 0) {
      return blocks[blocks.length - 1][1].trim();
    }
    
    // Fallback 3: Use responseSchema instead
    return text.trim();
};
