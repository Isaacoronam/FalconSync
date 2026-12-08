import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { MockInstance } from 'vitest';
import { UserAchievement } from '../../../models/achievement.model';
import { CHIVITO } from '../../../services/utils/chivito';
import { AchievementCelebrationComponent } from './achievement-celebration.component';

const achievement: UserAchievement = {
  id: 'achievement-1',
  type: 'location',
  sourceId: 'location-1',
  sourceSlug: 'catedral-de-coro',
  name: 'Catedral de Coro',
  description: 'Sello de visita al patrimonio de Santa Ana de Coro.',
  image: null,
  category: 'religious',
  awardedAt: '2026-11-25T12:00:00.000Z',
  sourceActive: true,
};

describe('AchievementCelebrationComponent', () => {
  let fixture: ComponentFixture<AchievementCelebrationComponent>;
  let playMock: MockInstance<() => Promise<void>>;
  let pauseMock: MockInstance<() => void>;

  beforeEach(async () => {
    vi.useFakeTimers();
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
      clear: () => store.clear(),
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      get length() {
        return store.size;
      },
    });
    playMock = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    pauseMock = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);

    await TestBed.configureTestingModule({
      imports: [AchievementCelebrationComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(AchievementCelebrationComponent);
    fixture.componentRef.setInput('achievement', achievement);
    fixture.componentRef.setInput('locationTitle', 'Catedral de Coro');
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function celebration(): HTMLElement {
    return root().querySelector('.celebration') as HTMLElement;
  }

  it('abre el diálogo con Chivito y la insignia propia del POI', () => {
    const dialog = root().querySelector('[role="dialog"]');

    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(root().textContent).toContain('¡Felicidades! ¡Lo lograste!');
    expect(root().querySelector('.celebration__chivito')).not.toBeNull();
    expect(root().querySelector('.celebration__badge-image')?.getAttribute('src')).toContain(
      'images/badges/pois/catedral-de-coro.png',
    );
  });

  it('alterna la pose de Chivito entre la felicitación y la insignia', () => {
    const image = root().querySelector('.celebration__chivito') as HTMLImageElement;
    const firstPose = image.getAttribute('src');

    expect(CHIVITO.celebrationPoses).toContain(firstPose);

    vi.advanceTimersByTime(360 + 2400 + 300 + 180 + 360);
    fixture.detectChanges();

    expect(image.getAttribute('src')).not.toBe(firstPose);
    expect(CHIVITO.celebrationPoses).toContain(image.getAttribute('src'));
  });

  it('reproduce el balido suave al aparecer y al revelar la insignia', () => {
    const audio = root().querySelector('audio') as HTMLAudioElement;

    expect(playMock).toHaveBeenCalledTimes(1);
    expect(audio.getAttribute('src')).toContain('audio/chivito-bleat.wav');
    expect(audio.volume).toBeCloseTo(0.26);

    vi.advanceTimersByTime(360 + 2400 + 300 + 180);
    fixture.detectChanges();

    expect(playMock).toHaveBeenCalledTimes(2);
  });

  it('permite silenciar el sonido y recuerda la preferencia', () => {
    const sound = root().querySelector('.celebration__sound') as HTMLButtonElement;

    expect(sound.getAttribute('aria-pressed')).toBe('true');

    sound.click();
    fixture.detectChanges();

    expect(sound.getAttribute('aria-pressed')).toBe('false');
    expect(sound.getAttribute('aria-label')).toBe('Activar el sonido de Chivito');
    expect(window.localStorage.getItem('falconsync.celebration-sound')).toBe('off');
    expect(pauseMock).toHaveBeenCalled();

    vi.advanceTimersByTime(360 + 2400 + 300 + 180);
    fixture.detectChanges();

    expect(playMock).toHaveBeenCalledTimes(1);
  });

  it('inicia silenciado si la preferencia guardada está desactivada', async () => {
    window.localStorage.setItem('falconsync.celebration-sound', 'off');
    fixture.destroy();
    playMock.mockClear();

    fixture = TestBed.createComponent(AchievementCelebrationComponent);
    fixture.componentRef.setInput('achievement', achievement);
    fixture.componentRef.setInput('locationTitle', 'Catedral de Coro');
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();

    const sound = root().querySelector('.celebration__sound') as HTMLButtonElement;

    expect(sound.getAttribute('aria-pressed')).toBe('false');
    expect(playMock).not.toHaveBeenCalled();
  });

  it('avanza de la felicitación a la insignia y termina con las acciones', () => {
    expect(celebration().className).toContain('celebration--enter-1');

    vi.advanceTimersByTime(360);
    fixture.detectChanges();
    expect(celebration().className).toContain('celebration--hold-1');

    vi.advanceTimersByTime(2400 + 300 + 180 + 360);
    fixture.detectChanges();
    expect(celebration().className).toContain('celebration--hold-2');
    expect(root().textContent).toContain('¡Has ganado una insignia!');
    expect(root().textContent).toContain('Lugar visitado: Catedral de Coro');

    vi.advanceTimersByTime(2900);
    fixture.detectChanges();
    expect(celebration().className).toContain('celebration--complete');
    expect(root().querySelector('.celebration__actions.is-visible')).not.toBeNull();
  });

  it('permite saltar la animación y deja la insignia y las acciones visibles', () => {
    const skip = Array.from(root().querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Saltar animación'),
    );

    skip?.click();
    fixture.detectChanges();

    expect(celebration().className).toContain('celebration--complete');
    expect(root().querySelector('.celebration__actions.is-visible')).not.toBeNull();
    expect(root().textContent).toContain('Has ganado la insignia Catedral de Coro');
  });

  it('cierra con el botón de continuar y emite el evento', () => {
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);

    const button = Array.from(root().querySelectorAll('button')).find((item) =>
      item.textContent?.includes('Seguir explorando'),
    );
    button?.click();

    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('cierra con Escape y con el fondo, pero no al pulsar el contenido', () => {
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);

    const content = celebration();
    content.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(closed).not.toHaveBeenCalled();

    const backdrop = root().querySelector('.celebration-backdrop') as HTMLElement;
    backdrop.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(closed).toHaveBeenCalledTimes(1);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(closed).toHaveBeenCalledTimes(2);
  });

  it('enfoca Saltar animación al abrir y la acción segura al terminar', async () => {
    expect(document.activeElement?.textContent).toContain('Saltar animación');

    vi.advanceTimersByTime(6500);
    fixture.detectChanges();
    await Promise.resolve();
    vi.advanceTimersByTime(50);
    fixture.detectChanges();
    await Promise.resolve();

    expect(document.activeElement?.textContent).toContain('Seguir explorando');
  });

  it('usa el medallón de categoría si la insignia propia falla', () => {
    const image = root().querySelector('.celebration__badge-image') as HTMLImageElement;
    image.dispatchEvent(new Event('error'));

    fixture.detectChanges();

    expect(image.getAttribute('src')).toContain('images/badges/religious.svg');
  });

  it('con movimiento reducido muestra el estado final sin esperar la animación', async () => {
    fixture.destroy();
    vi.useRealTimers();
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
      })),
    );
    vi.useFakeTimers();

    fixture = TestBed.createComponent(AchievementCelebrationComponent);
    fixture.componentRef.setInput('achievement', achievement);
    fixture.componentRef.setInput('locationTitle', 'Catedral de Coro');
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();

    expect(celebration().className).toContain('celebration--reduced');
    expect(root().textContent).toContain('¡Felicidades! ¡Lo lograste!');
    expect(root().textContent).toContain('¡Has ganado una insignia!');
    expect(root().querySelector('.celebration__actions.is-visible')).not.toBeNull();
    expect(
      Array.from(root().querySelectorAll('button')).some((button) =>
        button.textContent?.includes('Saltar animación'),
      ),
    ).toBe(false);
  });
});
