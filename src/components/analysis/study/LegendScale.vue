<template>
    <legend-group title="Shades">
        <li>
            0%
            <span class="legend-scale">
                <span
                    v-for="part of [0, 25, 50, 75, 100]"
                    :key="part"
                    class="ui-shade"
                    :style="{ '--part': `${part * darkest / 100}%` }"
                />
            </span>
            {{ shareText(highest) }}
        </li>
    </legend-group>
</template>

<script setup lang="ts">
import LegendGroup from "@/components/analysis/study/LegendGroup.vue";
import { shareText } from "@/logic/processors/study/ChangeWords";

/** The line of a legend for cells without a number: the darker, the larger the share. */
withDefaults(defineProps<{
    /** The share of the darkest cell. */
    highest: number;
    /** The part of the full colour that this cell has, in percent. */
    darkest?: number;
}>(), {
    darkest: 100
});
</script>

<style scoped>
.legend-scale {
    display: inline-flex;
    gap: 1px;
}

.legend-scale > span {
    width: 18px;
    height: 12px;
}
</style>
