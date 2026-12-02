// POST /functions/v1/chatbot
// Body: { "message": "...", "lang": "en" | "hi" | "mr", "history": [{ "role": "user", "content": "..." }, ...] }
// Answers only from the hospital's approved facts. Nothing the visitor types is stored.
import { z } from "npm:zod@3";
import { env, fail, failFrom, ok, preflight, rateLimit, readJson, serviceClient } from "../_shared/http.ts";
import { buildInstructions, cleanHistory, detectEmergency, EMERGENCY_REPLY, extractChatText, extractOutputText, FALLBACK_REPLY, type Knowledge, pickLang } from "../_shared/logic.ts";

const Body = z.object({
  message: z.string().trim().min(1).max(500),
  lang: z.enum(["en", "hi", "mr"]).optional(),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(2000) })).max(12).optional(),
}).strict();

const cache = new Map<string, { at: number; k: Knowledge }>();

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const parsed = Body.safeParse(await readJson(req, 20_000));
    if (!parsed.success) return fail(req, 400, "VALIDATION_ERROR", "Please type a short question");
    const lang = pickLang(parsed.data.lang);
    const message = parsed.data.message;

    // urgent words never go to the model: the visitor gets the emergency number at once
    if (detectEmergency(message)) return ok(req, "ok", { reply: EMERGENCY_REPLY[lang], emergency: true });

    const svc = serviceClient();
    if (!(await rateLimit(svc, req, "chat", 20, 600))) return fail(req, 429, "RATE_LIMITED", "Too many messages. Please wait a few minutes or call the hospital");
    const { data: roomy, error: gErr } = await svc.rpc("rate_hit", { p_key: "chat:all", p_limit: 600, p_window_secs: 3600 });   // a ceiling on cost
    if (gErr) throw new Error(gErr.message);
    if (roomy !== true) return ok(req, "ok", { reply: FALLBACK_REPLY[lang], emergency: false });

    let hit = cache.get(lang);
    if (!hit || Date.now() - hit.at > 5 * 60_000) {
      const { data, error } = await svc.rpc("chat_knowledge", { p_lang: lang });
      if (error) throw new Error(error.message);
      hit = { at: Date.now(), k: data as Knowledge };
      cache.set(lang, hit);
    }

    // AI_BASE_URL (optional) points the assistant at any service that speaks the "chat completions" format,
    // for example Google Gemini. Without it, OpenAI is used as before.
    const base = (Deno.env.get("AI_BASE_URL") ?? "").trim().replace(/\/+$/, "");
    if (base && !/^https:\/\//.test(base)) throw new Error("CONFIG_MISSING_AI_BASE_URL");
    const instructions = buildInstructions(lang, hit.k);
    const turns = [...cleanHistory(parsed.data.history), { role: "user", content: message }];
    const res = base
      ? await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env("OPENAI_API_KEY")}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: env("OPENAI_MODEL"),
          messages: [{ role: "system", content: instructions }, ...turns],
          max_tokens: Math.min(4000, Math.max(200, Number(Deno.env.get("AI_MAX_TOKENS")) || 1500)),   // room for models that think first
        }),
      })
      : await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { Authorization: `Bearer ${env("OPENAI_API_KEY")}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: env("OPENAI_MODEL"),                    // chosen in the settings, so it can be changed without new code
          instructions,
          input: turns,
          max_output_tokens: 350,
          store: false,
        }),
      });
    if (!res.ok) {
      console.error("chatbot ai", res.status);
      return ok(req, "ok", { reply: FALLBACK_REPLY[lang], emergency: false });
    }
    const body = await res.json();
    const reply = (base ? extractChatText(body) : extractOutputText(body)).slice(0, 1200) || FALLBACK_REPLY[lang];
    return ok(req, "ok", { reply, emergency: false });
  } catch (e) {
    return failFrom(req, e, "chatbot");
  }
});
