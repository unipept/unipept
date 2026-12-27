<template>
    <div class="reason-bars">
        <template v-if="parts">
            <template
                v-for="{ reason, title, less, more } of lanes"
                :key="reason"
            >
                <span class="reason-bars__title">{{ title }}</span>
                <div
                    class="reason-bars__lane"
                    role="img"
                    :aria-label="`${title}: ${[...more, ...less].map(({ text }) => text).join('; ') || 'nothing'}`"
                >
                    <div
                        v-for="(side, i) of [less, more]"
                        :key="i"
                    >
                        <span
                            v-for="{ text, color, width } of side"
                            :key="text"
                            :style="{ width: `${width}%`, background: color }"
                            @mouseenter="hovered = { element: $event.currentTarget as HTMLElement, text }"
                            @mouseleave="hovered = undefined"
                        />
                    </div>
                </div>
            </template>
            <v-tooltip
                v-if="hovered"
                :key="hovered.text"
                :model-value="true"
                :target="hovered.element"
                :text="hovered.text"
                :open-on-hover="false"
                location="top"
            />
        </template>
        <template v-else>
            <span />
            <div class="reason-bars__sides">
                <span>less</span>
                <span>more</span>
            </div>
        </template>
    </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { isDrawn, LANES, widthScale } from "@/components/analysis/study/why/reasonLanes";
import type { ReasonPart } from "@/components/analysis/study/why/ShownReason";
import { partText } from "@/logic/processors/study/ChangeWords";
import type { Reason } from "@/logic/processors/study/PathwayReasons";

/**
 * The change of one pathway as two bars, one for each reason. What microbes add is on the right of the middle, and what
 * they take away on the left. Without parts, it shows which side is which.
 */
const props = defineProps<{
    parts?: ReasonPart[];
}>();

const lanes = computed(() => {
    const widthOf = widthScale(props.parts!);
    return LANES.map(({ reason, title }) => {
        const side = (direction: 1 | -1) => props.parts!
            .map(part => ({
                text: textOf(part, reason), color: part.color, width: direction * widthOf(part[reason])
            }))
            .filter(({ width }) => width > 0 && isDrawn(width));
        // The first microbe is next to the middle on both sides
        return { reason, title, less: side(-1).reverse(), more: side(1) };
    });
});

function textOf({ name, isUnknown, ...part }: ReasonPart, reason: Reason): string {
    const isMore = part[reason] > 0;
    const why = reason === "number"
        ? `there are ${isMore ? "more" : "fewer"} of them`
        : `they make ${isMore ? "more" : "less"} of it`;
    return `${name}: ${partText(part[reason])}${isUnknown ? "" : `, because ${why}`}`;
}

const hovered = ref<{ element: HTMLElement, text: string }>();
</script>

<style scoped>
.reason-bars {
    display: grid;
    grid-template-columns: 124px minmax(0, 1fr);
    align-items: center;
    column-gap: 12px;
}

.reason-bars__title {
    font-size: 13px;
    line-height: 24px;
    text-align: right;
    color: var(--ui-text-muted);
}

.reason-bars__lane,
.reason-bars__sides {
    display: flex;
    padding-right: 8px;
}

.reason-bars__lane > div {
    flex: 1 1 0;
    display: flex;
    align-items: center;
    height: 24px;
    min-width: 0;
}

.reason-bars__lane > div:first-child {
    justify-content: flex-end;
    border-right: 2px solid var(--ui-text-muted);
}

/* The gap between two parts is inside their width, so that the bars keep their length. */
.reason-bars__lane span {
    flex: none;
    min-width: 2px;
    height: 16px;
    border-right: 1px solid var(--ui-surface);
}

.reason-bars__sides > span {
    flex: 1 1 0;
    padding: 0 10px;
}

.reason-bars__sides > span:first-child {
    text-align: right;
}
</style>
