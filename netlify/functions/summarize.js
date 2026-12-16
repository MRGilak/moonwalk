// Netlify Function: netlify/functions/summarize.js
// Summarizes a note for the "Generate AI Summary" button on note pages.
// CommonJS export for broad Netlify compatibility; uses native fetch (Node 18+).
//
// Provider = the first API key found in the Netlify environment variables:
//   OPENCODE_ZEN_API_KEY > GEMINI_API_KEY > GROQ_API_KEY > OPENAI_API_KEY
// Model per provider can be overridden with OPENCODE_ZEN_MODEL, GEMINI_MODEL,
// GROQ_MODEL or OPENAI_MODEL.

// Origins allowed to call this function. The static site lives on GitHub Pages
// (mgilak.ir), the function is hosted on Netlify.
const ALLOWED_ORIGINS = new Set([
  "https://mgilak.ir",
  "https://www.mgilak.ir",
  "https://mgilak.netlify.app",
]);

const MAX_CHARS = 12000;   // note text sent to the model
// Generous on purpose: "thinking" models (Gemini 2.5+, gpt-oss, …) spend part
// of this budget on reasoning before writing; a small cap returns nothing.
const MAX_OUTPUT_TOKENS = 2048;

const SYSTEM_PROMPT = `You summarize technical study notes (control engineering, robotics, electronics, computer science) for readers of a personal website.

Rules:
- Use only what the note says. Do not add facts, examples or claims that are not in it. If the note is very short or mostly a list of links, say so in one sentence instead of padding.
- Write in the same language as the note.
- Output Markdown only, no preamble such as "Here is a summary".
- Keep math in LaTeX with $...$ for inline and $$...$$ for display; keep symbol names exactly as the note writes them.
- At most about 180 words.`;

function userPrompt(title, text) {
  return `Summarize this note${title ? ` titled "${title}"` : ""}.

Format:
1. One sentence: what the note is about and why it matters.
2. "**Key ideas**" followed by 3-6 bullets ("- "): the main concepts, definitions, results or equations.
3. If the note has a practical use, method or example worth remembering, finish with one line starting "**Takeaway:**".

Note:
"""
${text}
"""`;
}

// Resolve the CORS Allow-Origin based on the request's Origin header so we
// never return a wildcard "*" (which would let any site burn our AI quota).
function corsHeaders(event) {
  const origin = (event.headers && (event.headers["origin"] || event.headers["Origin"])) || "";
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : "";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function json(statusCode, body, event) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json", ...corsHeaders(event) },
    body: JSON.stringify(body),
  };
}

async function postJSON(url, headers, payload) {
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({}));
  return { resp, data };
}

function upstreamError(resp, data) {
  const e = data && data.error;
  return (e && (e.message || (typeof e === "string" ? e : null))) || `Upstream error (${resp.status})`;
}

// OpenAI-compatible chat/completions (OpenCode Zen, Groq, OpenAI).
async function chatCompletions({ endpoint, key, model, system, user }) {
  const { resp, data } = await postJSON(endpoint, { Authorization: `Bearer ${key}` }, {
    model,
    temperature: 0.3,
    max_tokens: MAX_OUTPUT_TOKENS,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  if (!resp.ok) return { status: resp.status, error: upstreamError(resp, data) };
  const choice = data.choices && data.choices[0];
  const summary = choice && choice.message && (choice.message.content || "").trim();
  if (!summary) {
    return { status: 502, error: `The model returned no text${choice && choice.finish_reason ? ` (finish reason: ${choice.finish_reason})` : ""}.` };
  }
  return { summary };
}

async function gemini({ key, model, system, user }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const { resp, data } = await postJSON(url, { "x-goog-api-key": key }, {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: { temperature: 0.3, maxOutputTokens: MAX_OUTPUT_TOKENS },
  });
  if (!resp.ok) return { status: resp.status, error: upstreamError(resp, data), model };
  const cand = data.candidates && data.candidates[0];
  const parts = (cand && cand.content && cand.content.parts) || [];
  // Skip "thought" parts if the model returns any; keep the answer text.
  const summary = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join("").trim();
  if (!summary) {
    const why = (cand && cand.finishReason) || (data.promptFeedback && data.promptFeedback.blockReason);
    return { status: 502, error: `Gemini returned no text${why ? ` (${why})` : ""}.`, model };
  }
  return { summary, model };
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: corsHeaders(event), body: "" };
  }
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method not allowed. Use POST." }, event);
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const text = (body.text || "").toString().trim();
    const title = (body.title || "").toString().slice(0, 200);
    if (!text) return json(400, { error: "No text provided to summarize." }, event);

    const inputText = text.length > MAX_CHARS ? text.slice(0, MAX_CHARS) + "\n\n[Note truncated]" : text;
    const user = userPrompt(title, inputText);

    const zenKey = process.env.OPENCODE_ZEN_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;
    const groqKey = process.env.GROQ_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    let provider, result;
    if (zenKey) {
      provider = "opencode-zen";
      result = await chatCompletions({
        endpoint: "https://opencode.ai/zen/v1/chat/completions",
        key: zenKey,
        model: process.env.OPENCODE_ZEN_MODEL || "mimo-v2.5-free",
        system: SYSTEM_PROMPT, user,
      });
    } else if (geminiKey) {
      provider = "gemini";
      // "gemini-flash-latest" is Google's alias for the current Flash model, so
      // the default keeps working when older versions are retired (as
      // gemini-1.5-flash was). Set GEMINI_MODEL to pin a specific version.
      const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
      result = await gemini({ key: geminiKey, model, system: SYSTEM_PROMPT, user });
      if (result.status === 404 && model !== "gemini-flash-latest") {
        // a pinned model that no longer exists: fall back to the alias
        result = await gemini({ key: geminiKey, model: "gemini-flash-latest", system: SYSTEM_PROMPT, user });
      }
    } else if (groqKey) {
      provider = "groq";
      result = await chatCompletions({
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        key: groqKey,
        model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        system: SYSTEM_PROMPT, user,
      });
    } else if (openaiKey) {
      provider = "openai";
      result = await chatCompletions({
        endpoint: "https://api.openai.com/v1/chat/completions",
        key: openaiKey,
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        system: SYSTEM_PROMPT, user,
      });
    } else {
      return json(500, { error: "No AI provider configured. Set OPENCODE_ZEN_API_KEY, GEMINI_API_KEY, GROQ_API_KEY or OPENAI_API_KEY in Netlify." }, event);
    }

    if (result.error) {
      console.error("summarize failed", provider, result.status, result.error);
      return json(result.status || 502, { error: result.error, provider }, event);
    }
    return json(200, { summary: result.summary, provider }, event);
  } catch (err) {
    console.error("summarize crashed", err);
    return json(500, { error: (err && err.message) || "Unknown error" }, event);
  }
};
