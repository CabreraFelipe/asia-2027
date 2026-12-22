// Small, original line icons shared by the app. The adjacent label conveys the action.
type IconName = "chevron-left" | "chevron-right" | "plus" | "play" | "list" | "history" | "dumbbell" | "plates" | "edit";
export function AppIcon({ name, className = "" }: { name: IconName; className?: string }) {
  const paths: Record<IconName, string> = {
    "chevron-left": "M15 6l-6 6 6 6",
    "chevron-right": "M9 6l6 6-6 6",
    plus: "M12 5v14M5 12h14",
    play: "M9 5.5l10 6.5-10 6.5z",
    list: "M9 5h11M9 12h11M9 19h11M4 5h.01M4 12h.01M4 19h.01",
    history: "M3 12a9 9 0 1 1 3 6.7M3 5v7h7M12 7v5l4 2",
    dumbbell: "M2 12h3m14 0h3M5 8v8h3V8H5Zm11 0v8h3V8h-3ZM8 12h8",
    plates: "M3 12h18M6 6v12h3V6H6Zm9 0v12h3V6h-3Z",
    edit: "M5 19l4-.8L19 8l-4-4L5 14l-1 5zM13 6l4 4",
  };
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}><path d={paths[name]} /></svg>;
}
