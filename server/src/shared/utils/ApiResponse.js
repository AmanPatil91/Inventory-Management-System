export class ApiResponse {
  constructor(statusCode, data = null, message = 'Success', meta = undefined) {
    this.statusCode = statusCode;
    this.success = statusCode < 400;
    this.message = message;
    this.data = data;
    if (meta !== undefined) {
      this.meta = meta;
    }
  }

  static ok(data = null, message = 'Success', meta = undefined) {
    return new ApiResponse(200, data, message, meta);
  }

  static created(data = null, message = 'Created', meta = undefined) {
    return new ApiResponse(201, data, message, meta);
  }

  send(res) {
    return res.status(this.statusCode).json(this);
  }
}
