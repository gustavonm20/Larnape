// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakePerson, installFakeApi, renderApp } from '../../test/render.tsx';
import { OTHER_PROFILE, SAMPLE_PROFILE } from '../../test/sample.ts';
import { DEFAULT_RHYTHM } from '../../../../shared/domain/catalog.ts';
import type { OnboardingInput } from '../../../../shared/schemas/profile.ts';

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.textSize;
});

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });
const next = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Continuar' }));

describe('onboarding', () => {
  it('opens for the first person, with nothing pre-filled', async () => {
    installFakeApi();
    const { router } = renderApp('/roteiro');
    await heading('Quem é você');
    expect(router.state.location.pathname).toBe('/onboarding');
    expect((screen.getByLabelText('Como você quer ser chamado') as HTMLInputElement).value).toBe(
      '',
    );
    expect((screen.getByLabelText('Curso') as HTMLInputElement).value).toBe('');
  });

  it('does not move on while a step has errors, and says what to fix', async () => {
    installFakeApi();
    const user = userEvent.setup();
    renderApp('/onboarding');
    await heading('Quem é você');

    await next(user);
    const summary = screen.getByRole('alert');
    expect(summary.textContent).toContain('Diga como você quer ser chamado.');
    expect(summary.textContent).toContain('Informe o curso.');
    expect(document.activeElement).toBe(summary);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Quem é você');
  });

  it('adapts to an intern and generates the plan, using the keyboard', async () => {
    const { calls } = installFakeApi();
    const user = userEvent.setup();
    renderApp('/onboarding');
    await heading('Quem é você');

    await user.click(screen.getByLabelText('Como você quer ser chamado'));
    await user.keyboard('Gus');
    await user.type(screen.getByLabelText('Curso'), 'ADS');
    fireEvent.change(screen.getByLabelText('Formatura prevista'), {
      target: { value: '2027-12' },
    });
    // The internship fields only appear for an intern.
    expect(screen.queryByLabelText('Início do estágio')).toBeNull();
    await user.click(screen.getByRole('radio', { name: /^Estágio/ }));
    // While the year is being typed, the browser sends dates like "0204-08-03": no crash.
    fireEvent.change(screen.getByLabelText('Início do estágio'), {
      target: { value: '0204-08-03' },
    });
    fireEvent.change(screen.getByLabelText('Início do estágio'), {
      target: { value: '2026-08-03' },
    });
    await user.type(screen.getByLabelText('Horas de estágio por semana'), '30');
    await user.selectOptions(screen.getByLabelText('Área do estágio'), 'helpdesk');
    // The deadline rule appears with the person's own dates.
    expect(screen.getByText(/limite de 2 anos/)).toBeTruthy();
    // Enter in a text field moves on (a select does not submit forms).
    await user.click(screen.getByLabelText('Horas de estágio por semana'));
    await user.keyboard('{Enter}');

    await heading('Para onde você quer ir');
    await user.click(screen.getByRole('radio', { name: 'Ser efetivado no estágio' }));
    await user.click(screen.getByRole('checkbox', { name: 'HelpDesk e suporte' }));
    await next(user);

    await heading('Seu ponto de partida');
    await user.selectOptions(screen.getByLabelText('Redes (TCP/IP, DNS, sub-redes)'), '1');
    await next(user);

    await heading('Do seu jeito');
    // Asking for larger text changes the app right away.
    await user.click(screen.getByRole('checkbox', { name: /Texto maior/ }));
    expect(document.documentElement.dataset.textSize).toBe('large');
    await next(user);

    await heading('Seu tempo');
    await next(user);

    await heading('Seu plano');
    expect(await screen.findByText('Temporada 1: Teste s1')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Seu foco, em ordem' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Confirmar e começar' }));

    // After saving, the app opens the generated roteiro of the new person.
    expect(await screen.findByText(/As datas são um ritmo sugerido/)).toBeTruthy();
    const saved = calls.find((c) => c.method === 'POST' && c.path === '/api/people');
    const body = saved?.body as OnboardingInput;
    expect(body.profile).toMatchObject({
      displayName: 'Gus',
      workStatus: 'internship',
      internshipStart: '2026-08-03',
      workArea: 'helpdesk',
      mainGoal: 'get-hired',
      skills: { networking: 1 },
    });
    expect(body.settings.textSize).toBe('large');
    expect(body.settings.rhythm).not.toEqual(DEFAULT_RHYTHM);
    expect(localStorage.getItem('larnape:person')).toBe('1');
    expect(localStorage.getItem('larnape:onboarding-draft')).toBeNull();
  });

  it('works for someone with a theme outside tech, without asking about internships', async () => {
    installFakeApi();
    const user = userEvent.setup();
    renderApp('/onboarding');
    await heading('Quem é você');

    await user.type(screen.getByLabelText('Como você quer ser chamado'), 'Bia');
    await user.click(screen.getByRole('radio', { name: /Não estou estudando agora/ }));
    expect(screen.queryByLabelText('Curso')).toBeNull();
    await next(user);

    await heading('Para onde você quer ir');
    expect(screen.queryByRole('radio', { name: 'Ser efetivado no estágio' })).toBeNull();
    await user.click(screen.getByRole('checkbox', { name: 'Outro tema' }));
    await next(user);
    expect(screen.getByRole('alert').textContent).toContain('Conte qual é o seu tema.');
    await user.type(screen.getByLabelText('Qual é o seu tema?'), 'design de interfaces');
    await next(user);

    await heading('Seu ponto de partida');
    expect(screen.getByText('Seu tema, suas fontes')).toBeTruthy();
    for (const step of ['Do seu jeito', 'Seu tempo']) {
      await next(user);
      await heading(step);
    }
    await next(user);
    await heading('Seu plano');
    expect(await screen.findByText(/cobre carreiras em tecnologia/)).toBeTruthy();
    expect(screen.getByText('Fundamentos de design de interfaces')).toBeTruthy();
  });

  it('keeps the answers when the server is down and lets you try again', async () => {
    const api = installFakeApi();
    const user = userEvent.setup();
    const first = renderApp('/onboarding');
    await heading('Quem é você');
    await user.type(screen.getByLabelText('Como você quer ser chamado'), 'Bia');
    await user.click(screen.getByRole('radio', { name: /Não estou estudando agora/ }));
    await next(user);
    await heading('Para onde você quer ir');
    await user.click(screen.getByRole('checkbox', { name: 'Dados e BI' }));
    for (const step of ['Seu ponto de partida', 'Do seu jeito', 'Seu tempo']) {
      await next(user);
      await heading(step);
    }

    api.state.down = true;
    await next(user);
    await heading('Seu plano');
    const failure = await screen.findByRole('alert');
    expect(failure.textContent).toContain('O servidor local não respondeu');
    expect(failure.textContent).toContain('Suas respostas estão guardadas neste aparelho.');

    api.state.down = false;
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Temporada 1: Teste s1')).toBeTruthy();

    // Closing the tab and coming back resumes the same step with the same answers.
    first.unmount();
    renderApp('/onboarding');
    await heading('Seu plano');
    expect(screen.getByText('Continuando de onde você parou')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    await heading('Para onde você quer ir');
    expect((screen.getByRole('checkbox', { name: 'Dados e BI' }) as HTMLInputElement).checked).toBe(
      true,
    );
  });
});

describe('language', () => {
  it('switches the whole onboarding to English and keeps the choice for the new person', async () => {
    const { calls } = installFakeApi();
    const user = userEvent.setup();
    renderApp('/onboarding');
    await heading('Quem é você');

    await user.click(screen.getByRole('button', { name: 'English' }));
    expect(await heading('Who you are')).toBeTruthy();
    expect(document.documentElement.lang).toBe('en');

    // Validation messages follow the language too.
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('alert').textContent).toContain('Tell us what to call you.');

    await user.type(screen.getByLabelText('What should we call you'), 'Sam');
    await user.click(screen.getByRole('radio', { name: /I am not studying right now/ }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await heading('Where you want to go');
    await user.click(screen.getByRole('checkbox', { name: 'Data and BI' }));
    for (const step of ['Your starting point', 'Your way', 'Your time']) {
      await user.click(screen.getByRole('button', { name: 'Continue' }));
      await heading(step);
    }
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await heading('Your plan');
    expect(await screen.findByRole('heading', { name: 'Your focus, in order' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Confirm and start' }));

    const saved = calls.find((c) => c.method === 'POST' && c.path === '/api/people');
    expect((saved?.body as OnboardingInput).settings.language).toBe('en');
  });
});

describe('language when leaving', () => {
  it('gives the page back to the active person’s language after a cancelled onboarding', async () => {
    installFakeApi({ people: [fakePerson(1, SAMPLE_PROFILE)] });
    const user = userEvent.setup();
    renderApp('/onboarding');
    await heading('Quem é você');
    await user.click(screen.getByRole('button', { name: 'English' }));
    await heading('Who you are');
    expect(document.documentElement.lang).toBe('en');

    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    await heading('Pessoas neste Larnape');
    expect(document.documentElement.lang).toBe('pt-BR');
  });

  it('does not keep a blank English form as a draft', async () => {
    installFakeApi();
    const user = userEvent.setup();
    renderApp('/onboarding');
    await heading('Quem é você');
    await user.click(screen.getByRole('button', { name: 'English' }));
    await heading('Who you are');
    expect(localStorage.getItem('larnape:onboarding-draft')).toBeNull();
  });
});

describe('people', () => {
  it('asks who is studying when there are several people, then opens their space', async () => {
    installFakeApi({ people: [fakePerson(1, SAMPLE_PROFILE), fakePerson(2, OTHER_PROFILE)] });
    const user = userEvent.setup();
    const { router } = renderApp('/');
    await heading('Pessoas neste Larnape');
    expect(router.state.location.pathname).toBe('/pessoas');

    const list = screen.getByRole('list', { name: 'Pessoas' });
    await user.click(within(list).getByRole('button', { name: /Bia/ }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'O que você quer estudar hoje?' }),
    ).toBeTruthy();
    expect(localStorage.getItem('larnape:person')).toBe('2');
  });

  it('adds a person from the list, starting a blank onboarding', async () => {
    installFakeApi({ people: [fakePerson(1, SAMPLE_PROFILE)] });
    const user = userEvent.setup();
    renderApp('/pessoas');
    await heading('Pessoas neste Larnape');
    await user.click(screen.getByRole('link', { name: /Adicionar uma pessoa/ }));
    await heading('Quem é você');
    expect(screen.getByText('Uma nova pessoa no Larnape.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Cancelar' })).toBeTruthy();
  });
});
