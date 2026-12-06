/** Where AuthGate sends someone: a route id for resolve(), plus a query string ('' for none). */
export interface GateRedirect {
  route: '/(auth)/sign-in' | '/(app)/membership';
  search: string;
}
