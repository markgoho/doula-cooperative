// The admin app's real dependencies, shared through Svelte context. Pages call
// getAdmin(); tests render feature components with fakes as props.
import type { Request } from '../api/request';
import type { Session } from '../session/session';

export interface AdminContext {
  session: Session;
  request: Request;
}

export const ADMIN_CONTEXT_KEY = Symbol('admin');
