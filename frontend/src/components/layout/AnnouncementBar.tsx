import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { Container } from '../common/Container';
import { useTranslation } from '../../hooks/useTranslation';

export function AnnouncementBar() {
  const { t } = useTranslation();

  return (
    <div className="bg-[#103D2D] text-white">
      <Container className="flex min-h-[36px] flex-wrap items-center justify-between gap-2 py-1.5 text-[11px] tracking-wide">
        <p className="flex items-center gap-1.5 font-medium">
          <ShieldCheck className="h-3.5 w-3.5 text-[#F4F1E9]" aria-hidden="true" />
          <span>{t.announcement.default}</span>
        </p>
        <div className="hidden items-center gap-5 sm:flex">
          <span className="text-[#F4F1E9]/85">{t.announcement.authenticity}</span>
          <Link
            to="/track-order"
            className="underline decoration-white/40 underline-offset-4 transition-colors hover:text-[#F4F1E9]"
          >
            {t.announcement.trackOrder}
          </Link>
        </div>
      </Container>
    </div>
  );
}
