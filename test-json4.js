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
    
    let cleanedText = text.trim();
    // Sometimes the model forgets the opening or closing braces for the outermost object
    if (!cleanedText.startsWith('{') && !cleanedText.startsWith('[')) {
      // If it looks like it's missing the opening brace for an object
      if (cleanedText.includes('":')) {
         cleanedText = '{' + cleanedText;
      }
    }
    if (cleanedText.startsWith('{') && !cleanedText.endsWith('}')) {
       cleanedText = cleanedText + '"}'; // close quote just in case
    }
    if (cleanedText.startsWith('[') && !cleanedText.endsWith(']')) {
       cleanedText = cleanedText + ']';
    }
    
    // In our specific error case, it starts with an array but is supposed to be an object
    // "connectionSteps": [ ... ], "coldEmail": ...
    if (cleanedText.startsWith('[') && cleanedText.includes('",\n"coldEmail":')) {
      cleanedText = '{\n"connectionSteps": ' + cleanedText;
      if (!cleanedText.endsWith('}')) {
          if (!cleanedText.endsWith('"')) cleanedText += '"';
          cleanedText += '}';
      }
    }
    
    return cleanedText;
  };
const input = `[
{
"step": 1,
"description": "Craft and send the tailored 'warmIntro' email to Zachary Leonsis. This email should clearly state the purpose of the outreach, provide a concise overview of OneX, explain the fit with Accel, and make it easy for Zachary to forward the request or make the introduction. Attach a concise one-pager if available."
}
],
"coldEmail": "Subject: OneX: Enterprise AI Observability & Compliance (Seed Round) - Alignment with Accel's Enterprise AI Focus\n\nDear [Partner Name],\n\nMy name is [Your Name], and I'm the CEO of OneX. We're building an enterprise AI observability, compliance, and guardrails platform, providing real-time \"inside-the-brain\" neural monitoring to ensure model reliability and automated governance for safe, auditable AI systems in production.\n\nI'm reaching out because of Accel's impressive history of investing in foundational enterprise technology and AI companies, particularly at the early stage. Given your firm's active interest in the AI and cybersecurity sectors, I believe you would immediately recognize the critical need for a solution like OneX as enterprises rapidly deploy AI but struggle with auditability, compliance, and hidden risks. Our platform directly addresses these challenges through exposed activations, embeddings, and hidden states, offering FinOps cost optimization and deterministic agent orchestration.\n\nWe are currently raising a $10M Seed round. I'd be grateful for the opportunity to share more about how OneX is enabling organizations to confidently deploy and maintain AI at scale. Would you be open to a brief 15-minute call sometime next week?\n\nThank you for your time and consideration.\n\nBest regards,\n[Your Name]\nCEO, OneX\n[OneX Website]\n[OneX LinkedIn]",
"warmIntro": "Subject: Intro Request: OneX (Enterprise AI Observability) -> Accel Partner\n\nHi Zachary,\n\nHope you're having a great week!\n\nI'm reaching out as we share a mutual connection, and I'm currently fundraising for my startup, OneX. We're an enterprise AI observability, compliance, and guardrails platform that provides real-time \"inside-the-brain\" neural monitoring by exposing activations, embeddings, and hidden states. This ensures model reliability and enables automated governance, FinOps cost optimization, and deterministic agent orchestration for safe, auditable AI systems in production.\n\nGiven Accel's strong track record in early-stage enterprise AI and cybersecurity investments, and your general acumen in evaluating emerging technologies, I was hoping you might be open to making an introduction to the most relevant Partner on their team who focuses on this space. We're currently raising a $10M Seed round.\n\nI've attached a concise one-pager for your convenience, and happy to send a short summary or a deck if that's helpful. No pressure at all, but any guidance or connection you could offer would be greatly appreciated.\n\nThanks so much for considering!\n\nBest,\n[Your Name]\n[Your Title]\n[OneX Website]\n[OneX LinkedIn]",
"linkedInDM": "Hi [PoC Name], I'm [Your Name], CEO of OneX, an enterprise AI observability & compliance platform. Impressed by Accel's work in AI and enterprise tech; would love to connect and share more about what we're building. Best, [Your Name]`;
console.log(JSON.parse(extractCleanJson(input)));
