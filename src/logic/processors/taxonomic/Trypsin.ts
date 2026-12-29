/** Trypsin of a pig, which laboratories add to a sample to cut its proteins (UniProtKB P00761). */
const PIG_TRYPSIN =
    "FPTDDDDKIVGGYTCAANSIPYQVSLNSGSHFCGGSLINSQWVVSAAHCYKSRIQVRLGEHNIDVLEGNEQFINAAKIITHPNFNGNTLDNDIMLIKLSSPATLNSRVATVSLPRSCAA"
    + "AGTECLISGWGNTKSSGSSYPSLLQCLKAPVLSDSSCKSSYPGQITGNMICVGFLEGGKDSCQGDSGGPVVCNGQLQGIVSWGYGCAQKNKPGVYTKVCNYVNWIQQTIAAN";

/** I and L have the same mass, so a measurement does not tell them apart. */
const withoutI = (sequence: string) => sequence.replaceAll("I", "L");
const TRYPSIN = withoutI(PIG_TRYPSIN);

/** Whether a peptide is a part of the trypsin that is added in the laboratory. */
export const isFromTrypsin = (peptide: string): boolean => TRYPSIN.includes(withoutI(peptide));
