export enum ProjectCategory {
  ASSIGNED = "assigned",
  UPCOMING = "upcoming",
}

export enum ProjectPriority {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  URGENT = "urgent",
}

export enum ProjectStatus {
  PLANNED = "planned",
  IN_PROGRESS = "in_progress",
  IN_REVIEW = "in_review",
  COMPLETED = "completed",
  ON_HOLD = "on_hold",
}

export enum ProjectMeetingStatus {
  SCHEDULED = "scheduled",
  COMPLETED = "completed",
  CANCELLED = "cancelled",
}

export enum ProjectProductionStage {
  CONCEPT_SCRIPT = "concept_script",
  SET_PREP = "set_prep",
  SHOOTING = "shooting",
  FOLEY_AUDIO = "foley_audio",
  EDITING = "editing",
  QA_PUBLISH = "qa_publish",
}

export enum ProjectResourceCategory {
  MATERIAL = "material",
  TOOL = "tool",
  AUDIO_VIDEO = "audio_video",
  PROP_SET = "prop_set",
}

export enum ProjectResourceStatus {
  NEEDED = "needed",
  ORDERED = "ordered",
  READY = "ready",
  DEPLETED = "depleted",
}

export type ProjectResourceItem = {
  name: string;
  category: ProjectResourceCategory;
  requiredQty: number;
  usedQty: number;
  unit: string;
  status: ProjectResourceStatus;
  notes?: string | null;
};

export type ProjectChecklistItem = {
  label: string;
  done: boolean;
};

export type ProjectPerson = {
  uid: string;
  employeeCode: string | null;
  name: string;
  email: string;
  designation: string | null;
  photoUrl: string | null;
};

export type ProjectNextMeeting = {
  id: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  locationOrLink: string | null;
};

export type ProjectRecord = {
  id: string;
  title: string;
  code: string | null;
  description: string | null;
  clientOrTeam: string | null;
  category: ProjectCategory;
  status: ProjectStatus;
  priority: ProjectPriority;
  productionStage: ProjectProductionStage;
  scaleRatio: string | null;
  videoFormat: string | null;
  setLocation: string | null;
  asmrSoundFocus: string | null;
  targetDurationMinutes: number | null;
  dryingCureHours: number | null;
  resources: ProjectResourceItem[];
  checklist: ProjectChecklistItem[];
  assignees: ProjectPerson[];
  lead: ProjectPerson | null;
  startDate: string | null;
  dueDate: string | null;
  expectedStartDate: string | null;
  progressPercent: number;
  notes: string | null;
  nextMeeting: ProjectNextMeeting | null;
  upcomingMeetingCount: number;
  createdBy: { uid: string; name: string } | null;
};

export type ProjectMeetingRecord = {
  id: string;
  projectId: string | null;
  projectTitle: string | null;
  projectCode: string | null;
  projectCategory: ProjectCategory | null;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  locationOrLink: string | null;
  agenda: string | null;
  participants: ProjectPerson[];
  status: ProjectMeetingStatus;
  createdBy: { uid: string; name: string } | null;
};

export type CreateProjectInput = {
  title: string;
  code?: string | null;
  description?: string | null;
  clientOrTeam?: string | null;
  category?: ProjectCategory;
  status?: ProjectStatus;
  priority?: ProjectPriority;
  productionStage?: ProjectProductionStage;
  scaleRatio?: string | null;
  videoFormat?: string | null;
  setLocation?: string | null;
  asmrSoundFocus?: string | null;
  targetDurationMinutes?: number | null;
  dryingCureHours?: number | null;
  resources?: ProjectResourceItem[];
  checklist?: ProjectChecklistItem[];
  assigneeUids?: string[];
  leadUid?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  expectedStartDate?: string | null;
  progressPercent?: number;
  notes?: string | null;
  initialMeeting?: {
    title?: string;
    scheduledAt: string;
    durationMinutes?: number;
    locationOrLink?: string | null;
    agenda?: string | null;
  } | null;
};

export type UpdateProjectInput = Partial<Omit<CreateProjectInput, "initialMeeting">>;

export type CreateProjectMeetingInput = {
  projectId?: string | null;
  title: string;
  scheduledAt: string;
  durationMinutes?: number;
  locationOrLink?: string | null;
  agenda?: string | null;
  participantUids?: string[];
  status?: ProjectMeetingStatus;
};

export type UpdateProjectMeetingInput = Partial<CreateProjectMeetingInput>;

function isProjectPerson(value: unknown): value is ProjectPerson {
  if (!value || typeof value !== "object") return false;
  return (
    "uid" in value && typeof value.uid === "string" &&
    "name" in value && typeof value.name === "string" &&
    "email" in value && typeof value.email === "string"
  );
}

export function isProjectRecord(value: unknown): value is ProjectRecord {
  if (!value || typeof value !== "object") return false;
  return (
    "id" in value && typeof value.id === "string" &&
    "title" in value && typeof value.title === "string" &&
    "category" in value && Object.values(ProjectCategory).includes(value.category as ProjectCategory) &&
    "status" in value && Object.values(ProjectStatus).includes(value.status as ProjectStatus) &&
    "priority" in value && Object.values(ProjectPriority).includes(value.priority as ProjectPriority) &&
    "assignees" in value && Array.isArray(value.assignees) && value.assignees.every(isProjectPerson) &&
    "progressPercent" in value && typeof value.progressPercent === "number"
  );
}

export function isProjectMeetingRecord(value: unknown): value is ProjectMeetingRecord {
  if (!value || typeof value !== "object") return false;
  return (
    "id" in value && typeof value.id === "string" &&
    "title" in value && typeof value.title === "string" &&
    "scheduledAt" in value && typeof value.scheduledAt === "string" &&
    "durationMinutes" in value && typeof value.durationMinutes === "number" &&
    "status" in value && Object.values(ProjectMeetingStatus).includes(value.status as ProjectMeetingStatus) &&
    "participants" in value && Array.isArray(value.participants) && value.participants.every(isProjectPerson)
  );
}
