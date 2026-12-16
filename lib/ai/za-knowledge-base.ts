import {
  buildRagSystemInstruction,
  buildZaSystemInstruction,
  ZA_VERIFIED_KNOWLEDGE_BASE,
} from "@/lib/ai/knowledge"

export const ZA_KNOWLEDGE_BASE = ZA_VERIFIED_KNOWLEDGE_BASE
export const ZA_CHAT_SYSTEM_INSTRUCTION = buildZaSystemInstruction()
export { buildRagSystemInstruction }
