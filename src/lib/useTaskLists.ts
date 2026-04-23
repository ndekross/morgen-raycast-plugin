import { useCachedPromise } from "@raycast/utils";
import { listAllTasks } from "./api";
import type { Space, TaskList } from "./types";

/**
 * Sentinel value for the "Inbox" entry in the dropdown. Morgen's `/tasks/create`
 * endpoint rejects `taskListId: "default"`, but omitting `taskListId` entirely
 * drops the task into the Inbox. When this sentinel is selected, the form omits
 * `taskListId` from the request body.
 */
export const INBOX_TASK_LIST_ID = "";

const INBOX: TaskList = { id: INBOX_TASK_LIST_ID, name: "Inbox" };

function shortenId(id: string): string {
  // UUID-ish IDs look like 84ce6b17-a5c4-400e-b67f-0df315f2dd24; show the first
  // block so the dropdown is readable until Morgen exposes list names.
  const head = id.split("-")[0];
  return head && head.length >= 6 ? head : id.slice(0, 8);
}

/**
 * Walks the `spaces` payload from `/tasks/list` to harvest `{ id, name }` pairs
 * for task lists. The public docs only describe this field as
 * "spaces/workspaces the tasks belong to", so we probe several plausible shapes
 * rather than relying on a fixed schema.
 */
function collectNamesFromSpaces(spaces: Space[] | undefined): Map<string, string> {
  const names = new Map<string, string>();
  if (!spaces) return names;

  const add = (id: unknown, name: unknown) => {
    if (typeof id !== "string" || !id) return;
    if (typeof name !== "string" || !name) return;
    if (!names.has(id)) names.set(id, name);
  };

  for (const space of spaces) {
    add(space.taskListId, space.name ?? space.title);
    add(space.id, space.name ?? space.title);

    if (Array.isArray(space.taskLists)) {
      for (const list of space.taskLists) {
        add(list?.id, list?.name ?? list?.title);
      }
    }
  }

  return names;
}

async function discoverTaskLists(): Promise<TaskList[]> {
  const { tasks, spaces } = await listAllTasks();
  const names = collectNamesFromSpaces(spaces);

  const ids = new Set<string>();
  for (const task of tasks) {
    if (!task.taskListId) continue;
    // `/tasks/create` only accepts first-party Morgen task lists; tasks synced
    // from Todoist, Google Tasks, etc. would throw "Invalid task list id".
    if (task.integrationId && task.integrationId !== "morgen") continue;
    // `default` represents Inbox on read but isn't a valid write target.
    if (task.taskListId === "default") continue;
    ids.add(task.taskListId);
  }

  const lists: TaskList[] = Array.from(ids).map((id) => ({
    id,
    name: names.get(id) ?? shortenId(id),
  }));

  lists.sort((a, b) => a.name.localeCompare(b.name));

  return [INBOX, ...lists];
}

export function useTaskLists() {
  const { data, isLoading, revalidate, error } = useCachedPromise(discoverTaskLists, [], {
    initialData: [INBOX],
    keepPreviousData: true,
  });

  return {
    taskLists: data ?? [INBOX],
    isLoading,
    revalidate,
    error,
  };
}
