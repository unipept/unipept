<template>
    <div class="sample-details">
        <h3>In every sample</h3>
        <share-strip
            :first="shares.first"
            :second="shares.second"
        />
        <p>
            <span><group-mark /> {{ study.firstGroup!.name }}</span>
            <span><group-mark second /> {{ study.secondGroup!.name }}</span>
        </p>
        <slot />
    </div>
</template>

<script setup lang="ts">
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import ShareStrip from "@/components/analysis/study/ShareStrip.vue";
import type { SampleShares } from "@/logic/processors/study/StudyParts";
import useStudyStore from "@/store/StudyStore";

/** The share of something in every sample of both groups, as a block of the details. */
defineProps<{
    shares: SampleShares;
}>();

const study = useStudyStore();
</script>

<style scoped>
.sample-details .share-strip {
    display: block;
    max-width: 280px;
    margin-top: 6px;
}

.sample-details > p:first-of-type {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 16px;
    font-size: 13px;
    color: var(--ui-text-muted);
}

.sample-details > p > span {
    display: inline-flex;
    align-items: center;
    gap: 7px;
}

.sample-details .group-mark {
    width: 12px;
    height: 12px;
    border-width: 2px;
}
</style>
