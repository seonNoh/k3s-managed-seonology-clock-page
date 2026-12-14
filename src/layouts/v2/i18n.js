// STUB (W1 replaces): v2 shell strings. pick(text, lang) returns text[lang] ?? text.ko.
export function pick(text, lang = 'ko') { return text?.[lang] ?? text?.ko ?? ''; }
