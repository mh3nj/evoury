export type AIProviderId =
  | "ollama"
  | "lmstudio"
  | "vllm"
  | "atomic_chat"
  | "openai"
  | "anthropic"
  | "gemini"
  | "xai"
  | "deepseek"
  | "openrouter"
  | "custom";

export type AIProtocol = "openai_compatible" | "anthropic";

export interface AIProviderPreset {
  id: AIProviderId;
  name: string;
  category: "local" | "cloud" | "custom";
  protocol: AIProtocol;
  baseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  requiresKey: boolean;
  inputCostPer1M: number;
  outputCostPer1M: number;
  note: string;
}

export const AI_PROVIDER_PRESETS: AIProviderPreset[] = [
  {
    id: "ollama",
    name: "Ollama",
    category: "local",
    protocol: "openai_compatible",
    baseUrl: "http://localhost:11434/v1",
    defaultModel: "llama3.2",
    suggestedModels: ["llama3.2", "qwen2.5-coder:7b", "deepseek-r1:8b", "mistral"],
    requiresKey: false,
    inputCostPer1M: 0,
    outputCostPer1M: 0,
    note: "Connects directly to your local Ollama server (set OLLAMA_ORIGINS if browser blocks CORS).",
  },
  {
    id: "lmstudio",
    name: "LM Studio",
    category: "local",
    protocol: "openai_compatible",
    baseUrl: "http://localhost:1234/v1",
    defaultModel: "local-model",
    suggestedModels: ["local-model", "qwen2.5-coder-7b-instruct", "llama-3.2-3b-instruct"],
    requiresKey: false,
    inputCostPer1M: 0,
    outputCostPer1M: 0,
    note: "Connects directly to LM Studio local server with CORS enabled.",
  },
  {
    id: "vllm",
    name: "vLLM",
    category: "local",
    protocol: "openai_compatible",
    baseUrl: "http://localhost:8000/v1",
    defaultModel: "meta-llama/Llama-3.1-8B-Instruct",
    suggestedModels: ["meta-llama/Llama-3.1-8B-Instruct", "Qwen/Qwen2.5-Coder-14B-Instruct"],
    requiresKey: false,
    inputCostPer1M: 0,
    outputCostPer1M: 0,
    note: "OpenAI-compatible vLLM inference endpoint.",
  },
  {
    id: "atomic_chat",
    name: "Atomic Chat",
    category: "local",
    protocol: "openai_compatible",
    baseUrl: "http://localhost:1337/v1",
    defaultModel: "llama3.2-3b-instruct",
    suggestedModels: ["llama3.2-3b-instruct", "qwen2.5-7b-instruct", "phi-4-mini"],
    requiresKey: false,
    inputCostPer1M: 0,
    outputCostPer1M: 0,
    note: "Connects directly to local Atomic Chat / Jan OpenAI-compatible API.",
  },
  {
    id: "openai",
    name: "OpenAI",
    category: "cloud",
    protocol: "openai_compatible",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    suggestedModels: ["gpt-4o-mini", "gpt-4o", "gpt-4.1", "o3-mini"],
    requiresKey: true,
    inputCostPer1M: 0.15,
    outputCostPer1M: 0.6,
    note: "Routed through Evoury backend proxy when available to avoid browser CORS.",
  },
  {
    id: "anthropic",
    name: "Claude (Anthropic)",
    category: "cloud",
    protocol: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-3-5-haiku-latest",
    suggestedModels: ["claude-3-5-haiku-latest", "claude-3-7-sonnet-latest", "claude-sonnet-4-20250514"],
    requiresKey: true,
    inputCostPer1M: 0.8,
    outputCostPer1M: 4.0,
    note: "Uses native Anthropic Messages API with tool calling.",
  },
  {
    id: "gemini",
    name: "Gemini (Google)",
    category: "cloud",
    protocol: "openai_compatible",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModel: "gemini-2.5-flash",
    suggestedModels: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
    requiresKey: true,
    inputCostPer1M: 0.15,
    outputCostPer1M: 0.6,
    note: "Leave key blank to use server-side GEMINI_API_KEY if configured.",
  },
  {
    id: "xai",
    name: "Grok (xAI)",
    category: "cloud",
    protocol: "openai_compatible",
    baseUrl: "https://api.x.ai/v1",
    defaultModel: "grok-2-latest",
    suggestedModels: ["grok-2-latest", "grok-3-mini-beta", "grok-3-beta"],
    requiresKey: true,
    inputCostPer1M: 2.0,
    outputCostPer1M: 10.0,
    note: "OpenAI-compatible xAI Grok endpoint.",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    category: "cloud",
    protocol: "openai_compatible",
    baseUrl: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
    suggestedModels: ["deepseek-chat", "deepseek-reasoner"],
    requiresKey: true,
    inputCostPer1M: 0.27,
    outputCostPer1M: 1.1,
    note: "Supports DeepSeek V3 and R1 models with tool calling on deepseek-chat.",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    category: "cloud",
    protocol: "openai_compatible",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
    suggestedModels: [
      "openai/gpt-4o-mini",
      "anthropic/claude-3.5-sonnet",
      "google/gemini-2.5-flash",
      "deepseek/deepseek-r1",
      "x-ai/grok-2-1212",
    ],
    requiresKey: true,
    inputCostPer1M: 0.2,
    outputCostPer1M: 0.8,
    note: "Unified gateway for 300+ cloud models with a single key.",
  },
  {
    id: "custom",
    name: "Custom OpenAI-Compatible",
    category: "custom",
    protocol: "openai_compatible",
    baseUrl: "https://api.example.com/v1",
    defaultModel: "custom-model",
    suggestedModels: ["custom-model"],
    requiresKey: false,
    inputCostPer1M: 0,
    outputCostPer1M: 0,
    note: "Any self-hosted or third-party server implementing /chat/completions.",
  },
];

export interface AIConfig {
  providerId: AIProviderId;
  protocol: AIProtocol;
  baseUrl: string;
  model: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  systemPrompt: string;
  enableTools: boolean;
  maxToolSteps: number;
  requireToolConfirm: boolean;
  sessionBudgetUsd: number;
  inputCostPer1M: number;
  outputCostPer1M: number;
  rememberKeyLocally: boolean;
}

export interface ChatToolCallRecord {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  status: "pending" | "approved" | "denied" | "done" | "error";
  result?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "tool";
  content: string;
  createdAt: string;
  model?: string;
  provider?: string;
  inputTokens?: number;
  outputTokens?: number;
  costUsd?: number;
  toolCalls?: ChatToolCallRecord[];
  error?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCostUsd: number;
}

export const DEFAULT_SYSTEM_PROMPT =
  "You are Evoury Assistant inside Evoury v2.0.0. You have direct tool access to the user's asset catalog, archive manifests, version stacks, integrity checks, duplicate groups, notes, tasks, and Kaelovun plans. Use tools accurately, keep answers concise, and never invent file paths or CRC hashes.";

export const DEFAULT_AI_CONFIG: AIConfig = {
  providerId: "ollama",
  protocol: "openai_compatible",
  baseUrl: "http://localhost:11434/v1",
  model: "llama3.2",
  temperature: 0.3,
  topP: 0.95,
  maxTokens: 1024,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  enableTools: true,
  maxToolSteps: 4,
  requireToolConfirm: false,
  sessionBudgetUsd: 1.0,
  inputCostPer1M: 0,
  outputCostPer1M: 0,
  rememberKeyLocally: false,
};

export function getProviderPreset(id: AIProviderId): AIProviderPreset {
  return AI_PROVIDER_PRESETS.find((p) => p.id === id) ?? AI_PROVIDER_PRESETS[0];
}

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export function calculateCostUsd(
  inputTokens: number,
  outputTokens: number,
  inputCostPer1M: number,
  outputCostPer1M: number,
): number {
  const inCost = (Math.max(0, inputTokens) / 1_000_000) * Math.max(0, inputCostPer1M);
  const outCost = (Math.max(0, outputTokens) / 1_000_000) * Math.max(0, outputCostPer1M);
  return Number((inCost + outCost).toFixed(6));
}

export function isLoopbackUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const h = parsed.hostname.toLowerCase();
    return h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "[::1]";
  } catch {
    return false;
  }
}

export function buildChatEndpoint(baseUrl: string, protocol: AIProtocol): string {
  const clean = baseUrl.trim().replace(/\/+$/, "");
  if (protocol === "anthropic") {
    return clean.endsWith("/messages") ? clean : `${clean}/messages`;
  }
  return clean.endsWith("/chat/completions") ? clean : `${clean}/chat/completions`;
}

export function safeParseJsonArgs(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return {};
}
