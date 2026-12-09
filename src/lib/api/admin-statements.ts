import 'server-only';
import { apiRequest } from './client';
import type { TeacherStatement } from './earnings';
import type { PayerStatement } from './invoices';

/** Staff copies of a payer's or an Ustad's statement (ledger.read). */
export function getPayerStatementForStaff(
  userId: string,
  query: { from?: string; to?: string },
): Promise<PayerStatement> {
  return apiRequest(`/admin/finance/statements/payers/${encodeURIComponent(userId)}`, {
    auth: 'required',
    query,
  });
}

export function getTeacherStatementForStaff(
  teacherId: string,
  query: { from?: string; to?: string },
): Promise<TeacherStatement> {
  return apiRequest(`/admin/finance/statements/teachers/${encodeURIComponent(teacherId)}`, {
    auth: 'required',
    query,
  });
}
