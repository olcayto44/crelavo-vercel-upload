import {spaceLanguages,spaceLanguageNames,type SpaceLanguage} from "./space-design-i18n";
import {expansionLocales,expansionCopy,expansionPath,type ExpansionLocale} from "./category-expansion-copy";
export type SpaceCommerceLocale=SpaceLanguage|ExpansionLocale;
export const spaceCommerceLocales:readonly SpaceCommerceLocale[]=[...spaceLanguages,...expansionLocales];
export function parseSpaceCommerceLocale(value:unknown):SpaceCommerceLocale{return spaceCommerceLocales.find(l=>l===value)??"en"}
export function spaceCommerceLocaleName(lang:SpaceCommerceLocale){return (spaceLanguageNames as Partial<Record<SpaceCommerceLocale,string>>)[lang]??expansionCopy[lang as ExpansionLocale].name}
export function isSpaceExpansionLocale(lang:SpaceCommerceLocale):lang is ExpansionLocale{return expansionLocales.some(l=>l===lang)}
export function spaceCommerceLanding(lang:SpaceCommerceLocale){return isSpaceExpansionLocale(lang)?expansionPath(lang,"space"):lang==="en"?"/ai-space-design":lang==="tr"?"/tr/ai-mekan-tasarimi":"/"+lang+"/virtual-staging"}
