<template>
    <div class="other-names">
        <h3>{{ title }}</h3>
        <ul>
            <li
                v-for="{ name, code } of names"
                :key="name + code"
            >
                {{ name }} <span v-if="code">{{ code }}</span>
            </li>
        </ul>
    </div>
</template>

<script setup lang="ts">
/** The other names of the same proteins, as a block of the details. */
defineProps<{
    title: string;
    names: { name: string, code?: string }[];
}>();
</script>

<style scoped>
.other-names ul {
    margin: 2px 0 0 !important;
    padding: 0 !important;
    list-style: none;
}

.other-names li {
    padding: 2px 0;
    font-size: 14px;
    line-height: 19px;
}

.other-names li span {
    color: var(--ui-text-muted);
    white-space: nowrap;
}
</style>
