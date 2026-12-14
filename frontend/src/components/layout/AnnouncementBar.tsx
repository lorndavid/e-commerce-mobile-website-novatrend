import { Link } from 'react-router-dom';
import { Container } from '../common/Container';
import { useTranslation } from '../../hooks/useTranslation';

export function AnnouncementBar() {
  const { t } = useTranslation();

  return (
    <div className="bg-[#164A36] text-white">
      <Container className="flex h-8 items-center justify-between gap-4 text-[11px] tracking-[0.02em]">
        <p className="truncate font-normal text-white/95">
          {t.announcement.default}
        </p>
        <div className="hidden shrink-0 items-center gap-5 sm:flex">
          <span className="text-white/80">{t.announcement.authenticity}</span>
          <Link
            to="/track-order"
            className="font-medium text-white underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-white"
          >
            {t.announcement.trackOrder}
          </Link>
        </div>
      </Container>
    </div>
  );
}
