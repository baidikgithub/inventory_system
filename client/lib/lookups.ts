"use client";

import { api } from "./api";
import { useApi } from "./hooks";
import type { Page } from "./types";

/** Fetch every page of a list endpoint, so dropdowns are never cut off at one page. */
async function listAll<T>(fetchPage: (page: number, pageSize: number) => Promise<Page<T>>): Promise<T[]> {
  const pageSize = 100; // the API's maximum
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const res = await fetchPage(page, pageSize);
    items.push(...res.items);
    if (res.items.length < pageSize || items.length >= res.total) return items;
  }
}

/** Dropdown options for categories, suppliers and products. */
export function useCategoryOptions() {
  return useApi(() => api.categories.list(), []);
}

export function useSupplierOptions(activeOnly = false) {
  return useApi(
    () =>
      listAll((page, page_size) =>
        api.suppliers.list({ page, page_size, is_active: activeOnly ? true : undefined }),
      ),
    [activeOnly],
  );
}

export function useProductOptions(activeOnly = true) {
  return useApi(
    () =>
      listAll((page, page_size) =>
        api.products.list({ page, page_size, is_active: activeOnly ? true : undefined, sort: "name" }),
      ),
    [activeOnly],
  );
}
