package com.converge.service;

import java.text.Normalizer;
import java.util.regex.Pattern;

/** Conservative English profanity flagger. It raises a review signal and never blocks content. */
public final class CaptionLanguageSafety {
    private static final Pattern POTENTIAL_PROFANITY = Pattern.compile(
            "(?<![\\p{L}\\p{N}_])(?:"
                    + "fuck(?:ing|ed|er|ers|s)?|motherfuck(?:er|ers|ing)?|shit(?:ty|ting|s)?|bullshit|"
                    + "bitch(?:es)?|asshole(?:s)?|jackass(?:es)?|bastard(?:s)?|cunt(?:s)?|"
                    + "dick(?:head|heads|s)?|douchebag(?:s)?|piss(?:ed|ing)?|prick(?:s)?|"
                    + "slut(?:s)?|whore(?:s)?|twat(?:s)?|damn(?:ed)?|crap"
                    + ")(?![\\p{L}\\p{N}_])",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    private CaptionLanguageSafety() {}

    public static boolean containsPotentialProfanity(String text) {
        if (text == null || text.isBlank()) return false;
        return POTENTIAL_PROFANITY.matcher(Normalizer.normalize(text, Normalizer.Form.NFKC)).find();
    }
}
