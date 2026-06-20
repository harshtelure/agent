import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserHistory } from 'history';
import { Redirect, Route, Router, Switch, useLocation, useHistory } from 'react-router-dom';
import { DragGhost, HistoryAdaptedRouter, useUuiServices, UuiContext } from '@epam/uui-core';
import { ErrorHandler } from '@epam/uui';
import { Modals, Snackbar } from '@epam/uui-components';
import { Menu } from './components/Menu';
import { ProjectSidebar } from './components/ProjectSidebar';
import { svc } from './services/api/epam-ui-core-services';
import { SelfServiceHomePage } from './pages/SelfServiceHomePage';
import { WorkflowPage } from './pages/WorkflowPage';
import { SSAdminPage } from './pages/SSAdminPage';
import { TracesPage } from './pages/TracesPage';
import { SettingsPage } from './pages/SettingsPage';
import { AuthPage } from './pages/AuthPage';
import { ProjectProvider, AuthProvider, AppModeProvider, ThemeProvider, useAuth } from './contexts';
import '@epam/uui-components/styles.css';
import '@epam/uui/styles.css';
import '@epam/assets/theme/theme_loveship_dark.scss';
import './index.scss';

const SelfServiceLayout: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  return (
    <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <ProjectSidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Switch>
          <Route exact path='/' component={SelfServiceHomePage} />
          <Route path='/workflow' component={WorkflowPage} />
          <Route path='/admin' component={SSAdminPage} />
          <Route path='/traces' component={TracesPage} />
          <Route path='/settings' component={SettingsPage} />
          <Redirect to='/' />
        </Switch>
      </div>
    </div>
  );
};

const AppShell: React.FC = () => {
  const location = useLocation();
  const history = useHistory();
  const { isAuthenticated, isLoading } = useAuth();

  const isAuthPage = location.pathname === '/login' || location.pathname === '/signup';

  useEffect(() => {
    if (!isLoading && !isAuthenticated && !isAuthPage) {
      history.push('/login');
    }
  }, [isAuthenticated, isLoading, isAuthPage, history]);

  return (
    <>
      <Route component={Menu} />
      <Switch>
        <Route exact path='/login' component={AuthPage} />
        <Route exact path='/signup' component={AuthPage} />
        <Route component={SelfServiceLayout} />
      </Switch>
    </>
  );
};

const history = createBrowserHistory({ basename: '/self-service' });
const router = new HistoryAdaptedRouter(history);

function UuiEnhancedApp() {
  const { services } = useUuiServices({ router });
  Object.assign(svc, services);
  return (
    <UuiContext value={services}>
      <ErrorHandler>
        <ThemeProvider>
          <AppModeProvider>
            <AuthProvider>
              <ProjectProvider>
                <Router history={history}>
                  <AppShell />
                </Router>
              </ProjectProvider>
            </AuthProvider>
          </AppModeProvider>
        </ThemeProvider>
        <Snackbar />
        <Modals />
        <DragGhost />
      </ErrorHandler>
    </UuiContext>
  );
}

function initApp() {
  const root = createRoot(window.document.getElementById('app_epam_ai') as Element);
  root.render(<UuiEnhancedApp />);
}

initApp();
