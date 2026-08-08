import { z } from 'zod';
import { MAX_RAW_BYTES } from '../../types/message-source';

/**
 * Schéma de `AnalyzeRequest`, appliqué à l'entrée du service worker.
 *
 * Même raison que pour `parsing/schema.ts`, un cran plus haut : c'est une frontière, et une
 * frontière se garde. Le service worker écoutait `runtime.onMessage` et retypait ce qui arrivait —
 * `message as AnalyzeRequest` — sans rien vérifier. Le champ `origin` décide à lui seul d'une
 * écriture persistante dans le carnet de contacts ; le laisser à la confiance était le genre de
 * dette qui ne coûte rien jusqu'au jour où elle coûte tout.
 *
 * Rien d'extérieur ne peut atteindre ce canal aujourd'hui : le manifeste ne déclare pas
 * `externally_connectable`, et `runtime.onMessage` ne reçoit que les contextes de l'extension
 * elle-même — le vérifier reste plus court que de le démontrer à chaque relecture.
 *
 * `rawBinary` est plafonné à `MAX_RAW_BYTES` : une chaîne binaire vaut un caractère par octet, la
 * longueur est donc bien la taille du message. C'est la même borne que celle des sources, posée ici
 * une seconde fois — la première protège l'onglet, celle-ci protège le service worker si une source
 * future oubliait de la poser.
 */
export const analyzeRequestSchema = z.object({
  type: z.literal('analyze'),
  rawBinary: z.string().max(MAX_RAW_BYTES),
  /** Sert à apparier la réponse à la demande, et de clé de cache. Jamais interprétée. */
  messageKey: z.string().min(1).max(512),
  origin: z.enum(['webmail', 'import']),
});

export type ValidatedAnalyzeRequest = z.infer<typeof analyzeRequestSchema>;

/** La demande, ou `null` si ce n'en est pas une. Ne jette jamais : un message inconnu s'ignore. */
export function parseAnalyzeRequest(message: unknown): ValidatedAnalyzeRequest | null {
  const parsed = analyzeRequestSchema.safeParse(message);
  return parsed.success ? parsed.data : null;
}
