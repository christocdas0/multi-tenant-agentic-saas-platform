import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '@/store';
import { apiSlice } from '@/store/apiSlice';
import { logout } from '@/store/slices/authSlice';
import { clearTenant, clearTenantStatusMessage } from '@/store/slices/tenantSlice';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { CheckCircle2, LogOut, Globe, X } from 'lucide-react';

const LOCALES = [
  { code: 'en', label: 'EN' },
  { code: 'ar', label: 'عربي' },
  { code: 'zh', label: '中文' },
];

export default function Topbar() {
  const { t, i18n } = useTranslation();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const { activeTenant, statusMessage } = useAppSelector((s) => s.tenant);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const handleClearTenant = () => {
    dispatch(clearTenant());
    dispatch(apiSlice.util.resetApiState());
  };

  const handleLogout = () => {
    dispatch(logout());
    setIsLogoutModalOpen(false);
  };

  return (
    <header className="flex items-start justify-between border-b px-6 py-3">
      {/* Tenant badge */}
      <div className="min-w-0 text-sm font-medium text-muted-foreground">
        {activeTenant ? (
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-secondary px-3 py-1">{activeTenant.name}</span>
            <button
              type="button"
              onClick={handleClearTenant}
              className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              title="Clear tenant scope"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {statusMessage ? (
          <div className="mt-2 flex items-center gap-2 rounded-md bg-green-500/10 px-3 py-2 text-xs text-green-700">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{statusMessage}</span>
            <button
              type="button"
              onClick={() => dispatch(clearTenantStatusMessage())}
              className="rounded-full p-0.5 text-green-700/80 transition-colors hover:bg-green-500/10 hover:text-green-800"
              title="Dismiss tenant status message"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-4">
        {/* Language switcher */}
        <div className="flex items-center gap-1">
          <Globe className="h-4 w-4 text-muted-foreground" />
          {LOCALES.map((locale) => (
            <button
              key={locale.code}
              onClick={() => i18n.changeLanguage(locale.code)}
              className={`px-2 py-1 text-xs rounded transition-colors ${
                i18n.language === locale.code
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent'
              }`}
            >
              {locale.label}
            </button>
          ))}
        </div>

        {/* User info */}
        <span className="text-sm text-muted-foreground">
          {user?.firstName} ({user?.role})
        </span>

        <Button variant="ghost" size="icon" onClick={() => setIsLogoutModalOpen(true)} title={t('nav.logout')}>
          <LogOut className="h-4 w-4" />
        </Button>
      </div>

      <Modal
        open={isLogoutModalOpen}
        title="Confirm Logout"
        description="You will be signed out of the current session and redirected to the login page."
        onClose={() => setIsLogoutModalOpen(false)}
        className="max-w-md"
        footer={
          <>
            <Button type="button" variant="destructive" onClick={handleLogout}>
              Logout
            </Button>
            <Button type="button" variant="outline" onClick={() => setIsLogoutModalOpen(false)}>
              Cancel
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          If you have unsaved changes on this page, they will be lost after logout.
        </p>
      </Modal>
    </header>
  );
}
