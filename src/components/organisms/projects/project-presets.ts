import {
  ProjectMeetingStatus,
  ProjectPriority,
  ProjectProductionStage,
  ProjectResourceCategory,
  ProjectResourceStatus,
  ProjectStatus,
  type ProjectChecklistItem,
  type ProjectResourceItem,
} from "@/lib/types/projects";

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  [ProjectStatus.PLANNED]: "Planned",
  [ProjectStatus.IN_PROGRESS]: "In progress",
  [ProjectStatus.IN_REVIEW]: "In review",
  [ProjectStatus.COMPLETED]: "Completed",
  [ProjectStatus.ON_HOLD]: "On hold",
};

export const STATUS_STYLES: Record<ProjectStatus, string> = {
  [ProjectStatus.PLANNED]: "bg-slate-100 text-slate-700",
  [ProjectStatus.IN_PROGRESS]: "bg-emerald-100 text-emerald-800",
  [ProjectStatus.IN_REVIEW]: "bg-sky-100 text-sky-800",
  [ProjectStatus.COMPLETED]: "bg-teal-100 text-teal-900",
  [ProjectStatus.ON_HOLD]: "bg-amber-100 text-amber-800",
};

export const PRIORITY_LABELS: Record<ProjectPriority, string> = {
  [ProjectPriority.LOW]: "Low",
  [ProjectPriority.MEDIUM]: "Medium",
  [ProjectPriority.HIGH]: "High",
  [ProjectPriority.URGENT]: "Urgent",
};

export const PRIORITY_STYLES: Record<ProjectPriority, string> = {
  [ProjectPriority.LOW]: "bg-slate-100 text-slate-600",
  [ProjectPriority.MEDIUM]: "bg-blue-50 text-blue-700",
  [ProjectPriority.HIGH]: "bg-amber-100 text-amber-800",
  [ProjectPriority.URGENT]: "bg-rose-100 text-rose-800",
};

export const STAGE_LABELS: Record<ProjectProductionStage, string> = {
  [ProjectProductionStage.CONCEPT_SCRIPT]: "Concept & Script",
  [ProjectProductionStage.SET_PREP]: "Set & Material Prep",
  [ProjectProductionStage.SHOOTING]: "ASMR Filming",
  [ProjectProductionStage.FOLEY_AUDIO]: "Audio & Foley",
  [ProjectProductionStage.EDITING]: "Editing & Grade",
  [ProjectProductionStage.QA_PUBLISH]: "QA & Publish",
};

export const STAGE_ORDER: ProjectProductionStage[] = [
  ProjectProductionStage.CONCEPT_SCRIPT,
  ProjectProductionStage.SET_PREP,
  ProjectProductionStage.SHOOTING,
  ProjectProductionStage.FOLEY_AUDIO,
  ProjectProductionStage.EDITING,
  ProjectProductionStage.QA_PUBLISH,
];

export const RESOURCE_CATEGORY_LABELS: Record<ProjectResourceCategory, string> = {
  [ProjectResourceCategory.MATERIAL]: "Material",
  [ProjectResourceCategory.TOOL]: "Tool",
  [ProjectResourceCategory.AUDIO_VIDEO]: "Audio / Video",
  [ProjectResourceCategory.PROP_SET]: "Prop & Set",
};

export const RESOURCE_STATUS_LABELS: Record<ProjectResourceStatus, string> = {
  [ProjectResourceStatus.NEEDED]: "Needed",
  [ProjectResourceStatus.ORDERED]: "Ordered",
  [ProjectResourceStatus.READY]: "Ready",
  [ProjectResourceStatus.DEPLETED]: "Depleted",
};

export const RESOURCE_STATUS_STYLES: Record<ProjectResourceStatus, string> = {
  [ProjectResourceStatus.NEEDED]: "bg-amber-100 text-amber-800",
  [ProjectResourceStatus.ORDERED]: "bg-sky-100 text-sky-800",
  [ProjectResourceStatus.READY]: "bg-emerald-100 text-emerald-800",
  [ProjectResourceStatus.DEPLETED]: "bg-rose-100 text-rose-700",
};

export const MEETING_STATUS_STYLES: Record<ProjectMeetingStatus, string> = {
  [ProjectMeetingStatus.SCHEDULED]: "bg-emerald-100 text-emerald-800",
  [ProjectMeetingStatus.COMPLETED]: "bg-slate-100 text-slate-700",
  [ProjectMeetingStatus.CANCELLED]: "bg-rose-100 text-rose-700",
};

export const SCALE_RATIO_OPTIONS = ["1:12", "1:16", "1:24", "1:10", "1:6"];

export const VIDEO_FORMAT_OPTIONS = [
  "4K 60fps YouTube (16:9)",
  "9:16 Vertical Short / Reel",
  "Dual 4K Long + Shorts Cut",
];

export const RESOURCE_PRESET_KITS: Array<{
  id: string;
  label: string;
  items: ProjectResourceItem[];
}> = [
  {
    id: "masonry",
    label: "+ Brick & Mortar Kit",
    items: [
      {
        name: "Miniature Red Clay Bricks",
        category: ProjectResourceCategory.MATERIAL,
        requiredQty: 300,
        usedQty: 0,
        unit: "pcs",
        status: ProjectResourceStatus.NEEDED,
      },
      {
        name: "White Portland Cement Mix",
        category: ProjectResourceCategory.MATERIAL,
        requiredQty: 3,
        usedQty: 0,
        unit: "kg",
        status: ProjectResourceStatus.NEEDED,
      },
      {
        name: "Fine Sieved River Sand",
        category: ProjectResourceCategory.MATERIAL,
        requiredQty: 2,
        usedQty: 0,
        unit: "kg",
        status: ProjectResourceStatus.NEEDED,
      },
      {
        name: "Miniature Steel Trowel Set",
        category: ProjectResourceCategory.TOOL,
        requiredQty: 2,
        usedQty: 0,
        unit: "sets",
        status: ProjectResourceStatus.READY,
      },
    ],
  },
  {
    id: "asmr-av",
    label: "+ ASMR Audio & Macro Rig",
    items: [
      {
        name: "Binaural / Shotgun Mic Kit",
        category: ProjectResourceCategory.AUDIO_VIDEO,
        requiredQty: 1,
        usedQty: 0,
        unit: "kit",
        status: ProjectResourceStatus.READY,
      },
      {
        name: "90mm Macro Lens + A-Cam",
        category: ProjectResourceCategory.AUDIO_VIDEO,
        requiredQty: 1,
        usedQty: 0,
        unit: "rig",
        status: ProjectResourceStatus.READY,
      },
      {
        name: "Overhead Slider & Tripod",
        category: ProjectResourceCategory.AUDIO_VIDEO,
        requiredQty: 1,
        usedQty: 0,
        unit: "set",
        status: ProjectResourceStatus.READY,
      },
    ],
  },
  {
    id: "props",
    label: "+ Lighting & Set Props",
    items: [
      {
        name: "Silent Continuous LED Key Lights",
        category: ProjectResourceCategory.AUDIO_VIDEO,
        requiredQty: 2,
        usedQty: 0,
        unit: "units",
        status: ProjectResourceStatus.READY,
      },
      {
        name: "Miniature Timber Beams & Acrylic Glass",
        category: ProjectResourceCategory.PROP_SET,
        requiredQty: 12,
        usedQty: 0,
        unit: "pcs",
        status: ProjectResourceStatus.NEEDED,
      },
      {
        name: "Scale Moss, Gravel & Trees",
        category: ProjectResourceCategory.PROP_SET,
        requiredQty: 2,
        usedQty: 0,
        unit: "packs",
        status: ProjectResourceStatus.NEEDED,
      },
    ],
  },
];

export const DEFAULT_ASMR_CHECKLIST: ProjectChecklistItem[] = [
  { label: "Studio ambient noise checked (< 30 dB, fans/AC off)", done: false },
  { label: "Binaural & macro mic gain levels tested (no clipping)", done: false },
  { label: "Macro focus marks & silent LED lighting locked", done: false },
  { label: "Bricks, mortar mix & miniature tools staged cleanly", done: false },
  { label: "Camera batteries 100% & dual SD cards formatted", done: false },
  { label: "Raw audio tracks & 4K footage backed up post-shoot", done: false },
];
