export class FileTooLargeError extends Error {
  constructor(
    readonly path: string,
    readonly maxBytes: number,
  ) {
    super(`${path} is larger than ${maxBytes} bytes and was not read. Use grep or a ranged read_file instead.`);
    this.name = "FileTooLargeError";
  }
}
