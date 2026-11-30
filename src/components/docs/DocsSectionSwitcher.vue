<template>
    <div>
        <v-menu
            location="bottom start"
            transition="docs-fade"
        >
            <template #activator="{ props: activator }">
                <button
                    type="button"
                    class="docs-section-switcher"
                    v-bind="activator"
                >
                    <span
                        v-if="section.icon"
                        class="docs-section-switcher__icon"
                        aria-hidden="true"
                    >
                        <v-icon
                            :icon="section.icon"
                            size="20"
                        />
                    </span>
                    <span class="docs-section-switcher__text">
                        <span class="docs-section-switcher__label">Documentation</span>
                        <span class="docs-section-switcher__title">{{ section.title }}</span>
                    </span>
                    <v-icon
                        icon="mdi-unfold-more-horizontal"
                        size="18"
                        class="docs-section-switcher__toggle"
                    />
                </button>
            </template>
            <nav
                aria-label="Documentation sections"
                class="docs-section-switcher__menu"
            >
                <router-link
                    v-for="other in ordered"
                    :key="other.name"
                    :to="other.path"
                    :class="['docs-section-switcher__item', { 'docs-section-switcher__item--current': other.name === section.name }]"
                    :aria-current="other.name === section.name ? 'true' : undefined"
                >
                    <v-icon
                        v-if="other.icon"
                        :icon="other.icon"
                        size="18"
                    />
                    <span>{{ other.title }}</span>
                    <span
                        v-if="other.deprecated"
                        class="docs-section-switcher__note"
                    >Deprecated</span>
                    <v-icon
                        v-if="other.name === section.name"
                        icon="mdi-check"
                        size="16"
                        class="docs-section-switcher__check"
                    />
                </router-link>
                <router-link
                    :to="docsHubBreadcrumb.path!"
                    class="docs-section-switcher__item docs-section-switcher__all"
                >
                    <v-icon
                        icon="mdi-view-grid-outline"
                        size="18"
                    />
                    <span>All documentation</span>
                </router-link>
            </nav>
        </v-menu>
    </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { docsHubBreadcrumb, orderDocsSections, type DocsSection } from "@/logic/docs/DocsSections";

const props = defineProps<{
    /** The section of the current page. */
    section: DocsSection;
    sections: DocsSection[];
}>();

const ordered = computed(() => orderDocsSections(props.sections));
</script>

<style scoped>
.docs-section-switcher {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 8px 10px;
    border: 1px solid var(--docs-border);
    border-radius: 8px;
    background: var(--docs-surface);
    font: inherit;
    text-align: left;
    color: var(--docs-text-strong);
    cursor: pointer;
}

.docs-section-switcher:hover {
    background: var(--docs-surface-hover);
}

.docs-section-switcher__icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 8px;
    background: var(--docs-accent-soft);
    color: var(--docs-accent-text);
}

.docs-section-switcher__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.25;
}

.docs-section-switcher__label {
    font-size: 12px;
    color: var(--docs-text-muted);
}

.docs-section-switcher__title {
    font-size: 16px;
    font-weight: 600;
}

.docs-section-switcher__toggle {
    margin-left: auto;
    color: var(--docs-text-muted);
}

.docs-section-switcher__menu {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 248px;
    padding: 6px;
    border: 1px solid var(--docs-border);
    border-radius: 8px;
    background: var(--docs-surface);
    box-shadow: 0 8px 24px rgb(var(--docs-shadow) / 12%);
    font-size: 14px;
}

.docs-section-switcher__item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 6px;
    color: var(--docs-text);
    text-decoration: none;
}

.docs-section-switcher__item:hover {
    background: var(--docs-surface-hover);
}

.docs-section-switcher__item--current {
    background: var(--docs-accent-soft);
    color: var(--docs-accent-text);
    font-weight: 600;
}

.docs-section-switcher__item--current:hover {
    background: var(--docs-accent-soft);
}

.docs-section-switcher__note {
    font-size: 12px;
    font-weight: 400;
    color: var(--docs-text-muted);
}

.docs-section-switcher__check {
    margin-left: auto;
}

.docs-section-switcher__all {
    margin-top: 4px;
    padding-top: 10px;
    border-top: 1px solid var(--docs-border);
    border-radius: 0 0 6px 6px;
    color: var(--docs-text-muted);
}
</style>
