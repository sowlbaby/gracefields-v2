import { UserRoleId } from '../types';

export interface PersonPermissions {
  label: string;
  scopeLabel: string;
  branchScopeId: string | 'all' | 'group' | 'self';
  homecellScope?: string;
  selfPersonId?: string;
  canViewPeopleList: boolean;
  canViewContact: boolean;
  canViewConfidentialAddress: boolean;
  /** Assimilation sees confidential address only for assigned visitors */
  confidentialOnlyAssigned?: boolean;
  canViewChildren: boolean;
  canViewGivingAmounts: boolean;
  canViewTitheFlag: boolean;
  canViewNotes: boolean;
  canAddNotes: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDeleteOrDeactivate: boolean;
  canExport: boolean;
  canImport: boolean;
  canSendSms: boolean;
  canBulkEdit: boolean;
  canRequestTransfer: boolean;
  canApproveTransfer: boolean;
  canMerge: boolean;
  canRecordExemption: boolean;
  canViewFollowUps: boolean;
  canViewTimeline: boolean;
}

export const PERSON_PERMISSIONS: Record<UserRoleId, PersonPermissions> = {
  leadership: {
    label: 'Super Admin / General Overseer',
    scopeLabel: 'Church-wide (all 9 locations)',
    branchScopeId: 'all',
    canViewPeopleList: true,
    canViewContact: true,
    canViewConfidentialAddress: true,
    canViewChildren: true,
    canViewGivingAmounts: false, // Tithe privacy: amounts only for Treasury
    canViewTitheFlag: true,
    canViewNotes: true,
    canAddNotes: true,
    canCreate: true,
    canEdit: true,
    canDeleteOrDeactivate: true,
    canExport: true,
    canImport: true,
    canSendSms: true,
    canBulkEdit: true,
    canRequestTransfer: true,
    canApproveTransfer: true,
    canMerge: true,
    canRecordExemption: true,
    canViewFollowUps: true,
    canViewTimeline: true,
  },
  pastor: {
    label: 'Resident Pastor',
    scopeLabel: 'Ahodwo (Main)',
    branchScopeId: 'ahodwo',
    canViewPeopleList: true,
    canViewContact: true,
    canViewConfidentialAddress: true,
    canViewChildren: true,
    canViewGivingAmounts: false,
    canViewTitheFlag: true,
    canViewNotes: true,
    canAddNotes: true,
    canCreate: true,
    canEdit: true,
    canDeleteOrDeactivate: true,
    canExport: true,
    canImport: false,
    canSendSms: true,
    canBulkEdit: true,
    canRequestTransfer: true,
    canApproveTransfer: true,
    canMerge: true,
    canRecordExemption: true,
    canViewFollowUps: true,
    canViewTimeline: true,
  },
  admin: {
    label: 'Branch Admin / Secretary',
    scopeLabel: 'Ahodwo (Main)',
    branchScopeId: 'ahodwo',
    canViewPeopleList: true,
    canViewContact: true,
    canViewConfidentialAddress: true,
    canViewChildren: true,
    canViewGivingAmounts: false,
    canViewTitheFlag: true,
    canViewNotes: true,
    canAddNotes: true,
    canCreate: true,
    canEdit: true,
    canDeleteOrDeactivate: true,
    canExport: true,
    canImport: true,
    canSendSms: true,
    canBulkEdit: true,
    canRequestTransfer: true,
    canApproveTransfer: false,
    canMerge: true,
    canRecordExemption: false,
    canViewFollowUps: true,
    canViewTimeline: true,
  },
  treasurer: {
    label: 'Treasurer',
    scopeLabel: 'Ahodwo (Main) · Finance view',
    branchScopeId: 'ahodwo',
    canViewPeopleList: true,
    canViewContact: false, // Name only for tithe entry — no contact details
    canViewConfidentialAddress: false,
    canViewChildren: false,
    canViewGivingAmounts: true, // Only Treasury sees giving amounts
    canViewTitheFlag: true,
    canViewNotes: false,
    canAddNotes: false,
    canCreate: false,
    canEdit: false,
    canDeleteOrDeactivate: false,
    canExport: false,
    canImport: false,
    canSendSms: false,
    canBulkEdit: false,
    canRequestTransfer: false,
    canApproveTransfer: false,
    canMerge: false,
    canRecordExemption: false,
    canViewFollowUps: false,
    canViewTimeline: false,
  },
  leader: {
    label: 'Group Leader',
    scopeLabel: 'Nhyiaeso Cell 3 only',
    branchScopeId: 'group',
    homecellScope: 'Nhyiaeso Cell 3',
    canViewPeopleList: true,
    canViewContact: true,
    canViewConfidentialAddress: false,
    canViewChildren: false,
    canViewGivingAmounts: false,
    canViewTitheFlag: false,
    canViewNotes: false,
    canAddNotes: false,
    canCreate: false,
    canEdit: false,
    canDeleteOrDeactivate: false,
    canExport: false,
    canImport: false,
    canSendSms: true,
    canBulkEdit: false,
    canRequestTransfer: false,
    canApproveTransfer: false,
    canMerge: false,
    canRecordExemption: false,
    canViewFollowUps: true,
    canViewTimeline: true,
  },
  assimilation: {
    label: 'Assimilation Team',
    scopeLabel: 'Ahodwo (Main) · Visitors & outreach',
    branchScopeId: 'ahodwo',
    canViewPeopleList: true,
    canViewContact: true,
    canViewConfidentialAddress: false,
    confidentialOnlyAssigned: true,
    canViewChildren: false,
    canViewGivingAmounts: false,
    canViewTitheFlag: false,
    canViewNotes: true,
    canAddNotes: true,
    canCreate: true,
    canEdit: true,
    canDeleteOrDeactivate: false,
    canExport: false,
    canImport: false,
    canSendSms: true,
    canBulkEdit: false,
    canRequestTransfer: false,
    canApproveTransfer: false,
    canMerge: false,
    canRecordExemption: false,
    canViewFollowUps: true,
    canViewTimeline: true,
  },
  member: {
    label: 'Member',
    scopeLabel: 'Own record only',
    branchScopeId: 'self',
    selfPersonId: 'p-5',
    canViewPeopleList: false,
    canViewContact: true,
    canViewConfidentialAddress: true,
    canViewChildren: false,
    canViewGivingAmounts: false,
    canViewTitheFlag: true,
    canViewNotes: false,
    canAddNotes: false,
    canCreate: false,
    canEdit: false,
    canDeleteOrDeactivate: false,
    canExport: false,
    canImport: false,
    canSendSms: false,
    canBulkEdit: false,
    canRequestTransfer: true,
    canApproveTransfer: false,
    canMerge: false,
    canRecordExemption: false,
    canViewFollowUps: false,
    canViewTimeline: true,
  },
};

export function getPersonPermissions(roleId: UserRoleId): PersonPermissions {
  return PERSON_PERMISSIONS[roleId];
}
