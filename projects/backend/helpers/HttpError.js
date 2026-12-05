export class HttpError extends Error {
  constructor(statusCode, code, message, details, meta) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.meta = meta;
  }
}
