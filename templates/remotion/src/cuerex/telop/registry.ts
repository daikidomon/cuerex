import registry from "./registry.json";
import type { TelopAnimation, TelopTemplate } from "../contracts";

/**
 * Human/AI discovery metadata for telop templates.
 *
 * `templates.tsx` owns rendering. This registry owns "what is this for?" so
 * catalogs, skills, and docs can stay navigable as the template count grows.
 */

export type TelopTemplateGenre =
  | "classic"
  | "business"
  | "news"
  | "variety"
  | "negative"
  | "cool"
  | "cute";

export interface TelopTemplateMeta {
  id: TelopTemplate;
  genre: TelopTemplateGenre;
  label: string;
  description: string;
  fontRole: string;
  suggestedAnimation: TelopAnimation;
  sampleText: string;
  useCases: string[];
  recommendedSe?: string[];
}

export const TELOP_GENRE_LABELS = registry.genres as Record<TelopTemplateGenre, string>;

export const TELOP_TEMPLATE_REGISTRY =
  registry.templates as TelopTemplateMeta[];

export const TELOP_TEMPLATE_BY_ID = Object.fromEntries(
  TELOP_TEMPLATE_REGISTRY.map((item) => [item.id, item]),
) as Record<TelopTemplate, TelopTemplateMeta>;

export function getTelopTemplateMeta(id: TelopTemplate): TelopTemplateMeta {
  return TELOP_TEMPLATE_BY_ID[id];
}
