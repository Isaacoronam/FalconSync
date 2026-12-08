import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  UserAchievement,
  achievementBadgeImage,
  achievementCategoryLabel,
  categoryBadgeImage,
} from '../../../models/achievement.model';
import { CHIVITO } from '../../../services/utils/chivito';

type CelebrationPhase = 'enter-1' | 'hold-1' | 'exit-1' | 'enter-2' | 'hold-2' | 'complete';

const TIMELINE = {
  firstEntrance: 360,
  firstHold: 2400,
  firstExit: 300,
  gap: 180,
  secondEntrance: 360,
  secondHold: 2900,
} as const;

const PHASE_2_START =
  TIMELINE.firstEntrance + TIMELINE.firstHold + TIMELINE.firstExit + TIMELINE.gap;
const FINAL_PHASE_START = PHASE_2_START + TIMELINE.secondEntrance + TIMELINE.secondHold;

let nextCelebrationId = 0;
let nextCelebrationPose = 0;

const SOUND_PREFERENCE_KEY = 'falconsync.celebration-sound';
const BLEAT_VOLUME = 0.26;

@Component({
  selector: 'app-achievement-celebration',
  imports: [RouterLink],
  templateUrl: './achievement-celebration.component.html',
  styleUrl: './achievement-celebration.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AchievementCelebrationComponent implements OnInit, AfterViewInit, OnDestroy {
  readonly achievement = input.required<UserAchievement>();
  readonly locationTitle = input<string | null>(null);
  readonly closed = output<void>();

  private readonly poseIndex = nextCelebrationPose++;
  protected readonly firstPose =
    CHIVITO.celebrationPoses[this.poseIndex % CHIVITO.celebrationPoses.length];
  protected readonly secondPose =
    CHIVITO.celebrationPoses[(this.poseIndex + 1) % CHIVITO.celebrationPoses.length];
  protected readonly currentPose = computed(() => {
    const phase = this.phase();

    return phase === 'enter-2' || phase === 'hold-2' || phase === 'complete'
      ? this.secondPose
      : this.firstPose;
  });
  protected readonly chivitoBleat = CHIVITO.bleat;
  protected readonly confettiPieces = [0, 1, 2, 3, 4, 5, 6, 7];
  protected readonly titleId = `celebration-title-${++nextCelebrationId}`;
  protected readonly phase = signal<CelebrationPhase>('enter-1');
  protected readonly reducedMotion = signal(false);
  protected readonly soundEnabled = signal(true);
  protected readonly liveMessage = signal('');
  protected readonly confetti = signal(false);
  protected readonly badgeImageFailed = signal(false);

  protected readonly badgeImage = computed(() => achievementBadgeImage(this.achievement()));
  protected readonly badgeFallback = computed(() =>
    categoryBadgeImage(this.achievement().category),
  );
  protected readonly badgeSrc = computed(() =>
    this.badgeImageFailed() ? this.badgeFallback() : this.badgeImage(),
  );
  protected readonly categoryLabel = computed(() => achievementCategoryLabel(this.achievement()));
  protected readonly showSkip = computed(
    () => !this.reducedMotion() && this.phase() !== 'complete',
  );
  protected readonly showActions = computed(() => this.phase() === 'complete');
  protected readonly firstBubbleVisible = computed(
    () => this.phase() === 'enter-1' || this.phase() === 'hold-1',
  );
  protected readonly secondBubbleVisible = computed(
    () => this.phase() === 'enter-2' || this.phase() === 'hold-2' || this.phase() === 'complete',
  );
  protected readonly celebrationClasses = computed(
    () =>
      `celebration ${
        this.reducedMotion() ? 'celebration--reduced' : `celebration--${this.phase()}`
      }`,
  );

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly skipButton = viewChild<ElementRef<HTMLButtonElement>>('skipButton');
  private readonly safeAction = viewChild<ElementRef<HTMLButtonElement>>('safeAction');
  private readonly bleat = viewChild<ElementRef<HTMLAudioElement>>('bleat');
  private previousFocus: HTMLElement | null = null;
  private readonly timers = new Set<number>();

  ngOnInit(): void {
    if (typeof Image !== 'undefined') {
      for (const pose of CHIVITO.celebrationPoses) {
        const image = new Image();
        image.src = pose;
      }
    }

    this.soundEnabled.set(this.readSoundPreference());

    const query =
      typeof window === 'undefined'
        ? null
        : window.matchMedia?.('(prefers-reduced-motion: reduce)');

    this.reducedMotion.set(Boolean(query?.matches));

    if (this.reducedMotion()) {
      this.phase.set('complete');
      this.confetti.set(false);
      this.announceBadge();
      return;
    }

    this.startTimeline();
  }

  ngAfterViewInit(): void {
    this.previousFocus = document.activeElement as HTMLElement | null;

    queueMicrotask(() => {
      if (this.reducedMotion()) {
        this.safeAction()?.nativeElement.focus();
        return;
      }

      this.playBleat();
      this.skipButton()?.nativeElement.focus();
    });
  }

  ngOnDestroy(): void {
    this.clearTimers();
    this.stopBleat();
    this.previousFocus?.focus();
  }

  @HostListener('document:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }

    if (event.key !== 'Tab') {
      return;
    }

    const focusable = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
      ),
    ).filter(
      (element) => element.getClientRects().length > 0 && !element.hasAttribute('aria-hidden'),
    );

    if (focusable.length === 0) {
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  protected onBadgeError(): void {
    this.badgeImageFailed.set(true);
  }

  protected skipAnimation(): void {
    this.stopBleat();
    this.clearTimers();
    this.phase.set('complete');
    this.confetti.set(true);
    this.announceBadge();

    this.schedule(50, () => {
      this.safeAction()?.nativeElement.focus();
    });
  }

  protected toggleSound(): void {
    const enabled = !this.soundEnabled();
    this.soundEnabled.set(enabled);

    if (!enabled) {
      this.stopBleat();
    }

    try {
      window.localStorage.setItem(SOUND_PREFERENCE_KEY, enabled ? 'on' : 'off');
    } catch {
      // Si el navegador bloquea el almacenamiento, la preferencia dura la sesión.
    }
  }

  protected close(): void {
    this.stopBleat();
    this.closed.emit();
  }

  private startTimeline(): void {
    this.schedule(TIMELINE.firstEntrance, () => {
      this.phase.set('hold-1');
    });

    this.schedule(TIMELINE.firstEntrance + TIMELINE.firstHold, () => {
      this.phase.set('exit-1');
    });

    this.schedule(PHASE_2_START, () => {
      this.phase.set('enter-2');
      this.confetti.set(true);
      this.playBleat();
    });

    this.schedule(PHASE_2_START + TIMELINE.secondEntrance, () => {
      this.phase.set('hold-2');
      this.announceBadge();
    });

    this.schedule(FINAL_PHASE_START, () => {
      this.phase.set('complete');
      this.schedule(50, () => this.focusSafeActionIfAppropriate());
    });
  }

  private schedule(delay: number, action: () => void): void {
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      action();
    }, delay);

    this.timers.add(id);
  }

  private readSoundPreference(): boolean {
    try {
      return window.localStorage.getItem(SOUND_PREFERENCE_KEY) !== 'off';
    } catch {
      return true;
    }
  }

  private playBleat(): void {
    if (!this.soundEnabled() || this.reducedMotion()) {
      return;
    }

    const audio = this.bleat()?.nativeElement;

    if (!audio) {
      return;
    }

    audio.volume = BLEAT_VOLUME;

    try {
      audio.currentTime = 0;
    } catch {
      // Algunos navegadores no permiten rebobinar antes de cargar los metadatos.
    }

    const playback = audio.play();

    if (playback) {
      void playback.catch(() => undefined);
    }
  }

  private stopBleat(): void {
    const audio = this.bleat()?.nativeElement;

    if (!audio) {
      return;
    }

    audio.pause();

    try {
      audio.currentTime = 0;
    } catch {
      // Sin metadatos cargados no hay posición que reiniciar.
    }
  }

  private clearTimers(): void {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }

    this.timers.clear();
  }

  private announceBadge(): void {
    const place = this.locationTitle() ?? 'este lugar';
    this.liveMessage.set(`Has ganado la insignia ${this.achievement().name} por visitar ${place}.`);
  }

  private focusSafeActionIfAppropriate(): void {
    const active = document.activeElement as HTMLElement | null;

    if (!active || active === document.body || active === this.skipButton()?.nativeElement) {
      this.safeAction()?.nativeElement.focus();
    }
  }
}
