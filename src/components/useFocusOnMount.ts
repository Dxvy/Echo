import { useEffect, useRef } from 'react';

// Moves focus to a screen's heading when it appears, so keyboard and screen reader users
// land on the new content instead of a button that no longer exists
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return ref;
}
