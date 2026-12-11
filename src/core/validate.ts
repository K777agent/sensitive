// 입력 조건 검사 (SPEC 3.1, 4.1, 5.1a). core 와 UI 가 같이 쓴다.
// validate* 함수는 오류 목록을 돌려주고 (UI 메시지용), core 함수는 assertValid 로 던진다.

export interface FieldError {
  field: string;
  message: string;
}

export class ValidationError extends Error {
  constructor(public readonly errors: FieldError[]) {
    super(errors.map((e) => `${e.field}: ${e.message}`).join("; "));
    this.name = "ValidationError";
  }
}

export function assertValid(errors: FieldError[]): void {
  if (errors.length > 0) throw new ValidationError(errors);
}

export function checkPositive(field: string, value: number): FieldError[] {
  return Number.isFinite(value) && value > 0
    ? []
    : [{ field, message: "0보다 큰 숫자여야 합니다" }];
}
