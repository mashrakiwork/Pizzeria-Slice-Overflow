import DealCard from '../components/DealCard'
import { ErrorBox, SectionHeading, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'

export default function Deals() {
  const { data: deals, loading, error } = useFetch(() => api.deals(), [])

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <SectionHeading
        eyebrow="Save more"
        title="Active deals & offers"
        subtitle="Every offer here is live right now. Timers update automatically and expired deals drop off on their own."
      />
      {error && <ErrorBox message={error} />}
      {loading && <Spinner />}
      {!loading && deals && (
        deals.length === 0 ? (
          <p className="py-16 text-center text-muted">No active deals right now — check back soon!</p>
        ) : (
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
            {deals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        )
      )}
    </div>
  )
}
