/** Report library categories, shared by the menu and the report catalogue. */
export type ReportCategory = 'people' | 'attendance' | 'visitors' | 'groups' | 'services' | 'finance' | 'care' | 'leadership' | 'data-quality';

export const REPORT_CATEGORIES: { id: ReportCategory; label: string }[] = [
  { id: 'people', label: 'People' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'visitors', label: 'Visitors' },
  { id: 'groups', label: 'Groups' },
  { id: 'services', label: 'Services' },
  { id: 'finance', label: 'Finance' },
  { id: 'care', label: 'Care' },
  { id: 'leadership', label: 'Leadership' },
  { id: 'data-quality', label: 'Data quality' },
];
