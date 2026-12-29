/** Which changes a list shows. */
export type Direction = "all" | "more" | "less";

export const DIRECTIONS: { value: Direction, title: string }[] = [
    { value: "all", title: "All" }, { value: "more", title: "More" }, { value: "less", title: "Less" }
];
