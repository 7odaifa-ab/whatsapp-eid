import { ProcessingOptions } from './types';
export declare class NameProcessor {
    private config;
    private arabicPatterns;
    private nonArabicPatterns;
    private titlesPattern;
    constructor(configFile?: string);
    private loadConfig;
    isArabicName(name: string): boolean;
    processName(fullName: string, options?: ProcessingOptions): string;
}
export declare const nameProcessor: NameProcessor;
