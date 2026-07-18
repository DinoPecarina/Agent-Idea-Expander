import "dotenv/config";
import express from "express";
import OpenAI from "openai";
import {
  analyzeBrief,
  buildBundle,
  emptyBrief,
  mergeBrief,
  normalizeBrief,
  renderCodexPrompt,
  renderAudit,
  renderQuestions,
  renderSpec,
  renderTasks
} from "./specEngine.js";

const app = express();
const port = Number(process.env.PORT || 8787);
const model = process.env.OPENAI_MODEL || "gpt-5.2";
const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(openai),
    model
  });
});

app.post("/api/spec", (req, res) => {
  const bundle = buildBundle(req.body?.brief || emptyBrief);
  res.json({
    bundle,
    outputs: renderOutputs(bundle)
  });
});

app.post("/api/chat", async (req, res) => {
  const brief = normalizeBrief(req.body?.brief || emptyBrief);
  const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const userMessage = String(req.body?.message || "").trim();
  const focus = normalizeFocus(req.body?.focus);
  const softLocks = normalizeSoftLocks(req.body?.softLocks);

  if (!userMessage) {
    res.status(400).json({ error: "Message is required." });
    return;
  }

  try {
    const result = openai
      ? await refineWithOpenAI({ brief, messages, userMessage, focus, softLocks })
      : refineLocally({ brief, userMessage, focus, softLocks });

    const nextBrief = mergeBrief(brief, result.briefPatch);
    const bundle = buildBundle(nextBrief);

    res.json({
      reply: result.reply,
      brief: nextBrief,
      suggestedQuestions: result.suggestedQuestions,
      bundle,
      outputs: renderOutputs(bundle),
      aiUsed: Boolean(openai)
    });
  } catch (error) {
    console.error(error);
    const fallback = refineLocally({ brief, userMessage, focus, softLocks });
    const nextBrief = mergeBrief(brief, fallback.briefPatch);
    const bundle = buildBundle(nextBrief);

    res.json({
      reply: `${fallback.reply}\n\nNote: AI refinement failed, so I used the local fallback. Check the server console for details.`,
      brief: nextBrief,
      suggestedQuestions: fallback.suggestedQuestions,
      bundle,
      outputs: renderOutputs(bundle),
      aiUsed: false
    });
  }
});

app.listen(port, "127.0.0.1", () => {
  console.log(`Agent Idea Expander API listening on http://127.0.0.1:${port}`);
});

function renderOutputs(bundle) {
  return {
    spec: renderSpec(bundle),
    audit: renderAudit(bundle),
    prompt: renderCodexPrompt(bundle),
    tasks: renderTasks(bundle),
    questions: renderQuestions(bundle),
    json: JSON.stringify(bundle, null, 2)
  };
}

async function refineWithOpenAI({ brief, messages, userMessage, focus, softLocks }) {
  const conversation = messages
    .slice(-10)
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join("\n");

  const response = await openai.responses.create({
    model,
    input: [
      {
        role: "system",
        content: [
          "You are a senior product and engineering planning assistant.",
          "Help the user refine a software project idea before Codex implements it.",
          "Return only valid JSON matching this shape:",
          "{\"reply\":\"string\",\"briefPatch\":{\"title\":\"string\",\"idea\":\"string\",\"projectType\":\"string\",\"stage\":\"string\",\"users\":\"string\",\"success\":\"string\",\"workflows\":[\"string\"],\"functionalRequirements\":[\"string\"],\"constraints\":[\"string\"],\"limitations\":[\"string\"],\"nonGoals\":[\"string\"],\"dataNeeds\":[\"string\"],\"edgeCases\":[\"string\"],\"architecture\":\"string\",\"frontendRequirements\":[\"string\"],\"backendRequirements\":[\"string\"],\"securityRequirements\":[\"string\"],\"deploymentNotes\":[\"string\"],\"testingRequirements\":[\"string\"],\"assumptions\":[\"string\"],\"openQuestions\":[\"string\"]},\"suggestedQuestions\":[\"string\"]}",
          "Only include fields in briefPatch when the conversation supports them.",
          "Separate confirmed user intent from assumptions.",
          "Do not present a suggestion, template default, or model inference as confirmed user intent.",
          "Write functional requirements as atomic, observable behaviors that can be verified.",
          "When a requirement uses vague language such as fast, intuitive, robust, or scalable, ask for a measurable interpretation.",
          "Refine one planning subsection at a time: high-level idea, project shape, users, workflows, frontend, backend, security, data, limitations, edge cases, tests, deployment.",
          "Use one of these projectType values when possible: Web app, API/service, CLI tool, Browser extension, Automation script, Library/package, Mobile app, Desktop app.",
          "Adapt questions to the project type. For API/service projects prioritize contracts, validation, authentication/authorization, versioning, idempotency, rate limits, observability, and failure semantics instead of frontend details.",
          "When focus.field is present, treat that live brief field as the current refinement topic and read focus.value as the user's current notes.",
          "If the user says something while focused on one field that belongs elsewhere, update both the focused field and the related field. Example: UI framework choices belong in frontendRequirements or constraints even if mentioned while security is focused.",
          "Soft locks are preferences, not hard locks. Preserve them unless the user explicitly changes direction or a necessary cross-field update should be recorded; explain important changes in reply.",
          "Do not ask about frontend if the project clearly has no frontend. Do not suggest JWT unless auth/session design is actually relevant.",
          "Ask useful next questions that follow from the current brief instead of repeating the same generic questions."
        ].join("\n")
      },
      {
        role: "user",
        content: JSON.stringify(
          {
            currentBrief: brief,
            focus,
            softLocks,
            recentConversation: conversation,
            latestUserMessage: userMessage
          },
          null,
          2
        )
      }
    ]
  });

  const raw = response.output_text || "{}";
  return validateAiResult(JSON.parse(raw));
}

function validateAiResult(value) {
  return {
    reply: String(value?.reply || "I updated the project brief. What should we refine next?"),
    briefPatch: sanitizePatch(value?.briefPatch || {}),
    suggestedQuestions: Array.isArray(value?.suggestedQuestions)
      ? value.suggestedQuestions.map(String).filter(Boolean).slice(0, 5)
      : []
  };
}

function refineLocally({ brief, userMessage, focus, softLocks }) {
  const lower = userMessage.toLowerCase();
  const analysis = analyzeBrief(brief);
  const patch = {};
  const focusedField = focus?.field || "";

  if (!brief.idea) patch.idea = userMessage;
  if (!brief.title) patch.title = inferTitle(userMessage);

  if (lower.includes("cli")) patch.projectType = "CLI tool";
  if (lower.includes("extension")) patch.projectType = "Browser extension";
  if (lower.includes("automation") || lower.includes("script")) patch.projectType = "Automation script";
  if (lower.includes("library") || lower.includes("package")) patch.projectType = "Library/package";
  if (lower.includes("mobile")) patch.projectType = "Mobile app";
  if (lower.includes("desktop")) patch.projectType = "Desktop app";
  if (lower.includes("rest api") || lower.includes("api service") || lower.includes("backend api") || lower.includes("api only")) patch.projectType = "API/service";
  if (lower.includes("web app") || lower.includes("frontend") || lower.includes("browser")) patch.projectType = patch.projectType || "Web app";

  if (lower.includes("no frontend") || lower.includes("without frontend") || lower.includes("backend only")) {
    patch.architecture = "Backend-only or service-focused project with no dedicated frontend.";
    patch.frontendRequirements = ["No frontend required for the first version."];
  } else if (!brief.architecture && (patch.projectType || brief.projectType)) {
    patch.architecture = describeLikelyArchitecture(patch.projectType || brief.projectType, lower);
  }

  patch.assumptions = ["This update was generated by the local fallback because OPENAI_API_KEY is not configured."];

  if (lower.includes("user") || lower.includes("for ")) {
    patch.users = brief.users || extractAfter(userMessage, "for") || "";
  }

  if (!brief.functionalRequirements.length) {
    patch.functionalRequirements = [
      "Let the user refine the project idea conversationally before generating a full specification.",
      "Keep the evolving brief visible and editable while the conversation continues.",
      "Generate a Codex-ready prompt only after the brief has enough detail."
    ];
  }

  if (!brief.workflows.length) {
    patch.workflows = [
      "Describe or revise the idea in chat.",
      "Review the updated structured brief.",
      "Answer follow-up questions until the readiness score is high.",
      "Generate the final spec and Codex prompt."
    ];
  }

  if (lower.includes("api key") || lower.includes("openai") || lower.includes("chatgpt")) {
    patch.securityRequirements = [
      "Keep API keys on the server side and never expose them in frontend JavaScript."
    ];
    patch.backendRequirements = [
      "Provide server-side endpoints for AI-backed refinement and spec generation."
    ];
  }

  applyFocusedFallbackPatch({ patch, brief, userMessage, lower, focusedField });

  const suggestedQuestions = buildContextualQuestions(brief, patch, analysis);
  const currentSection = focus?.label || analysis.missing[0]?.label || "Ready for final spec";
  const lockNote = focusedField && softLocks?.[focusedField] ? " I treated that field as soft locked and preserved its direction." : "";

  return {
    reply: [
      `I updated the structured brief with focus on: ${currentSection}.${lockNote}`,
      "To get deeper ChatGPT-style refinement, add `OPENAI_API_KEY` to `.env` and restart the server.",
      `The next useful step is: ${suggestedQuestions[0] || "review the generated spec."}`
    ].join(" "),
    briefPatch: patch,
    suggestedQuestions
  };
}

function normalizeFocus(input) {
  if (!input || typeof input !== "object") return null;
  const field = typeof input.field === "string" ? input.field : "";
  if (!field) return null;
  return {
    field,
    label: typeof input.label === "string" ? input.label : field,
    value: input.value,
    softLocked: Boolean(input.softLocked)
  };
}

function normalizeSoftLocks(input) {
  if (!input || typeof input !== "object") return {};
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, Boolean(value)])
  );
}

function sanitizePatch(input) {
  const patch = {};
  const textFields = ["title", "idea", "projectType", "stage", "users", "success", "architecture"];
  const listFields = [
    "workflows",
    "functionalRequirements",
    "constraints",
    "limitations",
    "nonGoals",
    "dataNeeds",
    "edgeCases",
    "frontendRequirements",
    "backendRequirements",
    "securityRequirements",
    "deploymentNotes",
    "testingRequirements",
    "assumptions",
    "openQuestions"
  ];

  textFields.forEach((field) => {
    if (typeof input[field] === "string" && input[field].trim()) patch[field] = input[field].trim();
  });
  listFields.forEach((field) => {
    if (Array.isArray(input[field])) {
      patch[field] = input[field].map((item) => String(item).trim()).filter(Boolean);
    }
  });

  return patch;
}

function describeLikelyArchitecture(projectType, lower) {
  if (lower.includes("backend") || lower.includes("api")) return "Backend/service-focused project.";
  if (projectType === "CLI tool") return "Command-line project with no visual frontend unless later requested.";
  if (projectType === "Automation script") return "Automation/script project with no dedicated frontend by default.";
  if (projectType === "Library/package") return "Library/package project focused on a public API rather than an app UI.";
  if (projectType === "API/service") return "Backend API/service with explicit contracts, validation, security, versioning, and operational requirements.";
  if (projectType === "Web app") return "Frontend web app, likely with a backend if it stores data or calls private APIs.";
  if (projectType === "Browser extension") return "Browser extension with extension UI and browser APIs.";
  if (projectType === "Mobile app") return "Mobile app with screens, device constraints, and platform permissions.";
  if (projectType === "Desktop app") return "Desktop app with local UI, persistence, and optional server-side services.";
  return "Project shape still needs clarification.";
}

function applyFocusedFallbackPatch({ patch, brief, userMessage, lower, focusedField }) {
  if (!focusedField) return;

  const listFieldMap = new Set([
    "workflows",
    "functionalRequirements",
    "constraints",
    "limitations",
    "nonGoals",
    "dataNeeds",
    "edgeCases",
    "frontendRequirements",
    "backendRequirements",
    "securityRequirements",
    "deploymentNotes",
    "testingRequirements",
    "assumptions",
    "openQuestions"
  ]);

  if (listFieldMap.has(focusedField)) {
    patch[focusedField] = [userMessage];
  } else if (focusedField in brief) {
    patch[focusedField] = userMessage;
  }

  if (focusedField === "securityRequirements") {
    if (lower.includes("jwt") || lower.includes("session") || lower.includes("login") || lower.includes("auth")) {
      patch.backendRequirements = [
        "Provide backend support for authentication/session handling if accounts are required."
      ];
    }
    if (lower.includes("api key") || lower.includes("token")) {
      patch.constraints = ["Secrets and tokens must stay server-side or in secure local configuration."];
    }
  }

  if (focusedField === "frontendRequirements" || lower.includes("ui") || lower.includes("ux")) {
    patch.frontendRequirements = [
      userMessage,
      "Use a polished, high-quality interface with deliberate interaction design."
    ];
    if (lower.includes("you choose") || lower.includes("choose the library") || lower.includes("framework")) {
      patch.assumptions = [
        "The implementation agent may choose the frontend framework/library unless the user later specifies one."
      ];
      patch.constraints = [
        "Framework choice should be justified by project fit and existing repository conventions."
      ];
    }
  }
}

function buildContextualQuestions(brief, patch, analysis) {
  const nextBrief = mergeBrief(brief, patch);
  const nextAnalysis = analyzeBrief(nextBrief);
  const questions = nextAnalysis.missing.map((item) => item.question);

  if (nextAnalysis.shape.needsFrontend && !nextBrief.frontendRequirements.length) {
    questions.unshift("What should the main screen or interaction flow look like?");
  }

  if (nextAnalysis.shape.needsBackend && !nextBrief.backendRequirements.length) {
    questions.unshift("What backend responsibilities are needed: auth, database, AI calls, jobs, files, or integrations?");
  }

  if (nextAnalysis.shape.needsSecurityDetail && !nextBrief.securityRequirements.length) {
    questions.unshift("What security choices matter here: login, JWT/session cookies, roles, API keys, rate limits, or private data?");
  }

  return [...new Set(questions)].slice(0, 5);
}

function inferTitle(text) {
  const words = text
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .join(" ");
  return words || "Untitled project";
}

function extractAfter(text, marker) {
  const index = text.toLowerCase().indexOf(marker);
  if (index === -1) return "";
  return text.slice(index + marker.length).trim().replace(/^[\s:,-]+/, "");
}
