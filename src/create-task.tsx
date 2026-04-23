import { Action, ActionPanel, Form, Icon, Toast, popToRoot, showToast } from "@raycast/api";
import { FormValidation, showFailureToast, useForm } from "@raycast/utils";
import { type FC } from "react";
import { createTask } from "./lib/api";
import { INBOX_TASK_LIST_ID, useTaskLists } from "./lib/useTaskLists";
import type { CreateTaskInput } from "./lib/types";

type FormValues = {
  title: string;
  taskListId: string;
  description: string;
  due: Date | null;
  priority: string;
};

const PRIORITY_OPTIONS: Array<{ title: string; value: string }> = [
  { title: "None", value: "0" },
  { title: "1 — Highest", value: "1" },
  { title: "2", value: "2" },
  { title: "3", value: "3" },
  { title: "4", value: "4" },
  { title: "5", value: "5" },
  { title: "6", value: "6" },
  { title: "7", value: "7" },
  { title: "8", value: "8" },
  { title: "9 — Lowest", value: "9" },
];

function formatDueLocal(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

const CreateTask: FC = () => {
  const { taskLists, isLoading: isLoadingLists, revalidate: revalidateLists } = useTaskLists();

  const { handleSubmit, itemProps, reset } = useForm<FormValues>({
    async onSubmit(values) {
      const toast = await showToast({ style: Toast.Style.Animated, title: "Creating task…" });
      try {
        const body: CreateTaskInput = { title: values.title.trim() };

        if (values.taskListId && values.taskListId !== INBOX_TASK_LIST_ID) {
          body.taskListId = values.taskListId;
        }

        const description = values.description?.trim();
        if (description) body.description = description;

        if (values.due) {
          body.due = formatDueLocal(values.due);
          body.timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        }

        const priority = Number.parseInt(values.priority ?? "0", 10);
        if (Number.isFinite(priority) && priority > 0) body.priority = priority;

        await createTask(body);

        toast.style = Toast.Style.Success;
        toast.title = "Task created";
        reset({ title: "", description: "", due: null, priority: "0", taskListId: values.taskListId });
        await popToRoot({ clearSearchBar: true });
      } catch (error) {
        toast.hide();
        await showFailureToast(error, { title: "Could not create task" });
      }
    },
    initialValues: {
      title: "",
      taskListId: INBOX_TASK_LIST_ID,
      description: "",
      due: null,
      priority: "0",
    },
    validation: {
      title: FormValidation.Required,
    },
  });

  return (
    <Form
      isLoading={isLoadingLists}
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Create Task" icon={Icon.Plus} onSubmit={handleSubmit} />
          <Action
            title="Refresh Task Lists"
            icon={Icon.ArrowClockwise}
            shortcut={{ modifiers: ["cmd"], key: "r" }}
            onAction={revalidateLists}
          />
        </ActionPanel>
      }
    >
      <Form.TextField title="Title" placeholder="What needs to be done?" {...itemProps.title} />
      <Form.Dropdown title="Task List" {...itemProps.taskListId}>
        {taskLists.map((list) => (
          <Form.Dropdown.Item key={list.id} value={list.id} title={list.name} />
        ))}
      </Form.Dropdown>
      <Form.TextArea title="Description" placeholder="Optional details" {...itemProps.description} />
      <Form.DatePicker title="Due" {...itemProps.due} />
      <Form.Dropdown title="Priority" {...itemProps.priority}>
        {PRIORITY_OPTIONS.map((option) => (
          <Form.Dropdown.Item key={option.value} value={option.value} title={option.title} />
        ))}
      </Form.Dropdown>
    </Form>
  );
};

export default CreateTask;
