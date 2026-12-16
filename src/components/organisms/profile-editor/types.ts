import type { Employee } from "@/lib/types/employee";

export type ProfileEditorTab = "profile" | "security" | "account";

export type ProfileEditorProps = {
  employee: Employee;
  initialTab?: ProfileEditorTab;
  onClose: () => void;
  onSaved: (employee: Employee) => void;
};
