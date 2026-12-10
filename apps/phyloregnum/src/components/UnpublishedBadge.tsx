import { Badge } from "./Badge";

/**
 * Marks a name that is registered but not yet published: its registration number is temporary
 * and it is not established (Arts. 7.2, 8.1).
 */
export function UnpublishedBadge({ className }: { className?: string }) {
  return (
    <Badge
      tone="warning"
      className={className}
      title="Registered with a temporary number; publication not yet confirmed"
    >
      Not yet published
    </Badge>
  );
}
