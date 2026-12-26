<template>
    <div
        ref="box"
        :class="['fullscreen-box', { 'fullscreen-box--on': isFullscreen }]"
        :role="isFullscreen ? 'region' : undefined"
        :aria-label="isFullscreen ? title : undefined"
    >
        <div
            v-if="isFullscreen"
            class="fullscreen-box__bar"
        >
            <span
                class="fullscreen-box__hint"
                :title="hint"
            >{{ hint }}</span>
            <div class="fullscreen-box__controls">
                <slot
                    name="controls"
                    :attach="box ?? undefined"
                />
                <control-icon-button
                    icon="mdi-fullscreen-exit"
                    label="Exit fullscreen"
                    @click="toggle"
                />
            </div>
        </div>
        <div class="fullscreen-box__content">
            <slot />
        </div>
    </div>
</template>

<script setup lang="ts">
import { useTemplateRef, watch } from "vue";
import { useFullscreen } from "@vueuse/core";
import ControlIconButton from "@/components/shared/controls/ControlIconButton.vue";
import "@/styles/docs.css";

/**
 * A visualisation that can fill the screen. In fullscreen, a bar above it has the instructions of the visualisation,
 * the controls of the slot and a button that leaves fullscreen, as Escape does. The visualisation then takes the rest
 * of the screen, a region named after the title. The slot gets the element in fullscreen as attach, for a menu that
 * must open in it.
 */
defineProps<{
    title: string;
    /** How to use the visualisation in fullscreen, in one line. */
    hint: string;
}>();

const box = useTemplateRef<HTMLDivElement>("box");
const { isFullscreen, toggle } = useFullscreen(box);

/**
 * The bar disappears with fullscreen, so the focus goes back to the button that opened it. This is done at once, because
 * a card can replace this component when fullscreen ends.
 */
let opener: HTMLElement | null = null;
watch(isFullscreen, fullscreen => {
    if (fullscreen) {
        opener = document.activeElement as HTMLElement | null;
    } else {
        opener?.focus();
    }
}, { flush: "sync" });

defineExpose({ toggle, isFullscreen });
</script>

<style scoped>
.fullscreen-box--on {
    display: flex;
    flex-direction: column;
    background: var(--docs-surface);
}

.fullscreen-box__bar {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--docs-border);
    background: var(--docs-surface);
}

/* One line, cut off with an ellipsis; the title attribute holds the full text. */
.fullscreen-box__hint {
    min-width: 0;
    overflow: hidden;
    font-size: 14px;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--docs-text-muted);
}

.fullscreen-box__controls {
    display: flex;
    flex: none;
    align-items: center;
    gap: 12px;
}

/* In fullscreen, the visualisation fills the screen below the bar. */
.fullscreen-box--on .fullscreen-box__content {
    flex: 1;
    min-height: 0;
}

.fullscreen-box--on .fullscreen-box__content > :deep(*) {
    height: 100%;
}
</style>
