package com.converge.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CaptionLanguageSafetyTest {
    @Test
    void flagsPotentialProfanityWithoutBlockingTheCaption() {
        assertTrue(CaptionLanguageSafety.containsPotentialProfanity("This campaign is shit."));
        assertTrue(CaptionLanguageSafety.containsPotentialProfanity("A FUCKING mess"));
        assertTrue(CaptionLanguageSafety.containsPotentialProfanity("ＤＡＭＮ"));
    }

    @Test
    void avoidsCommonSubstringFalsePositives() {
        assertFalse(CaptionLanguageSafety.containsPotentialProfanity("The assistant is in class."));
        assertFalse(CaptionLanguageSafety.containsPotentialProfanity("Scunthorpe is a town."));
        assertFalse(CaptionLanguageSafety.containsPotentialProfanity("A strong campaign result."));
    }

    @Test
    void acceptsEmptyAndOrdinaryCaptions() {
        assertFalse(CaptionLanguageSafety.containsPotentialProfanity(null));
        assertFalse(CaptionLanguageSafety.containsPotentialProfanity(""));
        assertFalse(CaptionLanguageSafety.containsPotentialProfanity("New collection now available."));
    }
}
