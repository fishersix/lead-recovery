import { AlertCircle, Inbox, Lock, RefreshCw } from 'lucide-react';

export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return (
    <div
      className="divide-y divide-slate-200 dark:divide-slate-800"
      aria-busy="true"
      aria-label="Loading content"
    >
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="flex h-12 items-center justify-between gap-4 px-4"
        >
          <div className="h-3.5 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="hidden h-3.5 w-56 animate-pulse rounded bg-slate-200 dark:bg-slate-800 sm:block" />
          <div className="h-3.5 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <Inbox className="mb-3 h-7 w-7 text-slate-400 dark:text-slate-500" />
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
        {description}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function ErrorNotice({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-4 rounded-lg border border-red-200 bg-red-50/70 px-5 py-4 text-sm text-red-900 sm:flex-row sm:items-center dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
        <span>{message}</span>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200 dark:hover:bg-red-900/50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function AccessDeniedState({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-6 py-12 text-center dark:border-amber-900/60 dark:bg-amber-950/20">
      <Lock className="mx-auto mb-3 h-7 w-7 text-amber-700 dark:text-amber-400" />
      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-lg text-sm text-slate-700 dark:text-slate-300">
        {message}
      </p>
    </div>
  );
}
