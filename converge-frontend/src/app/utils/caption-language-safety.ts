// This is a review signal for the English caption heuristic, not a content blocklist.
const POTENTIAL_PROFANITY_RE = /(?<![\p{L}\p{N}_])(?:fuck(?:ing|ed|er|ers|s)?|motherfuck(?:er|ers|ing)?|shit(?:ty|ting|s)?|bullshit|bitch(?:es)?|asshole(?:s)?|jackass(?:es)?|bastard(?:s)?|cunt(?:s)?|dick(?:head|heads|s)?|douchebag(?:s)?|piss(?:ed|ing)?|prick(?:s)?|slut(?:s)?|whore(?:s)?|twat(?:s)?|damn(?:ed)?|crap)(?![\p{L}\p{N}_])/iu;

export function captionHasPotentialProfanity(text?: string | null): boolean {
  return !!text && POTENTIAL_PROFANITY_RE.test(text.normalize('NFKC'));
}
