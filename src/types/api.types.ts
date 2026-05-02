export interface ApiRequest<T = Record<string, unknown>> {
    request_id?: string;
    message?: string;
    request_info?: Record<string, unknown>;
    request_body: T;
}

export interface ApiResponse<T = Record<string, unknown>> {
    message: string;
    request_id: string | null;
    data: T;
}
