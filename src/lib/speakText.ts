/**
 * Splits the value of Commands.speak / Commands.announcement ("<volume>;<text>") into volume and text.
 * The text can contain several blocks separated by ";" and line breaks. A volume in the second block is used, too, but
 * the block before it is dropped.
 */
export function parseSpeakText(value: string): { volume: number | undefined; text: string } {
    const match = /^(?:([^;0-9]+);)?(?:([0-9]{1,3});)?(.+)$/s.exec(value);
    if (!match) {
        return { volume: undefined, text: value };
    }
    const [, firstBlock, volume, text] = match;
    if (volume) {
        return { volume: Number(volume), text };
    }
    return { volume: undefined, text: firstBlock ? `${firstBlock};${text}` : text };
}
