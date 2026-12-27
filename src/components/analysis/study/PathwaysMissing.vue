<template>
    <ui-callout
        v-if="study.canTest && study.lacksPathways"
        type="warning"
    >
        <p>
            The pathways could not be loaded, so they are not in this comparison.
            <button
                type="button"
                class="ui-link"
                @click="study.compare()"
            >
                Try again
            </button>
        </p>
    </ui-callout>
</template>

<script setup lang="ts">
import UiCallout from "@/components/shared/UiCallout.vue";
import useStudyStore from "@/store/StudyStore";

/** Tells that the comparison has no pathways, when that is so, and can load them again. */

const study = useStudyStore();
</script>
