import { useEffect, useRef } from 'react';

/** Returns a ref that holds the value from the latest committed render (read it in effects/callbacks). */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
