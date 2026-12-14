import { Link } from 'react-router';
import { Clapper } from '../../components/brand/Brand.tsx';
import { usePageTitle } from '../../lib/usePageTitle.ts';

export function NotFoundPage() {
  usePageTitle('Página não encontrada');
  return (
    <div className="grid max-w-xl gap-4">
      <Clapper size={80} />
      <p className="font-mono text-sm text-accent-text">CENA CORTADA</p>
      <h1 className="text-3xl font-bold">Esta página não existe</h1>
      <p className="text-muted">
        O endereço pode ter mudado. Volte para o <Link to="/">Início</Link>.
      </p>
    </div>
  );
}
