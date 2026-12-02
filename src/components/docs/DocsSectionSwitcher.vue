<template>
    <div>
        <control-menu
            tag="nav"
            menu-class="docs-section-switcher__menu"
            :min-width="248"
            menu-label="Documentation sections"
        >
            <template #activator="{ props: activator }">
                <button
                    type="button"
                    class="docs-section-switcher docs-control docs-control--menu"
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
                        class="docs-control__toggle"
                    />
                </button>
            </template>
            <router-link
                v-for="other in ordered"
                :key="other.name"
                :to="other.path"
                :class="['docs-menu__item', { 'docs-menu__item--current': other.name === section.name }]"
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
                class="docs-menu__item docs-section-switcher__all"
            >
                <v-icon
                    icon="mdi-view-grid-outline"
                    size="18"
                />
                <span>All documentation</span>
            </router-link>
        </control-menu>
    </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ControlMenu from "@/components/shared/ControlMenu.vue";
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
    border-radius: 8px;
    font: inherit;
    text-align: left;
    color: var(--docs-text-strong);
    cursor: pointer;
}

.docs-section-switcher__icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 8px;
    background: var(--docs-selected);
    color: var(--docs-selected-text);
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
