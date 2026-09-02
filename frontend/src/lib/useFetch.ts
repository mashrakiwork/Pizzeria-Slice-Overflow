import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

export interface FetchState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

/** Minimal data-fetching hook: runs `fn` when `deps` change, tracking
 *  loading/error state and ignoring results from stale/unmounted requests. */
export function useFetch<T>(fn: () => Promise<T>, deps: unknown[] = []): FetchState<T> {
  const [state, setState] = useState<FetchState<T>>({
    data: null,
    loading: true,
    error: null,
  })

  useEffect(() => {
    let alive = true
    setState((s) => ({ ...s, loading: true, error: null }))
    fn()
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((err: Error) => alive && setState({ data: null, loading: false, error: err.message }))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return state
}

/**
 * `useFetch` for anything that comes back from our own API.
 *
 * Every payload the backend serves carries copy it translated itself - a
 * product name, a topping, a deal's title, the line names on an order - so the
 * response is only correct for the language that was asked for. The language
 * therefore belongs in the dependency list of *every* such fetch, exactly the
 * way a category filter or a search term does.
 *
 * That was being remembered one call site at a time, and the ones that forgot
 * are the reason switching to Hebrew left half a page in English until it was
 * reloaded: the builder's toppings, the pizza on it, and the order history all
 * kept whatever the first request happened to return. Folding it into a hook
 * makes it the default rather than something to remember, so a new screen
 * cannot reintroduce the bug by omission.
 *
 * Pass only the deps that are yours; the language is added here.
 */
export function useApiData<T>(fn: () => Promise<T>, deps: unknown[] = []): FetchState<T> {
  const { i18n } = useTranslation()
  // resolvedLanguage, not language: "he-IL" and "he" are the same catalogue and
  // the same Accept-Language, and refetching between them is a wasted round
  // trip for an identical payload.
  return useFetch(fn, [...deps, i18n.resolvedLanguage ?? i18n.language])
}
