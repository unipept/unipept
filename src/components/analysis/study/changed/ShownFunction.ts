import type { FunctionShare } from "@/logic/processors/study/FunctionShares";

/** A function with the words that the page shows. */
export interface ShownFunction extends FunctionShare {
    name: string;
    /** Its kind and number, for example "Enzyme 2.3.1.54". */
    code: string;
    /** Whether it changes inside the families, for example "Clear in Lachnospiraceae". Not there when nothing is tested. */
    verdict?: string;
}
