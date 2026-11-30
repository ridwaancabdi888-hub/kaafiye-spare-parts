import { describe, expect, it } from "vitest";
import { fetchAllRows } from "@/lib/paging";

/** Mimics PostgREST: `.range(from, to)` is honoured, but no response is longer than `maxRows`. */
function fakeTable(total: number, maxRows = 1000) {
  const rows = Array.from({ length: total }, (_, i) => ({ id: i + 1 }));
  const calls: [number, number][] = [];
  const page = async (from: number, to: number) => {
    calls.push([from, to]);
    return { data: rows.slice(from, Math.min(to + 1, from + maxRows)), error: null };
  };
  return { page, calls };
}

describe("fetchAllRows (PostgREST max-rows cap)", () => {
  it("a single capped request loses rows; paging returns all of them in order", async () => {
    const t = fakeTable(2350);
    const single = await t.page(0, 9999); // what `.limit(10000)` amounted to
    expect(single.data).toHaveLength(1000);

    const all = await fetchAllRows(t.page);
    expect(all.error).toBeNull();
    expect(all.truncated).toBe(false);
    expect(all.data).toHaveLength(2350);
    expect(all.data!.map((r) => r.id)).toEqual(Array.from({ length: 2350 }, (_, i) => i + 1));
  });

  it("works when the server cap is smaller than the page size", async () => {
    const t = fakeTable(1200, 500);
    const all = await fetchAllRows(t.page, { pageSize: 1000 });
    expect(all.data).toHaveLength(1200);
    expect(new Set(all.data!.map((r) => r.id)).size).toBe(1200); // no duplicates, no gaps
    expect(t.calls.map(([from]) => from)).toEqual([0, 500, 1000, 1200]);
  });

  it("empty and exact-multiple tables", async () => {
    expect((await fetchAllRows(fakeTable(0).page)).data).toEqual([]);
    const t = fakeTable(2000);
    expect((await fetchAllRows(t.page)).data).toHaveLength(2000);
    expect(t.calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });

  it("stops at maxRows and says so", async () => {
    const all = await fetchAllRows(fakeTable(5000).page, { maxRows: 2500 });
    expect(all.truncated).toBe(true);
    expect(all.data).toHaveLength(2500);
  });

  it("returns the error of a failing page instead of partial data", async () => {
    let n = 0;
    const page = async (from: number, to: number) =>
      ++n === 2 ? { data: null, error: { message: "boom" } } : { data: Array.from({ length: to - from + 1 }, () => ({})), error: null };
    expect(await fetchAllRows(page)).toEqual({ data: null, error: { message: "boom" }, truncated: false });
  });
});
