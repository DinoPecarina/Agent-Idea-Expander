import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeBrief,
  buildBundle,
  inferProjectShape,
  renderAudit,
  renderSpec
} from "../server/specEngine.js";

function exampleBrief(overrides = {}) {
  return {
    title: "Release Notes CLI",
    idea: "Create a command-line tool that turns a Git comparison into structured release notes for maintainers.",
    projectType: "CLI tool",
    stage: "MVP",
    users: "Open-source maintainers preparing a tagged release from a local repository.",
    success: "A maintainer can generate an editable Markdown changelog in under one minute.",
    workflows: ["Select two Git references", "Generate and review categorized release notes"],
    functionalRequirements: ["Return a non-zero exit code and an actionable message when either Git reference is invalid."],
    constraints: ["Run locally", "Do not send repository contents to third parties"],
    nonGoals: ["Publishing releases to hosting providers"],
    edgeCases: ["Empty comparison", "Invalid Git reference"],
    architecture: "A local Node.js CLI with no backend service.",
    testingRequirements: ["Cover valid, empty, and invalid comparisons with CLI integration tests."],
    ...overrides
  };
}

test("builds a traceable ledger with explicit provenance", () => {
  const bundle = buildBundle(exampleBrief());
  const ids = bundle.requirementLedger.map((item) => item.id);

  assert.equal(new Set(ids).size, ids.length);
  assert.equal(bundle.requirementLedger[0].source, "user-confirmed");
  assert.equal(bundle.requirementLedger[0].status, "confirmed");
  assert.ok(bundle.requirementLedger.some((item) => item.status === "inferred"));
  assert.ok(bundle.requirementLedger.some((item) => item.status === "proposed"));
  assert.equal(bundle.acceptanceCriteria.length, bundle.requirementLedger.length);
});

test("does not leak this app's implementation details into unrelated specs", () => {
  const spec = renderSpec(buildBundle(exampleBrief()));

  assert.doesNotMatch(spec, /OpenAI-backed route/i);
  assert.doesNotMatch(spec, /refined an idea through chat/i);
  assert.doesNotMatch(spec, /generated bundle/i);
});

test("flags vague requirements instead of rewarding field completion", () => {
  const brief = exampleBrief({
    functionalRequirements: ["Make it fast and intuitive.", "Provide a modern experience.", "Ensure everything is robust."]
  });
  const bundle = buildBundle(brief);
  const analysis = analyzeBrief(brief);

  assert.ok(bundle.qualitySummary.needsRevision >= 3);
  assert.ok(analysis.missing.some((item) => item.label === "Functional requirements are concrete"));
});

test("renders an audit with traceability and risk disclosure", () => {
  const audit = renderAudit(buildBundle(exampleBrief()));

  assert.match(audit, /Specification Audit/);
  assert.match(audit, /Traceability Matrix/);
  assert.match(audit, /FR-001/);
  assert.match(audit, /proposals, not confirmed user requirements/i);
});

test("API projects prioritize backend and security without requiring a frontend", () => {
  const brief = exampleBrief({
    projectType: "API/service",
    architecture: "A versioned HTTP API backed by a relational database.",
    frontendRequirements: [],
    backendRequirements: ["Expose a versioned endpoint for generating release notes."],
    securityRequirements: ["Require scoped service tokens for write operations."]
  });
  const shape = inferProjectShape(brief);
  const bundle = buildBundle(brief);

  assert.equal(shape.needsFrontend, false);
  assert.equal(shape.needsBackend, true);
  assert.equal(shape.needsSecurityDetail, true);
  assert.ok(bundle.requirementLedger.some((item) => /versioned request and response contracts/i.test(item.text)));
});
