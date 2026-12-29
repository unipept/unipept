<template>
    <span
        :class="['color-mark', { 'color-mark--small': small }]"
        :style="{ background: color }"
        aria-hidden="true"
    />
</template>

<script setup lang="ts">
/** The colour of something in a figure, before its name. Without a colour, it only takes its place. */
defineProps<{
    color?: string;
    /** For the details of a row, where the text is smaller. */
    small?: boolean;
}>();
</script>

<style scoped>
.color-mark {
    display: inline-block;
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 3px;
}

.color-mark--small {
    width: 10px;
    height: 10px;
}
</style>
