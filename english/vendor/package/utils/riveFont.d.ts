import type { FontWrapper } from "./finalizationRegistry";
import { FallbackFontFetchOptions } from "./fallbackFontFetch";
export type FallbackFontsCallback = (missingGlyph: number, weight: number, languages: string[]) => FontWrapper | FontWrapper[] | null | undefined;
export declare class RiveFont {
    private static _fallbackFontCallback;
    private static _fallbackFontFetch;
    private constructor();
    /**
     * Set a callback to dynamically set a list of fallback fonts based on the missing glyph and/or style of the default font.
     * Set null to clear the callback.
     * @param fontCallback Callback to set a list of fallback fonts.
     */
    static setFallbackFontCallback(fontCallback: FallbackFontsCallback | null): void;
    /**
     * @experimental Fetch a font for text that no font in the file, and no font
     * from the fallback font callback, can draw, as iOS and Android do with the
     * system's fonts. Pass `true` for the defaults, `false` or `null` to stop.
     *
     * The fonts are Noto's, picked by the missing character and, for Chinese,
     * Japanese and Korean, by the text's language or else the system languages
     * (see {@link RiveFont.setSystemLanguages}). Only the slice of a font
     * holding that character is fetched, at the weight nearest the text's.
     * Until it arrives the text draws without those characters; a font stays
     * loaded once fetched.
     *
     * Requests go to jsDelivr unless `url` names another host, so they need a
     * network and a content security policy that allows `connect-src` there.
     *
     * Off by default.
     */
    static setFallbackFontFetch(options: FallbackFontFetchOptions | boolean | null): void;
    /**
     * Set the preferred languages (BCP 47 tags, most preferred first) that text
     * without a `language` of its own shapes and falls back with, like
     * `navigator.languages` is for a page. Pass nothing to follow
     * `navigator.languages`, which is also what happens until this is called,
     * including when the browser's languages change.
     * @param languages The languages to use, or nothing for the browser's.
     */
    static setSystemLanguages(languages?: readonly string[] | null): void;
    private static _fontToPtr;
    private static _getFallbackPtr;
    private static _callbackFontPtr;
    private static _wireFallbackProc;
}
