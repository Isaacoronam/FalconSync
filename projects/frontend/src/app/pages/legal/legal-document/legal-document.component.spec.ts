import { ViewportScroller } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, ParamMap, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { LegalDocument } from '../../../models/legal.model';
import { LegalService } from '../../../services/legal.service';
import { LegalDocumentComponent } from './legal-document.component';

function legalDocument(slug: LegalDocument['slug'], title: string): LegalDocument {
  return {
    id: `legal-${slug}`,
    slug,
    title,
    summary: `Resumen de ${title}.`,
    version: '1.0.0',
    effectiveAt: '2026-11-01T00:00:00.000Z',
    contentHash: 'a'.repeat(64),
    sections: [
      {
        heading: '1. Disposiciones',
        paragraphs: ['Contenido de prueba.'],
        items: [],
      },
    ],
    publishedAt: '2026-11-01T00:00:00.000Z',
  };
}

const documents = [
  legalDocument('terminos', 'Términos y Condiciones'),
  legalDocument('privacidad', 'Política de Privacidad'),
];

function titleText(fixture: ComponentFixture<LegalDocumentComponent>): string {
  return (fixture.nativeElement as HTMLElement).querySelector('#legal-title')?.textContent ?? '';
}

describe('LegalDocumentComponent', () => {
  let paramMap: BehaviorSubject<ParamMap>;
  let scrollToPosition: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    paramMap = new BehaviorSubject(convertToParamMap({ slug: 'terminos' }));
    scrollToPosition = vi.fn();

    await TestBed.configureTestingModule({
      imports: [LegalDocumentComponent],
      providers: [
        Title,
        provideRouter([]),
        {
          provide: ViewportScroller,
          useValue: { scrollToPosition },
        },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: paramMap.asObservable() },
        },
        {
          provide: LegalService,
          useValue: {
            documents: () => of({ data: { documents } }),
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    paramMap.complete();
  });

  it('actualiza el documento al cambiar el slug sin recrear el componente', () => {
    const fixture = TestBed.createComponent(LegalDocumentComponent);
    fixture.detectChanges();

    expect(titleText(fixture)).toContain('Términos y Condiciones');
    expect(TestBed.inject(Title).getTitle()).toBe('Términos y Condiciones | FALCONSYNC');

    paramMap.next(convertToParamMap({ slug: 'privacidad' }));
    fixture.detectChanges();

    expect(titleText(fixture)).toContain('Política de Privacidad');
    expect(TestBed.inject(Title).getTitle()).toBe('Política de Privacidad | FALCONSYNC');

    const activeLink = (fixture.nativeElement as HTMLElement).querySelector(
      '[aria-current="page"]',
    );
    expect(activeLink?.textContent).toContain('Política de Privacidad');
    expect(scrollToPosition).toHaveBeenCalledWith([0, 0]);
  });

  it('se recupera al navegar de un slug inexistente a uno válido', () => {
    const fixture = TestBed.createComponent(LegalDocumentComponent);
    fixture.detectChanges();

    paramMap.next(convertToParamMap({ slug: 'inexistente' }));
    fixture.detectChanges();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
    ).toContain('El documento legal solicitado no existe.');
    expect(TestBed.inject(Title).getTitle()).toBe('Documento no encontrado | FALCONSYNC');

    paramMap.next(convertToParamMap({ slug: 'terminos' }));
    fixture.detectChanges();

    expect(titleText(fixture)).toContain('Términos y Condiciones');
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')).toBeNull();
  });
});
