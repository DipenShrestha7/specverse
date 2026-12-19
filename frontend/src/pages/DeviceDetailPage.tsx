import { Link, useParams } from 'react-router'

export default function DeviceDetailPage() {
  const { id } = useParams<{ id: string }>()

  return (
    <section className="space-y-4">
      <Link to="/" className="text-sm text-indigo-400 hover:text-indigo-300">
        &larr; Back to catalog
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight text-white">Device Detail</h1>
      <p className="text-zinc-400">
        Specs, Boost/Drop reactions, wishlist, and comments for{' '}
        <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">{id}</code>.
      </p>
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-8 text-center text-sm text-zinc-400">
        Device details will appear here.
      </div>
    </section>
  )
}
