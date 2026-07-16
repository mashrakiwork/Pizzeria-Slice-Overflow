// Small shared building blocks for loading / error / empty states.

export function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-crust-deep border-t-tomato" />
    </div>
  )
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="mx-auto my-8 max-w-lg rounded-xl bg-tomato/10 p-4 text-center text-tomato-dark">
      <p className="font-semibold">Something went wrong</p>
      <p className="mt-1 text-sm">{message}</p>
      <p className="mt-2 text-xs text-ink-soft">Is the backend running on port 8000?</p>
    </div>
  )
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string
  title: string
  subtitle?: string
}) {
  return (
    <div className="text-center">
      {eyebrow && (
        <p className="text-sm font-semibold uppercase tracking-wider text-tomato">{eyebrow}</p>
      )}
      <h2 className="mt-1 font-display text-3xl font-bold sm:text-4xl">{title}</h2>
      {subtitle && <p className="mx-auto mt-2 max-w-xl text-ink-soft">{subtitle}</p>}
    </div>
  )
}
