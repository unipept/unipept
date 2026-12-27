<template>
    <div class="study-columns">
        <div :class="['study-columns__grid', { 'study-columns__grid--single': !$slots.aside }]">
            <div class="study-columns__main">
                <slot />
            </div>
            <div
                v-if="$slots.aside"
                class="study-columns__aside ui-sticky-column"
            >
                <slot name="aside" />
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
/** The cards of a page that compares groups. A page can have a narrow column on the right, which stays in view. */
</script>

<style scoped>
.study-columns {
    container-type: inline-size;
}

.study-columns__grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 280px;
    align-items: start;
    gap: 24px;
}

.study-columns__grid--single {
    grid-template-columns: minmax(0, 1fr);
}

.study-columns__main {
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
}

@container (max-width: 860px) {
    .study-columns__grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .study-columns__aside {
        position: static;
        max-height: none;
    }
}
</style>
