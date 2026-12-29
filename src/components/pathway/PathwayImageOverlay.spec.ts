// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import mountComponent from "../../../tests/unit/mountComponent";
import usePathwayPilotMappingStore from "@/store/PathwayPilotMappingStore";
import PathwayImageOverlay from "./PathwayImageOverlay.vue";

vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import("../../../tests/unit/fakePathwayPilot"));

const area = (id: string, place: Record<string, unknown>, others = {}) =>
    ({ info: { ecNumbers: [{ id }] }, ...place, ...others });
const BOX = { shape: "rect", x1: 0, y1: 40, x2: 90, y2: 70 };
/** A thin line that runs upwards. */
const LINE = { shape: "poly", points: "100,200,160,140,164,140,104,200" };

describe("PathwayImageOverlay", () => {
    beforeEach(async () => {
        setActivePinia(createPinia());
        await usePathwayPilotMappingStore().fetchMappings();
    });

    const mount = async (...areas: unknown[]) => (await mountComponent(PathwayImageOverlay, { areas, scale: 1 })).page;

    it("colours a line of an enzyme over its whole length, with a part for every colour", async () => {
        const page = await mount(area("9.9.9.1", BOX, { colors: ["red"] }), area("9.9.9.2", LINE, { colors: ["red", "blue"] }));
        const [box, line] = page.findAll("g.cursor-events");

        expect(box.findAll("line")).toHaveLength(0);
        expect(line.findAll("rect")).toHaveLength(0);
        const placeOf = ["stroke", "x1", "y1", "x2", "y2"];
        expect(line.findAll("line").map(part => placeOf.map(name => part.attributes(name)))).toEqual([
            ["red", "102", "200", "132", "170"], ["blue", "132", "170", "162", "140"],
            ["transparent", "102", "200", "162", "140"]
        ]);
    });

    it("has an outline around the chosen line, and tells which line the user clicks on", async () => {
        const { page, wrapper } = await mountComponent(PathwayImageOverlay, {
            areas: [area("9.9.9.1", LINE, { isChosen: true }), area("9.9.9.2", LINE, { isChosen: false })], scale: 1
        });
        const lines = page.findAll("g.cursor-events");
        expect(lines.map(line => line.find("line[stroke=black]").exists())).toEqual([true, false]);

        await lines[1].trigger("click");
        expect(wrapper.emitted("click:area")![0]).toMatchObject([{ info: { ecNumbers: [{ id: "9.9.9.2" }] } }]);
    });

    it("tells above a line which enzyme it is", async () => {
        const page = await mount(area("9.9.9.1", LINE));
        await page.get("g.cursor-events").trigger("mouseenter");

        expect(page.get("text").text()).toContain("9.9.9.1");
        expect(Number(page.get("text").attributes("y"))).toBeLessThan(140);
    });
});
