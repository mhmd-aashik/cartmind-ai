export default function Loading() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-white px-6">
      <div className="flex flex-col items-center gap-4">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="typing-dot" />
          <span className="typing-dot" />
          <span className="typing-dot" />
        </div>
        <p className="text-sm text-neutral-500" role="status">
          Preparing your kitchen…
        </p>
      </div>
    </div>
  );
}
