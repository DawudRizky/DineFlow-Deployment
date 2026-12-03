import defaults from "./defaults.json";
export const API_PREFIX = defaults.apiPrefix;
export const REQUEST_ID_HEADER = "X-Request-ID";
export const apiPath = (path: string) => `${API_PREFIX}${path}`;
