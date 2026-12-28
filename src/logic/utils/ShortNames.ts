const SEPARATOR = /[\s_.\-/]/;
/** Names up to this length stay as they are, because they fit everywhere. */
const SHORT = 10;

/**
 * Makes long names shorter, so that they stay different: without the words that all of them start or end with. When a name
 * is still too long, its middle is left out, because names often differ at one of the ends.
 *
 * @param longest the most characters that a name can have, unless it would then be the same as another one
 */
export function shortNames(names: string[], longest = 24): string[] {
    const different = [...new Set(names)];
    if (different.length === 0 || Math.max(...different.map(name => name.length)) <= SHORT) {
        return names;
    }

    const start = sharedWords(different);
    const ends = different.map(name => reversed(name.slice(start)));
    const end = sharedWords(ends);
    const own = names.map(name => name.slice(start, name.length - end));

    const cut = own.map(name => withoutMiddle(name, longest));
    const isOnlyOne = (i: number) => names.every((name, j) => name === names[i] || cut[j] !== cut[i]);
    return own.map((name, i) => isOnlyOne(i) ? cut[i] : name);
}

/** The number of characters that all texts start with, up to the last separator. No text is only that. */
function sharedWords(texts: string[]): number {
    if (texts.length < 2) {
        return 0;
    }
    const shortest = Math.min(...texts.map(text => text.length));
    let shared = 0;
    for (let i = 0; i < shortest - 1 && texts.every(text => text[i] === texts[0][i]); i++) {
        if (SEPARATOR.test(texts[0][i])) {
            shared = i + 1;
        }
    }
    return shared;
}

const reversed = (text: string) => [...text].reverse().join("");

function withoutMiddle(name: string, longest: number): string {
    if (name.length <= longest) {
        return name;
    }
    const end = Math.floor((longest - 1) / 2);
    return `${name.slice(0, longest - 1 - end)}…${name.slice(-end)}`;
}
