/**
 * Protocole entre le content script et le service worker.
 *
 * Le content script récupère le brut — `view=om` exige le same-origin — et injecte l'interface.
 * Le service worker parse et, à partir de la phase 2, applique les règles. Ce découpage garde
 * `postal-mime` et le moteur hors du script injecté. Voir ADR 004, décision 2.
 *
 * Le brut voyage en **chaîne binaire**, un caractère par octet. `runtime.sendMessage` sérialise en
 * JSON : un `Uint8Array` y arriverait sous la forme d'un objet à clés numériques.
 */

export type AnalyzeRequest = {
  type: 'analyze';
  /** Message RFC 822 complet, en chaîne binaire. Voir `core/parsing/bytes.ts`. */
  rawBinary: string;
  messageKey: string;
};

/**
 * Ce que le service worker renvoie.
 *
 * Volontairement sans corps de message : rien de plus que ce que l'appelant doit afficher. La
 * phase 3 y ajoutera les textes pédagogiques, qui vivent dans `core/knowledge` et non ici.
 */
export type ParseSummary = {
  subject: string;
  fromDisplay: string | null;
  fromAddress: string | null;
  fromDomain: string | null;
  replyToDomains: string[];
  auth: { spf: string; dkim: string; dkimDomain: string | null; dmarc: string; arcCount: number };
  counts: {
    headers: number;
    received: number;
    links: number;
    hiddenLinks: number;
    attachments: number;
    images: number;
  };
  parseMs: number;
};

/** Un signal, réduit à ce qui s'affiche. */
export type FindingSummary = {
  ruleId: string;
  label: string;
  category: string;
  surface: string;
  severity: string;
  isCritical: boolean;
  evidence: Array<{ label: string; value: string }>;
};

export type AssessmentSummary = {
  /** `aucun` ne veut pas dire « sûr » : au mieux « aucun signal détecté » (§2.2). */
  level: string;
  score: number;
  hasCritical: boolean;
  byCategory: Record<string, number>;
  findings: FindingSummary[];
  failedRules: Array<{ ruleId: string; message: string }>;
  analysisMs: number;
};

export type AnalyzeResponse =
  | {
      type: 'parsed';
      messageKey: string;
      summary: ParseSummary;
      assessment: AssessmentSummary;
    }
  | { type: 'parse-error'; messageKey: string; message: string };

export type ExtensionMessage = AnalyzeRequest;
