// Small, original line icons shared by the app. The adjacent label conveys the action.
type IconName = "chevron-left" | "chevron-right" | "plus" | "play" | "list" | "history" | "dumbbell" | "plates" | "edit" | "calendar" | "check" | "rest" | "chevron-up" | "chevron-down" | "close" | "swap" | "image" | "video" | "chart";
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
    calendar: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M7 14h2m3 0h2m3 0h.01M7 17h2m3 0h2",
    check: "M5 12l5 5L20 7",
    rest: "M12 3a9 9 0 1 0 9 9 7.5 7.5 0 0 1-9-9Z",
    "chevron-up": "M6 15l6-6 6 6",
    "chevron-down": "M6 9l6 6 6-6",
    close: "M6 6l12 12M18 6L6 18",
    swap: "M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4",
    image: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm-1 12 5-5 4 4 3-3 4 4M15 8h.01",
    chart: "M4 19h16M5 16v-4m5 4V9m5 7V6m5 10V3",
    video: "M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm5 4 5 3-5 3z",
  };
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}><path d={paths[name]} /></svg>;
}
