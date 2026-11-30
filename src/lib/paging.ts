/**
 * PostgREST (Supabase) caps every response at the project's `max-rows` setting (1000 by default),
 * whatever `.limit()` asks for, so a single select silently drops everything after that. This
 * reads a query page by page with `.range()` until a page comes back empty, which works whatever
 * `max-rows` is set to. The query must have a stable order (end it with a unique column such as id).
 */
export const PAGE_SIZE = 1000;
export const MAX_ROWS = 100_000;

type PageResult<T> = { data: T[] | null; error: unknown };

export async function fetchAllRows<T>(
  page: (from: number, to: number) => PromiseLike<PageResult<T>>,
  { pageSize = PAGE_SIZE, maxRows = MAX_ROWS }: { pageSize?: number; maxRows?: number } = {},
): Promise<{ data: T[]; error: null; truncated: boolean } | { data: null; error: unknown; truncated: false }> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + pageSize - 1);
    if (error) return { data: null, error, truncated: false };
    if (!data?.length) return { data: rows, error: null, truncated: false };
    rows.push(...data);
    if (rows.length >= maxRows) return { data: rows.slice(0, maxRows), error: null, truncated: true };
  }
}
