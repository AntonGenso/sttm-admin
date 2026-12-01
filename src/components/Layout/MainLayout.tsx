import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "../../store/authStore";
import { logoutUser } from "../../api/auth";
import { LanguageSwitcher } from "../../uikit/LanguageSwitcher";
import { ProfileModal } from "../Profile/ProfileModal";
import { PasswordModal } from "../Password/PasswordModal";
import { changeMyPassword } from "../../api/profile";
import { LegalGate } from "../Legal/LegalGate";
import { ConsentGate } from "../Consent/ConsentGate";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  [
    "rounded-full px-4 py-1.5 text-lg font-medium tracking-wide transition-colors",
    isActive
      ? "bg-cyan-bright/15 text-cyan-bright"
      : "text-grey hover:text-white",
  ].join(" ");

export const MainLayout = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  // Админы школу не ведут — город и школа есть только у учителя.
  const isAdmin = useAuthStore((state) => state.hasRole("admin"));
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const setAuth = useAuthStore((state) => state.setAuth);

  const handleLogout = () => {
    // Best-effort: revoke the refresh token server-side before clearing local
    // state. We don't await it — logout should feel instant either way.
    const { refreshToken } = useAuthStore.getState();
    if (refreshToken) {
      void logoutUser(refreshToken).catch(() => {});
    }
    logout();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen w-full flex-col">
      <header className="sticky top-0 z-20 border-b border-cyan-bright/20 bg-[rgba(7,21,42,0.75)] backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-6 py-3">
          <div className="flex items-center gap-8">
            <span className="text-2xl font-bold tracking-widest text-cyan-bright">
              STTM<span className="text-white"> · ADMIN</span>
            </span>
            <nav className="flex items-center gap-2">
              <NavLink to="/" end className={navLinkClass}>
                {t("nav.home")}
              </NavLink>
              <NavLink to="/missions" className={navLinkClass}>
                {t("nav.missions")}
              </NavLink>
              <NavLink to="/tests" className={navLinkClass}>
                {t("nav.tests")}
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <LanguageSwitcher />
            {user && !isAdmin ? (
              <button
                onClick={() => setIsProfileOpen(true)}
                className="text-left text-lg text-grey transition-colors hover:text-white"
                title={t("profile.title")}
              >
                {user.name}
                <span className="ml-2 text-base text-cyan-bright/80">
                  {user.schoolName ?? t("profile.notSet")}
                </span>
              </button>
            ) : (
              user && <span className="text-lg text-grey">{user.name}</span>
            )}
            {user && (
              <button
                onClick={() => setIsPasswordOpen(true)}
                className="text-base text-grey transition-colors hover:text-white"
              >
                {t("password.change")}
              </button>
            )}
            <button
              onClick={handleLogout}
              className="rounded-full border border-cyan-bright/40 px-4 py-1.5 text-base text-cyan-bright transition-colors hover:bg-cyan-bright/10"
            >
              {t("auth.logout")}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-6 py-8">
        <Outlet />
      </main>

      {isProfileOpen && (
        <ProfileModal onClose={() => setIsProfileOpen(false)} />
      )}

      {isPasswordOpen && (
        <PasswordModal
          title={t("password.selfTitle")}
          askCurrent
          successMessage={t("password.selfDone")}
          submit={async (values) => {
            // Старый refresh-токен сервер уже отозвал — без новой пары панель
            // разлогинилась бы через 15 минут.
            const session = await changeMyPassword(values);
            setAuth(session.token, session.refreshToken, session.user);
          }}
          onClose={() => setIsPasswordOpen(false)}
        />
      )}

      {/* Поверх всего: пока согласие не дано, панелью пользоваться нельзя. */}
      <LegalGate />
      <ConsentGate onLogout={handleLogout} />
    </div>
  );
};
