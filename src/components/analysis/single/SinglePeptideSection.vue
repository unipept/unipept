<template>
    <section :class="['spa-section', `spa-section--${level}`]">
        <div
            ref="head"
            :class="['spa-section__head', { 'spa-section__head--stacked': layout.stacked }]"
        >
            <div class="spa-section__title">
                <component
                    :is="`h${level}`"
                    :id="id"
                    :class="`spa-section__heading spa-section__heading--${level}`"
                >
                    {{ title }}
                </component>
                <div
                    v-if="result || $slots.result"
                    class="spa-section__result"
                >
                    <slot name="result">
                        {{ result }}
                    </slot>
                </div>
            </div>
            <transition-group
                v-if="$slots.actions"
                ref="actions"
                tag="div"
                name="spa-section-control"
                :class="['spa-section__actions', {
                    'spa-section__actions--stacked': layout.stacked,
                    'spa-section__actions--lead': layout.lead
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
                class="spa-section__footer"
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
 * A section of the single peptide report as a card: a header with the title, one line with the result and the
 * controls, the content, and an optional footer for hints. A change of the view changes the content and the footer
 * with a transition. The controls of each view, each with a key, fade in and out, and the others move to their places
 * at the same time.
 *
 * A card with a heading of level 3 is a part of the card above it, such as GO terms below Function. Its title is
 * smaller and needs less room beside the controls.
 *
 * The controls are on the right of the title while they fit there. Otherwise they take a row of their own below the
 * title, where a filter grows and the icon buttons are at the right end. A switch that does not fit in that row
 * beside the other controls becomes a dropdown on a row of its own: the actions slot gets `compact` for it, and the
 * first control, a switch or a select, then takes the full width.
 */
const props = withDefaults(defineProps<{
    /** The id of the heading, which "On this page" links to. */
    id: string;
    title: string;
    /** The level of the heading: 2 for a card, 3 for a card that is a part of the card above it. */
    level?: 2 | 3;
    /** The result in one line, below the title. */
    result?: string;
    /** The view of the content, for a card with a switch between views. */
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

const layout = ref({ stacked: false, lead: false, compact: false });
/** Whether the last change of the layout came from a change of the width, which the controls follow without a move. */
let resized = false;

/**
 * The width of a control at its own size, and its smallest width in a row of its own. A control can give both in its
 * data-width and data-min-width attributes, for example a filter that grows or a switch that can be a dropdown.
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
    const compact = stacked && first.matches(".control-switch-box") && widthOf(first) + besideRest > width;
    const lead = stacked && rest.length > 0 && (compact || first.matches(".control-select-box") && widthOf(first) + besideRest > width);

    const next = { stacked, lead, compact };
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
.spa-section {
    overflow: hidden;
    border: 1px solid var(--docs-border);
    border-radius: 8px;
    background: var(--docs-surface);
}

.spa-section--3 > .spa-section__head:not(.spa-section__head--stacked) > .spa-section__title {
    flex-basis: 180px;
}

.spa-section__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--docs-border);
}

.spa-section__title {
    flex: 1 1 240px;
    min-width: 0;
}

/* The controls in a row of their own: the first on the left, a filter that grows, and the icon buttons on the right. */
.spa-section__head--stacked {
    flex-direction: column;
    align-items: stretch;
}

.spa-section__head--stacked > .spa-section__title {
    flex: none;
}

.spa-section__actions--stacked > :deep(.control-filter) {
    flex: 1 1 0;
    width: auto;
}

.spa-section__actions--stacked > :deep(:not(.control-icon-button) + .control-icon-button) {
    margin-left: auto;
}

.spa-section__actions--lead > :deep(:first-child) {
    flex: 1 0 100%;
}

.spa-section__heading {
    font-weight: 600;
    line-height: 1.3;
    color: var(--docs-text-strong);
    scroll-margin-top: calc(var(--v-layout-top, 0px) + var(--docs-bar-height, 0px) + 24px);
}

.spa-section__heading--2 {
    font-size: 21px;
}

.spa-section__heading--3 {
    font-size: 16px;
}

.spa-section__result {
    margin-top: 2px;
    font-size: 14px;
    color: var(--docs-text-muted);
}

.spa-section__actions {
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
    .spa-section__actions > :deep(.spa-section-control-leave-active) {
        transition: opacity 0.1s ease;
    }

    .spa-section__actions > :deep(.spa-section-control-enter-active) {
        transition: opacity 0.1s ease 0.2s;
    }

    .spa-section__actions > :deep(.spa-section-control-enter-from),
    .spa-section__actions > :deep(.spa-section-control-leave-to) {
        opacity: 0;
    }
}

/* The transitions of a control itself, such as those of a button, do not hold it on the page. */
@media (prefers-reduced-motion: reduce) {
    .spa-section__actions > :deep(.spa-section-control-enter-active),
    .spa-section__actions > :deep(.spa-section-control-leave-active) {
        transition: none;
    }
}

.spa-section__footer {
    padding: 8px 16px;
    border-top: 1px solid var(--docs-border);
    font-size: 13px;
    color: var(--docs-text-muted);
}
</style>
