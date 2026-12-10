export function required<T>(value: T | undefined, name: string): T {
  if (value === undefined) throw new Error(`${name} was not set up; see the failure in beforeAll`);
  return value;
}
