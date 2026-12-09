export const platformPageSize = 25;
export interface PageInfo {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
}
export type PagedResult<T> = PageInfo & { items: T[] };
export function pageInfo(total: number, requestedPage: number, pageSize = platformPageSize): PageInfo {
  const totalPages = Math.ceil(total / pageSize);
  const page = Math.min(Math.max(1, requestedPage), Math.max(1, totalPages));
  return { total, page, pageSize, totalPages, hasMore: page < totalPages };
}
