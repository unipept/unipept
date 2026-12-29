<template>
    <ui-callout
        v-if="families.length > 0"
        type="info"
    >
        <p>
            <strong>Not compared:</strong>
            {{ families.slice(0, NAMED).map(({ name, change }) => `${name} (${sizeText(change)})`).join(", ") }}<!--
            --><template v-if="others > 0"> and {{ plural(others, "other family", "other families") }}</template>.
            A family that changes more than 5 times itself has too little protein left in one of the groups.
            <slot />
        </p>
    </ui-callout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import { sizeText } from "@/logic/processors/study/ChangeWords";
import { plural } from "@/logic/utils/Formatting";

/** Names the families of which the functions are not compared, because the family itself changes too much. The slot can add a sentence. */
const props = defineProps<{
    /** The one with the most protein first. The change is a logarithm. */
    families: { name: string, change: number }[];
}>();

/** The number of families that are named. */
const NAMED = 5;
const others = computed(() => props.families.length - NAMED);
</script>
