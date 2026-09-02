import { Link } from 'react-router-dom'
import { ArrowBackIcon } from './Icons'

/**
 * "Back to X", with an arrow that points back in either language.
 *
 * Exists because the two of these in the app were both written by hand, and
 * both got it wrong in the same two ways: a literal "←", which points forward
 * on a right-to-left page, and on one of them a literal English label that no
 * amount of switching to Hebrew was ever going to translate.
 *
 * The arrow is a mirroring icon rather than a character, so the direction is a
 * property of the page rather than of the glyph someone happened to type, and
 * the label is always a translated string because there is nowhere here to put
 * an untranslated one.
 */
export default function BackLink({
  to,
  label,
  className = '',
}: {
  to: string
  /** An already-translated string. */
  label: string
  className?: string
}) {
  return (
    <Link
      to={to}
      className={`inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-cream ${className}`}
    >
      <ArrowBackIcon size={16} />
      {label}
    </Link>
  )
}
