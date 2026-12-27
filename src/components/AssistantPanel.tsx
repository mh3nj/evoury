import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Square,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import {
  AI_PROVIDER_PRESETS,
  buildChatEndpoint,
  calculateCostUsd,
  estimateTokens,
  getProviderPreset,
  isLoopbackUrl,
  safeParseJsonArgs,
  type AIProviderId,
  type ChatMessage,
  type ChatToolCallRecord,
} from "../lib/ai-providers";
import { getStrings } from "../lib/i18n";
import {
  EVOURY_MCP_TOOLS,
  executeEvouryTool,
  toAnthropicTools,
  toOpenAITools,
  type EvouryToolContext,
} from "../lib/mcp-tools";
import { desktopCommands, isTauriDesktop } from "../lib/tauri-bridge";
import { useEvouryStore } from "../store/useEvouryStore";

const LOCAL_KEY_PREFIX = "evoury_ai_key_v2_";

function loadSavedKey(providerId: AIProviderId): string {
  try {
    return localStorage.getItem(`${LOCAL_KEY_PREFIX}${providerId}`) ?? "";
  } catch {
    return "";
  }
}

function saveKey(providerId: AIProviderId, key: string): void {
  try {
    if (key) localStorage.setItem(`${LOCAL_KEY_PREFIX}${providerId}`, key);
    else localStorage.removeItem(`${LOCAL_KEY_PREFIX}${providerId}`);
  } catch {
    // Ignore storage issues
  }
}

function renderSafeMarkdown(text: string): React.ReactNode {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts.map((chunk, idx) => {
    if (chunk.startsWith("```") && chunk.endsWith("```")) {
      const inner = chunk.slice(3, -3).replace(/^[a-zA-Z0-9_-]*\n/, "");
      return (
        <pre
          key={idx}
          className="my-2 p-2.5 rounded-lg overflow-x-auto font-mono text-[11px] leading-relaxed"
          style={{ background: "var(--evoury-bg)", boxShadow: "var(--mac-edge-ring)" }}
        >
          {inner}
        </pre>
      );
    }
    const inlineParts = chunk.split(/(`[^`\n]+`)/g);
    return (
      <span key={idx} className="whitespace-pre-wrap break-words">
        {inlineParts.map((seg, sIdx) => {
          if (seg.startsWith("`") && seg.endsWith("`")) {
            return (
              <code
                key={sIdx}
                className="px-1 py-0.5 rounded font-mono text-[11.5px]"
                style={{ background: "var(--mac-segment-track)" }}
              >
                {seg.slice(1, -1)}
              </code>
            );
          }
          return <span key={sIdx}>{seg}</span>;
        })}
      </span>
    );
  });
}

type OpenAIMessage =
  | { role: "system" | "user"; content: string }
  | {
      role: "assistant";
      content: string | null;
      tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
    }
  | { role: "tool"; tool_call_id: string; content: string };

type AnthropicMessage =
  | { role: "user"; content: string | Array<Record<string, unknown>> }
  | { role: "assistant"; content: Array<Record<string, unknown>> };

export function AssistantPanel() {
  const {
    language,
    aiConfig,
    chatThreads,
    activeThreadId,
    assets,
    notes,
    tasks,
    updateAIConfig,
    createChatThread,
    selectChatThread,
    deleteChatThread,
    renameChatThread,
    appendChatMessage,
    updateChatMessage,
    clearChatThread,
    addTagToAssets,
    setRating,
    toggleFavorite,
    updateAsset,
    stackAssets,
    runIntegritySweep,
    addNote,
    updateNote,
    addTask,
    toggleTask,
    setSection,
    runDryRunPlan,
    showToast,
  } = useEvouryStore();

  const t = getStrings(language);
  const [draft, setDraft] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [apiKeys, setApiKeys] = useState<Record<string, string>>(() => {
    if (aiConfig.rememberKeyLocally) {
      return { [aiConfig.providerId]: loadSavedKey(aiConfig.providerId) };
    }
    return {};
  });
  const [pendingConfirm, setPendingConfirm] = useState<{
    threadId: string;
    messageId: string;
    call: ChatToolCallRecord;
    resolve: (approved: boolean) => void;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const activeThread = useMemo(
    () => chatThreads.find((th) => th.id === activeThreadId) ?? chatThreads[0] ?? null,
    [chatThreads, activeThreadId],
  );

  const preset = getProviderPreset(aiConfig.providerId);
  const currentApiKey = apiKeys[aiConfig.providerId] ?? "";
  const isLocalEndpoint = isLoopbackUrl(aiConfig.baseUrl);

  const totalSessionSpent = useMemo(
    () => chatThreads.reduce((sum, th) => sum + th.totalCostUsd, 0),
    [chatThreads],
  );

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeThread?.messages.length, sending]);

  useEffect(() => {
    if (aiConfig.rememberKeyLocally && !apiKeys[aiConfig.providerId]) {
      const stored = loadSavedKey(aiConfig.providerId);
      if (stored) setApiKeys((prev) => ({ ...prev, [aiConfig.providerId]: stored }));
    }
  }, [aiConfig.providerId, aiConfig.rememberKeyLocally, apiKeys]);

  const handleSelectPreset = (nextId: AIProviderId) => {
    const next = getProviderPreset(nextId);
    updateAIConfig({
      providerId: next.id,
      protocol: next.protocol,
      baseUrl: next.baseUrl,
      model: next.defaultModel,
      inputCostPer1M: next.inputCostPer1M,
      outputCostPer1M: next.outputCostPer1M,
    });
  };

  const handleKeyChange = (val: string) => {
    setApiKeys((prev) => ({ ...prev, [aiConfig.providerId]: val }));
    if (aiConfig.rememberKeyLocally) {
      saveKey(aiConfig.providerId, val);
    }
  };

  const handleRememberToggle = (checked: boolean) => {
    updateAIConfig({ rememberKeyLocally: checked });
    if (checked) saveKey(aiConfig.providerId, currentApiKey);
    else saveKey(aiConfig.providerId, "");
  };

  const buildToolContext = (): EvouryToolContext => {
    const st = useEvouryStore.getState();
    return {
      assets: st.assets,
      notes: st.notes,
      tasks: st.tasks,
      addTagToAssets,
      setRating,
      toggleFavorite,
      updateAsset,
      stackAssets,
      runIntegritySweep,
      addNote,
      updateNote,
      addTask,
      toggleTask,
      setSection,
      runDryRunPlan,
    };
  };

  const requestApproval = (
    threadId: string,
    messageId: string,
    call: ChatToolCallRecord,
  ): Promise<boolean> =>
    new Promise((resolve) => {
      setPendingConfirm({ threadId, messageId, call, resolve });
    });

  const callUpstream = async (payload: Record<string, unknown>, signal: AbortSignal) => {
    const endpoint = buildChatEndpoint(aiConfig.baseUrl, aiConfig.protocol);
    if (isLocalEndpoint && aiConfig.protocol === "openai_compatible") {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (currentApiKey) headers.Authorization = `Bearer ${currentApiKey}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = (json as { error?: { message?: string } | string })?.error;
        throw new Error(typeof msg === "string" ? msg : msg?.message || `HTTP ${res.status}`);
      }
      return json;
    }

    if (isTauriDesktop()) {
      const resp = await desktopCommands.aiChatProxy({
        endpoint,
        protocol: aiConfig.protocol === "anthropic" ? "anthropic" : "openai",
        apiKey: currentApiKey || undefined,
        body: payload,
      });
      if (resp.status >= 400) {
        const errField = (resp.data as { error?: { message?: string } | string })?.error;
        throw new Error(
          typeof errField === "string" ? errField : errField?.message || `HTTP ${resp.status}`,
        );
      }
      return resp.data;
    }

    const res = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerId: aiConfig.providerId,
        protocol: aiConfig.protocol,
        endpoint,
        apiKey: currentApiKey,
        payload,
      }),
      signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errField = (json as { error?: { message?: string } | string })?.error;
      throw new Error(
        typeof errField === "string" ? errField : errField?.message || `HTTP ${res.status}`,
      );
    }
    return json;
  };

  const runToolWithPolicy = async (
    threadId: string,
    msgId: string,
    records: ChatToolCallRecord[],
    call: ChatToolCallRecord,
  ): Promise<string> => {
    const schema = EVOURY_MCP_TOOLS.find((tool) => tool.name === call.name);
    if (aiConfig.requireToolConfirm && schema?.mutating) {
      call.status = "pending";
      updateChatMessage(threadId, msgId, { toolCalls: [...records] });
      const approved = await requestApproval(threadId, msgId, call);
      setPendingConfirm(null);
      if (!approved) {
        call.status = "denied";
        call.result = "Denied by user.";
        updateChatMessage(threadId, msgId, { toolCalls: [...records] });
        return JSON.stringify({ denied: true, reason: "User denied this tool action." });
      }
      call.status = "approved";
      updateChatMessage(threadId, msgId, { toolCalls: [...records] });
    }

    try {
      const output = await executeEvouryTool(call.name, call.arguments, buildToolContext());
      call.status = "done";
      call.result = output;
      updateChatMessage(threadId, msgId, { toolCalls: [...records] });
      return output;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Tool execution failed.";
      call.status = "error";
      call.result = message;
      updateChatMessage(threadId, msgId, { toolCalls: [...records] });
      return JSON.stringify({ error: message });
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const prompt = (textOverride ?? draft).trim();
    if (!prompt || sending) return;

    if (aiConfig.sessionBudgetUsd > 0 && totalSessionSpent >= aiConfig.sessionBudgetUsd) {
      showToast(t.assistantBudgetExceeded, "warning");
      return;
    }

    const threadId = activeThread?.id ?? createChatThread(prompt.slice(0, 44));
    const existingMessages = (useEvouryStore.getState().chatThreads.find((th) => th.id === threadId)?.messages ?? []);
    if (!textOverride) setDraft("");

    const userMsg: ChatMessage = {
      id: `m-${Date.now()}-u`,
      role: "user",
      content: prompt,
      createdAt: new Date().toISOString(),
      inputTokens: estimateTokens(prompt),
    };
    appendChatMessage(threadId, userMsg);

    const assistantMsgId = `m-${Date.now()}-a`;
    const toolRecords: ChatToolCallRecord[] = [];
    appendChatMessage(threadId, {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
      model: aiConfig.model,
      provider: preset.name,
      toolCalls: [],
    });

    const controller = new AbortController();
    abortRef.current = controller;
    setSending(true);

    let totalIn = 0;
    let totalOut = 0;
    let finalContent = "";

    try {
      const maxSteps = aiConfig.enableTools ? Math.max(1, aiConfig.maxToolSteps) : 1;

      if (aiConfig.protocol === "anthropic") {
        const convo: AnthropicMessage[] = existingMessages
          .filter((m): m is typeof m & { role: "user" | "assistant" } => m.role === "user" || m.role === "assistant")
          .slice(-16)
          .map((m): AnthropicMessage =>
            m.role === "user"
              ? { role: "user", content: m.content }
              : { role: "assistant", content: [{ type: "text", text: m.content || "..." }] },
          );
        convo.push({ role: "user", content: prompt });

        for (let step = 0; step < maxSteps; step++) {
          const payload: Record<string, unknown> = {
            model: aiConfig.model,
            max_tokens: aiConfig.maxTokens,
            temperature: aiConfig.temperature,
            system: aiConfig.systemPrompt,
            messages: convo,
          };
          if (aiConfig.enableTools) {
            payload.tools = toAnthropicTools();
          }
          totalIn += estimateTokens(JSON.stringify(payload));
          const json = (await callUpstream(payload, controller.signal)) as {
            content?: Array<{ type: string; text?: string; id?: string; name?: string; input?: unknown }>;
            usage?: { input_tokens?: number; output_tokens?: number };
          };
          if (json.usage?.input_tokens) totalIn = json.usage.input_tokens;
          if (json.usage?.output_tokens) totalOut += json.usage.output_tokens;

          const blocks = json.content ?? [];
          const texts = blocks.filter((b) => b.type === "text" && b.text).map((b) => b.text ?? "");
          if (texts.length) finalContent = texts.join("\n\n");
          const toolUses = blocks.filter((b) => b.type === "tool_use" && b.name);
          if (!toolUses.length || !aiConfig.enableTools) break;

          convo.push({ role: "assistant", content: blocks as Array<Record<string, unknown>> });
          const results: Array<Record<string, unknown>> = [];
          for (const use of toolUses) {
            const rec: ChatToolCallRecord = {
              id: use.id ?? `tc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              name: use.name ?? "unknown",
              arguments: safeParseJsonArgs(use.input),
              status: "approved",
            };
            toolRecords.push(rec);
            updateChatMessage(threadId, assistantMsgId, { content: finalContent, toolCalls: [...toolRecords] });
            const out = await runToolWithPolicy(threadId, assistantMsgId, toolRecords, rec);
            results.push({ type: "tool_result", tool_use_id: rec.id, content: out });
          }
          convo.push({ role: "user", content: results });
        }
      } else {
        const convo: OpenAIMessage[] = [
          { role: "system", content: aiConfig.systemPrompt },
          ...existingMessages
            .filter((m) => m.role === "user" || m.role === "assistant")
            .slice(-16)
            .map((m) => ({
              role: m.role as "user" | "assistant",
              content: m.content,
            })),
          { role: "user", content: prompt },
        ];

        for (let step = 0; step < maxSteps; step++) {
          const payload: Record<string, unknown> = {
            model: aiConfig.model,
            messages: convo,
            temperature: aiConfig.temperature,
            top_p: aiConfig.topP,
            max_tokens: aiConfig.maxTokens,
          };
          if (aiConfig.enableTools) {
            payload.tools = toOpenAITools();
            payload.tool_choice = "auto";
          }

          totalIn += estimateTokens(JSON.stringify(payload.messages));
          const json = (await callUpstream(payload, controller.signal)) as {
            choices?: Array<{
              message?: {
                content?: string | null;
                tool_calls?: Array<{ id?: string; function?: { name?: string; arguments?: string } }>;
              };
            }>;
            usage?: { prompt_tokens?: number; completion_tokens?: number };
          };
          if (json.usage?.prompt_tokens) totalIn = json.usage.prompt_tokens;
          if (json.usage?.completion_tokens) totalOut += json.usage.completion_tokens;

          const msg = json.choices?.[0]?.message;
          if (!msg) break;
          if (msg.content) finalContent = msg.content;
          const calls = msg.tool_calls ?? [];
          if (!calls.length || !aiConfig.enableTools) break;

          convo.push({
            role: "assistant",
            content: msg.content ?? null,
            tool_calls: calls.map((c, idx) => ({
              id: c.id ?? `call_${step}_${idx}`,
              type: "function",
              function: {
                name: c.function?.name ?? "",
                arguments: c.function?.arguments ?? "{}",
              },
            })),
          });

          for (let idx = 0; idx < calls.length; idx++) {
            const c = calls[idx];
            const id = c.id ?? `call_${step}_${idx}`;
            const rec: ChatToolCallRecord = {
              id,
              name: c.function?.name ?? "unknown",
              arguments: safeParseJsonArgs(c.function?.arguments),
              status: "approved",
            };
            toolRecords.push(rec);
            updateChatMessage(threadId, assistantMsgId, { content: finalContent, toolCalls: [...toolRecords] });
            const out = await runToolWithPolicy(threadId, assistantMsgId, toolRecords, rec);
            convo.push({ role: "tool", tool_call_id: id, content: out });
          }
        }
      }

      if (!totalOut) totalOut = estimateTokens(finalContent);
      const costUsd = calculateCostUsd(totalIn, totalOut, aiConfig.inputCostPer1M, aiConfig.outputCostPer1M);
      updateChatMessage(threadId, assistantMsgId, {
        content: finalContent || "(empty response)",
        toolCalls: toolRecords,
        inputTokens: totalIn,
        outputTokens: totalOut,
        costUsd,
      });

      // Keep thread totals in sync via state update
      useEvouryStore.setState((s) => ({
        chatThreads: s.chatThreads.map((th) =>
          th.id !== threadId
            ? th
            : {
                ...th,
                totalInputTokens: th.totalInputTokens + totalIn,
                totalOutputTokens: th.totalOutputTokens + totalOut,
                totalCostUsd: Number((th.totalCostUsd + costUsd).toFixed(6)),
              },
        ),
      }));
      useEvouryStore.getState()._save();
    } catch (err) {
      const aborted = err instanceof DOMException && err.name === "AbortError";
      const message = aborted
        ? "Cancelled."
        : err instanceof Error
          ? err.message
          : "Request failed.";
      updateChatMessage(threadId, assistantMsgId, {
        content: aborted
          ? message
          : `${message}${isLocalEndpoint ? ` (${t.assistantLocalHint})` : ""}`,
        error: !aborted,
        toolCalls: toolRecords,
      });
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  };

  const starters = [
    { label: t.assistantStarterStats, prompt: "Use evoury_get_library_stats to summarize my catalog storage, integrity status, notes, and open tasks." },
    { label: t.assistantStarterDupes, prompt: "Run evoury_find_duplicates and list every duplicate group with wasted storage." },
    { label: t.assistantStarterFonts, prompt: "Search my library for archives containing Roboto.ttf using evoury_search_assets." },
    { label: t.assistantStarterPlan, prompt: "Trigger a dry-run Kaelovun plan with evoury_kaelovun_plan and confirm status." },
  ];

  const budgetPct = aiConfig.sessionBudgetUsd > 0
    ? Math.min(100, (totalSessionSpent / aiConfig.sessionBudgetUsd) * 100)
    : 0;

  return (
    <div className="flex h-full min-h-0 overflow-hidden" style={{ background: "var(--evoury-bg)" }}>
      {/* Left Conversations Column */}
      <aside
        className="w-[228px] shrink-0 hidden md:flex flex-col h-full"
        style={{
          background: "color-mix(in srgb, var(--evoury-surface) 70%, var(--evoury-bg))",
          borderInlineEnd: "0.5px solid var(--mac-hairline)",
        }}
      >
        <div className="p-3 flex items-center gap-2" style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}>
          <button
            type="button"
            onClick={() => createChatThread(t.assistantNewChat)}
            className="mac-btn-primary flex-1 h-7 text-[12px]"
          >
            <Plus className="w-3.5 h-3.5" /> {t.assistantNewChat}
          </button>
        </div>

        <div className="px-3 pt-2.5 pb-1 text-[11px] font-semibold" style={{ color: "var(--evoury-text-dim)" }}>
          {t.assistantThreads} ({chatThreads.length})
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-0.5">
          {chatThreads.length === 0 ? (
            <div className="px-2 py-6 text-center text-[11.5px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.assistantNoThreads}
            </div>
          ) : (
            chatThreads.map((th) => {
              const active = activeThread?.id === th.id;
              return (
                <div
                  key={th.id}
                  className="group rounded-md px-2 py-1.5 flex items-center gap-1.5 text-[12px]"
                  style={{
                    background: active ? "var(--mac-surface-active)" : "transparent",
                    color: "var(--evoury-text)",
                  }}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" style={{ color: active ? "var(--evoury-accent)" : "var(--evoury-text-dim)" }} />
                  {renamingId === th.id ? (
                    <form
                      className="flex-1 min-w-0"
                      onSubmit={(e) => {
                        e.preventDefault();
                        renameChatThread(th.id, renameDraft);
                        setRenamingId(null);
                      }}
                    >
                      <input
                        autoFocus
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onBlur={() => {
                          if (renameDraft.trim()) renameChatThread(th.id, renameDraft);
                          setRenamingId(null);
                        }}
                        className="mac-input w-full h-5 px-1 text-[11px]"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => selectChatThread(th.id)}
                      onDoubleClick={() => {
                        setRenamingId(th.id);
                        setRenameDraft(th.title);
                      }}
                      title={t.assistantRenameChat}
                      className="flex-1 min-w-0 truncate text-start cursor-pointer"
                    >
                      {th.title}
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={t.assistantDeleteChat}
                    onClick={() => deleteChatThread(th.id)}
                    className="opacity-0 group-hover:opacity-80 hover:opacity-100 p-0.5 rounded cursor-pointer"
                    style={{ color: "var(--evoury-text-dim)" }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div
          className="p-3 space-y-1.5 text-[11px]"
          style={{ borderTop: "0.5px solid var(--mac-hairline)", color: "var(--evoury-text-dim)" }}
        >
          <div className="flex items-center justify-between tabular-nums">
            <span>{t.assistantSpent}</span>
            <span style={{ color: "var(--evoury-text)" }}>
              ${totalSessionSpent.toFixed(4)} / ${aiConfig.sessionBudgetUsd.toFixed(2)}
            </span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--mac-segment-track)" }}>
            <div
              className="h-full rounded-full"
              style={{
                width: `${budgetPct}%`,
                background: budgetPct > 90 ? "var(--evoury-error)" : "var(--evoury-accent)",
              }}
            />
          </div>
        </div>
      </aside>

      {/* Center Chat Timeline */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Compact Assistant Sub-Header */}
        <div
          className="px-4 h-10 flex items-center justify-between gap-2 shrink-0 text-[12px]"
          style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold truncate" style={{ color: "var(--evoury-text)" }}>
              {preset.name}
            </span>
            <span className="font-mono text-[11px] truncate" style={{ color: "var(--evoury-text-dim)" }}>
              {aiConfig.model}
            </span>
            <span className="text-[10.5px] tabular-nums hidden sm:inline" style={{ color: "var(--evoury-text-dim)" }}>
              · {EVOURY_MCP_TOOLS.length} MCP
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeThread && activeThread.messages.length > 0 && (
              <button
                type="button"
                onClick={() => clearChatThread(activeThread.id)}
                className="mac-btn h-6 px-2 text-[11px]"
              >
                {t.assistantClearChat}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className="mac-btn h-6 px-2 text-[11px]"
              style={settingsOpen ? { color: "var(--evoury-accent)", background: "var(--evoury-accent-glow)" } : undefined}
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>{settingsOpen ? t.assistantHideSettings : t.assistantSettings}</span>
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {!activeThread || activeThread.messages.length === 0 ? (
            <div className="max-w-xl mx-auto h-full flex flex-col justify-center gap-5">
              <div className="text-center space-y-1.5">
                <h2 className="font-display text-[22px] font-bold tracking-tight" style={{ color: "var(--evoury-text)" }}>
                  {t.assistantEmptyTitle}
                </h2>
                <p className="text-[12.5px] leading-relaxed" style={{ color: "var(--evoury-text-dim)" }}>
                  {t.assistantEmptyDesc}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {starters.map((st) => (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => void sendMessage(st.prompt)}
                    className="mac-card p-3 text-start text-[12px] leading-snug mac-hover-row cursor-pointer"
                    style={{ color: "var(--evoury-text)" }}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-4">
              {activeThread.messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col gap-1.5 ${m.role === "user" ? "items-end" : "items-start"}`}
                >
                  <div className="text-[10.5px] px-1 flex items-center gap-2" style={{ color: "var(--evoury-text-dim)" }}>
                    <span>{m.role === "user" ? t.assistantYou : `${m.provider ?? preset.name} · ${m.model ?? aiConfig.model}`}</span>
                    {typeof m.inputTokens === "number" && (
                      <span className="tabular-nums">
                        {m.inputTokens + (m.outputTokens ?? 0)} {t.assistantTokens}
                      </span>
                    )}
                    {typeof m.costUsd === "number" && m.costUsd > 0 && (
                      <span className="tabular-nums">${m.costUsd.toFixed(5)}</span>
                    )}
                  </div>

                  {m.toolCalls && m.toolCalls.length > 0 && (
                    <div className="w-full max-w-[92%] space-y-1.5">
                      {m.toolCalls.map((tc) => {
                        const isPending = pendingConfirm?.call.id === tc.id && tc.status === "pending";
                        return (
                          <div
                            key={tc.id}
                            className="mac-card px-3 py-2 text-[11px] space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-mono font-medium" style={{ color: "var(--evoury-text)" }}>
                                <Wrench className="w-3 h-3" style={{ color: "var(--evoury-accent)" }} />
                                {tc.name}
                              </span>
                              <span
                                className="text-[10.5px]"
                                style={{
                                  color:
                                    tc.status === "done"
                                      ? "var(--evoury-success)"
                                      : tc.status === "error" || tc.status === "denied"
                                        ? "var(--evoury-error)"
                                        : "var(--evoury-warning)",
                                }}
                              >
                                {tc.status === "pending"
                                  ? t.assistantToolPending
                                  : tc.status === "done"
                                    ? t.assistantToolDone
                                    : tc.status === "denied"
                                      ? t.assistantToolDenied
                                      : t.assistantToolError}
                              </span>
                            </div>
                            <pre
                              className="font-mono text-[10px] overflow-x-auto max-h-20 p-1.5 rounded"
                              style={{ background: "var(--evoury-bg)", color: "var(--evoury-text-dim)" }}
                            >
                              {JSON.stringify(tc.arguments)}
                            </pre>
                            {isPending && pendingConfirm && (
                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => pendingConfirm.resolve(true)}
                                  className="mac-btn-primary h-6 px-2.5 text-[11px]"
                                >
                                  <Check className="w-3 h-3" /> {t.assistantApproveTool}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => pendingConfirm.resolve(false)}
                                  className="mac-btn h-6 px-2.5 text-[11px]"
                                  style={{ color: "var(--evoury-error)" }}
                                >
                                  <X className="w-3 h-3" /> {t.assistantDenyTool}
                                </button>
                              </div>
                            )}
                            {tc.result && tc.status === "done" && (
                              <details className="text-[10px]" style={{ color: "var(--evoury-text-dim)" }}>
                                <summary className="cursor-pointer select-none">{t.assistantToolOutput}</summary>
                                <pre
                                  className="mt-1 p-1.5 rounded overflow-x-auto max-h-36 font-mono"
                                  style={{ background: "var(--evoury-bg)" }}
                                >
                                  {tc.result}
                                </pre>
                              </details>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(m.content || m.role === "user") && (
                    <div
                      className="max-w-[92%] rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed"
                      style={
                        m.role === "user"
                          ? {
                              background: "var(--evoury-accent)",
                              color: "var(--evoury-accent-fg)",
                            }
                          : m.error
                            ? {
                                background: "color-mix(in srgb, var(--evoury-error) 12%, var(--evoury-surface))",
                                color: "var(--evoury-error)",
                                boxShadow: "var(--mac-edge-ring)",
                              }
                            : {
                                background: "var(--evoury-surface)",
                                color: "var(--evoury-text)",
                                boxShadow: "var(--mac-edge-ring)",
                              }
                      }
                    >
                      {m.error && <ShieldAlert className="w-3.5 h-3.5 inline me-1.5" />}
                      {renderSafeMarkdown(m.content || (sending ? "..." : ""))}
                    </div>
                  )}

                  {m.role === "assistant" && m.content && !sending && (
                    <div className="flex items-center gap-2 px-1">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(m.content);
                          setCopiedId(m.id);
                          setTimeout(() => setCopiedId(null), 1200);
                        }}
                        className="text-[11px] inline-flex items-center gap-1 hover:underline cursor-pointer"
                        style={{ color: "var(--evoury-text-dim)" }}
                      >
                        {copiedId === m.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedId === m.id ? t.assistantCopied : t.assistantCopy}
                      </button>
                      {m.error && (
                        <button
                          type="button"
                          onClick={() => {
                            const lastUser = [...activeThread.messages].reverse().find((x) => x.role === "user");
                            if (lastUser) void sendMessage(lastUser.content);
                          }}
                          className="text-[11px] inline-flex items-center gap-1 hover:underline cursor-pointer"
                          style={{ color: "var(--evoury-accent)" }}
                        >
                          <RotateCcw className="w-3 h-3" /> {t.assistantRetry}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
              <div ref={scrollEndRef} />
            </div>
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="px-5 py-3 shrink-0"
          style={{ borderTop: "0.5px solid var(--mac-hairline)", background: "var(--evoury-bg)" }}
        >
          <div className="max-w-3xl mx-auto flex items-end gap-2">
            <textarea
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder={t.assistantPlaceholder}
              aria-label={t.assistantPlaceholder}
              className="mac-input flex-1 h-auto py-2 px-3 resize-none text-[13px] leading-snug"
            />
            {sending ? (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="mac-btn h-9 px-3 shrink-0"
                style={{ color: "var(--evoury-error)" }}
              >
                <Square className="w-3.5 h-3.5" /> {t.assistantStop}
              </button>
            ) : (
              <button
                type="submit"
                disabled={!draft.trim()}
                className="mac-btn-primary h-9 px-3.5 shrink-0 disabled:opacity-45"
              >
                <Send className="w-3.5 h-3.5" /> {t.assistantSend}
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Right Model & API Settings Drawer */}
      {settingsOpen && (
        <aside
          className="w-[292px] shrink-0 hidden lg:flex flex-col h-full overflow-y-auto p-4 space-y-4 text-[12px]"
          style={{
            background: "color-mix(in srgb, var(--evoury-surface) 76%, var(--evoury-bg))",
            borderInlineStart: "0.5px solid var(--mac-hairline)",
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold" style={{ color: "var(--evoury-text)" }}>
              {t.assistantSettings}
            </span>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              aria-label={t.assistantHideSettings}
              className="w-6 h-6 rounded flex items-center justify-center mac-hover-row cursor-pointer"
              style={{ color: "var(--evoury-text-dim)" }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            <label className="block space-y-1">
              <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.assistantProvider}</span>
              <select
                value={aiConfig.providerId}
                onChange={(e) => handleSelectPreset(e.target.value as AIProviderId)}
                className="mac-input w-full h-7 px-2 text-[12px]"
              >
                <optgroup label={t.assistantGroupLocal}>
                  {AI_PROVIDER_PRESETS.filter((p) => p.category === "local").map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </optgroup>
                <optgroup label={t.assistantGroupCloud}>
                  {AI_PROVIDER_PRESETS.filter((p) => p.category === "cloud").map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </optgroup>
                <optgroup label={t.assistantGroupCustom}>
                  {AI_PROVIDER_PRESETS.filter((p) => p.category === "custom").map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </optgroup>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.assistantProtocol}</span>
              <select
                value={aiConfig.protocol}
                onChange={(e) => updateAIConfig({ protocol: e.target.value as typeof aiConfig.protocol })}
                className="mac-input w-full h-7 px-2 text-[12px]"
              >
                <option value="openai_compatible">{t.assistantProtocolOpenAI}</option>
                <option value="anthropic">{t.assistantProtocolAnthropic}</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.assistantBaseUrl}</span>
              <input
                type="text"
                value={aiConfig.baseUrl}
                onChange={(e) => updateAIConfig({ baseUrl: e.target.value })}
                className="mac-input w-full h-7 px-2 font-mono text-[11px]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.assistantModel}</span>
              <input
                type="text"
                list="evoury-model-suggestions"
                value={aiConfig.model}
                onChange={(e) => updateAIConfig({ model: e.target.value })}
                className="mac-input w-full h-7 px-2 font-mono text-[11px]"
              />
              <datalist id="evoury-model-suggestions">
                {preset.suggestedModels.map((model) => (
                  <option key={model} value={model} />
                ))}
              </datalist>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.assistantApiKey}</span>
              <input
                type="password"
                autoComplete="off"
                value={currentApiKey}
                onChange={(e) => handleKeyChange(e.target.value)}
                placeholder={t.assistantApiKeyPlaceholder}
                className="mac-input w-full h-7 px-2 text-[11px]"
              />
            </label>

            <label className="flex items-start gap-2 text-[11px] cursor-pointer" style={{ color: "var(--evoury-text)" }}>
              <input
                type="checkbox"
                className="mt-0.5"
                checked={aiConfig.rememberKeyLocally}
                onChange={(e) => handleRememberToggle(e.target.checked)}
              />
              <span>
                {t.assistantRememberKey}
                <span className="block text-[10px]" style={{ color: "var(--evoury-text-dim)" }}>
                  {t.assistantRememberKeyNote}
                </span>
              </span>
            </label>

            <p className="text-[10.5px] leading-snug" style={{ color: "var(--evoury-text-dim)" }}>
              {isLocalEndpoint ? t.assistantLocalHint : t.assistantCloudHint}
            </p>
          </div>

          <div className="space-y-2 pt-3" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-[10.5px]" style={{ color: "var(--evoury-text-dim)" }}>{t.assistantTemperature}</span>
                <input
                  type="number"
                  min={0}
                  max={2}
                  step={0.1}
                  value={aiConfig.temperature}
                  onChange={(e) => updateAIConfig({ temperature: Number(e.target.value) })}
                  className="mac-input w-full h-7 px-1.5 tabular-nums text-[11px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px]" style={{ color: "var(--evoury-text-dim)" }}>{t.assistantTopP}</span>
                <input
                  type="number"
                  min={0}
                  max={1}
                  step={0.05}
                  value={aiConfig.topP}
                  onChange={(e) => updateAIConfig({ topP: Number(e.target.value) })}
                  className="mac-input w-full h-7 px-1.5 tabular-nums text-[11px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px]" style={{ color: "var(--evoury-text-dim)" }}>{t.assistantMaxTokens}</span>
                <input
                  type="number"
                  min={64}
                  max={8192}
                  step={64}
                  value={aiConfig.maxTokens}
                  onChange={(e) => updateAIConfig({ maxTokens: Number(e.target.value) })}
                  className="mac-input w-full h-7 px-1.5 tabular-nums text-[11px]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.assistantSystemPrompt}</span>
              <textarea
                rows={3}
                value={aiConfig.systemPrompt}
                onChange={(e) => updateAIConfig({ systemPrompt: e.target.value })}
                className="mac-input w-full h-auto p-2 text-[11px] resize-y"
              />
            </label>
          </div>

          <div className="space-y-2 pt-3" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
            <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--evoury-text-dim)" }}>
              {t.assistantToolsHeading}
            </div>
            <label className="flex items-center gap-2 text-[11.5px] cursor-pointer" style={{ color: "var(--evoury-text)" }}>
              <input
                type="checkbox"
                checked={aiConfig.enableTools}
                onChange={(e) => updateAIConfig({ enableTools: e.target.checked })}
              />
              {t.assistantEnableTools}
            </label>
            <label className="flex items-center gap-2 text-[11.5px] cursor-pointer" style={{ color: "var(--evoury-text)" }}>
              <input
                type="checkbox"
                checked={aiConfig.requireToolConfirm}
                onChange={(e) => updateAIConfig({ requireToolConfirm: e.target.checked })}
              />
              {t.assistantRequireConfirm}
            </label>
            <label className="flex items-center justify-between text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
              <span>{t.assistantMaxToolSteps}</span>
              <input
                type="number"
                min={1}
                max={8}
                value={aiConfig.maxToolSteps}
                onChange={(e) => updateAIConfig({ maxToolSteps: Math.max(1, Math.min(8, Number(e.target.value))) })}
                className="mac-input w-14 h-6 px-1.5 tabular-nums text-[11px]"
              />
            </label>
          </div>

          <div className="space-y-2 pt-3" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
            <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--evoury-text-dim)" }}>
              {t.assistantBudgetHeading}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10.5px]" style={{ color: "var(--evoury-text-dim)" }}>{t.assistantSessionBudget}</span>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={aiConfig.sessionBudgetUsd}
                  onChange={(e) => updateAIConfig({ sessionBudgetUsd: Math.max(0, Number(e.target.value)) })}
                  className="mac-input w-full h-7 px-1.5 tabular-nums text-[11px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px]" style={{ color: "var(--evoury-text-dim)" }}>{t.assistantInputCost}</span>
                <input
                  type="number"
                  min={0}
                  step={0.05}
                  value={aiConfig.inputCostPer1M}
                  onChange={(e) => updateAIConfig({ inputCostPer1M: Math.max(0, Number(e.target.value)) })}
                  className="mac-input w-full h-7 px-1.5 tabular-nums text-[11px]"
                />
              </label>
              <label className="space-y-1 col-span-2">
                <span className="text-[10.5px]" style={{ color: "var(--evoury-text-dim)" }}>{t.assistantOutputCost}</span>
                <input
                  type="number"
                  min={0}
                  step={0.05}
                  value={aiConfig.outputCostPer1M}
                  onChange={(e) => updateAIConfig({ outputCostPer1M: Math.max(0, Number(e.target.value)) })}
                  className="mac-input w-full h-7 px-1.5 tabular-nums text-[11px]"
                />
              </label>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
