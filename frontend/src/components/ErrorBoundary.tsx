import { Component, type ErrorInfo, type ReactNode } from 'react'

/**
 * Catches a render or lifecycle error and shows a recoverable screen.
 *
 * React unmounts the entire tree when an error escapes, so without a boundary
 * one throw anywhere leaves a completely blank page that a customer can only
 * escape by reloading. That happened for real: `crypto.randomUUID()` is
 * undefined outside a secure context, so adding to the basket over plain http
 * on a phone threw, and the storefront went white.
 *
 * The specific bug is fixed at its source (see lib/cart.tsx). This exists so
 * that the *next* one costs a visible message and a working button instead of
 * a dead page.
 *
 * A class, because error boundaries have no hook equivalent. Deliberately not
 * translated: it has to render even if i18n is what failed, so the copy is
 * bilingual and short rather than a `t()` call that could throw again.
 */
interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Left in on purpose. This is the only trace of a client-side crash that
    // reaches anyone, and the component stack is what makes it diagnosable.
    console.error('Unhandled UI error:', error, info.componentStack)
  }

  private reset = (): void => {
    this.setState({ error: null })
  }

  render(): ReactNode {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className="mx-auto flex min-h-[60svh] max-w-md flex-col items-center justify-center px-4 text-center">
        <div className="text-5xl">🍕</div>
        <h1 className="mt-4 font-display text-2xl font-bold text-cream">
          Something went wrong
        </h1>
        <p className="mt-1 font-display text-2xl font-bold text-cream" dir="rtl" lang="he">
          משהו השתבש
        </p>
        <p className="mt-3 text-sm text-muted">
          The page hit an error. Nothing was charged.
        </p>

        {import.meta.env.DEV && (
          <pre className="mt-4 max-w-full overflow-x-auto rounded-xl bg-raise p-3 text-start text-xs text-ember">
            {error.message}
          </pre>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={this.reset} className="btn btn-primary px-5 py-2.5">
            Try again
          </button>
          {/* A full document navigation, not a router link: whatever state led
            * here is in memory, and reloading is the one reliable way out. */}
          <a href="/menu" className="btn btn-secondary px-5 py-2.5">
            Menu
          </a>
        </div>
      </div>
    )
  }
}
