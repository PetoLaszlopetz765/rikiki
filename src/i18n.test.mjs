import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { detectLanguage, extraTranslations, isLanguage, keys, languages, translations, translate } from './i18n.ts';

test('minden nyelv minden üzenete azonos helyettesítőket használ', () => {
  const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const language of Object.keys(languages)) {
    assert.equal(translations[language].length, keys.length, language);
    translations[language].forEach((message, index) => {
      assert.ok(message.trim(), `${language}: ${keys[index]}`);
      assert.deepEqual(placeholders(message), placeholders(translations.hu[index]), `${language}: ${keys[index]}`);
    });
    assert.equal(extraTranslations[language].length, extraTranslations.hu.length, language);
    extraTranslations[language].forEach((message, index) => {
      assert.ok(message.trim(), `${language}: extra ${index}`);
      assert.deepEqual(placeholders(message), placeholders(extraTranslations.hu[index]), `${language}: extra ${index}`);
    });
  }
});

test('a mobilalkalmazás adatvédelmi tájékoztatója minden támogatott nyelven elérhető', () => {
  const html = readFileSync(new URL('../public/privacy-policy.html', import.meta.url), 'utf8');
  for (const language of Object.keys(languages)) {
    assert.match(html, new RegExp(`<section id="${language}" lang="${language}"`), language);
    assert.match(html, new RegExp(`href="#${language}"`), language);
  }
  assert.match(html, /<section id="ar" lang="ar" dir="rtl">/);
});

test('a böngésző nyelvi sorrendje és az explicit fordítás működik', () => {
  assert.equal(detectLanguage(['xx-XX', 'de-DE', 'hu-HU']), 'de');
  assert.equal(detectLanguage(['xx']), 'en');
  assert.equal(isLanguage('constructor'), false);
  assert.match(translate('hu', 'errSum', { cards: 3 }), /3/);
  assert.throws(() => translate('hu', 'errSum'), /Missing translation parameter/);
});
