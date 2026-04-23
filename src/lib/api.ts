import { getPreferenceValues } from "@raycast/api";
import type { CreateTaskInput, Task, TasksListResponse } from "./types";

const BASE = "https://api.morgen.so/v3";

export async function morgenFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { apiKey } = getPreferenceValues<Preferences>();
  if (!apiKey) {
    throw new Error("Missing Morgen API key. Set it in Raycast preferences.");
  }

  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      Authorization: `ApiKey ${apiKey}`,
      ...init.headers,
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Morgen API ${res.status}: ${body || res.statusText}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function listTasksPage(updatedAfter?: string) {
  const qs = new URLSearchParams({ limit: "100" });
  if (updatedAfter) qs.set("updatedAfter", updatedAfter);
  return morgenFetch<TasksListResponse>(`/tasks/list?${qs.toString()}`);
}

/**
 * Walks /tasks/list using `updated` as a pseudo-cursor. Morgen caps each page
 * at 100 and only accepts `updatedAfter` as a filter, so we advance the cursor
 * to the max `updated` seen per page. Bounded by `maxPages` to cap rate-limit
 * spend (10 points per page).
 *
 * Caveat: multiple tasks sharing the exact same `updated` on the page boundary
 * could be skipped. For task-list discovery this is acceptable — we only need
 * one task per list to learn its id.
 */
export async function listAllTasks(maxPages = 20): Promise<TasksListResponse["data"]> {
  const MIN_CURSOR = "1970-01-01T00:00:00";
  let cursor = MIN_CURSOR;
  const tasks: Task[] = [];
  const spaces: NonNullable<TasksListResponse["data"]["spaces"]> = [];

  for (let i = 0; i < maxPages; i++) {
    const { data } = await listTasksPage(cursor === MIN_CURSOR ? undefined : cursor);
    const page = data?.tasks ?? [];
    if (data?.spaces?.length) spaces.push(...data.spaces);
    if (!page.length) break;
    tasks.push(...page);
    if (page.length < 100) break;

    let maxUpdated = cursor;
    for (const t of page) {
      if (t.updated && t.updated > maxUpdated) maxUpdated = t.updated;
    }
    if (maxUpdated === cursor) break;
    cursor = maxUpdated;
  }

  return { tasks, spaces };
}

export function createTask(body: CreateTaskInput) {
  return morgenFetch<{ data: { id: string } }>("/tasks/create", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
