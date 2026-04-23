export type TaskProgress = "needs-action" | "in-process" | "completed" | "failed" | "cancelled";

export type Task = {
  id: string;
  title: string;
  taskListId?: string;
  updated: string;
  accountId?: string;
  integrationId?: string;
  progress?: TaskProgress;
};

/**
 * Shape of the `spaces` entry on `/tasks/list` responses. Morgen's public docs
 * don't spell out the contract beyond "spaces/workspaces the tasks belong to",
 * so we treat every field as optional and best-effort when picking names.
 */
export type Space = {
  id?: string;
  name?: string;
  title?: string;
  taskListId?: string;
  taskListIds?: string[];
  integrationId?: string;
  taskLists?: Array<{ id?: string; name?: string; title?: string }>;
  [key: string]: unknown;
};

export type TasksListResponse = {
  data: {
    tasks: Task[];
    labelDefs?: unknown[];
    spaces?: Space[];
  };
};

export type TaskList = {
  id: string;
  name: string;
};

export type CreateTaskInput = {
  title: string;
  description?: string;
  due?: string;
  timeZone?: string;
  priority?: number;
  taskListId?: string;
};
