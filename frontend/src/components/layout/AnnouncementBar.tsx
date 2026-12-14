import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Container } from '../common/Container';
import { useTranslation } from '../../hooks/useTranslation';
import { productApi } from '../../services/product-api';

export function AnnouncementBar() {
  const { t, language } = useTranslation();
  const { data: homeData } = useQuery({
    queryKey: ['home'],
    queryFn: productApi.getHome,
    enabled: false,
  });

  const cmsText =
    language === 'km'
      ? homeData?.cms?.announcement_text_km?.trim() || homeData?.cms?.announcement_text?.trim()
      : homeData?.cms?.announcement_text?.trim();
  const bannerCopy = cmsText || t.announcement.default;

  return (
    <div className="bg-[#164A36] text-white">
      <Container className="flex h-8 items-center justify-between gap-4 text-[11px] tracking-[0.02em]">
        <p className="truncate font-normal text-white/95">
          {bannerCopy}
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
