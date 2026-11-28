export default function Loading() {
  return (
    <main className="container-fx py-10">
      <div className="skeleton h-8 w-48" />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="skeleton aspect-[9/13] w-full" />
        ))}
      </div>
    </main>
  );
}
