/* Navigation inférieure mobile (Accueil, Rubriques, Recherche, Favoris, Menu) */
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bookmark, Grid, Home, Menu, Search } from 'lucide-react';
import { useEditorial } from '../../context/EditorialContext';

interface MobileBottomNavProps {
  onOpenSearch: () => void;
  onOpenMenu: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  onOpenSearch,
  onOpenMenu,
}) => {
  const { pathname } = useLocation();
  const { categories, texts } = useEditorial();
  const firstCategoryPath = categories[0]?.slug
    ? `/rubrique/${categories[0].slug}`
    : '/recherche';

  return (
    <nav
      aria-label={texts.utility.mobileNav}
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#FAF8F4]/95 dark:bg-[#0D1014]/95 backdrop-blur border-t border-[#E2DDD3] dark:border-[#262C36] grid grid-cols-5 text-[11px]"
    >
      <Link
        to="/"
        className={`flex flex-col items-center justify-center gap-0.5 ${
          pathname === '/' ? 'text-[#B91C1C] font-semibold' : 'text-[#57534E] dark:text-[#9CA3AF]'
        }`}
      >
        <Home className="w-4 h-4" />
        <span>{texts.nav.home}</span>
      </Link>
      <Link
        to={firstCategoryPath}
        className={`flex flex-col items-center justify-center gap-0.5 ${
          pathname.startsWith('/rubrique')
            ? 'text-[#B91C1C] font-semibold'
            : 'text-[#57534E] dark:text-[#9CA3AF]'
        }`}
      >
        <Grid className="w-4 h-4" />
        <span>{texts.nav.sections}</span>
      </Link>
      <button
        type="button"
        onClick={onOpenSearch}
        className="flex flex-col items-center justify-center gap-0.5 text-[#57534E] dark:text-[#9CA3AF]"
      >
        <Search className="w-4 h-4" />
        <span>{texts.nav.search}</span>
      </button>
      <Link
        to="/compte?tab=favoris"
        className={`flex flex-col items-center justify-center gap-0.5 ${
          pathname === '/compte'
            ? 'text-[#B91C1C] font-semibold'
            : 'text-[#57534E] dark:text-[#9CA3AF]'
        }`}
      >
        <Bookmark className="w-4 h-4" />
        <span>{texts.nav.favorites}</span>
      </Link>
      <button
        type="button"
        onClick={onOpenMenu}
        className="flex flex-col items-center justify-center gap-0.5 text-[#57534E] dark:text-[#9CA3AF]"
      >
        <Menu className="w-4 h-4" />
        <span>{texts.nav.menu}</span>
      </button>
    </nav>
  );
};
