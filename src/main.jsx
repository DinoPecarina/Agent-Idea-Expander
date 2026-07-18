import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Clipboard,
  Download,
  FileJson,
  FileText,
  Lock,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Unlock
} from "lucide-react";
import "./styles.css";

const emptyBrief = {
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

const initialMessages = [
  {
    role: "assistant",
    content:
      "Tell me what you want to build in rough terms. I’ll keep refining the idea with you until it is ready for a full Codex spec."
  }
];

const outputTabs = [
  { id: "spec", label: "Spec", icon: FileText },
  { id: "audit", label: "Audit", icon: ShieldCheck },
  { id: "prompt", label: "Codex", icon: Sparkles },
  { id: "tasks", label: "Tasks", icon: CheckCircle2 },
  { id: "questions", label: "Questions", icon: MessageSquareText },
  { id: "json", label: "JSON", icon: FileJson }
];

const fieldLabels = {
  title: "Title",
  projectType: "Project type",
  stage: "Stage",
  idea: "Idea",
  users: "Target users",
  success: "Success outcome",
  workflows: "Workflows",
  functionalRequirements: "Functional requirements",
  constraints: "Constraints",
  nonGoals: "Non-goals",
  dataNeeds: "Data and integrations",
  architecture: "Architecture / project shape",
  frontendRequirements: "Frontend requirements",
  backendRequirements: "Backend requirements",
  securityRequirements: "Security requirements",
  edgeCases: "Edge cases",
  deploymentNotes: "Deployment notes",
  testingRequirements: "Testing requirements"
};

const projectTypes = [
  "Web app",
  "API/service",
  "CLI tool",
  "Browser extension",
  "Automation script",
  "Library/package",
  "Mobile app",
  "Desktop app"
];

const projectProfiles = {
  "Web app": {
    priorities: ["User flows", "Responsive UI", "Accessibility", "State", "API boundary"],
    frontend: true,
    backend: false,
    security: false
  },
  "API/service": {
    priorities: ["Contracts", "Validation", "Auth & roles", "Versioning", "Idempotency", "Rate limits", "Observability"],
    frontend: false,
    backend: true,
    security: true
  },
  "CLI tool": {
    priorities: ["Commands", "Input/output", "Exit codes", "Errors", "Cross-platform"],
    frontend: false,
    backend: false,
    security: false
  },
  "Browser extension": {
    priorities: ["Permissions", "UI surface", "Browser storage", "Compatibility", "Privacy"],
    frontend: true,
    backend: false,
    security: true
  },
  "Automation script": {
    priorities: ["Dry run", "Idempotency", "Scheduling", "Logging", "Failure recovery"],
    frontend: false,
    backend: false,
    security: false
  },
  "Library/package": {
    priorities: ["Public API", "Types", "Compatibility", "Versioning", "Examples"],
    frontend: false,
    backend: false,
    security: false
  },
  "Mobile app": {
    priorities: ["Navigation", "Offline state", "Permissions", "Accessibility", "Release"],
    frontend: true,
    backend: false,
    security: false
  },
  "Desktop app": {
    priorities: ["Packaging", "Local files", "Offline state", "Updates", "Accessibility"],
    frontend: true,
    backend: false,
    security: false
  }
};

const FieldCollapseContext = React.createContext({
  collapsedFields: {},
  toggleCollapsedField: () => {}
});

function App() {
  const [brief, setBrief] = useStoredState("agent-idea-expander-brief", emptyBrief);
  const [messages, setMessages] = useStoredState("agent-idea-expander-messages", initialMessages);
  const [activeField, setActiveField] = useStoredState("agent-idea-expander-active-field", "");
  const [softLocks, setSoftLocks] = useStoredState("agent-idea-expander-soft-locks", {});
  const [collapsedFields, setCollapsedFields] = useStoredState("agent-idea-expander-collapsed-fields", {});
  const [bundle, setBundle] = useState(null);
  const [outputs, setOutputs] = useState({});
  const [draft, setDraft] = useState("");
  const [activeOutput, setActiveOutput] = useState("spec");
  const [suggestedQuestions, setSuggestedQuestions] = useState([]);
  const [expandedSuggestion, setExpandedSuggestion] = useState("");
  const [status, setStatus] = useState({ ok: false, aiConfigured: false, model: "" });
  const [isSending, setIsSending] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/health")
      .then((response) => response.json())
      .then(setStatus)
      .catch(() => setStatus({ ok: false, aiConfigured: false, model: "" }));
  }, []);

  useEffect(() => {
    refreshSpec(brief);
  }, []);

  const activeText = outputs[activeOutput] || "";
  const readiness = bundle?.meta?.readinessScore ?? 0;
  const nextQuestion = bundle?.meta?.nextQuestion || "Start by describing the project idea.";
  const missing = bundle?.analysis?.missing || [];
  const qualitySummary = bundle?.qualitySummary || { confirmed: 0, needsRevision: 0 };
  const projectShape = bundle?.projectShape || {};
  const projectProfile = projectProfiles[brief.projectType] || projectProfiles["Web app"];
  const showFrontendRequirements = projectProfile.frontend || (brief.frontendRequirements || []).length > 0;
  const showBackendRequirements = projectProfile.backend || projectShape.needsBackend || (brief.backendRequirements || []).length > 0;
  const showSecurityRequirements = projectProfile.security || projectShape.needsSecurityDetail || (brief.securityRequirements || []).length > 0;
  const activeFieldLabel = activeField ? fieldLabels[activeField] : "";

  async function refreshSpec(nextBrief) {
    const response = await fetch("/api/spec", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brief: nextBrief })
    });
    const data = await response.json();
    setBundle(data.bundle);
    setOutputs(data.outputs);
  }

  async function sendMessage(messageText = draft) {
    const message = messageText.trim();
    if (!message || isSending) return;

    const nextMessages = [...messages, { role: "user", content: message }];
    setMessages(nextMessages);
    setDraft("");
    setIsSending(true);
    setNotice("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brief,
          messages: nextMessages,
          message,
          focus: activeField
            ? {
                field: activeField,
                label: activeFieldLabel,
                value: brief[activeField],
                softLocked: Boolean(softLocks[activeField])
              }
            : null,
          softLocks
        })
      });

      if (!response.ok) throw new Error("Chat request failed.");

      const data = await response.json();
      setBrief(data.brief);
      setBundle(data.bundle);
      setOutputs(data.outputs);
      setSuggestedQuestions(data.suggestedQuestions || []);
      setExpandedSuggestion("");
      setMessages([...nextMessages, { role: "assistant", content: data.reply }]);
      setNotice(data.aiUsed ? "" : "Used local fallback.");
    } catch (error) {
      setMessages([
        ...nextMessages,
        {
          role: "assistant",
          content:
            "I could not reach the refinement service. Check that the backend is running, then try again."
        }
      ]);
      setNotice(error.message);
    } finally {
      setIsSending(false);
    }
  }

  function updateBriefField(field, value) {
    const nextBrief = { ...brief, [field]: value };
    setBrief(nextBrief);
    refreshSpec(nextBrief);
  }

  function updateBriefList(field, value) {
    updateBriefField(
      field,
      value
        .split("\n")
        .filter((item) => item.length > 0)
    );
  }

  function resetProject() {
    setBrief(emptyBrief);
    setMessages(initialMessages);
    setActiveField("");
    setSoftLocks({});
    setCollapsedFields({});
    setSuggestedQuestions([]);
    setExpandedSuggestion("");
    setDraft("");
    refreshSpec(emptyBrief);
  }

  async function copyActiveOutput() {
    await navigator.clipboard.writeText(activeText);
    setNotice("Copied current output.");
  }

  function downloadActiveOutput() {
    const isJson = activeOutput === "json";
    const blob = new Blob([activeText], { type: isJson ? "application/json" : "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `agent-idea-${activeOutput}.${isJson ? "json" : "md"}`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function engageField(field) {
    setActiveField(field);
    setCollapsedFields((current) => ({ ...current, [field]: false }));
    const value = brief[field];
    const currentValue = Array.isArray(value) ? value.join("\n") : value || "";
    setDraft(
      currentValue
        ? `Let's refine ${fieldLabels[field]}. Current notes:\n${currentValue}\n\n`
        : `Let's define ${fieldLabels[field]}.`
    );
  }

  function toggleSoftLock(field) {
    setSoftLocks((current) => ({ ...current, [field]: !current[field] }));
    if (!activeField) setActiveField(field);
  }

  function toggleCollapsedField(field) {
    setCollapsedFields((current) => ({ ...current, [field]: !current[field] }));
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <Sparkles size={23} />
          </div>
          <div>
            <p className="eyebrow">Conversation-first Codex planning</p>
            <h1>Agent Idea Expander</h1>
          </div>
        </div>
        <div className="status-pill" data-ready={status.aiConfigured}>
          <Bot size={17} />
          {status.aiConfigured ? `OpenAI: ${status.model}` : "Local fallback"}
        </div>
      </header>

      <section className="readiness-strip" aria-label="Brief readiness">
        <div className="score-card">
          <span>Readiness</span>
          <strong>{readiness}%</strong>
          <div className="meter" aria-hidden="true">
            <i style={{ width: `${readiness}%` }} />
          </div>
        </div>
        <div className="mini-card">
          <span>Confirmed reqs</span>
          <strong>{qualitySummary.confirmed}</strong>
        </div>
        <div className="mini-card">
          <span>Needs revision</span>
          <strong>{qualitySummary.needsRevision}</strong>
        </div>
        <div className="next-card">
          <span>Next question</span>
          <strong>{nextQuestion}</strong>
        </div>
      </section>

      <div className="workbench">
        <section className="chat-panel" aria-label="Idea refinement chat">
          <div className="panel-title">
            <h2>Refine The Idea</h2>
            <button className="icon-button" type="button" onClick={resetProject} title="Reset project">
              <RotateCcw size={17} />
            </button>
          </div>

          <div className="messages">
            {messages.map((message, index) => (
              <article className={`message ${message.role}`} key={`${message.role}-${index}`}>
                <span>{message.role === "assistant" ? "Assistant" : "You"}</span>
                <p>{message.content}</p>
              </article>
            ))}
          </div>

          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage();
            }}
          >
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={
                activeField
                  ? `Refining ${activeFieldLabel}. Answer, challenge, or add detail...`
                  : "Describe the project, answer a question, or change direction..."
              }
              rows={4}
            />
            <button className="primary-button" type="submit" disabled={isSending}>
              {isSending ? <Loader2 className="spin" size={18} /> : <Send size={18} />}
              Send
            </button>
          </form>

          <div className="suggestions" aria-label="Suggested questions">
            {(suggestedQuestions.length ? suggestedQuestions : [nextQuestion]).slice(0, 4).map((question, index) => {
              const explanationId = `suggestion-explanation-${index}`;
              const isExpanded = expandedSuggestion === question;
              return (
                <div className="suggestion-item" key={question}>
                  <div className="suggestion-row">
                    <button className="suggestion-text" type="button" onClick={() => setDraft(question)}>
                      {question}
                    </button>
                    <button
                      className="suggestion-help"
                      type="button"
                      title="Explain this suggestion"
                      aria-label={`Explain: ${question}`}
                      aria-expanded={isExpanded}
                      aria-controls={explanationId}
                      onClick={() => setExpandedSuggestion(isExpanded ? "" : question)}
                    >
                      <CircleHelp size={17} />
                    </button>
                  </div>
                  {isExpanded ? (
                    <div className="suggestion-explanation" id={explanationId} role="note">
                      {getSuggestionExplanation(question, brief.projectType)}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        <section className="brief-panel" aria-label="Live structured brief">
          <div className="panel-title">
            <h2>Live Brief</h2>
            {notice ? <span className="notice">{notice}</span> : null}
          </div>

          <div className="shape-strip" aria-label="Detected project shape">
            <ShapePill active={projectShape.needsFrontend} label="Frontend" />
            <ShapePill active={projectShape.needsBackend} label="Backend" />
            <ShapePill active={projectShape.needsSecurityDetail} label="Security" />
            <ShapePill active={projectShape.confidence === "high"} label="Classified" />
          </div>

          <div className="project-guidance" aria-label={`Planning priorities for ${brief.projectType}`}>
            <span>Priorities for {brief.projectType}</span>
            <div className="shape-strip">
              {projectProfile.priorities.map((priority) => <ShapePill active key={priority} label={priority} />)}
            </div>
          </div>

          {activeField ? (
            <div className="focus-banner">
              <Target size={16} />
              Refining <strong>{activeFieldLabel}</strong>
              {softLocks[activeField] ? <span>soft locked</span> : null}
            </div>
          ) : null}

          <FieldCollapseContext.Provider value={{ collapsedFields, toggleCollapsedField }}>
          <div className="brief-grid">
            <TextField field="title" label="Title" value={brief.title} active={activeField === "title"} locked={softLocks.title} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefField("title", value)} />
            <SelectField field="projectType" label="Project type" value={brief.projectType} options={projectTypes} active={activeField === "projectType"} locked={softLocks.projectType} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefField("projectType", value)} />
            <TextField field="stage" label="Stage" value={brief.stage} active={activeField === "stage"} locked={softLocks.stage} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefField("stage", value)} />
            <TextArea field="idea" label="Idea" value={brief.idea} active={activeField === "idea"} locked={softLocks.idea} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefField("idea", value)} />
            <TextArea field="users" label="Target users" value={brief.users} active={activeField === "users"} locked={softLocks.users} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefField("users", value)} />
            <TextArea field="success" label="Success outcome" value={brief.success} active={activeField === "success"} locked={softLocks.success} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefField("success", value)} />
            <ListField field="workflows" label="Workflows" value={brief.workflows} active={activeField === "workflows"} locked={softLocks.workflows} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefList("workflows", value)} />
            <ListField field="functionalRequirements" label="Functional requirements" value={brief.functionalRequirements} active={activeField === "functionalRequirements"} locked={softLocks.functionalRequirements} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefList("functionalRequirements", value)} />
            <ListField field="constraints" label="Constraints" value={brief.constraints} active={activeField === "constraints"} locked={softLocks.constraints} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefList("constraints", value)} />
            <ListField field="nonGoals" label="Non-goals" value={brief.nonGoals} active={activeField === "nonGoals"} locked={softLocks.nonGoals} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefList("nonGoals", value)} />
            <ListField field="dataNeeds" label="Data and integrations" value={brief.dataNeeds} active={activeField === "dataNeeds"} locked={softLocks.dataNeeds} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefList("dataNeeds", value)} />
            <TextArea field="architecture" label="Architecture / project shape" value={brief.architecture} active={activeField === "architecture"} locked={softLocks.architecture} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefField("architecture", value)} />
            {showFrontendRequirements ? <ListField field="frontendRequirements" label="Frontend requirements" value={brief.frontendRequirements} active={activeField === "frontendRequirements"} locked={softLocks.frontendRequirements} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefList("frontendRequirements", value)} /> : null}
            {showBackendRequirements ? <ListField field="backendRequirements" label="Backend requirements" value={brief.backendRequirements} active={activeField === "backendRequirements"} locked={softLocks.backendRequirements} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefList("backendRequirements", value)} /> : null}
            {showSecurityRequirements ? <ListField field="securityRequirements" label="Security requirements" value={brief.securityRequirements} active={activeField === "securityRequirements"} locked={softLocks.securityRequirements} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefList("securityRequirements", value)} /> : null}
            <ListField field="edgeCases" label="Edge cases" value={brief.edgeCases} active={activeField === "edgeCases"} locked={softLocks.edgeCases} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefList("edgeCases", value)} />
            <ListField field="deploymentNotes" label="Deployment notes" value={brief.deploymentNotes} active={activeField === "deploymentNotes"} locked={softLocks.deploymentNotes} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefList("deploymentNotes", value)} />
            <ListField field="testingRequirements" label="Testing requirements" value={brief.testingRequirements} active={activeField === "testingRequirements"} locked={softLocks.testingRequirements} onEngage={engageField} onLock={toggleSoftLock} onChange={(value) => updateBriefList("testingRequirements", value)} />
          </div>
          </FieldCollapseContext.Provider>
        </section>

        <section className="output-panel" aria-label="Generated outputs">
          <div className="tabs" role="tablist">
            {outputTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  className={activeOutput === tab.id ? "tab active" : "tab"}
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveOutput(tab.id)}
                >
                  <Icon size={16} />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="output-actions">
            <button className="ghost-button" type="button" onClick={copyActiveOutput}>
              <Clipboard size={16} />
              Copy
            </button>
            <button className="ghost-button" type="button" onClick={downloadActiveOutput}>
              <Download size={16} />
              Download
            </button>
          </div>

          <pre className="output-box">{activeText}</pre>
        </section>
      </div>

      <footer className="app-footer">
        <span className="version-badge">v0.4.2 · Early development</span>
        <div className="footer-notes">
          <p>Currently developed and tested with GPT-5.2. Additional model options are planned for later releases.</p>
          <p>AI-generated suggestions and specifications can be incomplete or incorrect. Review all outputs before implementation.</p>
        </div>
      </footer>
    </main>
  );
}

function ShapePill({ active, label }) {
  return <span className={active ? "shape-pill active" : "shape-pill"}>{label}</span>;
}

function FieldHeader({ field, label, active, locked, collapsed, onEngage, onLock, onCollapse }) {
  return (
    <div className="field-header">
      <span>{label}</span>
      <div className="field-actions">
        <button className={active ? "mini-action active" : "mini-action"} type="button" onClick={() => onEngage(field)} title={`Refine ${label}`}>
          <Target size={14} />
        </button>
        <button className={locked ? "mini-action active" : "mini-action"} type="button" onClick={() => onLock(field)} title={locked ? "Soft locked" : "Soft lock"}>
          {locked ? <Lock size={14} /> : <Unlock size={14} />}
        </button>
        <button className="mini-action" type="button" onClick={onCollapse} title={collapsed ? `Expand ${label}` : `Collapse ${label}`} aria-expanded={!collapsed}>
          {collapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
        </button>
      </div>
    </div>
  );
}

function TextField({ field, label, value, active, locked, onEngage, onLock, onChange }) {
  const { collapsed, toggle } = useCollapsedField(field);
  return (
    <div className={`${active ? "field engaged" : "field"}${collapsed ? " collapsed" : ""}`}>
      <FieldHeader field={field} label={label} active={active} locked={locked} collapsed={collapsed} onEngage={onEngage} onLock={onLock} onCollapse={toggle} />
      {collapsed ? <CollapsedSummary value={value} /> : <input aria-label={label} value={value || ""} onChange={(event) => onChange(event.target.value)} />}
    </div>
  );
}

function SelectField({ field, label, value, options, active, locked, onEngage, onLock, onChange }) {
  const { collapsed, toggle } = useCollapsedField(field);
  return (
    <div className={`${active ? "field engaged" : "field"}${collapsed ? " collapsed" : ""}`}>
      <FieldHeader field={field} label={label} active={active} locked={locked} collapsed={collapsed} onEngage={onEngage} onLock={onLock} onCollapse={toggle} />
      {collapsed ? <CollapsedSummary value={value} /> : <select aria-label={label} value={value || options[0]} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>}
    </div>
  );
}

function TextArea({ field, label, value, active, locked, onEngage, onLock, onChange }) {
  const { collapsed, toggle } = useCollapsedField(field);
  return (
    <div className={`${active ? "field full engaged" : "field full"}${collapsed ? " collapsed" : ""}`}>
      <FieldHeader field={field} label={label} active={active} locked={locked} collapsed={collapsed} onEngage={onEngage} onLock={onLock} onCollapse={toggle} />
      {collapsed ? <CollapsedSummary value={value} /> : <textarea aria-label={label} value={value || ""} onChange={(event) => onChange(event.target.value)} rows={3} />}
    </div>
  );
}

function ListField({ field, label, value, active, locked, onEngage, onLock, onChange }) {
  const { collapsed, toggle } = useCollapsedField(field);
  const externalText = useMemo(() => (Array.isArray(value) ? value.join("\n") : ""), [value]);
  const [text, setText] = useState(externalText);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) setText(externalText);
  }, [externalText, isFocused]);

  return (
    <div className={`${active ? "field full engaged" : "field full"}${collapsed ? " collapsed" : ""}`}>
      <FieldHeader field={field} label={label} active={active} locked={locked} collapsed={collapsed} onEngage={onEngage} onLock={onLock} onCollapse={toggle} />
      {collapsed ? <CollapsedSummary value={value} /> : <textarea
        aria-label={label}
        value={text}
        onFocus={() => setIsFocused(true)}
        onBlur={() => {
          setIsFocused(false);
          setText(externalText);
        }}
        onChange={(event) => {
          setText(event.target.value);
          onChange(event.target.value);
        }}
        rows={4}
      />}
    </div>
  );
}

function useCollapsedField(field) {
  const { collapsedFields, toggleCollapsedField } = React.useContext(FieldCollapseContext);
  return {
    collapsed: Boolean(collapsedFields[field]),
    toggle: () => toggleCollapsedField(field)
  };
}

function CollapsedSummary({ value }) {
  const summary = Array.isArray(value)
    ? value.length ? `${value.length} ${value.length === 1 ? "item" : "items"} saved` : "Empty — plan later"
    : String(value || "").trim() || "Empty — plan later";
  return <span className="collapsed-summary" title={summary}>{summary}</span>;
}

function getSuggestionExplanation(question, projectType) {
  const lower = question.toLowerCase();
  if (/endpoint|request|response|route/.test(lower)) return "Defining the concrete API surface prevents the implementation agent from inventing routes, payloads, or responsibilities that were never approved.";
  if (/auth|login|api key|oauth|session/.test(lower)) return "Authentication determines identity, credential storage, session behavior, and several backend and security decisions.";
  if (/role|permission|admin|authorization/.test(lower)) return "Authorization rules identify who may perform sensitive actions and allow access-control tests to be written before implementation.";
  if (/version|breaking change/.test(lower)) return "A versioning policy defines how clients remain compatible when contracts change and whether breaking changes require a new API version.";
  if (/problem|worth building|why/.test(lower)) return "A clear problem statement keeps the specification centered on an actual outcome instead of accumulating unrelated features.";
  if (/user|audience|customer/.test(lower)) return "Knowing the first real user clarifies permissions, terminology, workflows, and the level of technical complexity the interface should expose.";
  if (/success|worked|outcome/.test(lower)) return "An observable success outcome gives the implementation agent and reviewer a concrete definition of done.";
  if (/workflow|flow|journey/.test(lower)) return "Workflows connect individual features into end-to-end behavior and reveal missing states, transitions, and failure paths.";
  if (/frontend|screen|interface|ui/.test(lower)) return "Interface expectations reduce visual and interaction guesswork, including responsive behavior, accessibility, loading, and error states.";
  if (/backend|database|job|queue|service/.test(lower)) return "Backend responsibilities determine system boundaries, persistence, processing, and which behavior needs integration testing.";
  if (/security|private data|secret|token/.test(lower)) return "Security decisions affect data handling, access control, secret storage, logging, and abuse prevention.";
  if (/constraint|privacy|performance|hosting|stack/.test(lower)) return "Constraints stop the implementation agent from choosing an otherwise reasonable approach that conflicts with your environment or expectations.";
  if (/non-goal|not be built|out of scope/.test(lower)) return "Explicit non-goals protect the MVP from scope expansion and tell the implementation agent what it must deliberately leave out.";
  if (/edge|wrong|fail|empty|offline|invalid/.test(lower)) return "Failure and boundary cases turn happy-path requirements into resilient, testable behavior.";
  if (/test|verify|done/.test(lower)) return "Verification requirements define the evidence needed before the project can honestly be considered complete.";
  return `This question addresses a planning decision that is commonly ambiguous in a ${projectType}. Answering it reduces assumptions and improves the generated specification.`;
}

function useStoredState(key, fallback) {
  const [state, setState] = useState(() => {
    try {
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) : fallback;
    } catch {
      return fallback;
    }
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(state));
  }, [key, state]);

  return [state, setState];
}

createRoot(document.getElementById("root")).render(<App />);
