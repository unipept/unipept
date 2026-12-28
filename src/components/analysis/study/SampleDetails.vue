<template>
    <div class="sample-details">
        <h3>In every sample</h3>
        <card-legend groups />
        <share-strip
            :first="shares.first"
            :second="shares.second"
        />
        <slot />
    </div>
</template>

<script setup lang="ts">
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import ShareStrip from "@/components/analysis/study/ShareStrip.vue";
import type { SampleShares } from "@/logic/processors/study/StudyParts";

/** The share of something in every sample of both groups, as a block of the details. */
defineProps<{
    shares: SampleShares;
}>();
</script>

<style scoped>
.sample-details .share-strip {
    display: block;
    max-width: 280px;
    margin-top: 6px;
}

.sample-details .card-legend {
    padding: 2px 0 0;
}
</style>
