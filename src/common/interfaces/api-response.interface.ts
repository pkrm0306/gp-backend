export type ApiFieldIssue = {
  field: string;
  message: string;
};

export interface ApiResponse<T = any> {
  success: boolean;
  message: string | string[];
  data?: T;
  error?: string;
  code?: string;
  /** Single field key for simple validation errors (e.g. consent). */
  field?: string;
  fieldErrors?: Record<string, string>;
  /** Alias of fieldErrors for website/BFF clients. */
  errors?: Record<string, string>;
  issues?: ApiFieldIssue[];
}
