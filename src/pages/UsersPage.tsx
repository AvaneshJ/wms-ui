import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  Modal,
  Paper,
  PasswordInput,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { IconUserPlus } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, ApiError, post } from "../api/client";
import type { Role, User } from "../api/types";
import { useAuth } from "../auth/AuthContext";

const ROLE_LABEL: Record<Role, string> = { ADMIN: "Admin", AUDITOR: "Auditor", TECHNICIAN: "Technician" };
// Admin accounts come from setup; admins assign only these two roles (see accounts/admin_api.py).
const ASSIGNABLE = [
  { value: "TECHNICIAN", label: "Technician" },
  { value: "AUDITOR", label: "Auditor" },
];
const usersKey = ["users"] as const;

const passwordRules = {
  password: (v: string) =>
    v.length < 8 ? "Use at least 8 characters" : /\s/.test(v) ? "Password cannot contain spaces" : null,
  confirm: (v: string, values: { password: string }) => (v === values.password ? null : "Passwords do not match"),
};

/** Copy server field errors onto the form; return the general message. */
function applyApiError(error: unknown, setErrors: (e: Record<string, string>) => void): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Try again.";
  const fields = Object.fromEntries(Object.entries(error.fields).map(([k, v]) => [k, Array.isArray(v) ? v.join(" ") : v]));
  if (Object.keys(fields).length) setErrors(fields);
  return error.message;
}

function CreateUserModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    initialValues: { username: "", role: "TECHNICIAN", password: "", confirm: "" },
    validate: {
      username: (v) => (/^[A-Za-z0-9_.@+-]{3,150}$/.test(v.trim()) ? null : "Use 3-150 letters, digits or . @ + - _ (no spaces)"),
      ...passwordRules,
    },
  });
  const create = useMutation({
    mutationFn: (v: { username: string; role: string; password: string }) => post<User>("/api/users/", v),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersKey }),
  });

  const close = () => {
    form.reset();
    setError(null);
    onClose();
  };

  const submit = form.onSubmit(async ({ username, role, password }) => {
    setError(null);
    try {
      const user = await create.mutateAsync({ username: username.trim(), role, password });
      notifications.show({ color: "green", title: "User created", message: `${user.username} can now sign in as ${ROLE_LABEL[user.role]}.` });
      close();
    } catch (e) {
      setError(applyApiError(e, form.setErrors));
    }
  });

  return (
    <Modal opened={opened} onClose={close} title="Add user" centered>
      <form onSubmit={submit} noValidate data-testid="create-user-form">
        <Stack gap="sm">
          {error && (
            <Alert color="red" variant="light" role="alert">
              {error}
            </Alert>
          )}
          <TextInput label="Username" autoComplete="off" withAsterisk {...form.getInputProps("username")} />
          <Select label="Role" data={ASSIGNABLE} allowDeselect={false} withAsterisk {...form.getInputProps("role")} />
          <PasswordInput label="Password" autoComplete="new-password" withAsterisk {...form.getInputProps("password")} />
          <PasswordInput label="Confirm password" autoComplete="new-password" withAsterisk {...form.getInputProps("confirm")} />
          <Text size="xs" c="dimmed">
            Share the password with the user through a separate, private channel.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              Create user
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

function ResetPasswordModal({ user, onClose }: { user: User | null; onClose: () => void }) {
  const { user: me } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const form = useForm({ initialValues: { password: "", confirm: "" }, validate: passwordRules });
  const reset = useMutation({
    mutationFn: (password: string) => post(`/api/users/${user!.id}/set-password/`, { password }),
  });
  const close = () => {
    form.reset();
    setError(null);
    onClose();
  };
  const submit = form.onSubmit(async ({ password }) => {
    setError(null);
    try {
      await reset.mutateAsync(password);
      notifications.show({
        color: "green",
        title: "Password set",
        message:
          user!.id === me?.id
            ? "Your password was changed."
            : `${user!.username}'s password was changed and they were signed out everywhere.`,
      });
      close();
    } catch (e) {
      setError(applyApiError(e, form.setErrors));
    }
  });

  return (
    <Modal opened={!!user} onClose={close} title={`Set password for ${user?.username ?? ""}`} centered>
      <form onSubmit={submit} noValidate data-testid="reset-password-form">
        <Stack gap="sm">
          {error && (
            <Alert color="red" variant="light" role="alert">
              {error}
            </Alert>
          )}
          <PasswordInput label="New password" autoComplete="new-password" withAsterisk {...form.getInputProps("password")} />
          <PasswordInput label="Confirm password" autoComplete="new-password" withAsterisk {...form.getInputProps("confirm")} />
          {user && user.id !== me?.id && (
            <Text size="xs" c="dimmed">
              The user is signed out on every device and must use the new password.
            </Text>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={reset.isPending}>
              Set password
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

function AccessModal({ user, onClose }: { user: User | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const removing = !!user?.is_active;
  const change = useMutation({
    mutationFn: () => api<User>(`/api/users/${user!.id}/`, { method: "PATCH", body: JSON.stringify({ is_active: !user!.is_active }) }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: usersKey });
      notifications.show({
        color: "green",
        title: updated.is_active ? "Access restored" : "Access removed",
        message: updated.is_active
          ? `${updated.username} can sign in again.`
          : `${updated.username} was signed out and can no longer sign in.`,
      });
      onClose();
    },
  });

  return (
    <Modal
      opened={!!user}
      onClose={() => {
        change.reset();
        onClose();
      }}
      title={removing ? "Remove access" : "Restore access"}
      centered
      size="sm"
    >
      {user && (
        <Stack gap="sm" data-testid="access-dialog">
          <Text size="sm">
            {removing ? (
              <>
                <b className="mono">{user.username}</b> will be signed out now and will not be able to sign in. Their
                past loads and unloads stay in the history. You can restore access later.
              </>
            ) : (
              <>
                <b className="mono">{user.username}</b> will be able to sign in again with their existing password.
              </>
            )}
          </Text>
          {change.error && (
            <Alert color="red" variant="light" role="alert">
              {change.error.message}
            </Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button color={removing ? "red" : undefined} onClick={() => change.mutate()} loading={change.isPending}>
              {removing ? "Remove access" : "Restore access"}
            </Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}

export function UsersPage() {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const users = useQuery({ queryKey: usersKey, queryFn: () => api<User[]>("/api/users/") });
  const [createOpen, setCreateOpen] = useState(false);
  const [resetFor, setResetFor] = useState<User | null>(null);
  const [accessFor, setAccessFor] = useState<User | null>(null);

  const changeRole = useMutation({
    mutationFn: ({ id, role }: { id: number; role: string }) =>
      api<User>(`/api/users/${id}/`, { method: "PATCH", body: JSON.stringify({ role }) }),
    onSuccess: (u) => {
      queryClient.invalidateQueries({ queryKey: usersKey });
      notifications.show({ color: "green", title: "Role changed", message: `${u.username} is now ${ROLE_LABEL[u.role]} and was signed out.` });
    },
    onError: (e) => notifications.show({ color: "red", title: "Role not changed", message: e.message }),
  });

  if (users.isPending) return <Loader size="sm" />;
  if (!users.data) return <Alert color="red">{users.error?.message}</Alert>;

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Text className="eyebrow">Administration</Text>
          <Title order={1} size="h3">
            Users
          </Title>
        </div>
        <Button leftSection={<IconUserPlus size={16} />} onClick={() => setCreateOpen(true)} data-testid="open-create-user">
          Add user
        </Button>
      </Group>

      <Paper p="md">
        <Table.ScrollContainer minWidth={720}>
          <Table verticalSpacing="sm" data-testid="users-table">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Username</Table.Th>
                <Table.Th>Role</Table.Th>
                <Table.Th>Access</Table.Th>
                <Table.Th>Last sign-in</Table.Th>
                <Table.Th ta="right">Actions</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {users.data.map((u) => {
                const isMe = u.id === me?.id;
                const isAdmin = u.role === "ADMIN";
                return (
                  <Table.Tr key={u.id} data-testid={`user-row-${u.username}`} style={{ opacity: u.is_active ? 1 : 0.6 }}>
                    <Table.Td className="mono">
                      {u.username}
                      {isMe && (
                        <Text span size="xs" c="dimmed">
                          {" "}
                          (you)
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td>
                      {isAdmin || isMe || !u.is_active ? (
                        <Text size="sm">{ROLE_LABEL[u.role]}</Text>
                      ) : (
                        <Select
                          size="xs"
                          w={140}
                          data={ASSIGNABLE}
                          value={u.role}
                          allowDeselect={false}
                          aria-label={`Role for ${u.username}`}
                          onChange={(role) => role && role !== u.role && changeRole.mutate({ id: u.id, role })}
                          disabled={changeRole.isPending}
                        />
                      )}
                    </Table.Td>
                    <Table.Td>
                      <Badge radius="xs" variant="light" color={u.is_active ? "green" : "gray"} data-testid="user-access">
                        {u.is_active ? "Active" : "No access"}
                      </Badge>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm" c={u.last_login ? undefined : "dimmed"}>
                        {u.last_login ? new Date(u.last_login).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Never"}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Group gap="xs" justify="flex-end" wrap="nowrap">
                        <Button size="xs" variant="default" onClick={() => setResetFor(u)}>
                          Set password
                        </Button>
                        {!isMe && (
                          <Button
                            size="xs"
                            variant={u.is_active ? "light" : "default"}
                            color={u.is_active ? "red" : undefined}
                            onClick={() => setAccessFor(u)}
                          >
                            {u.is_active ? "Remove access" : "Restore access"}
                          </Button>
                        )}
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        <Text size="xs" c="dimmed" mt="sm">
          Users are never deleted, so the load and unload history always shows who did what. Remove access instead.
        </Text>
      </Paper>

      <CreateUserModal opened={createOpen} onClose={() => setCreateOpen(false)} />
      <ResetPasswordModal user={resetFor} onClose={() => setResetFor(null)} />
      <AccessModal user={accessFor} onClose={() => setAccessFor(null)} />
    </Stack>
  );
}
