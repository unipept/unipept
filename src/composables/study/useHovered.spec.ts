// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { defineComponent, h } from "vue";
import mountComponent from "../../../tests/unit/mountComponent";
import HoverText from "@/components/analysis/study/HoverText.vue";
import useHovered from "./useHovered";

const Bars = defineComponent({
    props: { names: { type: Array<string>, required: true } },
    setup(props) {
        const { hovered, pointing } = useHovered();
        const listeners = (name: string) => {
            const { mouseenter, mouseleave } = pointing(`It is ${name}`);
            return { onMouseenter: mouseenter, onMouseleave: mouseleave };
        };
        return () => [
            ...props.names.map(name => h("i", { key: name, ...listeners(name) })),
            h(HoverText, { hovered: hovered.value })
        ];
    }
});

it("tells what the mouse points at, until that goes away", async () => {
    const { page, props } = await mountComponent(Bars, { names: ["one", "two"] });
    const texts = () => page.findAll(".v-tooltip .v-overlay__content").map(tooltip => tooltip.text());
    const [one, two] = page.findAll("i");
    expect(texts()).toEqual([]);

    await one.trigger("mouseenter");
    expect(texts()).toEqual(["It is one"]);
    await one.trigger("mouseleave");
    expect(texts()).toEqual([]);

    await two.trigger("mouseenter");
    props.names = ["two", "three"];
    await expect.poll(() => page.findAll("i").length).toBe(2);
    expect(texts()).toEqual(["It is two"]);
    // The mouse does not leave what is gone
    props.names = ["three"];
    await expect.poll(texts).toEqual([]);
});
