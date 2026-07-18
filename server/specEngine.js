export const emptyBrief = {
  title: "",
  idea: "",
  projectType: "Web app",
  stage: "MVP",
  users: "",
  success: "",
  workflows: [],
  functionalRequirements: [],
  constraints: [],
  limitations: [],
  nonGoals: [],
  dataNeeds: [],
  edgeCases: [],
  architecture: "",
  frontendRequirements: [],
  backendRequirements: [],
  securityRequirements: [],
  deploymentNotes: [],
  testingRequirements: [],
  assumptions: [],
  openQuestions: []
};

const templateRequirements = {
  "Web app": [
    "Provide a responsive interface for the primary user workflow.",
    "Persist draft state locally or server-side according to the chosen architecture.",
    "Expose clear export paths for generated planning artifacts."
  ],
  "API/service": [
    "Define versioned request and response contracts for every public endpoint.",
    "Validate inputs and return consistent machine-readable error responses.",
    "Document authentication, authorization, rate limiting, and idempotency expectations.",
    "Expose health and operational signals without leaking sensitive data."
  ],
  "CLI tool": [
    "Support clear command arguments, help text, and exit codes.",
    "Allow input and output through files or stdout.",
    "Handle invalid input with actionable error messages."
  ],
  "Browser extension": [
    "Declare the smallest necessary browser permissions.",
    "Define whether the experience lives in a popup, side panel, content script, or options page.",
    "Persist extension state through browser storage."
  ],
  "Automation script": [
    "Support dry-run behavior before making changes.",
    "Log actions and failures clearly.",
    "Fail safely when required files, credentials, or network access are missing."
  ],
  "Library/package": [
    "Define the public API and expected input/output contracts.",
    "Document examples for the core use cases.",
    "Specify compatibility and versioning expectations."
  ],
  "Mobile app": [
    "Define the primary screens and navigation flow.",
    "Handle touch targets, small screens, and interrupted sessions.",
    "Specify platform permissions and offline behavior."
  ],
  "Desktop app": [
    "Define window behavior, local file access, and persistence.",
    "Support offline use unless the project explicitly requires network access.",
    "Specify packaging and update expectations."
  ]
};

function cleanText(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function cleanList(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(cleanText).filter(Boolean))];
}

const projectTypeAliases = new Map([
  ["web app", "Web app"],
  ["web application", "Web app"],
  ["api", "API/service"],
  ["api/service", "API/service"],
  ["rest api", "API/service"],
  ["backend api", "API/service"],
  ["service", "API/service"],
  ["cli", "CLI tool"],
  ["cli tool", "CLI tool"],
  ["command-line tool", "CLI tool"],
  ["browser extension", "Browser extension"],
  ["automation", "Automation script"],
  ["automation script", "Automation script"],
  ["library", "Library/package"],
  ["package", "Library/package"],
  ["library/package", "Library/package"],
  ["mobile app", "Mobile app"],
  ["desktop app", "Desktop app"]
]);

function normalizeProjectType(value) {
  const cleaned = cleanText(value);
  return projectTypeAliases.get(cleaned.toLowerCase()) || "Web app";
}

export function normalizeBrief(input = {}) {
  return {
    title: cleanText(input.title),
    idea: cleanText(input.idea),
    projectType: normalizeProjectType(input.projectType),
    stage: cleanText(input.stage) || "MVP",
    users: cleanText(input.users),
    success: cleanText(input.success),
    workflows: cleanList(input.workflows),
    functionalRequirements: cleanList(input.functionalRequirements),
    constraints: cleanList(input.constraints),
    limitations: cleanList(input.limitations),
    nonGoals: cleanList(input.nonGoals),
    dataNeeds: cleanList(input.dataNeeds),
    edgeCases: cleanList(input.edgeCases),
    architecture: cleanText(input.architecture),
    frontendRequirements: cleanList(input.frontendRequirements),
    backendRequirements: cleanList(input.backendRequirements),
    securityRequirements: cleanList(input.securityRequirements),
    deploymentNotes: cleanList(input.deploymentNotes),
    testingRequirements: cleanList(input.testingRequirements),
    assumptions: cleanList(input.assumptions),
    openQuestions: cleanList(input.openQuestions)
  };
}

export function mergeBrief(base = emptyBrief, patch = {}) {
  const current = normalizeBrief(base);
  const incoming = normalizeBrief({ ...current, ...patch });

  return {
    ...current,
    ...incoming,
    workflows: cleanList([...current.workflows, ...cleanList(patch.workflows)]),
    functionalRequirements: cleanList([
      ...current.functionalRequirements,
      ...cleanList(patch.functionalRequirements)
    ]),
    constraints: cleanList([...current.constraints, ...cleanList(patch.constraints)]),
    limitations: cleanList([...current.limitations, ...cleanList(patch.limitations)]),
    nonGoals: cleanList([...current.nonGoals, ...cleanList(patch.nonGoals)]),
    dataNeeds: cleanList([...current.dataNeeds, ...cleanList(patch.dataNeeds)]),
    edgeCases: cleanList([...current.edgeCases, ...cleanList(patch.edgeCases)]),
    frontendRequirements: cleanList([
      ...current.frontendRequirements,
      ...cleanList(patch.frontendRequirements)
    ]),
    backendRequirements: cleanList([
      ...current.backendRequirements,
      ...cleanList(patch.backendRequirements)
    ]),
    securityRequirements: cleanList([
      ...current.securityRequirements,
      ...cleanList(patch.securityRequirements)
    ]),
    deploymentNotes: cleanList([...current.deploymentNotes, ...cleanList(patch.deploymentNotes)]),
    testingRequirements: cleanList([
      ...current.testingRequirements,
      ...cleanList(patch.testingRequirements)
    ]),
    assumptions: cleanList([...current.assumptions, ...cleanList(patch.assumptions)]),
    openQuestions: cleanList([...current.openQuestions, ...cleanList(patch.openQuestions)])
  };
}

export function analyzeBrief(briefInput) {
  const brief = normalizeBrief(briefInput);
  const shape = inferProjectShape(brief);
  const checks = [
    {
      label: "Project idea explains the purpose",
      ok: brief.idea.length >= 40,
      question: "What problem does this project solve, and why is it worth building?"
    },
    {
      label: "Target users are specific",
      ok: brief.users.length >= 20,
      question: "Who is the first real user, and what situation are they in?"
    },
    {
      label: "Success outcome is observable",
      ok: brief.success.length >= 30,
      question: "How will you know the project worked when it is finished?"
    },
    {
      label: "Core workflows are listed",
      ok: brief.workflows.length >= 2,
      question: "What are the two or three workflows that must feel smooth?"
    },
    {
      label: "Functional requirements are concrete",
      ok: brief.functionalRequirements.length >= 3 && brief.functionalRequirements.every((item) => requirementQuality(item).score >= 3),
      question: "What must the system let the user do, and what observable result proves each requirement works?"
    },
    {
      label: "Project shape is understood",
      ok: Boolean(brief.architecture) || shape.confidence === "high",
      question: "Is this a frontend app, backend API, CLI, automation, desktop app, extension, or some combination?"
    },
    {
      label: "Frontend scope is covered when relevant",
      ok: !shape.needsFrontend || brief.frontendRequirements.length >= 1,
      question: "What should the user see and interact with? If there is no frontend, say that explicitly."
    },
    {
      label: "Backend scope is covered when relevant",
      ok: !shape.needsBackend || brief.backendRequirements.length >= 1,
      question: "Does this need a backend, API routes, jobs, database, file processing, or third-party service calls?"
    },
    {
      label: "Security has been considered",
      ok: brief.securityRequirements.length >= 1 || !shape.needsSecurityDetail,
      question: "What security topics matter here: auth, sessions/JWT, roles, API keys, private data, rate limits, logging, or permissions?"
    },
    {
      label: "Constraints and limitations are explicit",
      ok: brief.constraints.length + brief.limitations.length >= 2,
      question: "What must Codex respect: tech stack, privacy, performance, hosting, or scope?"
    },
    {
      label: "Non-goals protect the MVP",
      ok: brief.nonGoals.length >= 1,
      question: "What should not be built in the first version?"
    },
    {
      label: "Edge cases are considered",
      ok: brief.edgeCases.length >= 2,
      question: "What can go wrong: empty input, huge input, offline state, permissions, failed API calls?"
    },
    {
      label: "Testing expectations are explicit",
      ok: brief.testingRequirements.length >= 1,
      question: "What should Codex verify before calling the implementation done?"
    }
  ];

  const passed = checks.filter((check) => check.ok);
  const missing = checks.filter((check) => !check.ok);

  return {
    score: Math.round((passed.length / checks.length) * 100),
    shape,
    passed,
    missing,
    nextQuestion: missing[0]?.question || "The idea is ready to turn into a full Codex implementation spec."
  };
}

export function inferProjectShape(briefInput) {
  const brief = normalizeBrief(briefInput);
  const haystack = [
    brief.projectType,
    brief.idea,
    brief.architecture,
    ...brief.constraints,
    ...brief.dataNeeds,
    ...brief.functionalRequirements
  ].join(" ").toLowerCase();

  const type = brief.projectType;
  const frontendTypes = ["Web app", "Browser extension", "Mobile app", "Desktop app"];
  const backendSignals = ["api", "backend", "server", "database", "auth", "login", "user account", "openai", "webhook", "job", "queue"];
  const securitySignals = ["auth", "login", "jwt", "session", "api key", "private", "permission", "role", "user", "account", "token"];

  const needsFrontend = frontendTypes.includes(type) && !haystack.includes("no frontend");
  const needsBackend = type === "API/service" || backendSignals.some((signal) => haystack.includes(signal));
  const needsSecurityDetail = needsBackend || securitySignals.some((signal) => haystack.includes(signal));
  const confidence = brief.idea && brief.projectType ? "high" : "low";

  return {
    needsFrontend,
    needsBackend,
    needsSecurityDetail,
    confidence
  };
}

function list(items, fallback = ["Not specified yet."]) {
  const source = items.length ? items : fallback;
  return source.map((item) => `- ${item}`).join("\n");
}

function numbered(items) {
  return items.map((item, index) => `${index + 1}. ${item}`).join("\n");
}

function inferredRequirements(brief) {
  const template = templateRequirements[brief.projectType] || templateRequirements["Web app"];
  const workflowRequirements = brief.workflows.map((workflow) => `Support the workflow: ${stripTerminalPunctuation(workflow)}.`);

  return [
    ...brief.functionalRequirements,
    ...template,
    ...workflowRequirements
  ];
}

const vagueTerms = /\b(easy|simple|intuitive|fast|modern|robust|seamless|user-friendly|high-quality|scalable)\b/i;
const actionTerms = /\b(allow|provide|support|prevent|validate|display|store|persist|export|import|create|update|delete|send|receive|run|return|handle|require|generate|notify|log|encrypt|restrict)\b/i;

function requirementQuality(text) {
  const normalized = cleanText(text);
  const actionable = actionTerms.test(normalized);
  const specific = normalized.length >= 24 && !vagueTerms.test(normalized);
  const atomic = !/\b(and|plus|as well as)\b/i.test(normalized) || normalized.length < 90;
  const verifiable = /\b(when|if|must|should|return|display|prevent|within|at least|no more than|error|status|file|response)\b/i.test(normalized);
  const score = [actionable, specific, atomic, verifiable].filter(Boolean).length;

  return {
    score,
    actionable,
    specific,
    atomic,
    verifiable,
    warning: score >= 3 ? "" : "Needs a clearer actor, observable behavior, or verification condition."
  };
}

function verificationForRequirement(text, projectType) {
  const lower = text.toLowerCase();
  if (/api|endpoint|response|request/.test(lower)) return "Automated API test covering success, validation, and failure responses.";
  if (/ui|screen|page|display|button|form|responsive/.test(lower)) return "End-to-end UI test plus a focused accessibility check.";
  if (/store|persist|database|save/.test(lower)) return "Integration test proving data survives the intended lifecycle.";
  if (/auth|login|permission|secret|token|key/.test(lower)) return "Security-focused test covering allowed and denied access.";
  if (projectType === "CLI tool") return "CLI integration test asserting output, exit code, and invalid-input behavior.";
  return "Automated behavior test with an observable success result and at least one failure case.";
}

function acceptanceCriterionForRequirement(text) {
  const behavior = stripTerminalPunctuation(text);
  return `Given the relevant preconditions are satisfied, when this capability is exercised, then the system must demonstrably: ${behavior}.`;
}

export function buildRequirementLedger(briefInput) {
  const brief = normalizeBrief(briefInput);
  const template = templateRequirements[brief.projectType] || templateRequirements["Web app"];
  const candidates = [
    ...brief.functionalRequirements.map((text) => ({ text, source: "user-confirmed", status: "confirmed" })),
    ...brief.workflows.map((workflow) => ({
      text: `Support the workflow: ${stripTerminalPunctuation(workflow)}.`,
      source: "workflow-derived",
      status: "inferred"
    })),
    ...template.map((text) => ({ text, source: "project-type-default", status: "proposed" }))
  ];

  const unique = [...new Map(candidates.map((item) => [cleanText(item.text).toLowerCase(), item])).values()];

  return unique.map((item, index) => {
    const id = `FR-${String(index + 1).padStart(3, "0")}`;
    return {
      id,
      ...item,
      quality: requirementQuality(item.text),
      acceptanceCriterion: acceptanceCriterionForRequirement(item.text),
      verification: verificationForRequirement(item.text, brief.projectType)
    };
  });
}

function buildRisks(brief, analysis, ledger) {
  const risks = [];
  if (analysis.missing.length) risks.push(`${analysis.missing.length} planning checks remain unresolved; an implementation agent would still need to make decisions.`);
  if (brief.assumptions.length) risks.push(`${brief.assumptions.length} assumption(s) require explicit review before implementation.`);
  if (ledger.some((item) => item.status === "proposed")) risks.push("Project-type defaults are proposals, not confirmed user requirements.");
  if (analysis.shape.needsSecurityDetail && !brief.securityRequirements.length) risks.push("The project shape implies security-sensitive behavior, but no security requirements are confirmed.");
  if (!brief.testingRequirements.length) risks.push("No project-specific verification expectations have been confirmed.");
  return risks.length ? risks : ["No major planning risks detected by the current rule set; human review is still required."];
}

function buildImplementationTasks(brief, ledger) {
  const tasks = ["Inspect the target repository and record stack, conventions, and constraints that affect this specification."];
  brief.workflows.forEach((workflow, index) => tasks.push(`Implement workflow ${index + 1}: ${stripTerminalPunctuation(workflow)}.`));
  if (!brief.workflows.length) tasks.push("Define and implement the smallest end-to-end primary workflow.");
  if (brief.frontendRequirements.length) tasks.push("Implement and verify the confirmed frontend requirements.");
  if (brief.backendRequirements.length) tasks.push("Implement and verify the confirmed backend responsibilities.");
  if (brief.securityRequirements.length) tasks.push("Apply and test the confirmed security requirements.");
  tasks.push(`Verify traceability for ${ledger.filter((item) => item.status === "confirmed").length} confirmed functional requirement(s).`);
  tasks.push("Run the project-specific verification plan and report unmet criteria or remaining assumptions.");
  return tasks;
}

function stripTerminalPunctuation(value) {
  return value.replace(/[.!?]+$/, "");
}

export function buildBundle(briefInput) {
  const brief = normalizeBrief(briefInput);
  const analysis = analyzeBrief(brief);
  const shape = inferProjectShape(brief);
  const requirementLedger = buildRequirementLedger(brief);
  const requirements = requirementLedger.map((item) => item.text);
  const assumptions = [
    ...brief.assumptions,
    "Codex should inspect the repository before editing and follow existing conventions.",
    "Ambiguity should be surfaced as a question rather than hidden inside implementation choices."
  ];
  const acceptanceCriteria = requirementLedger.map((item) => `${item.id}: ${item.acceptanceCriterion}`);
  const verification = [
    ...brief.testingRequirements,
    ...requirementLedger.map((item) => `${item.id}: ${item.verification}`)
  ];
  const risks = buildRisks(brief, analysis, requirementLedger);
  const codexTasks = buildImplementationTasks(brief, requirementLedger);
  const qualitySummary = {
    total: requirementLedger.length,
    confirmed: requirementLedger.filter((item) => item.status === "confirmed").length,
    proposed: requirementLedger.filter((item) => item.status === "proposed").length,
    inferred: requirementLedger.filter((item) => item.status === "inferred").length,
    needsRevision: requirementLedger.filter((item) => item.quality.score < 3).length
  };

  return {
    meta: {
      generatedAt: new Date().toISOString(),
      readinessScore: analysis.score,
      nextQuestion: analysis.nextQuestion
    },
    brief,
    analysis,
    projectShape: shape,
    functionalRequirements: requirements,
    requirementLedger,
    qualitySummary,
    assumptions,
    limitations: [...brief.limitations, ...brief.nonGoals],
    acceptanceCriteria,
    risks,
    verification,
    codexTasks
  };
}

export function renderSpec(bundle) {
  return [
    "# Project Specification",
    "",
    `Readiness: ${bundle.meta.readinessScore}%`,
    `Project type: ${bundle.brief.projectType}`,
    `Stage: ${bundle.brief.stage}`,
    "",
    "## Title",
    bundle.brief.title || "Untitled project",
    "",
    "## Idea",
    bundle.brief.idea || "Not specified yet.",
    "",
    "## Target Users",
    bundle.brief.users || "Not specified yet.",
    "",
    "## Success Outcome",
    bundle.brief.success || "Not specified yet.",
    "",
    "## Workflows",
    list(bundle.brief.workflows),
    "",
    "## Functional Requirements",
    list(bundle.requirementLedger.map((item) => `${item.id} [${item.status}; ${item.source}] ${item.text}`)),
    "",
    "## Constraints",
    list(bundle.brief.constraints),
    "",
    "## Limitations And Non-Goals",
    list(bundle.limitations),
    "",
    "## Data And Integrations",
    list(bundle.brief.dataNeeds),
    "",
    "## Architecture",
    bundle.brief.architecture || inferArchitectureSentence(bundle.projectShape),
    "",
    "## Frontend",
    list(bundle.brief.frontendRequirements, [bundle.projectShape.needsFrontend ? "Not specified yet." : "No frontend appears required unless the project scope changes."]),
    "",
    "## Backend",
    list(bundle.brief.backendRequirements, [bundle.projectShape.needsBackend ? "Not specified yet." : "No backend appears required unless storage, auth, AI, or external APIs are added."]),
    "",
    "## Security",
    list(bundle.brief.securityRequirements, [bundle.projectShape.needsSecurityDetail ? "Security requirements need clarification." : "No special security requirements identified yet."]),
    "",
    "## Edge Cases",
    list(bundle.brief.edgeCases),
    "",
    "## Deployment",
    list(bundle.brief.deploymentNotes),
    "",
    "## Testing",
    list(bundle.brief.testingRequirements),
    "",
    "## Assumptions",
    list(bundle.assumptions),
    "",
    "## Planning Risks",
    list(bundle.risks),
    "",
    "## Open Questions",
    list(bundle.brief.openQuestions.length ? bundle.brief.openQuestions : bundle.analysis.missing.map((item) => item.question)),
    "",
    "## Acceptance Criteria",
    list(bundle.acceptanceCriteria),
    "",
    "## Verification",
    list(bundle.verification)
  ].join("\n");
}

export function renderAudit(bundle) {
  const summary = bundle.qualitySummary;
  const rows = bundle.requirementLedger.map((item) =>
    `| ${item.id} | ${item.status} | ${item.source} | ${item.quality.score}/4 | ${item.verification} |`
  );
  const warnings = bundle.requirementLedger
    .filter((item) => item.quality.warning)
    .map((item) => `${item.id}: ${item.quality.warning} Requirement: ${item.text}`);

  return [
    "# Specification Audit",
    "",
    `Readiness: ${bundle.meta.readinessScore}%`,
    `Requirements: ${summary.total} total; ${summary.confirmed} confirmed; ${summary.inferred} inferred; ${summary.proposed} proposed; ${summary.needsRevision} need revision.`,
    "",
    "> Proposed defaults and inferred requirements must be reviewed before an implementation agent treats them as binding.",
    "",
    "## Traceability Matrix",
    "",
    "| ID | Status | Source | Quality | Verification |",
    "| --- | --- | --- | ---: | --- |",
    ...rows,
    "",
    "## Quality Warnings",
    list(warnings, ["No low-quality requirements detected by the current rule set."]),
    "",
    "## Planning Risks",
    list(bundle.risks),
    "",
    "## Unresolved Questions",
    list(bundle.brief.openQuestions.length ? bundle.brief.openQuestions : bundle.analysis.missing.map((item) => item.question))
  ].join("\n");
}

function inferArchitectureSentence(shape) {
  if (shape.needsFrontend && shape.needsBackend) return "Likely frontend plus backend.";
  if (shape.needsFrontend) return "Likely frontend-focused project.";
  if (shape.needsBackend) return "Likely backend/service-focused project.";
  return "Project shape is not fully classified yet.";
}

export function renderCodexPrompt(bundle) {
  return [
    "I want you to build from this refined project bundle in the current repository.",
    "",
    "Before editing files, inspect the repository, identify the existing stack and conventions, and restate any assumptions that materially affect implementation.",
    "Treat confirmed requirements as binding. Review inferred requirements and proposed defaults before implementing them.",
    "",
    renderSpec(bundle),
    "",
    "## Suggested Implementation Order",
    numbered(bundle.codexTasks),
    "",
    "Keep the work scoped to the requirements and non-goals above. Verify the result before summarizing."
  ].join("\n");
}

export function renderTasks(bundle) {
  return [
    "# Codex Task Plan",
    "",
    numbered(bundle.codexTasks),
    "",
    "## First Prompt",
    "Inspect this repository and map the generated project specification to the smallest safe implementation plan. Do not edit files until you have summarized the plan and called out any blocking questions."
  ].join("\n");
}

export function renderQuestions(bundle) {
  const questions = [
    ...bundle.brief.openQuestions,
    ...bundle.analysis.missing.map((item) => item.question)
  ];

  return [
    "# Refinement Questions",
    "",
    numbered(questions.length ? questions : ["No major open questions remain."])
  ].join("\n");
}
