import { Outlet } from 'react-router-dom';
import { AnnouncementBar } from '../../components/layout/AnnouncementBar';
import { Header } from '../../components/layout/Header';
import { Footer } from '../../components/layout/Footer';
import { ToastContainer } from '../../components/feedback/ToastContainer';
import { CatalogLiveSync } from '../../components/common/CatalogLiveSync';

export function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FCFDFB] text-[#171B18]">
      <CatalogLiveSync />
      <AnnouncementBar />
      <Header />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <ToastContainer />
    </div>
  );
}
