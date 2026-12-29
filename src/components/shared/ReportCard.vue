<template>
    <section :class="['report-card', `report-card--${level}`]">
        <div
            ref="head"
            :class="['report-card__head', { 'report-card__head--stacked': layout.stacked }]"
        >
            <div class="report-card__title">
                <component
                    :is="`h${level}`"
                    :id="id"
                    :class="`report-card__heading report-card__heading--${level}`"
                >
                    {{ title }}
                </component>
                <div
                    v-if="result"
                    class="report-card__result"
                >
                    {{ result }}
                </div>
            </div>
            <transition-group
                v-if="$slots.actions"
                ref="actions"
                tag="div"
                name="report-card-control"
                :class="['report-card__actions', {
                    'report-card__actions--stacked': layout.stacked,
                    'report-card__actions--lead': layout.compact,
                    'report-card__actions--split': layout.split
                }]"
                @before-leave="pinInPlace"
            >
                <slot
                    name="actions"
                    :compact="layout.compact"
                />
            </transition-group>
        </div>

        <view-transition :view="view">
            <slot />

            <div
                v-if="$slots.footer"
                class="report-card__footer"
            >
                <slot name="footer" />
            </div>
        </view-transition>
    </section>
</template>

<script setup lang="ts">
import { type ComponentPublicInstance, onBeforeUpdate, onMounted, onUpdated, ref, useTemplateRef } from "vue";
import { useMediaQuery, useResizeObserver } from "@vueuse/core";
import ViewTransition from "@/components/shared/ViewTransition.vue";

/**
 * A card of a report: a header with the title, one line with the result and the controls, the content, and an optional
 * footer for hints. A change of the view changes the content and the footer with a transition. The controls of each
 * view, each with a key, fade in and out, and the others move to their places at the same time.
 *
 * A card with a heading of level 3 is a part of the card above it, such as GO terms below Function. Its title is
 * smaller and needs less room beside the controls.
 *
 * The controls are on the right of the title while they fit there. Otherwise they take a row of their own below the
 * title, where a filter grows and the icon buttons are at the right end. Segments that do not fit in that row
 * beside the other controls become a dropdown on a row of its own: the actions slot gets `compact` for it, and the
 * first control then takes the full width. A select as first control becomes narrower instead. When that is not enough,
 * it shares its row with the icon buttons, and the other controls are below it.
 */
const props = withDefaults(defineProps<{
    /** The id of the heading, which "On this page" links to. */
    id: string;
    title: string;
    /** The level of the heading: 2 for a card, 3 for a card that is a part of the card above it. */
    level?: 2 | 3;
    /** The result in one line, below the title. */
    result?: string;
    /** The view of the content, for a card with segments to choose a view. */
    view?: string;
}>(), {
    level: 2,
    result: undefined,
    view: ""
});

const actions = useTemplateRef<ComponentPublicInstance>("actions");
const head = useTemplateRef<HTMLDivElement>("head");

/** The space between two controls, and between the title and the controls, as in the CSS below. */
const CONTROL_GAP = 12;
const TITLE_GAP = 16;
/** The smallest width of the title block beside the controls, as in the CSS below: of level 2, and of level 3. */
const TITLE_MIN_WIDTH = 240;
const PART_TITLE_MIN_WIDTH = 180;
/** A select stays at least this wide beside all other controls. */
const SELECT_MIN_WIDTH = 200;

const layout = ref({ stacked: false, compact: false, split: false });
/** Whether the last change of the layout came from a change of the width, which the controls follow without a move. */
let resized = false;

/**
 * The width of a control at its own size, and its smallest width in a row of its own. A control can give both in its
 * data-width and data-min-width attributes, for example a filter that grows or segments that can be a dropdown.
 */
const widthOf = (control: HTMLElement) => Number(control.dataset.width) || control.offsetWidth;
const minWidthOf = (control: HTMLElement) => Number(control.dataset.minWidth) || widthOf(control);
const sum = (widths: number[]) => widths.reduce((total, width) => total + width, 0) + CONTROL_GAP * (widths.length - 1);

/** Chooses the layout from the width of the header and the widths that the controls need, not those they have now. */
const measure = () => {
    const box = head.value;
    const controls = [...(actions.value?.$el.children ?? [])]
        .filter((control: HTMLElement) => control.style.position !== "absolute") as HTMLElement[];
    if (!box || controls.length === 0) {
        return;
    }
    const style = getComputedStyle(box);
    const width = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);

    const titleWidth = props.level === 3 ? PART_TITLE_MIN_WIDTH : TITLE_MIN_WIDTH;
    const stacked = sum(controls.map(widthOf)) + TITLE_GAP + titleWidth > width;
    const [first, ...rest] = controls;
    const besideRest = rest.length > 0 ? CONTROL_GAP + sum(rest.map(minWidthOf)) : 0;
    const isTooWide = (firstWidth: number) => stacked && firstWidth + besideRest > width;
    const compact = first.matches(".control-segments-box") && isTooWide(widthOf(first));
    const split = first.matches(".control-select-box") && isTooWide(Math.min(widthOf(first), SELECT_MIN_WIDTH));

    const next = { stacked, compact, split };
    if (JSON.stringify(next) !== JSON.stringify(layout.value)) {
        resized = true;
        layout.value = next;
    }
};

useResizeObserver(head, measure);
onMounted(measure);

/** The place of each control on the screen before the controls change. */
let places = new WeakMap<Element, DOMRect>();

const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

onBeforeUpdate(() => {
    places = new WeakMap();
    for (const control of actions.value?.$el.children ?? []) {
        places.set(control, control.getBoundingClientRect());
    }
});

// A control that stays in the header moves from its old place to its new place, after the old controls are gone
// and before the new controls appear, so that no two controls overlap. A new layout for a new width has no move.
onUpdated(() => {
    const animate = !resized && !reducedMotion.value;
    resized = false;
    measure();
    if (!animate) {
        return;
    }
    for (const control of actions.value?.$el.children ?? []) {
        const place = places.get(control);
        const now = control.getBoundingClientRect();
        const dx = place ? place.left - now.left : 0;
        const dy = place ? place.top - now.top : 0;
        if ((dx !== 0 || dy !== 0) && (control as HTMLElement).style.position !== "absolute") {
            control.animate(
                [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
                { duration: 100, delay: 100, easing: "ease", fill: "backwards" }
            );
        }
    }
});

/**
 * A control that leaves the header stays where it was on the screen while it fades out, outside the flow of the
 * other controls, which move to their new places.
 */
const pinInPlace = (element: Element) => {
    const control = element as HTMLElement;
    const place = places.get(control) ?? control.getBoundingClientRect();
    control.style.position = "absolute";
    control.style.width = `${place.width}px`;
    // The controls are at the right end of the header, so the right edge stays in place while the others change.
    const container = control.offsetParent!.getBoundingClientRect();
    control.style.right = `${container.right - place.right}px`;
    control.style.top = `${place.top - container.top}px`;
};
</script>

<style scoped>
.report-card {
    overflow: hidden;
    border: 1px solid var(--ui-border);
    border-radius: 8px;
    background: var(--ui-surface);
}

.report-card--3 > .report-card__head:not(.report-card__head--stacked) > .report-card__title {
    flex-basis: 180px;
}

.report-card__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--ui-border);
}

.report-card__title {
    flex: 1 1 240px;
    min-width: 0;
}

/* The controls in a row of their own: the first on the left, a filter that grows, and the icon buttons on the right. */
.report-card__head--stacked {
    flex-flow: column nowrap;
    align-items: stretch;
}

.report-card__head--stacked > .report-card__title {
    flex: none;
}

.report-card__actions--stacked > :deep(.control-filter) {
    flex: 1 1 0;
    width: auto;
}

.report-card__actions--stacked > :deep(:not(.control-icon-button) + .control-icon-button) {
    margin-left: auto;
}

.report-card__actions--lead > :deep(:first-child) {
    flex: 1 0 100%;
}

/* A select as first control has its own width, or less when the others need the room. */
.report-card__actions--stacked > :deep(.control-select-box:first-child) {
    flex: 1 1 140px;
    width: auto;
    max-width: var(--control-width, none);
}

/* The select with the icon buttons, then an empty row without a height that starts a new one, and then the others. */
.report-card__actions--split::after {
    content: "";
    flex: 0 0 100%;
    order: 2;
}

/* The empty row has a gap on both sides, and this takes one of them away. */
.report-card__actions--split > :deep(:first-child),
.report-card__actions--split > :deep(.control-icon-button) {
    margin-bottom: -8px;
}

.report-card__actions--split > :deep(.control-icon-button) {
    order: 1;
}

.report-card__actions--split > :deep(:not(:first-child, .control-icon-button)) {
    order: 3;
}

.report-card__heading {
    font-weight: 600;
    line-height: 1.3;
    color: var(--ui-text-strong);
    scroll-margin-top: calc(var(--v-layout-top, 0px) + var(--ui-bar-height, 0px) + 24px);
}

.report-card__heading--2 {
    font-size: 21px;
}

.report-card__heading--3 {
    font-size: 16px;
}

.report-card__result {
    margin-top: 2px;
    font-size: 14px;
    color: var(--ui-text-muted);
}

.report-card__actions {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
}

/*
 * In the time of the content of the card: the old controls fade out, the others move, and the new controls fade in.
 * Without motion, the controls change at once.
 */
@media (prefers-reduced-motion: no-preference) {
    .report-card__actions > :deep(.report-card-control-leave-active) {
        transition: opacity 0.1s ease;
    }

    .report-card__actions > :deep(.report-card-control-enter-active) {
        transition: opacity 0.1s ease 0.2s;
    }

    .report-card__actions > :deep(.report-card-control-enter-from),
    .report-card__actions > :deep(.report-card-control-leave-to) {
        opacity: 0;
    }
}

/* The transitions of a control itself, such as those of a button, do not hold it on the page. */
@media (prefers-reduced-motion: reduce) {
    .report-card__actions > :deep(.report-card-control-enter-active),
    .report-card__actions > :deep(.report-card-control-leave-active) {
        transition: none;
    }
}

.report-card__footer {
    padding: 8px 16px;
    border-top: 1px solid var(--ui-border);
    font-size: 13px;
    color: var(--ui-text-muted);
}
</style>
