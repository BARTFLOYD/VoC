export class VocError extends Error {
  readonly code: string;
  constructor(message: string, code: string) { super(message); this.code = code; this.name = "VocError"; }
}
export class PolicyDeniedError extends VocError { constructor(message: string) { super(message, "POLICY_DENIED"); this.name = "PolicyDeniedError"; } }
export class NotFoundError extends VocError { constructor(message: string) { super(message, "NOT_FOUND"); this.name = "NotFoundError"; } }
