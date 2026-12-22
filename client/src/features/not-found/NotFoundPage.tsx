import { Link } from 'react-router';
import { Clapper } from '../../components/brand/Brand.tsx';
import { PageHeader } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { usePageTitle } from '../../lib/usePageTitle.ts';

export function NotFoundPage() {
  usePageTitle('Página não encontrada');
  const { t } = useI18n();
  return (
    <div className="grid max-w-xl gap-6">
      <Clapper size={80} />
      <PageHeader title={t('Esta página não existe')} lead={t('O endereço pode ter mudado.')} />
      <p>
        <Link to="/" className="inline-flex min-h-11 items-center">
          {t('Voltar para o Início')}
        </Link>
      </p>
    </div>
  );
}
