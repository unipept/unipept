<template>
    <p class="card-message"><slot /></p>
</template>

<script setup lang="ts">
/** The text in a card that has nothing to show, for example because no name matches the search. */
</script>

<style scoped>
.card-message {
    margin: 12px 16px 16px !important;
    font-size: 15px;
}
</style>
