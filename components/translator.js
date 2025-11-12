const americanOnly = require('./american-only.js');
const americanToBritishSpelling = require('./american-to-british-spelling.js');
const americanToBritishTitles = require('./american-to-british-titles.js');
const britishOnly = require('./british-only.js');

const HIGHLIGHT_TEMPLATE = '<span class="highlight">{value}</span>';

class Translator {
  constructor() {
    this.americanOnly = this.normalizeKeys(americanOnly);
    this.americanToBritishSpelling = this.normalizeKeys(americanToBritishSpelling);
    this.americanToBritishTitles = this.normalizeKeys(americanToBritishTitles);

    this.britishOnly = this.normalizeKeys(britishOnly);
    this.britishToAmericanSpelling = this.invertMap(this.americanToBritishSpelling);
    this.britishToAmericanTitles = this.invertMap(this.americanToBritishTitles);

    this.americanOnlyKeys = this.getSortedKeys(this.americanOnly);
    this.americanSpellingKeys = this.getSortedKeys(this.americanToBritishSpelling);
    this.britishOnlyKeys = this.getSortedKeys(this.britishOnly);
    this.britishSpellingKeys = this.getSortedKeys(this.britishToAmericanSpelling);
  }

  translate(text, locale) {
    if (typeof text !== 'string') {
      throw new Error('Text must be a string');
    }

    if (locale === 'american-to-british') {
      return this.translateAmericanToBritish(text);
    }

    if (locale === 'british-to-american') {
      return this.translateBritishToAmerican(text);
    }

    throw new Error('Invalid locale');
  }

  translateAmericanToBritish(text) {
    let { updatedText, changed } = this.replaceTitles(text, this.americanToBritishTitles);

    const timeResult = this.replaceTimes(updatedText, 'american-to-british');
    updatedText = timeResult.updatedText;
    changed = changed || timeResult.changed;

    const americanOnlyResult = this.replaceTerms(updatedText, this.americanOnly, this.americanOnlyKeys);
    updatedText = americanOnlyResult.updatedText;
    changed = changed || americanOnlyResult.changed;

    const spellingResult = this.replaceTerms(updatedText, this.americanToBritishSpelling, this.americanSpellingKeys);
    updatedText = spellingResult.updatedText;
    changed = changed || spellingResult.changed;

    return { translation: updatedText, changed };
  }

  translateBritishToAmerican(text) {
    let { updatedText, changed } = this.replaceTitles(text, this.britishToAmericanTitles);

    const timeResult = this.replaceTimes(updatedText, 'british-to-american');
    updatedText = timeResult.updatedText;
    changed = changed || timeResult.changed;

    const britishOnlyResult = this.replaceTerms(updatedText, this.britishOnly, this.britishOnlyKeys);
    updatedText = britishOnlyResult.updatedText;
    changed = changed || britishOnlyResult.changed;

    const spellingResult = this.replaceTerms(updatedText, this.britishToAmericanSpelling, this.britishSpellingKeys);
    updatedText = spellingResult.updatedText;
    changed = changed || spellingResult.changed;

    return { translation: updatedText, changed };
  }

  replaceTitles(text, map) {
    const keys = Object.keys(map);
    if (keys.length === 0) {
      return { updatedText: text, changed: false };
    }

    let updatedText = text;
    let changed = false;

    keys.forEach((key) => {
      const replacement = map[key];
      if (!replacement) {
        return;
      }

      const regex = new RegExp('(^|[^A-Za-z0-9_])(' + this.escapeRegExp(key) + ')(?=[^A-Za-z0-9_]|$)', 'gi');
      updatedText = updatedText.replace(regex, (match, prefix, title) => {
        const adjusted = this.preserveCase(title, replacement);
        changed = true;
        return (prefix || '') + this.highlight(adjusted);
      });
    });

    return { updatedText, changed };
  }

  replaceTimes(text, locale) {
    let changed = false;
    let regex;
    let replacer;

    if (locale === 'american-to-british') {
      regex = /\b(\d{1,2}):(\d{2})\b/g;
      replacer = (_, hours, minutes) => {
        changed = true;
        const value = `${hours}.${minutes}`;
        return this.highlight(value);
      };
    } else {
      regex = /\b(\d{1,2})\.(\d{2})\b/g;
      replacer = (_, hours, minutes) => {
        changed = true;
        const value = `${hours}:${minutes}`;
        return this.highlight(value);
      };
    }

    const updatedText = text.replace(regex, replacer);
    return { updatedText, changed };
  }

  replaceTerms(text, map, sortedKeys) {
    let updatedText = text;
    let changed = false;

    sortedKeys.forEach((key) => {
      const value = map[key];
      if (!value) {
        return;
      }

      const regex = new RegExp('\\b' + this.escapeRegExp(key) + '\\b', 'gi');
      updatedText = updatedText.replace(regex, (match) => {
        changed = true;
        const adjusted = this.preserveCase(match, value);
        return this.highlight(adjusted);
      });
    });

    return { updatedText, changed };
  }

  normalizeKeys(map) {
    return Object.entries(map).reduce((acc, [key, value]) => {
      acc[key.toLowerCase()] = value;
      return acc;
    }, {});
  }

  invertMap(map) {
    return Object.entries(map).reduce((acc, [key, value]) => {
      acc[value.toLowerCase()] = key;
      return acc;
    }, {});
  }

  getSortedKeys(map) {
    return Object.keys(map).sort((a, b) => b.length - a.length);
  }

  escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  preserveCase(source, target) {
    if (!target) {
      return target;
    }

    const isAllCaps = source === source.toUpperCase();
    if (isAllCaps) {
      return target.toUpperCase();
    }

    if (source[0] === source[0].toUpperCase()) {
      return target.charAt(0).toUpperCase() + target.slice(1);
    }

    return target;
  }

  highlight(value) {
    return HIGHLIGHT_TEMPLATE.replace('{value}', value);
  }
}

module.exports = Translator;