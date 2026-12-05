/**
 * FORTRESS V4 route-level loading state.
 *
 * Same geometry as a real page (hero, stat row, card grid) drawn in gold-lit
 * glass skeletons, so the transition into content never jumps.
 */
export default function Loading() {
  return (
    <div className="container-fx py-6" role="status" aria-label="جارٍ التحميل">
      <div className="v4-surface overflow-hidden p-6 sm:p-9">
        <div className="flex items-center gap-3">
          <span className="v4-skel h-8 w-8 rounded-xl" />
          <span className="v4-skel h-3 w-32 rounded-full" />
        </div>
        <div className="mt-6 space-y-3">
          <span className="v4-skel block h-9 w-3/5 rounded-xl" />
          <span className="v4-skel block h-9 w-2/5 rounded-xl" />
        </div>
        <div className="mt-6 flex gap-2">
          <span className="v4-skel h-10 w-28 rounded-xl" />
          <span className="v4-skel h-10 w-28 rounded-xl" />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="v4-surface v4-surface--quiet p-4">
            <span className="v4-skel block h-3 w-16 rounded-full" />
            <span className="v4-skel mt-3 block h-6 w-20 rounded-lg" />
          </div>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="v4-surface v4-surface--quiet overflow-hidden p-2.5">
            <span className="v4-skel block aspect-[4/5] w-full" />
            <span className="v4-skel mt-2.5 block h-3 w-4/5 rounded-full" />
            <span className="v4-skel mt-1.5 block h-2.5 w-2/5 rounded-full" />
          </div>
        ))}
      </div>
      <span className="sr-only">FORTRESS</span>
    </div>
  );
}
