/** Placeholder for screens of later phases: says what the screen will do and when. */
import { Link } from 'react-router';
import { COMING_SOON } from '../../app/navigation.ts';
import { Clapper } from '../../components/brand/Brand.tsx';
import { Badge, Card } from '../../components/ui/Card.tsx';
import { usePageTitle } from '../../lib/usePageTitle.ts';

export function ComingSoonPage({ path }: { path: string }) {
  const page = COMING_SOON[path];
  usePageTitle(page?.title ?? 'Em breve');
  if (!page) return null;

  return (
    <div className="max-w-3xl space-y-6">
      <header className="space-y-2">
        <p className="font-mono text-sm text-accent-text">EM PRODUÇÃO · FASE {page.phase}</p>
        <h1 className="text-3xl font-bold">
          {page.title} <span className="text-xl text-muted">· {page.plain}</span>
        </h1>
        <div className="flex flex-wrap gap-2">
          <Badge tone="accent">chega na Fase {page.phase}</Badge>
          <Badge tone="neutral">serve a {page.serves}</Badge>
        </div>
      </header>
      <Card className="flex flex-wrap items-start gap-6">
        <Clapper size={72} />
        <div className="min-w-0 flex-1 space-y-3">
          <p>{page.description}</p>
          <ul className="list-disc space-y-1 pl-5 text-muted">
            {page.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </Card>
      <p className="text-sm text-muted">
        Enquanto isso, o <Link to="/roteiro">seu roteiro</Link> já mostra as temporadas e os marcos
        com datas reais.
      </p>
    </div>
  );
}
