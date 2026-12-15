/**
 * Shown when a screen crashes, instead of a blank page. Your data is safe: it
 * lives in the local database, and reloading usually fixes a passing glitch.
 */
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { Clapper, Wordmark } from '../components/brand/Brand.tsx';
import { Button } from '../components/ui/Button.tsx';
import { Callout } from '../components/ui/Card.tsx';
import { useI18n } from '../i18n/index.tsx';

function describe(error: unknown): string {
  if (isRouteErrorResponse(error)) return `${error.status} ${error.statusText}`;
  if (error instanceof Error) return error.message;
  return String(error);
}

export function RouteError() {
  const error = useRouteError();
  const { t } = useI18n();
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-5 p-6">
      <Wordmark />
      <Clapper size={80} />
      <h1 className="text-3xl">{t('Esta tela deu erro')}</h1>
      <p className="text-muted">
        {t(
          'Seus dados continuam salvos no banco local. Recarregar costuma resolver. Se o erro voltar, anote o que estava fazendo: a mensagem abaixo ajuda a encontrar a causa.',
        )}
      </p>
      <Callout tone="danger">
        <code className="font-mono break-words">{describe(error)}</code>
      </Callout>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" icon="refresh" onClick={() => window.location.reload()}>
          {t('Recarregar')}
        </Button>
        <Button icon="home" onClick={() => window.location.assign('/')}>
          {t('Ir para o Início')}
        </Button>
      </div>
    </main>
  );
}
