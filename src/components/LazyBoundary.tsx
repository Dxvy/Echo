import { Suspense, type ReactNode } from 'react';
import { useUpdateStore } from '../store/updateStore.ts';
import { ErrorBoundary } from './ErrorBoundary.tsx';

const reportChunkFailure = () => {
  useUpdateStore.getState().reportChunkFailure();
};

// For panels loaded with React.lazy: if their file cannot be loaded (typically after a new
// deployment), the screen underneath stays usable and the update banner asks for a reload.
export function LazyBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary fallback={null} onError={reportChunkFailure}>
      <Suspense fallback={null}>{children}</Suspense>
    </ErrorBoundary>
  );
}
