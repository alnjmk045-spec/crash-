import { PageHero } from '@/components/PageHero';
import TopUpPanel from '@/components/TopUpPanel';

export const metadata = { title: 'شحن الرصيد' };

/**
 * The top-up screen keeps its own URL, and the same panel also lives as a tab
 * inside the wallet: one form, two doors, no second copy to drift.
 */
export default function TopUpPage() {
  return (
    <main>
      <PageHero
        title="شحن الرصيد"
        sub="اشحن نقاطك بفلوس عن طريق فودافون كاش أو إنستاباي. النقاط بتتحول بعد ما الإدارة تأكد إن المبلغ وصل."
      />
      <div className="container-fx py-6">
        <TopUpPanel />
      </div>
    </main>
  );
}
