interface LoadingStateProps {
  label: string;
}

export function LoadingState({ label }: LoadingStateProps) {
  return (
    <p className="state-message" role="status" aria-live="polite">
      {label}
    </p>
  );
}
