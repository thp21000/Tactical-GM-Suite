import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {packLocales, localeTemplate, hasFrenchTemplate} from "../src/i18n/localePack.ts";

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
test("packed bilingual catalogue preserves every original translation and fallback", () => {
  const fr = json("../src/i18n/locales/fr.json"), en = json("../src/i18n/locales/en.json");
  const packed = packLocales(fr, en);
  for (const key of new Set([...Object.keys(fr), ...Object.keys(en)])) {
    assert.equal(localeTemplate(packed, "fr", key), fr[key], key);
    assert.equal(localeTemplate(packed, "en", key), en[key] ?? fr[key], key);
    assert.equal(hasFrenchTemplate(packed,key), Object.hasOwn(fr,key), key);
  }
  assert.ok(Buffer.byteLength(JSON.stringify(packed)) < Buffer.byteLength(JSON.stringify(fr))+Buffer.byteLength(JSON.stringify(en)));
});
test("packed lookup preserves empty strings, fallback, missing and literal keys", () => {
  const fr = JSON.parse('{"same":"x","frOnly":"bonjour","empty":"vide","__proto__":"literal"}');
  const en = {same:"x", enOnly:"hello", empty:""};
  const data = packLocales(fr,en);
  assert.equal(data.same,"x");
  assert.equal(localeTemplate(data,"en","frOnly"),"bonjour");
  assert.equal(localeTemplate(data,"fr","enOnly"),undefined);
  assert.equal(localeTemplate(data,"en","empty"),"");
  assert.equal(localeTemplate(data,"en","__proto__"),"literal");
  assert.equal(localeTemplate(data,"fr","constructor"),undefined);
  assert.equal(hasFrenchTemplate(data,"enOnly"),false);
  assert.equal(hasFrenchTemplate(data,"empty"),true);
});
test("Owlbear manifest uses a two-digit patch counter (00–99)", () => {
  assert.match(json("../public/manifest.json").version,/^\d+\.\d+\.\d{2}$/);
});
