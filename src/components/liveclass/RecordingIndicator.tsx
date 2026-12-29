export function RecordingIndicator() {
  return (
    <span role="status" className="flex items-center gap-1.5 rounded-full bg-bad px-2.5 py-0.5 text-xs font-semibold text-white">
      <span className="size-1.5 animate-pulse rounded-full bg-white" /> Recording
    </span>
  )
}
