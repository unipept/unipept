<template>
    <div class="spa-start">
        <section
            class="spa-start__section"
            aria-labelledby="spa-start-preview"
        >
            <h2
                id="spa-start-preview"
                class="docs-label"
            >
                What you get
            </h2>
            <ul class="spa-start__tiles">
                <li class="spa-start__tile">
                    <div
                        class="spa-start__mini spa-start__mini--icicle"
                        aria-hidden="true"
                    >
                        <span
                            v-for="(cells, column) of ICICLE"
                            :key="column"
                        >
                            <i
                                v-for="cell of cells"
                                :key="cell"
                                :class="{ 'spa-start__mini-on': cell === cells }"
                            />
                        </span>
                    </div>
                    <h3>Taxonomy</h3>
                    <p>The lowest common ancestor and the lineage of every organism with the peptide.</p>
                </li>
                <li class="spa-start__tile">
                    <div
                        class="spa-start__mini spa-start__mini--bars"
                        aria-hidden="true"
                    >
                        <i
                            v-for="width of BARS"
                            :key="width"
                            :style="{ width: `${width}%` }"
                        />
                    </div>
                    <h3>Function</h3>
                    <p>The GO terms, EC numbers and InterPro entries of the matched proteins, ranked.</p>
                </li>
                <li class="spa-start__tile">
                    <div
                        class="spa-start__mini spa-start__mini--rows"
                        aria-hidden="true"
                    >
                        <i
                            v-for="row of 3"
                            :key="row"
                        />
                    </div>
                    <h3>Matched proteins</h3>
                    <p>Every UniProt entry that contains the peptide, with its organism and annotations.</p>
                </li>
            </ul>
        </section>
    </div>
</template>

<script setup lang="ts">
import "@/styles/docs.css";

/** The content of the single peptide page without a peptide, below the search bar: what a report holds. */

/** The number of cells in each column of the miniature icicle. The last cell of a column is the lineage. */
const ICICLE = [1, 2, 3, 4, 6];

/** The lengths of the bars of the miniature ranking, in percent. */
const BARS = [100, 72, 55, 31];

</script>

<style scoped>
.spa-start {
    display: flex;
    flex-direction: column;
    gap: 32px;
}

.spa-start__section {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

/* What you get: a small card per section of the report, three in a row, or one below the other on a phone. */
.spa-start__tiles {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
}

.spa-start__tile {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    gap: 6px 14px;
    padding: 12px 14px 14px;
    border: 1px solid var(--docs-border);
    border-radius: 8px;
    background: var(--docs-surface);
}

.spa-start__tile h3 {
    margin-top: 4px;
    font-size: 14px;
    font-weight: 600;
    color: var(--docs-text-strong);
}

.spa-start__tile p {
    margin: 0 !important;
    font-size: 13px;
    line-height: 1.4;
    color: var(--docs-text-muted) !important;
}

/* The miniatures of the report: an icicle, a ranking and a list. */
.spa-start__mini {
    height: 48px;
}

.spa-start__mini i {
    display: block;
    border-radius: 2px;
}

.spa-start__mini--icicle {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 2px;
}

.spa-start__mini--icicle > span {
    display: grid;
    gap: 2px;
}

.spa-start__mini--icicle i {
    background: var(--docs-data-soft);
}

.spa-start__mini--icicle i.spa-start__mini-on {
    background: var(--docs-data);
}

.spa-start__mini--bars,
.spa-start__mini--rows {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 3px 0;
}

.spa-start__mini--bars i {
    height: 8px;
    background: var(--docs-data);
}

.spa-start__mini--rows i {
    display: flex;
    gap: 6px;
    height: 10px;
    border-radius: 0;
}

.spa-start__mini--rows i::before,
.spa-start__mini--rows i::after {
    content: "";
    border-radius: 3px;
}

.spa-start__mini--rows i::before {
    flex: 1;
    background: var(--docs-border);
}

.spa-start__mini--rows i::after {
    width: 40px;
    background: var(--docs-data-soft);
}

/* On a phone, the tiles are below each other, with the miniature on the left of the text. */
@media (max-width: 640px) {
    .spa-start__tiles {
        grid-template-columns: minmax(0, 1fr);
    }

    .spa-start__tile {
        grid-template-columns: 88px minmax(0, 1fr);
    }

    .spa-start__mini {
        grid-row: 1 / 3;
        align-self: center;
    }

    .spa-start__tile h3 {
        margin-top: 0;
    }
}
</style>
