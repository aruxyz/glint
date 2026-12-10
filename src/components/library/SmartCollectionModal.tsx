import { useEffect, useMemo, useState } from "react";
import { Plus, Sparkles, Trash2, X } from "lucide-react";
import type {
  ClipSummary,
  CollectionSummary,
  SmartRuleCondition,
  SmartRuleField,
  SmartRuleOperator,
  SmartRules,
} from "../../lib/types";

interface SmartCollectionModalProps {
  open: boolean;
  target?: CollectionSummary | null;
  clips: ClipSummary[];
  busy?: boolean;
  onClose: () => void;
  onSave: (name: string, rules: SmartRules) => Promise<void>;
}

const FIELD_OPTIONS: ReadonlyArray<{ value: SmartRuleField; label: string }> = [
  { value: "game", label: "Game" },
  { value: "tag", label: "Tag" },
  { value: "title", label: "Title" },
  { value: "favorite", label: "Favorite" },
  { value: "duration_sec", label: "Duration (sec)" },
  { value: "created_days_ago", label: "Date (days ago)" },
];

function getOperatorsForField(
  field: SmartRuleField
): ReadonlyArray<{ value: SmartRuleOperator; label: string }> {
  switch (field) {
    case "game":
      return [
        { value: "equals", label: "equals" },
        { value: "not_equals", label: "does not equal" },
        { value: "contains", label: "contains" },
      ];
    case "tag":
      return [
        { value: "includes", label: "includes" },
        { value: "not_equals", label: "excludes" },
      ];
    case "title":
      return [
        { value: "contains", label: "contains" },
        { value: "equals", label: "equals" },
        { value: "not_equals", label: "does not equal" },
      ];
    case "favorite":
      return [{ value: "equals", label: "is" }];
    case "duration_sec":
    case "created_days_ago":
      return [
        { value: "lt", label: "less than" },
        { value: "lte", label: "at most" },
        { value: "gt", label: "greater than" },
        { value: "gte", label: "at least" },
      ];
  }
}

function getDefaultCondition(field: SmartRuleField = "game"): SmartRuleCondition {
  switch (field) {
    case "favorite":
      return { field, op: "equals", value: true };
    case "duration_sec":
      return { field, op: "lt", value: 30 };
    case "created_days_ago":
      return { field, op: "lte", value: 7 };
    case "tag":
      return { field, op: "includes", value: "" };
    case "title":
      return { field, op: "contains", value: "" };
    default:
      return { field: "game", op: "equals", value: "" };
  }
}

function parseRules(raw: unknown): SmartRules {
  if (raw && typeof raw === "object") {
    const obj = raw as Partial<SmartRules>;
    if (
      (obj.match_mode === "all" || obj.match_mode === "any") &&
      Array.isArray(obj.conditions) &&
      obj.conditions.length > 0
    ) {
      return {
        match_mode: obj.match_mode,
        conditions: obj.conditions.map((c) => ({ ...c })),
      };
    }
  }
  return {
    match_mode: "all",
    conditions: [getDefaultCondition("game")],
  };
}

function evaluateCondition(clip: ClipSummary, cond: SmartRuleCondition): boolean {
  const valStr = String(cond.value ?? "").trim().toLowerCase();
  switch (cond.field) {
    case "game": {
      const game = (clip.gameName || "").toLowerCase();
      if (!valStr) return true;
      if (cond.op === "equals") return game === valStr;
      if (cond.op === "not_equals") return game !== valStr;
      return game.includes(valStr);
    }
    case "tag": {
      if (!valStr) return true;
      const hasTag = clip.tags.some((t) => t.toLowerCase() === valStr);
      return cond.op === "not_equals" ? !hasTag : hasTag;
    }
    case "title": {
      const title = (clip.title || clip.fileName || "").toLowerCase();
      if (!valStr) return true;
      if (cond.op === "equals") return title === valStr;
      if (cond.op === "not_equals") return title !== valStr;
      return title.includes(valStr);
    }
    case "favorite": {
      const expected = Boolean(cond.value === true || cond.value === "true");
      return clip.isFavorite === expected;
    }
    case "duration_sec": {
      const num = Number(cond.value);
      if (!Number.isFinite(num)) return true;
      if (cond.op === "lt") return clip.durationSec < num;
      if (cond.op === "lte") return clip.durationSec <= num;
      if (cond.op === "gt") return clip.durationSec > num;
      if (cond.op === "gte") return clip.durationSec >= num;
      return clip.durationSec === num;
    }
    case "created_days_ago": {
      const days = Number(cond.value);
      if (!Number.isFinite(days)) return true;
      const recordedMs = Date.parse(clip.recordedAt);
      if (!Number.isFinite(recordedMs)) return false;
      const ageDays = (Date.now() - recordedMs) / (1000 * 60 * 60 * 24);
      if (cond.op === "lt") return ageDays < days;
      if (cond.op === "lte") return ageDays <= days;
      if (cond.op === "gt") return ageDays > days;
      if (cond.op === "gte") return ageDays >= days;
      return Math.floor(ageDays) === Math.floor(days);
    }
  }
}

export function SmartCollectionModal({
  open,
  target = null,
  clips,
  busy = false,
  onClose,
  onSave,
}: SmartCollectionModalProps) {
  const [name, setName] = useState("");
  const [matchMode, setMatchMode] = useState<"all" | "any">("all");
  const [conditions, setConditions] = useState<SmartRuleCondition[]>([
    getDefaultCondition("game"),
  ]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(target?.name ?? "");
    const parsed = parseRules(target?.smartRules);
    setMatchMode(parsed.match_mode);
    setConditions(parsed.conditions);
    setError(null);
  }, [open, target]);

  const matchingCount = useMemo(() => {
    if (conditions.length === 0) return clips.length;
    return clips.filter((clip) => {
      if (matchMode === "all") {
        return conditions.every((c) => evaluateCondition(clip, c));
      }
      return conditions.some((c) => evaluateCondition(clip, c));
    }).length;
  }, [clips, conditions, matchMode]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Collection name is required.");
      return;
    }
    if (conditions.length === 0) {
      setError("Add at least one rule.");
      return;
    }
    setError(null);
    await onSave(trimmed, { match_mode: matchMode, conditions });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={target ? "Edit Smart Collection" : "New Smart Collection"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-[560px] flex-col overflow-hidden rounded-[14px] border border-[var(--border-glass-outer)] bg-[var(--surface-glass-drawer)] shadow-[var(--shadow-glass-float)]"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
              {target ? "Edit Smart Collection" : "New Smart Collection"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close smart collection modal"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-[var(--text-secondary)] hover:bg-slate-900/[0.06]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4">
          <div>
            <label
              htmlFor="smart-collection-name"
              className="mb-1 block text-[12px] font-semibold text-[var(--text-primary)]"
            >
              Collection Name
            </label>
            <input
              id="smart-collection-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Short Valorant Highlights"
              maxLength={60}
              className="glint-input h-9 w-full rounded-[8px] px-3 text-[12px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[var(--text-primary)]">
              Rules
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-[8px] border border-[var(--border-hairline)] bg-white/70 p-0.5">
              {(
                [
                  { id: "all", label: "Match ALL rules" },
                  { id: "any", label: "Match ANY rules" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMatchMode(opt.id)}
                  className={`rounded-[6px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    matchMode === opt.id
                      ? "bg-[var(--accent-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[220px] space-y-2 overflow-y-auto pr-1">
            {conditions.map((cond, idx) => {
              const operators = getOperatorsForField(cond.field);
              return (
                <div
                  key={idx}
                  className="flex flex-wrap items-center gap-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-white/70 p-2"
                >
                  <select
                    aria-label={`Rule ${idx + 1} field`}
                    value={cond.field}
                    onChange={(e) => {
                      const nextField = e.target.value as SmartRuleField;
                      setConditions((prev) =>
                        prev.map((c, i) => (i === idx ? getDefaultCondition(nextField) : c))
                      );
                    }}
                    className="glint-input h-8 rounded-[6px] px-2 text-[11px] font-medium text-[var(--text-primary)]"
                  >
                    {FIELD_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`Rule ${idx + 1} operator`}
                    value={cond.op}
                    onChange={(e) => {
                      const nextOp = e.target.value as SmartRuleOperator;
                      setConditions((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, op: nextOp } : c))
                      );
                    }}
                    className="glint-input h-8 rounded-[6px] px-2 text-[11px] text-[var(--text-primary)]"
                  >
                    {operators.map((op) => (
                      <option key={op.value} value={op.value}>
                        {op.label}
                      </option>
                    ))}
                  </select>

                  {cond.field === "favorite" ? (
                    <select
                      aria-label={`Rule ${idx + 1} value`}
                      value={cond.value ? "true" : "false"}
                      onChange={(e) =>
                        setConditions((prev) =>
                          prev.map((c, i) =>
                            i === idx ? { ...c, value: e.target.value === "true" } : c
                          )
                        )
                      }
                      className="glint-input h-8 flex-1 rounded-[6px] px-2 text-[11px] text-[var(--text-primary)]"
                    >
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  ) : (
                    <input
                      aria-label={`Rule ${idx + 1} value`}
                      type={
                        cond.field === "duration_sec" || cond.field === "created_days_ago"
                          ? "number"
                          : "text"
                      }
                      min={
                        cond.field === "duration_sec" || cond.field === "created_days_ago"
                          ? 0
                          : undefined
                      }
                      value={String(cond.value ?? "")}
                      placeholder={
                        cond.field === "game"
                          ? "Valorant"
                          : cond.field === "tag"
                            ? "clutch"
                            : cond.field === "title"
                              ? "ace"
                              : "30"
                      }
                      onChange={(e) => {
                        const raw = e.target.value;
                        const parsedVal =
                          cond.field === "duration_sec" || cond.field === "created_days_ago"
                            ? raw === ""
                              ? 0
                              : Number(raw)
                            : raw;
                        setConditions((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, value: parsedVal } : c))
                        );
                      }}
                      className="glint-input h-8 min-w-[120px] flex-1 rounded-[6px] px-2.5 text-[11px] text-[var(--text-primary)]"
                    />
                  )}

                  <button
                    type="button"
                    aria-label={`Remove rule ${idx + 1}`}
                    disabled={conditions.length <= 1}
                    onClick={() =>
                      setConditions((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              setConditions((prev) => [...prev, getDefaultCondition("title")])
            }
            className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--surface-control)] px-2.5 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)]"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            Add Rule
          </button>

          {error && <p className="text-[11px] font-medium text-rose-600">{error}</p>}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border-hairline)] px-4 py-3">
          <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
            {matchingCount} matching {matchingCount === 1 ? "clip" : "clips"}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary h-8 px-3 text-[12px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="btn-primary h-8 px-4 text-[12px]"
            >
              {busy ? "Saving..." : "Save Collection"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
