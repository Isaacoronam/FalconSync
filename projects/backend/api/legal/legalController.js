import {
  acceptCurrentDocuments,
  getLegalStatus,
  getPublishedDocument,
  getPublishedDocuments,
} from '../../microservices/legal/legalService.js';
import { HttpError } from '../../helpers/HttpError.js';

export async function listLegalDocuments(_request, response) {
  const documents = await getPublishedDocuments();

  response.set('Cache-Control', 'public, max-age=300');
  response.json({ data: { documents } });
}

export async function getLegalDocument(request, response) {
  const document = await getPublishedDocument(request.params.slug);

  response.set('Cache-Control', 'public, max-age=300');
  response.json({ data: { document } });
}

export async function getMyLegalStatus(request, response) {
  const legal = await getLegalStatus(request.user);

  response.json({ data: { legal } });
}

export async function acceptLegalDocuments(request, response) {
  const body = request.body ?? {};

  if (
    typeof body.termsVersion !== 'string' ||
    typeof body.privacyVersion !== 'string'
  ) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Los datos enviados no son válidos',
      ['Las versiones de los documentos son obligatorias'],
    );
  }

  const result = await acceptCurrentDocuments({
    user: request.user,
    acceptedTerms: body.acceptedTerms === true,
    acceptedPrivacy: body.acceptedPrivacy === true,
    termsVersion: body.termsVersion,
    privacyVersion: body.privacyVersion,
    request,
    method: 'reconsent',
  });

  const legal = await getLegalStatus(request.user);

  response.json({
    data: {
      legal,
      consent: {
        acceptedAt: request.user.legalConsentAt,
        documents: result.documents.map((document) => ({
          slug: document.slug,
          version: document.version,
          contentHash: document.contentHash,
        })),
      },
    },
  });
}
