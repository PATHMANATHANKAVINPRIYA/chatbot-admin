"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type ActionState = { ok?: string; error?: string };

async function requireAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) throw new Error("Unauthorized");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,status")
    .eq("id", userId)
    .maybeSingle();

  if ((profile?.role || "").toLowerCase() !== "admin" || (profile?.status || "").toLowerCase() === "blocked") {
    throw new Error("Unauthorized");
  }
  return { userId };
}

function clean(v: unknown, max = 200) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export async function addVendor(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const email = clean(formData.get("email"), 200).toLowerCase();
    const password = clean(formData.get("password"), 200);
    const name = clean(formData.get("name"), 120);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email." };
    if (password.length < 6) return { error: "Password must be at least 6 characters." };

    const admin = createAdminClient();

    const { error } = await admin.from("vendors").insert({
      name,
      email,
      password_hash: hashPassword(password),
      status: "active",
    });

    if (error) {
      if (error.message.toLowerCase().includes("duplicate")) return { error: "A vendor with this email already exists." };
      return { error: error.message };
    }

    revalidatePath("/admin");
    revalidatePath("/admin/vendors");
    return { ok: `Vendor ${email} created.` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to add vendor." };
  }
}

async function setVendorStatus(vendorId: string, status: "active" | "inactive" | "blocked", reason?: string): Promise<ActionState> {
  try {
    await requireAdmin();
    const admin = createAdminClient();

    const payload: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
    if (status === "blocked") payload.blocked_reason = (reason || "").trim().slice(0, 200) || "Blocked by admin";
    if (status === "active" || status === "inactive") payload.blocked_reason = null;

    const { error } = await admin
      .from("vendors")
      .update(payload)
      .eq("id", vendorId);

    if (error) return { error: error.message };

    revalidatePath("/admin");
    revalidatePath("/admin/vendors");
    return { ok: `Vendor status updated to ${status}.` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to update status." };
  }
}

export async function setVendorActive(formData: FormData) {
  await setVendorStatus(clean(formData.get("id"), 100), "active");
}
export async function setVendorInactive(formData: FormData) {
  await setVendorStatus(clean(formData.get("id"), 100), "inactive");
}
export async function setVendorBlocked(formData: FormData) {
  await setVendorStatus(clean(formData.get("id"), 100), "blocked", clean(formData.get("reason"), 200));
}
export async function setVendorUnblocked(formData: FormData) {
  await setVendorStatus(clean(formData.get("id"), 100), "active");
}

export async function addAiModel(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const admin = createAdminClient();
    const name = clean(formData.get("name"), 120);
    const provider = clean(formData.get("provider"), 40).toLowerCase();
    const base_url = clean(formData.get("base_url"), 500).replace(/\/+$/, "");
    const api_key = clean(formData.get("api_key"), 500);
    const model_id = clean(formData.get("model_id"), 200);
    const sort_order = Number(formData.get("sort_order") || 0);

    if (!name) return { error: "Model name is required." };
    if (!provider) return { error: "Provider is required." };
    if (!api_key) return { error: "API key is required." };
    if (!model_id) return { error: "Model ID is required." };

    // Gemini uses Google's API format; others use OpenAI-compatible chat completions.
    const isGemini = provider === "gemini";
    const defaultBases: Record<string, string> = {
      nvidia: "https://integrate.api.nvidia.com/v1",
      gemini: "https://generativelanguage.googleapis.com/v1beta",
      openai: "https://api.openai.com/v1",
      groq: "https://api.groq.com/openai/v1",
      openrouter: "https://openrouter.ai/api/v1",
      together: "https://api.together.xyz/v1",
      mistral: "https://api.mistral.ai/v1",
      fireworks: "https://api.fireworks.ai/inference/v1",
      deepseek: "https://api.deepseek.com/v1",
    };
    const resolvedBase = base_url || defaultBases[provider] || "";

    if (!isGemini && !resolvedBase) {
      return { error: "Base URL is required for OpenAI-compatible providers." };
    }

    const { error } = await admin.from("ai_models").insert({
      name,
      provider,
      base_url: resolvedBase || null,
      api_key,
      model_id,
      sort_order: Number.isFinite(sort_order) ? sort_order : 0,
      is_active: true,
    });
    if (error) return { error: error.message };
    revalidatePath("/admin/models");
    return { ok: "Model added." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to add model." };
  }
}

export async function deleteAiModel(formData: FormData) {
  await requireAdmin();
  const admin = createAdminClient();
  await admin.from("ai_models").delete().eq("id", clean(formData.get("id"), 100));
  revalidatePath("/admin/models");
}

export async function toggleAiModel(formData: FormData) {
  await requireAdmin();
  const admin = createAdminClient();
  const id = clean(formData.get("id"), 100);
  const isActive = String(formData.get("is_active")) === "true";
  await admin
    .from("ai_models")
    .update({ is_active: !isActive, updated_at: new Date().toISOString() })
    .eq("id", id);
  revalidatePath("/admin/models");
}
