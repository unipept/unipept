<template>
    <div
        ref="box"
        :class="['spa-fullscreen', { 'spa-fullscreen--on': isFullscreen }]"
        :role="isFullscreen ? 'region' : undefined"
        :aria-label="isFullscreen ? title : undefined"
    >
        <div
            v-if="isFullscreen"
            class="spa-fullscreen__bar"
        >
            <span
                class="spa-fullscreen__hint"
                :title="hint"
            >{{ hint }}</span>
            <div class="spa-fullscreen__controls">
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
        <div class="spa-fullscreen__content">
            <slot />
        </div>
    </div>
</template>

<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useFullscreen } from "@vueuse/core";
import ControlIconButton from "@/components/shared/ControlIconButton.vue";
import "@/styles/docs.css";

/**
 * A visualisation of the single peptide report that can fill the screen. In fullscreen, a bar above it has the
 * instructions of the visualisation, the controls of the slot and a button that leaves fullscreen, as Escape does. The
 * visualisation then takes the rest of the screen, a region named after the title. The slot gets the element in
 * fullscreen as attach, for a menu that must open in it.
 */
defineProps<{
    title: string;
    /** How to use the visualisation in fullscreen, in one line. */
    hint: string;
}>();

const box = useTemplateRef<HTMLDivElement>("box");
const { isFullscreen, toggle } = useFullscreen(box);

defineExpose({ toggle, isFullscreen });
</script>

<style scoped>
.spa-fullscreen--on {
    display: flex;
    flex-direction: column;
    background: var(--docs-surface);
}

.spa-fullscreen__bar {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--docs-border);
    background: var(--docs-surface);
}

/* One line, cut off with an ellipsis; the title attribute holds the full text. */
.spa-fullscreen__hint {
    min-width: 0;
    overflow: hidden;
    font-size: 14px;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--docs-text-muted);
}

.spa-fullscreen__controls {
    display: flex;
    flex: none;
    align-items: center;
    gap: 12px;
}

/* In fullscreen, the visualisation fills the screen below the bar. */
.spa-fullscreen--on .spa-fullscreen__content {
    flex: 1;
    min-height: 0;
}

.spa-fullscreen--on .spa-fullscreen__content > :deep(*) {
    height: 100%;
}
</style>
