/** The dashboard card totals, each loaded independently. */
export interface DashboardCounts {
  totalMembers(): Promise<number>;
  totalUnclaimed(): Promise<number>;
  pendingMatchRequests(): Promise<number>;
  pendingMessages(): Promise<number>;
}
