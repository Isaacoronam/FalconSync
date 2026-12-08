import { formatContentDate } from './content-labels';
import {
  HistoricalReportCategory,
  HistoricalReportPerson,
  HistoricalReportPriority,
  HistoricalReportSourceRef,
  HistoricalReportStatus,
} from '../../models/historical-report.model';

export const HISTORICAL_REPORT_CATEGORY_LABELS: Record<HistoricalReportCategory, string> = {
  missing_source: 'Fuente faltante',
  date: 'Fecha',
  attribution: 'Atribución',
  rights: 'Derechos',
  classification: 'Clasificación',
  other: 'Otra',
};

export const HISTORICAL_REPORT_STATUS_LABELS: Record<HistoricalReportStatus, string> = {
  open: 'Abierto',
  accepted: 'Aceptado',
  rejected: 'Rechazado',
  resolved: 'Resuelto',
};

export const HISTORICAL_REPORT_PRIORITY_LABELS: Record<HistoricalReportPriority, string> = {
  low: 'Baja',
  normal: 'Normal',
  high: 'Alta',
};

export function historicalReportCategoryLabel(category: HistoricalReportCategory): string {
  return HISTORICAL_REPORT_CATEGORY_LABELS[category];
}

export function historicalReportStatusLabel(status: HistoricalReportStatus): string {
  return HISTORICAL_REPORT_STATUS_LABELS[status];
}

export function historicalReportPriorityLabel(priority: HistoricalReportPriority): string {
  return HISTORICAL_REPORT_PRIORITY_LABELS[priority];
}

export function historicalReportStatusBadgeClass(status: HistoricalReportStatus): string {
  return `conservation-badge--${status}`;
}

export function historicalReportPriorityBadgeClass(priority: HistoricalReportPriority): string {
  return `conservation-badge--${priority === 'normal' ? 'medium' : priority}`;
}

export function historicalReportPersonName(person: HistoricalReportPerson | null): string {
  if (!person) {
    return 'Sin asignar';
  }

  return `${person.name} ${person.surname}`.trim();
}

export const formatHistoricalReportDate = formatContentDate;

export function historicalReportSourcesText(sources: HistoricalReportSourceRef[]): string {
  return sources.map((source) => `${source.title} | ${source.url}`).join('\n');
}

export function parseHistoricalReportSources(input: string): {
  sources: HistoricalReportSourceRef[];
  error: string | null;
} {
  const lines = input
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length > 5) {
    return { sources: [], error: 'El reporte admite hasta 5 fuentes de respaldo.' };
  }

  const sources: HistoricalReportSourceRef[] = [];

  for (const line of lines) {
    const separator = line.indexOf('|');
    const title = separator >= 0 ? line.slice(0, separator).trim() : 'Fuente de respaldo';
    const url = separator >= 0 ? line.slice(separator + 1).trim() : line;

    if (!title || !url) {
      return {
        sources: [],
        error: 'Cada fuente necesita un título y una URL, separados por «|».',
      };
    }

    if (!/^https?:\/\/[^\s]+$/iu.test(url)) {
      return { sources: [], error: 'Cada fuente necesita una URL http(s) válida.' };
    }

    sources.push({ title, url, author: '', publisher: '' });
  }

  return { sources, error: null };
}
