import fs from 'fs';
import path from 'path';
import { ProcessingOptions } from './types';

const DEFAULT_CONFIG = {
  processing_options: {
    extractFirst: true,
    arabicOnly: true,
    maxLength: null as number | null,
    removeTitles: true,
    capitalize: false,
  },
  arabic_patterns: [
    '^[أ-ي\\s]+$',
    '\\b(محمد|أحمد|عبدالله|عبدالرحمن|خالد|سعد|عمر|علي|حسن|حسين|إبراهيم|إسماعيل|يوسف|موسى|عيسى|آدم|نوح|داود|سليمان|أيوب|يونس|يعقوب|يحيى|زكريا|هارون|شعيب|لوط|صالح|هود|إدريس|ذو الكفل)\\b',
    '\\b(فاطمة|خديجة|عائشة|مريم|سارة|هاجر|رقيه|زينب|أسماء|صفية|جويرية|ميمونة|سودة|حفصة|أم سلمة|أم حبيبة|أم المؤمنين)\\b',
    '\\b(عبد|أبو|أم|بن|بنت)\\s+[أ-ي]',
  ],
  non_arabic_patterns: [
    '^[a-zA-Z\\s]+$',
    '\\d',
    "[^\\u0600-\\u06FF\\s\\-\\']",
  ],
  titles_to_remove: ['د\\.', 'دكتور', 'شيخ', 'سيد', 'سيدة', 'أستاذ', 'أستاذة', 'مهندس', 'محام', 'دكتوراه', 'أبو', 'أم', 'ال'],
};

export class NameProcessor {
  private config = DEFAULT_CONFIG;
  private arabicPatterns = this.config.arabic_patterns.map((pattern) => new RegExp(pattern, 'i'));
  private nonArabicPatterns = this.config.non_arabic_patterns.map((pattern) => new RegExp(pattern, 'i'));
  private titlesPattern = new RegExp(`^(${this.config.titles_to_remove.join('|')})\\s+`, 'i');

  constructor(configFile = 'name-config.json') {
    this.loadConfig(configFile);
  }

  private loadConfig(configFile: string) {
    const configPath = path.resolve(configFile);
    if (fs.existsSync(configPath)) {
      const configData = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      this.config = { ...DEFAULT_CONFIG, ...configData };
      this.arabicPatterns = this.config.arabic_patterns.map((pattern) => new RegExp(pattern, 'i'));
      this.nonArabicPatterns = this.config.non_arabic_patterns.map((pattern) => new RegExp(pattern, 'i'));
      this.titlesPattern = new RegExp(`^(${this.config.titles_to_remove.join('|')})\\s+`, 'i');
    }
  }

  isArabicName(name: string) {
    if (!name || typeof name !== 'string') return false;
    const cleanName = name.trim();
    const isArabic = this.arabicPatterns.some((pattern) => pattern.test(cleanName));
    const hasNonArabic = this.nonArabicPatterns.some((pattern) => pattern.test(cleanName));
    return isArabic && !hasNonArabic;
  }

  processName(fullName: string, options: ProcessingOptions = {}) {
    if (!fullName || typeof fullName !== 'string') return '';

    let name = fullName.trim().replace(this.titlesPattern, '');

    if ((options.arabicOnly ?? this.config.processing_options.arabicOnly) && !this.isArabicName(name)) {
      return '';
    }

    if (options.extractFirst ?? this.config.processing_options.extractFirst) {
      name = name.split(/\s+/)[0] ?? '';
    }

    const maxLength = options.maxLength ?? this.config.processing_options.maxLength;
    if (maxLength && name.length > maxLength) {
      name = name.slice(0, maxLength);
    }

    if (options.capitalize ?? this.config.processing_options.capitalize) {
      name = name.charAt(0).toUpperCase() + name.slice(1);
    }

    return name;
  }
}

export const nameProcessor = new NameProcessor();
