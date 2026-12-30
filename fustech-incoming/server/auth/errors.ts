// A failure tied to one named step of the sign-in flow, so the test page can say exactly where it broke.
export class AuthStepError extends Error {
  readonly step: string;

  constructor(step: string, message: string) {
    super(message);
    this.name = 'AuthStepError';
    this.step = step;
  }
}
