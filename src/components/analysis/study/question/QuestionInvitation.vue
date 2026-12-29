<template>
    <section class="question-invitation">
        <v-icon
            icon="mdi-message-question-outline"
            size="22"
            aria-hidden="true"
        />
        <div>
            <h2>Do you have a question of your own?</h2>
            <p>
                Ask one thing that you wanted to know before you saw the results, such as: does this family make more of
                this enzyme? Then a smaller change is enough to prove it.
            </p>
        </div>
        <v-btn
            class="ui-submit"
            color="secondary"
            variant="flat"
            :to="{ name: 'mpaStudyQuestion' }"
        >
            Ask your question
        </v-btn>
    </section>
</template>

<script setup lang="ts">
/** The link from the overview to the page with the questions of the user. */
</script>

<style scoped>
.question-invitation {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 10px;
    padding: 16px 18px;
    border: 1px solid var(--ui-border);
    border-radius: 8px;
    background: var(--ui-surface);
}

.question-invitation > .v-icon {
    align-self: flex-start;
    color: var(--ui-text-muted);
}

.question-invitation > div {
    flex: 1 1 260px;
    min-width: 0;
}

.question-invitation h2 {
    font-size: 18px;
    font-weight: 600;
    line-height: 24px;
    color: var(--ui-text-strong);
}

.question-invitation p {
    margin: 0 !important;
    font-size: 15px;
    line-height: 22px;
    color: var(--ui-text-muted);
}
</style>
