export function LiveLoadingState({ label = 'جارٍ تحميل بيانات LIVE' }: { label?: string }) {
  return (
    <div className="space-y-3" role="status" aria-label={label}>
      <span className="sr-only">{label}</span>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => <div key={item} className="skeleton h-24 rounded-2xl" />)}
      </div>
      <div className="skeleton h-44 rounded-2xl" />
      <div className="skeleton h-52 rounded-2xl" />
    </div>
  );
}

export function LiveEmptyState({
  title = 'لا توجد بيانات للعرض',
  description = 'لم يتم تسجيل بيانات لهذه الشاشة في الفترة المحددة.'
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-gold-500/20 bg-white/[0.02] px-5 py-10 text-center">
      <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-gold-500/20 bg-gold-500/[0.07] text-lg text-gold-200" aria-hidden="true">—</span>
      <h3 className="mt-3 text-sm font-bold text-white/80">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-white/40">{description}</p>
    </div>
  );
}

export function LiveErrorState({
  title = 'تعذّر عرض البيانات',
  description,
  onRetry
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-red-400/20 bg-red-400/[0.045] px-5 py-6" role="alert">
      <p className="text-sm font-bold text-red-200">{title}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-red-100/65">{description}</p>
      {onRetry && (
        <button type="button" className="btn btn-ghost mt-3 h-8 px-3 text-xs" onClick={onRetry}>
          إعادة المحاولة
        </button>
      )}
    </div>
  );
}
