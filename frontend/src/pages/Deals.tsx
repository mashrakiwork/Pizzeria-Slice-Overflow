import { useCallback, useEffect, useState } from 'react'
import DealCard from '../components/DealCard'
import { ErrorBox, SectionHeading, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import type { Deal } from '../lib/types'

export default function Deals() {
  const [deals, setDeals] = useState<Deal[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    try {
      setDeals(await api.deals())
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function refresh() {
    setRefreshing(true)
    try {
      setDeals((await api.refreshDeals()).filter((d) => d.is_active))
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <SectionHeading
        eyebrow="Save more"
        title="Active deals & offers"
        subtitle="Every offer here is live right now. Timers run down on their own and expired deals drop off by themselves."
      />

      {/* Offers expiring by themselves is the point of the engine, and the
       * reason a demo left alone for a week shows an empty page. This puts the
       * schedule back under the visitor's control without faking the engine. */}
      <div className="mt-6 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={refresh}
          disabled={refreshing}
          className="btn btn-secondary px-5 py-2.5 text-sm"
        >
          <span className={refreshing ? 'animate-spin-slow' : ''}>↻</span>
          {refreshing ? 'Rerolling…' : 'Refresh the deals'}
        </button>
        <p className="max-w-md text-center text-xs text-muted">
          Demo control. Reschedules the existing offers around right now. Nothing is
          created or deleted, and one stays upcoming and one expired.
        </p>
      </div>

      {error && <ErrorBox message={error} />}
      {deals === null && <Spinner />}

      {deals !== null &&
        (deals.length === 0 ? (
          <p className="py-16 text-center text-muted">
            No active deals right now. Hit refresh above to reroll the schedule.
          </p>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {deals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        ))}
    </div>
  )
}
