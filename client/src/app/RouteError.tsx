/**
 * Shown when a screen crashes, instead of a blank page. Your data is safe: it
 * lives in the local database, and reloading usually fixes a passing glitch.
 */
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { Clapper, Wordmark } from '../components/brand/Brand.tsx';
import { Button } from '../components/ui/Button.tsx';
import { Callout } from '../components/ui/Card.tsx';

function describe(error: unknown): string {
  if (isRouteErrorResponse(error)) return `${error.status} ${error.statusText}`;
  if (error instanceof Error) return error.message;
  return String(error);
}

export function RouteError() {
  const error = useRouteError();
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-5 p-6">
      <Wordmark />
      <Clapper size={80} />
      <p className="font-mono text-sm text-accent-text">CORTA! ALGO SAIU DO ROTEIRO</p>
      <h1 className="text-2xl font-bold">Esta tela deu erro</h1>
      <p className="text-muted">
        Seus dados continuam salvos no banco local. Recarregar costuma resolver. Se o erro voltar,
        anote o que estava fazendo: a mensagem abaixo ajuda a encontrar a causa.
      </p>
      <Callout tone="danger">
        <code className="font-mono break-words">{describe(error)}</code>
      </Callout>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" icon="refresh" onClick={() => window.location.reload()}>
          Recarregar
        </Button>
        <Button icon="home" onClick={() => window.location.assign('/')}>
          Ir para o Início
        </Button>
      </div>
    </main>
  );
}
