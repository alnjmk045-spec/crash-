/**
 * ORACLE AI — shared types.
 *
 * Kept free of any Prisma or server import on purpose: the admin UI imports
 * these types in client components, and a client bundle must never pull the
 * database client in with them.
 */

export type OracleAudience = 'MEMBER' | 'STAFF' | 'SUPERVISOR' | 'MANAGEMENT';

export const ORACLE_AUDIENCES: OracleAudience[] = ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'];

export const AUDIENCE_LABEL: Record<OracleAudience, { ar: string; en: string }> = {
  MEMBER: { ar: 'عضو', en: 'Member' },
  STAFF: { ar: 'موظف', en: 'Staff' },
  SUPERVISOR: { ar: 'مشرف', en: 'Supervisor' },
  MANAGEMENT: { ar: 'إدارة عليا', en: 'Management' }
};

/** One fact the assistant is allowed to state, with where it came from. */
export type OracleFact = {
  label: string;
  value: string;
  /** Human-readable provenance, e.g. "جدول User — أعضاء حقيقيون فقط". */
  source: string;
};

/** A real page of the platform the assistant may point at. */
export type OracleSection = {
  key: string;
  ar: string;
  en: string;
  href: string;
  blurb: string;
  audience: OracleAudience;
};

export type OracleKnowledgeHit = {
  id: string;
  title: string;
  body: string;
  source: string;
  score: number;
  tags: string[];
};

export type OracleViewerBrief = {
  id: string;
  username: string;
  displayName: string;
  role: string;
  isRoot: boolean;
  department: string | null;
  permissions: string[];
};

/** Everything the model is handed as ground truth for one question. */
export type OracleContext = {
  audience: OracleAudience;
  generatedAt: string;
  viewer: OracleViewerBrief | null;
  facts: OracleFact[];
  sections: OracleSection[];
  /** Limits the answer must respect, shown to the user as well as the model. */
  notes: string[];
};

export type OracleSuggestedAction = {
  kind: 'handoff' | 'proposal' | 'task' | 'none';
  label: string;
  detail: string;
};

export type OracleAnswer = {
  answer: string;
  /** True only when a live model produced this answer. */
  live: boolean;
  provider: string;
  model: string;
  latencyMs: number;
  /** True when the deterministic fallback answered instead of a model. */
  fallback: boolean;
  citations: OracleKnowledgeHit[];
  factsUsed: string[];
  /** Always empty: the assistant is not allowed to perform actions. */
  actionsPerformed: string[];
  conversationId: string | null;
  messageId: string | null;
  /** Actions the assistant recommends, which a human must approve. */
  suggestedActions: OracleSuggestedAction[];
};

/** A single turn as the UI and the summariser see it. */
export type OracleTurn = {
  id?: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  content: string;
  createdAt?: string;
  model?: string | null;
  fallback?: boolean;
};

export type OracleCapability = {
  key: string;
  ar: string;
  en: string;
  /** Where the work happens: which page or endpoint. */
  where: string;
  audience: OracleAudience[];
  /** False when the capability needs a human decision before it changes data. */
  performsAction: boolean;
};
