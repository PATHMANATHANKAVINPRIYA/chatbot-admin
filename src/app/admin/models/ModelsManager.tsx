"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus, Trash2 } from "lucide-react";
import { DataTable } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { addAiModel, deleteAiModel, toggleAiModel, type ActionState } from "../actions";

export type AiModelRow = {
  id: string;
  name: string;
  provider: string;
  base_url: string | null;
  api_key: string;
  model_id: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
};

const BUILTIN_PROVIDERS = [
  { value: "nvidia", label: "NVIDIA" },
  { value: "gemini", label: "Google Gemini" },
  { value: "openai", label: "OpenAI" },
  { value: "groq", label: "Groq" },
  { value: "openrouter", label: "OpenRouter" },
  { value: "together", label: "Together AI" },
  { value: "mistral", label: "Mistral" },
  { value: "fireworks", label: "Fireworks" },
  { value: "deepseek", label: "DeepSeek" },
  { value: "ollama", label: "Ollama" },
] as const;

const MODEL_OPTIONS: Record<string, { value: string; label: string }[]> = {
  nvidia: [
    { value: "meta/llama-3.3-70b-instruct", label: "Llama 3.3 70B Instruct" },
    { value: "meta/llama-3.1-70b-instruct", label: "Llama 3.1 70B Instruct" },
    { value: "meta/llama-3.1-8b-instruct", label: "Llama 3.1 8B Instruct" },
    { value: "mistralai/mixtral-8x22b-instruct-v0.1", label: "Mixtral 8x22B Instruct" },
    { value: "deepseek-ai/deepseek-r1", label: "DeepSeek R1" },
  ],
  gemini: [
    { value: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
    { value: "gemini-2.0-flash-lite", label: "Gemini 2.0 Flash Lite" },
    { value: "gemini-1.5-flash", label: "Gemini 1.5 Flash" },
    { value: "gemini-1.5-pro", label: "Gemini 1.5 Pro" },
    { value: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash Lite" },
  ],
  openai: [
    { value: "gpt-4o-mini", label: "GPT-4o Mini" },
    { value: "gpt-4o", label: "GPT-4o" },
    { value: "gpt-4.1-mini", label: "GPT-4.1 Mini" },
    { value: "gpt-4.1", label: "GPT-4.1" },
  ],
  groq: [
    { value: "llama-3.3-70b-versatile", label: "Llama 3.3 70B Versatile" },
    { value: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant" },
    { value: "mixtral-8x7b-32768", label: "Mixtral 8x7B" },
  ],
  openrouter: [
    { value: "meta-llama/llama-3.3-70b-instruct", label: "Llama 3.3 70B Instruct" },
    { value: "google/gemini-2.0-flash-001", label: "Gemini 2.0 Flash" },
    { value: "openai/gpt-4o-mini", label: "GPT-4o Mini" },
  ],
  together: [
    { value: "meta-llama/Llama-3.3-70B-Instruct-Turbo", label: "Llama 3.3 70B Instruct Turbo" },
    { value: "deepseek-ai/DeepSeek-R1", label: "DeepSeek R1" },
  ],
  mistral: [
    { value: "mistral-small-latest", label: "Mistral Small" },
    { value: "mistral-medium-latest", label: "Mistral Medium" },
    { value: "mistral-large-latest", label: "Mistral Large" },
  ],
  fireworks: [
    { value: "accounts/fireworks/models/llama-v3p3-70b-instruct", label: "Llama 3.3 70B Instruct" },
  ],
  deepseek: [
    { value: "deepseek-chat", label: "DeepSeek Chat" },
    { value: "deepseek-reasoner", label: "DeepSeek Reasoner" },
  ],
  ollama: [
    { value: "llama3.2", label: "Llama 3.2" },
    { value: "llama3.1", label: "Llama 3.1" },
    { value: "mistral", label: "Mistral" },
  ],
  custom: [],
};

function maskKey(key: string) {
  if (!key) return "—";
  if (key.length <= 8) return "••••••";
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

const EMPTY_FORM = {
  name: "",
  provider: "nvidia",
  provider_custom: "",
  useCustomProvider: false,
  base_url: "",
  api_key: "",
  model_id: "meta/llama-3.3-70b-instruct",
  model_id_custom: "",
  useCustomModel: false,
  sort_order: "0",
};

export default function ModelsManager({ models }: { models: AiModelRow[] }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(addAiModel, {});
  const [isPending, startTransition] = useTransition();
  const lastOk = useRef<string | undefined>(undefined);

  const isDirty =
    form.name !== EMPTY_FORM.name ||
    form.provider !== EMPTY_FORM.provider ||
    form.provider_custom !== EMPTY_FORM.provider_custom ||
    form.useCustomProvider !== EMPTY_FORM.useCustomProvider ||
    form.base_url !== EMPTY_FORM.base_url ||
    form.api_key !== EMPTY_FORM.api_key ||
    form.model_id !== EMPTY_FORM.model_id ||
    form.model_id_custom !== EMPTY_FORM.model_id_custom ||
    form.useCustomModel !== EMPTY_FORM.useCustomModel ||
    form.sort_order !== EMPTY_FORM.sort_order;

  function resetForm() {
    setForm(EMPTY_FORM);
  }

  function closeAndReset() {
    setConfirmDiscardOpen(false);
    setOpen(false);
    resetForm();
  }

  function requestClose() {
    if (pending) return;
    if (isDirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    closeAndReset();
  }

  useEffect(() => {
    if (state.ok && state.ok !== lastOk.current) {
      lastOk.current = state.ok;
      toast(state.ok, "success");
      setOpen(false);
      resetForm();
    }
    if (state.error) toast(state.error, "error");
  }, [state, toast]);

  function run(action: (fd: FormData) => Promise<void>, payload: Record<string, string>, msg: string) {
    const fd = new FormData();
    Object.entries(payload).forEach(([k, v]) => fd.append(k, v));
    startTransition(async () => {
      await action(fd);
      toast(msg, "success");
    });
  }

  const columns: ColumnDef<AiModelRow>[] = [
    { accessorKey: "name", header: "Name", cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
    { accessorKey: "provider", header: "Provider", cell: ({ row }) => <span className="text-muted-foreground">{row.original.provider}</span> },
    { accessorKey: "model_id", header: "Model ID", cell: ({ row }) => <span className="text-muted-foreground">{row.original.model_id}</span> },
    { accessorKey: "api_key", header: "API Key", cell: ({ row }) => <span className="font-mono text-xs text-muted-foreground">{maskKey(row.original.api_key)}</span> },
    { accessorKey: "sort_order", header: "Order", cell: ({ row }) => <span className="text-muted-foreground">{row.original.sort_order}</span> },
    {
      accessorKey: "is_active",
      header: "Status",
      cell: ({ row }) => (
        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${row.original.is_active ? "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"}`}>
          {row.original.is_active ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => {
        const m = row.original;
        return (
          <div className="flex justify-end gap-2">
            <button disabled={isPending} onClick={() => run(toggleAiModel, { id: m.id, is_active: String(m.is_active) }, m.is_active ? "Model deactivated." : "Model activated.")} className="rounded-md border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50">
              {m.is_active ? "Deactivate" : "Activate"}
            </button>
            <button disabled={isPending} onClick={() => run(deleteAiModel, { id: m.id }, "Model deleted.")} className="inline-flex items-center rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30 disabled:opacity-50">
              <Trash2 className="size-3.5" />
            </button>
          </div>
        );
      },
    },
  ];

  const input = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2";
  const providerOptions = [
    ...BUILTIN_PROVIDERS,
    ...Array.from(new Set(models.map((m) => m.provider).filter(Boolean)))
      .filter((p) => !BUILTIN_PROVIDERS.some((b) => b.value === p))
      .map((p) => ({ value: p, label: p })),
  ];
  const effectiveProvider = form.useCustomProvider ? form.provider_custom.trim().toLowerCase() : form.provider;
  const modelOptions = MODEL_OPTIONS[effectiveProvider] || [];
  const selectedModelId = form.useCustomModel ? form.model_id_custom : form.model_id;

  function onProviderChange(provider: string) {
    if (provider === "__custom_provider__") {
      setForm((f) => ({
        ...f,
        useCustomProvider: true,
        provider_custom: "",
        model_id: "",
        model_id_custom: "",
        useCustomModel: true,
      }));
      return;
    }
    const options = MODEL_OPTIONS[provider] || [];
    setForm((f) => ({
      ...f,
      provider,
      useCustomProvider: false,
      provider_custom: "",
      model_id: options[0]?.value || "",
      model_id_custom: "",
      useCustomModel: options.length === 0,
    }));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="text-sm text-muted-foreground">{models.length} model(s)</div>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-95">
          <Plus className="size-4" /> Add model
        </button>
      </div>

      <DataTable columns={columns} data={models} emptyMessage="No models yet. Add one." />

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) requestClose();
          else setOpen(true);
        }}
        title="Add AI model"
        description="Select provider/model and save API key. Vendors can choose from active models."
        maxWidthClass="max-w-xl"
      >
        <form action={formAction} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Name</label>
            <input name="name" required className={input} placeholder="e.g. NVIDIA Llama 3.3" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Provider</label>
            {!form.useCustomProvider ? (
              <select className={input} value={form.provider} onChange={(e) => onProviderChange(e.target.value)}>
                {providerOptions.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
                <option value="__custom_provider__">Custom provider...</option>
              </select>
            ) : (
              <div className="space-y-2">
                <input
                  className={input}
                  placeholder="Enter provider name (e.g. my-provider)"
                  value={form.provider_custom}
                  onChange={(e) => setForm((f) => ({ ...f, provider_custom: e.target.value }))}
                  required
                />
                <button type="button" className="text-xs text-primary hover:underline" onClick={() => setForm((f) => ({ ...f, useCustomProvider: false, provider_custom: "", provider: "nvidia", ...(() => { const opts = MODEL_OPTIONS["nvidia"] || []; return { model_id: opts[0]?.value || "", model_id_custom: "", useCustomModel: opts.length === 0 }; })() }))}>
                  Back to provider list
                </button>
              </div>
            )}
            <input type="hidden" name="provider" value={effectiveProvider} />
            <p className="mt-1 text-xs text-muted-foreground">Select a provider or add a custom one. Custom providers use OpenAI-compatible API format.</p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Model</label>
            {modelOptions.length > 0 && !form.useCustomModel ? (
              <select
                className={input}
                value={form.model_id}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "__custom__") setForm((f) => ({ ...f, useCustomModel: true, model_id_custom: "" }));
                  else setForm((f) => ({ ...f, model_id: v }));
                }}
              >
                {modelOptions.map((m) => (
                  <option key={m.value} value={m.value}>{m.label} ({m.value})</option>
                ))}
                <option value="__custom__">Custom model ID...</option>
              </select>
            ) : (
              <div className="space-y-2">
                <input
                  className={input}
                  placeholder="Enter model ID manually"
                  value={form.model_id_custom}
                  onChange={(e) => setForm((f) => ({ ...f, model_id_custom: e.target.value }))}
                  required
                />
                {modelOptions.length > 0 && (
                  <button type="button" className="text-xs text-primary hover:underline" onClick={() => setForm((f) => ({ ...f, useCustomModel: false, model_id_custom: "" }))}>
                    Back to model list
                  </button>
                )}
              </div>
            )}
            <input type="hidden" name="model_id" value={selectedModelId} />
            <p className="mt-1 text-xs text-muted-foreground">Pick a model from the list, or choose custom to enter a model ID manually.</p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Base URL (optional for known providers)</label>
            <input name="base_url" className={input} placeholder="https://api.openai.com/v1" value={form.base_url} onChange={(e) => setForm((f) => ({ ...f, base_url: e.target.value }))} />
            <p className="mt-1 text-xs text-muted-foreground">Auto-filled for common providers. Set it for custom/self-hosted endpoints.</p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">API Key</label>
            <input name="api_key" required className={input} placeholder="API key" value={form.api_key} onChange={(e) => setForm((f) => ({ ...f, api_key: e.target.value }))} />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Sort order (priority)</label>
            <input name="sort_order" type="number" className={input} value={form.sort_order} onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))} />
            <p className="mt-1 text-xs text-muted-foreground">Lower number = higher priority for default/auto selection.</p>
          </div>

          {state.error && <p className="text-sm text-red-600">{state.error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={requestClose} disabled={pending} className="rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-95 disabled:opacity-50">{pending ? "Adding..." : "Add model"}</button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={confirmDiscardOpen}
        onOpenChange={(next) => {
          if (!next) setConfirmDiscardOpen(false);
        }}
        title="Discard changes?"
        description="Your unsaved model details will be lost."
        maxWidthClass="max-w-md"
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmDiscardOpen(false)}
            className="rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            Keep editing
          </button>
          <button
            type="button"
            onClick={closeAndReset}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            Discard
          </button>
        </div>
      </Dialog>
    </div>
  );
}
