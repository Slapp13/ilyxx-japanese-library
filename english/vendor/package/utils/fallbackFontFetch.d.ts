import * as rc from "../rive_advanced.mjs";
/** @experimental Options for {@link RiveFont.setFallbackFontFetch}. */
export interface FallbackFontFetchOptions {
    /**
     * Where fonts are fetched from, with `{family}` standing for the name of
     * one of our `@rive-app` packages: a font family such as `noto-sans-jp`,
     * or `noto-index`, which lists the families. The URL is of a folder
     * holding what that package does. Omitted is those packages on jsDelivr.
     */
    url?: string;
}
/**
 * @internal Finds a font for text nothing else can draw: the Noto families
 * the index lists for the missing codepoint, then the one slice of a family
 * with that codepoint, each fetched on first use.
 */
export declare class FallbackFontFetch {
    private options;
    private changed;
    private static warned;
    private static fetched;
    constructor(options: FallbackFontFetchOptions, changed: () => void);
    font(missing: number, weight: number, languages: string[], cluster: number[]): rc.Font | null;
    private url;
    private load;
}
