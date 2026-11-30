export default function Loading() {
  return (
    <main className="container-fx py-10">
      <div className="mb-6 flex items-center gap-3">
        <span className="fortress-mini-spin" aria-hidden />
        <div className="skeleton h-7 w-40" />
      </div>
      <div className="skeleton h-40 w-full rounded-3xl" />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="skeleton aspect-[4/5] w-full rounded-2xl" />
        ))}
      </div>
    </main>
  );
}
