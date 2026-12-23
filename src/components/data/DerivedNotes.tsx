interface Props {
  notes: string[] | null | undefined;
  label?: string;
}

/** API-supplied notes about derived columns, always rendered as plain text. */
export function DerivedNotes({ notes, label = "Derived column updates" }: Props) {
  const shown = (notes ?? []).filter((note) => note.trim().length > 0);
  if (shown.length === 0) return null;
  return (
    <ul className="space-y-1 text-xs text-muted-foreground" aria-label={label}>
      {shown.map((note, index) => <li key={index} className="break-words">{note}</li>)}
    </ul>
  );
}
