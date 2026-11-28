import { useState } from "react";
import { Alert, Button, Paper, PasswordInput, Stack, Text, TextInput, Title } from "@mantine/core";
import { useForm } from "@mantine/form";
import { IconBuildingWarehouse } from "@tabler/icons-react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../api/client";
import { FloorAnimation } from "../components/login/FloorAnimation";
import classes from "./LoginPage.module.css";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm({
    initialValues: { username: "", password: "" },
    validate: {
      username: (v) => (v.trim() ? null : "Enter your username"),
      password: (v) => (v ? null : "Enter your password"),
    },
  });

  if (user) return <Navigate to="/" replace />;

  const submit = form.onSubmit(async ({ username, password }) => {
    setError(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== "/login" ? from : "/", { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Sign-in failed. Try again.");
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <div className={classes.root}>
      <section className={classes.floor} aria-label="About this warehouse">
        <div className={classes.brand}>
          <span className={classes.mark}>
            <IconBuildingWarehouse size={18} stroke={2} />
          </span>
          Warehouse
          <small>SITE 01</small>
        </div>

        <div className={classes.scene}>
          <p className={classes.headline}>One shuttle, one transfer point, every pallet accounted for.</p>
          <FloorAnimation />
        </div>

        <div className={classes.facts}>
          <div>
            <b>24</b>
            <span>storage bays, one pallet each</span>
          </div>
          <div>
            <b>A1</b>
            <span>transfer point, in and out</span>
          </div>
          <div>
            <b>SH-01</b>
            <span>shuttle doing the moving</span>
          </div>
        </div>
      </section>

      <main className={classes.formSide}>
        <Paper p={{ base: "lg", sm: 36 }} className={classes.card} shadow="sm">
          <form onSubmit={submit} noValidate>
            <Stack gap="lg">
              <div>
                <Text className="eyebrow">Operations console</Text>
                <Title order={1} fz={30} mt={4}>
                  Sign in
                </Title>
                <Text size="sm" c="dimmed" mt={6}>
                  Use the account your administrator gave you.
                </Text>
              </div>
              {error && (
                <Alert color="red" variant="light" role="alert" data-testid="login-error">
                  {error}
                </Alert>
              )}
              <TextInput label="Username" size="md" autoComplete="username" autoFocus {...form.getInputProps("username")} />
              <PasswordInput label="Password" size="md" autoComplete="current-password" {...form.getInputProps("password")} />
              <Button type="submit" size="md" loading={submitting} fullWidth>
                Sign in
              </Button>
              <ul className={classes.roles} aria-label="What each role can do">
                <li>
                  <b>Technician</b> Loads and unloads pallets
                </li>
                <li>
                  <b>Auditor</b> Inspects stock and occupancy history
                </li>
                <li>
                  <b>Admin</b> Everything, plus user accounts
                </li>
              </ul>
            </Stack>
          </form>
        </Paper>
      </main>
    </div>
  );
}
