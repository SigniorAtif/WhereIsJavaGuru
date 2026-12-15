import { colorOf } from "@/lib/colors";

export function Handle({ name, tag, className }: { name: string; tag: string; className?: string }) {
  return (
    <span className={className}>
      {name}
      <span className="font-mono text-mid">#{tag}</span>
    </span>
  );
}

export function Avatar({
  person,
  size = 32,
  ring = false,
}: {
  person: { id: string; name: string; color: number; isMe?: boolean };
  size?: number;
  ring?: boolean;
}) {
  const c = colorOf(person);
  return (
    <span
      className="relative inline-grid shrink-0 place-items-center rounded-full border font-medium"
      style={{ width: size, height: size, borderColor: c, color: c, fontSize: size * 0.4 }}
      aria-hidden
    >
      {person.name.slice(0, 1).toUpperCase()}
      {ring && (
        <span
          className="absolute inset-0 rounded-full"
          style={{ background: c, animation: "ping-soft 2.2s ease-out infinite", opacity: 0.4 }}
        />
      )}
    </span>
  );
}
