'use client';

import React from 'react';
import { getRouteTheme, isEasternThemeRoute, type AppRoute } from '../lib/routes.ts';
import { NavProvider, useNav } from './NavContext.tsx';
import { ThemeScope } from './ThemeScope.tsx';
import { SiteShell } from './SiteShell.tsx';
import { HomeView } from './HomeView.tsx';
import { ZiWeiView } from './ZiWeiView.tsx';
import { BaZiView } from './BaZiView.tsx';
import { WesternChartView } from './WesternChartView.tsx';
import { ZodiacView } from './ZodiacView.tsx';
import { TarotView } from './TarotView.tsx';
import { CrossSystemView } from './CrossSystemView.tsx';
import { JournalView } from './JournalView.tsx';
import { AdminKnowledgeView } from './AdminKnowledgeView.tsx';

function WorkspaceContent() {
  const { pathname } = useNav();
  const featureTheme = getRouteTheme(pathname);
  const showEasternToggle = isEasternThemeRoute(pathname);

  let view: React.ReactNode;
  switch (pathname) {
    case '/tu-vi':
      view = <ZiWeiView />;
      break;
    case '/bat-tu':
      view = <BaZiView />;
      break;
    case '/ban-do-sao':
      view = <WesternChartView />;
      break;
    case '/hoang-dao':
      view = <ZodiacView />;
      break;
    case '/tarot':
      view = <TarotView />;
      break;
    case '/so-sanh':
      view = <CrossSystemView />;
      break;
    case '/nhat-ky':
      view = <JournalView />;
      break;
    case '/admin':
      view = <AdminKnowledgeView />;
      break;
    case '/':
    default:
      view = <HomeView />;
      break;
  }

  return (
    <ThemeScope featureTheme={featureTheme}>
      <SiteShell showEasternToggle={showEasternToggle}>{view}</SiteShell>
    </ThemeScope>
  );
}

export function MinhKinhWorkspace({ initialPath }: { initialPath: AppRoute }) {
  return (
    <NavProvider initialPath={initialPath}>
      <WorkspaceContent />
    </NavProvider>
  );
}
