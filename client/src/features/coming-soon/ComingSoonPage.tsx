/**
 * Screens of later phases: what each will do and when. They stay out of the menu,
 * which has only what works today (docs/adr/0023), and are listed in /em-breve.
 */
import { Link } from 'react-router';
import { COMING_SOON } from '../../app/navigation.ts';
import { Clapper } from '../../components/brand/Brand.tsx';
import { Badge } from '../../components/ui/Card.tsx';
import { PageHeader, Strip } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { usePageTitle } from '../../lib/usePageTitle.ts';

export function ComingSoonIndexPage() {
  const { t } = useI18n();
  usePageTitle('Em breve');
  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader
        title={t('Em breve')}
        lead={t('O que ainda vai chegar. O menu mostra só o que já funciona.')}
      />
      <ul className="grid gap-2">
        {Object.entries(COMING_SOON).map(([path, page]) => (
          <Strip
            as="li"
            key={path}
            pending
            title={
              <Link to={path} className="inline-flex min-h-11 items-center">
                {t(page.title)}
              </Link>
            }
            detail={t(page.description)}
          />
        ))}
      </ul>
    </div>
  );
}

export function ComingSoonPage({ path }: { path: string }) {
  const page = COMING_SOON[path];
  const { t } = useI18n();
  usePageTitle(page?.title ?? 'Em breve');
  if (!page) return null;

  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader title={t(page.title)} lead={t(page.plain)}>
        <div className="flex flex-wrap gap-2">
          <Badge tone="accent">{t('chega na Fase {phase}', { phase: page.phase })}</Badge>
          <Badge tone="neutral">{t('serve a {result}', { result: t(page.serves) })}</Badge>
        </div>
      </PageHeader>

      <div className="flex flex-wrap items-start gap-6">
        <Clapper size={72} />
        <p className="min-w-0 flex-1 basis-64">{t(page.description)}</p>
      </div>

      {/* What the screen will have, as strips not yet shot: dashed, plain. */}
      <ul className="grid gap-2" aria-label={t('O que vem nesta tela')}>
        {page.items.map((item) => (
          <Strip as="li" key={item} pending title={t(item)} />
        ))}
      </ul>

      <p className="text-sm text-muted">
        {t('Enquanto isso, o seu plano já mostra as metas e as datas.')}{' '}
        <Link to="/roteiro">{t('Abrir o seu plano')}</Link>
      </p>
    </div>
  );
}
