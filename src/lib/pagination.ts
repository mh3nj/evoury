export interface PageSlice<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

export const PAGE_SIZE_OPTIONS = [6, 12, 24, 48, 96] as const;

export function clampPage(page: number, totalPages: number): number {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  if (!Number.isFinite(page)) return 1;
  return Math.min(safeTotal, Math.max(1, Math.floor(page)));
}

export function paginate<T>(items: readonly T[], requestedPage: number, rawPageSize: number): PageSlice<T> {
  const pageSize = Math.max(1, Math.floor(rawPageSize || 12));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = clampPage(requestedPage, totalPages);
  const start = (page - 1) * pageSize;
  const end = Math.min(totalItems, start + pageSize);
  return {
    items: items.slice(start, end),
    page,
    pageSize,
    totalItems,
    totalPages,
    startIndex: totalItems === 0 ? 0 : start + 1,
    endIndex: end,
  };
}
