import { Placeholder } from "./Placeholder";

export function ForbiddenPage() {
  return (
    <Placeholder eyebrow="Access" title="Not available for your role">
      Your account does not have access to this page. Ask an admin if you need it.
    </Placeholder>
  );
}
