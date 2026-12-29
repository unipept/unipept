<template>
    <svg
        width="100%"
        height="100%"
        overflow="visible"
        style="position: absolute; top: 0; left: 0;"
    >
        <!-- White border overlay to cover the image border edge -->
        <rect style="outline: white solid 10px; outline-offset: -5px;" width="100%" height="100%" fill="none" />

        <!-- All selectable rectangles and lines -->
        <!-- All rectangles with a match get split into color bands based on the number of groups that match there -->
        <!-- Other rectangles stay transparent so they can remain hoverable -->
        <g
            v-for="(area, i) in selectableBoxes"
            :key="`rect${i}`"
            :transform="`scale(${scale}) ${area.transform ?? ''}`"
            class="cursor-events"
            @mousedown.stop
            @click="onClickArea(area, `rect${i}`)"
            @mouseenter="hoveredKey = `rect${i}`"
            @mouseleave="hoveredKey = undefined"
        >
            <!-- Draw all the color bands for rectangles with a match -->
            <rect
                v-for="(r, j) in splitRectangle(area)"
                :key="j"
                :x="r.x1"
                :y="r.y1"
                :width="r.x2 - r.x1"
                :height="r.y2 - r.y1"
                :fill="r.color"
                fill-opacity="0.5"
            />

            <!-- Transparent overlay to make all rectangles interactable  -->
            <!-- Stroke only when selected, otherwise no stroke to allow hover on adjacent areas -->
            <rect
                :x="area.x1 - 1"
                :y="area.y1 - 1"
                :width="area.x2 - area.x1"
                :height="area.y2 - area.y1"
                fill="transparent"
                :stroke="isOutlined(area, `rect${i}`) ? 'black' : 'none'"
                :stroke-width="isOutlined(area, `rect${i}`) ? 6 : 0"
            />
        </g>

        <!-- All selectable circles -->
        <g
            v-for="(area, i) in selectableCircles"
            :key="`circle${i}`"
            :transform="`scale(${scale})`"
            class="cursor-events"
            @mousedown.stop
            @click="onClickCompound(area, `circle${i}`)"
            @mouseenter="hoveredKey = `circle${i}`"
            @mouseleave="hoveredKey = undefined"
        >
            <!-- Circles: transparent fill, outline when selected -->
            <circle
                :cx="area.x - 1"
                :cy="area.y - 1"
                :r="area.r"
                fill="transparent"
                :stroke="selectedKey === `circle${i}` ? 'black' : 'none'"
                :stroke-width="selectedKey === `circle${i}` ? 6 : 0"
            />
        </g>

        <!-- Tooltips for hovered selectable rect and circle areas -->
        <g
            v-for="(tt, i) in [...rectTooltips, ...circleTooltips]"
            :key="`tt${i}`"
            :transform="`scale(${scale})`"
        >
            <template v-if="tt.text.length > 0 && (hoveredKey === `rect${i}` || hoveredKey === `circle${i - rectTooltips.length}`)">
                <rect
                    :x="tt.boundingX"
                    :y="tt.boundingY"
                    :width="tt.boundingWidth"
                    :height="tt.boundingHeight"
                    fill="black"
                    stroke="black"
                    opacity="0.7"
                    rx="15"
                />
                <text
                    :x="tt.textX"
                    :y="tt.textY"
                    font-size="26"
                    font-family="monospace"
                    dominant-baseline="hanging"
                    fill="white"
                >
                    <tspan
                        v-for="(t, j) in tt.text"
                        :key="j"
                        :x="tt.textX"
                        :dy="j === 0 ? 0 : tt.textOffset"
                    >{{ t }}</tspan>
                </text>
            </template>
        </g>
    </svg>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { isSelectable } from '@/logic/pathway/PathwayColors';
import { useCalculateAreaTooltip } from './useCalculateAreaTooltip';

const props = defineProps<{
    areas: any[];
    scale: number;
}>();

const emit = defineEmits<{
    'click:area': [area: any];
    'click:compound': [compound: any];
}>();

const selectedKey = ref<string | undefined>(undefined);
const selectedArea = ref<any>(undefined);
const hoveredKey = ref<string | undefined>(undefined);

/** How wide the box around a line is. The line itself is too thin to see its color, or to click on it. */
const LINE_WIDTH = 14;
const cornersOf = (area: any): number[] => area.points.split(',').map(Number);
/** The place of a line in the coordinates of the map, and the turned box around it. */
const lineOf = (area: any) => {
    const [ax, ay, bx, by, cx, cy, dx, dy] = cornersOf(area);
    const [startX, startY, endX, endY] = [(ax + dx) / 2, (ay + dy) / 2, (bx + cx) / 2, (by + cy) / 2];
    const angle = Math.atan2(endY - startY, endX - startX) * 180 / Math.PI;
    return {
        place: { ...area, x1: startX, x2: endX, y1: Math.min(startY, endY), y2: Math.max(startY, endY) },
        box: {
            ...area,
            transform: `translate(${startX} ${startY}) rotate(${angle})`,
            x1: 0, y1: -LINE_WIDTH / 2, x2: Math.hypot(endX - startX, endY - startY), y2: LINE_WIDTH / 2
        }
    };
};

const rects = computed(() => props.areas.filter(a => a.shape === 'rect' && isSelectable(a)));
/**
 * On some maps an enzyme is a thin line between two sugars, given by its four corners. The overview maps consist of lines
 * that bend, which are not marked.
 */
const lines = computed(() => {
    const own = props.areas.filter(a => a.shape === 'poly' && isSelectable(a));
    return own.every(a => cornersOf(a).length === 8) ? own.map(lineOf) : [];
});
const selectableBoxes = computed(() => [...rects.value, ...lines.value.map(({ box }) => box)]);
const boxPlaces = computed(() => [...rects.value, ...lines.value.map(({ place }) => place)]);
const selectableCircles = computed(() => props.areas.filter(a => a.shape === 'circle'));

const splitRectangle = (area: any): { x1: number; y1: number; x2: number; y2: number; color: string }[] => {
    const colors: string[] = area.colors ?? [];
    if (colors.length === 0) return [];
    const width = area.x2 - area.x1;
    const bandWidth = width / colors.length;
    return colors.map((color, i) => ({
        x1: area.x1 + bandWidth * i,
        y1: area.y1,
        x2: area.x1 + bandWidth * (i + 1),
        y2: area.y2,
        color
    }));
};

const { rectTooltips, circleTooltips } = useCalculateAreaTooltip(boxPlaces, selectableCircles);

const onClick = (area: any, key: string) => {
    const isSame = selectedKey.value === key;
    selectedKey.value = isSame ? undefined : key;
    selectedArea.value = isSame ? undefined : area;
};

/** The parent decides it with `isChosen` for each area. Without that, it is the area that the user clicked last. */
const isOutlined = (area: any, key: string): boolean => area.isChosen ?? selectedKey.value === key;

const onClickArea = (area: any, key: string) => {
    if (area.isChosen !== undefined) {
        emit('click:area', area);
        return;
    }
    onClick(area, key);
    emit('click:area', selectedArea.value);
};

const onClickCompound = (compound: any, key: string) => {
    onClick(compound, key);
    emit('click:compound', selectedArea.value);
};
</script>

<style scoped>
.cursor-events {
    pointer-events: all;
    cursor: pointer;
}
</style>
