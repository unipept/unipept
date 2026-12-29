<template>
    <section class="overview-card">
        <v-icon
            :icon="icon"
            size="22"
            aria-hidden="true"
        />
        <h2>
            <router-link :to="{ name: page }">{{ title }}</router-link>
        </h2>
        <v-icon
            icon="mdi-chevron-right"
            size="22"
            aria-hidden="true"
        />
        <p>
            <slot name="answer" />
        </p>
        <div class="overview-card__picture">
            <slot />
        </div>
    </section>
</template>

<script setup lang="ts">
/** One question of the report, with a short answer and a small picture. The whole card is a link to its page. */
defineProps<{
    title: string;
    icon: string;
    /** The name of the route. */
    page: string;
}>();
</script>

<style scoped>
.overview-card {
    position: relative;
    display: grid;
    grid-template-columns: 22px minmax(0, 1fr) 22px;
    grid-template-rows: auto auto 1fr;
    gap: 4px 10px;
    padding: 16px 18px 18px;
    border: 1px solid var(--ui-border);
    border-radius: 8px;
    background: var(--ui-surface);
    transition: border-color 0.15s ease;
}

.overview-card:hover {
    border-color: var(--ui-border-strong);
}

.overview-card:focus-within {
    outline: 2px solid var(--ui-action);
    outline-offset: 2px;
}

.overview-card > .v-icon {
    color: var(--ui-text-muted);
}

.overview-card h2 {
    font-size: 18px;
    font-weight: 600;
    line-height: 24px;
}

.overview-card h2 a {
    outline: none;
    color: var(--ui-text-strong);
    text-decoration: none;
}

/* The link covers the card with its icons, and its name is only the question. */
.overview-card h2 a::after {
    content: "";
    position: absolute;
    z-index: 1;
    inset: 0;
    border-radius: 8px;
}

.overview-card p {
    grid-column: 1 / -1;
    margin: 0 !important;
    font-size: 15px;
    line-height: 22px;
    text-wrap: pretty;
    color: var(--ui-text-muted);
}

.overview-card__picture {
    grid-column: 1 / -1;
    align-self: center;
    min-width: 0;
    padding-top: 12px;
}

.overview-card__picture:empty {
    display: none;
}
</style>
