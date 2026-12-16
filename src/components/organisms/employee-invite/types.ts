import type { EmployeeInvitation } from "@/lib/types/auth";

export type EmployeeInviteDialogProps = {
  canAssignRoles?: boolean;
  onClose: () => void;
};

export type EmployeeInviteResultProps = {
  invitation: EmployeeInvitation;
};
