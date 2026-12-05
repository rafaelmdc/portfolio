/** A two-part badge: `key value`. */
export default function Badge({ k, v }: { k: string; v: string }) {
  return (
    <span className="badge">
      <span>{k}</span>
      <span>{v}</span>
    </span>
  );
}
