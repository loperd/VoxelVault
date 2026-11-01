import { useContext, useEffect, useState } from 'react';
import type { AuthGateway } from '../../../application/ports/auth-gateway.ts';
import type { Navigation } from '../../../application/ports/navigation.ts';
import type { LinkNotice } from '../../../application/telegram-link-return.ts';
import { AccountContext } from './AccountContext.tsx';
import { Button } from './Button.tsx';
import { ScreenHeader } from './ScreenHeader.tsx';
import { SoundControl, type SoundPreference } from './SoundControl.tsx';

const NOTICES: Record<LinkNotice, string> = {
  linked: 'Telegram привязан',
  telegram_conflict: 'Этот Telegram уже привязан к другому аккаунту',
  session_expired: 'Сессия истекла, войдите заново',
  link_failed: 'Не удалось привязать, попробуйте ещё раз',
};

type Telegram = 'loading' | 'linked' | 'unlinked' | 'failed' | 'hidden';

export function SettingsScreen({
  auth,
  navigation,
  archiveCount,
  soundPreference,
  notice,
}: {
  readonly auth: AuthGateway;
  readonly navigation: Navigation;
  readonly archiveCount?: number;
  readonly soundPreference?: SoundPreference;
  readonly notice?: LinkNotice;
}) {
  const player = useContext(AccountContext)?.player;
  // Shown once: re-renders and the load below do not bring it back or drop it.
  const [shown] = useState(notice);
  const [telegram, setTelegram] = useState<Telegram>('loading');
  const [attempt, setAttempt] = useState(0);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setTelegram('loading');
    Promise.all([auth.providers(controller.signal), auth.linkedProviders(controller.signal)])
      .then(([available, linked]) =>
        setTelegram(
          !available.telegram ? 'hidden' : linked.includes('telegram') ? 'linked' : 'unlinked',
        ),
      )
      .catch(() => {
        if (!controller.signal.aborted) setTelegram('failed');
      });
    return () => controller.abort();
  }, [auth, attempt]);
  return (
    <main className="page-shell inventory settings-screen">
      <div className="inventory__content page-container">
        <ScreenHeader
          navigation={navigation}
          archiveCount={archiveCount}
          soundPreference={soundPreference}
        />
        <div className="inventory__intro">
          <div>
            <h1>Настройки</h1>
          </div>
        </div>
        {shown && (
          <p
            role={shown === 'linked' ? 'status' : 'alert'}
            className="settings-screen__notice"
            data-tone={shown === 'linked' ? 'ok' : 'error'}
          >
            {NOTICES[shown]}
          </p>
        )}
        <div className="settings-screen__sections">
          {player && (
            <section className="settings-card" aria-labelledby="settings-profile">
              <h2 id="settings-profile">Профиль</h2>
              <dl className="settings-card__facts">
                <dt>Имя</dt>
                <dd>{player.displayName}</dd>
                <dt>Логин</dt>
                <dd>@{player.handle}</dd>
                {player.roles.length > 0 && (
                  <>
                    <dt>Роли</dt>
                    <dd>{player.roles.join(', ')}</dd>
                  </>
                )}
              </dl>
            </section>
          )}
          {soundPreference && (
            <section className="settings-card" aria-labelledby="settings-sound">
              <h2 id="settings-sound">Звук</h2>
              <SoundControl preference={soundPreference} />
            </section>
          )}
          {telegram !== 'hidden' && (
            <section
              className="settings-card"
              aria-labelledby="settings-telegram"
              aria-busy={telegram === 'loading'}
            >
              <h2 id="settings-telegram">Telegram</h2>
              {telegram === 'loading' && <p role="status">Загружаем…</p>}
              {telegram === 'linked' && <p>Привязан</p>}
              {telegram === 'unlinked' && (
                <>
                  <p>Привяжите Telegram, чтобы входить в этот аккаунт и через него.</p>
                  <Button
                    disabled={leaving}
                    onClick={() => {
                      setLeaving(true);
                      window.location.assign(`${auth.telegramLinkUrl}?next=/`);
                    }}
                  >
                    Привязать Telegram
                  </Button>
                </>
              )}
              {telegram === 'failed' && (
                <>
                  <p role="alert">Не удалось узнать, привязан ли Telegram.</p>
                  <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                    Повторить
                  </Button>
                </>
              )}
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
