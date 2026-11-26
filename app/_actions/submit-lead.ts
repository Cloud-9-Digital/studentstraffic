"use server";

import { redirect } from "next/navigation";
import { saveCounsellingLead, type LeadFormState } from "@/lib/save-counselling-lead";

export type { LeadFormState } from "@/lib/save-counselling-lead";

// Preserve the action for forms rendered before the stable HTTP endpoint shipped.
export async function submitLeadAction(_previous: LeadFormState, data: FormData): Promise<LeadFormState> {
  const result = await saveCounsellingLead(data);
  if (result.redirectTo) redirect(result.redirectTo);
  return result;
}
