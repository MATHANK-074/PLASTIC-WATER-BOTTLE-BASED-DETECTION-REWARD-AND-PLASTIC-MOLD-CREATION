import TransactionsTable from "../components/dashboard/TransactionsTable";

export default function CollectionsPage({ searchQuery = "" }) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Collection Records
        </h1>
        <p className="text-sm text-slate-500">
          Verified bottle collection history stored in SQLite.
        </p>
      </div>

      <TransactionsTable globalSearch={searchQuery} />
    </div>
  );
}
