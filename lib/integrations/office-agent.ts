/**
 * Future integration contract for the separate ZA Office Agent.
 *
 * NOTHING here is active. No external communication is sent, no calendar event is
 * created and no network call is made. Every action requires an explicit, authorized
 * approval recorded by an admin before an implementation may execute it.
 */

export type OfficeAgentAction =
  | "gmail.notify"
  | "calendar.create_appointment"
  | "followup.schedule_reminder"
  | "staff.assign_task"
  | "client.start_onboarding"

export type OfficeAgentApproval = {
  approvedByUserId: string
  approvedAt: string
}

export type OfficeAgentRequest = {
  action: OfficeAgentAction
  consultationRequestId: string
  /** Required: calendar creation and confirmations never run without an approval. */
  approval: OfficeAgentApproval
  payload: Record<string, unknown>
}

export type OfficeAgentResult = { status: "disabled" | "queued" | "failed"; detail?: string }

export interface OfficeAgentGateway {
  dispatch(request: OfficeAgentRequest): Promise<OfficeAgentResult>
}

/** Default gateway: integrations are disabled at this stage. */
export const disabledOfficeAgent: OfficeAgentGateway = {
  async dispatch() {
    return { status: "disabled", detail: "ZA Office Agent integration is not enabled." }
  },
}
