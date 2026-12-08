import {
  ContentCitation,
  ContentFields,
  ContentPerson,
  ContentProposalStatus,
} from '../../models/content.model';

export const CONTENT_STATUS_LABELS: Record<ContentProposalStatus, string> = {
  draft: 'Borrador',
  submitted: 'En revisión',
  approved: 'Aprobada',
  rejected: 'Rechazada',
};

export const CONTENT_FIELD_LABELS: Record<keyof ContentFields, string> = {
  historicalPeriod: 'Periodo histórico',
  historicalStory: 'Historia del lugar',
  whatIs: 'Qué es este lugar',
  interestingFacts: 'Datos de interés',
  visitorInfo: 'Información para visitantes',
  contentSources: 'Fuentes',
  contentCitations: 'Citas',
};

export function contentStatusBadgeClass(status: ContentProposalStatus): string {
  return `conservation-badge--${status}`;
}

export function contentAuthorName(person: ContentPerson | null): string {
  if (!person) {
    return 'Sin autor';
  }

  return `${person.name} ${person.surname}`.trim();
}

export function formatContentDate(value: string | null): string {
  if (!value) {
    return '—';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat('es-VE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function citationText(citation: ContentCitation): string {
  const parts = [citation.title];

  if (citation.author) {
    parts.push(citation.author);
  }

  if (citation.publisher) {
    parts.push(citation.publisher);
  }

  parts.push(citation.url);

  return parts.join(' · ');
}

export function contentFieldValue(value: ContentFields[keyof ContentFields]): string {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return '';
    }

    if (typeof value[0] === 'string') {
      return (value as string[]).join('\n');
    }

    return (value as ContentCitation[]).map(citationText).join('\n');
  }

  return value ?? '';
}
